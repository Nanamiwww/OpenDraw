package main

import (
	"os"
	"strings"
	"testing"
	"unicode/utf8"
)

func TestErrorLogKeepsWholeRecentEntries(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	t.Setenv("XDG_CACHE_HOME", dir)
	a := &App{}
	if s, err := a.ErrorLog(); err != nil || s != "" {
		t.Fatalf("%q %v", s, err)
	}
	if err := a.LogError("  \n"); err != nil {
		t.Fatal(err)
	}
	if err := a.LogError("TypeError: 无法读取\r\n    at draw (main.js:1:2)"); err != nil {
		t.Fatal(err)
	}
	s, err := a.ErrorLog()
	if err != nil || strings.Count(s, "OpenDraw "+AppVersion) != 1 || !strings.Contains(s, "TypeError: 无法读取\n    at draw (main.js:1:2)\n\n") {
		t.Fatalf("%q %v", s, err)
	}
	long := strings.Repeat("错", 4000)
	for i := 0; i < 60; i++ {
		if err := a.LogError("entry " + string(rune('a'+i%26)) + "\n" + long); err != nil {
			t.Fatal(err)
		}
	}
	s, err = a.ErrorLog()
	if err != nil || len(s) > errorLogMax || len(s) < errorLogMax/3 || !utf8.ValidString(s) || strings.Contains(s, "TypeError") {
		t.Fatalf("%d bytes, %v", len(s), err)
	}
	for _, e := range strings.Split(strings.TrimSpace(s), "\n\n") {
		if lines := strings.Split(e, "\n"); len(lines) != 3 || !strings.Contains(lines[0], "OpenDraw") || !strings.HasPrefix(lines[1], "entry ") || len(lines[2]) > errorEntryMax {
			t.Fatalf("broken entry: %.80q", e)
		}
	}
	if !strings.Contains(s[len(s)-errorEntryMax-200:], "entry h") { // 60th entry
		t.Fatal("the newest entry stays")
	}
	if err := a.ClearErrorLog(); err != nil {
		t.Fatal(err)
	}
	if err := a.ClearErrorLog(); err != nil {
		t.Fatal("clearing twice is fine:", err)
	}
	p, _ := errorLogFile()
	if _, err := os.Stat(p); !os.IsNotExist(err) {
		t.Fatal("file left behind")
	}
}
