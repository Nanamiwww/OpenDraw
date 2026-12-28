//go:build windows

package main

// Checks that run on the user's Windows machine:
//   --ole-selftest <report.json>   the whole object round trip through OLE
//                                  itself (no Office needed)
//   --ole-inspect <file> <report>  reads OpenDraw objects back out of a
//                                  .docx / .pptx saved by Word or PowerPoint
//   --ole-copy-test [report]       puts test drawing A on the clipboard (Ctrl+J)
//   --ole-copy-test real [report]  puts the real-renderer sample (pyridine)
//                                  on the clipboard instead
//   --ole-test-mode on|off         while on (15 minutes at most), an object
//                                  opened by Office is edited by a stand-in
//                                  without a window: A for a new object,
//                                  A + one O (B) for an existing one
//   --ole-register / --ole-unregister [report]
//   --ole-status [report]          the registrations, and which program a
//                                  double-click really starts
//   --office-diag [folder]         the Word / PowerPoint diagnosis (as 帮助 →
//                                  Word / PPT 诊断… runs it); report in folder
//   --office-diag-worker word|ppt <folder> <work folder>
//                                  one Office program's part of it
//   --ole-machine-unregister
//                                  removes the registration for all users (needs
//                                  administrator rights; started by oleRemoveMachine)
// Reports are JSON; the exit code is 0 when everything passed.

import (
	"archive/zip"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// test drawings: A is ethanol, B adds one O
const (
	testDocA     = `{"format":"StructureStudio","version":1,"atoms":[{"id":1,"el":"C","x":0,"y":0},{"id":2,"el":"C","x":12.47,"y":-7.2},{"id":3,"el":"O","x":24.94,"y":0}],"bonds":[{"id":4,"a":1,"b":2,"order":1},{"id":5,"a":2,"b":3,"order":1}],"texts":[],"arrows":[],"nextId":6}`
	testDocB     = `{"format":"StructureStudio","version":1,"atoms":[{"id":1,"el":"C","x":0,"y":0},{"id":2,"el":"C","x":12.47,"y":-7.2},{"id":3,"el":"O","x":24.94,"y":0},{"id":6,"el":"O","x":12.47,"y":-21.6}],"bonds":[{"id":4,"a":1,"b":2,"order":1},{"id":5,"a":2,"b":3,"order":1},{"id":7,"a":2,"b":6,"order":1}],"texts":[],"arrows":[],"nextId":8}`
	testSummaryA = "3 atoms (C2 O1)"
	testSummaryB = "4 atoms (C2 O2)"
)

var (
	procCreateEnhMetaFileW = gdi2.NewProc("CreateEnhMetaFileW")
	procCloseEnhMetaFile   = gdi2.NewProc("CloseEnhMetaFile")
	procRectangle          = gdi2.NewProc("Rectangle")
	procTextOutW           = gdi2.NewProc("TextOutW")
	procGetMetaFileBitsEx  = gdi2.NewProc("GetMetaFileBitsEx")
)

// testEMF draws a labelled box with the given frame (HIMETRIC).
func testEMF(label string, cx, cy int32) []byte {
	rect := [4]int32{0, 0, cx, cy}
	hdc, _, _ := procCreateEnhMetaFileW.Call(0, 0, uintptr(unsafe.Pointer(&rect)), 0)
	if hdc == 0 {
		return nil
	}
	procRectangle.Call(hdc, 4, 4, 96, 46)
	t, _ := syscall.UTF16FromString("OpenDraw " + label)
	procTextOutW.Call(hdc, 12, 16, uintptr(unsafe.Pointer(&t[0])), uintptr(len(t)-1))
	hemf, _, _ := procCloseEnhMetaFile.Call(hdc)
	if hemf == 0 {
		return nil
	}
	defer procDeleteEnhMetaFile.Call(hemf)
	n, _, _ := procGetEnhMetaFileBits.Call(hemf, 0, 0)
	if n == 0 || n > oleMaxEMF {
		return nil
	}
	b := make([]byte, n)
	if got, _, _ := procGetEnhMetaFileBits.Call(hemf, n, uintptr(unsafe.Pointer(&b[0]))); got != n {
		return nil
	}
	return b
}

// ---------------------------------------------------------------- test mode

func testModePath() string {
	base, err := os.UserCacheDir()
	if err != nil {
		return ""
	}
	return filepath.Join(base, "StructureStudio", "ole-test.json")
}

type oleTestSession struct {
	Until int64
	Token string
}

func currentTestToken() string {
	b, err := os.ReadFile(testModePath())
	var m oleTestSession
	if err != nil || json.Unmarshal(b, &m) != nil || len(m.Token) != 32 || time.Now().Unix() >= m.Until {
		return ""
	}
	if _, err := hex.DecodeString(m.Token); err != nil {
		return ""
	}
	return m.Token
}

func oleTestModeActive() bool { return currentTestToken() != "" }

func diagnosticDocument(token, base string) string {
	return "OpenDraw-Diag-" + token + "-" + base
}

func isDiagnosticHost(hostDoc, token string) bool {
	if token == "" || hostDoc == "" {
		return false
	}
	name := filepath.Base(hostDoc)
	for _, base := range []string{"selftest", "word-insert.docx", "word-paste.docx", "ppt-insert.pptx", "ppt-paste.pptx"} {
		full := diagnosticDocument(token, base)
		if strings.EqualFold(name, full) || strings.EqualFold(name, strings.TrimSuffix(full, filepath.Ext(full))) {
			return true
		}
	}
	return false
}

func setOleTestMode(on bool) error {
	p := testModePath()
	if p == "" {
		return fmt.Errorf("找不到本地数据文件夹")
	}
	if !on {
		if err := os.Remove(p); err != nil && !os.IsNotExist(err) {
			return err
		}
		return nil
	}
	_ = os.MkdirAll(filepath.Dir(p), 0o755)
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return err
	}
	b, _ := json.Marshal(oleTestSession{Until: time.Now().Add(15 * time.Minute).Unix(), Token: hex.EncodeToString(nonce[:])})
	return os.WriteFile(p, b, 0600)
}

