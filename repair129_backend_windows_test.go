//go:build windows

package main

import (
	"bytes"
	"encoding/base64"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// These acceptance tests assert the corrected behavior. The separately kept
// audit overlay tests assert OLD failures and are not counted as these passes.
func repair129STA(t *testing.T) {
	t.Helper()
	runtime.LockOSThread()
	hr, _, _ := procOleInitialize.Call(0)
	if failed(hr) {
		runtime.UnlockOSThread()
		t.Fatal(hrText(hr))
	}
	t.Cleanup(func() { procOleUninitialize.Call(); runtime.UnlockOSThread() })
}

func repair129Wait(t *testing.T, f func() bool) {
	t.Helper()
	until := time.Now().Add(5 * time.Second)
	for time.Now().Before(until) {
		if f() {
			return
		}
		time.Sleep(time.Millisecond)
	}
	t.Fatal("test schedule did not reach the required state")
}

// Observe the staged contents without competing with the rename under test.
// os.ReadFile on Windows omits FILE_SHARE_DELETE. It can both block MoveFileEx
// and transiently fail itself while the first transaction is trying to rename.
func readStagedSave(path string) ([]byte, error) {
	name, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return nil, err
	}
	h, err := windows.CreateFile(name, windows.GENERIC_READ,
		windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE,
		nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
	if err != nil {
		return nil, err
	}
	f := os.NewFile(uintptr(h), path)
	defer f.Close()
	return io.ReadAll(f)
}

func TestRepair129ConcurrentSave(t *testing.T) {
	base := t.TempDir()
	t.Setenv("LOCALAPPDATA", base)
	type answer struct {
		path string
		err  error
	}
	for trial := 0; trial < 5; trial++ {
		t.Run(string(rune('A'+trial)), func(t *testing.T) {
			dir := t.TempDir()
			path := filepath.Join(dir, "shared.chemdoc")
			target, err := resolveSaveTarget(path)
			if err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(path, []byte("ORIGINAL"), 0600); err != nil {
				t.Fatal(err)
			}
			foreign := path + ".sstmp"
			if err := os.WriteFile(foreign, []byte("NOT-OURS"), 0600); err != nil {
				t.Fatal(err)
			}
			a, b := &App{}, &App{}
			a.grant(path)
			b.grant(path)
			u, _ := windows.UTF16PtrFromString(path)
			h, err := windows.CreateFile(u, windows.GENERIC_READ, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
			if err != nil {
				t.Fatal(err)
			}
			defer func() {
				if h != windows.InvalidHandle {
					windows.CloseHandle(h)
				}
			}()
			ca, cb := make(chan answer, 1), make(chan answer, 1)
			// Two explicitly confirmed destinations exercise the FIFO writer.
			// A silent overwrite now requires an observed revision, covered by
			// TestDocumentRevisionProcesses and TestSessionReceiptScope.
			go func() {
				p, err := a.commitSave(path, SaveRequest{Path: path, Data: `{"marker":"FIRST"}`})
				ca <- answer{p, err}
			}()
			var firstTemp string
			repair129Wait(t, func() bool {
				files, _ := filepath.Glob(filepath.Join(dir, ".opendraw-save-*.sstmp"))
				if len(files) != 1 {
					return false
				}
				data, _ := readStagedSave(files[0])
				firstTemp = files[0]
				return string(data) == `{"marker":"FIRST"}`
			})
			go func() {
				p, err := b.commitSave(path, SaveRequest{Path: path, Data: `{"marker":"SECOND"}`})
				cb <- answer{p, err}
			}()
			repair129Wait(t, func() bool {
				saveTargets.Lock()
				defer saveTargets.Unlock()
				q := saveTargets.queues[target.key]
				return q != nil && q.users == 2
			})
			got, readErr := readStagedSave(firstTemp)
			if readErr != nil {
				t.Fatalf("could not inspect first transaction's temporary file: %v", readErr)
			}
			if string(got) != `{"marker":"FIRST"}` {
				t.Fatalf("unexpected first transaction's temporary data: %q", got)
			}
			if files, _ := filepath.Glob(filepath.Join(dir, ".opendraw-save-*.sstmp")); len(files) != 1 {
				t.Fatal("second target transaction ran before first completed")
			}
			if err = windows.CloseHandle(h); err != nil {
				t.Fatal(err)
			}
			h = windows.InvalidHandle
			ra, rb := <-ca, <-cb
			if ra.err != nil || rb.err != nil || ra.path != path || rb.path != path {
				t.Fatalf("save results: %+v %+v", ra, rb)
			}
			if got, _ := os.ReadFile(path); string(got) != `{"marker":"SECOND"}` {
				t.Fatalf("FIFO final content %s", got)
			}
			if got, _ := os.ReadFile(foreign); string(got) != "NOT-OURS" {
				t.Fatal("removed or changed another transaction's file")
			}
			if files, _ := filepath.Glob(filepath.Join(dir, ".opendraw-save-*.sstmp")); len(files) != 0 {
				t.Fatal("own temporary file leaked")
			}
		})
	}
}

func TestRepair129SaveFailureAndIndependentTarget(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	path := filepath.Join(dir, "locked.chemdoc")
	other := filepath.Join(dir, "other.chemdoc")
	os.WriteFile(path, []byte("ORIGINAL"), 0600)
	foreign := path + ".sstmp"
	os.WriteFile(foreign, []byte("FOREIGN"), 0600)
	a := &App{}
	fd, err := a.readUserFile(path, true)
	if err != nil {
		t.Fatal(err)
	}
	a.grant(other)
	u, _ := windows.UTF16PtrFromString(path)
	h, err := windows.CreateFile(u, windows.GENERIC_READ, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer windows.CloseHandle(h)
	done := make(chan error, 1)
	go func() {
		_, err := a.SaveFile(SaveRequest{Path: path, ExpectedRevisions: []DocumentReceipt{{path, fd.Revision}}, Data: "SHOULD-FAIL"})
		done <- err
	}()
	repair129Wait(t, func() bool {
		files, _ := filepath.Glob(filepath.Join(dir, ".opendraw-save-*.sstmp"))
		return len(files) == 1
	})
	if _, err = a.commitSave(other, SaveRequest{Path: other, Data: "OTHER"}); err != nil {
		t.Fatal("unrelated target blocked", err)
	}
	if err = <-done; err == nil {
		t.Fatal("held target unexpectedly saved")
	}
	if got, _ := os.ReadFile(path); string(got) != "ORIGINAL" {
		t.Fatal("failed save changed target")
	}
	if got, _ := os.ReadFile(foreign); string(got) != "FOREIGN" {
		t.Fatal("failed save removed foreign temporary file")
	}
	if files, _ := filepath.Glob(filepath.Join(dir, ".opendraw-save-*.sstmp")); len(files) != 0 {
		t.Fatal("failed transaction leaked temporary")
	}
	if _, err = a.SaveFile(SaveRequest{Path: other, Data: "not-base64!", Base64: true}); err == nil {
		t.Fatal("invalid base64 accepted")
	}
	if got, _ := os.ReadFile(other); string(got) != "OTHER" {
		t.Fatal("decode failure changed target")
	}
}

func TestRepair129SaveLongTargetName(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	path := filepath.Join(dir, strings.Repeat("L", 235)+".chemdoc")
	a := &App{}
	a.grant(path)
	if _, err := a.commitSave(path, SaveRequest{Path: path, Data: "LONG-NAME-CONTROL"}); err != nil {
		t.Fatal(err)
	}
	if b, err := os.ReadFile(path); err != nil || string(b) != "LONG-NAME-CONTROL" {
		t.Fatal("long valid target did not save", err)
	}
}

func TestRepair129EnvelopeContract(t *testing.T) {
	repair129STA(t)
	emf := testEMF("bounds", 1000, 500)
	encoded := base64.StdEncoding.EncodeToString(emf)
	prefix, suffix := `{"molecules":[],"texts":[{"text":"`, `"}]}`
	base, _ := makeEnvelope([]byte(prefix + suffix))
	exactN := oleMaxDoc - len(base)
	cases := []struct {
		name, ch string
		n        int
		accept   bool
		exact    bool
	}{
		{"small-control", "a", 32, true, false},
		{"6MiB-ascii", "a", 6 << 20, true, false},
		{"6MiB-literal-angles", "<", 6 << 20, true, false},
		// The encoded drawing stream, including its envelope, must fit:
		// retain pre-escaped JSON spelling and check both sides of that limit.
		{"escaped-just-under-envelope", `\u003c`, exactN / 6, true, false},
		{"escaped-over-envelope", `\u003c`, exactN/6 + 1, false, false},
		{"raw-32MiB", "a", oleMaxDoc - len(prefix) - len(suffix), false, false},
		{"exact-envelope", "a", exactN, true, true},
		{"one-over-envelope", "a", exactN + 1, false, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			repair129STA(t)
			doc := []byte(prefix + strings.Repeat(tc.ch, tc.n) + suffix)
			d, p, err := decodeDrawing(string(doc), encoded)
			if !tc.accept {
				if err == nil {
					t.Fatal("oversize envelope accepted")
				}
				if _, err = makeEnvelope(doc); err == nil {
					t.Fatal("direct envelope bypass")
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			env, err := makeEnvelope(d)
			if err != nil {
				t.Fatal(err)
			}
			if tc.exact && len(env) != oleMaxDoc {
				t.Fatalf("boundary not exact: %d", len(env))
			}
			stg, err := buildObjectStorage(d, p)
			if err != nil {
				t.Fatal(err)
			}
			defer comRelease(stg)
			back, picture, err := readObjectStorage(stg)
			if err != nil {
				t.Fatal(err)
			}
			if !bytes.Equal(doc, back) || !bytes.Equal(p, picture) {
				t.Fatal("accepted object did not round-trip")
			}
		})
	}
	stg, err := buildObjectStorage([]byte(`{"marker":"original"}`), emf)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(stg)
	if err = writeObjectStorage(stg, bytes.Repeat([]byte{'x'}, oleMaxDoc+1), nil); err == nil {
		t.Fatal("direct storage limit bypass")
	}
	back, _, err := readObjectStorage(stg)
	if err != nil || string(back) != `{"marker":"original"}` {
		t.Fatal("rejected write altered storage")
	}
}

type repair129Host struct{ reason string }

func (*repair129Host) loaded([]byte, bool)    {}
func (*repair129Host) names(string, string)   {}
func (*repair129Host) show()                  {}
func (*repair129Host) hide()                  {}
func (h *repair129Host) closed(reason string) { h.reason = reason }
func (*repair129Host) orphaned()              {}

func repair129Object(t *testing.T) (*oleEmbed, *testSite, uintptr, *repair129Host) {
	t.Helper()
	emf := testEMF("initial", 1000, 500)
	doc := []byte(`{"marker":"INITIAL"}`)
	stg, err := buildObjectStorage(doc, emf)
	if err != nil {
		t.Fatal(err)
	}
	host := &repair129Host{}
	e := &oleEmbed{host: host, doc: doc, emf: emf}
	o, err := newComObject(e, []*uintptr{vtOleObject, vtDataObject, vtPersistStorage}, [][]windows.GUID{{iidIUnknown, iidIOleObject}, {iidIDataObject}, {iidIPersistStorage, iidIPersist}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	e.o = o
	site, err := newTestSite(stg)
	if err != nil {
		t.Fatal(err)
	}
	site.obj = o.faces[0]
	e.srv = &oleServer{t: &staThread{queue: make(chan func(), 8)}, embed: e}
	if hr := comInvoke(comMethod(o.faces[0], 3), o.faces[0], site.site()); failed(hr) {
		t.Fatal(hrText(hr))
	}
	e.stg = stg
	comAddRef(stg)
	t.Cleanup(func() { e.releaseContainer(); comRelease(site.o.unknown()); comRelease(o.unknown()); comRelease(stg) })
	return e, site, stg, host
}

func repair129Payload(e *oleEmbed, seq uint64) EmbedPayload {
	return EmbedPayload{Session: e.sessionToken(), EditSeq: &seq}
}
func repair129Dirty(e *oleEmbed) uintptr { return comInvoke(comMethod(e.o.faces[2], 4), e.o.faces[2]) }
func repair129Save(e *oleEmbed, stg uintptr, same bool) uintptr {
	var n uintptr
	if same {
		n = 1
	}
	return comInvoke(comMethod(e.o.faces[2], 7), e.o.faces[2], stg, n)
}
func repair129Completed(e *oleEmbed, stg uintptr) uintptr {
	return comInvoke(comMethod(e.o.faces[2], 8), e.o.faces[2], stg)
}

func TestRepair129RevisionGate(t *testing.T) {
	emf := testEMF("gate", 1000, 500)
	e := &oleEmbed{doc: []byte(`{"marker":"INITIAL"}`)}
	doc := []byte(`{"marker":"NEW"}`)
	p := repair129Payload(e, 10)
	if _, err := e.acceptWorking(doc, emf, &p); err != nil {
		t.Fatal(err)
	}
	beforeDoc, beforeEMF := bytes.Clone(e.wdoc), bytes.Clone(e.wemf)
	cases := []struct {
		name string
		p    EmbedPayload
		doc  []byte
	}{
		{"missing-seq", EmbedPayload{Session: p.Session}, doc},
		{"wrong-session", EmbedPayload{Session: "other", EditSeq: p.EditSeq}, doc},
		{"stale", repair129Payload(e, 9), doc},
		{"same-seq-different-doc", p, []byte(`{"marker":"OTHER"}`)},
		{"unsafe-integer", repair129Payload(e, 1<<53), doc},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if _, err := e.acceptWorking(tc.doc, emf, &tc.p); err == nil {
				t.Fatal("invalid revision accepted")
			}
			if !bytes.Equal(e.wdoc, beforeDoc) || !bytes.Equal(e.wemf, beforeEMF) {
				t.Fatal("rejection changed working snapshot")
			}
		})
	}
	if _, err := e.acceptWorking(doc, emf, &p); err != nil {
		t.Fatal("idempotent retry rejected", err)
	}
	doc[2] = 'X'
	emf[0] = 0
	if !bytes.Equal(e.wdoc, beforeDoc) || !bytes.Equal(e.wemf, beforeEMF) {
		t.Fatal("caller modified accepted snapshot")
	}
	e.markEnded()
	if _, err := e.acceptWorking(beforeDoc, beforeEMF, nil); err == nil {
		t.Fatal("closed object accepted working data")
	}
}

func TestRepair129ApprovedUpdateSnapshot(t *testing.T) {
	repair129STA(t)
	oldSrv := oleSrv
	t.Cleanup(func() { oleSrv = oldSrv })
	for trial := 0; trial < 5; trial++ {
		for _, newer := range []bool{false, true} {
			t.Run(string(rune('A'+trial))+map[bool]string{false: "-old-sync", true: "-new-sync"}[newer], func(t *testing.T) {
				repair129STA(t)
				e, _, stg, _ := repair129Object(t)
				oleSrv = e.srv
				emf := testEMF("approved", 1000, 500)
				approved := []byte(`{"marker":"APPROVED"}`)
				done := make(chan error, 1)
				p := repair129Payload(e, 20)
				p.Doc, p.EMF = string(approved), base64.StdEncoding.EncodeToString(emf)
				go func() { done <- (&App{}).EmbedUpdate(p) }()
				var apply func()
				select {
				case apply = <-e.srv.t.queue:
				case <-time.After(5 * time.Second):
					t.Fatal("update did not queue")
				}
				if repair129Dirty(e) != sOK || !e.dirty() {
					t.Fatal("pending working edit reported clean")
				}
				old := repair129Payload(e, 19)
				if err := oleSyncRevision([]byte(`{"marker":"DELAYED_OLD_SYNC"}`), emf, old); err == nil {
					t.Fatal("old sync accepted")
				}
				if newer {
					n := repair129Payload(e, 21)
					if err := oleSyncRevision([]byte(`{"marker":"LATER_VALID_SYNC"}`), emf, n); err != nil {
						t.Fatal(err)
					}
				}
				apply()
				if err := <-done; err != nil {
					t.Fatal(err)
				}
				got, _, err := readObjectStorage(stg)
				if err != nil || !bytes.Equal(got, approved) {
					t.Fatalf("explicit update did not persist approved payload: %s %v", got, err)
				}
				if newer {
					if repair129Dirty(e) != sOK || !e.hasEdits() {
						t.Fatal("later edit was cleared by old update")
					}
					if hr := repair129Save(e, stg, true); failed(hr) {
						t.Fatal(hrText(hr))
					}
					repair129Completed(e, 0)
					got, _, err = readObjectStorage(stg)
					if err != nil || string(got) != `{"marker":"LATER_VALID_SYNC"}` {
						t.Fatalf("later host save lost working state: %s %v", got, err)
					}
				}
				if repair129Dirty(e) != sFALSE {
					t.Fatal("completed own save remained dirty")
				}
			})
		}
	}
}

func TestRepair129DirectSaveAndCompleted(t *testing.T) {
	repair129STA(t)
	e, _, stg, _ := repair129Object(t)
	emf := testEMF("working", 1000, 500)
	p := repair129Payload(e, 1)
	if _, err := e.acceptWorking([]byte(`{"marker":"WORKING"}`), emf, &p); err != nil {
		t.Fatal(err)
	}
	if repair129Dirty(e) != sOK {
		t.Fatal("IsDirty ignored working change")
	}
	if hr := repair129Save(e, stg, true); failed(hr) {
		t.Fatal(hrText(hr))
	}
	got, _, err := readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"WORKING"}` {
		t.Fatalf("Save still used old commit: %s %v", got, err)
	}
	if repair129Dirty(e) != sOK {
		t.Fatal("Save cleared dirty before SaveCompleted")
	}
	repair129Completed(e, 0)
	if repair129Dirty(e) != sFALSE {
		t.Fatal("SaveCompleted did not clean own storage")
	}
	other, err := memStorage()
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(other)
	p = repair129Payload(e, 2)
	e.acceptWorking([]byte(`{"marker":"COPY"}`), emf, &p)
	if hr := repair129Save(e, other, false); failed(hr) {
		t.Fatal(hrText(hr))
	}
	repair129Completed(e, 0)
	if repair129Dirty(e) != sOK {
		t.Fatal("copy save falsely cleaned original storage")
	}
	if hr := repair129Save(e, stg, true); failed(hr) {
		t.Fatal(hrText(hr))
	}
	p = repair129Payload(e, 3)
	e.acceptWorking([]byte(`{"marker":"AFTER_SAVE"}`), emf, &p)
	repair129Completed(e, 0)
	if repair129Dirty(e) != sOK {
		t.Fatal("late working edit cleared by SaveCompleted")
	}
	if hr := repair129Save(e, other, false); failed(hr) {
		t.Fatal(hrText(hr))
	}
	repair129Completed(e, other)
	if repair129Dirty(e) != sFALSE {
		t.Fatal("Save As completion did not clean switched storage")
	}
}

func TestRepair129BridgeRevisionRequired(t *testing.T) {
	repair129STA(t)
	e, _, _, _ := repair129Object(t)
	before := oleSrv
	oleSrv = e.srv
	t.Cleanup(func() { oleSrv = before })
	emf := testEMF("bridge", 1000, 500)
	valid := repair129Payload(e, 0)
	valid.Doc = `{"marker":"BRIDGE"}`
	valid.EMF = base64.StdEncoding.EncodeToString(emf)
	for _, p := range []EmbedPayload{
		{Doc: valid.Doc, EMF: valid.EMF},
		{Doc: valid.Doc, EMF: valid.EMF, Session: valid.Session},
		{Doc: valid.Doc, EMF: valid.EMF, Session: "wrong", EditSeq: valid.EditSeq},
	} {
		if err := (&App{}).EmbedSync(p); err == nil {
			t.Fatal("actual App bridge accepted missing/wrong session revision")
		}
	}
	if e.hasEdits() {
		t.Fatal("rejected bridge calls changed working data")
	}
	if err := (&App{}).EmbedSync(valid); err != nil {
		t.Fatal("revision zero is a present valid revision", err)
	}
	if !e.hasEdits() {
		t.Fatal("valid bridge call did not publish working copy")
	}
}

func TestRepair129NoScribblePreservesPendingSave(t *testing.T) {
	repair129STA(t)
	e, _, stg, host := repair129Object(t)
	emf := testEMF("mode", 1000, 500)
	p := repair129Payload(e, 1)
	e.acceptWorking([]byte(`{"marker":"SAVED_ONE"}`), emf, &p)
	if hr := repair129Save(e, stg, true); failed(hr) {
		t.Fatal(hrText(hr))
	}
	p = repair129Payload(e, 2)
	e.acceptWorking([]byte(`{"marker":"LATER_TWO"}`), emf, &p)
	if hr := repair129Save(e, stg, true); !failed(hr) {
		t.Fatal("NoScribble accepted a second Save")
	}
	if err := e.writeBack(); err == nil {
		t.Fatal("explicit write-back bypassed pending SaveCompleted")
	}
	if hr := comInvoke(comMethod(e.o.faces[0], 6), e.o.faces[0], 0); !failed(hr) || e.closed || e.closing || host.reason != "" {
		t.Fatal("save-close bypassed pending SaveCompleted")
	}
	got, _, err := readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"SAVED_ONE"}` {
		t.Fatal("pending save replaced before completion")
	}
	if hr := repair129Completed(e, 0); failed(hr) {
		t.Fatal(hrText(hr))
	}
	if repair129Dirty(e) != sOK {
		t.Fatal("completion erased later working revision")
	}
	if hr := repair129Save(e, stg, true); failed(hr) {
		t.Fatal(hrText(hr))
	}
	repair129Completed(e, 0)
	got, _, err = readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"LATER_TWO"}` || repair129Dirty(e) != sFALSE {
		t.Fatal("normal-mode retry did not persist latest accepted revision")
	}
	if hr := repair129Completed(e, 0); hr != eUNEXPECTED {
		t.Fatal("duplicate completion accepted as a new save")
	}
}

func TestRepair129HandsOffStorageContract(t *testing.T) {
	repair129STA(t)
	e, _, stg, _ := repair129Object(t)
	other, err := memStorage()
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(other)
	if hr := copyStorage(stg, other); failed(hr) {
		t.Fatal(hrText(hr))
	}
	if hr := comInvoke(comMethod(e.o.faces[2], 9), e.o.faces[2]); failed(hr) {
		t.Fatal(hrText(hr))
	}
	p := repair129Payload(e, 1)
	e.acceptWorking([]byte(`{"marker":"WHILE_HANDS_OFF"}`), testEMF("hands off", 1000, 500), &p)
	if hr := repair129Completed(e, 0); hr != eINVALIDARG {
		t.Fatal("HandsOff accepted null replacement storage")
	}
	if hr := repair129Save(e, other, false); !failed(hr) {
		t.Fatal("HandsOff wrote before storage was restored")
	}
	if hr := comInvoke(comMethod(e.o.faces[2], 6), e.o.faces[2], other); hr != coEALREADYINITIALIZED {
		t.Fatal("Load bypassed HandsOff restore")
	}
	if hr := repair129Completed(e, other); failed(hr) {
		t.Fatal(hrText(hr))
	}
	if e.stg != other || repair129Dirty(e) != sOK {
		t.Fatal("HandsOff restoration lost storage or pending edits")
	}
	if hr := repair129Save(e, other, true); failed(hr) {
		t.Fatal(hrText(hr))
	}
	repair129Completed(e, 0)
	got, _, err := readObjectStorage(other)
	if err != nil || string(got) != `{"marker":"WHILE_HANDS_OFF"}` || repair129Dirty(e) != sFALSE {
		t.Fatal("restored storage did not save pending revision")
	}
}

var repair129ReentrantSaveHook func(uintptr)
var repair129ReentrantSiteVTable = vtable(9, func(v []uintptr) {
	for i := 3; i < 9; i++ {
		v[i] = readPtr(uintptr(unsafe.Pointer(vtTestSite)) + uintptr(i)*ptrSize)
	}
	originalSave := v[3]
	v[3] = syscall.NewCallback(func(this uintptr) uintptr {
		if repair129ReentrantSaveHook != nil {
			repair129ReentrantSaveHook(this)
		}
		return comInvoke(originalSave, this)
	})
})

func TestRepair129ReentrantCloseCannotReplaceApprovedWrite(t *testing.T) {
	repair129STA(t)
	e, _, stg, host := repair129Object(t)
	site := &testSite{stg: stg, obj: e.o.faces[0]}
	o, err := newComObject(site, []*uintptr{repair129ReentrantSiteVTable}, [][]windows.GUID{{iidIUnknown, iidIOleClientSite}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	site.o = o
	defer comRelease(o.unknown())
	if hr := comInvoke(comMethod(e.o.faces[0], 3), e.o.faces[0], o.unknown()); failed(hr) {
		t.Fatal(hrText(hr))
	}
	var closeResults []uintptr
	repair129ReentrantSaveHook = func(uintptr) {
		p := repair129Payload(e, 2)
		if _, err := e.acceptWorking([]byte(`{"marker":"LATER"}`), testEMF("later", 1000, 500), &p); err != nil {
			t.Error(err)
		}
		for _, option := range []uintptr{0, oleCloseNoSave} {
			closeResults = append(closeResults, comInvoke(comMethod(e.o.faces[0], 6), e.o.faces[0], option))
		}
	}
	defer func() { repair129ReentrantSaveHook = nil }()
	p := repair129Payload(e, 1)
	snapshot, err := e.acceptWorking([]byte(`{"marker":"APPROVED"}`), testEMF("approved", 1000, 500), &p)
	if err != nil {
		t.Fatal(err)
	}
	if err = e.writeBackSnapshot(&snapshot); err != nil {
		t.Fatal(err)
	}
	if len(closeResults) != 2 || closeResults[0] != rpcEServerCallRetryLater || closeResults[1] != rpcEServerCallRetryLater || e.closed || host.reason != "" {
		t.Fatal("reentrant Close interrupted active approved update")
	}
	got, _, err := readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"APPROVED"}` || !e.hasEdits() || string(e.wdoc) != `{"marker":"LATER"}` {
		t.Fatal("reentrant close or sync replaced approved snapshot/lost later edit")
	}
}

var repair129RejectStorageVTable = vtable(18, func(v []uintptr) {
	v[15] = syscall.NewCallback(func(this, clsid uintptr) uintptr { return eFAIL }) // IStorage::SetClass
})

func TestRepair129DirectSaveFailureKeepsWorking(t *testing.T) {
	repair129STA(t)
	e, _, stg, _ := repair129Object(t)
	var notifications []string
	holder, err := newComObject(&notifications, []*uintptr{recordDataNotices}, [][]windows.GUID{{iidIUnknown}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	comRelease(e.dataAH)
	e.dataAH = holder.unknown() // released with the container
	p := repair129Payload(e, 1)
	if _, err := e.acceptWorking([]byte(`{"marker":"PENDING"}`), testEMF("pending", 1000, 500), &p); err != nil {
		t.Fatal(err)
	}
	// This one failure control is an explicitly rejecting IStorage stand-in;
	// the successful persistence controls use real Windows memory IStorage.
	bad, err := newComObject(nil, []*uintptr{repair129RejectStorageVTable}, [][]windows.GUID{{iidIUnknown, iidIStorage}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(bad.unknown())
	if hr := repair129Save(e, bad.unknown(), true); !failed(hr) {
		t.Fatal("rejecting storage returned Save success")
	}
	if len(notifications) != 2 || notifications[0] != `{"marker":"PENDING"}` || notifications[1] != `{"marker":"INITIAL"}` {
		t.Fatalf("container previews after save failure: %v", notifications)
	}
	repair129Completed(e, 0)
	if repair129Dirty(e) != sOK || string(e.doc) != `{"marker":"INITIAL"}` || string(e.wdoc) != `{"marker":"PENDING"}` {
		t.Fatal("failed direct save lost/committed working copy")
	}
	got, _, err := readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"INITIAL"}` {
		t.Fatal("failed Save changed original storage")
	}
	if hr := repair129Save(e, stg, true); failed(hr) {
		t.Fatal("retry failed", hrText(hr))
	}
	repair129Completed(e, 0)
	got, _, err = readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"PENDING"}` || repair129Dirty(e) != sFALSE {
		t.Fatal("successful retry did not persist/clean working state")
	}
}

var recordDataNotices = vtable(7, func(v []uintptr) {
	v[6] = syscall.NewCallback(func(this, data, reserved, flags uintptr) uintptr {
		notices := objOf(this).impl.(*[]string)
		e := embedOf(data)
		e.mu.Lock()
		*notices = append(*notices, string(e.doc))
		e.mu.Unlock()
		return sOK
	})
})

var repair129FailSiteVTable = vtable(9, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(uintptr) uintptr { return eFAIL })
	for _, i := range []int{4, 5, 6, 7, 8} {
		v[i] = syscall.NewCallback(func(uintptr) uintptr { return sOK })
	}
})

func TestRepair129CloseSaveFailureAndDiscard(t *testing.T) {
	repair129STA(t)
	e, _, stg, host := repair129Object(t)
	failing, err := newComObject(nil, []*uintptr{repair129FailSiteVTable}, [][]windows.GUID{{iidIUnknown, iidIOleClientSite}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(failing.unknown())
	if hr := comInvoke(comMethod(e.o.faces[0], 3), e.o.faces[0], failing.unknown()); failed(hr) {
		t.Fatal(hrText(hr))
	}
	p := repair129Payload(e, 1)
	e.acceptWorking([]byte(`{"marker":"PENDING"}`), testEMF("pending", 1000, 500), &p)
	hr := comInvoke(comMethod(e.o.faces[0], 6), e.o.faces[0], 0)
	if !failed(hr) || e.closed || e.ended || e.closing || !e.dirty() || host.reason != "" {
		t.Fatal("failed save-close discarded or closed object")
	}
	got, _, err := readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"INITIAL"}` {
		t.Fatal("failed write-back replaced stored state")
	}
	if hr = comInvoke(comMethod(e.o.faces[0], 6), e.o.faces[0], oleCloseNoSave); failed(hr) {
		t.Fatal(hrText(hr))
	}
	if !e.closed || !e.ended || host.reason != closeDiscarded {
		t.Fatal("explicit discard did not close as discarded")
	}
	got, _, err = readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"INITIAL"}` {
		t.Fatal("NOSAVE wrote pending data")
	}
	if err = e.setWorking([]byte(`{}`), nil); err == nil {
		t.Fatal("closed object accepted late working update")
	}
}

func TestRepair129PubChemDotSegments(t *testing.T) {
	for _, s := range []string{"https://pubchem.ncbi.nlm.nih.gov/rest/pug/..", "https://pubchem.ncbi.nlm.nih.gov/rest/pug/%2e%2e", "https://pubchem.ncbi.nlm.nih.gov/rest/pug/.", "https://pubchem.ncbi.nlm.nih.gov/rest/pug/%2E/x", "https://pubchem.ncbi.nlm.nih.gov/rest/pug/../x", "https://example.com/rest/pug/compound"} {
		u, err := url.Parse(s)
		if err != nil {
			t.Fatal(err)
		}
		if pubchemURLOK(u) {
			t.Errorf("accepted %s", s)
		}
	}
	for _, s := range []string{"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/1/JSON", "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/a.b/JSON"} {
		u, _ := url.Parse(s)
		if !pubchemURLOK(u) {
			t.Errorf("normal path rejected %s", s)
		}
	}
}
