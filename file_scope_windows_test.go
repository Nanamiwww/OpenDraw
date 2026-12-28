//go:build windows

package main

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSessionReceiptScope(t *testing.T) {
	dir := isolatedCache(t)
	path := filepath.Join(dir, "test.chemdoc")
	if err := os.WriteFile(path, []byte("first"), 0600); err != nil {
		t.Fatal(err)
	}
	live := &App{}
	live.grant(path) // native drop or multi-selection, not yet opened
	req := SaveRequest{Path: path, Data: "unsaved"}
	requireDialog := func(a *App) {
		t.Helper()
		if p, err := a.SaveDocument(req); !errors.Is(err, errWindowNotReady) || p.Path != "" {
			t.Fatalf("expected a native choice, got %+v %v", p, err)
		}
	}
	requireDialog(live)
	fd, err := live.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	requireDialog(live)
	req.ExpectedRevisions = []DocumentReceipt{{path, ""}}
	requireDialog(live)
	req.ExpectedRevisions[0].Revision = strings.Repeat("0", 64)
	if _, err := live.SaveDocument(req); !errors.Is(err, errDocumentChanged) {
		t.Fatal("forged revision accepted", err)
	}
	req.ExpectedRevisions[0].Revision = fd.Revision
	history := &App{}
	fromHistory, err := history.ReadFile(path)
	if err != nil || fromHistory.Revision != fd.Revision {
		t.Fatal("recent read failed", err)
	}
	requireDialog(history)
	if data, err := os.ReadFile(path); err != nil || string(data) != "first" {
		t.Fatalf("prior file changed: %q, %v", data, err)
	}
	if err := live.ClearTrustedFiles(); err != nil {
		t.Fatal(err)
	}
	if _, err := history.ReadFile(path); err == nil || len(readTrusted()) > 0 {
		t.Fatal("history survived clear")
	}
	if _, err := live.ReadFile(path); err != nil {
		t.Fatal("clear revoked an active native selection", err)
	}
	for _, content := range []string{"two", "three"} {
		req.Data = content
		saved, err := live.SaveDocument(req)
		if err != nil || saved.Path != path || saved.Revision == req.ExpectedRevisions[0].Revision {
			t.Fatalf("normal Ctrl+S failed: %+v %v", saved, err)
		}
		req.ExpectedRevisions[0] = saved
	}
	if raw, err := os.ReadFile(path); err != nil || string(raw) != "three" {
		t.Fatal("repeated save lost content")
	}
}

func TestChangedDocumentIdentity(t *testing.T) {
	for _, tc := range []string{"entry", "directory"} {
		t.Run(tc, func(t *testing.T) {
			root := isolatedCache(t)
			dir := filepath.Join(root, "documents")
			if err := os.Mkdir(dir, 0700); err != nil {
				t.Fatal(err)
			}
			p := filepath.Join(dir, "doc.chemdoc")
			write := func() {
				t.Helper()
				if err := os.WriteFile(p, []byte("same bytes"), 0600); err != nil {
					t.Fatal(err)
				}
			}
			write()
			app := &App{}
			fd, err := app.readUserFile(p, true)
			if err != nil {
				t.Fatal(err)
			}
			if tc == "directory" {
				if err := os.Rename(dir, dir+".old"); err != nil {
					t.Fatal(err)
				}
				if err := os.Mkdir(dir, 0700); err != nil {
					t.Fatal(err)
				}
			} else if err := os.Rename(p, p+".old"); err != nil {
				t.Fatal(err)
			}
			write()
			req := SaveRequest{Path: p, Data: "edited", ExpectedRevisions: []DocumentReceipt{{p, fd.Revision}}}
			if _, err := app.SaveDocument(req); !errors.Is(err, errDocumentChanged) {
				t.Fatal("identical bytes bypassed the original identity", err)
			}
			if _, err := app.ReadFile(p); err != nil {
				t.Fatal("recent read failed", err)
			}
			if _, err := app.SaveDocument(req); !errors.Is(err, errWindowNotReady) {
				t.Fatal("a background reread renewed the grant", err)
			}
			if raw, err := os.ReadFile(p); err != nil || string(raw) != "same bytes" {
				t.Fatal("replaced target modified")
			}
			app.grant(p)
			if _, err := app.ReadFile(p); err != nil {
				t.Fatal(err)
			}
			if _, err := app.SaveDocument(req); err != nil {
				t.Fatal("new native choice failed to renew access", err)
			}
		})
	}
}