// Some Office hosts omit the container name from SetHostNames. Ask for the
// existing container moniker without creating a moniker or saving the file.
func diagnosticContainerName(site uintptr) string {
	if site == 0 {
		return ""
	}
	var mk uintptr
	hr := callContainer(site, 4, 3, 1, uintptr(unsafe.Pointer(&mk)))
	if failed(hr) || mk == 0 {
		return ""
	}
	defer comRelease(mk)
	var ctx uintptr
	hr, _, _ = ole32.NewProc("CreateBindCtx").Call(0, uintptr(unsafe.Pointer(&ctx)))
	if failed(hr) || ctx == 0 {
		return ""
	}
	defer comRelease(ctx)
	var name uintptr
	hr = comInvoke(comMethod(mk, 20), mk, ctx, 0, uintptr(unsafe.Pointer(&name)))
	if failed(hr) || name == 0 {
		return ""
	}
	defer ole32.NewProc("CoTaskMemFree").Call(name)
	return utf16At(name)
}

// Only the current run's explicitly named document can use the synthetic
// edit. All other Office objects use the ordinary interactive editor.
func (h *wailsHost) diagnosticEdit(hostDoc, had string) bool {
	token := currentTestToken()
	if token == "" || (had != "" && had != testDocA) {
		return false
	}
	s := oleSrv
	obj := s.current() // show is called on the OLE apartment
	if obj == nil || (!isDiagnosticHost(hostDoc, token) && !isDiagnosticHost(diagnosticContainerName(obj.site), token)) {
		return false
	}
	err := s.t.do(func() {
		h.mu.Lock()
		stillOurs := h.info.HostDoc == hostDoc && h.info.Doc == had && !h.ended
		h.mu.Unlock()
		if !stillOurs || s.current() != obj || currentTestToken() != token {
			return
		}
		doc, emf := []byte(testDocA), testEMF("A", 3000, 1500)
		if had == testDocA {
			doc, emf = []byte(testDocB), testEMF("B", 3000, 2500)
		}
		if err := obj.setWorking(doc, emf); err == nil {
			if err := obj.writeBack(); err != nil {
				oleLog("test writeback: %v", err)
			}
		}
		obj.shutdown(closeByWindow)
	})
	return err == nil
}

// ---------------------------------------------------------------- reports

type testReport struct {
	ClipboardSequence uint32 `json:",omitempty"`
	Program           string
	Version           string
	Exe               string
	Time              string
	Checks            []checkResult
	Passed            bool     // Result is "pass"
	Result            string   // reportVerdict
	Extra             any      `json:",omitempty"`
	live              *os.File // checks as they come (the self-test: see selftestProgressExt)
}

// selftestProgressExt: beside the self-test's report, its checks one JSON
// line each as they come – what a self-test that is ended early found.
const selftestProgressExt = ".progress.jsonl"

func (r *testReport) note(c checkResult) {
	if r.live == nil {
		return
	}
	if b, err := json.Marshal(c); err == nil {
		_, _ = r.live.Write(append(b, '\n'))
	}
}

func newReport() *testReport {
	exe, _ := os.Executable()
	return &testReport{Program: "OpenDraw", Version: AppVersion, Exe: exe, Time: time.Now().Format("2006-01-02 15:04:05")}
}

func (r *testReport) add(name string, ok bool, detail string, args ...any) bool {
	if len(args) > 0 {
		detail = fmt.Sprintf(detail, args...)
	}
	r.Checks = append(r.Checks, checkResult{Name: name, OK: ok, Detail: detail})
	r.note(r.Checks[len(r.Checks)-1])
	return ok
}

// addStatus adds a line that is neither passed nor failed: status is
// probeUnconfirmed, probeInferred or checkInfo; ok tells which way it points.
func (r *testReport) addStatus(name, status string, ok bool, detail string, args ...any) {
	if len(args) > 0 {
		detail = fmt.Sprintf(detail, args...)
	}
	r.Checks = append(r.Checks, checkResult{Name: name, OK: ok, Status: status, Detail: detail})
	r.note(r.Checks[len(r.Checks)-1])
}

