package main

import (
	"encoding/binary"
	"strings"
	"testing"
)

func TestDiagVerdict(t *testing.T) {
	it := func(s string) DiagItem { return DiagItem{Name: s, Status: s} }
	cases := []struct {
		items   []DiagItem
		stopped bool
		want    string
	}{
		{[]DiagItem{it(diagPass), it(checkInfo), it(probeInferred)}, false, diagPass},
		{[]DiagItem{it(diagPass), it(diagFail)}, false, diagFail},
		{[]DiagItem{it(diagPass), it(diagFail)}, true, diagFail}, // a failure stays a failure
		{[]DiagItem{it(diagPass)}, true, diagStopped},
		{[]DiagItem{it(diagPass), it(diagSkipped)}, false, probeUnconfirmed},
		{[]DiagItem{it(diagPass), it(probeUnconfirmed)}, false, probeUnconfirmed},
		{[]DiagItem{it(checkInfo), it(probeInferred)}, false, probeUnconfirmed}, // nothing really checked
		{nil, false, probeUnconfirmed},
	}
	for i, c := range cases {
		if got := diagVerdict(c.items, c.stopped); got != c.want {
			t.Errorf("case %d: %s, want %s", i, got, c.want)
		}
	}
	c := diagCount([]DiagItem{it(diagPass), it(diagPass), it(diagFail), it(diagSkipped), it(checkInfo)})
	if c.Pass != 2 || c.Fail != 1 || c.Skipped != 1 || c.Info != 1 {
		t.Fatalf("counts %+v", c)
	}
	if s := diagCountsText(c); !strings.Contains(s, "通过（实测）2 项") || !strings.Contains(s, "未执行 1 项") || !strings.Contains(s, "仅供参考 1 项") {
		t.Fatalf("counts text %q", s)
	}
}

func TestStageAndPlan(t *testing.T) {
	ms, step, ok := parseStage("\ufeff" + stageLine(1700000000123, "Word：保存（插入后）") + "\r\n")
	if !ok || ms != 1700000000123 || step != "Word：保存（插入后）" {
		t.Fatalf("parseStage: %v %d %q", ok, ms, step)
	}
	for _, bad := range []string{"", "abc", "|x", "12a|x"} {
		if _, _, ok := parseStage(bad); ok {
			t.Errorf("parseStage(%q) accepted", bad)
		}
	}
	plan := []string{"a", "b", "c", "d"}
	if r := remainingSteps(plan, "b"); strings.Join(r, ",") != "c,d" {
		t.Fatalf("remaining %v", r)
	}
	if r := remainingSteps(plan, "d"); len(r) != 0 {
		t.Fatalf("remaining after last %v", r)
	}
	if r := remainingSteps(plan, "x"); r != nil {
		t.Fatalf("unknown step %v", r)
	}
}

// an OlePres000 stream as Windows' data cache writes an EMF picture: the
// header names CF_ENHMETAFILE, the data is a WMF in screen pixels
func fakeOlePres(format uint32, w, h int32, data []byte) []byte {
	le := binary.LittleEndian
	b := make([]byte, 0, 64+len(data))
	u32 := func(v uint32) { b = le.AppendUint32(b, v) }
	u32(0xFFFFFFFF)
	u32(format)
	u32(4) // no target device
	u32(1) // aspect
	u32(0xFFFFFFFF)
	u32(2) // advf
	u32(0)
	u32(uint32(w))
	u32(uint32(h))
	u32(uint32(len(data)))
	b = append(b, data...)
	return append(b, make([]byte, 8)...)
}

func fakeWMF(extX, extY int16) []byte {
	le := binary.LittleEndian
	b := make([]byte, 18)
	le.PutUint16(b[0:], 1) // memory metafile
	le.PutUint16(b[2:], 9) // header words
	le.PutUint16(b[4:], 0x0300)
	rec := func(fn uint16, params ...int16) {
		b = le.AppendUint32(b, uint32(3+len(params)))
		b = le.AppendUint16(b, fn)
		for _, p := range params {
			b = le.AppendUint16(b, uint16(p))
		}
	}
	rec(0x0626, 0, 0)       // an escape (the embedded EMF in the real thing)
	rec(0x020B, 0, 0)       // SETWINDOWORG
	rec(0x020C, extY, extX) // SETWINDOWEXT: y, x
	rec(0x0000)             // end
	return b
}

