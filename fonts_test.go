package main

import (
	"encoding/base64"
	"os"
	"path/filepath"
	"testing"
)

func TestFontNamesAndStyles(t *testing.T) {
	list := []fontEntry{
		{"Arial (TrueType)", "arial.ttf"}, {"Arial Bold (TrueType)", "arialbd.ttf"}, {"Arial Italic (TrueType)", "ariali.ttf"}, {"Arial Bold Italic (TrueType)", "arialbi.ttf"},
		{"Arial Black (TrueType)", "ariblk.ttf"}, {"SimSun & NSimSun (TrueType)", "simsun.ttc"}, {"Microsoft YaHei & Microsoft YaHei UI (TrueType)", "msyh.ttc"},
		{"Microsoft YaHei Bold & Microsoft YaHei UI Bold (TrueType)", "msyhbd.ttc"}, {"Courier 10,12,15", "COURE.FON"}, {"Courier (TrueType)", "courier.fon"},
	}
	for _, c := range []struct {
		family       string
		bold, italic bool
		path         string
		b, i         bool
	}{
		{"Arial", false, false, "arial.ttf", false, false}, {"arial", true, false, "arialbd.ttf", true, false}, {"Helvetica", true, true, "arialbi.ttf", true, true},
		{"Arial", false, true, "ariali.ttf", false, true}, {"Arial Black", false, false, "ariblk.ttf", false, false}, {"NSimSun", false, false, "simsun.ttc", false, false},
		{"宋体", true, true, "simsun.ttc", false, false}, {"微软雅黑", false, false, "msyh.ttc", false, false}, {"Courier", false, false, "", false, false}, {"Nowhere", false, false, "", false, false},
	} {
		e, b, i, ok := pickFont(list, c.family, c.bold, c.italic)
		if e.path != c.path || b != c.b || i != c.i || ok != (c.path != "") {
			t.Errorf("%s bold=%v italic=%v: %q %v %v %v", c.family, c.bold, c.italic, e.path, b, i, ok)
		}
	}
	// "Microsoft YaHei Bold & Microsoft YaHei UI Bold": the style stands behind each name
	if e, b, _, ok := pickFont(list, "Microsoft YaHei UI", true, false); !ok || e.path != "msyhbd.ttc" || !b {
		t.Errorf("bold collection: %v %v %v", e, b, ok)
	}
	if e, b, _, ok := pickFont(list, "Microsoft YaHei", true, false); !ok || e.path != "msyhbd.ttc" || !b {
		t.Errorf("bold collection, first name: %v %v %v", e, b, ok)
	}
}

func TestOnlyListedFontsAreRead(t *testing.T) {
	dir := t.TempDir()
	font, other := filepath.Join(dir, "a.ttf"), filepath.Join(dir, "secret.txt")
	// One SFNT directory record followed by a four-byte test table.
	sample := []byte("\x00\x01\x00\x00\x00\x01\x00\x10\x00\x00\x00\x00test\x00\x00\x00\x00\x00\x00\x00\x1c\x00\x00\x00\x046789")
	if err := os.WriteFile(font, sample, 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(other, []byte("0123456789"), 0o600); err != nil {
		t.Fatal(err)
	}
	fontFiles.Lock()
	list, known, ids := fontFiles.list, fontFiles.known, fontFiles.ids
	fontFiles.list, fontFiles.known, fontFiles.ids = []fontEntry{{"Testfont (TrueType)", font}, {"Gone (TrueType)", filepath.Join(dir, "gone.ttf")}}, true, nil
	fontFiles.Unlock()
	defer func() {
		fontFiles.Lock()
		fontFiles.list, fontFiles.known, fontFiles.ids = list, known, ids
		fontFiles.Unlock()
	}()
	a := &App{}
	f, err := a.FindFont("Testfont", true, false)
	if err != nil || f.ID != 1 || f.Size != int64(len(sample)) || f.Bold {
		t.Fatalf("%+v %v", f, err)
	}
	if again, _ := a.FindFont("testfont", false, false); again.ID != 1 {
		t.Fatal("a font has one number")
	}
	if g, err := a.FindFont("Gone", false, false); err != nil || g.ID != 0 {
		t.Fatal("a missing file is no font")
	}
	s, err := a.ReadFont(1, int64(len(sample)-4), 100)
	if b, _ := base64.StdEncoding.DecodeString(s); err != nil || string(b) != "6789" {
		t.Fatalf("%q %v", b, err)
	}
	for _, c := range []struct {
		id     int
		offset int64
		length int
	}{{0, 0, 1}, {2, 0, 1}, {-1, 0, 1}, {1, -1, 1}, {1, 0, -1}, {1, 0, maxFontRead + 1}} {
		if _, err := a.ReadFont(c.id, c.offset, c.length); err == nil {
			t.Errorf("accepted %+v", c)
		}
	}
}