// write saves the report; the exit code: 0 passed, 2 failed, 3 the report
// could not be written, 4 nothing failed but something is unconfirmed.
func (r *testReport) write(path string) int {
	if r.live != nil { // the whole report replaces the lines
		r.live.Close()
		_ = os.Remove(r.live.Name())
		r.live = nil
	}
	r.Result = reportVerdict(r.Checks)
	r.Passed = r.Result == "pass"
	if path != "" {
		_ = os.MkdirAll(filepath.Dir(path), 0o755)
		b, _ := json.MarshalIndent(r, "", "  ")
		// whole or not at all: another program may be waiting for the file
		if err := os.WriteFile(path+".tmp", b, 0o644); err != nil {
			return 3
		}
		err := os.Rename(path+".tmp", path)
		for i := 0; err != nil && i < 10; i++ { // a virus scanner may hold the new file a moment
			time.Sleep(100 * time.Millisecond)
			err = os.Rename(path+".tmp", path)
		}
		if err != nil {
			os.Remove(path + ".tmp")
			return 3
		}
	}
	switch r.Result {
	case "pass":
		return 0
	case probeUnconfirmed:
		return 4
	}
	return 2
}

func hrText(hr uintptr) string { return fmt.Sprintf("0x%08X", uint32(hr)) }

// ---------------------------------------------------------------- command line

// runOleCommand handles the --ole-* switches (the program then exits).
func runOleCommand(args []string) (int, bool) {
	if len(args) == 0 || !(strings.HasPrefix(args[0], "--ole-") || strings.HasPrefix(args[0], "--office-diag")) {
		return 0, false
	}
	arg := func(i int) string {
		if i < len(args) {
			return args[i]
		}
		return ""
	}
	switch args[0] {
	case "--ole-probe-worker":
		return runProbeWorker(arg(1), arg(2)), true
	case "--ole-register", "--ole-unregister":
		r := newReport()
		var err error
		if args[0] == "--ole-register" {
			err = oleRegister()
		} else {
			err = oleUnregister()
		}
		r.add(args[0], err == nil, errText(err))
		r.Extra = oleStatus()
		return r.write(arg(1)), true
	case "--ole-machine-unregister":
		if len(args) != 1 {
			return 2, true
		}
		release, err := lockSaveKey("OpenDraw.OLE.Registration")
		if err != nil {
			return 2, true
		}
		defer release()
		if err := changeHives([]hiveChange{hiveStep(registry.LOCAL_MACHINE, removeRegistration)}); err != nil {
			return 2, true
		}
		return 0, true
	case "--ole-status":
		r := newReport()
		c := oleCheck()
		addProbeChecks(r, c)
		r.Extra = c
		return r.write(arg(1)), true
	case "--ole-test-mode":
		r := newReport()
		err := setOleTestMode(arg(1) == "on")
		r.add("test mode "+arg(1), err == nil, errText(err))
		return r.write(arg(2)), true
	case "--ole-copy-test":
		r := newReport()
		real, report := arg(1) == "real", arg(1)
		if real {
			report = arg(2)
		}
		t, err := sta()
		if err == nil {
			err = t.call(func() error {
				doc, emf := []byte(testDocA), testEMF("A", 3000, 1500)
				if real {
					doc, emf = sampleDoc, sampleEMF
				}
				if err := copyOleOnSTA(doc, emf, doc); err != nil {
					return err
				}
				r.ClipboardSequence, err = diagnosticSampleSequence(doc)
				return err
			})
		}
		r.add(map[bool]string{true: "复制正式渲染样本（吡啶）到剪贴板", false: "复制测试结构式 A 到剪贴板"}[real], err == nil, errText(err))
		return r.write(report), true
	case "--ole-inspect":
		return runOleInspect(arg(1), arg(2)), true
	case "--ole-selftest":
		return runOleSelftest(arg(1)), true
	case "--office-diag":
		return runDiagCLI(arg(1)), true
	case "--office-diag-worker":
		return runOfficeWorker(arg(1), arg(2), arg(3)), true
	}
	return 64, true
}

func errText(err error) string {
	if err == nil {
		return ""
	}
	return err.Error()
}

// ---------------------------------------------------------------- self-test

// a client site and advise sink of our own, standing in for Word
type testSite struct {
	stg     uintptr
	obj     uintptr // the object's IOleObject
	saves   int
	saveErr uintptr
	showN   int
	closed  bool
	changes int
	o       *comObject
}

func siteOf(this uintptr) *testSite {
	o := objOf(this)
	if o == nil {
		return nil
	}
	s, _ := o.impl.(*testSite)
	return s
}

