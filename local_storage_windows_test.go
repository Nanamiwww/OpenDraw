//go:build windows

package main

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

func TestDefaultOfficeReportUsesLocalApplicationData(t *testing.T) {
	cache := t.TempDir()
	t.Setenv("LOCALAPPDATA", cache)
	run, err := newDiagRun("")
	if err != nil {
		t.Fatal(err)
	}
	if parent := filepath.Dir(run.dir); parent != filepath.Join(cache, "StructureStudio", "诊断") {
		t.Fatalf("unexpected report parent %q", parent)
	}
	if _, err := os.Stat(filepath.Join(run.dir, "summary.txt")); err != nil {
		t.Fatal(err)
	}
}

func TestConcurrentRecoveryUpdatesKeepMetadataAndDrawingTogether(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	const id = "concurrent-fixture"
	const count = 12
	start := make(chan struct{})
	results := make(chan error, count)
	for i := 0; i < count; i++ {
		value := fmt.Sprintf(`{"fixture":%d}`, i)
		go func() {
			<-start
			results <- (&App{}).RecoveryPut(id, value, value)
		}()
	}
	close(start)
	for i := 0; i < count; i++ {
		if err := <-results; err != nil {
			t.Fatal(err)
		}
	}
	a := &App{}
	doc, err := a.RecoveryGet(id)
	if err != nil {
		t.Fatal(err)
	}
	items, err := a.RecoveryList()
	if err != nil || len(items) != 1 || items[0] != doc {
		t.Fatalf("recovery metadata does not match content: %v %q %v", items, doc, err)
	}
	if err := a.RecoveryPut(id, "new metadata", ""); err != nil {
		t.Fatal(err)
	}
	if after, err := a.RecoveryGet(id); err != nil || after != doc {
		t.Fatal("metadata-only update changed document")
	}
	if err := a.RecoveryDelete(id); err != nil {
		t.Fatal(err)
	}
	if items, err := a.RecoveryList(); err != nil || len(items) != 0 {
		t.Fatal("recovery delete left entry", items, err)
	}
}
