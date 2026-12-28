//go:build windows

package main

import (
	"errors"
	"os"
	"strings"
	"testing"
	"time"
)

// Model an independent restore after the picker has matched the body,
// bypassing the application locks. Only private synthetic files are used.
func TestRecoveryDeletionRechecksSidecar(t *testing.T) {
	for _, mode := range []string{
		"renamed", "same-bytes", "in-place", "gone", "orphan-acquired-index", "locked", "restored-during-retry",
		"unchanged", "orphan", "legacy", "damaged", "oversized", "body-refused", "orphan-body-refused",
	} {
		t.Run(mode, func(t *testing.T) {
			isolatedCache(t)
			app := &App{}
			meta := recoveryIndexedMeta
			switch mode {
			case "orphan", "orphan-acquired-index", "orphan-body-refused":
				meta = ""
			case "damaged":
				meta = "{"
			case "oversized":
				meta = strings.Repeat("x", recoveryMaxMeta+1)
			}
			dp, mp := recoveryTestPair(t, recoveryFirstDoc, meta)
			row := recoveryOnlyRow(t, app)
			if mode != "legacy" && meta == recoveryIndexedMeta {
				if ok, err := app.RecoveryChange("demo", row, meta); !ok || err != nil {
					t.Fatal("bind index", err)
				}
				row = recoveryOnlyRow(t, app)
				meta = row
			}
			if mode == "unchanged" || mode == "orphan" || mode == "legacy" || mode == "damaged" {
				for _, path := range []string{dp, mp} {
					if err := os.WriteFile(path+".sstmp", []byte("other copy"), 0600); err != nil {
						t.Fatal(err)
					}
				}
				if ok, err := app.RecoveryChange("demo", row, ""); !ok || err != nil {
					t.Fatal("confirmed disposal", err)
				}
				for _, path := range []string{dp, mp} {
					if _, err := os.Lstat(path); !os.IsNotExist(err) {
						t.Fatal("confirmed disposal left a file", err)
					}
					if data, err := os.ReadFile(path + ".sstmp"); err != nil || string(data) != "other copy" {
						t.Fatal("unobserved neighbour removed", err)
					}
				}
				return
			}
			// Omit DELETE on the body to fail after marking the index.
			refused := strings.HasSuffix(mode, "body-refused")
			e, err := openRecoveryEntry(mp, !refused)
			if err != nil {
				t.Fatal(err)
			}
			defer e.body.Close()
			if _, _, matched, err := e.match("demo", row); !matched || err != nil {
				t.Fatal("initial match", err)
			}
			var closed chan error
			switch mode {
			case "gone":
				meta, err = "", os.Remove(mp)
			case "same-bytes", "renamed", "in-place", "orphan-acquired-index":
				st, _ := os.Stat(mp)
				if meta == "" {
					meta = recoveryIndexedMeta
				}
				if mode != "same-bytes" {
					meta = strings.Replace(meta, "first", "other", 1)
				}
				if mode != "in-place" {
					err = writeReplace(mp, []byte(meta))
				} else {
					err = os.WriteFile(mp, []byte(meta), 0600)
				}
				if err == nil && st != nil {
					err = os.Chtimes(mp, st.ModTime(), st.ModTime())
				}
			case "restored-during-retry":
				var writer *os.File
				writer, err = os.OpenFile(mp, os.O_WRONLY, 0600)
				if err == nil {
					meta = strings.Replace(meta, "first", "other", 1)
					closed = make(chan error, 1)
					go func() {
						time.Sleep(70 * time.Millisecond)
						_, writeErr := writer.WriteString(meta)
						closed <- errors.Join(writeErr, writer.Close())
					}()
				}
			case "locked":
				var reader *os.File
				reader, err = os.Open(mp)
				if err == nil {
					defer reader.Close()
				}
			}
			if err != nil {
				t.Fatal("prepare independent restore", err)
			}
			err = e.remove(mp)
			if closed != nil {
				if closeErr := <-closed; closeErr != nil {
					t.Fatal(closeErr)
				}
			}
			if err == nil || !refused && mode != "locked" && !errors.Is(err, errRecoveryChanged) {
				t.Errorf("accepted stale disposal or lost its cause: %v", err)
			}
			if err := e.body.Close(); err != nil {
				t.Fatal(err)
			}
			for path, expected := range map[string]string{mp: meta, dp: recoveryFirstDoc} {
				data, err := os.ReadFile(path)
				if expected == "" && !os.IsNotExist(err) || expected != "" && (err != nil || string(data) != expected) {
					t.Errorf("discarded or changed restored file %s: %v", path, err)
				}
			}
			if mode == "locked" {
				return
			}
			fresh := recoveryOnlyRow(t, app)
			if body, err := app.RecoveryRead("demo", fresh); err != nil || body != recoveryFirstDoc {
				t.Fatal("cannot recover the restored drawing", err)
			}
		})
	}
}
