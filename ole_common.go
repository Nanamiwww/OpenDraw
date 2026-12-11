package main

// OpenDraw as an OLE embedding server (Windows): a structure copied with
// Ctrl+J becomes an "OpenDraw 结构式" object in Word or PowerPoint; a
// double-click opens it here, and closing the window writes the edit back.
// This file holds what does not depend on Windows, so it can be tested
// anywhere: names, the object's stored data, the clipboard descriptor and the
// registry entries.

import (
	"bytes"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"sort"
	"strings"
	"unicode/utf16"
)

const (
	// never change the class id: documents refer to it
	oleCLSID        = "{0911C262-1067-4445-A7C3-AEFE5FA43A4F}"
	oleProgID       = "OpenDraw.Structure.1"
	oleProgIDNoVer  = "OpenDraw.Structure"
	oleUserType     = "OpenDraw 结构式"
	oleShortType    = "OpenDraw"
	oleNativeFormat = "OpenDraw Structure" // clipboard / storage format name
	oleStreamDoc    = "OpenDraw"           // the drawing (JSON envelope)
	oleStreamEMF    = "OpenDraw.emf"       // its picture
	oleMiscStatus   = 16                   // OLEMISC_CANTLINKINSIDE

	// default size of a new, empty object: 2 × 2 cm in HIMETRIC (0.01 mm)
	oleDefaultExtent = 2000
	// Per-stream limits shared by writes and reads. oleMaxDoc includes the
	// actual encoded JSON envelope, not only its unwrapped drawing.
	oleMaxDoc = 32 << 20
	oleMaxEMF = 32 << 20
)

// OleReg is one registration of the object class: for this user or for all
// users of the computer, in one of the two registry views.
type OleReg struct {
	Machine    bool   // for all users (HKLM); else for this user (HKCU)
	Bits       int    // registry view: 64 or 32 (an Office of that bitness looks there first)
	Path       string // the program
	Current    bool   // ... is this one
	Missing    bool   // ... no longer exists
	Incomplete bool   // the class without its name (half removed): register again
}

// OleState tells the page what the registry, as this program reads it, sets
// up for Ctrl+J objects. That is the setting, not proof: whether a
// double-click really opens this program only a probe that starts it shows
// (oleCheck) – on one test machine another program's view of the same
// user's registry differed from this program's.
type OleState struct {
	Supported  bool   // Windows desktop
	Registered bool   // some OpenDraw is registered
	Path       string // the registered program (the other one, if they differ)
	Current    bool   // ... and it is this one, for 64-bit and 32-bit Office
	Missing    bool   // ... and it no longer exists
	ReadError  string // incomplete read is unknown, never a verified match
	// ... and it is the registration for all users: this user has none, in
	// either registry view
	FromMachine bool
	// this program runs with administrator rights and so do all programs of
	// the user (no split token: UAC off, or the built-in Administrator) – for
	// the details; it decides MachineToo only
	Elevated bool
	// enabling and disabling change the registration for all users too:
	// Elevated with UAC on (the built-in Administrator without approval
	// mode). Microsoft documents that COM ignores per-user registrations for
	// processes above medium integrity; with UAC off a test machine showed
	// otherwise, with UAC on it is untested – and there, every program of this
	// user having full rights, pointing HKLM at the user's folder is no risk.
	MachineToo bool
	// only this program was started "as administrator" (UAC on): its own COM
	// requests may be answered differently from a normally started Office's,
	// so the check reads the registry instead of starting anything
	AdminSelf bool
	// this program runs under another Windows account than the one signed in
	// (started as administrator with someone else's password): enabling here
	// would not reach the signed-in user's Word / PowerPoint
	OtherUser bool
	Regs      []OleReg
	// a registration for all users that points elsewhere (this user's own
	// one, if there is one, comes first)
	MachineOther bool
	MachinePath  string
	// a registration for all users that names this program (written by
	// OpenDraw 1.0.12–1.0.13 where all programs ran as administrator); with
	// UAC on that is unsafe: any program that replaces OpenDraw.exe in the
	// user's folder would run in an Office started as administrator
	MachineSelf bool
}

