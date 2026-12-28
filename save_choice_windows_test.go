//go:build windows

package main

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

// Exercise the host immediately after a native picker, without opening a
// dialog. A different writer wins the same target while our save is queued.
func TestSaveAsReservationPreservesPeer(t *testing.T) {
	for _, ext := range []string{".chemdoc", ".svg"} {
		for _, mode := range []string{"create", "replace", "edit", "delete", "new-file", "confirmed-overwrite"} {
			t.Run(mode+ext, func(t *testing.T) {
				dir := isolatedCache(t)
				name := "图稿" + ext
				path := filepath.Join(dir, name)
				exists := mode != "create" && mode != "new-file"
				const old = "prior"
				const peer = "other"
				if exists {
					if err := os.WriteFile(path, []byte(old), 0600); err != nil {
						t.Fatal(err)
					}
				}
				target, err := resolveSaveTarget(path)
				if err != nil {
					t.Fatal(err)
				}
				app := &App{}
				req := SaveRequest{DefaultName: name, Data: "local"}
				known, err := app.checkedMetadata(&req)
				if err != nil {
					t.Fatal(err)
				}
				done := make(chan error, 1)
				func() {
					release := reserveSaveTurn(target.key)
					defer release()
					go func() {
						_, err := app.commitObservedSave(path, req, nil, known)
						done <- err
					}()
					repair129Wait(t, func() bool {
						saveTargets.Lock()
						defer saveTargets.Unlock()
						return saveTargets.queues[target.key].users == 2
					})
					st, _ := os.Stat(path)
					switch mode {
					case "create", "edit":
						err = os.WriteFile(path, []byte(peer), 0600)
					case "replace":
						err = writeReplace(path, []byte(old))
					case "delete":
						err = os.Remove(path)
					}
					if err == nil && (mode == "replace" || mode == "edit") {
						err = os.Chtimes(path, st.ModTime(), st.ModTime())
					}
				}()
				saveErr := <-done
				if err != nil {
					t.Fatal(err)
				}
				want := peer
				switch mode {
				case "new-file", "confirmed-overwrite":
					want = req.Data
					if saveErr != nil {
						t.Fatal("normal save", saveErr)
					}
				default:
					if !errors.Is(saveErr, errDocumentChanged) {
						t.Errorf("missed conflict: %v", saveErr)
					}
					if mode == "replace" {
						want = old
					}
				}
				got, err := os.ReadFile(path)
				if mode == "delete" && !os.IsNotExist(err) || mode != "delete" && (err != nil || string(got) != want) {
					t.Fatalf("target changed: %q, %v", got, err)
				}
				if files, err := filepath.Glob(filepath.Join(dir, ".opendraw-save-*.sstmp")); err != nil || len(files) != 0 {
					t.Fatal("staging leftovers", files, err)
				}
			})
		}
	}
}
