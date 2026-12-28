//go:build windows

package main

// The Word / PowerPoint part of the diagnosis runs in a process of its own
// (OpenDraw.exe --office-diag-worker word|ppt <report folder> <work folder>),
// started by the diagnosis: a call into Office that never returns then holds
// up only this process, which the diagnosis can end and go on.
//
// Before each step the worker writes the step to <part>-stage.txt; its
// findings go to <part>-results.jsonl, one line each, as they come; the
// Office process it talks to (identified by Office's own window handle) to
// <part>-office.json, so that only that process is ever ended. Steps form
// flows (the blank document, the inserted object, the pasted object): after a
// failed step the rest of its flow is not carried out, the other flows are.

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	ole "github.com/go-ole/go-ole"
	"github.com/go-ole/go-ole/oleutil"
	"golang.org/x/sys/windows"
)

// officeOwned is what the worker tells the diagnosis about the Office process
// it uses.
type officeOwned struct {
	Name    string // WINWORD.EXE / POWERPNT.EXE
	Pid     uint32
	Created int64
	Shared  bool // it was running before the worker asked for it, or not started by automation: never ended, never quit with documents open
	Version string
	Bits    int
	Docs    []string `json:",omitempty"` // the documents / presentations of the worker open now (their names): only their windows are the diagnosis's own
	Keep    bool     `json:",omitempty"` // the worker left it running because it holds something else (or that could not be told): never ended
}

type wstep struct {
	title string
	flow  int // 0: the start (everything else depends on it)
	run   func() error
}

type officeWorker struct {
	clipSequence uint32
	key, part    string // word / Word, ppt / PowerPoint
	dir, work    string
	t            *staThread
	res          *os.File
	app          *ole.IDispatch
	before       map[uint32]string
	startedAt    int64  // FILETIME when the worker asked for Office
	alerts       int32  // DisplayAlerts while the check runs
	alertsOld    *int64 // set only after this worker actually changed DisplayAlerts
	owned        *officeOwned
	docs         []string // names of its documents open now (see addDoc)
	exe          string
}