// OleProbe is what COM really started for an OpenDraw object, the way an
// Office of the given bitness asks for it.
type OleProbe struct {
	PID          uint32 `json:",omitempty"` // responding server, observed before Release
	Created      int64  `json:",omitempty"` // Windows process creation identity
	ClientPID    int    `json:",omitempty"` // the isolated activation client
	ProbeID      string `json:",omitempty"` // binds the child report to this invocation
	Bits         int
	OK           bool   // a program answered
	Exe          string // that program ("" if it could not be told)
	Version      string // its version
	Current      bool   // it is this program
	Error        string // why nothing answered
	FromRegistry bool   // nothing was started: what the registry names
	// not started for this bitness: what the registry names, or – when it
	// names the same program for both – the other bitness's result
	Inferred bool
	// the check itself could not be carried out (another one still running,
	// COM not available): nothing was found out
	NotRun bool
	// the program that answered is the one the registration names (it may
	// be another version, kept on purpose)
	Configured bool
	HResult    string // why nothing answered, as COM said it ("0x80040154")
	Status     string // probeStatus
}

// probeNotFound: COM found no registration, or not the program it names –
// while the registry as read here may well name one (another view of it).
func probeNotFound(p OleProbe) bool {
	switch p.HResult {
	case "0x80040154", "0x80070002", "0x80070003": // REGDB_E_CLASSNOTREG, file / path not found
		return !p.OK
	}
	return false
}

// What a probe found out: started, and it was this program (pass) / nothing
// answered, or another program did (fail) / a program answered but which one
// could not be told (unconfirmed) / not started at all, the registry says
// (inferred). Only pass counts as passed.
const (
	probePass        = "pass"
	probeFail        = "fail"
	probeUnconfirmed = "unconfirmed"
	probeInferred    = "inferred"
)

func probeStatus(p OleProbe) string {
	switch {
	case p.NotRun:
		return probeUnconfirmed
	case p.FromRegistry || p.Inferred:
		return probeInferred
	case p.OK && p.Exe == "":
		return probeUnconfirmed
	case p.OK && p.Current:
		return probePass
	}
	return probeFail
}

// checkResult is one line of a test report. Status "" means OK decides;
// "unconfirmed" and "inferred" lines are neither passed nor failed (OK then
// tells which way they point), nor are "info" lines (for reference only).
type checkResult struct {
	Name   string
	OK     bool
	Status string `json:",omitempty"`
	Detail string `json:",omitempty"`
}

// reportVerdict: "fail" when something failed (or the report is empty);
// "unconfirmed" when nothing failed but something could not be told, or
// nothing was really checked (only inferred / info lines); else "pass".
func reportVerdict(checks []checkResult) string {
	if len(checks) == 0 {
		return "fail"
	}
	v, n := "pass", 0
	for _, c := range checks {
		switch c.Status {
		case probeInferred, checkInfo:
			continue
		case probeUnconfirmed:
			v = probeUnconfirmed
		default:
			if !c.OK {
				return "fail"
			}
		}
		n++
	}
	if n == 0 {
		return probeUnconfirmed
	}
	return v
}

// checkInfo marks a report line given for reference only.
const checkInfo = "info"

// OleCheck: the registrations and what double-clicking really starts.
type OleCheck struct {
	State  OleState
	Probes []OleProbe
}

// oleEffective returns the registration a client of the given bitness gets
// from the merged view of the registry: this user's over the one for all
// users, first in the client's own registry view, then in the other one.
func oleEffective(regs []OleReg, bits int) *OleReg {
	find := func(machine bool, b int) *OleReg {
		for i := range regs {
			if regs[i].Machine == machine && regs[i].Bits == b {
				return &regs[i]
			}
		}
		return nil
	}
	for _, b := range []int{bits, 96 - bits} { // 64 ↔ 32
		if r := find(false, b); r != nil {
			return r
		}
		if r := find(true, b); r != nil {
			return r
		}
	}
	return nil
}