var vtTestSite = vtable(9, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this uintptr) (ret uintptr) { // SaveObject
		defer guard(&ret, "test SaveObject")
		s := siteOf(this)
		if s == nil || s.obj == 0 {
			return eUNEXPECTED
		}
		ps, hr := comQuery(s.obj, &iidIPersistStorage)
		if failed(hr) {
			return hr
		}
		defer comRelease(ps)
		hr, _, _ = procOleSave.Call(ps, s.stg, 1)
		if !failed(hr) {
			hr = stgCommit(s.stg)
		}
		if !failed(hr) {
			hr = comInvoke(comMethod(ps, 8), ps, 0) // SaveCompleted(NULL)
		}
		if failed(hr) {
			s.saveErr = hr
			return hr
		}
		s.saves++
		return sOK
	})
	v[4] = syscall.NewCallback(func(this, assign, which, pp uintptr) uintptr { // GetMoniker
		if pp != 0 {
			writePtr(pp, 0)
		}
		return eNOTIMPL
	})
	v[5] = syscall.NewCallback(func(this, pp uintptr) uintptr { // GetContainer
		if pp != 0 {
			writePtr(pp, 0)
		}
		return eNOINTERFACE
	})
	v[6] = syscall.NewCallback(func(this uintptr) uintptr { return sOK }) // ShowObject
	v[7] = syscall.NewCallback(func(this, show uintptr) uintptr {         // OnShowWindow
		if s := siteOf(this); s != nil && uint32(show) != 0 {
			s.showN++
		}
		return sOK
	})
	v[8] = syscall.NewCallback(func(this uintptr) uintptr { return eNOTIMPL }) // RequestNewObjectLayout
})

var vtTestSink = vtable(8, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this, pfe, pmed uintptr) uintptr { // OnDataChange
		if s := siteOf(this); s != nil {
			s.changes++
		}
		return 0
	})
	v[4] = syscall.NewCallback(func(this, aspect, lindex uintptr) uintptr { // OnViewChange
		if s := siteOf(this); s != nil {
			s.changes++
		}
		return 0
	})
	v[5] = syscall.NewCallback(func(this, pmk uintptr) uintptr { return 0 }) // OnRename
	v[6] = syscall.NewCallback(func(this uintptr) uintptr { return 0 })      // OnSave
	v[7] = syscall.NewCallback(func(this uintptr) uintptr {                  // OnClose
		if s := siteOf(this); s != nil {
			s.closed = true
		}
		return 0
	})
})

func newTestSite(stg uintptr) (*testSite, error) {
	s := &testSite{stg: stg}
	o, err := newComObject(s, []*uintptr{vtTestSite, vtTestSink}, [][]windows.GUID{{iidIUnknown, iidIOleClientSite}, {iidIAdviseSink}}, nil)
	if err != nil {
		return nil, err
	}
	s.o = o
	return s, nil
}

func (s *testSite) site() uintptr { return s.o.faces[0] }
func (s *testSite) sink() uintptr { return s.o.faces[1] }

const (
	olerenderDraw = 1
	verbPrimary   = 0
)

// objExtent asks the object (its cache, when OpenDraw is not running) for its size.
func objExtent(obj uintptr) (int32, int32, uintptr) {
	var sz [2]int32
	hr := comInvoke(comMethod(obj, 18), obj, dvaspectContent, uintptr(unsafe.Pointer(&sz)))
	return sz[0], sz[1], hr
}

func near(a, b int32) bool { return a-b <= 3 && b-a <= 3 }

// cachedWMF asks for the picture as a Windows metafile (CF_METAFILEPICT) and
// counts its records: a cache kept as WMF still holds drawing commands even
// when it cannot give an EMF.
func cachedWMF(obj uintptr) (ok bool, total, drawing int, why string) {
	dobj, hr := comQuery(obj, &iidIDataObject)
	if failed(hr) {
		return false, 0, 0, "IDataObject " + hrText(hr)
	}
	defer comRelease(dobj)
	fe := formatEtc{cf: cfMETAFILEPICT, aspect: dvaspectContent, lindex: -1, tymed: tymedMFPICT}
	var med stgMedium
	hr = comInvoke(comMethod(dobj, 3), dobj, uintptr(unsafe.Pointer(&fe)), uintptr(unsafe.Pointer(&med)))
	if failed(hr) {
		return false, 0, 0, "GetData(WMF) " + hrText(hr)
	}
	defer procReleaseStgMedium.Call(uintptr(unsafe.Pointer(&med)))
	if med.tymed != tymedMFPICT || med.data == 0 {
		return false, 0, 0, "没有 WMF"
	}
	p, _, _ := procGlobalLock2.Call(med.data)
	if p == 0 {
		return false, 0, 0, "GlobalLock"
	}
	// METAFILEPICT {LONG mm, xExt, yExt; HMETAFILE hMF}: the handle is
	// pointer-aligned (offset 16 on 64-bit, as Go lays out the same struct)
	type metafilePictT struct {
		mm, xExt, yExt int32
		hMF            uintptr
	}
	hmf := readPtr(p + unsafe.Offsetof(metafilePictT{}.hMF))
	procGlobalUnlock2.Call(med.data)
	n, _, _ := procGetMetaFileBitsEx.Call(hmf, 0, 0)
	if n == 0 || n > 64<<20 {
		return false, 0, 0, "GetMetaFileBitsEx"
	}
	buf := make([]byte, n)
	if r, _, _ := procGetMetaFileBitsEx.Call(hmf, n, uintptr(unsafe.Pointer(&buf[0]))); r == 0 {
		return false, 0, 0, "GetMetaFileBitsEx"
	}
	total, drawing, ok = wmfRecords(buf)
	if !ok {
		why = "WMF 记录不完整"
	}
	return ok, total, drawing, why
}