// runOfficeWorker is the worker's main: exit code 0 when it got to the end
// (its findings say how the checks went).
func runOfficeWorker(key, dir, work string) int {
	w := &officeWorker{key: key, dir: dir, work: work}
	switch key {
	case "word":
		w.part = "Word"
	case "ppt":
		w.part = "PowerPoint"
	default:
		return 64
	}
	w.exe, _ = os.Executable()
	f, err := os.OpenFile(filepath.Join(dir, key+"-results.jsonl"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		return 3
	}
	w.res = f
	defer f.Close()
	_ = os.MkdirAll(work, 0o755)
	done := func() { _ = os.WriteFile(filepath.Join(dir, key+"-done"), []byte("done"), 0o644) }
	t, err := sta()
	if err != nil {
		w.item(w.part+"：OLE 初始化", diagFail, err.Error())
		done() // finished (without having asked for Office)
		return 1
	}
	w.t = t
	// the application reference goes on the COM thread, before the worker ends
	defer func() {
		_ = w.com(func() error {
			if w.app != nil {
				w.app.Release()
				w.app = nil
			}
			return nil
		})
		// Releasing a COM proxy can block after Quit. This marker means the
		// release really returned; the controller also requires process exit.
		done()
	}()
	var steps []wstep
	if key == "word" {
		steps = w.wordSteps()
	} else {
		steps = w.pptSteps()
	}
	titles := make([]string, len(steps))
	for i, s := range steps {
		titles[i] = s.title
	}
	if b, err := json.Marshal(titles); err == nil {
		_ = os.WriteFile(filepath.Join(dir, key+"-plan.json"), b, 0o644)
	}
	failedFlow := map[int]bool{}
	stopFile := filepath.Join(dir, key+"-stop")
	stopped := false
	for i, s := range steps {
		if failedFlow[s.flow] || failedFlow[0] {
			continue
		}
		// asked to stop: only the last step (closing its documents, quitting)
		if !stopped {
			if _, err := os.Stat(stopFile); err == nil {
				stopped = true
			}
		}
		if stopped && s.flow != -1 {
			continue
		}
		w.stage(s.title)
		if err := s.run(); err != nil {
			w.item(s.title, diagFail, comErrText(err))
			failedFlow[s.flow] = true
			// the rest of this flow (of everything, when the start failed)
			var rest []string
			for _, r := range steps[i+1:] {
				if (r.flow == s.flow || s.flow == 0) && r.flow != -1 {
					rest = append(rest, r.title)
				}
			}
			if len(rest) > 0 {
				w.item(w.part+"：后续步骤", diagSkipped, "前一步失败，没有执行："+strings.Join(rest, "、"))
			}
		}
	}
	// what follows (releasing Office, the process ending) can take a while:
	// say so instead of "done" (1.0.16 showed "结束" for about a minute)
	w.stage(w.part + "：释放 Office 连接，退出检查进程")
	return 0
}

func (w *officeWorker) stage(step string) {
	_ = os.WriteFile(filepath.Join(w.dir, w.key+"-stage.txt"), []byte(stageLine(time.Now().UnixMilli(), step)), 0o644)
}

func (w *officeWorker) item(name, status, detail string) {
	b, _ := json.Marshal(DiagItem{Part: w.part, Name: name, Status: status, Detail: detail})
	_, _ = w.res.Write(append(b, '\n'))
	_ = w.res.Sync()
}

// com runs fn on the COM thread.
func (w *officeWorker) com(fn func() error) error { return w.t.call(fn) }

// ---------------------------------------------------------------- automation

func axCall(d *ole.IDispatch, name string, args ...interface{}) (*ole.VARIANT, error) {
	if d == nil {
		return nil, errors.New("对象不存在")
	}
	return oleutil.CallMethod(d, name, args...)
}

func axGet(d *ole.IDispatch, name string, args ...interface{}) (*ole.VARIANT, error) {
	if d == nil {
		return nil, errors.New("对象不存在")
	}
	return oleutil.GetProperty(d, name, args...)
}

func axPut(d *ole.IDispatch, name string, args ...interface{}) error {
	if d == nil {
		return errors.New("对象不存在")
	}
	v, err := oleutil.PutProperty(d, name, args...)
	if v != nil {
		_ = v.Clear()
	}
	return err
}

// axObj: the object a call or property returns (the caller releases it).
func axObj(v *ole.VARIANT, err error) (*ole.IDispatch, error) {
	if err != nil {
		return nil, err
	}
	if d := v.ToIDispatch(); d != nil {
		return d, nil
	}
	_ = v.Clear()
	return nil, errors.New("没有返回对象")
}

// axPath: obj.a.b.c (each step a property; numbers are Item indexes).
func axPath(d *ole.IDispatch, path ...interface{}) (*ole.IDispatch, error) {
	cur := d
	cur.AddRef()
	for _, p := range path {
		var next *ole.IDispatch
		var err error
		switch x := p.(type) {
		case string:
			next, err = axObj(axGet(cur, x))
		case int:
			next, err = axObj(axCall(cur, "Item", int32(x)))
		}
		cur.Release()
		if err != nil {
			return nil, err
		}
		cur = next
	}
	return cur, nil
}

func axDone(v *ole.VARIANT, err error) error {
	if v != nil {
		_ = v.Clear()
	}
	return err
}

func axInt(v *ole.VARIANT, err error) (int64, error) {
	if err != nil {
		return 0, err
	}
	defer v.Clear()
	switch v.VT {
	case ole.VT_I2, ole.VT_UI2:
		return int64(int16(v.Val)), nil
	case ole.VT_I4, ole.VT_INT, ole.VT_UI4, ole.VT_UINT:
		return int64(int32(v.Val)), nil
	case ole.VT_I8, ole.VT_UI8:
		return v.Val, nil
	case ole.VT_R4:
		return int64(math.Float32frombits(uint32(v.Val))), nil
	case ole.VT_R8:
		return int64(math.Float64frombits(uint64(v.Val))), nil
	}
	return 0, fmt.Errorf("不是数字（类型 %d）", v.VT)
}

func axFloat(v *ole.VARIANT, err error) (float64, error) {
	if err != nil {
		return 0, err
	}
	defer v.Clear()
	switch v.VT {
	case ole.VT_R4:
		return float64(math.Float32frombits(uint32(v.Val))), nil
	case ole.VT_R8:
		return math.Float64frombits(uint64(v.Val)), nil
	case ole.VT_I2:
		return float64(int16(v.Val)), nil
	case ole.VT_I4, ole.VT_INT:
		return float64(int32(v.Val)), nil
	}
	return 0, fmt.Errorf("不是数字（类型 %d）", v.VT)
}

func axString(v *ole.VARIANT, err error) (string, error) {
	if err != nil {
		return "", err
	}
	defer v.Clear()
	return v.ToString(), nil
}

// comErrText says in words why a call into Office failed.
func comErrText(err error) string {
	var oe *ole.OleError
	if errors.As(err, &oe) {
		hr := uint32(oe.Code())
		why := ""
		switch hr {
		case 0x80010001, 0x8001010A:
			why = "对方程序正忙（可能开着对话框）"
		case 0x80010108, 0x800706BA, 0x800706BE:
			why = "对方程序已经断开"
		case 0x80020009: // DISP_E_EXCEPTION: Office's own message
			why = "Office 报错"
		}
		d := strings.TrimSpace(oe.Description())
		s := fmt.Sprintf("0x%08X", hr)
		if why != "" {
			s = why + "（" + s + "）"
		}
		if d != "" {
			s += "：" + d
		}
		return s
	}
	return err.Error()
}

// ---------------------------------------------------------------- shared pieces

// start creates the Office application and remembers which programs of that
// name ran before (a single-instance PowerPoint may answer with one of them).
func (w *officeWorker) start(progID, exeName string, alerts int32) error {
	w.startedAt = nowFiletime()
	w.before = map[uint32]string{}
	for pid, name := range processNames() {
		if strings.EqualFold(name, exeName) {
			w.before[pid] = name
		}
	}
	return w.com(func() error {
		unk, err := oleutil.CreateObject(progID)
		if err != nil {
			return fmt.Errorf("无法启动 %s：%s", w.part, comErrText(err))
		}
		d, err := unk.QueryInterface(ole.IID_IDispatch)
		unk.Release()
		if err != nil {
			return err
		}
		w.app = d
		w.alerts = alerts
		return nil
	})
}

// quiet turns Office's alert boxes off – only in an Office of the check's
// own (a PowerPoint the user had open stays as it was). On the COM thread.
func (w *officeWorker) quiet() {
	w.setAlerts(true, w.readAlerts, w.writeAlerts)
}

// unquiet puts DisplayAlerts back, when Office stays running. On the COM thread.
func (w *officeWorker) unquiet() {
	w.setAlerts(false, w.readAlerts, w.writeAlerts)
}

func (w *officeWorker) readAlerts() (int64, error) {
	return axInt(axGet(w.app, "DisplayAlerts"))
}

func (w *officeWorker) writeAlerts(v int32) error {
	return axPut(w.app, "DisplayAlerts", v)
}

func (w *officeWorker) setAlerts(quiet bool, read func() (int64, error), write func(int32) error) {
	if w.owned == nil || w.owned.Shared || quiet == (w.alertsOld != nil) {
		return
	}
	v, err := read()
	if err != nil || int64(int32(v)) != v {
		return
	}
	if quiet {
		if v != int64(w.alerts) && write(w.alerts) == nil {
			w.alertsOld = &v
		}
	} else if v != int64(w.alerts) || write(int32(*w.alertsOld)) == nil {
		// Another client may have changed it since our last call.
		w.alertsOld = nil
	}
}

// own records the Office process behind a window handle Office gave out.
// Without a handle (Word before 2013 has no Window.Hwnd) the one new process
// of that name started by automation since the worker asked for it is taken.
func (w *officeWorker) own(hwnd int64, exeName string) {
	if w.owned != nil {
		return
	}
	var pid uint32
	how := "按窗口"
	if hwnd != 0 {
		pid = windowPid(uintptr(hwnd))
	}
	if pid == 0 {
		var news []uint32
		for p, name := range processNames() {
			if _, old := w.before[p]; old || !strings.EqualFold(name, exeName) {
				continue
			}
			if c, ok := processCreated(p); ok && c >= w.startedAt && byAutomation(processCommandLineAt(p, c)) {
				news = append(news, p)
			}
		}
		if len(news) != 1 {
			return
		}
		pid, how = news[0], "按新启动的进程"
	}
	name := processNames()[pid]
	if !strings.EqualFold(name, exeName) {
		w.item(w.part+"：识别进程", checkInfo, fmt.Sprintf("窗口属于 %s（%d），不是 %s：不会结束它", name, pid, exeName))
		return
	}
	created, ok := processCreated(pid)
	if !ok || created == 0 {
		w.item(w.part+"：识别进程", checkInfo, fmt.Sprintf("读不到 %s（进程 %d）的启动时间：检查不会结束它", name, pid))
		return
	}
	_, shared := w.before[pid]
	if !shared && (created < w.startedAt || !byAutomation(processCommandLineAt(pid, created))) {
		shared = true // started by the user (or that cannot be read): never ended
	}
	o := &officeOwned{Name: name, Pid: pid, Created: created, Shared: shared}
	_ = w.com(func() error {
		o.Version, _ = axString(axGet(w.app, "Version"))
		return nil
	})
	if h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid); err == nil {
		var wow bool
		if windows.IsWow64Process(h, &wow) == nil {
			o.Bits = map[bool]int{true: 32, false: 64}[wow]
		}
		windows.CloseHandle(h)
	}
	w.owned = o
	w.writeOwned()
	d := fmt.Sprintf("%s %s，%d 位，进程 %d", w.part, o.Version, o.Bits, pid)
	if how != "按窗口" {
		d += "（" + how + "识别）"
	}
	if shared {
		d += "（之前已在运行或不是由检查启动的：检查不会结束或退出它）"
	}
	w.item(w.part+"：版本", checkInfo, d)
}

