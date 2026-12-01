package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestTabSaveDoesNotOverwriteAnotherOpenFile(t *testing.T) {
	dir := t.TempDir()
	a := filepath.Join(dir, "first.chemdoc")
	b := filepath.Join(dir, "second.chemdoc")
	for _, p := range []string{a, b} {
		if err := os.WriteFile(p, []byte(p), 0600); err != nil {
			t.Fatal(err)
		}
	}
	if !blockedDocumentSave(a, []string{b, a}) {
		t.Fatal("open file was not protected")
	}
	if blockedDocumentSave(filepath.Join(dir, "third.chemdoc"), []string{a, b}) {
		t.Fatal("new path unexpectedly blocked")
	}
	if blockedDocumentSave(a, []string{b}) {
		t.Fatal("own file unexpectedly blocked")
	}
	alias := filepath.Join(dir, "alias.chemdoc")
	if err := os.Link(a, alias); err == nil && !blockedDocumentSave(alias, []string{a}) {
		t.Fatal("same file alias was not protected")
	}
	app := NewApp()
	t.Setenv("LOCALAPPDATA", dir)
	t.Setenv("XDG_CACHE_HOME", dir)
	app.grant(a)
	app.grant(b)
	if got := app.MatchOpenFile(a, []string{b, a}); got != a {
		t.Fatalf("wrong open file: %q", got)
	}
	if got := app.MatchOpenFile(filepath.Join(dir, "new.chemdoc"), []string{a, b}); got != "" {
		t.Fatal("nonexistent new file matched")
	}
}