// cachedEMF checks that the object can give its picture as an EMF.
func cachedEMF(obj uintptr) (bool, string) {
	dobj, hr := comQuery(obj, &iidIDataObject)
	if failed(hr) {
		return false, "IDataObject " + hrText(hr)
	}
	defer comRelease(dobj)
	fe := formatEtc{cf: cfENHMETAFILE, aspect: dvaspectContent, lindex: -1, tymed: tymedENHMF}
	var med stgMedium
	hr = comInvoke(comMethod(dobj, 3), dobj, uintptr(unsafe.Pointer(&fe)), uintptr(unsafe.Pointer(&med)))
	if failed(hr) {
		return false, "GetData(EMF) " + hrText(hr)
	}
	ok := med.tymed == tymedENHMF && med.data != 0
	procReleaseStgMedium.Call(uintptr(unsafe.Pointer(&med)))
	return ok, ""
}

func storedSummary(stg uintptr) string {
	doc, _, err := readObjectStorage(stg)
	if err != nil {
		return "读取失败：" + err.Error()
	}
	if doc == nil {
		return "（空）"
	}
	s, err := docSummary(doc)
	if err != nil {
		return "无法解析：" + err.Error()
	}
	return s
}

// openAndEdit runs one edit through the object: show it, let the stand-in
// write its drawing back, wait until it has closed.
func openAndEdit(r *testReport, step string, obj uintptr, s *testSite) bool {
	s.obj = obj
	app, _ := syscall.UTF16PtrFromString("OpenDraw 自检")
	docName, _ := syscall.UTF16PtrFromString(diagnosticDocument(currentTestToken(), "selftest"))
	comInvoke(comMethod(obj, 5), obj, uintptr(unsafe.Pointer(app)), uintptr(unsafe.Pointer(docName))) // SetHostNames
	var conn uint32
	if hr := comInvoke(comMethod(obj, 19), obj, s.sink(), uintptr(unsafe.Pointer(&conn))); failed(hr) { // Advise
		return r.add(step+"：连接通知", false, hrText(hr))
	}
	hr := comInvoke(comMethod(obj, 11), obj, verbPrimary, 0, s.site(), 0, 0, 0) // DoVerb
	if !r.add(step+"：打开（DoVerb）", !failed(hr), hrText(hr)) {
		return false
	}
	done := pumpUntil(func() bool { return s.closed }, 45*time.Second)
	r.add(step+"：写回并关闭", done && s.saves > 0, "保存 %d 次，关闭%s%s", s.saves, map[bool]string{true: "了", false: "超时"}[done],
		map[bool]string{true: "，保存出错 " + hrText(s.saveErr), false: ""}[s.saveErr != 0])
	comInvoke(comMethod(obj, 20), obj, uintptr(conn)) // Unadvise
	return done
}

func runOleSelftest(path string) int {
	r := newReport()
	if path != "" {
		_ = os.MkdirAll(filepath.Dir(path), 0o755)
		r.live, _ = os.Create(path + selftestProgressExt)
	}
	st := oleStatus()
	if st.ReadError != "" {
		r.add("读取双击编辑关联", false, "无法确认登记状态，未启动或重新登记")
		r.Extra = OleCheck{State: st}
		return r.write(path)
	}
	if st.AdminSelf {
		// started "as administrator" with UAC on: its own COM requests may be
		// answered differently from those of the Word / PowerPoint the user runs
		r.add("运行方式", false, "检查程序是以管理员身份运行的，Word / PPT 通常不是，两者看到的设置可能不同。请正常启动 OpenDraw（不要选“以管理员身份运行”）再检查。")
		r.Extra = OleCheck{State: st}
		return r.write(path)
	}
	if !st.Registered || !st.Current || st.Missing {
		err := oleRegister()
		r.add("登记为 Office 对象的编辑程序", err == nil, "%s", map[bool]string{true: "已登记（之前未登记或登记的是别处的程序）", false: errText(err)}[err == nil])
		if err != nil {
			return r.write(path)
		}
	} else {
		r.add("登记为 Office 对象的编辑程序", true, "已登记：%s", st.Path)
	}
	// what COM really starts: the registry alone does not show it
	c := oleCheck()
	addProbeChecks(r, c)
	r.Extra = c
	if err := setOleTestMode(true); !r.add("打开测试模式", err == nil, errText(err)) {
		return r.write(path)
	}
	defer setOleTestMode(false)
	t, err := sta()
	if !r.add("OLE 初始化", err == nil, errText(err)) {
		return r.write(path)
	}
	_ = t.call(func() error { selftestOnSTA(r); return nil })
	return r.write(path)
}