func TestParseOlePres(t *testing.T) {
	p, ok := parseOlePres(fakeOlePres(14, 1058, 1349, fakeWMF(40, 51)))
	if !ok || p.Format != 14 || p.Width != 1058 || p.Height != 1349 || p.Data != "WMF" || p.ExtX != 40 || p.ExtY != 51 {
		t.Fatalf("got %+v %v", p, ok)
	}
	if d := p.Describe(); d != "EMF，以 WMF 保存，40 × 51 像素" {
		t.Fatalf("describe %q", d)
	}
	emf := make([]byte, 88)
	binary.LittleEndian.PutUint32(emf, 1)
	if p, ok := parseOlePres(fakeOlePres(14, 3000, 1500, emf)); !ok || p.Data != "EMF" || p.Describe() != "EMF" {
		t.Fatalf("emf data: %+v %q", p, p.Describe())
	}
	for _, bad := range [][]byte{nil, {1, 2, 3}, make([]byte, 40)} {
		if _, ok := parseOlePres(bad); ok {
			t.Errorf("accepted %v", bad)
		}
	}
	// a header whose data is cut short still tells the size
	full := fakeOlePres(14, 1058, 1349, fakeWMF(40, 51))
	if p, ok := parseOlePres(full[:44]); !ok || p.Width != 1058 || p.Data != "" {
		t.Fatalf("short: %+v %v", p, ok)
	}
}

// the figures seen on the tester's 27" monitor (2560 × 1440 px, 597 × 336 mm, 96 DPI)
func TestPredictCacheExtent(t *testing.T) {
	m := screenMetrics{HorzRes: 2560, VertRes: 1440, HorzSize: 597, VertSize: 336, LogPixX: 96, LogPixY: 96}
	for _, c := range []struct{ cx, cy, wx, wy int32 }{
		{3000, 1500, 3387, 1693}, // self-test A
		{3000, 2500, 3387, 2831}, // self-test B
		{933, 1192, 1058, 1349},  // the pyridine in the tester's Word / PPT files
	} {
		x, y, ok := predictCacheExtent(c.cx, c.cy, m)
		if !ok || x != c.wx || y != c.wy {
			t.Errorf("%d × %d → %d × %d, want %d × %d", c.cx, c.cy, x, y, c.wx, c.wy)
		}
	}
	if _, _, ok := predictCacheExtent(3000, 1500, screenMetrics{}); ok {
		t.Fatal("no metrics: no prediction")
	}
	// a monitor whose physical and logical DPI agree keeps the size
	m96 := screenMetrics{HorzRes: 1920, VertRes: 1080, HorzSize: 508, VertSize: 286, LogPixX: 96, LogPixY: 96}
	if x, _, _ := predictCacheExtent(3000, 1500, m96); x < 2990 || x > 3010 {
		t.Fatalf("96 dpi monitor: %d", x)
	}
}

func TestObjectDescriptorSizeAndShown(t *testing.T) {
	var g [16]byte
	d := objectDescriptor(g, 3000, 1500, oleMiscStatus, oleUserType, oleShortType)
	if cx, cy, ok := objectDescriptorSize(d); !ok || cx != 3000 || cy != 1500 {
		t.Fatalf("descriptor %d %d %v", cx, cy, ok)
	}
	if _, _, ok := objectDescriptorSize(d[:20]); ok {
		t.Fatal("short descriptor accepted")
	}
	if !shownSizeOK(85.04, 42.52, 3000, 1500) || !shownSizeOK(85.2, 42.4, 3000, 1500) {
		t.Fatal("rounding within 0.5 % must pass")
	}
	if shownSizeOK(96.4, 48.2, 3000, 1500) { // 13 % larger
		t.Fatal("13 % larger must fail")
	}
}

func TestSelftestItemsAndSummary(t *testing.T) {
	items := selftestItems([]checkResult{{Name: "OLE 初始化", OK: true}, {Name: "尺寸", OK: false, Detail: "3387 × 1693"}, {Name: "32 位", OK: true, Status: probeInferred}})
	if items[0].Status != diagPass || items[1].Status != diagFail || items[2].Status != probeInferred || items[1].Name != "自检：尺寸" {
		t.Fatalf("%+v", items)
	}
	st := DiagState{Items: items, Started: "2026-10-26 10:00:00", Ended: "2026-10-26 10:02:00"}
	st.Counts = diagCount(items)
	st.Result = diagVerdict(items, false)
	txt := diagSummaryText(st, []string{"本程序：x"})
	for _, want := range []string{"有未通过的项目。", "[未通过] 自检：尺寸  3387 × 1693", "[推断] 自检：32 位", "本程序：x"} {
		if !strings.Contains(txt, want) {
			t.Errorf("summary lacks %q:\n%s", want, txt)
		}
	}
}