// oleSummarize fills in the setting from st.Regs.
func oleSummarize(st *OleState) {
	e64, e32 := oleEffective(st.Regs, 64), oleEffective(st.Regs, 32)
	st.Registered = e64 != nil || e32 != nil
	st.Current = st.Registered
	var shown *OleReg // the one to name: the other program, if they differ
	for _, e := range []*OleReg{e64, e32} {
		if e == nil {
			continue
		}
		if e.Incomplete {
			st.Registered = false // half removed: enable again
		}
		if !e.Current || e.Missing {
			st.Current = false
		}
		if shown == nil || (shown.Current && !e.Current) {
			shown = e
		}
	}
	hasUser := false
	for _, r := range st.Regs {
		if !r.Machine {
			hasUser = true
		}
	}
	if shown != nil {
		st.Path, st.Missing, st.FromMachine = shown.Path, shown.Missing, shown.Machine && !hasUser
	}
	if !st.Registered {
		st.Current = false
	}
	for _, r := range st.Regs {
		if !r.Machine {
			continue
		}
		if !r.Current || r.Missing {
			st.MachineOther, st.MachinePath = true, r.Path
			break
		}
		st.MachineSelf, st.MachinePath = true, r.Path
	}
	if st.MachineOther {
		st.MachineSelf = false
	}
}

// Machine registration shares ProgID keys across the two Windows views.
func machineRegistrationToDisable(st OleState) (bool, error) {
	if st.ReadError != "" {
		return false, fmt.Errorf("无法核对双击编辑关联，请重新检查后停用：%s", strings.TrimSpace(st.ReadError))
	}
	return st.MachineToo && st.MachineSelf, nil
}

// EmbedInfo is what the page needs when OpenDraw was started by Word or
// PowerPoint to edit an object.
type EmbedInfo struct {
	Session  string // unique object instance; all page writes bind this token
	Active   bool   // editing an object of another program
	HostApp  string // e.g. "Microsoft Word"
	HostDoc  string // the document's name there
	Doc      string // the drawing (JSON; "" for a new, empty object)
	IsNew    bool
	Orphaned bool   // the other program let go: edits can no longer be written back
	Ended    string // closed by the other program: "saved" or "discarded" (the window closes shortly)
}

// EmbedPayload carries the drawing and its picture (base64 EMF) from the page.
type EmbedPayload struct {
	Doc     string
	EMF     string
	Session string
	EditSeq *uint64 // present, nonnegative JS-safe integer; nil is not revision zero
}

// OlePayload is what Ctrl+J copies: the drawing, its picture and the
// fragment OpenDraw itself pastes.
type OlePayload struct {
	Doc      string
	EMF      string
	Fragment string
}

func decodeDrawing(doc, emf64 string) ([]byte, []byte, error) {
	if len(doc) > oleMaxDoc {
		return nil, nil, errors.New("绘图太大")
	}
	if doc != "" && !json.Valid([]byte(doc)) {
		return nil, nil, errors.New("结构数据不是有效的 JSON")
	}
	// The limit includes the envelope header and closing brace.
	if _, err := makeEnvelope([]byte(doc)); err != nil {
		return nil, nil, err
	}
	emf, err := base64.StdEncoding.DecodeString(emf64)
	if err != nil {
		return nil, nil, err
	}
	if len(emf) > oleMaxEMF {
		return nil, nil, errors.New("图片太大")
	}
	if len(emf) > 0 {
		if _, _, ok := emfFrame(emf); !ok {
			return nil, nil, errors.New("图片不是有效的 EMF")
		}
	}
	return []byte(doc), emf, nil
}

// oleEnvelope is the content of the "OpenDraw" stream.
type oleEnvelope struct {
	App     string          `json:"app"`
	Version string          `json:"version"`
	Doc     json.RawMessage `json:"doc"`
}

func envelopePrefix(version string) []byte {
	v, _ := json.Marshal(version) // JSON string encoding always succeeds.
	prefix := append([]byte(`{"app":"OpenDraw","version":`), v...)
	return append(prefix, `,"doc":`...)
}

