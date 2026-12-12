package main

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestNativeDocumentSizeBoundary(t *testing.T) {
	// Test multibyte input: only the encoded length is meaningful.
	large := strings.Repeat("界", maxDocumentBytes/3+1)
	exact := large[:maxDocumentBytes-1] + "x"
	if len(exact) != maxDocumentBytes || checkDocumentPayload(SaveRequest{Data: exact}) != nil {
		t.Fatal("64 MiB UTF-8 payload should be accepted")
	}
	dir := t.TempDir()
	t.Setenv("APPDATA", dir)
	t.Setenv("LOCALAPPDATA", dir)
	target := filepath.Join(dir, "unchanged.CHEMDOC")
	if err := os.WriteFile(target, []byte("original"), 0600); err != nil {
		t.Fatal(err)
	}
	a := NewApp()
	a.grant(target)
	req := SaveRequest{Path: target, Data: large}
	if r, err := a.SaveDocument(req); !errors.Is(err, errDocumentTooLarge) || r.Path != "" || r.Revision != "" {
		t.Fatalf("oversized save returned %+v, %v", r, err)
	}
	if p, err := a.SaveFile(SaveRequest{DefaultName: "new.chemdoc", Data: large}); !errors.Is(err, errDocumentTooLarge) || p != "" {
		t.Fatalf("oversized save-as: %q, %v", p, err)
	}
	for _, req := range []SaveRequest{req, {Base64: true, Data: "YWJj"}, {Data: "\xff"}} {
		if p, err := a.commitSave(target, req); err == nil || p != "" {
			t.Fatalf("invalid payload committed: %q", p)
		}
	}
	if b, err := os.ReadFile(target); err != nil || string(b) != "original" {
		t.Fatalf("original overwritten, %v", err)
	}
}