// The names of the worker's documents open now (as Office shows them in
// window titles). Only file I/O: safe to call on the COM thread too. A name
// is added before the call that opens or saves under it (a call that hangs
// leaves a window that is still known as the diagnosis's), and dropped once
// the document is closed or renamed.
func (w *officeWorker) addDoc(name string) {
	if name == "" {
		return
	}
	for _, n := range w.docs {
		if n == name {
			return
		}
	}
	w.docs = append(w.docs, name)
	w.writeOwned()
}

func (w *officeWorker) dropDoc(name string) {
	for i, n := range w.docs {
		if n == name {
			w.docs = append(w.docs[:i:i], w.docs[i+1:]...)
			w.writeOwned()
			return
		}
	}
}

func (w *officeWorker) writeOwned() {
	if w.owned == nil {
		return
	}
	w.owned.Docs = append([]string(nil), w.docs...)
	if b, err := json.Marshal(w.owned); err == nil {
		_ = os.WriteFile(filepath.Join(w.dir, w.key+"-office.json"), b, 0o644)
	}
}

// docName: a document's or presentation's name (on the COM thread).
func docName(d *ole.IDispatch) string {
	n, _ := axString(axGet(d, "Name"))
	return n
}

// closeOurs closes, without saving, the documents of a collection
// (Documents / Presentations) that are the check's own and still open – one
// whose Close failed earlier. On the COM thread.
func (w *officeWorker) closeOurs(coll string, closeArgs ...interface{}) {
	ours := map[string]bool{}
	for _, n := range w.docs {
		ours[n] = true
	}
	all, err := axObj(axGet(w.app, coll))
	if err != nil {
		return
	}
	defer all.Release()
	n, _ := axInt(axGet(all, "Count"))
	for i := n; i >= 1; i-- {
		d, err := axObj(axCall(all, "Item", int32(i)))
		if err != nil {
			continue
		}
		if nm := docName(d); ours[nm] && axDone(axCall(d, "Close", closeArgs...)) == nil {
			w.dropDoc(nm)
		}
		d.Release()
	}
}

// keep: the Office program stays – it holds something not the check's own
// (or that could not be told); the diagnosis never ends it.
func (w *officeWorker) keep() {
	if w.owned != nil && !w.owned.Keep {
		w.owned.Keep = true
		w.writeOwned()
	}
}

// waitServers waits until the OpenDraw that COM started for this step (since
// `since`) has ended: the stand-in writes its drawing and goes.
func waitServers(since int64, max time.Duration) bool {
	time.Sleep(800 * time.Millisecond)
	deadline := time.Now().Add(max)
	for time.Now().Before(deadline) {
		if len(embeddedServers(since)) == 0 {
			return true
		}
		time.Sleep(400 * time.Millisecond)
	}
	return false
}

// runSelf runs OpenDraw.exe with a switch and reads its JSON report.
func (w *officeWorker) runSelf(timeout time.Duration, report string, args ...string) (*testReport, int, error) {
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()
	cmd := exec.Command(w.exe, append(args, report)...)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	job := newKillJob()
	defer job.close()
	if err := startProbeInJob(cmd, job); err != nil {
		return nil, -1, err
	}
	exited := make(chan struct{})
	var err error
	go func() { err = waitJobCommand(cmd); close(exited) }()
	select {
	case <-exited:
	case <-ctx.Done():
		if gone, why := stopDiagHelper(cmd, exited, diagHelperExitLimit); !gone {
			return nil, -1, fmt.Errorf("%d 秒内没有结束；%s", int(timeout/time.Second), why)
		}
		return nil, -1, fmt.Errorf("%d 秒内没有结束，已结束本次辅助进程", int(timeout/time.Second))
	}
	code := -1
	if cmd.ProcessState != nil {
		code = cmd.ProcessState.ExitCode()
	}
	if ctx.Err() != nil {
		return nil, code, fmt.Errorf("%s 秒内没有结束", fmt.Sprint(int(timeout/time.Second)))
	}
	b, rerr := os.ReadFile(report)
	if rerr != nil {
		if err == nil {
			err = rerr
		}
		return nil, code, err
	}
	var r testReport
	if err := json.Unmarshal(b, &r); err != nil {
		return nil, code, err
	}
	return &r, code, nil
}

type inspectExtra struct {
	Objects []inspectedObject
	Media   []string
	Frames  []fileFrame
}

// inspect reads the OpenDraw object back out of a saved file: its drawing
// must be one of `want`, written by this OpenDraw. Returns the summary found.
func (w *officeWorker) inspect(file, name string, want ...string) string {
	rep := filepath.Join(w.dir, "inspect-"+strings.TrimSuffix(filepath.Base(file), filepath.Ext(file))+"-"+fmt.Sprint(time.Now().UnixMilli()%100000)+".json")
	r, _, err := w.runSelf(60*time.Second, rep, "--ole-inspect", file)
	if err != nil {
		w.item(name, diagFail, "读回失败："+err.Error())
		return ""
	}
	var ex inspectExtra
	if b, err := json.Marshal(r.Extra); err == nil {
		_ = json.Unmarshal(b, &ex)
	}
	var o *inspectedObject
	for i := range ex.Objects {
		if ex.Objects[i].Ours {
			o = &ex.Objects[i]
			break
		}
	}
	if o == nil {
		w.item(name, diagFail, fmt.Sprintf("文件中没有 OpenDraw 对象（嵌入对象 %d 个）", len(ex.Objects)))
		return ""
	}
	ok := false
	for _, x := range want {
		if o.Summary == x {
			ok = true
		}
	}
	verOK := o.Version == AppVersion || (o.Summary == testSummaryEmpty && o.Version == "")
	by := "没有写入版本"
	if o.Version != "" {
		by = "由 OpenDraw " + o.Version + " 写入"
	}
	if !verOK {
		by += "，应为本程序 " + AppVersion + "：双击启动的是另一个 OpenDraw"
	}
	d := fmt.Sprintf("文件中的 OpenDraw 对象：%s（期望 %s），%s", orText(o.Summary, "无"), strings.Join(want, " 或 "), by)
	if o.Width > 0 {
		d += "；图框 " + sizeText(o.Width, o.Height)
	}
	if o.CacheWidth > 0 {
		d += "；缓存 " + sizeText(o.CacheWidth, o.CacheHeight)
		if o.CacheData != "" {
			d += "（" + o.CacheData + "）"
		}
	}
	var media []string
	for _, m := range ex.Media {
		media = append(media, filepath.Base(m))
	}
	d += "；图片：" + orText(strings.Join(media, ", "), "无")
	st := diagFail
	if ok && verOK && o.Error == "" {
		st = diagPass
	}
	if o.Error != "" {
		d += "；" + o.Error
	}
	w.item(name, st, d)
	// apart from the data: whether the saved file shows the object
	if len(ex.Frames) == 0 {
		w.item(name+"（文件中的显示）", probeUnconfirmed, "文档中未找到对象的显示位置")
	} else {
		ok, why := ex.Frames[0].Shown()
		w.item(name+"（文件中的显示）", map[bool]string{true: diagPass, false: diagFail}[ok], why)
	}
	return o.Summary
}

func orText(s, alt string) string {
	if s == "" {
		return alt
	}
	return s
}

// the test drawings the stand-in writes: A into an empty object, B into A
const testSummaryEmpty = "（空）"