func makeEnvelope(doc []byte) ([]byte, error) {
	if len(doc) > oleMaxDoc {
		return nil, errors.New("绘图太大")
	}
	if len(doc) == 0 {
		doc = []byte("null")
	}
	if !json.Valid(doc) {
		return nil, errors.New("结构数据不是有效的 JSON")
	}
	// RawMessage passed through json.Marshal would compact the drawing and
	// HTML-escape its SMILES arrows, ampersands, and label text. This is a
	// JSON storage stream: keep the complete validated drawing verbatim.
	prefix := envelopePrefix(AppVersion)
	if len(doc) > oleMaxDoc-len(prefix)-1 {
		return nil, errors.New("绘图封装后太大")
	}
	b := make([]byte, 0, len(prefix)+len(doc)+1)
	b = append(b, prefix...)
	b = append(b, doc...)
	return append(b, '}'), nil
}

// readEnvelope returns the drawing stored in an object (nil for an empty one).
func readEnvelope(b []byte) ([]byte, error) {
	if len(b) > oleMaxDoc {
		return nil, errors.New("绘图封装后太大")
	}
	var e oleEnvelope
	if err := json.Unmarshal(b, &e); err != nil {
		return nil, fmt.Errorf("对象中的结构数据无法读取：%v", err)
	}
	if len(e.Doc) == 0 || string(e.Doc) == "null" {
		return nil, nil
	}
	// Unmarshal's RawMessage drops whitespace around the JSON value. For
	// our own envelope layout recover it, including across product versions.
	// Other valid envelopes can order or space their members independently.
	body := bytes.TrimSpace(b)
	if e.App == "OpenDraw" && len(body) > 0 {
		if raw, ok := bytes.CutPrefix(body[:len(body)-1], envelopePrefix(e.Version)); ok &&
			len(raw) != len(e.Doc) && bytes.Equal(bytes.TrimSpace(raw), e.Doc) {
			return bytes.Clone(raw), nil
		}
	}
	return e.Doc, nil
}

// guidBytes gives a GUID string in memory layout (Data1–3 little-endian).
func guidBytes(s string) ([16]byte, error) {
	var g [16]byte
	h := strings.NewReplacer("{", "", "}", "", "-", "").Replace(s)
	raw, err := hex.DecodeString(h)
	if err != nil || len(raw) != 16 {
		return g, fmt.Errorf("invalid GUID %q", s)
	}
	g[0], g[1], g[2], g[3] = raw[3], raw[2], raw[1], raw[0]
	g[4], g[5] = raw[5], raw[4]
	g[6], g[7] = raw[7], raw[6]
	copy(g[8:], raw[8:])
	return g, nil
}

// emfFrame reads the picture frame of an enhanced metafile (rclFrame, in
// 0.01 mm – the HIMETRIC units OLE uses for an object's size).
func emfFrame(emf []byte) (cx, cy int32, ok bool) {
	if len(emf) < 88 || binary.LittleEndian.Uint32(emf[0:]) != 1 || binary.LittleEndian.Uint32(emf[40:]) != 0x464D4520 {
		return 0, 0, false
	}
	l := int32(binary.LittleEndian.Uint32(emf[24:]))
	t := int32(binary.LittleEndian.Uint32(emf[28:]))
	r := int32(binary.LittleEndian.Uint32(emf[32:]))
	b := int32(binary.LittleEndian.Uint32(emf[36:]))
	cx, cy = r-l, b-t
	if cx <= 0 || cy <= 0 {
		return 0, 0, false
	}
	return cx, cy, true
}

func wideZ(s string) []byte {
	u := utf16.Encode([]rune(s))
	b := make([]byte, 2*len(u)+2)
	for i, c := range u {
		binary.LittleEndian.PutUint16(b[2*i:], c)
	}
	return b
}

