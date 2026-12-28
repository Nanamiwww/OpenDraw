//go:build windows

package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

func TestDiagnosticTokenScopesSyntheticEditor(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	if err := os.MkdirAll(filepath.Dir(testModePath()), 0700); err != nil {
		t.Fatal(err)
	}
	// A marker left over from a historical release cannot select an editor.
	b, err := json.Marshal(map[string]int64{"Until": time.Now().Add(time.Minute).Unix()})
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(testModePath(), b, 0600); err != nil {
		t.Fatal(err)
	}
	if oleTestModeActive() {
		t.Fatal("unscoped legacy marker activated")
	}
	if err := setOleTestMode(true); err != nil {
		t.Fatal(err)
	}
	token := currentTestToken()
	if len(token) != 32 {
		t.Fatal("diagnostic token unavailable")
	}
	for _, host := range []string{"selftest", "word-insert.docx", "word-paste.docx", "ppt-insert.pptx", "ppt-paste.pptx"} {
		name := diagnosticDocument(token, host)
		if !isDiagnosticHost(filepath.Join(t.TempDir(), name), token) {
			t.Fatalf("test document not recognized: %s", host)
		}
		for _, ordinary := range []string{host, "ordinary.docx", name + ".copy", "other-" + name, diagnosticDocument(strings.Repeat("0", 32), host)} {
			if isDiagnosticHost(ordinary, token) {
				t.Fatalf("ordinary document matched: %s", ordinary)
			}
		}
	}
	if err := setOleTestMode(true); err != nil {
		t.Fatal(err)
	}
	if isDiagnosticHost(diagnosticDocument(token, "word-paste.docx"), currentTestToken()) {
		t.Fatal("previous run retained access")
	}
	if err := setOleTestMode(false); err != nil {
		t.Fatal(err)
	}
	if isDiagnosticHost(diagnosticDocument(token, "selftest"), currentTestToken()) {
		t.Fatal("closed run retained access")
	}
}

func TestDiagnosticShareableSummaries(t *testing.T) {
	private := "private-office-metadata-sentinel"
	dir := t.TempDir()
	state := DiagState{RunID: "run-1", Started: "2026-12-10", Result: diagFail, Done: true,
		Error: private, Notice: private, Stage: private, Dir: filepath.Join(dir, private),
		Items: []DiagItem{{Part: "Word", Name: "Word：插入对象", Status: diagFail, Detail: private}}}
	state.Counts = diagCount(state.Items)
	writeDiagSummary(dir, state)
	entries, err := os.ReadDir(dir)
	if err != nil || len(entries) != 2 {
		t.Fatalf("report files: %v, %v", entries, err)
	}
	for _, f := range []string{"summary.txt", "summary.json"} {
		b, err := os.ReadFile(filepath.Join(dir, f))
		if err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(b, []byte(private)) || !bytes.Contains(b, []byte("插入对象")) {
			t.Fatalf("unexpected shareable output %s", f)
		}
	}
	b, err := os.ReadFile(filepath.Join(dir, "summary.json"))
	if err != nil {
		t.Fatal(err)
	}
	var saved DiagState
	if err := json.Unmarshal(b, &saved); err != nil || !saved.Done || saved.RunID != "run-1" || saved.Counts.Fail != 1 {
		t.Fatalf("lost outcome: %+v %v", saved, err)
	}
}

func TestDiagnosticReusedFolderSeparatesEarlierFiles(t *testing.T) {
	base := t.TempDir()
	path := filepath.Join(base, "older.docx")
	if err := os.WriteFile(path, []byte("previous document"), 0600); err != nil {
		t.Fatal(err)
	}
	r, err := newDiagRun(base)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.EqualFold(filepath.Dir(r.dir), filepath.Clean(base)) {
		t.Fatalf("fresh report directory not created: %s", r.dir)
	}
	if b, err := os.ReadFile(path); err != nil || string(b) != "previous document" {
		t.Fatal("existing report folder changed")
	}
}