func afterEdit(before string) string {
	if before == testSummaryA {
		return testSummaryB
	}
	return testSummaryA
}

var procClipboardSequence = user32.NewProc("GetClipboardSequenceNumber")

func clipboardSequenceMatches(want uint32) bool {
	got, _, _ := procClipboardSequence.Call()
	return want != 0 && uint32(got) == want
}

// Only read the exact synthetic fragment format, under the clipboard lock.
// Capture its sequence in the process that published it after OleFlushClipboard.
func diagnosticSampleSequence(want []byte) (uint32, error) {
	if err := openClipboard(); err != nil {
		return 0, err
	}
	defer procCloseClipboard.Call()
	mismatch := fmt.Errorf("测试剪贴板已变化，本步已停止")
	h, _, _ := procGetClipboardData.Call(uintptr(cfFragment))
	if h == 0 {
		return 0, mismatch
	}
	size, _, _ := procGlobalSize.Call(h)
	if size < uintptr(len(want)+1) || size > uintptr(len(want)+64) {
		return 0, mismatch
	}
	ptr, _, _ := procGlobalLock.Call(h)
	if ptr == 0 {
		return 0, mismatch
	}
	defer procGlobalUnlock.Call(h)
	b := make([]byte, len(want)+1)
	var copied uintptr
	if err := windows.ReadProcessMemory(windows.CurrentProcess(), ptr, &b[0], uintptr(len(b)), &copied); err != nil || copied != uintptr(len(b)) {
		return 0, mismatch
	}
	if !bytes.Equal(b[:len(want)], want) || b[len(want)] != 0 {
		return 0, mismatch
	}
	seq, _, _ := procClipboardSequence.Call()
	if uint32(seq) == 0 {
		return 0, mismatch
	}
	return uint32(seq), nil
}

func (w *officeWorker) checkSample() error {
	if !clipboardSequenceMatches(w.clipSequence) {
		return fmt.Errorf("测试剪贴板已变化，本步已停止")
	}
	return nil
}

// copyTest puts a test drawing on the clipboard, as Ctrl+J does: test
// drawing A (a synthetic picture), or with real the sample the program's own
// renderer made (pyridine).
func (w *officeWorker) copyTest(real bool) func() error {
	return func() error {
		name, args := "Ctrl+J 复制（测试结构 A）", []string{"--ole-copy-test"}
		if real {
			name, args = "Ctrl+J 复制（正式渲染样本：吡啶）", []string{"--ole-copy-test", "real"}
		}
		w.clipSequence = 0
		r, code, err := w.runSelf(30*time.Second, filepath.Join(w.dir, w.key+map[bool]string{true: "-copy-real.json", false: "-copy.json"}[real]), args...)
		if err == nil && code != 0 {
			err = fmt.Errorf("退出码 %d", code)
		}
		if err == nil && r != nil {
			w.clipSequence = r.ClipboardSequence
			err = w.checkSample()
		}
		if err != nil {
			w.item(name, diagFail, err.Error())
			return err
		}
		w.item(name, diagPass, "")
		return nil
	}
}

// how a shown size is judged
const (
	sizeRef     = iota // reported only
	sizeAssert         // must match the frame (shownSizeOK)
	sizeAssertR        // the real-renderer sample: must match within shownSizeRealOK
)

// The synthetic test pictures are drawn against the screen (testEMF), so
// Office scales them by the screen's pixel size: their shown size is a
// probe of that, not of what Ctrl+J gives.
const syntheticNote = "合成测试图以屏幕为参考设备绘制，Office 按屏幕像素换算显示，会与图框不同；只作参考，显示尺寸以“正式渲染样本”一项为准"

// shownSize reports the size Office shows the object in (points).
func (w *officeWorker) shownSize(name string, shape *ole.IDispatch, cx, cy int32, mode int, note string) {
	var wPt, hPt float64
	err := w.com(func() error {
		var err error
		if wPt, err = axFloat(axGet(shape, "Width")); err != nil {
			return err
		}
		hPt, err = axFloat(axGet(shape, "Height"))
		return err
	})
	if err != nil {
		w.item(name, probeUnconfirmed, "读不到尺寸："+comErrText(err))
		return
	}
	d := fmt.Sprintf("%.2f × %.2f pt（图框 %.2f × %.2f pt，即 %s）", wPt, hPt, himetricToPt(cx), himetricToPt(cy), sizeText(cx, cy))
	st := checkInfo
	switch mode {
	case sizeAssert:
		st = map[bool]string{true: diagPass, false: diagFail}[shownSizeOK(wPt, hPt, cx, cy)]
	case sizeAssertR:
		st = map[bool]string{true: diagPass, false: diagFail}[shownSizeRealOK(wPt, hPt, cx, cy)]
		d += fmt.Sprintf("；相差 %s（允许 1%% 或 0.3 pt）", sizeDiffText(wPt, hPt, cx, cy))
	}
	if note != "" {
		d += "。" + note
	}
	w.item(name, st, d)
}

// geometry checks, apart from the data, that the object can be seen where
// Office put it: a size above zero and, on a slide, a position that overlaps
// the slide, and not hidden. page: the presentation (nil for a Word inline
// object, which has no position of its own).
func (w *officeWorker) geometry(name string, shape, page *ole.IDispatch) {
	var wPt, hPt, l, t, sw, sh float64
	vis := visUnknown // until read (see shapeVisible)
	var visErr error
	err := w.com(func() error {
		var err error
		if wPt, err = axFloat(axGet(shape, "Width")); err != nil {
			return err
		}
		if hPt, err = axFloat(axGet(shape, "Height")); err != nil {
			return err
		}
		if page == nil {
			return nil
		}
		if l, err = axFloat(axGet(shape, "Left")); err != nil {
			return err
		}
		if t, err = axFloat(axGet(shape, "Top")); err != nil {
			return err
		}
		if v, err := axInt(axGet(shape, "Visible")); err == nil {
			vis = v
		} else {
			visErr = err
		}
		if sw, err = axFloat(axPath2(page, "PageSetup", "SlideWidth")); err != nil {
			return err
		}
		sh, err = axFloat(axPath2(page, "PageSetup", "SlideHeight"))
		return err
	})
	if err != nil {
		w.item(name, probeUnconfirmed, "读不到位置或尺寸："+comErrText(err))
		return
	}
	ok, d := shapeVisible(wPt, hPt, l, t, sw, sh, vis, page != nil)
	st := map[bool]string{true: diagPass, false: diagFail}[ok]
	if ok && page != nil && vis == visUnknown {
		st = probeUnconfirmed // size and place are right, whether it is hidden is not known
	}
	if page != nil && visErr != nil {
		d += "（读取 Visible：" + comErrText(visErr) + "）"
	}
	w.item(name, st, d)
}

// ---------------------------------------------------------------- Word

