// Tests of the platform-independent parts of the Word / PowerPoint object
// support. The fixtures in testdata/ole come from the page's own EMF writer
// (ethanol at ACS 1996, and the blank picture of an emptied object).

package main

import (
	"bytes"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"math"
	"os"
	"regexp"
	"strings"
	"testing"
	"unicode/utf16"
	"unsafe"
)

func TestGUIDLayout(t *testing.T) {
	g, err := guidBytes(oleCLSID)
	if err != nil {
		t.Fatal(err)
	}
	want := []byte{0x62, 0xC2, 0x11, 0x09, 0x67, 0x10, 0x45, 0x44, 0xA7, 0xC3, 0xAE, 0xFE, 0x5F, 0xA4, 0x3A, 0x4F}
	if string(g[:]) != string(want) {
		t.Fatalf("layout % X", g)
	}
	if _, err := guidBytes("{zz}"); err == nil {
		t.Fatal("bad GUID accepted")
	}
}

func fakeEMF(l, tp, r, b int32) []byte {
	e := make([]byte, 108)
	le := binary.LittleEndian
	le.PutUint32(e[0:], 1)
	le.PutUint32(e[4:], 108)
	le.PutUint32(e[24:], uint32(l))
	le.PutUint32(e[28:], uint32(tp))
	le.PutUint32(e[32:], uint32(r))
	le.PutUint32(e[36:], uint32(b))
	le.PutUint32(e[40:], 0x464D4520)
	return e
}

func TestEMFFrame(t *testing.T) {
	cx, cy, ok := emfFrame(fakeEMF(10, 20, 3010, 1520))
	if !ok || cx != 3000 || cy != 1500 {
		t.Fatalf("got %d %d %v", cx, cy, ok)
	}
	for name, e := range map[string][]byte{"short": make([]byte, 40), "empty frame": fakeEMF(0, 0, 0, 0), "negative": fakeEMF(100, 0, 0, 10)} {
		if _, _, ok := emfFrame(e); ok {
			t.Errorf("%s accepted", name)
		}
	}
	bad := fakeEMF(0, 0, 10, 10)
	bad[40] = 'X'
	if _, _, ok := emfFrame(bad); ok {
		t.Error("wrong signature accepted")
	}
	// the page's own EMF writer: the frame is the drawing's size (pt → 0.01 mm)
	real, err := os.ReadFile("testdata/ole/real.emf")
	if err != nil {
		t.Fatal(err)
	}
	var sz struct{ WPt, HPt float64 }
	b, _ := os.ReadFile("testdata/ole/real.json")
	json.Unmarshal(b, &sz)
	cx, cy, ok = emfFrame(real)
	wantX, wantY := sz.WPt/72*2540, sz.HPt/72*2540
	if !ok || math.Abs(float64(cx)-wantX) > 4 || math.Abs(float64(cy)-wantY) > 4 {
		t.Fatalf("real EMF frame %d × %d, want %.0f × %.0f", cx, cy, wantX, wantY)
	}
	blank, _ := os.ReadFile("testdata/ole/blank.emf")
	if cx, cy, ok := emfFrame(blank); !ok || cx < 800 || cy < 800 {
		t.Fatalf("blank EMF frame %d × %d %v", cx, cy, ok)
	}
}

func TestEnvelope(t *testing.T) {
	doc := []byte(`{"format":"StructureStudio","atoms":[]}`)
	env, err := makeEnvelope(doc)
	if err != nil {
		t.Fatal(err)
	}
	var e map[string]json.RawMessage
	json.Unmarshal(env, &e)
	if string(e["app"]) != `"OpenDraw"` || string(e["version"]) != `"`+AppVersion+`"` {
		t.Fatalf("envelope %s", env)
	}
	back, err := readEnvelope(env)
	if err != nil || string(back) != string(doc) {
		t.Fatalf("round trip %s %v", back, err)
	}
	env, _ = makeEnvelope(nil)
	if back, err := readEnvelope(env); err != nil || back != nil {
		t.Fatalf("empty object %s %v", back, err)
	}
	if _, err := makeEnvelope([]byte(`{bad`)); err == nil {
		t.Fatal("invalid JSON stored")
	}
	if _, err := readEnvelope([]byte(`not json`)); err == nil {
		t.Fatal("unreadable stream accepted")
	}
}