func TestDiagnosticPrivateFieldsAndExplorer(t *testing.T) {
	private := "private-research-sentinel"
	history := []winInfo{{Title: private, Class: private, Texts: []string{private}}, {Visible: true, Class: "#32770", Title: private}}
	own := officeOwned{Name: "WINWORD.EXE", Docs: []string{private}, Version: private}
	for _, o := range []*officeOwned{nil, {Shared: true}, {Keep: true}, &own} {
		info := diagnosticStallRecord(private, 3*time.Minute, o, history, 1)
		b, err := json.Marshal(info)
		if err != nil || bytes.Contains(b, []byte(private)) || strings.Contains(windowsText(history), private) {
			t.Fatalf("window data in private record: %s", b)
		}
		if o != &own && len(info["Windows"].([]winInfo)) != 0 {
			t.Fatal("read shared office windows")
		}
	}
	st := diagnosticAssociation(OleState{Path: private, MachinePath: private, Regs: []OleReg{{Path: private}}, ReadError: private})
	p := diagnosticProbe(OleProbe{Exe: private, Version: private, Error: private, ProbeID: private, Status: private, LegacyBuild: private, HResult: private})
	if b, err := json.Marshal([]any{st, p}); err != nil || bytes.Contains(b, []byte(private)) {
		t.Fatal("path or arbitrary string in initial observation")
	}
	t.Setenv("LOCALAPPDATA", t.TempDir())
	if !writeDiagRecord(diagRecord{Controller: 1, Office: []officeOwned{own}, Earlier: []officeOwned{own}}) {
		t.Fatal("write recovery record")
	}
	if b, err := os.ReadFile(diagRecordPath()); err != nil || bytes.Contains(b, []byte(private)) {
		t.Fatal("document list or version in recovery record")
	}
	report := t.TempDir()
	calls := 0
	start := func(exe, dir string) error {
		calls++
		if !filepath.IsAbs(exe) || filepath.Base(exe) != "explorer.exe" || dir != report {
			t.Fatalf("unexpected launch arguments: %s %s", exe, dir)
		}
		return nil
	}
	if openDiagFolder(report, start) == nil || openDiagFolder(".", start) == nil || calls != 0 {
		t.Fatal("opened incomplete report")
	}
	writeDiagSummary(report, DiagState{})
	if err := openDiagFolder(report, start); err != nil || calls != 1 {
		t.Fatalf("cannot open report: %v, calls %d", err, calls)
	}
}

func TestDiagnosticScratchRecoveryScope(t *testing.T) {
	temp := t.TempDir()
	t.Setenv("TEMP", temp)
	t.Setenv("TMP", temp)
	t.Setenv("LOCALAPPDATA", temp)
	pid := uint32(os.Getpid())
	created, ok := handleCreated(windows.CurrentProcess())
	if !ok {
		t.Fatal("creation identity")
	}
	lease, err := newDiagScratch(pid, created)
	if err != nil {
		t.Fatal(err)
	}
	dir := lease.path()
	if filepath.Dir(dir) != temp {
		t.Fatalf("scratch outside test root: %q", dir)
	}
	if diagControllerGone(pid, created) || cleanDiagScratch(lease, false) {
		t.Fatal("active controller was not protected")
	}
	fake := lease
	fake.Run = "../unrelated"
	if fake.path() != "" || cleanDiagScratch(fake, true) {
		t.Fatal("accepted a path in place of a run ID")
	}
	fake = lease
	fake.FileID++
	if cleanDiagScratch(fake, true) {
		t.Fatal("wrong directory identity")
	}
	write := func(rel string, content []byte) {
		t.Helper()
		if e := os.WriteFile(filepath.Join(dir, rel), content, 0600); e != nil {
			t.Fatal(e)
		}
	}
	marker, _ := json.Marshal(lease)
	write(diagMarker, []byte("invalid"))
	if cleanDiagScratch(lease, true) {
		t.Fatal("wrong marker")
	}
	write(diagMarker, marker)
	write("stage.txt", []byte("test"))
	write("untouched.docx", []byte("keep"))
	if cleanDiagScratch(lease, true) {
		t.Fatal("unrecognized document was removed")
	}
	if b, err := os.ReadFile(filepath.Join(dir, "stage.txt")); err != nil || string(b) != "test" {
		t.Fatal("preflight failed after removing files")
	}
	if err := os.Remove(filepath.Join(dir, "untouched.docx")); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(dir, "documents"), 0700); err != nil {
		t.Fatal(err)
	}
	write(filepath.Join("documents", diagnosticDocument(lease.Run, "word-paste.docx")), []byte("synthetic"))
	if rest := pendingDiagScratch([]diagScratchLease{lease}, dir, pid, created); len(rest) != 0 {
		t.Fatalf("run-owned scratch not cleaned: %+v", rest)
	}
	if _, err := os.Stat(dir); !os.IsNotExist(err) {
		t.Fatal("directory not removed", err)
	}
	// Same numeric PID but a different creation identity simulates a
	// previous run that ended without closing its temporary files.
	prior, err := newDiagScratch(pid, created-1)
	if err != nil {
		t.Fatal(err)
	}
	if !writeDiagRecord(diagRecord{Controller: pid, Created: created - 1, Scratch: []diagScratchLease{prior}}) {
		t.Fatal("could not persist lease")
	}
	cleanupLocked()
	if _, err := os.Stat(prior.path()); !os.IsNotExist(err) {
		t.Fatal("stale directory not removed", err)
	}
	if _, ok := readDiagRecord(); ok {
		t.Fatal("stale lease retained")
	}
}

