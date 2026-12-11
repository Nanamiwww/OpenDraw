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