func TestEnvelopePreservesDrawingBytes(t *testing.T) {
	drawings := []string{
		`{"smi":"N->[Zn+2](<-N)(<-N)<-O","text":"A & B"}`,
		" \n{ \"a\": \"x<y\", \"b\": 1.00, \"c\": \"\u2028\u2029\" }\t\r\n",
		`{"literal":"<","escaped":"\u003c","nested":{"doc":"x"},"backslash":"\\u003c"}`,
	}
	for _, input := range drawings {
		doc := []byte(input)
		env, err := makeEnvelope(doc)
		if err != nil {
			t.Fatal(err)
		}
		back, err := readEnvelope(env)
		if err != nil || !bytes.Equal(back, doc) {
			t.Fatalf("original JSON bytes did not survive: got %q, err %v", back, err)
		}
	}
	// A host or an older build may use another field order or add members.
	legacy := []byte(`{"doc":{"smi":"N-\u003e[Ag+]"},"extra":{},"version":"1.0.39","app":"OpenDraw"}`)
	got, err := readEnvelope(legacy)
	if err != nil || string(got) != `{"smi":"N-\u003e[Ag+]"}` {
		t.Fatalf("legacy envelope changed: %q, %v", got, err)
	}
}

func TestObjectDescriptor(t *testing.T) {
	g, _ := guidBytes(oleCLSID)
	d := objectDescriptor(g, 3000, 1500, oleMiscStatus, oleUserType, oleShortType)
	le := binary.LittleEndian
	if int(le.Uint32(d[0:])) != len(d) {
		t.Fatal("cbSize")
	}
	if string(d[4:20]) != string(g[:]) || le.Uint32(d[20:]) != 1 || le.Uint32(d[24:]) != 3000 || le.Uint32(d[28:]) != 1500 || le.Uint32(d[40:]) != 16 {
		t.Fatalf("fields % X", d[:52])
	}
	str := func(off uint32) string {
		var u []uint16
		for i := int(off); i+1 < len(d); i += 2 {
			c := le.Uint16(d[i:])
			if c == 0 {
				break
			}
			u = append(u, c)
		}
		return string(utf16.Decode(u))
	}
	if str(le.Uint32(d[44:])) != oleUserType || str(le.Uint32(d[48:])) != oleShortType {
		t.Fatalf("strings %q %q", str(le.Uint32(d[44:])), str(le.Uint32(d[48:])))
	}
}