// addProbeChecks: double-clicking an object must start this very program,
// as a 64-bit and as a 32-bit Office asks for it. Only a program really
// started and told apart counts; what the registry says is listed as
// inferred, a program that answered but could not be told as unconfirmed.
// The setting (as this program reads the registry) and what really started
// are both named when they differ.
func addProbeChecks(r *testReport, c OleCheck) {
	for _, p := range c.Probes {
		name := fmt.Sprintf("双击时启动的程序（%d 位启动实测）", p.Bits)
		detail := probeText(p)
		switch probeStatus(p) {
		case probeUnconfirmed:
			why := "有程序回应，但无法确定是哪个程序（可能有别的程序同时启动了对象）"
			if p.NotRun {
				why = "没能检查：" + p.Error
			}
			r.addStatus(name, probeUnconfirmed, false, "%s", why)
		case probeInferred:
			name = fmt.Sprintf("双击时启动的程序（%d 位，按设置推断）", p.Bits)
			why := "没有实际启动"
			if !p.FromRegistry {
				why = fmt.Sprintf("两种位数的设置指向同一程序，结果取自 %d 位启动实测", 96-p.Bits)
			}
			if p.OK && !p.Current {
				detail = "另一个程序：" + detail
			}
			r.addStatus(name, probeInferred, p.OK && p.Current, "%s（%s）", detail, why)
		default:
			if p.OK && !p.Current {
				detail = "启动的是另一个程序：" + detail
			}
			if c.State.Current && ((p.OK && !p.Current && !p.Configured) || probeNotFound(p)) {
				detail += "；与本程序读到的设置不一致（设置：" + c.State.Path + "）"
			}
			r.add(name, p.OK && p.Current, "%s", detail)
		}
	}
	switch {
	case c.State.FromMachine:
		r.addStatus("全电脑关联", checkInfo, true, "当前用户没有设置，用的是全电脑关联：%s", c.State.MachinePath)
	case c.State.MachineToo && c.State.MachineSelf:
		r.addStatus("全电脑关联", checkInfo, true, "也指向本程序（这台电脑上启用时一并设置）")
	case c.State.MachineToo:
		r.addStatus("全电脑关联", checkInfo, true, "另有全电脑关联，指向 %s", c.State.MachinePath)
	case c.State.MachineOther || c.State.MachineSelf:
		r.addStatus("全电脑关联", checkInfo, true, "另有全电脑关联，指向 %s（当前用户的设置优先）", c.State.MachinePath)
	}
}

// storedVersion: which OpenDraw version wrote the object's drawing.
func storedVersion(stg uintptr) string {
	env, err := stgReadStream(stg, oleStreamDoc, oleMaxDoc)
	if err != nil {
		return ""
	}
	return envelopeVersion(env)
}

// writtenBy checks that this program (and not another OpenDraw that COM
// started instead) wrote the object.
func writtenBy(r *testReport, step string, stg uintptr) {
	v := storedVersion(stg)
	r.add(step+"：由本程序写入", v == AppVersion, "OpenDraw %s（本程序 %s）", map[bool]string{true: v, false: "?"}[v != ""], AppVersion)
}

