//go:build windows

package main

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func importWrite(t *testing.T, path string, b []byte) {
	t.Helper()
	if err := os.WriteFile(path, b, 0600); err != nil {
		t.Fatal(err)
	}
}

func importBytes(t *testing.T, path string) []byte {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func importPick(t *testing.T, app *App, path string) *FileData {
	t.Helper()
	f, err := app.readImport(path)
	if err != nil || f.Path != path || f.Revision != "" || f.ImportID == "" {
		t.Fatalf("native import did not return an unconfirmed choice: %v", err)
	}
	return f
}

// The UI chooses Open File rather than inserting just the drawing. The
// chooser boundary is a nil Wails context; no real native dialog can appear.
func TestImportConfirmationPeerSave(t *testing.T) {
	for _, fixture := range []string{"reaction-worksheet", "synthetic-record", "linked-yield", "legacy-json"} {
		t.Run(fixture, func(t *testing.T) {
			root := isolatedCache(t)
			a, b := filepath.Join(root, "A.chemdoc"), filepath.Join(root, "B.chemdoc")
			source := fixture
			if fixture == "legacy-json" {
				b, source = filepath.Join(root, "B.json"), "reaction-worksheet"
			}
			raw := importBytes(t, filepath.Join("examples", source+".chemdoc"))
			importWrite(t, a, []byte(testDocA))
			importWrite(t, b, raw)
			app := &App{}
			first, err := app.readUserFile(a, true)
			if err != nil {
				t.Fatal(err)
			}
			pick := importPick(t, app, b)
			if _, ok := app.observation(b); ok || app.isApproved(b) {
				t.Fatal("unconfirmed import altered the active permission set")
			}
			if _, err := app.ReadFile(b); err == nil {
				t.Fatal("unconfirmed import allowed a history read")
			}
			r, err := app.ConfirmImport(pick.ImportID, pick.Path, []string{a})
			if err != nil || r.Path != b || r.Existing != "" {
				t.Fatal("confirmation", r, err)
			}
			if _, err = app.ConfirmImport(pick.ImportID, b, nil); !errors.Is(err, errSaveMetadata) {
				t.Fatal("duplicate grant", err)
			}
			app.DismissImport(pick.ImportID)
			native := fixture != "legacy-json"
			v, ok := app.observation(b)
			if !ok || v.writable != native || (len(r.Revision) == 64) != native || v.revision != r.Revision || !os.SameFile(v.info, pick.source) {
				t.Fatal("wrong active observation", ok, v.writable, native)
			}
			req := SaveRequest{Path: a, DefaultName: "A.chemdoc", Data: testDocB, ExpectedRevisions: []DocumentReceipt{{a, first.Revision}}, BlockedPaths: []string{b}}
			updated, err := app.SaveDocument(req)
			if err != nil || updated.Path != a || string(importBytes(t, a)) != testDocB {
				t.Fatal("peer save failed", err)
			}
			req.Path = ""
			req.ExpectedRevisions[0] = updated
			if _, err = app.SaveDocument(req); !errors.Is(err, errWindowNotReady) {
				t.Fatal("Save As failed before the chooser", err)
			}
			exp := SaveRequest{DefaultName: "picture.svg", Data: "<svg/>", BlockedPaths: []string{b}}
			if _, err = app.SaveFile(exp); !errors.Is(err, errWindowNotReady) {
				t.Fatal("export failed before the chooser", err)
			}
			// Supply a synthetic chooser result at the same boundary used by SaveFile.
			for _, q := range []SaveRequest{req, exp} {
				known, err := app.checkedMetadata(&q)
				if err != nil {
					t.Fatal(err)
				}
				if _, err = app.commitObservedSave(b, q, nil, known); err == nil || !strings.Contains(err.Error(), "标签页") {
					t.Fatal("peer overwrite was not refused", err)
				}
			}
			if !bytes.Equal(importBytes(t, b), raw) {
				t.Fatal("opening and peer actions changed the import")
			}
			history := &App{}
			seen, err := history.ReadFile(b)
			if err != nil || seen.Text != pick.Text || seen.Revision != r.Revision {
				t.Fatal("recent open", err)
			}
			old, ok := history.observation(b)
			if !ok || old.writable {
				t.Fatal("recent read granted silent save")
			}
			if !native {
				return
			}
			own := SaveRequest{Path: b, Data: testDocA, ExpectedRevisions: []DocumentReceipt{{b, r.Revision}}, BlockedPaths: []string{a}}
			noPeers := own
			noPeers.BlockedPaths = nil
			if _, err = history.SaveDocument(noPeers); !errors.Is(err, errWindowNotReady) {
				t.Fatal("another session silently overwrote the file", err)
			}
			if _, err = app.SaveDocument(own); err != nil || string(importBytes(t, b)) != testDocA {
				t.Fatal("confirmed document lacked its own receipt", err)
			}
		})
	}
}

func TestImportConfirmationScope(t *testing.T) {
	for _, kind := range []string{"cancel", "foreign-window", "wrong-id", "wrong-path", "unknown-peer", "too-many-peers", "deleted", "changed-same-time", "same-bytes", "parent-entry", "different-encoding", "expired"} {
		t.Run(kind, func(t *testing.T) {
			root := isolatedCache(t)
			dir := filepath.Join(root, "documents")
			if err := os.Mkdir(dir, 0700); err != nil {
				t.Fatal(err)
			}
			p := filepath.Join(dir, "a.chemdoc")
			if kind == "different-encoding" {
				p = filepath.Join(dir, "a.json")
			}
			raw := []byte(testDocA)
			importWrite(t, p, raw)
			app := &App{}
			f := importPick(t, app, p)
			id, path := f.ImportID, p
			var open []string
			want := errSaveMetadata
			switch kind {
			case "cancel":
				app.DismissImport(id)
			case "foreign-window":
				app = &App{}
			case "wrong-id":
				id = "unknown"
			case "wrong-path":
				path = filepath.Join(dir, "A.CHEMDOC") // even a spelling alias cannot substitute for the chosen path
			case "unknown-peer":
				open = []string{filepath.Join(dir, "not-opened.chemdoc")}
			case "too-many-peers":
				open = make([]string, maxBlockedFiles+1)
			case "expired":
				for range 16 {
					importPick(t, app, p)
				}
				if len(app.imports) != 16 {
					t.Fatal("abandoned picks were unbounded")
				}
			case "deleted":
				if err := os.Rename(p, p+".old"); err != nil {
					t.Fatal(err)
				}
				want = errDocumentChanged
			case "changed-same-time":
				edit := bytes.Replace(raw, []byte("C"), []byte("S"), 1)
				if bytes.Equal(edit, raw) {
					t.Fatal("test did not edit the sample")
				}
				importWrite(t, p, edit)
				ts := f.source.ModTime()
				if err := os.Chtimes(p, ts, ts); err != nil {
					t.Fatal(err)
				}
				want = errDocumentChanged
			case "same-bytes":
				if err := os.Rename(p, p+".old"); err != nil {
					t.Fatal(err)
				}
				importWrite(t, p, raw)
				want = errDocumentChanged
			case "parent-entry":
				if err := os.Rename(dir, dir+".old"); err != nil {
					t.Fatal(err)
				}
				if err := os.Mkdir(dir, 0700); err != nil {
					t.Fatal(err)
				}
				if err := os.Rename(filepath.Join(dir+".old", "a.chemdoc"), p); err != nil {
					t.Fatal(err)
				}
				want = errDocumentChanged // same file, different directory identity
			case "different-encoding":
				importWrite(t, p, append([]byte{0xef, 0xbb, 0xbf}, raw...))
				want = errDocumentChanged // same decoded text, different source bytes
			}
			if r, err := app.ConfirmImport(id, path, open); !errors.Is(err, want) || r != (ImportReceipt{}) {
				t.Fatalf("unexpected receipt: %+v %v", r, err)
			}
			if _, ok := app.observation(p); ok || app.isApproved(p) {
				t.Fatal("failed confirmation left a grant")
			}
			if kind == "wrong-path" || kind == "unknown-peer" {
				if _, err := app.ConfirmImport(f.ImportID, p, nil); !errors.Is(err, errSaveMetadata) {
					t.Fatal("failed choice remained reusable")
				}
			}
		})
	}
}

func TestImportConfirmationExisting(t *testing.T) {
	for _, kind := range []string{"original", "case-alias", "replaced", "replaced-without-hint", "history"} {
		t.Run(kind, func(t *testing.T) {
			root := isolatedCache(t)
			p := filepath.Join(root, "test.chemdoc")
			importWrite(t, p, []byte(testDocA))
			app := &App{}
			if kind == "history" {
				(&App{}).grant(p)
			}
			f, err := app.readUserFile(p, kind != "history")
			if err != nil {
				t.Fatal(err)
			}
			original, _ := app.observation(p)
			path := p
			if kind == "case-alias" {
				path = filepath.Join(root, "TEST.CHEMDOC")
			}
			replaced := strings.HasPrefix(kind, "replaced")
			if replaced {
				if err := os.Rename(p, p+".old"); err != nil {
					t.Fatal(err)
				}
				importWrite(t, p, []byte(testDocA))
			}
			pick := importPick(t, app, path)
			open := []string{p}
			if kind == "replaced-without-hint" {
				open = nil
			}
			r, err := app.ConfirmImport(pick.ImportID, path, open)
			if kind == "replaced-without-hint" {
				if !errors.Is(err, errDocumentChanged) {
					t.Fatal("omitted tab renewed a stale receipt", err)
				}
			} else if err != nil || r != (ImportReceipt{Existing: p}) {
				t.Fatal("existing tab should be activated", r, err)
			}
			v, ok := app.observation(p)
			if !ok || v != original || len(app.observed) != 1 {
				t.Fatal("another tab's observation changed")
			}
			req := SaveRequest{Path: p, Data: testDocB, ExpectedRevisions: []DocumentReceipt{{p, f.Revision}}}
			if replaced {
				if _, err := app.SaveDocument(req); !errors.Is(err, errDocumentChanged) {
					t.Fatal("replacement was silently writable", err)
				}
			}
			if kind == "history" {
				if _, err := app.SaveDocument(req); !errors.Is(err, errWindowNotReady) {
					t.Fatal("history tab acquired a silent save", err)
				}
			}
			if string(importBytes(t, p)) != testDocA {
				t.Fatal("changed backing file")
			}
		})
	}
}

func TestImportConfirmationLinks(t *testing.T) {
	root := isolatedCache(t)
	p, q := filepath.Join(root, "owned.chemdoc"), filepath.Join(root, "duplicate.chemdoc")
	importWrite(t, p, []byte(testDocA))
	if err := os.Link(p, q); err != nil {
		t.Fatal(err)
	}
	app := &App{}
	if _, err := app.readUserFile(p, true); err != nil {
		t.Fatal(err)
	}
	pick := importPick(t, app, q)
	r, err := app.ConfirmImport(pick.ImportID, q, []string{p})
	if err != nil || r != (ImportReceipt{Existing: p}) || app.isApproved(q) {
		t.Fatal("hard-link duplicate granted", r, err)
	}
	if _, ok := app.observation(q); ok {
		t.Fatal("hard link received an independent observation")
	}
	// A user-confirmed result must also block a chooser returning the other name.
	app = &App{}
	pick = importPick(t, app, q)
	if _, err = app.ConfirmImport(pick.ImportID, q, nil); err != nil {
		t.Fatal(err)
	}
	req := SaveRequest{DefaultName: "drawing.chemdoc", Data: testDocB, BlockedPaths: []string{q}}
	known, err := app.checkedMetadata(&req)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = app.commitObservedSave(p, req, nil, known); err == nil || !strings.Contains(err.Error(), "标签页") {
		t.Fatal("alias of an open import was overwritten", err)
	}
	if string(importBytes(t, p)) != testDocA || string(importBytes(t, q)) != testDocA {
		t.Fatal("damaged source")
	}
}

func TestImportConfirmationConcurrency(t *testing.T) {
	root := isolatedCache(t)
	p := filepath.Join(root, "B.chemdoc")
	importWrite(t, p, []byte(testDocA))
	app := &App{}
	f := importPick(t, app, p)
	// Exactly one concurrent request can exchange this choice for a receipt.
	result := make(chan error, 8)
	for range cap(result) {
		go func() { _, err := app.ConfirmImport(f.ImportID, p, nil); result <- err }()
	}
	accepted := 0
	for range cap(result) {
		if err := <-result; err == nil {
			accepted++
		} else if !errors.Is(err, errSaveMetadata) {
			t.Fatal(err)
		}
	}
	if accepted != 1 {
		t.Fatal("grants per picker", accepted)
	}
	f = importPick(t, app, p)
	target, err := resolveSaveTarget(p)
	if err != nil {
		t.Fatal(err)
	}
	unlock, err := target.lock()
	if err != nil {
		t.Fatal(err)
	}
	waiting := false
	func() {
		defer unlock()
		go func() { _, err := app.ConfirmImport(f.ImportID, p, nil); result <- err }()
		end := time.Now().Add(3 * time.Second)
		for time.Now().Before(end) {
			saveTargets.Lock()
			waiting = saveTargets.queues[target.key].users == 2
			saveTargets.Unlock()
			if waiting {
				break
			}
			time.Sleep(time.Millisecond)
		}
		// Complete a previously queued native save before confirmation.
		if err := writeSaveTransaction(p, []byte(testDocB), f.digest, f.source); err != nil {
			t.Fatal(err)
		}
	}()
	if err := <-result; !waiting || !errors.Is(err, errDocumentChanged) {
		t.Fatal("selection was not rechecked after the save", waiting, err)
	}
	if string(importBytes(t, p)) != testDocB {
		t.Fatal("late confirmation overwrote the saved document")
	}
}
