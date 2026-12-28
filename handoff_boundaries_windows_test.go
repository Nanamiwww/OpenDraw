//go:build windows

package main

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

func TestImportNeverRenewsWriteReceipt(t *testing.T) {
	root := isolatedCache(t)
	p := filepath.Join(root, "subject.chemdoc")
	data := []byte("{\"atoms\":[]}")
	write := func() {
		t.Helper()
		if err := os.WriteFile(p, data, 0600); err != nil {
			t.Fatal(err)
		}
	}
	write()
	app := &App{}
	checkImport := func() {
		t.Helper()
		fd, err := app.readImport(p)
		if err != nil || fd.Text != string(data) || fd.Revision != "" {
			t.Fatalf("import issued a save receipt or failed: %v %v", fd, err)
		}
	}
	checkImport()
	if _, ok := app.observation(p); ok || app.isApproved(p) {
		t.Fatal("an import was granted persistent access")
	}
	original, err := app.readUserFile(p, true)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(p, p+".old"); err != nil {
		t.Fatal(err)
	}
	write()
	req := SaveRequest{Path: p, Data: "edited", ExpectedRevisions: []DocumentReceipt{{p, original.Revision}}}
	for range 2 {
		if _, err := app.SaveDocument(req); !errors.Is(err, errDocumentChanged) {
			t.Fatal("replacement not protected", err)
		}
		checkImport()
	}
	if b, err := os.ReadFile(p); err != nil || string(b) != string(data) {
		t.Fatal("new target overwritten", err)
	}
	// An intentional reopen, after closing the old tab, remains writable.
	app.grant(p)
	current, err := app.ReadFile(p)
	if err != nil {
		t.Fatal(err)
	}
	req.ExpectedRevisions[0].Revision = current.Revision
	if _, err := app.SaveDocument(req); err != nil {
		t.Fatal("explicit reopen failed", err)
	}
}

func TestMachineRemovalChecksEveryTarget(t *testing.T) {
	type identity struct {
		key  string
		view uint32
	}
	expected := map[identity]bool{}
	if err := oleRoots(func(key string, view uint32) error { expected[identity{classesRoot + key, view}] = true; return nil }); err != nil || len(expected) == 0 {
		t.Fatal(err)
	}
	n := 0
	if !machineGone(func(key string, view uint32) error {
		n++
		if !expected[identity{key, view}] {
			t.Fatal(key, view)
		}
		return registry.ErrNotExist
	}) || n != len(expected) {
		t.Fatal("missing keys", n)
	}
	for item := range expected {
		for _, status := range []error{nil, windows.ERROR_ACCESS_DENIED, errOLERedirected, windows.ERROR_INVALID_DATA} {
			gone := machineGone(func(key string, view uint32) error {
				if key == item.key && view == item.view {
					return status
				}
				return windows.ERROR_PATH_NOT_FOUND
			})
			if gone {
				t.Fatalf("registration unknown or present: %+v %v", item, status)
			}
		}
	}
}

func TestOfficeAlertStateOwnership(t *testing.T) {
	for _, owned := range []*officeOwned{nil, {Shared: true}, {Shared: false}} {
		for _, mode := range []string{"restore", "concurrent", "read-error", "write-error", "already-quiet"} {
			w := &officeWorker{owned: owned, alerts: 0}
			current := int64(-1)
			if mode == "already-quiet" {
				current = 0
			}
			reads, writes := 0, 0
			read := func() (int64, error) {
				reads++
				if mode == "read-error" {
					return current, windows.ERROR_ACCESS_DENIED
				}
				return current, nil
			}
			write := func(v int32) error {
				writes++
				if mode == "write-error" {
					return windows.ERROR_ACCESS_DENIED
				}
				current = int64(v)
				return nil
			}
			w.setAlerts(true, read, write)
			if mode == "concurrent" {
				current = 2
			}
			w.setAlerts(false, read, write)
			w.setAlerts(false, read, write)
			if owned == nil || owned.Shared {
				if reads != 0 || writes != 0 {
					t.Fatal("touched another Office instance")
				}
			} else if mode == "restore" {
				if current != -1 || writes != 2 {
					t.Fatal("did not restore original setting")
				}
			} else if mode == "concurrent" {
				if current != 2 || writes != 1 {
					t.Fatal("overwrote a concurrent change")
				}
			} else if mode == "write-error" && writes != 1 || mode != "write-error" && writes != 0 {
				t.Fatal(mode, writes)
			}
		}
	}
}