func selftestOnSTA(r *testReport) {
	// 1. a new object, as Insert → Object would make it
	stg, err := memStorage()
	if !r.add("内存存储", err == nil, errText(err)) {
		return
	}
	defer comRelease(stg)
	s1, _ := newTestSite(stg)
	var obj uintptr
	hr, _, _ := procOleCreate.Call(uintptr(unsafe.Pointer(&clsidOpenDraw)), uintptr(unsafe.Pointer(&iidIOleObject)), olerenderDraw, 0, s1.site(), stg, uintptr(unsafe.Pointer(&obj)))
	if !r.add("新建对象（OleCreate）", !failed(hr), hrText(hr)) {
		return
	}
	openAndEdit(r, "新建对象", obj, s1)
	r.add("新建对象：文档里是 A", storedSummary(stg) == testSummaryA, storedSummary(stg))
	writtenBy(r, "新建对象", stg)
	if m, ok := screenInfo(); ok {
		r.addStatus("屏幕", checkInfo, true, "%s", m)
	}
	fx, fy := frameLine(r, "新建对象：图框 3.0 × 1.5 cm", stg, 3000, 1500)
	// the cache first: starting OpenDraw again could refresh it
	cx, cy, hr := viewExtent(obj)
	cacheLine(r, "新建对象：OpenDraw 未运行时的尺寸（Windows 缓存）", cx, cy, hr, fx, fy)
	cx, cy, hr = runningExtent(obj)
	r.add("新建对象：运行中 OpenDraw 报告的尺寸", !failed(hr) && near(cx, fx) && near(cy, fy), "%s（0.01 mm）%s", sizeText(cx, cy), hrNote(hr))
	presLine(r, "新建对象：缓存流", stg)
	ok, why := cachedEMF(obj)
	r.add("新建对象：可以 EMF 取回图片", ok, why)
	comRelease(obj)

	// 2. the saved object opened again and edited (double-click in Word)
	s2, _ := newTestSite(stg)
	var obj2 uintptr
	hr, _, _ = procOleLoad.Call(stg, uintptr(unsafe.Pointer(&iidIOleObject)), s2.site(), uintptr(unsafe.Pointer(&obj2)))
	if r.add("重新载入（OleLoad）", !failed(hr), hrText(hr)) {
		cx, cy, hr = viewExtent(obj2)
		cacheLine(r, "重新载入：OpenDraw 未运行时的尺寸（Windows 缓存）", cx, cy, hr, fx, fy)
		openAndEdit(r, "再次编辑", obj2, s2)
		r.add("再次编辑：文档里是 B", storedSummary(stg) == testSummaryB, storedSummary(stg))
		writtenBy(r, "再次编辑", stg)
		gx, gy := frameLine(r, "再次编辑：图框更新为 3.0 × 2.5 cm", stg, 3000, 2500)
		cx, cy, hr = viewExtent(obj2)
		cacheLine(r, "再次编辑：OpenDraw 未运行时的尺寸（Windows 缓存）", cx, cy, hr, gx, gy)
		cx, cy, hr = runningExtent(obj2)
		r.add("再次编辑：运行中 OpenDraw 报告的尺寸", !failed(hr) && near(cx, gx) && near(cy, gy), "%s（0.01 mm）%s", sizeText(cx, cy), hrNote(hr))
		comRelease(obj2)
	}

	// 3. Ctrl+J and paste
	logStart := oleLogSize()
	err = copyOleOnSTA([]byte(testDocA), testEMF("A", 3000, 1500), []byte(testDocA))
	if !r.add("Ctrl+J：放到剪贴板", err == nil, errText(err)) {
		return
	}
	seq, err := diagnosticSampleSequence([]byte(testDocA))
	if !r.add("确认自检剪贴板样本", err == nil, errText(err)) {
		return
	}
	var dobj uintptr
	hr, _, _ = procOleGetClipboard.Call(uintptr(unsafe.Pointer(&dobj)))
	if !r.add("读取剪贴板（OleGetClipboard）", !failed(hr), hrText(hr)) {
		return
	}
	defer comRelease(dobj)
	if !r.add("核对读取期间剪贴板未变", clipboardSequenceMatches(seq), "") {
		return
	}
	hr, _, _ = procOleQueryCreateFromData.Call(dobj)
	r.add("剪贴板内容可以粘贴为对象", uint32(hr) == sOK, hrText(hr))
	stg3, err := memStorage()
	if err != nil {
		return
	}
	defer comRelease(stg3)
	s3, _ := newTestSite(stg3)
	var obj3 uintptr
	hr, _, _ = procOleCreateFromData.Call(dobj, uintptr(unsafe.Pointer(&iidIOleObject)), olerenderDraw, 0, s3.site(), stg3, uintptr(unsafe.Pointer(&obj3)))
	if !r.add("粘贴为对象（OleCreateFromData）", !failed(hr), hrText(hr)) {
		return
	}
	defer comRelease(obj3)
	var cls windows.GUID
	comInvoke(comMethod(obj3, 15), obj3, uintptr(unsafe.Pointer(&cls))) // GetUserClassID
	if !r.add("粘贴出的是 OpenDraw 对象", cls == clsidOpenDraw, cls.String()) {
		return
	}
	if dx, dy, ok := clipboardDescriptorSize(dobj); ok {
		r.add("粘贴：剪贴板上声明的尺寸（Object Descriptor）", near(dx, 3000) && near(dy, 1500), "%s（0.01 mm）", sizeText(dx, dy))
	} else {
		r.add("粘贴：剪贴板上声明的尺寸（Object Descriptor）", false, "读不到")
	}
	cx, cy, hr = viewExtent(obj3)
	cacheLine(r, "粘贴：OpenDraw 未运行时的尺寸（Windows 缓存）", cx, cy, hr, 3000, 1500)
	ok, why = cachedEMF(obj3)
	r.add("粘贴：可以 EMF 取回图片", ok, why)
	running, _, _ := procOleIsRunning.Call(obj3)
	started := strings.Count(oleLogSince(logStart), "server started")
	r.addStatus("粘贴时启动 OpenDraw 的次数（仅供参考）", checkInfo, true, "%d 次%s", started, map[bool]string{true: "，对象仍在运行", false: ""}[running != 0])
	ps, hr := comQuery(obj3, &iidIPersistStorage)
	if !failed(hr) {
		hr, _, _ = procOleSave.Call(ps, stg3, 1)
		comInvoke(comMethod(ps, 8), ps, 0)
		comRelease(ps)
	}
	r.add("粘贴：存进文档的是 A", !failed(hr) && storedSummary(stg3) == testSummaryA, storedSummary(stg3))
	presLine(r, "粘贴：缓存流", stg3)
	s3.obj = obj3
	// for reference: other ways of filling the cache
	cacheExperiment(r, testEMF("A", 3000, 1500), 3000, 1500)
}

// hrNote: an HRESULT worth naming (nothing for S_OK).
func hrNote(hr uintptr) string {
	if hr == 0 {
		return ""
	}
	return " " + hrText(hr)
}

func oleLogPath() string {
	base, err := os.UserCacheDir()
	if err != nil {
		return ""
	}
	return filepath.Join(base, "StructureStudio", "ole.log")
}

func oleLogSize() int64 {
	if st, err := os.Stat(oleLogPath()); err == nil {
		return st.Size()
	}
	return 0
}

func oleLogSince(off int64) string {
	f, err := os.Open(oleLogPath())
	if err != nil {
		return ""
	}
	defer f.Close()
	if _, err := f.Seek(off, io.SeekStart); err != nil {
		return ""
	}
	b, _ := io.ReadAll(io.LimitReader(f, 1<<20))
	return string(b)
}

// ---------------------------------------------------------------- inspect