func TestFileMetadataScope(t *testing.T) {
	root := isolatedCache(t)
	for _, path := range []string{`C:\a\doc.chemdoc`, `\\share\folder\doc.chemdoc`, `\\?\UNC\share\folder\doc.chemdoc`, `\\?\C:\a\文档.chemdoc`} {
		if absoluteFilePath(path) == "" {
			t.Errorf("normal volume rejected %q", path)
		}
	}
	for _, path := range []string{"", "doc.chemdoc", `C:doc.chemdoc`, `\doc.chemdoc`, `C:\a\doc:alt.chemdoc`, `\\.\C:\a\doc.chemdoc`,
		`\\?\GLOBALROOT\Device\device\doc.chemdoc`, `\\?\C:\a\b:alt.chemdoc`, `C:\a. \doc.chemdoc`, "C:\\a\x00\\doc.chemdoc", "C:\\" + strings.Repeat("a", maxHostPathBytes)} {
		if absoluteFilePath(path) != "" {
			t.Errorf("invalid path accepted: %.100q", path)
		}
	}
	p := filepath.Join(root, "known.chemdoc")
	if err := os.WriteFile(p, []byte("known"), 0600); err != nil {
		t.Fatal(err)
	}
	app := &App{}
	fd, err := app.readUserFile(p, true)
	if err != nil {
		t.Fatal(err)
	}
	for _, req := range []SaveRequest{
		{BlockedPaths: []string{`\\untrusted.invalid\docs\fake.chemdoc`}},
		{ExpectedRevisions: []DocumentReceipt{{"relative.chemdoc", fd.Revision}}},
		{ExpectedRevisions: []DocumentReceipt{{p, strings.Repeat("g", 64)}}},
		{BlockedPaths: make([]string, maxBlockedFiles+1)},
		{ExpectedRevisions: make([]DocumentReceipt, maxSeenFiles+1)},
		{Title: strings.Repeat("a", 4097)},
	} {
		req.Path, req.Data = p, "bad"
		if _, err := app.SaveDocument(req); !errors.Is(err, errSaveMetadata) {
			t.Errorf("untrusted metadata accepted: %v", err)
		}
	}
	if raw, err := os.ReadFile(p); err != nil || string(raw) != "known" {
		t.Fatal("bad metadata changed the original")
	}
	if err := os.Truncate(p, maxDocumentBytes+1); err != nil {
		t.Fatal(err)
	}
	if err := checkDocumentRevision(p, fd.Revision); !errors.Is(err, errDocumentChanged) {
		t.Fatal("oversized file not rejected", err)
	}
	trusted, err := trustedFile()
	if err != nil {
		t.Fatal(err)
	}
	legacy, _ := json.Marshal([]string{p, "relative.chemdoc", `C:\a\bad:stream.chemdoc`, filepath.Join(root, "other.exe")})
	if err := os.WriteFile(trusted, legacy, 0600); err != nil {
		t.Fatal(err)
	}
	if list := readTrusted(); len(list) != 1 || list[0] != p {
		t.Fatalf("unsafe historical grants: %q", list)
	}
}

func TestSessionReceiptAliases(t *testing.T) {
	root := isolatedCache(t)
	a, b := filepath.Join(root, "one.chemdoc"), filepath.Join(root, "other.chemdoc")
	if err := os.WriteFile(a, []byte("original"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Link(a, b); err != nil {
		t.Fatal(err)
	}
	app := &App{}
	if _, err := app.readUserFile(a, true); err != nil {
		t.Fatal(err)
	}
	app.grant(b)
	if matched := app.MatchOpenFile(b, []string{a}); matched != a {
		t.Fatal("hard-link alias was not associated with the original tab", matched)
	}
	fd, err := app.ReadFile(b)
	if err != nil {
		t.Fatal(err)
	}
	req := SaveRequest{Path: b, Data: "should not save", ExpectedRevisions: []DocumentReceipt{{b, fd.Revision}}, BlockedPaths: []string{a}}
	if _, err := app.SaveDocument(req); err == nil || !strings.Contains(err.Error(), "标签页") {
		t.Fatal("another open tab's alias was overwritten", err)
	}
	for _, p := range []string{a, b} {
		if raw, err := os.ReadFile(p); err != nil || string(raw) != "original" {
			t.Fatal("alias contents changed")
		}
	}
}
