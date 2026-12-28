package main

// The Word / PowerPoint diagnosis ("帮助 → Word / PPT 诊断…", or
// OpenDraw.exe --office-diag): the parts that do not depend on Windows, so
// they can be tested anywhere – report lines, the verdict, the summary, and
// reading what the checks leave behind (stage files, the OLE cache streams).

import (
	"encoding/binary"
	"fmt"
	"math"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

// DiagItem is one line of the diagnosis.
type DiagItem struct {
	Part   string // 自检, 32 位, Word, PowerPoint, 测试模式, or "" (the run itself)
	Name   string
	Status string // diagPass, diagFail, probeUnconfirmed, diagSkipped, probeInferred, checkInfo
	Detail string `json:",omitempty"`
}

const (
	diagPass    = "pass"
	diagFail    = "fail"
	diagSkipped = "skipped" // not carried out (a step before it failed, or it does not apply)
	diagStopped = "stopped" // verdict: the user stopped the run
)

// DiagCounts counts the lines by status.
type DiagCounts struct {
	Pass, Fail, Unconfirmed, Skipped, Inferred, Info int
}

// DiagState is what the page shows while the diagnosis runs and afterwards.
type DiagState struct {
	RunID    string // identifies one run; stale UI requests cannot stop a later run
	Running  bool
	Stopping bool   // stop asked for, cleaning up
	Done     bool   // finished (or stopped) and written
	Stage    string // the step running now
	StageAt  int64  `json:",omitempty"` // when it began (unix ms): the window shows how long it has taken
	Dir      string // report folder
	Items    []DiagItem
	Counts   DiagCounts
	Result   string // pass / fail / unconfirmed / stopped (when Done)
	Started  string
	Ended    string
	Error    string // the run could not even start
	Notice   string // what was cleaned up after an earlier run that did not finish
}

func diagCount(items []DiagItem) DiagCounts {
	var c DiagCounts
	for _, it := range items {
		switch it.Status {
		case diagPass:
			c.Pass++
		case diagFail:
			c.Fail++
		case probeUnconfirmed:
			c.Unconfirmed++
		case diagSkipped:
			c.Skipped++
		case probeInferred:
			c.Inferred++
		case checkInfo:
			c.Info++
		}
	}
	return c
}

// diagVerdict: fail when anything failed; stopped when the user stopped the
// run; unconfirmed when something could not be told or was not carried out,
// or nothing at all passed; else pass. Inferred and info lines never count.
func diagVerdict(items []DiagItem, stopped bool) string {
	c := diagCount(items)
	switch {
	case c.Fail > 0:
		return diagFail
	case stopped:
		return diagStopped
	case c.Unconfirmed > 0 || c.Skipped > 0 || c.Pass == 0:
		return probeUnconfirmed
	}
	return diagPass
}

// diagStatusWord is the status as the report writes it.
func diagStatusWord(s string) string {
	switch s {
	case diagPass:
		return "通过"
	case diagFail:
		return "未通过"
	case probeUnconfirmed:
		return "未确认"
	case diagSkipped:
		return "未执行"
	case probeInferred:
		return "推断"
	case checkInfo:
		return "参考"
	}
	return s
}

// diagLine is one item as a line of the text report.
func diagLine(it DiagItem) string {
	s := fmt.Sprintf("[%s] %s", diagStatusWord(it.Status), it.Name)
	if it.Detail != "" {
		s += "  " + it.Detail
	}
	return s
}

// diagCountsText: "通过 26 项，未通过 4 项…" – passed are only the checks
// really carried out.
func diagCountsText(c DiagCounts) string {
	s := fmt.Sprintf("通过（实测）%d 项，未通过 %d 项，未确认 %d 项，未执行 %d 项", c.Pass, c.Fail, c.Unconfirmed, c.Skipped)
	if c.Inferred > 0 || c.Info > 0 {
		s += fmt.Sprintf("；另有按设置推断 %d 项、仅供参考 %d 项，不计入通过", c.Inferred, c.Info)
	}
	return s + "。"
}

// diagVerdictText: the result in one sentence.
func diagVerdictText(v string) string {
	switch v {
	case diagPass:
		return "全部通过。"
	case diagFail:
		return "有未通过的项目。"
	case diagStopped:
		return "诊断已停止，结果不完整。"
	}
	return "未发现失败项。部分项目未确认或未执行。"
}

// diagSummaryText is summary.txt: the environment, the verdict, every line.
func diagSummaryText(st DiagState, env []string) string {
	var b strings.Builder
	b.WriteString("OpenDraw Word / PowerPoint 诊断\r\n")
	for _, e := range env {
		b.WriteString(e + "\r\n")
	}
	if st.Started != "" {
		b.WriteString("开始：" + st.Started + "\r\n")
	}
	if st.Ended != "" {
		b.WriteString("结束：" + st.Ended + "\r\n")
	}
	b.WriteString("\r\n" + diagVerdictText(st.Result) + diagCountsText(st.Counts) + "\r\n\r\n")
	for _, it := range st.Items {
		b.WriteString(diagLine(it) + "\r\n")
	}
	return b.String()
}

// diagUnfinishedText is what summary.txt says until the run has finished.
const diagUnfinishedText = "诊断尚未完成。运行期间可在诊断窗口查看进度。\r\n"

// selftestItems turns the lines of an --ole-selftest report into items.
func selftestItems(checks []checkResult) []DiagItem {
	out := make([]DiagItem, 0, len(checks))
	for _, c := range checks {
		st := c.Status
		if st == "" {
			st = diagFail
			if c.OK {
				st = diagPass
			}
		}
		out = append(out, DiagItem{Part: "自检", Name: "自检：" + c.Name, Status: st, Detail: c.Detail})
	}
	return out
}

// ---------------------------------------------------------------- worker files

// A worker (one per Office program) writes what it is doing to <part>-stage.txt
// ("<unix ms>|<step>") before every step, so a step that makes no progress is
// seen from outside.
func stageLine(ms int64, step string) string { return strconv.FormatInt(ms, 10) + "|" + step }

func parseStage(s string) (ms int64, step string, ok bool) {
	s = strings.TrimSpace(strings.TrimPrefix(s, "\ufeff"))
	i := strings.IndexByte(s, '|')
	if i <= 0 {
		return 0, "", false
	}
	n, err := strconv.ParseInt(s[:i], 10, 64)
	if err != nil {
		return 0, "", false
	}
	return n, s[i+1:], true
}

// remainingSteps: the planned steps after the one that stalled (all of them
// when it is not in the plan).
func remainingSteps(plan []string, stalled string) []string {
	for i, p := range plan {
		if p == stalled {
			return append([]string(nil), plan[i+1:]...)
		}
	}
	return nil
}

// ---------------------------------------------------------------- OLE cache

// olePres is the header of an OLE presentation stream ("\2OlePres000"), the
// picture Windows' data cache keeps of an object (MS-OLEDS 2.3.4).
type olePres struct {
	Format        uint32 // clipboard format: 3 METAFILEPICT, 8 DIB, 14 ENHMETAFILE
	Width, Height int32  // HIMETRIC, as the cache reports the object's size
	Data          string // what the data really is: WMF, EMF, DIB
	ExtX, ExtY    int32  // a WMF's window extent (the picture in device pixels)
}

func (p olePres) FormatName() string {
	switch p.Format {
	case 3:
		return "WMF"
	case 8:
		return "DIB"
	case 14:
		return "EMF"
	}
	return fmt.Sprintf("格式 %d", p.Format)
}

// parseOlePres reads the header; ok is false for anything else.
func parseOlePres(b []byte) (p olePres, ok bool) {
	le := binary.LittleEndian
	if len(b) < 8 {
		return p, false
	}
	off := 0
	marker := le.Uint32(b[off:])
	off += 4
	switch marker {
	case 0xFFFFFFFF, 0xFFFFFFFE:
		p.Format = le.Uint32(b[off:])
		off += 4
	case 0:
		return p, false
	default: // a registered format, by name (not ours)
		if uint64(marker) > uint64(len(b)-off) {
			return p, false
		}
		off += int(marker)
	}
	if len(b)-off < 4 {
		return p, false
	}
	tds := le.Uint32(b[off:])
	if tds < 4 || uint64(tds) > uint64(len(b)-off) {
		return p, false
	}
	off += int(tds)
	if len(b)-off < 28 {
		return p, false
	}
	// aspect, lindex, advf, reserved, width, height, size
	p.Width = int32(le.Uint32(b[off+16:]))
	p.Height = int32(le.Uint32(b[off+20:]))
	size := le.Uint32(b[off+24:])
	off += 28
	if uint64(size) > uint64(len(b)-off) {
		return p, true // the header alone
	}
	data := b[off : off+int(size)]
	switch {
	case len(data) >= 4 && le.Uint32(data) == 1: // EMR_HEADER
		p.Data = "EMF"
	case len(data) >= 18 && (le.Uint16(data) == 1 || le.Uint16(data) == 2) && le.Uint16(data[2:]) == 9:
		p.Data = "WMF"
		// records follow the 18-byte header: size (words), function, parameters
		for q := 18; len(data)-q >= 6; {
			n := le.Uint32(data[q:])
			if n < 3 || uint64(n) > uint64(len(data)-q)/2 {
				break
			}
			if le.Uint16(data[q+4:]) == 0x020C && n >= 5 { // META_SETWINDOWEXT: y, x
				p.ExtY = int32(int16(le.Uint16(data[q+6:])))
				p.ExtX = int32(int16(le.Uint16(data[q+8:])))
				break
			}
			q += 2 * int(n)
		}
	case len(data) >= 40 && le.Uint32(data) == 40:
		p.Data = "DIB"
	}
	return p, true
}

// screenMetrics are the display figures Windows uses for metafiles.
type screenMetrics struct {
	HorzRes, VertRes   int32 // pixels
	HorzSize, VertSize int32 // millimetres (as the monitor reports them)
	LogPixX, LogPixY   int32 // logical dots per inch
}

// predictCacheExtent: the size Windows' data cache reports for an enhanced
// metafile with the frame cx × cy (HIMETRIC). It stores the picture as a
// Windows metafile drawn in whole screen pixels – the frame converted with
// the monitor's physical size – and converts those pixels back with the
// logical dots per inch. Where the two differ, so does the size: on a 27"
// 2560 × 1440 monitor at 100 % a 3.0 cm frame comes back as 3.387 cm.
func predictCacheExtent(cx, cy int32, m screenMetrics) (int32, int32, bool) {
	if m.HorzSize <= 0 || m.VertSize <= 0 || m.LogPixX <= 0 || m.LogPixY <= 0 || m.HorzRes <= 0 || m.VertRes <= 0 {
		return 0, 0, false
	}
	px := math.Floor(float64(cx) / 100 * float64(m.HorzRes) / float64(m.HorzSize))
	py := math.Floor(float64(cy) / 100 * float64(m.VertRes) / float64(m.VertSize))
	x, y := math.Round(px*2540/float64(m.LogPixX)), math.Round(py*2540/float64(m.LogPixY))
	if x <= 0 || y <= 0 || x > math.MaxInt32 || y > math.MaxInt32 {
		return 0, 0, false
	}
	return int32(x), int32(y), true
}

func (m screenMetrics) String() string {
	return fmt.Sprintf("屏幕 %d × %d 像素 / %d × %d mm，%d DPI", m.HorzRes, m.VertRes, m.HorzSize, m.VertSize, m.LogPixX)
}

// objectDescriptorSize reads the size an "Object Descriptor" announces.
func objectDescriptorSize(b []byte) (cx, cy int32, ok bool) {
	if len(b) < 32 {
		return 0, 0, false
	}
	return int32(binary.LittleEndian.Uint32(b[24:])), int32(binary.LittleEndian.Uint32(b[28:])), true
}

// near3 tells HIMETRIC sizes apart from rounding (0.03 mm).
func near3(a, b int32) bool { return a-b <= 3 && b-a <= 3 }

// sizeText: "3000 × 1500" (0.01 mm).
func sizeText(cx, cy int32) string { return fmt.Sprintf("%d × %d", cx, cy) }

// himetricToPt converts 0.01 mm to points.
func himetricToPt(v int32) float64 { return float64(v) / 2540 * 72 }

// shownSizeOK: the size Office shows (points) matches the drawing's frame
// (HIMETRIC) within 0.5 % (Office keeps sizes in its own units).
func shownSizeOK(wPt, hPt float64, cx, cy int32) bool {
	ok := func(got, want float64) bool { return want > 0 && math.Abs(got-want) <= math.Max(0.005*want, 0.15) }
	return ok(wPt, himetricToPt(cx)) && ok(hPt, himetricToPt(cy))
}

// shownSizeRealOK: the same for the real-renderer sample, within 1 % or
// 0.3 pt: Office shows sizes rounded in its own units, which on a 30 pt
// drawing can be 0.2 pt (Word showed 30.05 pt for a 29.85 pt frame).
func shownSizeRealOK(wPt, hPt float64, cx, cy int32) bool {
	ok := func(got, want float64) bool { return want > 0 && math.Abs(got-want) <= math.Max(0.01*want, 0.3) }
	return ok(wPt, himetricToPt(cx)) && ok(hPt, himetricToPt(cy))
}

// "0.05 × 0.20 pt（0.2 % × 0.7 %）"
func sizeDiffText(wPt, hPt float64, cx, cy int32) string {
	fw, fh := himetricToPt(cx), himetricToPt(cy)
	pct := func(got, want float64) float64 {
		if want <= 0 {
			return 0
		}
		return math.Abs(got-want) / want * 100
	}
	return fmt.Sprintf("%.2f × %.2f pt（%.1f %% × %.1f %%）", math.Abs(wPt-fw), math.Abs(hPt-fh), pct(wPt, fw), pct(hPt, fh))
}

// visUnknown: the Visible property could not be read (Office's own values are
// msoFalse 0, msoTrue -1 and, rarely, msoCTrue 1).
const visUnknown = int64(math.MinInt32)

// shapeVisible: whether a shape Office reports can be seen — a size above
// zero and, on a slide (onSlide), a position overlapping the slide and not
// hidden (vis: the Visible property, 0 = hidden, visUnknown = could not be
// read: said so, the caller does not count it as checked).
func shapeVisible(wPt, hPt, left, top, slideW, slideH float64, vis int64, onSlide bool) (bool, string) {
	d := fmt.Sprintf("%.2f × %.2f pt", wPt, hPt)
	ok := wPt > 0.5 && hPt > 0.5
	if onSlide {
		d += fmt.Sprintf("，左上角 (%.1f, %.1f) pt，幻灯片 %.0f × %.0f pt", left, top, slideW, slideH)
		on := left < slideW && left+wPt > 0 && top < slideH && top+hPt > 0 && math.Abs(left) < 1e6 && math.Abs(top) < 1e6
		if !on {
			d += "，不在幻灯片上"
		}
		if vis == 0 {
			d += "，已隐藏"
		} else if vis == visUnknown {
			d += "，读不到是否隐藏"
		}
		ok = ok && on && vis != 0
	}
	if !(wPt > 0.5 && hPt > 0.5) {
		d += "，尺寸为零：看不到也无法双击"
	}
	return ok, d
}

// Describe: how the cache keeps the picture ("EMF，以 WMF 保存，128 × 64 像素").
func (p olePres) Describe() string {
	s := p.FormatName()
	if p.Data != "" && p.Data != s {
		s += "，以 " + p.Data + " 保存"
	}
	if p.ExtX > 0 && p.ExtY > 0 {
		s += fmt.Sprintf("，%d × %d 像素", p.ExtX, p.ExtY)
	}
	return s
}

// officeFrame: a window class of an Office program's document windows.
func officeFrame(class string) bool { return class == "PPTFrameClass" || class == "OpusApp" }

// ownWindow: a document window of the diagnosis's own – its title is the
// name of a document it has open (with or without the extension), followed
// only by Office's own additions (" [兼容模式]", " - PowerPoint") – or
// Office's bare frame. Used to keep the user's file names out of reports.
func ownWindow(title string, docs []string) bool {
	t := strings.TrimSpace(title)
	switch t {
	case "", "Word", "PowerPoint", "Microsoft Word", "Microsoft PowerPoint":
		return true
	}
	for _, app := range []string{" - Microsoft PowerPoint", " - Microsoft Word", " - PowerPoint", " - Word"} {
		t = strings.TrimSuffix(t, app)
	}
	for strings.HasSuffix(t, "]") { // " [兼容模式]", " [只读]", " [Compatibility Mode]"…
		i := strings.LastIndex(t, " [")
		if i < 0 {
			break
		}
		t = strings.TrimSpace(t[:i])
	}
	for _, n := range docs {
		if n != "" && (t == n || t == strings.TrimSuffix(n, filepath.Ext(n))) {
			return true
		}
	}
	return false
}

// byAutomation: an Office command line as COM starts it for a program
// (whole arguments, quotes respected: a file path that merely contains the
// word does not count).
func byAutomation(cmd string) bool {
	args := splitArgs(cmd)
	if len(args) < 2 || args[0] == "" {
		return false
	}
	for _, f := range args[1:] {
		switch strings.ToLower(f) {
		case "/automation", "-automation", "/embedding", "-embedding":
			continue
		default:
			// A document or any unknown option means we cannot prove
			// this is an isolated application started for automation.
			return false
		}
	}
	return true
}

// Split flags using Windows quote and backslash rules. Unclosed quotes or
// embedded control characters are ambiguous, never signs of ownership.
func splitArgs(cmd string) []string {
	if strings.ContainsAny(cmd, "\x00\r\n") {
		return nil
	}
	var out []string
	var cur strings.Builder
	in, has := false, false
	for i := 0; i < len(cmd); i++ {
		r := cmd[i]
		switch {
		case r == '\\':
			start := i
			for i < len(cmd) && cmd[i] == '\\' {
				i++
			}
			n := i - start
			has = true
			if i < len(cmd) && cmd[i] == '"' {
				cur.WriteString(cmd[start : start+n/2])
				if n%2 == 1 {
					cur.WriteByte('"')
					continue
				}
			} else {
				cur.WriteString(cmd[start:i])
			}
			i--
		case r == '"':
			if in && i+1 < len(cmd) && cmd[i+1] == '"' {
				cur.WriteByte('"')
				i++
				continue
			}
			in, has = !in, true
		case (r == ' ' || r == '\t') && !in:
			if has {
				out = append(out, cur.String())
				cur.Reset()
				has = false
			}
		default:
			cur.WriteByte(r)
			has = true
		}
	}
	if in {
		return nil
	}
	if has {
		out = append(out, cur.String())
	}
	return out
}

// ---------------------------------------------------------------- shown size in a saved file

// fileFrame: where a saved Word / PowerPoint file shows an OpenDraw object.
// PowerPoint: position and size in EMU (12700 per point) on a slide of
// SlideW × SlideH; Word: the object's size in points (it has no position).
type fileFrame struct {
	Part           string
	X, Y, CX, CY   int64   `json:",omitempty"` // EMU (PowerPoint)
	SlideW, SlideH int64   `json:",omitempty"`
	WPt, HPt       float64 `json:",omitempty"` // points (Word)
	Hidden         bool    `json:",omitempty"` // PowerPoint: marked hidden
	SlideHidden    bool    `json:",omitempty"` // PowerPoint: its slide is hidden in the show
}

var (
	pptFrameRe  = regexp.MustCompile(`(?s)<p:graphicFrame\b.*?</p:graphicFrame>`)
	pptOffRe    = regexp.MustCompile(`<a:off x="(-?\d+)" y="(-?\d+)"\s*/>`)
	pptExtRe    = regexp.MustCompile(`<a:ext cx="(-?\d+)" cy="(-?\d+)"\s*/>`)
	pptHiddenRe = regexp.MustCompile(`<p:cNvPr\b[^>]*\bhidden="(1|true)"`)
	pptSlideHid = regexp.MustCompile(`<p:sld\b[^>]*\bshow="(0|false)"`)
	pptSldSzRe  = regexp.MustCompile(`<p:sldSz\b[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"`)
	wordObjRe   = regexp.MustCompile(`(?s)<w:object\b.*?</w:object>`)
	wordStyRe   = regexp.MustCompile(`<v:shape\b[^>]*\bstyle="([^"]*)"`)
	cssLenRe    = regexp.MustCompile(`(?:^|;)\s*(width|height)\s*:\s*(-?[\d.]+)(pt|in|cm|mm|px)?`)
	ourProgRe   = regexp.MustCompile(`(?i)progid="OpenDraw\.`)
	// PowerPoint writes an OLE object twice: for current Office (mc:Choice)
	// and for older readers (mc:Fallback); the fallback copy is skipped (an
	// empty, self-closing one must not run on into the next object)
	fallbackRe = regexp.MustCompile(`(?s)<mc:Fallback\b[^>]*/>|<mc:Fallback\b[^>]*>.*?</mc:Fallback>`)
)

// slideSize reads ppt/presentation.xml's slide size (EMU).
func slideSize(xml []byte) (int64, int64) {
	m := pptSldSzRe.FindSubmatch(xml)
	if m == nil {
		return 0, 0
	}
	w, _ := strconv.ParseInt(string(m[1]), 10, 64)
	h, _ := strconv.ParseInt(string(m[2]), 10, 64)
	return w, h
}

// officeFrames finds the OpenDraw objects in one slide or document part.
func officeFrames(part string, xml []byte, slideW, slideH int64) []fileFrame {
	var out []fileFrame
	if strings.HasPrefix(part, "ppt/slides/") {
		slideHidden := pptSlideHid.Match(xml)
		xml = fallbackRe.ReplaceAll(xml, nil)
		for _, f := range pptFrameRe.FindAll(xml, -1) {
			if !ourProgRe.Match(f) {
				continue
			}
			fr := fileFrame{Part: part, SlideW: slideW, SlideH: slideH, Hidden: pptHiddenRe.Match(f), SlideHidden: slideHidden}
			if m := pptOffRe.FindSubmatch(f); m != nil {
				fr.X, _ = strconv.ParseInt(string(m[1]), 10, 64)
				fr.Y, _ = strconv.ParseInt(string(m[2]), 10, 64)
			}
			if m := pptExtRe.FindSubmatch(f); m != nil {
				fr.CX, _ = strconv.ParseInt(string(m[1]), 10, 64)
				fr.CY, _ = strconv.ParseInt(string(m[2]), 10, 64)
			}
			out = append(out, fr)
		}
		return out
	}
	if strings.HasPrefix(part, "word/") {
		for _, o := range wordObjRe.FindAll(xml, -1) {
			if !ourProgRe.Match(o) {
				continue
			}
			fr := fileFrame{Part: part}
			if m := wordStyRe.FindSubmatch(o); m != nil {
				for _, c := range cssLenRe.FindAllStringSubmatch(string(m[1]), -1) {
					v, _ := strconv.ParseFloat(c[2], 64)
					switch c[3] {
					case "in":
						v *= 72
					case "cm":
						v *= 72 / 2.54
					case "mm":
						v *= 72 / 25.4
					case "px":
						v *= 0.75
					}
					if c[1] == "width" {
						fr.WPt = v
					} else {
						fr.HPt = v
					}
				}
			}
			out = append(out, fr)
		}
	}
	return out
}

// Shown: whether the saved file shows the object (see shapeVisible).
func (f fileFrame) Shown() (bool, string) {
	if f.SlideW > 0 || f.CX != 0 || f.CY != 0 || f.X != 0 || f.Y != 0 {
		const emu = 12700.0
		vis := int64(-1)
		if f.Hidden {
			vis = 0
		}
		ok, d := shapeVisible(float64(f.CX)/emu, float64(f.CY)/emu, float64(f.X)/emu, float64(f.Y)/emu, float64(f.SlideW)/emu, float64(f.SlideH)/emu, vis, true)
		if f.SlideHidden {
			// shown while editing, not in the slide show: said, not failed
			d += "；所在幻灯片设为隐藏（放映时不显示）"
		}
		return ok, d
	}
	return shapeVisible(f.WPt, f.HPt, 0, 0, 0, 0, -1, false)
}
