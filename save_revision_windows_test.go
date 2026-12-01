package main

import (
	"bytes"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"testing"
	"time"
)

func TestDocumentRevisions(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	path := filepath.Join(dir, "shared.chemdoc")
	if err := os.WriteFile(path, []byte("\xef\xbb\xbf{}"), 0600); err != nil {
		t.Fatal(err)
	}
	a := &App{startupPath: path}
	first, err := a.GetStartupFile()
	if err != nil || first.Text != "{}" || first.Revision == "" {
		t.Fatal(first, err)
	}
	req := SaveRequest{Path: path, ExpectedRevisions: []DocumentReceipt{{path, first.Revision}}, Data: "first edit"}
	saved, err := a.SaveDocument(req)
	if err != nil || saved.Path != path || saved.Revision == first.Revision {
		t.Fatal(saved, err)
	}
	req.ExpectedRevisions[0].Revision, req.Data = saved.Revision, "second edit"
	saved, err = a.SaveDocument(req)
	if err != nil {
		t.Fatal(err)
	}
	read, err := a.ReadFile(path)
	if err != nil || read.Revision != saved.Revision || read.Text != req.Data {
		t.Fatal(read, err)
	}
	req.ExpectedRevisions[0].Revision = saved.Revision
	if err := os.WriteFile(path, []byte("outside edit"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := a.SaveDocument(req); !errors.Is(err, errDocumentChanged) {
		t.Fatal("external edit was not detected", err)
	}
	if b, err := os.ReadFile(path); err != nil || string(b) != "outside edit" {
		t.Fatal("external edit lost", err)
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if _, err := a.SaveDocument(req); !errors.Is(err, errDocumentChanged) {
		t.Fatal("deleted document was not detected", err)
	}
}

// Exercise the final target supplied by a Save As dialog. A generic overwrite
// prompt does not ensure that the originating window saw the latest revision.
func TestSaveAsChecksFinalDestination(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	original := filepath.Join(dir, "original.chemdoc")
	if err := os.WriteFile(original, []byte("initial"), 0600); err != nil {
		t.Fatal(err)
	}
	app := &App{startupPath: original}
	doc, err := app.GetStartupFile()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(original, []byte("another writer"), 0600); err != nil {
		t.Fatal(err)
	}
	alias := filepath.Join(dir, "alias.chemdoc")
	if err := os.Link(original, alias); err != nil {
		t.Fatal(err)
	}
	req := SaveRequest{ExpectedRevisions: []DocumentReceipt{{doc.Path, doc.Revision}}, Data: "local edits"}
	for _, target := range []string{original, alias} {
		if _, err := app.commitSave(target, req); !errors.Is(err, errDocumentChanged) {
			t.Fatal("stale Save As target was accepted", target, err)
		}
		if b, err := os.ReadFile(target); err != nil || string(b) != "another writer" {
			t.Fatal("Save As lost another writer's revision", target, err)
		}
	}
	newPath := filepath.Join(dir, "copy.chemdoc")
	// Seeing this backing file again via an alias supersedes its earlier
	// revision. Reinstating older bytes externally is also a conflicting edit.
	seen, err := readFileData(alias)
	if err != nil {
		t.Fatal(err)
	}
	req.ExpectedRevisions = append([]DocumentReceipt{{alias, seen.Revision}}, req.ExpectedRevisions...)
	if err := os.WriteFile(original, []byte("initial"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := app.commitSave(original, req); !errors.Is(err, errDocumentChanged) {
		t.Fatal("older alias revision masked an external revert", err)
	}
	other := filepath.Join(dir, "explicit-overwrite.chemdoc")
	if err := os.WriteFile(other, []byte("other file"), 0600); err != nil {
		t.Fatal(err)
	}
	for _, target := range []string{newPath, other} {
		if _, err := app.commitSave(target, req); err != nil {
			t.Fatal("Save As to an independent destination", err)
		}
		if b, err := os.ReadFile(target); err != nil || string(b) != req.Data {
			t.Fatal(target, err)
		}
	}
}

// Two actual Windows processes open the same revision before either saves.
func TestDocumentRevisionProcesses(t *testing.T) {
	if worker := os.Getenv("OPENDRAW_REVISION_WORKER"); worker != "" {
		dir := os.Getenv("OPENDRAW_REVISION_DIR")
		path := filepath.Join(dir, "shared.chemdoc")
		a := &App{startupPath: path}
		fd, err := a.GetStartupFile()
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, worker+".ready"), nil, 0600); err != nil {
			t.Fatal(err)
		}
		waitForRevisionTestFile(t, filepath.Join(dir, "start"))
		_, err = a.SaveDocument(SaveRequest{Path: path, ExpectedRevisions: []DocumentReceipt{{path, fd.Revision}}, Data: worker})
		outcome := "saved"
		if errors.Is(err, errDocumentChanged) {
			outcome = "conflict"
		} else if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, worker+".result"), []byte(outcome), 0600); err != nil {
			t.Fatal(err)
		}
		return
	}
	dir := t.TempDir()
	path := filepath.Join(dir, "shared.chemdoc")
	if err := os.WriteFile(path, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	var cmds []*exec.Cmd
	for _, id := range []string{"a", "b"} {
		cmd := exec.Command(os.Args[0], "-test.run=^TestDocumentRevisionProcesses$")
		cmd.Env = append(os.Environ(), "OPENDRAW_REVISION_DIR="+dir, "OPENDRAW_REVISION_WORKER="+id, "LOCALAPPDATA="+filepath.Join(dir, id))
		cmd.Stdout = new(bytes.Buffer)
		cmd.Stderr = cmd.Stdout
		if err := cmd.Start(); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = cmd.Process.Kill() })
		cmds = append(cmds, cmd)
		waitForRevisionTestFile(t, filepath.Join(dir, id+".ready"))
	}
	if err := os.WriteFile(filepath.Join(dir, "start"), nil, 0600); err != nil {
		t.Fatal(err)
	}
	for _, cmd := range cmds {
		if err := cmd.Wait(); err != nil {
			t.Fatal(err, cmd.Stdout)
		}
	}
	content, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var results []string
	for _, id := range []string{"a", "b"} {
		r, err := os.ReadFile(filepath.Join(dir, id+".result"))
		if err != nil || (string(r) == "saved") != (string(content) == id) {
			t.Fatal("file differs from successful writer", id, string(content), err)
		}
		results = append(results, string(r))
	}
	slices.Sort(results)
	if !slices.Equal(results, []string{"conflict", "saved"}) {
		t.Fatal(results)
	}
}

func waitForRevisionTestFile(t *testing.T, path string) {
	t.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for time.Now().Before(deadline) {
		if _, err := os.Stat(path); err == nil {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("timed out", filepath.Base(path))
}