// objectDescriptor builds the "Object Descriptor" clipboard format
// (OBJECTDESCRIPTOR followed by the two strings it points to).
func objectDescriptor(clsid [16]byte, cx, cy int32, status uint32, userType, source string) []byte {
	const head = 52
	ut, src := wideZ(userType), wideZ(source)
	b := make([]byte, head+len(ut)+len(src))
	le := binary.LittleEndian
	le.PutUint32(b[0:], uint32(len(b))) // cbSize
	copy(b[4:20], clsid[:])
	le.PutUint32(b[20:], 1) // DVASPECT_CONTENT
	le.PutUint32(b[24:], uint32(cx))
	le.PutUint32(b[28:], uint32(cy))
	// pointl (32..39) stays 0
	le.PutUint32(b[40:], status)
	le.PutUint32(b[44:], head)                 // dwFullUserTypeName
	le.PutUint32(b[48:], uint32(head+len(ut))) // dwSrcOfCopy
	copy(b[head:], ut)
	copy(b[head+len(ut):], src)
	return b
}

type regEntry struct {
	Key   string // below HKEY_CURRENT_USER\Software\Classes
	Name  string // value name ("" = default value)
	Value string
	Bare  bool // the key only, no value
}

// oleRegistryEntries lists what registering writes (per user, no
// administrator rights needed).
func oleRegistryEntries(exe string) []regEntry {
	c := `CLSID\` + oleCLSID
	q := `"` + exe + `"`
	return []regEntry{
		{Key: c, Value: oleUserType},
		{Key: c + `\LocalServer32`, Value: q},
		{Key: c + `\InprocHandler32`, Value: "ole32.dll"},
		{Key: c + `\ProgID`, Value: oleProgID},
		{Key: c + `\VersionIndependentProgID`, Value: oleProgIDNoVer},
		{Key: c + `\Insertable`, Bare: true},
		{Key: c + `\DefaultIcon`, Value: q + ",0"},
		{Key: c + `\AuxUserType\2`, Value: oleShortType},
		{Key: c + `\AuxUserType\3`, Value: oleShortType},
		{Key: c + `\MiscStatus`, Value: fmt.Sprint(oleMiscStatus)},
		{Key: c + `\Verb\0`, Value: "编辑(&E),0,2"},
		{Key: c + `\Verb\1`, Value: "打开(&O),0,2"},
		{Key: c + `\DataFormats\GetSet\0`, Value: "14,1,64,1"}, // CF_ENHMETAFILE, content, TYMED_ENHMF, get
		{Key: c + `\DataFormats\GetSet\1`, Value: "3,1,32,1"},  // CF_METAFILEPICT, content, TYMED_MFPICT, get
		{Key: oleProgID, Value: oleUserType},
		{Key: oleProgID + `\CLSID`, Value: oleCLSID},
		{Key: oleProgID + `\Insertable`, Bare: true},
		{Key: oleProgIDNoVer, Value: oleUserType},
		{Key: oleProgIDNoVer + `\CLSID`, Value: oleCLSID},
		{Key: oleProgIDNoVer + `\CurVer`, Value: oleProgID},
	}
}

// the keys unregistering removes (with everything below them)
func oleRegistryRoots() []string {
	return []string{`CLSID\` + oleCLSID, oleProgID, oleProgIDNoVer}
}

// serverPath extracts the program from a LocalServer32 value
// ("C:\path\OpenDraw.exe" with or without quotes and arguments).
func serverPath(v string) string {
	v = strings.TrimSpace(v)
	if strings.HasPrefix(v, `"`) {
		if i := strings.Index(v[1:], `"`); i >= 0 {
			return v[1 : 1+i]
		}
		return strings.Trim(v, `"`)
	}
	if i := strings.Index(strings.ToLower(v), ".exe"); i >= 0 {
		return v[:i+4]
	}
	return v
}