func (w *officeWorker) wordSteps() []wstep {
	const prog = "OpenDraw.Structure.1"
	var d *ole.IDispatch
	insertFile := filepath.Join(w.work, diagnosticDocument(currentTestToken(), "word-insert.docx"))
	pasteFile := filepath.Join(w.work, diagnosticDocument(currentTestToken(), "word-paste.docx"))
	realFile := filepath.Join(w.work, "word-real-sample.docx")
	var s1 string
	first := func(doc *ole.IDispatch) (*ole.IDispatch, error) {
		n, err := axInt(axPath2(doc, "InlineShapes", "Count"))
		if err == nil && n >= 1 {
			return axPath(doc, "InlineShapes", 1)
		}
		return axPath(doc, "Shapes", 1)
	}
	progOf := func(shape *ole.IDispatch) string {
		f, err := axPath(shape, "OLEFormat")
		if err != nil {
			return "（不是 OLE 对象）"
		}
		defer f.Release()
		s, _ := axString(axGet(f, "ProgID"))
		return s
	}
	ownWord := func(doc *ole.IDispatch) {
		if w.owned != nil {
			return
		}
		var hwnd int64
		_ = w.com(func() error {
			win, err := axPath(doc, "ActiveWindow")
			if err != nil {
				return err
			}
			defer win.Release()
			hwnd, err = axInt(axGet(win, "Hwnd")) // Word 2013 and later
			return err
		})
		w.own(hwnd, "WINWORD.EXE")
		_ = w.com(func() error { w.quiet(); return nil })
	}
	// one document at a time: closed without saving (references are let go
	// on the COM thread, where they were made); dName: its name as Office
	// shows it, kept in w.docs while it is open
	var dName string
	closeDoc := func() error {
		if d == nil {
			return nil
		}
		return w.com(func() error {
			err := axDone(axCall(d, "Close", int32(0)))
			if err != nil {
				return err
			} // keep this exact proxy for a later retry
			d.Release()
			d = nil
			if err == nil { // one that would not close stays known (and is closed on quitting)
				w.dropDoc(dName)
			}
			dName = ""
			return err
		})
	}
	newDoc := func() error {
		if err := closeDoc(); err != nil {
			return err
		}
		return w.com(func() error {
			docs := mustDocs(w.app, "Documents")
			if docs != nil {
				defer docs.Release()
			}
			var err error
			if d, err = axObj(axCall(docs, "Add")); err == nil {
				dName = docName(d)
				w.addDoc(dName)
			}
			return err
		})
	}
	open := func(file string) func() error {
		return func() error {
			if err := closeDoc(); err != nil {
				return err
			}
			base := filepath.Base(file)
			w.addDoc(base)
			err := w.com(func() error {
				docs := mustDocs(w.app, "Documents")
				if docs != nil {
					defer docs.Release()
				}
				var err error
				if d, err = axObj(axCall(docs, "Open", file)); err == nil {
					if dName = docName(d); dName != "" && dName != base {
						w.addDoc(dName)
						w.dropDoc(base)
					}
				}
				return err
			})
			if err == nil {
				ownWord(d)
			}
			return err
		}
	}
	saveAs := func(file string) func() error {
		return func() error {
			w.addDoc(filepath.Base(file))
			return w.com(func() error {
				err := axDone(axCall(d, "SaveAs2", file, int32(16)))
				if n := docName(d); n != "" && n != dName {
					w.dropDoc(dName)
					dName = n
					w.addDoc(n)
				}
				return err
			})
		}
	}
	save := func() error { return w.com(func() error { return axDone(axCall(d, "Save")) }) }
	edit := func(name string) func() error {
		return func() error {
			since := nowFiletime()
			err := w.com(func() error {
				sh, err := first(d)
				if err != nil {
					return err
				}
				defer sh.Release()
				f, err := axPath(sh, "OLEFormat")
				if err != nil {
					return err
				}
				defer f.Release()
				return axDone(axCall(f, "DoVerb", int32(0)))
			})
			if err != nil {
				return err
			}
			ok := waitServers(since, 40*time.Second)
			w.item(name, map[bool]string{true: diagPass, false: diagFail}[ok], map[bool]string{true: "", false: "OpenDraw 40 秒内没有写回并结束"}[ok])
			return nil
		}
	}
	return []wstep{
		{"Word：启动", 0, func() error { return w.start("Word.Application", "WINWORD.EXE", 0) }},
		{"Word：保存空白文档到临时材料目录（对照）", 1, func() error {
			if err := newDoc(); err != nil {
				return err
			}
			ownWord(d)
			file := filepath.Join(w.dir, "word-blank.docx")
			if err := saveAs(file)(); err != nil {
				return err
			}
			if err := closeDoc(); err != nil {
				return err
			}
			w.item("Word：保存空白文档（对照，临时材料目录）", diagPass, file)
			return nil
		}},
		{"Word：插入对象", 2, func() error {
			if err := newDoc(); err != nil {
				return err
			}
			ownWord(d)
			if err := saveAs(insertFile)(); err != nil {
				return err
			}
			since := nowFiletime()
			var p string
			err := w.com(func() error {
				shapes := mustDocs(d, "InlineShapes")
				if shapes != nil {
					defer shapes.Release()
				}
				sh, err := axObj(axCall(shapes, "AddOLEObject", prog))
				if err != nil {
					return err
				}
				defer sh.Release()
				p = progOf(sh)
				return nil
			})
			if err != nil {
				return err
			}
			ok := waitServers(since, 40*time.Second) && p == prog
			det := "ProgID = " + p
			if p == prog && !ok {
				det += "；OpenDraw 40 秒内没有写回并结束"
			}
			w.item("Word：插入 OpenDraw 对象", map[bool]string{true: diagPass, false: diagFail}[ok], det)
			var sh *ole.IDispatch
			if w.com(func() error { var err error; sh, err = first(d); return err }) == nil {
				w.geometry("Word：插入后的显示（尺寸）", sh, nil)
				_ = w.com(func() error { sh.Release(); return nil })
			} else {
				w.item("Word：插入后的显示（尺寸）", probeUnconfirmed, "未找到嵌入对象，无法核对")
			}
			return nil
		}},
		{"Word：保存（插入后）", 2, save},
		{"Word：关闭（插入后）", 2, closeDoc},
		{"Word：读回文件（插入后）", 2, func() error {
			s1 = w.inspect(insertFile, "Word：插入后保存", testSummaryA, testSummaryEmpty)
			return nil
		}},
		{"Word：重新打开（插入的对象）", 2, open(insertFile)},
		{"Word：双击编辑（插入的对象）", 2, func() error {
			if err := edit("Word：双击编辑（DoVerb）")(); err != nil {
				return err
			}
			var sh *ole.IDispatch
			if w.com(func() error { var err error; sh, err = first(d); return err }) == nil {
				w.geometry("Word：重新打开并编辑后的显示（尺寸）", sh, nil)
				_ = w.com(func() error { sh.Release(); return nil })
			} else {
				w.item("Word：重新打开并编辑后的显示（尺寸）", probeUnconfirmed, "未找到嵌入对象，无法核对")
			}
			return nil
		}},
		{"Word：保存（编辑后）", 2, save},
		{"Word：关闭（编辑后）", 2, closeDoc},
		{"Word：读回文件（编辑后）", 2, func() error { w.inspect(insertFile, "Word：编辑后保存", afterEdit(s1)); return nil }},
		{"Word：Ctrl+J 复制测试结构", 3, w.copyTest(false)},
		{"Word：粘贴", 3, func() error {
			if err := newDoc(); err != nil {
				return err
			}
			ownWord(d)
			var p string
			var sh *ole.IDispatch
			err := w.com(func() error {
				target, err := axObj(axCall(d, "Range", int32(0), int32(0)))
				if err != nil {
					return err
				}
				defer target.Release()
				if err := w.checkSample(); err != nil {
					return err
				}
				if err := axDone(axCall(target, "Paste")); err != nil {
					return err
				}
				if err := w.checkSample(); err != nil {
					return err
				}
				if sh, err = first(d); err != nil {
					return err
				}
				p = progOf(sh)
				return nil
			})
			if err != nil {
				if sh != nil {
					_ = w.com(func() error { sh.Release(); return nil })
				}
				return err
			}
			w.item("Word：粘贴为 OpenDraw 对象", map[bool]string{true: diagPass, false: diagFail}[p == prog], "ProgID = "+p)
			if p != prog {
				_ = w.com(func() error { sh.Release(); return nil })
				return fmt.Errorf("粘贴的对象类型与测试样本不符，本组检查已停止")
			}
			w.shownSize("Word：粘贴后的显示尺寸（合成测试图，参考）", sh, 3000, 1500, sizeRef, syntheticNote)
			w.geometry("Word：粘贴后的显示（尺寸）", sh, nil)
			_ = w.com(func() error { sh.Release(); return nil })
			return nil
		}},
		{"Word：保存（粘贴后）", 3, saveAs(pasteFile)},
		{"Word：关闭（粘贴后）", 3, closeDoc},
		{"Word：读回文件（粘贴后）", 3, func() error { w.inspect(pasteFile, "Word：粘贴后保存", testSummaryA); return nil }},
		{"Word：重新打开（粘贴的对象）", 3, open(pasteFile)},
		{"Word：双击编辑（粘贴的对象）", 3, func() error {
			if err := edit("Word：粘贴的对象再编辑")(); err != nil {
				return err
			}
			var sh *ole.IDispatch
			if w.com(func() error { var err error; sh, err = first(d); return err }) == nil {
				w.shownSize("Word：再编辑后的显示尺寸（合成测试图，参考）", sh, 3000, 2500, sizeRef, "")
				w.geometry("Word：重新打开并再编辑后的显示（尺寸）", sh, nil)
				_ = w.com(func() error { sh.Release(); return nil })
			} else {
				w.item("Word：重新打开并再编辑后的显示（尺寸）", probeUnconfirmed, "未找到嵌入对象，无法核对")
			}
			return nil
		}},
		{"Word：保存（再编辑后）", 3, save},
		{"Word：关闭（再编辑后）", 3, closeDoc},
		{"Word：读回文件（再编辑后）", 3, func() error { w.inspect(pasteFile, "Word：粘贴对象编辑后保存", testSummaryB); return nil }},
		{"Word：另存带对象的文档到临时材料目录（对照）", 3, func() error {
			if err := open(pasteFile)(); err != nil {
				return err
			}
			file := filepath.Join(w.dir, "word-paste-copy.docx")
			if err := saveAs(file)(); err != nil {
				return err
			}
			if err := closeDoc(); err != nil {
				return err
			}
			w.item("Word：保存带对象的文档（对照，临时材料目录）", diagPass, file)
			return nil
		}},
		// the size Office shows a drawing made as Ctrl+J makes one
		{"Word：Ctrl+J 复制正式渲染样本", 4, w.copyTest(true)},
		{"Word：粘贴正式渲染样本", 4, func() error {
			if err := newDoc(); err != nil {
				return err
			}
			ownWord(d)
			var p string
			var sh *ole.IDispatch
			err := w.com(func() error {
				target, err := axObj(axCall(d, "Range", int32(0), int32(0)))
				if err != nil {
					return err
				}
				defer target.Release()
				if err := w.checkSample(); err != nil {
					return err
				}
				if err := axDone(axCall(target, "Paste")); err != nil {
					return err
				}
				if err := w.checkSample(); err != nil {
					return err
				}
				if sh, err = first(d); err != nil {
					return err
				}
				p = progOf(sh)
				return nil
			})
			if err != nil {
				if sh != nil {
					_ = w.com(func() error { sh.Release(); return nil })
				}
				return err
			}
			w.item("Word：正式渲染样本粘贴为 OpenDraw 对象", map[bool]string{true: diagPass, false: diagFail}[p == prog], "ProgID = "+p)
			if p != prog {
				_ = w.com(func() error { sh.Release(); return nil })
				return fmt.Errorf("粘贴的对象类型与测试样本不符，本组检查已停止")
			}
			scx, scy, _ := emfFrame(sampleEMF)
			w.shownSize("Word：正式渲染样本粘贴后的显示尺寸", sh, scx, scy, sizeAssertR, "")
			w.geometry("Word：正式渲染样本粘贴后的显示（尺寸）", sh, nil)
			_ = w.com(func() error { sh.Release(); return nil })
			return nil
		}},
		{"Word：保存（正式渲染样本）", 4, saveAs(realFile)},
		{"Word：关闭（正式渲染样本）", 4, closeDoc},
		{"Word：读回文件（正式渲染样本）", 4, func() error {
			w.inspect(realFile, "Word：正式渲染样本粘贴后保存", sampleSummary)
			return nil
		}},
		{"Word：退出", -1, func() error {
			_ = closeDoc()
			keep := false
			err := w.com(func() error {
				// closeDoc above uses the exact proxy created by this worker;
				// never close another document merely because its name matches.
				// quit only a Word that holds nothing else (one not told apart
				// too: each request makes a Word of its own, and with no
				// document open nothing is lost); never one that ran before
				n, err := axInt(axPath2(w.app, "Documents", "Count"))
				if w.owned == nil || w.owned.Shared || err != nil || n > 0 {
					keep = true
					w.unquiet()
					return nil
				}
				return axDone(axCall(w.app, "Quit", int32(0)))
			})
			if keep {
				w.keep()
			}
			return err
		}},
	}
}