type inspectedObject struct {
	Part    string
	Ours    bool
	Class   string
	Summary string `json:",omitempty"`
	Version string `json:",omitempty"` // the OpenDraw that wrote it
	Width   int32  `json:",omitempty"` // 0.01 mm: the picture's frame
	Height  int32  `json:",omitempty"`
	// the size Windows' data cache keeps for it (shown while OpenDraw does
	// not run), and how the picture is kept there
	CacheWidth  int32  `json:",omitempty"`
	CacheHeight int32  `json:",omitempty"`
	CacheData   string `json:",omitempty"`
	Error       string `json:",omitempty"`
}

var (
	embedPartRe = regexp.MustCompile(`^(word|ppt|xl)/embeddings/[^/]+\.bin$`)
	mediaPartRe = regexp.MustCompile(`^(word|ppt|xl)/media/[^/]+$`)
	framePartRe = regexp.MustCompile(`^(ppt/slides/slide\d+\.xml|word/document\.xml)$`)
)

const (
	inspectMaxEntries  = 16384
	inspectMaxPart     = 64 << 20
	inspectMaxExpanded = 256 << 20
)

// Only the OOXML parts the offline inspector actually reads count
// against the decompression budget. Never parse a truncated prefix.
type inspectBudget struct{ left uint64 }

func (budget *inspectBudget) read(f *zip.File) ([]byte, error) {
	n := f.UncompressedSize64
	if n > inspectMaxPart || n > budget.left {
		return nil, fmt.Errorf("Office 检查内容超过大小限制")
	}
	rc, err := f.Open()
	if err != nil {
		return nil, err
	}
	defer rc.Close()
	b, err := io.ReadAll(io.LimitReader(rc, int64(n)+1))
	if err != nil {
		return nil, err
	}
	if uint64(len(b)) != n {
		return nil, fmt.Errorf("Office 部件长度不一致")
	}
	budget.left -= n
	return b, nil
}

func runOleInspect(file, path string) int {
	r := newReport()
	var objs []inspectedObject
	zr, err := zip.OpenReader(file)
	if !r.add("打开 "+filepath.Base(file), err == nil, errText(err)) {
		return r.write(path)
	}
	defer zr.Close()
	if len(zr.File) > inspectMaxEntries {
		r.add("读取 Office 文件", false, "部件数量超过限制")
		return r.write(path)
	}
	t, err := sta()
	if err != nil {
		r.add("OLE 初始化", false, err.Error())
		return r.write(path)
	}
	var media []string // the pictures Office stored (an OLE object's picture is one of these)
	// where the file shows the objects (PowerPoint: on which slide size)
	budget := inspectBudget{left: inspectMaxExpanded}
	readPart := func(f *zip.File) ([]byte, bool) {
		b, err := budget.read(f)
		if err != nil {
			r.add("读取 Office 部件", false, "%s", err.Error())
		}
		return b, err == nil
	}
	var slideW, slideH int64
	for _, f := range zr.File {
		if f.Name == "ppt/presentation.xml" {
			data, ok := readPart(f)
			if !ok {
				return r.write(path)
			}
			slideW, slideH = slideSize(data)
		}
	}
	var frames []fileFrame
	for _, f := range zr.File {
		if framePartRe.MatchString(f.Name) {
			data, ok := readPart(f)
			if !ok {
				return r.write(path)
			}
			frames = append(frames, officeFrames(f.Name, data, slideW, slideH)...)
		}
	}
	for _, f := range zr.File {
		if mediaPartRe.MatchString(f.Name) {
			media = append(media, f.Name)
		}
		if !embedPartRe.MatchString(f.Name) {
			continue
		}
		o := inspectedObject{Part: f.Name}
		b, ok := readPart(f)
		if !ok {
			return r.write(path)
		}
		if err = t.call(func() error {
			stg, err := openMemStorage(b)
			if err != nil {
				o.Error = err.Error()
				return nil
			}
			defer comRelease(stg)
			var cls windows.GUID
			if hr, _, _ := procReadClassStg.Call(stg, uintptr(unsafe.Pointer(&cls))); failed(hr) {
				return hrErr("ReadClassStg", hr)
			}
			o.Class = cls.String()
			if cls != clsidOpenDraw {
				return nil
			}
			o.Ours = true
			o.Version = storedVersion(stg)
			doc, emf, err := readObjectStorage(stg)
			if err != nil {
				o.Error = err.Error()
				return nil
			}
			o.Summary = "（空）"
			if doc != nil {
				if o.Summary, err = docSummary(doc); err != nil {
					o.Error = err.Error()
				}
			}
			o.Width, o.Height, _ = emfFrame(emf)
			if p, ok := readOlePres(stg); ok {
				o.CacheWidth, o.CacheHeight, o.CacheData = p.Width, p.Height, p.Describe()
			}
			return nil
		}); err != nil {
			r.add("检查嵌入对象", false, "%s", err.Error())
			return r.write(path)
		}
		objs = append(objs, o)
	}
	n := 0
	for _, o := range objs {
		if o.Ours {
			n++
			r.add("OpenDraw 对象 "+o.Part, o.Error == "", "%s（OpenDraw %s 写入）%s", o.Summary, o.Version, o.Error)
		}
	}
	r.add("找到 OpenDraw 对象", n > 0, "%d 个（嵌入对象共 %d 个）", n, len(objs))
	r.Extra = map[string]any{"Objects": objs, "Media": media, "Frames": frames}
	return r.write(path)
}