func TestRegistryEntries(t *testing.T) {
	exe := `C:\应用 测试\OpenDraw-1.0.9\OpenDraw.exe`
	got := map[string]string{}
	for _, e := range oleRegistryEntries(exe) {
		got[e.Key+"|"+e.Name] = e.Value
		if !strings.HasPrefix(e.Key, `CLSID\`+oleCLSID) && !strings.HasPrefix(e.Key, "OpenDraw.Structure") {
			t.Errorf("key outside our class: %s", e.Key)
		}
	}
	c := `CLSID\` + oleCLSID
	checks := map[string]string{
		c + `\LocalServer32|`:       `"` + exe + `"`,
		c + `\InprocHandler32|`:     "ole32.dll",
		c + `\ProgID|`:              oleProgID,
		oleProgID + `\CLSID|`:       oleCLSID,
		oleProgIDNoVer + `\CurVer|`: oleProgID,
		c + `\MiscStatus|`:          "16",
		c + `\Verb\0|`:              "编辑(&E),0,2",
		c + `|`:                     oleUserType,
	}
	for k, v := range checks {
		if got[k] != v {
			t.Errorf("%s = %q, want %q", k, got[k], v)
		}
	}
	if _, ok := got[c+`\Insertable|`]; !ok {
		t.Error("not insertable")
	}
	if serverPath(got[c+`\LocalServer32|`]) != exe {
		t.Error("server path does not round-trip")
	}
	roots := oleRegistryRoots()
	if len(roots) != 3 || roots[0] != c {
		t.Fatalf("roots %v", roots)
	}
}

func TestServerPath(t *testing.T) {
	for in, want := range map[string]string{
		`"C:\Program Files\OpenDraw\OpenDraw.exe" -Embedding`: `C:\Program Files\OpenDraw\OpenDraw.exe`,
		`C:\Tools\OpenDraw.EXE /Embedding`:                    `C:\Tools\OpenDraw.EXE`,
		`  "D:\x\OpenDraw.exe"  `:                             `D:\x\OpenDraw.exe`,
		`D:\y\OpenDraw.exe`:                                   `D:\y\OpenDraw.exe`,
	} {
		if got := serverPath(in); got != want {
			t.Errorf("serverPath(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestEmbeddingArg(t *testing.T) {
	for _, a := range []string{"-Embedding", "/Embedding", "-embedding", "/EMBEDDING"} {
		if !isEmbeddingArg(a) {
			t.Errorf("%s not recognized", a)
		}
	}
	for _, a := range []string{"Embedding", "-Embed", `C:\a.chemdoc`, "--ole-selftest"} {
		if isEmbeddingArg(a) {
			t.Errorf("%s taken for -Embedding", a)
		}
	}
}

// the self-test's drawings must summarize the way its checks expect
func TestTestDrawings(t *testing.T) {
	src, err := os.ReadFile("ole_test_windows.go")
	if err != nil {
		t.Fatal(err)
	}
	get := func(name string) string {
		m := regexp.MustCompile(name + `\s*=\s*` + "(`[^`]*`|\"[^\"]*\")").FindSubmatch(src)
		if m == nil {
			t.Fatalf("%s not found", name)
		}
		return strings.Trim(string(m[1]), "`\"")
	}
	for _, p := range [][2]string{{"testDocA", "testSummaryA"}, {"testDocB", "testSummaryB"}} {
		s, err := docSummary([]byte(get(p[0])))
		if err != nil || s != get(p[1]) {
			t.Errorf("%s: %q %v, want %q", p[0], s, err, get(p[1]))
		}
	}
	s, _ := docSummary([]byte(`{"atoms":[{"el":"C"},{"el":"C","label":"OMe"}],"records":[{"name":"化合物 1"}]}`))
	if s != "2 atoms (C1 OMe1) · 化合物 1" {
		t.Errorf("summary %q", s)
	}
}

func TestDecodeDrawing(t *testing.T) {
	emf := fakeEMF(0, 0, 100, 100)
	b64 := base64.StdEncoding.EncodeToString(emf)
	if d, e, err := decodeDrawing(`{"atoms":[]}`, b64); err != nil || string(d) != `{"atoms":[]}` || len(e) != len(emf) {
		t.Fatalf("valid payload: %v", err)
	}
	if _, _, err := decodeDrawing(`{"atoms":`, b64); err == nil {
		t.Error("invalid JSON accepted")
	}
	if _, _, err := decodeDrawing(`{}`, "@@@"); err == nil {
		t.Error("invalid base64 accepted")
	}
	if _, _, err := decodeDrawing(`{}`, base64.StdEncoding.EncodeToString([]byte("not an emf, long enough to have a header of eighty-eight bytes......................."))); err == nil {
		t.Error("non-EMF picture accepted")
	}
	if _, e, err := decodeDrawing(`{}`, ""); err != nil || len(e) != 0 {
		t.Error("empty picture refused")
	}
}

// which registration COM uses: this user's over the one for all users, unless
// this user's registration over the one for all users, own registry view first
func TestEffectiveRegistration(t *testing.T) {
	me, old := `C:\new\OpenDraw.exe`, `C:\old\OpenDraw.exe`
	user64 := OleReg{Bits: 64, Path: me, Current: true}
	user32 := OleReg{Bits: 32, Path: me, Current: true}
	mach64 := OleReg{Machine: true, Bits: 64, Path: old}
	mach32 := OleReg{Machine: true, Bits: 32, Path: old}
	all := []OleReg{user64, user32, mach64, mach32}
	cases := []struct {
		name string
		regs []OleReg
		bits int
		want string
	}{
		{"user wins", all, 64, me},
		{"user wins, 32-bit", all, 32, me},
		{"32-bit view missing: falls back to 64", []OleReg{user64}, 32, me},
		{"own view's machine entry before other view's user entry", []OleReg{user64, mach32}, 32, old},
		{"no user entry: machine", []OleReg{mach64, mach32}, 64, old},
		{"nothing", nil, 64, ""},
	}
	for _, c := range cases {
		got := ""
		if r := oleEffective(c.regs, c.bits); r != nil {
			got = r.Path
		}
		if got != c.want {
			t.Errorf("%s: %q, want %q", c.name, got, c.want)
		}
	}

	// the summary the page gets
	st := OleState{Regs: all}
	oleSummarize(&st)
	if !st.Registered || !st.Current || st.Path != me || st.FromMachine || !st.MachineOther || st.MachinePath != old {
		t.Errorf("user over machine: %+v", st)
	}
	// administrator rights decide nothing (a machine with UAC off started what HKCU named)
	st = OleState{Regs: all, Elevated: true}
	oleSummarize(&st)
	if !st.Registered || !st.Current || st.Path != me || !st.MachineOther {
		t.Errorf("all programs elevated: %+v", st)
	}
	st = OleState{Regs: all, AdminSelf: true}
	oleSummarize(&st)
	if !st.Current || st.Path != me || !st.MachineOther || st.MachineSelf {
		t.Errorf("run as administrator: %+v", st)
	}
	// a registration for all users that names this program
	st = OleState{Regs: []OleReg{user64, user32, {Machine: true, Bits: 64, Path: me, Current: true}}}
	oleSummarize(&st)
	if !st.Current || st.MachineOther || !st.MachineSelf || st.MachinePath != me || st.FromMachine {
		t.Errorf("machine names this program: %+v", st)
	}
	// Disabling all-users registration is only valid when both views agree.
	ownMachine := OleReg{Machine: true, Bits: 64, Path: me, Current: true}
	for _, views := range [][]OleReg{{ownMachine, mach32}, {mach32, ownMachine}} {
		st = OleState{Regs: views, MachineToo: true}
		oleSummarize(&st)
		if remove, err := machineRegistrationToDisable(st); err != nil || remove {
			t.Errorf("mixed machine registrations must survive disable: %v, %v", remove, err)
		}
	}
	st = OleState{Regs: []OleReg{ownMachine}, MachineToo: true}
	oleSummarize(&st)
	if remove, err := machineRegistrationToDisable(st); err != nil || !remove {
		t.Errorf("own machine registration should be removed: %v, %v", remove, err)
	}
	st.ReadError = "one registry view is unreadable"
	if remove, err := machineRegistrationToDisable(st); err == nil || remove {
		t.Errorf("unreadable registration must survive disable: %v, %v", remove, err)
	}
	// only one for all users: that is the setting
	st = OleState{Regs: []OleReg{mach64, mach32}, Elevated: true}
	oleSummarize(&st)
	if !st.Registered || st.Current || st.Path != old || !st.FromMachine || !st.MachineOther {
		t.Errorf("machine only: %+v", st)
	}
	st = OleState{Regs: []OleReg{user64, {Bits: 32, Path: old}}}
	oleSummarize(&st)
	if st.Current || st.Path != old {
		t.Errorf("views differ: the other program is named: %+v", st)
	}
	// this user has a 64-bit registration, the 32-bit view only one for all users:
	// the setting is not "from the machine" (disabling still applies)
	st = OleState{Regs: []OleReg{user64, mach32}}
	oleSummarize(&st)
	if st.Current || st.Path != old || st.FromMachine || !st.MachineOther {
		t.Errorf("mixed views: %+v", st)
	}
	st = OleState{Regs: []OleReg{{Bits: 64, Path: me, Current: true, Incomplete: true}}}
	oleSummarize(&st)
	if st.Registered || st.Current {
		t.Errorf("half removed counts as not enabled: %+v", st)
	}
	st = OleState{Regs: []OleReg{{Bits: 64, Path: old, Missing: true}}}
	oleSummarize(&st)
	if !st.Registered || st.Current || !st.Missing {
		t.Errorf("missing program: %+v", st)
	}
	st = OleState{}
	oleSummarize(&st)
	if st.Registered || st.Current || st.Path != "" {
		t.Errorf("nothing registered: %+v", st)
	}
}

func TestServersFromLog(t *testing.T) {
	log := strings.Join([]string{
		`2026-10-25 10:00:00.001 [400] probe: pid 0,  `,
		`2026-10-25 10:00:01.000 [1200] started for an embedded object`,
		`2026-10-25 10:00:01.050 [1200] server started`,
		`2026-10-25 10:00:01.060 [1200] object created`,
		`2026-10-25 10:00:02.000 [1300] started for an embedded object`,
		`2026-10-25 10:00:02.050 [1300] server started: 1.0.12 C:\Program Files\Open Draw\OpenDraw.exe`,
		`2026-10-25 10:00:02.060 [1300] object created`,
		`2026-10-25 10:00:02.100 [1200] object released`,
		`nothing here`,
		`[12] object created`,
	}, "\r\n")
	list := serversFromLog(log)
	if len(list) != 2 || list[0].pid != 1200 || !list[0].created || list[0].exe != "" ||
		list[1].pid != 1300 || list[1].version != "1.0.12" || list[1].exe != `C:\Program Files\Open Draw\OpenDraw.exe` {
		t.Fatalf("list %+v", list)
	}
	// the probe takes the one new process that created an object
	none := map[uint32]string{}
	if s := probeServer(list, map[uint32]string{1200: "OpenDraw.exe"}); s.pid != 1300 {
		t.Errorf("one new: %+v", s)
	}
	// two new ones (another program opened an object meanwhile): cannot tell
	if s := probeServer(list, none); s.pid != 0 {
		t.Errorf("two new taken as one: %+v", s)
	}
	// only started (the object line is missing): the starting process
	if s := probeServer(serversFromLog(`2026-10-25 10:00:01.050 [77] server started: 1.0.12 C:\x\OpenDraw.exe`), none); s.pid != 77 || s.exe != `C:\x\OpenDraw.exe` {
		t.Errorf("started only: %+v", s)
	}
	// a server that was running before the probe is not the answer
	if s := probeServer(serversFromLog(`2026-10-25 10:00:01.060 [55] object created`), map[uint32]string{55: "OpenDraw.exe"}); s.pid != 0 {
		t.Errorf("old process taken: %+v", s)
	}
}

// SHELLEXECUTEINFOW as Windows lays it out on 64-bit systems
func TestShellExecuteInfoLayout(t *testing.T) {
	if unsafe.Sizeof(uintptr(0)) != 8 {
		t.Skip("64-bit layout")
	}
	var s shellExecuteInfo
	for name, got := range map[string][2]uintptr{
		"size":     {unsafe.Sizeof(s), 112},
		"hwnd":     {unsafe.Offsetof(s.hwnd), 8},
		"verb":     {unsafe.Offsetof(s.verb), 16},
		"file":     {unsafe.Offsetof(s.file), 24},
		"params":   {unsafe.Offsetof(s.parameters), 32},
		"dir":      {unsafe.Offsetof(s.directory), 40},
		"show":     {unsafe.Offsetof(s.show), 48},
		"instApp":  {unsafe.Offsetof(s.instApp), 56},
		"idList":   {unsafe.Offsetof(s.idList), 64},
		"class":    {unsafe.Offsetof(s.class), 72},
		"keyClass": {unsafe.Offsetof(s.keyClass), 80},
		"hotKey":   {unsafe.Offsetof(s.hotKey), 88},
		"icon":     {unsafe.Offsetof(s.iconMonitor), 96},
		"process":  {unsafe.Offsetof(s.process), 104},
	} {
		if got[0] != got[1] {
			t.Errorf("%s at %d, want %d", name, got[0], got[1])
		}
	}
}

func TestVersionsAndProbeErrors(t *testing.T) {
	for _, c := range []struct {
		ms, ls uint32
		want   string
	}{{1<<16 | 0, 9 << 16, "1.0.9"}, {1<<16 | 0, 12 << 16, "1.0.12"}, {2<<16 | 3, 4<<16 | 5, "2.3.4.5"}} {
		if got := versionString(c.ms, c.ls); got != c.want {
			t.Errorf("versionString = %q, want %q", got, c.want)
		}
	}
	env, _ := makeEnvelope([]byte(`{"atoms":[]}`))
	if envelopeVersion(env) != AppVersion || envelopeVersion([]byte("x")) != "" {
		t.Error("envelope version")
	}
	if envelopeVersion([]byte(`{"app":"OpenDraw","version":"1.0.9","doc":null}`)) != "1.0.9" {
		t.Error("old envelope version")
	}
	for hr, want := range map[uint32]string{0x80040154: "没有登记", 0x80080005: "登记的程序没能启动", 0x80070002: "登记的程序不存在", 0x8000FFFF: "启动失败（0x8000FFFF）"} {
		if got := probeErrorText(hr); got != want {
			t.Errorf("probeErrorText(%08X) = %q, want %q", hr, got, want)
		}
	}
}

func TestElevateReport(t *testing.T) {
	ok := `{"Program":"OpenDraw","Version":"1.0.13","Checks":[{"Name":"移除全电脑关联","OK":true}],"Passed":true,
	  "Extra":{"State":{"Supported":true,"Registered":true,"Current":true,"Regs":[{"Machine":false,"Bits":64,"Path":"C:\\x\\OpenDraw.exe","Current":true}]}}}`
	c, done, err := parseElevateReport([]byte(ok))
	if !done || err != nil || len(c.State.Regs) != 1 || c.State.Regs[0].Path != `C:\x\OpenDraw.exe` {
		t.Fatalf("report: %+v %v %v", c, done, err)
	}
	failed := `{"Checks":[{"Name":"移除全电脑关联","OK":false,"Detail":"Access is denied."}],"Extra":{"State":{}}}`
	if _, done, err := parseElevateReport([]byte(failed)); !done || err == nil || err.Error() != "Access is denied." {
		t.Fatalf("failure: %v %v", done, err)
	}
	for _, partial := range []string{"", `{"Checks":[`, `{"Program":"OpenDraw"}`} {
		if _, done, _ := parseElevateReport([]byte(partial)); done {
			t.Errorf("incomplete report taken: %q", partial)
		}
	}
}

func TestProbeStatusAndVerdict(t *testing.T) {
	for _, c := range []struct {
		p    OleProbe
		want string
	}{
		{OleProbe{OK: true, Exe: `C:\a\OpenDraw.exe`, Current: true}, probePass},
		{OleProbe{OK: true, Exe: `C:\b\OpenDraw.exe`}, probeFail},
		{OleProbe{Error: "登记的程序没能启动"}, probeFail},
		{OleProbe{OK: true}, probeUnconfirmed}, // answered, but which program could not be told
		{OleProbe{OK: true, Exe: `C:\a\OpenDraw.exe`, Current: true, FromRegistry: true}, probeInferred},
		{OleProbe{OK: true, Exe: `C:\a\OpenDraw.exe`, Current: true, Inferred: true}, probeInferred},
		{OleProbe{Error: "没有登记", FromRegistry: true}, probeInferred},
		{OleProbe{Error: "上一次检查还没有结束", NotRun: true}, probeUnconfirmed},
	} {
		if got := probeStatus(c.p); got != c.want {
			t.Errorf("probeStatus(%+v) = %q, want %q", c.p, got, c.want)
		}
	}
	pass := checkResult{Name: "a", OK: true}
	fail := checkResult{Name: "b"}
	unsure := checkResult{Name: "c", Status: probeUnconfirmed}
	inferredNo := checkResult{Name: "d", Status: probeInferred} // points the wrong way, but only inferred
	inferredYes := checkResult{Name: "e", OK: true, Status: probeInferred}
	for _, c := range []struct {
		checks []checkResult
		want   string
	}{
		{nil, "fail"},
		{[]checkResult{pass}, "pass"},
		{[]checkResult{pass, inferredNo}, "pass"},
		{[]checkResult{inferredYes}, probeUnconfirmed}, // nothing really checked
		{[]checkResult{pass, {Name: "f", OK: true, Status: checkInfo}}, "pass"},
		{[]checkResult{{Name: "f", OK: true, Status: checkInfo}}, probeUnconfirmed},
		{[]checkResult{pass, unsure}, probeUnconfirmed},
		{[]checkResult{unsure, fail}, "fail"},
		{[]checkResult{pass, unsure, inferredYes, fail}, "fail"},
	} {
		if got := reportVerdict(c.checks); got != c.want {
			t.Errorf("reportVerdict(%v) = %q, want %q", c.checks, got, c.want)
		}
	}
}

// a hive in memory for the all-or-nothing logic of changeHives
type memHive struct {
	state                        hiveSnapshot
	readErr, removeErr, writeErr error
	removes                      int
}

func cloneTree(t *regTree) *regTree {
	if t == nil {
		return nil
	}
	c := &regTree{Name: t.Name}
	for _, v := range t.Values {
		c.Values = append(c.Values, regValue{v.Name, v.Type, append([]byte(nil), v.Data...)})
	}
	for _, k := range t.Keys {
		c.Keys = append(c.Keys, cloneTree(k))
	}
	return c
}

func cloneSnap(s hiveSnapshot) hiveSnapshot {
	c := hiveSnapshot{}
	for k, t := range s {
		c[k] = cloneTree(t)
	}
	return c
}

func (h *memHive) read() (hiveSnapshot, error) {
	if h.readErr != nil {
		return nil, h.readErr
	}
	return cloneSnap(h.state), nil
}

func (h *memHive) step(prefix string, change func(h *memHive) error) hiveChange {
	name := map[string]string{errMachinePrefix: machineName, errUserPrefix: userName}[prefix]
	return hiveChange{
		Prefix: prefix,
		Name:   name,
		Read:   h.read,
		Change: func() error { return change(h) },
		Restore: func(s hiveSnapshot) error {
			return restoreSnapshot(s, h.read, func() error {
				h.removes++
				if h.removeErr != nil {
					return h.removeErr
				}
				for k := range h.state {
					h.state[k] = nil
				}
				return nil
			}, func(s hiveSnapshot) error {
				if h.writeErr != nil {
					return h.writeErr
				}
				for k, t := range s {
					if t != nil {
						h.state[k] = cloneTree(t)
					}
				}
				return nil
			})
		},
	}
}

func TestChangeHivesAllOrNothing(t *testing.T) {
	// what was there before: the class in both views (64-bit: another program,
	// 32-bit: a third one, as REG_EXPAND_SZ), the names
	old := func() hiveSnapshot {
		return hiveSnapshot{
			snapKey(0x100, `CLSID\X`): {Name: "X", Keys: []*regTree{{Name: "LocalServer32", Values: []regValue{{"", 1, []byte("A\x00")}}}}},
			snapKey(0x200, `CLSID\X`): {Name: "X", Keys: []*regTree{{Name: "LocalServer32", Values: []regValue{{"", 2, []byte("%B%\x00")}}}}},
			snapKey(0, `P.1`):         {Name: "P.1", Values: []regValue{{"", 1, []byte("t\x00")}}},
			snapKey(0, `P`):           nil,
		}
	}
	ours := &regTree{Name: "X", Keys: []*regTree{{Name: "LocalServer32", Values: []regValue{{"", 1, []byte("ME\x00")}}}}}
	write := func(h *memHive) error { // writeRegistration: remove, then write ours
		for k := range h.state {
			h.state[k] = nil
		}
		h.state[snapKey(0x100, `CLSID\X`)] = cloneTree(ours)
		return nil
	}
	failHalfway := func(h *memHive) error { // removed the old keys, then failed
		for k := range h.state {
			h.state[k] = nil
		}
		return errors.New("Access is denied.")
	}
	failAtOnce := func(h *memHive) error { return errors.New("Access is denied.") }

	// 1. both change
	m, u := &memHive{state: old()}, &memHive{state: old()}
	if err := changeHives([]hiveChange{m.step(errMachinePrefix, write), u.step(errUserPrefix, write)}); err != nil {
		t.Fatal(err)
	}
	if snapshotText(m.state) == snapshotText(old()) || snapshotText(u.state) == snapshotText(old()) {
		t.Fatal("not changed")
	}

	// 2. the second hive fails halfway: both are put back exactly (types,
	// differing views), the error names the second one
	m, u = &memHive{state: old()}, &memHive{state: old()}
	err := changeHives([]hiveChange{m.step(errMachinePrefix, write), u.step(errUserPrefix, failHalfway)})
	if err == nil || err.Error() != errUserPrefix+"Access is denied." {
		t.Fatalf("error %v", err)
	}
	if snapshotText(m.state) != snapshotText(old()) || snapshotText(u.state) != snapshotText(old()) {
		t.Fatalf("not put back:\n%s\n%s", snapshotText(m.state), snapshotText(u.state))
	}

	// 3. the first hive fails before touching anything: nothing to repair, no
	// false "restoring failed" even though removing would be refused too
	m, u = &memHive{state: old(), removeErr: errors.New("Access is denied.")}, &memHive{state: old()}
	err = changeHives([]hiveChange{m.step(errMachinePrefix, failAtOnce), u.step(errUserPrefix, write)})
	if err == nil || err.Error() != errMachinePrefix+"Access is denied." || m.removes != 0 {
		t.Fatalf("error %v, removes %d", err, m.removes)
	}
	if snapshotText(u.state) != snapshotText(old()) {
		t.Fatal("the second hive was changed")
	}

	// 4. a hive that cannot be read: nothing is changed at all
	m, u = &memHive{state: old()}, &memHive{state: old(), readErr: errors.New("denied")}
	err = changeHives([]hiveChange{m.step(errMachinePrefix, write), u.step(errUserPrefix, write)})
	if err == nil || err.Error() != errUserPrefix+"无法读取原设置：denied" || snapshotText(m.state) != snapshotText(old()) {
		t.Fatalf("error %v", err)
	}

	// 5. putting back fails: said so
	m, u = &memHive{state: old()}, &memHive{state: old(), writeErr: errors.New("no")}
	err = changeHives([]hiveChange{m.step(errMachinePrefix, write), u.step(errUserPrefix, failHalfway)})
	if err == nil || !strings.Contains(err.Error(), "；恢复原设置失败（"+userName+"）：no") || !strings.HasPrefix(err.Error(), errUserPrefix) {
		t.Fatalf("error %v", err)
	}
	if snapshotText(m.state) != snapshotText(old()) {
		t.Fatal("the first hive was not put back")
	}
}

func TestSnapshotText(t *testing.T) {
	a := hiveSnapshot{snapKey(0, "P"): {Name: "P", Values: []regValue{{"b", 1, []byte{1}}, {"a", 2, []byte{2}}}, Keys: []*regTree{{Name: "z"}, {Name: "y"}}}, snapKey(0, "Q"): nil}
	b := hiveSnapshot{snapKey(0, "Q"): nil, snapKey(0, "P"): {Name: "P", Values: []regValue{{"a", 2, []byte{2}}, {"b", 1, []byte{1}}}, Keys: []*regTree{{Name: "y"}, {Name: "z"}}}}
	if snapshotText(a) != snapshotText(b) {
		t.Fatal("order matters")
	}
	b[snapKey(0, "P")].Values[0].Type = 1 // REG_SZ instead of REG_EXPAND_SZ
	if snapshotText(a) == snapshotText(b) {
		t.Fatal("type ignored")
	}
}

func TestProbeNotFound(t *testing.T) {
	for _, c := range []struct {
		p    OleProbe
		want bool
	}{
		{OleProbe{Error: "没有登记", HResult: "0x80040154"}, true},
		{OleProbe{Error: "登记的程序不存在", HResult: "0x80070002"}, true},
		{OleProbe{Error: "登记的程序没能启动", HResult: "0x80080005"}, false},
		{OleProbe{Error: "登记的程序 45 秒内没有回应"}, false},
		{OleProbe{OK: true, Exe: `C:\x\OpenDraw.exe`}, false},
	} {
		if got := probeNotFound(c.p); got != c.want {
			t.Errorf("probeNotFound(%+v) = %v", c.p, got)
		}
	}
}

// An object with no drawing shows the placeholder, at its own (non-zero)
// size; the embedded real-renderer sample has a frame and the stated summary.
func TestPlaceholderAndSample(t *testing.T) {
	pcx, pcy, ok := emfFrame(placeholderEMF)
	if !ok || pcx < 1000 || pcy < 500 {
		t.Fatalf("placeholder frame %d × %d (%v)", pcx, pcy, ok)
	}
	for _, c := range []struct {
		emf    []byte
		cx, cy int32
	}{{nil, 0, 0}, {[]byte{}, 1200, 800}, {sampleEMF, 0, 0}} {
		emf, cx, cy := pictureOrPlaceholder(c.emf, c.cx, c.cy)
		if &emf[0] != &placeholderEMF[0] || cx != pcx || cy != pcy {
			t.Fatalf("no drawing: got %d bytes %d × %d", len(emf), cx, cy)
		}
	}
	scx, scy, ok := emfFrame(sampleEMF)
	if !ok {
		t.Fatal("sample EMF has no frame")
	}
	if emf, cx, cy := pictureOrPlaceholder(sampleEMF, scx, scy); &emf[0] != &sampleEMF[0] || cx != scx || cy != scy {
		t.Fatal("a drawing was replaced")
	}
	if s, err := docSummary(sampleDoc); err != nil || s != sampleSummary {
		t.Fatalf("sample summary %q (%v)", s, err)
	}
}

func TestWMFRecords(t *testing.T) {
	// header (9 words), POLYLINE with 2 points (size 8 words), SETBKMODE, EOF
	var b []byte
	w16 := func(v uint16) { b = binary.LittleEndian.AppendUint16(b, v) }
	w32 := func(v uint32) { b = binary.LittleEndian.AppendUint32(b, v) }
	w16(1)
	w16(9)
	w16(0x0300)
	w32(0)
	w16(0)
	w32(8)
	w16(0)
	w32(8)
	w16(0x0325)
	w16(2)
	w16(0)
	w16(0)
	w16(10)
	w16(10)
	w32(4)
	w16(0x0102)
	w16(1)
	w32(3)
	w16(0)
	total, drawing, ok := wmfRecords(b)
	if !ok || total != 3 || drawing != 1 {
		t.Fatalf("got %d records, %d drawing, ok %v", total, drawing, ok)
	}
	if _, _, ok := wmfRecords(b[:20]); ok {
		t.Fatal("cut-off metafile accepted")
	}
}