// only the documents the diagnosis made count as its own windows: a user's
// file whose name merely starts like a new document does not
func TestOwnWindow(t *testing.T) {
	docs := []string{"演示文稿1", "ppt-blank.pptx", "演示文稿2", "ppt-insert.pptx"}
	for _, c := range []struct {
		title string
		own   bool
	}{
		{"演示文稿1 - PowerPoint", true},
		{"ppt-blank.pptx - PowerPoint", true},
		{"ppt-blank - PowerPoint", true}, // extensions hidden in Explorer
		{"PowerPoint", true},             // the bare frame
		{"演示文稿12 - PowerPoint", false},
		{"演示文稿3 - PowerPoint", false}, // a new deck of the user's
		{"Presentation_Q3.pptx - PowerPoint", false},
		{"OpenDraw 说明.pptx - PowerPoint", false},
		{"ppt-insert-old.pptx - PowerPoint", false},
		{"演示文稿2 - 副本 - PowerPoint", false},
		{"演示文稿2 (1) - PowerPoint", false},
		{"ppt-blank.pptx [只读] - PowerPoint", true},
		{"ppt-blank.pptx  -  兼容模式", false},
	} {
		if got := ownWindow(c.title, docs); got != c.own {
			t.Errorf("%q: %v, want %v", c.title, got, c.own)
		}
	}
	if ownWindow("文档1 - Word", nil) {
		t.Fatal("no documents of its own: nothing is the diagnosis's")
	}
}

func TestByAutomation(t *testing.T) {
	for cmd, want := range map[string]bool{
		`"C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE" /Automation -Embedding`:  true,
		`"C:\Program Files\Microsoft Office\root\Office16\POWERPNT.EXE" /AUTOMATION -Embedding`: true,
		`"C:\Program Files\Microsoft Office\root\Office16\POWERPNT.EXE" "D:\Automation\x.pptx"`: false,
		`"C:\Office16\WINWORD.EXE" /n "D:\embedding notes.docx"`:                                false,
		``: false,
	} {
		if got := byAutomation(cmd); got != want {
			t.Errorf("%q: %v, want %v", cmd, got, want)
		}
	}
}

func TestSplitArgs(t *testing.T) {
	got := splitArgs(`"C:\Program Files\x.exe" /Automation "D:\a b\ /automation \c.pptx"`)
	if len(got) != 3 || got[1] != "/Automation" || got[2] != `D:\a b\ /automation \c.pptx` {
		t.Fatalf("%q", got)
	}
	if byAutomation(`"C:\Office\POWERPNT.EXE" "D:\x /automation y.pptx"`) {
		t.Fatal("a quoted path is one argument")
	}
}

func TestShapeVisible(t *testing.T) {
	cases := []struct {
		w, h, l, t float64
		vis        int64
		slide      bool
		want       bool
	}{
		{85, 42.5, 100, 100, -1, true, true},
		{0, 0, -2147483648, -2147483648, -1, true, false}, // what PowerPoint stored for an empty object
		{85, 42.5, 2000, 100, -1, true, false},            // off the slide
		{85, 42.5, 100, 100, 0, true, false},              // hidden
		{85, 42.5, -50, 100, -1, true, true},              // partly on the slide
		{26.5, 30.05, 0, 0, -1, false, true},              // Word inline
		{85, 42.5, 100, 100, visUnknown, true, true},      // Visible not read: size and place pass (the caller says 未确认)
		{85, 42.5, 100, 100, 1, true, true},               // msoCTrue: shown
		{0, 30, 0, 0, -1, false, false},
	}
	for i, c := range cases {
		if got, d := shapeVisible(c.w, c.h, c.l, c.t, 960, 540, c.vis, c.slide); got != c.want {
			t.Errorf("case %d: got %v (%s)", i, got, d)
		}
	}
}

func TestShownSizeRealOK(t *testing.T) {
	// Word: 26.5 × 30.05 pt for a 933 × 1053 frame (26.45 × 29.85 pt)
	if !shownSizeRealOK(26.5, 30.05, 933, 1053) {
		t.Error("Word's rounding rejected")
	}
	// the synthetic picture's 13 % is not let through
	if shownSizeRealOK(96.30, 48.15, 3000, 1500) {
		t.Error("13 % accepted")
	}
}