func TestDiagnosticCommandBoundsAndOwnership(t *testing.T) {
	cmd := "\"C:\\长 路径\\" + strings.Repeat("a", 5000) + "\\WINWORD.EXE\" /Automation"
	words, err := windows.UTF16FromString(cmd)
	if err != nil {
		t.Fatal(err)
	}
	header := int(unsafe.Sizeof(windows.NTUnicodeString{}))
	length := uint32(header + 2*len(words))
	calls := 0
	response := func(buf []byte) (uint32, error) {
		calls++
		if len(buf) < int(length) {
			return length, windows.STATUS_INFO_LENGTH_MISMATCH
		}
		us := (*windows.NTUnicodeString)(unsafe.Pointer(&buf[0]))
		us.Length = uint16(2 * (len(words) - 1))
		us.MaximumLength = us.Length + 2
		us.Buffer = (*uint16)(unsafe.Pointer(&buf[header]))
		copy(unsafe.Slice(us.Buffer, len(words)), words)
		return length, nil
	}
	if got := readProcessCommand(response); got != cmd || !byAutomation(got) || calls != 2 {
		t.Fatal("did not recover complete long command")
	}
	for _, bad := range []string{"word /Automation report.docx", "word /Automation /other", "word \"/Automation", "word \"x /Automation\"", "word /Automation\u0000junk", "word /Automation \"\""} {
		if byAutomation(bad) {
			t.Fatalf("assumed private: %q", bad)
		}
	}
	if !hasEmbeddingArg("\"C:\\Program Files\\OpenDraw.exe\" \"-Embedding\"") || hasEmbeddingArg("app.exe \"-Embedding") || hasEmbeddingArg("app.exe \"file -Embedding\"") {
		t.Fatal("quoted embedding argument")
	}
	if got := readProcessCommand(func([]byte) (uint32, error) { return 1 << 25, windows.STATUS_BUFFER_TOO_SMALL }); got != "" {
		t.Fatal("accepted oversize")
	}
	for n := 0; n < 5; n++ {
		buf := make([]byte, length)
		response(buf)
		us := (*windows.NTUnicodeString)(unsafe.Pointer(&buf[0]))
		switch n {
		case 0:
			us.Length++
		case 1:
			us.MaximumLength = 2
		case 2:
			us.Buffer = (*uint16)(unsafe.Pointer(&buf[0]))
		case 3:
			us.Buffer = (*uint16)(unsafe.Pointer(&buf[len(buf)-2]))
		case 4:
			*us.Buffer = 0
		}
		if commandUnicode(buf) != "" {
			t.Fatalf("accepted malformed command %d", n)
		}
	}
}