// docSummary describes a stored drawing in a few words (for the checks
// that read objects back from Word / PowerPoint files): element counts of
// the drawn atoms (no implicit hydrogens) and record names.
func docSummary(doc []byte) (string, error) {
	var d struct {
		Atoms []struct {
			El    string `json:"el"`
			Label string `json:"label"`
		} `json:"atoms"`
		Records []struct {
			Name string `json:"name"`
		} `json:"records"`
	}
	if err := json.Unmarshal(doc, &d); err != nil {
		return "", err
	}
	count := map[string]int{}
	for _, a := range d.Atoms {
		k := a.El
		if a.Label != "" {
			k = a.Label
		}
		if k == "" {
			k = "C"
		}
		count[k]++
	}
	keys := make([]string, 0, len(count))
	for k := range count {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	parts := make([]string, 0, len(keys))
	for _, k := range keys {
		parts = append(parts, fmt.Sprintf("%s%d", k, count[k]))
	}
	s := fmt.Sprintf("%d atoms (%s)", len(d.Atoms), strings.Join(parts, " "))
	var names []string
	for _, r := range d.Records {
		if r.Name != "" {
			names = append(names, r.Name)
		}
	}
	if len(names) > 0 {
		s += " · " + strings.Join(names, ", ")
	}
	return s, nil
}

// isEmbeddingArg reports the flag COM adds when it starts the program for an
// embedded object.
func isEmbeddingArg(a string) bool {
	return strings.EqualFold(a, "-Embedding") || strings.EqualFold(a, "/Embedding")
}

// envelopeVersion tells which OpenDraw version wrote a stored object ("" if
// the stream cannot be read).
func envelopeVersion(b []byte) string {
	var e oleEnvelope
	if json.Unmarshal(b, &e) != nil {
		return ""
	}
	return e.Version
}

// versionString formats a file version resource: 1.0.9.0 → "1.0.9".
func versionString(ms, ls uint32) string {
	v := fmt.Sprintf("%d.%d.%d", ms>>16, ms&0xFFFF, ls>>16)
	if b := ls & 0xFFFF; b != 0 {
		v += fmt.Sprintf(".%d", b)
	}
	return v
}

var oleLogLineRe = regexp.MustCompile(`^\S+ \S+ \[(\d+)\] (.*?)\s*$`)

// logServer is a process seen in ole.log starting a server or creating an
// object.
type logServer struct {
	pid              uint32
	version, exe     string // from "server started: <version> <exe>" (since 1.0.12)
	started, created bool
}

// serversFromLog lists, in order of appearance, the processes that in this
// piece of ole.log started a server or created an object. Every OpenDraw
// since 1.0.9 logs "server started" and "object created" with its process
// id; since 1.0.12 the first line also names its version and program
// ("server started: 1.0.12 C:\…\OpenDraw.exe").
func serversFromLog(text string) []logServer {
	var list []logServer
	at := map[uint32]int{}
	get := func(id uint32) *logServer {
		i, ok := at[id]
		if !ok {
			i = len(list)
			at[id] = i
			list = append(list, logServer{pid: id})
		}
		return &list[i]
	}
	for _, line := range strings.Split(text, "\n") {
		m := oleLogLineRe.FindStringSubmatch(strings.TrimRight(line, "\r"))
		if m == nil {
			continue
		}
		var id uint32
		if _, err := fmt.Sscan(m[1], &id); err != nil || id == 0 {
			continue
		}
		switch msg := m[2]; {
		case msg == "server started":
			get(id).started = true
		case strings.HasPrefix(msg, "server started: "):
			s := get(id)
			s.started = true
			rest := strings.TrimPrefix(msg, "server started: ")
			if i := strings.IndexByte(rest, ' '); i > 0 {
				s.version, s.exe = rest[:i], strings.TrimSpace(rest[i+1:])
			}
		case msg == "object created":
			get(id).created = true
		}
	}
	return list
}

// probeServer picks the process that answered a probe: of the processes
// that were not running before it (before), the one that created an object
// (else the one that started a server); 0 when there is not exactly one.
func probeServer(list []logServer, before map[uint32]string) logServer {
	var created, started []logServer
	for _, s := range list {
		if _, old := before[s.pid]; old {
			continue
		}
		if s.created {
			created = append(created, s)
		} else if s.started {
			started = append(started, s)
		}
	}
	switch {
	case len(created) == 1:
		return created[0]
	case len(created) == 0 && len(started) == 1:
		return started[0]
	}
	return logServer{}
}

// probeErrorText says why COM could not start a program for the objects.
func probeErrorText(hr uint32) string {
	switch hr {
	case 0x80040154: // REGDB_E_CLASSNOTREG
		return "没有登记"
	case 0x80080005: // CO_E_SERVER_EXEC_FAILURE
		return "登记的程序没能启动"
	case 0x80070002, 0x80070003: // file / path not found
		return "登记的程序不存在"
	case 0x80070005: // E_ACCESSDENIED
		return "没有权限启动登记的程序"
	case 0x800700C1: // ERROR_BAD_EXE_FORMAT
		return "登记的程序无法运行"
	case 0x80040111: // CLASS_E_CLASSNOTAVAILABLE
		return "登记的程序不提供这类对象"
	}
	return fmt.Sprintf("启动失败（0x%08X）", hr)
}

// parseElevateReport reads the report of the elevated helper
// (oleRemoveMachine): why it failed, if it did. ok is false while the file is
// not there in full.
func parseElevateReport(b []byte) (c OleCheck, ok bool, err error) {
	var r struct {
		Checks []struct {
			Name   string
			OK     bool
			Detail string
		}
		Extra json.RawMessage
	}
	if json.Unmarshal(b, &r) != nil || len(r.Checks) == 0 {
		return c, false, nil
	}
	if len(r.Extra) > 0 {
		_ = json.Unmarshal(r.Extra, &c)
	}
	for _, x := range r.Checks {
		if !x.OK {
			d := x.Detail
			if d == "" {
				d = x.Name + " 失败"
			}
			return c, true, errors.New(d)
		}
	}
	return c, true, nil
}

// shellExecuteInfo is SHELLEXECUTEINFOW (the 64-bit layout is checked by a
// test): ShellExecuteEx hands back the started process, so it can be waited for.
type shellExecuteInfo struct {
	size        uint32
	mask        uint32
	hwnd        uintptr
	verb        *uint16
	file        *uint16
	parameters  *uint16
	directory   *uint16
	show        int32
	instApp     uintptr
	idList      uintptr
	class       *uint16
	keyClass    uintptr
	hotKey      uint32
	iconMonitor uintptr
	process     uintptr
}

// ---------------------------------------------------------------- putting the registry back

// regTree is a registry key with everything below it, as read.
type regTree struct {
	Name   string
	Values []regValue
	Keys   []*regTree
}

type regValue struct {
	Name string
	Type uint32
	Data []byte
}

// hiveSnapshot holds OpenDraw's keys in one hive: "<view>|<root>" → the key
// with everything below it, nil where it is absent.
type hiveSnapshot map[string]*regTree

func snapKey(view uint32, root string) string { return fmt.Sprintf("%d|%s", view, root) }

// snapshotText writes a snapshot out in a fixed order (one line per key and
// per value: name, type, data), so that two snapshots compare as strings.
func snapshotText(s hiveSnapshot) string {
	roots := make([]string, 0, len(s))
	for k := range s {
		roots = append(roots, k)
	}
	sort.Strings(roots)
	var b strings.Builder
	var walk func(path string, t *regTree)
	walk = func(path string, t *regTree) {
		fmt.Fprintf(&b, "K %s\n", path)
		vs := append([]regValue(nil), t.Values...)
		sort.Slice(vs, func(i, j int) bool { return vs[i].Name < vs[j].Name })
		for _, v := range vs {
			fmt.Fprintf(&b, "V %s %q %d %x\n", path, v.Name, v.Type, v.Data)
		}
		ks := append([]*regTree(nil), t.Keys...)
		sort.Slice(ks, func(i, j int) bool { return ks[i].Name < ks[j].Name })
		for _, c := range ks {
			walk(path+`\`+c.Name, c)
		}
	}
	for _, r := range roots {
		if t := s[r]; t != nil {
			walk(r, t)
		} else {
			fmt.Fprintf(&b, "- %s\n", r)
		}
	}
	return b.String()
}

// hiveChange is one registry hive that enabling or disabling changes: what
// is there is read first, so that it can be put back exactly.
type hiveChange struct {
	Prefix  string // starts the error: which settings could not be changed
	Name    string // those settings, for "恢复原设置失败（…）"
	Read    func() (hiveSnapshot, error)
	Change  func() error
	Restore func(hiveSnapshot) error
}

// Prefixes of the errors of changeHives (the page shows what follows as
// details), and the names of the settings in them.
const (
	errMachinePrefix = "无法更新全电脑关联："
	errUserPrefix    = "无法更新当前用户的设置："
	machineName      = "全电脑关联"
	userName         = "当前用户的设置"
)

// changeHives changes the hives in order, all or nothing: every hive is read
// before any is changed (one that cannot be read stops everything, unchanged);
// when a change fails, that hive and the ones changed before it are put back.
// The error says which settings could not be changed and, if putting them
// back failed too, which ones and why ("…；恢复原设置失败（全电脑关联）：…").
func changeHives(hs []hiveChange) error {
	snaps := make([]hiveSnapshot, len(hs))
	for i, h := range hs {
		s, err := h.Read()
		if err != nil {
			return fmt.Errorf("%s无法读取原设置：%v", h.Prefix, err)
		}
		snaps[i] = s
	}
	for i, h := range hs {
		if err := h.Change(); err != nil {
			var rerr error
			for j := i; j >= 0; j-- {
				if e := hs[j].Restore(snaps[j]); e != nil && rerr == nil {
					rerr = fmt.Errorf("（%s）：%v", hs[j].Name, e)
				}
			}
			return restoreFailed(fmt.Errorf("%s%v", h.Prefix, err), rerr)
		}
	}
	return nil
}

// restoreFailed: err, and – if putting things back failed too – that as well
// (the page then does not say that nothing changed). restoreErr reads
// "（<which settings>）：<why>".
func restoreFailed(err, restoreErr error) error {
	if restoreErr == nil {
		return err
	}
	return fmt.Errorf("%v；恢复原设置失败%v", err, restoreErr)
}

// restoreSnapshot puts a hive back to s. While it still matches s nothing is
// done (a change that failed before touching anything needs no repair);
// otherwise OpenDraw's keys are removed, written again from s, and read
// back: only an exact match counts.
func restoreSnapshot(s hiveSnapshot, read func() (hiveSnapshot, error), remove func() error, write func(hiveSnapshot) error) error {
	want := snapshotText(s)
	if cur, err := read(); err == nil && snapshotText(cur) == want {
		return nil
	}
	rmErr := remove()
	wErr := write(s)
	cur, err := read()
	if err == nil && snapshotText(cur) == want {
		return nil
	}
	for _, e := range []error{rmErr, wErr, err} {
		if e != nil {
			return e
		}
	}
	return errors.New("恢复后与原设置不一致")
}

// wmfRecords counts the records of a Windows metafile (the bits of an
// HMETAFILE): all of them, and those that draw (lines, shapes, text,
// bitmaps) — so a cache kept as WMF can be told from an empty one.
func wmfRecords(b []byte) (total, drawing int, ok bool) {
	if len(b) < 18 {
		return 0, 0, false
	}
	hdr := int(binary.LittleEndian.Uint16(b[2:4])) * 2 // header size in words
	if hdr < 18 || hdr > len(b) {
		return 0, 0, false
	}
	draws := map[uint16]bool{
		0x0213: true, // LINETO
		0x0324: true, // POLYGON
		0x0325: true, // POLYLINE
		0x0538: true, // POLYPOLYGON
		0x0418: true, // ELLIPSE
		0x041B: true, // RECTANGLE
		0x061C: true, // ROUNDRECT
		0x0817: true, // ARC
		0x081A: true, // PIE
		0x0830: true, // CHORD
		0x0521: true, // TEXTOUT
		0x0A32: true, // EXTTEXTOUT
		0x0B41: true, // DIBSTRETCHBLT
		0x0940: true, // DIBBITBLT
		0x0F43: true, // STRETCHDIB
		0x0B23: true, // STRETCHBLT
		0x0922: true, // BITBLT
		0x041F: true, // SETPIXEL
	}
	for off := hdr; off+6 <= len(b); {
		size := int(binary.LittleEndian.Uint32(b[off:])) * 2
		fn := binary.LittleEndian.Uint16(b[off+4:])
		if size < 6 || off+size > len(b) {
			return total, drawing, false
		}
		total++
		if fn == 0 { // EOF
			return total, drawing, true
		}
		if draws[fn] {
			drawing++
		}
		off += size
	}
	return total, drawing, false
}