// mustDocs returns a collection property (nil on failure: the call on it fails then).
func mustDocs(d *ole.IDispatch, name string) *ole.IDispatch {
	c, err := axObj(axGet(d, name))
	if err != nil {
		return nil
	}
	return c
}

// axPath2: d.a.b as a value (the last step a property returning a value).
func axPath2(d *ole.IDispatch, obj, prop string) (*ole.VARIANT, error) {
	o, err := axObj(axGet(d, obj))
	if err != nil {
		return nil, err
	}
	defer o.Release()
	return axGet(o, prop)
}

// ---------------------------------------------------------------- PowerPoint

func (w *officeWorker) pptSteps() []wstep {
	const prog = "OpenDraw.Structure.1"
	const msoTrue, msoFalse = int32(-1), int32(0)
	const ppLayoutBlank, ppSaveAsOpenXML = int32(12), int32(24)
	var pres *ole.IDispatch
	insertFile := filepath.Join(w.work, diagnosticDocument(currentTestToken(), "ppt-insert.pptx"))
	pasteFile := filepath.Join(w.work, diagnosticDocument(currentTestToken(), "ppt-paste.pptx"))
	realFile := filepath.Join(w.work, "ppt-real-sample.pptx")
	var s3 string
	ownPPT := func() {
		if w.owned != nil {
			return
		}
		var hwnd int64
		_ = w.com(func() error { var err error; hwnd, err = axInt(axGet(w.app, "HWND")); return err })
		w.own(hwnd, "POWERPNT.EXE")
		_ = w.com(func() error { w.quiet(); return nil })
	}
	firstShape := func() (*ole.IDispatch, error) { return axPath(pres, "Slides", 1, "Shapes", 1) }
	progOf := func(shape *ole.IDispatch) string {
		f, err := axPath(shape, "OLEFormat")
		if err != nil {
			return "（不是 OLE 对象）"
		}
		defer f.Release()
		s, _ := axString(axGet(f, "ProgID"))
		return s
	}
	// one presentation at a time (references are let go on the COM thread,
	// where they were made); pName: its name as PowerPoint shows it, kept in
	// w.docs while it is open
	var pName string
	closePres := func() error {
		if pres == nil {
			return nil
		}
		return w.com(func() error {
			err := axDone(axCall(pres, "Close"))
			if err != nil {
				return err
			} // keep this exact proxy for a later retry
			pres.Release()
			pres = nil
			if err == nil { // one that would not close stays known (and is closed on quitting)
				w.dropDoc(pName)
			}
			pName = ""
			return err
		})
	}
	newPres := func() error {
		if err := closePres(); err != nil {
			return err
		}
		err := w.com(func() error {
			all := mustDocs(w.app, "Presentations")
			if all != nil {
				defer all.Release()
			}
			var err error
			if pres, err = axObj(axCall(all, "Add", msoTrue)); err != nil {
				return err
			}
			pName = docName(pres)
			w.addDoc(pName) // its window is there now
			slides := mustDocs(pres, "Slides")
			if slides != nil {
				defer slides.Release()
			}
			return axDone(axCall(slides, "Add", int32(1), ppLayoutBlank))
		})
		ownPPT()
		return err
	}
	open := func(file string) func() error {
		return func() error {
			if err := closePres(); err != nil {
				return err
			}
			base := filepath.Base(file)
			w.addDoc(base)
			return w.com(func() error {
				all := mustDocs(w.app, "Presentations")
				if all != nil {
					defer all.Release()
				}
				var err error
				if pres, err = axObj(axCall(all, "Open", file, msoFalse, msoFalse, msoTrue)); err == nil {
					if pName = docName(pres); pName != "" && pName != base {
						w.addDoc(pName)
						w.dropDoc(base)
					}
				}
				return err
			})
		}
	}
	saveAs := func(file string) func() error {
		return func() error {
			w.addDoc(filepath.Base(file))
			return w.com(func() error {
				err := axDone(axCall(pres, "SaveAs", file, ppSaveAsOpenXML))
				if n := docName(pres); n != "" && n != pName {
					w.dropDoc(pName)
					pName = n
					w.addDoc(n)
				}
				return err
			})
		}
	}
	save := func() error { return w.com(func() error { return axDone(axCall(pres, "Save")) }) }
	edit := func(name string) func() error {
		return func() error {
			since := nowFiletime()
			err := w.com(func() error {
				sh, err := firstShape()
				if err != nil {
					return err
				}
				defer sh.Release()
				f, err := axPath(sh, "OLEFormat")
				if err != nil {
					return err
				}
				defer f.Release()
				return axDone(axCall(f, "DoVerb"))
			})
			if err != nil {
				return err
			}
			ok := waitServers(since, 40*time.Second)
			w.item(name, map[bool]string{true: diagPass, false: diagFail}[ok], map[bool]string{true: "", false: "OpenDraw 40 秒内没有写回并结束"}[ok])
			return nil
		}
	}
	return []wstep{
		{"PowerPoint：启动", 0, func() error {
			if err := w.start("PowerPoint.Application", "POWERPNT.EXE", 1); err != nil { // ppAlertsNone
				return err
			}
			ownPPT()
			return nil
		}},
		{"PowerPoint：保存空白演示文稿到临时材料目录（对照）", 1, func() error {
			if err := newPres(); err != nil {
				return err
			}
			file := filepath.Join(w.dir, "ppt-blank.pptx")
			if err := saveAs(file)(); err != nil {
				return err
			}
			if err := closePres(); err != nil {
				return err
			}
			w.item("PowerPoint：保存空白演示文稿（对照，临时材料目录）", diagPass, file)
			return nil
		}},
		{"PowerPoint：插入对象", 2, func() error {
			if err := newPres(); err != nil {
				return err
			}
			if err := saveAs(insertFile)(); err != nil {
				return err
			}
			since := nowFiletime()
			var p string
			err := w.com(func() error {
				shapes, err := axPath(pres, "Slides", 1, "Shapes")
				if err != nil {
					return err
				}
				defer shapes.Release()
				sh, err := axObj(axCall(shapes, "AddOLEObject", int32(100), int32(100), int32(-1), int32(-1), prog))
				if err != nil {
					return err
				}
				defer sh.Release()
				p = progOf(sh)
				return nil
			})
			if err != nil {
				return err
			}
			ok := waitServers(since, 40*time.Second) && p == prog
			det := "ProgID = " + p
			if p == prog && !ok {
				det += "；OpenDraw 40 秒内没有写回并结束"
			}
			w.item("PowerPoint：插入 OpenDraw 对象", map[bool]string{true: diagPass, false: diagFail}[ok], det)
			var sh *ole.IDispatch
			if w.com(func() error { var err error; sh, err = firstShape(); return err }) == nil {
				w.geometry("PowerPoint：插入后的显示（位置与尺寸）", sh, pres)
				_ = w.com(func() error { sh.Release(); return nil })
			} else {
				w.item("PowerPoint：插入后的显示（位置与尺寸）", probeUnconfirmed, "未找到嵌入对象，无法核对")
			}
			return nil
		}},
		{"PowerPoint：保存（插入后）", 2, save},
		{"PowerPoint：关闭（插入后）", 2, closePres},
		{"PowerPoint：读回文件（插入后）", 2, func() error {
			s3 = w.inspect(insertFile, "PowerPoint：插入后保存", testSummaryA, testSummaryEmpty)
			return nil
		}},
		{"PowerPoint：重新打开（插入的对象）", 2, open(insertFile)},
		{"PowerPoint：双击编辑（插入的对象）", 2, func() error {
			if err := edit("PowerPoint：双击编辑（DoVerb）")(); err != nil {
				return err
			}
			var sh *ole.IDispatch
			if w.com(func() error { var err error; sh, err = firstShape(); return err }) == nil {
				w.geometry("PowerPoint：重新打开并编辑后的显示（位置与尺寸）", sh, pres)
				_ = w.com(func() error { sh.Release(); return nil })
			} else {
				w.item("PowerPoint：重新打开并编辑后的显示（位置与尺寸）", probeUnconfirmed, "未找到嵌入对象，无法核对")
			}
			return nil
		}},
		{"PowerPoint：保存（编辑后）", 2, save},
		{"PowerPoint：关闭（编辑后）", 2, closePres},
		{"PowerPoint：读回文件（编辑后）", 2, func() error { w.inspect(insertFile, "PowerPoint：编辑后保存", afterEdit(s3)); return nil }},
		{"PowerPoint：Ctrl+J 复制测试结构", 3, w.copyTest(false)},
		{"PowerPoint：粘贴", 3, func() error {
			if err := newPres(); err != nil {
				return err
			}
			var p string
			var sh *ole.IDispatch
			err := w.com(func() error {
				shapes, err := axPath(pres, "Slides", 1, "Shapes")
				if err != nil {
					return err
				}
				defer shapes.Release()
				if err := w.checkSample(); err != nil {
					return err
				}
				r, err := axObj(axCall(shapes, "Paste"))
				if err != nil {
					return err
				}
				defer r.Release()
				if err := w.checkSample(); err != nil {
					return err
				}
				if sh, err = axObj(axCall(r, "Item", int32(1))); err != nil {
					return err
				}
				p = progOf(sh)
				return nil
			})
			if err != nil {
				if sh != nil {
					_ = w.com(func() error { sh.Release(); return nil })
				}
				return err
			}
			w.item("PowerPoint：粘贴为 OpenDraw 对象", map[bool]string{true: diagPass, false: diagFail}[p == prog], "ProgID = "+p)
			if p != prog {
				_ = w.com(func() error { sh.Release(); return nil })
				return fmt.Errorf("粘贴的对象类型与测试样本不符，本组检查已停止")
			}
			w.shownSize("PowerPoint：粘贴后的显示尺寸（合成测试图，参考）", sh, 3000, 1500, sizeRef, syntheticNote)
			w.geometry("PowerPoint：粘贴后的显示（位置与尺寸）", sh, pres)
			_ = w.com(func() error { sh.Release(); return nil })
			return nil
		}},
		{"PowerPoint：保存（粘贴后）", 3, saveAs(pasteFile)},
		{"PowerPoint：关闭（粘贴后）", 3, closePres},
		{"PowerPoint：读回文件（粘贴后）", 3, func() error { w.inspect(pasteFile, "PowerPoint：粘贴后保存", testSummaryA); return nil }},
		{"PowerPoint：重新打开（粘贴的对象）", 3, open(pasteFile)},
		{"PowerPoint：双击编辑（粘贴的对象）", 3, func() error {
			if err := edit("PowerPoint：粘贴的对象再编辑")(); err != nil {
				return err
			}
			var sh *ole.IDispatch
			if w.com(func() error { var err error; sh, err = firstShape(); return err }) == nil {
				w.shownSize("PowerPoint：再编辑后的显示尺寸（合成测试图，参考）", sh, 3000, 2500, sizeRef, "")
				w.geometry("PowerPoint：重新打开并再编辑后的显示（位置与尺寸）", sh, pres)
				_ = w.com(func() error { sh.Release(); return nil })
			} else {
				w.item("PowerPoint：重新打开并再编辑后的显示（位置与尺寸）", probeUnconfirmed, "未找到嵌入对象，无法核对")
			}
			return nil
		}},
		{"PowerPoint：保存（再编辑后）", 3, save},
		{"PowerPoint：关闭（再编辑后）", 3, closePres},
		{"PowerPoint：读回文件（再编辑后）", 3, func() error {
			w.inspect(pasteFile, "PowerPoint：粘贴对象编辑后保存", testSummaryB)
			return nil
		}},
		{"PowerPoint：另存带对象的演示文稿到临时材料目录（对照）", 3, func() error {
			if err := open(pasteFile)(); err != nil {
				return err
			}
			file := filepath.Join(w.dir, "ppt-paste-copy.pptx")
			if err := saveAs(file)(); err != nil {
				return err
			}
			if err := closePres(); err != nil {
				return err
			}
			w.item("PowerPoint：保存带对象的演示文稿（对照，临时材料目录）", diagPass, file)
			return nil
		}},
		// the size Office shows a drawing made as Ctrl+J makes one
		{"PowerPoint：Ctrl+J 复制正式渲染样本", 4, w.copyTest(true)},
		{"PowerPoint：粘贴正式渲染样本", 4, func() error {
			if err := newPres(); err != nil {
				return err
			}
			var p string
			var sh *ole.IDispatch
			err := w.com(func() error {
				shapes, err := axPath(pres, "Slides", 1, "Shapes")
				if err != nil {
					return err
				}
				defer shapes.Release()
				if err := w.checkSample(); err != nil {
					return err
				}
				r, err := axObj(axCall(shapes, "Paste"))
				if err != nil {
					return err
				}
				defer r.Release()
				if err := w.checkSample(); err != nil {
					return err
				}
				if sh, err = axObj(axCall(r, "Item", int32(1))); err != nil {
					return err
				}
				p = progOf(sh)
				return nil
			})
			if err != nil {
				if sh != nil {
					_ = w.com(func() error { sh.Release(); return nil })
				}
				return err
			}
			w.item("PowerPoint：正式渲染样本粘贴为 OpenDraw 对象", map[bool]string{true: diagPass, false: diagFail}[p == prog], "ProgID = "+p)
			if p != prog {
				_ = w.com(func() error { sh.Release(); return nil })
				return fmt.Errorf("粘贴的对象类型与测试样本不符，本组检查已停止")
			}
			scx, scy, _ := emfFrame(sampleEMF)
			w.shownSize("PowerPoint：正式渲染样本粘贴后的显示尺寸", sh, scx, scy, sizeAssertR, "")
			w.geometry("PowerPoint：正式渲染样本粘贴后的显示（位置与尺寸）", sh, pres)
			_ = w.com(func() error { sh.Release(); return nil })
			return nil
		}},
		{"PowerPoint：保存（正式渲染样本）", 4, saveAs(realFile)},
		{"PowerPoint：关闭（正式渲染样本）", 4, closePres},
		{"PowerPoint：读回文件（正式渲染样本）", 4, func() error {
			w.inspect(realFile, "PowerPoint：正式渲染样本粘贴后保存", sampleSummary)
			return nil
		}},
		{"PowerPoint：退出", -1, func() error {
			_ = closePres()
			keep := false
			err := w.com(func() error {
				// Only the exact worker-created proxy was closed above.
				// quit only a PowerPoint of the check's own that holds nothing
				// else (one PowerPoint takes every presentation opened meanwhile)
				n, err := axInt(axPath2(w.app, "Presentations", "Count"))
				if (w.owned == nil || w.owned.Shared) || err != nil || n > 0 {
					keep = true
					w.unquiet()
					return nil
				}
				return axDone(axCall(w.app, "Quit"))
			})
			if keep {
				w.keep()
			}
			return err
		}},
	}
}

// readResults reads a worker's findings from offset off; returns the new offset.
func readResults(file string, off int64) ([]DiagItem, int64) {
	f, err := os.Open(file)
	if err != nil {
		return nil, off
	}
	defer f.Close()
	if _, err := f.Seek(off, 0); err != nil {
		return nil, off
	}
	var out []DiagItem
	r := bufio.NewReader(f)
	for {
		line, err := r.ReadBytes('\n')
		if err != nil { // an unfinished line stays for the next read
			break
		}
		off += int64(len(line))
		var it DiagItem
		if json.Unmarshal(line, &it) == nil && it.Name != "" {
			out = append(out, it)
		}
	}
	return out, off
}
