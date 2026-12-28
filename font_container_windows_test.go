//go:build windows

package main

import (
	"bytes"
	"encoding/base64"
	"encoding/binary"
	"os"
	"path/filepath"
	"testing"
)

func TestLocalFontSources(t *testing.T) {
	system, user := `C:\Windows\Fonts`, `D:\profile\Microsoft\Windows\Fonts`
	for _, tc := range []struct {
		registry string
		perUser  bool
		want     string
	}{
		{"arial.ttf", false, system + `\arial.ttf`},
		{"a.otf", true, user + `\a.otf`},
		{`c:\windows\FONTS\SimSun.TTC`, false, system + `\SimSun.TTC`},
		{user + `\cjk.ttc`, true, user + `\cjk.ttc`},
		{user + `\cjk.ttc`, false, ""},
		{`..\other.ttf`, false, ""},
		{`C:\Windows\other\..\Fonts\a.ttf`, false, ""},
		{`D:\other\a.ttf`, true, ""},
		{`\\server\Fonts\a.ttf`, true, ""},
		{`C:\Windows\Fonts\a:other.ttf`, true, ""},
		{`C:font.ttf`, false, ""},
		{`sub\a.ttf`, false, ""},
		{`NUL.ttf`, true, ""},
		{`a.bin`, true, ""},
	} {
		if got := registeredFontPath(tc.registry, system, user, tc.perUser); got != tc.want {
			t.Errorf("registry=%q: want %q, got %q", tc.registry, tc.want, got)
		}
	}
}

func fontTestData(kind string, collection bool) []byte {
	offset := 0
	if collection {
		offset = 16
	}
	b := make([]byte, offset+32)
	be := binary.BigEndian
	if collection {
		copy(b, "ttcf")
		be.PutUint32(b[4:], 0x00010000)
		be.PutUint32(b[8:], 1)
		be.PutUint32(b[12:], uint32(offset))
	}
	copy(b[offset:], kind)
	be.PutUint16(b[offset+4:], 1)
	copy(b[offset+12:], "test")
	be.PutUint32(b[offset+20:], uint32(offset+28))
	be.PutUint32(b[offset+24:], 4)
	copy(b[offset+28:], "test")
	return b
}

func TestFontDirectoriesAndChangedFiles(t *testing.T) {
	for _, kind := range []string{"true", "OTTO", "\x00\x01\x00\x00", "faux"} {
		for _, collection := range []bool{true, false} {
			data := fontTestData(kind, collection)
			if fontContainer(bytes.NewReader(data), int64(len(data))) != (kind != "faux") {
				t.Errorf("kind %q collection %t", kind, collection)
			}
			for _, end := range []int{0, 10, len(data) - 1} {
				if fontContainer(bytes.NewReader(data[:end]), int64(end)) {
					t.Fatal("accepted truncated font")
				}
			}
			binary.BigEndian.PutUint32(data[len(data)-12:], ^uint32(0))
			if fontContainer(bytes.NewReader(data), int64(len(data))) {
				t.Fatal("accepted wrapped table span")
			}
		}
	}
	dir := t.TempDir()
	p := filepath.Join(dir, "sample.ttc")
	data := fontTestData("true", true)
	if err := os.WriteFile(p, data, 0600); err != nil {
		t.Fatal(err)
	}
	fontFiles.Lock()
	list, known, ids := fontFiles.list, fontFiles.known, fontFiles.ids
	fontFiles.list, fontFiles.known, fontFiles.ids = []fontEntry{{"Testface (TrueType)", p}}, true, nil
	fontFiles.Unlock()
	defer func() {
		fontFiles.Lock()
		fontFiles.list, fontFiles.known, fontFiles.ids = list, known, ids
		fontFiles.Unlock()
	}()
	a := &App{}
	found, err := a.FindFont("Testface", false, false)
	if err != nil || found.ID != 1 {
		t.Fatal("collection not recognized", err)
	}
	if val, err := a.ReadFont(1, found.Size-1, maxFontRead); err != nil || val != base64.StdEncoding.EncodeToString([]byte("t")) {
		t.Fatal("partial EOF read", val, err)
	}
	if val, err := a.ReadFont(1, found.Size, 2); err != nil || val != "" {
		t.Fatal("exact EOF", val, err)
	}
	for _, offset := range []int64{found.Size + 1, 1<<63 - 1} {
		if _, err := a.ReadFont(1, offset, 4); err == nil {
			t.Fatal("invalid offset", offset)
		}
	}
	if err := os.Rename(p, p+".old"); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(p, data, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := a.ReadFont(1, 0, 4); err == nil {
		t.Fatal("old ID read a new file")
	}
	if next, err := a.FindFont("Testface", false, false); err != nil || next.ID == 0 || next.ID == found.ID {
		t.Fatal("new valid font needs a new identity", next.ID, err)
	}
	if err := os.WriteFile(p, bytes.Repeat([]byte("x"), len(data)), 0600); err != nil {
		t.Fatal(err)
	}
	if invalid, err := a.FindFont("Testface", false, false); err != nil || invalid.ID != 0 {
		t.Fatal("registered non-font accepted")
	}
}

func TestInstalledFontSamples(t *testing.T) {
	// Read-only integration. Production lookup is used, no registry writes.
	list := installedFonts()
	a := &App{}
	found := 0
	for _, family := range []string{"Arial", "Times New Roman", "宋体", "微软雅黑", "微軟正黑體", "맑은 고딕", "メイリオ"} {
		if _, _, _, ok := pickFont(list, family, false, false); !ok {
			continue
		}
		f, err := a.FindFont(family, false, false)
		if err != nil || f.ID == 0 {
			t.Errorf("registered font %q was rejected: %v", family, err)
			continue
		}
		s, err := a.ReadFont(f.ID, 0, 12)
		b, dec := base64.StdEncoding.DecodeString(s)
		if err != nil || dec != nil || len(b) != 12 {
			t.Fatalf("header for %q: %v %v", family, err, dec)
		}
		t.Logf("read %s header (%d bytes in font)", family, f.Size)
		found++
	}
	if found == 0 {
		t.Skip("none of the optional multilingual sample families are registered")
	}
}
