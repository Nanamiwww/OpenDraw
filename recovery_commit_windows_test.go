//go:build windows

package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

const recoveryOldRow = `{"id":"locked","session":"one","t":1,"t0":1,"revision":1}`
const recoveryNewRow = `{"id":"locked","session":"one","t":2,"t0":1,"revision":2}`
const recoveryOldBody = `{"format":"StructureStudio","atoms":[{"el":"O"}],"bonds":[]}`
const recoveryNewBody = `{"format":"StructureStudio","atoms":[{"el":"S"}],"bonds":[]}`

// Real NTFS handles deny replacement of one half at a time. The new drawing
// must not become visible with a stale description after a failed update.
func TestRecoveryCommitHeldFiles(t *testing.T) {
	t.Run("create-collision", func(t *testing.T) {
		dp := filepath.Join(t.TempDir(), "demo.doc")
		staged, err := stageReplacement(dp, []byte(recoveryFirstDoc))
		if err != nil {
			t.Fatal(err)
		}
		defer os.Remove(staged)
		// Interpose after the last existence check. Both the staged
		// file and the non-cooperating restore must survive the move.
		err = installRecoveryBody(dp+".meta", dp, staged, func() (*recoveryEntry, error) {
			return nil, os.WriteFile(dp, []byte(recoveryOtherDoc), 0600)
		})
		if err != errRecoveryChanged {
			t.Fatal("collision", err)
		}
		for path, text := range map[string]string{dp: recoveryOtherDoc, staged: recoveryFirstDoc} {
			if got, e := os.ReadFile(path); e != nil || string(got) != text {
				t.Fatal("overwrote a colliding file", e)
			}
		}
	})
	t.Run("recheck-after-rollback", func(t *testing.T) {
		isolatedCache(t)
		dp, mp := recoveryTestPair(t, recoveryFirstDoc, recoveryIndexedMeta)
		staged, err := stageReplacement(dp, []byte(recoveryOtherDoc))
		if err != nil {
			t.Fatal(err)
		}
		defer os.Remove(staged)
		reader, err := os.Open(dp) // denies replacement but permits the old body check
		if err != nil {
			t.Fatal(err)
		}
		defer reader.Close()
		attempts := 0
		err = installRecoveryBody(mp, dp, staged, func() (*recoveryEntry, error) {
			attempts++
			if attempts == 1 {
				return openRecoveryEntry(mp, false)
			}
			if e := reader.Close(); e != nil {
				t.Fatal(e)
			}
			if got, e := os.ReadFile(mp); e != nil || string(got) != recoveryIndexedMeta {
				t.Fatal("prior index was not restored before retry", e)
			}
			return nil, errRecoveryChanged
		})
		if got, e := os.ReadFile(dp); err != errRecoveryChanged || attempts != 2 || e != nil || string(got) != recoveryFirstDoc {
			t.Fatalf("retried without permission: %v, %d, %v", err, attempts, e)
		}
	})
	// The injected space query runs just after the real directory lock
	// has been acquired. Restore by file I/O, bypassing both app locks.
	for _, mode := range []string{"new-pair", "new-body", "new-index", "update-pair", "update-body", "update-index",
		"heartbeat", "no-space", "full-pair", "full-body", "full-heartbeat"} {
		t.Run("reserved-"+mode, func(t *testing.T) {
			isolatedCache(t)
			app := &App{}
			mp, err := recoveryPath("demo", ".meta")
			if err != nil {
				t.Fatal(err)
			}
			dp := strings.TrimSuffix(mp, ".meta") + ".doc"
			var before, keptBody, keptMeta string
			if !strings.HasPrefix(mode, "new-") {
				before, err = app.RecoveryCommit("demo", "", recoveryIndexedMeta, recoveryFirstDoc)
				if err != nil || before == "" {
					t.Fatal("seed", err)
				}
				keptBody, keptMeta = recoveryFirstDoc, before
			}
			meta := strings.Replace(recoveryIndexedMeta, `"revision":4`, `"revision":5`, 1)
			body := strings.Replace(recoveryFirstDoc, `"C"`, `"N"`, 1)
			if strings.HasSuffix(mode, "heartbeat") {
				meta, body = strings.TrimSuffix(recoveryIndexedMeta, "}")+`,"beat":6000}`, ""
			}
			budget := smallRecoveryBudget(4096)
			checked := false
			budget.free = func(string) (uint64, error) {
				checked = true
				if mode == "no-space" {
					return 0, nil
				}
				if strings.HasSuffix(mode, "-pair") || strings.HasSuffix(mode, "-body") {
					keptBody = recoveryOtherDoc
					if e := os.WriteFile(dp, []byte(keptBody), 0600); e != nil {
						return 0, e
					}
				}
				if !strings.HasSuffix(mode, "-body") {
					peer, _ := decodeRecoveryIndex([]byte(strings.Replace(recoveryIndexedMeta, "sample", "peer", 1)), "demo")
					raw, e := peer.bound(recoveryHash([]byte(keptBody)), "")
					if e != nil {
						return 0, e
					}
					keptMeta = string(raw)
					if e = os.WriteFile(mp, raw, 0600); e != nil {
						return 0, e
					}
				}
				if strings.HasPrefix(mode, "full-") {
					return 0, nil
				}
				return 4096, nil
			}
			want := errRecoveryChanged
			if mode == "no-space" {
				want = errRecoveryQuota
			}
			if row, e := recoveryCommit("demo", before, meta, body, budget); !checked || e != want || row != "" {
				t.Fatalf("issued %q, got %v, want %v (checked=%t)", row, e, want, checked)
			}
			for path, text := range map[string]string{dp: keptBody, mp: keptMeta} {
				raw, e := os.ReadFile(path)
				if text == "" && !os.IsNotExist(e) || text != "" && (e != nil || string(raw) != text) {
					t.Fatalf("changed restored %s: %q, %v", filepath.Ext(path), raw, e)
				}
			}
			if keptBody != "" && keptMeta != "" && !strings.HasSuffix(mode, "-body") {
				if got, e := app.RecoveryRead("demo", keptMeta); e != nil || got != keptBody {
					t.Fatal("restored pair unreadable", e)
				}
			}
			if files, e := filepath.Glob(filepath.Join(filepath.Dir(mp), "*.sstmp")); e != nil || len(files) > 0 {
				t.Fatal("staging files left on failure", files, e)
			}
		})
	}
	for _, ext := range []string{".meta", ".doc"} {
		t.Run(ext[1:], func(t *testing.T) {
			t.Setenv("LOCALAPPDATA", t.TempDir())
			app := &App{}
			if err := app.RecoveryPut("locked", recoveryOldRow, recoveryOldBody); err != nil {
				t.Fatal(err)
			}
			oldRow := recoveryNamedRow(t, app, recoveryOldRow, recoveryOldBody)
			path, err := recoveryPath("locked", ext)
			if err != nil {
				t.Fatal(err)
			}
			p, err := windows.UTF16PtrFromString(path)
			if err != nil {
				t.Fatal(err)
			}
			handle, err := windows.CreateFile(p, windows.GENERIC_READ, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE,
				nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
			if err != nil {
				t.Fatal(err)
			}
			err = app.RecoveryPut("locked", recoveryNewRow, recoveryNewBody)
			if e := windows.CloseHandle(handle); e != nil {
				t.Fatal(e)
			}
			if err == nil {
				t.Fatal("wrote to a locked entry")
			}
			rows, err := app.RecoveryList()
			if err != nil || len(rows) != 1 || rows[0] != oldRow {
				t.Fatalf("old row lost after failure: %v %q", err, rows)
			}
			if b, e := app.RecoveryGet("locked"); e != nil || b != recoveryOldBody {
				t.Fatalf("old row points to a different drawing: %v %s", e, b)
			}
			if err := app.RecoveryPut("locked", recoveryNewRow, recoveryNewBody); err != nil {
				t.Fatal(err)
			}
			if changed, err := app.RecoveryChange("locked", oldRow, ""); err != nil || changed {
				t.Fatalf("deleted from stale list: %t %v", changed, err)
			}
			if b, e := app.RecoveryGet("locked"); e != nil || b != recoveryNewBody {
				t.Fatalf("drawing lost on retry: %v %s", e, b)
			}
			if files, e := os.ReadDir(filepath.Dir(path)); e != nil || len(files) != 2 {
				t.Fatalf("leftover files: %v %v", e, files)
			}
		})
	}
}

// A stopped writer may leave a complete drawing without a description.
// An old heartbeat cannot reattach an old label to it, and even two orphans
// of identical size and mtime must be distinguished when deleting.
func TestRecoveryInterruptedReplacement(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	app := &App{}
	f, err := recoveryPath("locked", ".doc")
	if err != nil {
		t.Fatal(err)
	}
	stamp := time.Unix(1713200000, 0)
	orphan := func(body string) string {
		t.Helper()
		if err := os.WriteFile(f, []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.Chtimes(f, stamp, stamp); err != nil {
			t.Fatal(err)
		}
		rows, err := app.RecoveryList()
		if err != nil || len(rows) != 1 {
			t.Fatalf("orphan missing: %v %q", err, rows)
		}
		var m struct{ Unindexed bool }
		if json.Unmarshal([]byte(rows[0]), &m) != nil || !m.Unindexed {
			t.Fatalf("invalid index: %v", rows)
		}
		return rows[0]
	}
	first, second := orphan(recoveryOldBody), orphan(recoveryNewBody)
	if changed, err := app.RecoveryChange("locked", first, ""); err != nil || changed {
		t.Fatalf("old row removed the second orphan: %v %v", changed, err)
	}
	if err := app.RecoveryPut("locked", recoveryOldRow, ""); err == nil {
		t.Fatal("stale heartbeat attached to orphan")
	}
	if body, err := app.RecoveryGet("locked"); err != nil || body != recoveryNewBody {
		t.Fatalf("orphan lost: %v %s", err, body)
	}
	if changed, err := app.RecoveryChange("locked", second, ""); err != nil || !changed {
		t.Fatalf("cannot remove current orphan: %v %v", changed, err)
	}
}