// The saved files: the shape PowerPoint stored for an empty new object (as
// in the 1.0.15 acceptance file) is found as not shown; a pasted one is.
func TestOfficeFrames(t *testing.T) {
	slide := []byte(`<p:sld><p:cSld><p:spTree>
<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4" name="Object 3"/></p:nvGraphicFramePr><p:xfrm><a:off x="-2147483648" y="-2147483648"/><a:ext cx="0" cy="0"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/presentationml/2006/ole"><p:oleObj r:id="rId2" imgW="0" imgH="0" progId="OpenDraw.Structure.1"><p:embed/></p:oleObj></a:graphicData></a:graphic></p:graphicFrame>
<p:graphicFrame><p:xfrm><a:off x="1270000" y="1270000"/><a:ext cx="1079500" cy="539750"/></p:xfrm><a:graphic><a:graphicData><p:oleObj progId="Excel.Sheet.12"/></a:graphicData></a:graphic></p:graphicFrame>
<mc:AlternateContent><mc:Choice Requires="v"><p:graphicFrame><p:xfrm><a:off x="1270000" y="1270000"/><a:ext cx="336550" cy="381635"/></p:xfrm><a:graphic><a:graphicData><p:oleObj spid="_x0000_s1026" progId="OpenDraw.Structure.1"/></a:graphicData></a:graphic></p:graphicFrame></mc:Choice>
<mc:Fallback><p:graphicFrame><p:xfrm><a:off x="1270000" y="1270000"/><a:ext cx="336550" cy="381635"/></p:xfrm><a:graphic><a:graphicData><p:oleObj progId="OpenDraw.Structure.1"><p:embed/><p:pic/></p:oleObj></a:graphicData></a:graphic></p:graphicFrame></mc:Fallback></mc:AlternateContent>
</p:spTree></p:cSld></p:sld>`)
	w, h := slideSize([]byte(`<p:presentation><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`))
	if w != 12192000 || h != 6858000 {
		t.Fatalf("slide size %d × %d", w, h)
	}
	fs := officeFrames("ppt/slides/slide1.xml", slide, w, h)
	if len(fs) != 2 {
		t.Fatalf("found %d OpenDraw frames", len(fs))
	}
	if ok, d := fs[0].Shown(); ok {
		t.Errorf("empty object counted as shown: %s", d)
	}
	if ok, d := fs[1].Shown(); !ok {
		t.Errorf("pasted object not shown: %s", d)
	}
	// an empty, self-closing fallback before the object does not hide it; a
	// hidden slide is said, not failed
	slide2 := []byte(`<p:sld show="0"><p:cSld><p:spTree><mc:AlternateContent><mc:Choice Requires="v"><p:sp/></mc:Choice><mc:Fallback/></mc:AlternateContent>
<p:graphicFrame><p:xfrm><a:off x="1270000" y="1270000"/><a:ext cx="336550" cy="381635"/></p:xfrm><a:graphic><a:graphicData><p:oleObj progId="OpenDraw.Structure.1"/></a:graphicData></a:graphic></p:graphicFrame>
<mc:AlternateContent><mc:Choice Requires="v"><p:sp/></mc:Choice><mc:Fallback><p:sp/></mc:Fallback></mc:AlternateContent>
</p:spTree></p:cSld></p:sld>`)
	fs2 := officeFrames("ppt/slides/slide2.xml", slide2, w, h)
	if len(fs2) != 1 {
		t.Fatalf("self-closing fallback: found %d frames", len(fs2))
	}
	if ok, d := fs2[0].Shown(); !ok || !strings.Contains(d, "所在幻灯片设为隐藏") {
		t.Errorf("hidden slide: %v %s", ok, d)
	}
	doc := []byte(`<w:document><w:body><w:p><w:r><w:object w:dxaOrig="530" w:dyaOrig="601"><v:shape id="_x0000_i1025" type="#_x0000_t75" style="width:26.5pt;height:30.05pt" o:ole=""><v:imagedata r:id="rId5" o:title=""/></v:shape><o:OLEObject Type="Embed" ProgID="OpenDraw.Structure.1" ShapeID="_x0000_i1025" DrawAspect="Content" ObjectID="_1" r:id="rId6"/></w:object></w:r></w:p>
<w:p><w:r><w:object><v:shape style="width:0;height:0"/><o:OLEObject ProgID="OpenDraw.Structure.1"/></w:object></w:r></w:p></w:body></w:document>`)
	ws := officeFrames("word/document.xml", doc, 0, 0)
	if len(ws) != 2 || ws[0].WPt != 26.5 || ws[0].HPt != 30.05 {
		t.Fatalf("word frames %+v", ws)
	}
	if ok, _ := ws[0].Shown(); !ok {
		t.Error("word object not shown")
	}
	if ok, _ := ws[1].Shown(); ok {
		t.Error("zero-size word object counted as shown")
	}
}
