package main

import (
	"bytes"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

func lockDocumentTarget(path string) (func(), error) {
	target, err := resolveSaveTarget(path)
	if err != nil {
		return nil, err
	}
	return target.lock()
}

func TestNativeSaveTargetFormat(t *testing.T) {
	dir := t.TempDir()
	for _, tc := range []struct {
		picked, suggested, want string
		appended                bool
	}{
		{"draft", "name.chemdoc", "draft.chemdoc", true},
		{"draft.CHEMDOC", "name.chemdoc", "draft.CHEMDOC", false},
		{"draft.sd", "name.sdf", "draft.sd", false},
		{"reaction", "name.rxn", "reaction.rxn", true},
		{"reaction.RXN", "name.rxn", "reaction.RXN", false},
		{"reaction.sdf", "name.rxn", "", false},
		{"reaction.rxn", "name.chemdoc", "", false},
		{"draft.smiles", "name.smi", "draft.smiles", false},
		{"draft.png", "name.chemdoc", "", false},
		{"draft.mol", "name.sdf", "", false},
		{"draft.chemdoc:stream", "name.chemdoc", "", false},
		{"draft", "name.exe", "", false},
	} {
		t.Run(tc.picked+"-"+tc.suggested, func(t *testing.T) {
			path, appended, err := dialogSaveTarget(filepath.Join(dir, tc.picked), tc.suggested)
			if tc.want == "" {
				if err == nil || path != "" {
					t.Fatalf("incompatible name accepted: %q, %v", path, err)
				}
				return
			}
			if err != nil || filepath.Base(path) != tc.want || appended != tc.appended {
				t.Fatal(path, appended, err)
			}
		})
	}
}

func TestDialogBeforeWindowReady(t *testing.T) {
	app := &App{}
	_, one := app.OpenFile("打开", nil)
	_, many := app.OpenFiles("打开", nil)
	_, native := app.SaveDocument(SaveRequest{})
	_, export := app.SaveFile(SaveRequest{DefaultName: "draft.svg"})
	for _, err := range []error{one, many, native, export} {
		if !errors.Is(err, errWindowNotReady) {
			t.Fatalf("missing window context: %v", err)
		}
	}
	if _, err := app.SaveDocument(SaveRequest{DefaultName: "draft.mol"}); err == nil || errors.Is(err, errWindowNotReady) {
		t.Fatalf("wrong native format was sent to dialog: %v", err)
	}
}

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
	// Atomic replacement affects only this directory entry. A distinct hard
	// link remains on the old inode and retains its bytes.
	req.ExpectedRevisions = []DocumentReceipt{{original, doc.Revision}}
	if _, err := app.commitSave(alias, req); err != nil {
		t.Fatal(err)
	}
	if got, err := os.ReadFile(original); err != nil || string(got) != "initial" {
		t.Fatalf("replacing a hard link changed the other entry: %q, %v", got, err)
	}
}

func extendedSavePath(path string) string {
	if strings.HasPrefix(path, `\\`) {
		return `\\?\UNC\` + path[2:]
	}
	return `\\?\` + path
}

func TestDeletedSaveAsAliases(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	original := filepath.Join(dir, "Sample-文档.chemdoc")
	if err := os.WriteFile(original, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	seen, err := readFileData(original)
	if err != nil {
		t.Fatal(err)
	}
	names := []string{extendedSavePath(original)}
	caseAlias := filepath.Join(dir, "sAMPLE-文档.chemdoc")
	if blockedDocumentSave(original, []string{caseAlias}) {
		names = append(names, caseAlias)
	}
	linked := filepath.Join(t.TempDir(), "linked-directory")
	if err := os.Symlink(dir, linked); err == nil {
		names = append(names, filepath.Join(linked, filepath.Base(original)))
	} else {
		t.Log("directory symlink unavailable:", err)
	}
	if err := os.Remove(original); err != nil {
		t.Fatal(err)
	}
	req := SaveRequest{Data: "changed", ExpectedRevisions: []DocumentReceipt{{original, seen.Revision}}}
	for _, path := range names {
		if _, err := (&App{}).commitSave(path, req); !errors.Is(err, errDocumentChanged) {
			t.Fatalf("alias of deleted destination %q was accepted: %v", path, err)
		}
	}
	if _, err := os.Stat(original); !os.IsNotExist(err) {
		t.Fatal("deleted original was recreated", err)
	}
}

func TestSaveRevisionThroughAlternateExtension(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	original := filepath.Join(dir, "long document filename.chemdoc")
	if err := os.WriteFile(original, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	seen, err := readFileData(original)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(original, []byte("external change"), 0600); err != nil {
		t.Fatal(err)
	}
	link := filepath.Join(dir, "another-extension.chem")
	if err := os.Link(original, link); err != nil {
		t.Fatal(err)
	}
	names := []string{link}
	for _, suffix := range []string{".", " "} {
		if blockedDocumentSave(original, []string{original + suffix}) {
			names = append(names, original+suffix)
		}
	}
	p, err := windows.UTF16PtrFromString(original)
	if err != nil {
		t.Fatal(err)
	}
	short := make([]uint16, len(original)+1)
	if n, err := windows.GetShortPathName(p, &short[0], uint32(len(short))); err == nil && n < uint32(len(short)) {
		alias := windows.UTF16ToString(short[:n])
		if !strings.EqualFold(filepath.Ext(alias), ".chemdoc") {
			names = append(names, alias)
		}
	}
	req := SaveRequest{Data: "changed", ExpectedRevisions: []DocumentReceipt{{original, seen.Revision}}}
	for _, path := range names {
		if path != link && !sameSaveEntry(original, path) {
			t.Fatalf("alias %q got a different entry lock", filepath.Base(path))
		}
		if _, err := (&App{}).commitSave(path, req); !errors.Is(err, errDocumentChanged) {
			t.Fatalf("stale revision accepted through %q: %v", filepath.Base(path), err)
		}
		t.Logf("protected %q", filepath.Base(path))
	}
	// A valid save to the existing 8.3 entry must keep its long document name.
	if alias := names[len(names)-1]; strings.EqualFold(filepath.Ext(alias), ".CHE") {
		current, err := readFileData(original)
		if err != nil {
			t.Fatal(err)
		}
		req.ExpectedRevisions[0].Revision = current.Revision
		chosen, appended, err := dialogSaveTarget(alias, "draft.chemdoc")
		if err != nil || appended || !strings.EqualFold(filepath.Base(chosen), filepath.Base(original)) {
			t.Fatalf("dialog appended an extension to an existing short alias: %q, %v", chosen, err)
		}
		if _, err := (&App{}).commitSave(alias, req); err != nil {
			t.Fatal("save to current 8.3 alias", err)
		}
		if got, err := os.ReadFile(original); err != nil || string(got) != req.Data {
			t.Fatalf("8.3 save lost the long document name: %v", err)
		}
	}
}

func TestDistinctCaseSensitiveSaveEntries(t *testing.T) {
	dir := t.TempDir()
	p, err := windows.UTF16PtrFromString(dir)
	if err != nil {
		t.Fatal(err)
	}
	h, err := windows.CreateFile(p, windows.FILE_WRITE_ATTRIBUTES, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_BACKUP_SEMANTICS, 0)
	if err != nil {
		t.Fatal(err)
	}
	on := uint32(1)
	err = windows.SetFileInformationByHandle(h, windows.FileCaseSensitiveInfo, (*byte)(unsafe.Pointer(&on)), uint32(unsafe.Sizeof(on)))
	windows.CloseHandle(h)
	if err != nil {
		t.Skip("per-directory case sensitivity unavailable:", err)
	}
	a, b := filepath.Join(dir, "Tab.chemdoc"), filepath.Join(dir, "tab.chemdoc")
	if sameSaveEntry(a, b) || blockedDocumentSave(a, []string{b}) {
		t.Fatal("two different missing entries in a case-sensitive directory were conflated")
	}
	for _, path := range []string{a, b} {
		if err := os.WriteFile(path, []byte(path), 0600); err != nil {
			t.Fatal(err)
		}
	}
	if sameSaveEntry(a, b) || blockedDocumentSave(a, []string{b}) {
		t.Fatal("two existing case-sensitive files were conflated")
	}
}

// Two actual Windows processes open the same revision before either saves.
func TestDocumentRevisionProcesses(t *testing.T) {
	if worker := os.Getenv("OPENDRAW_REVISION_WORKER"); worker != "" {
		dir := os.Getenv("OPENDRAW_REVISION_DIR")
		path := filepath.Join(dir, "shared.chemdoc")
		if worker == "b" {
			path = extendedSavePath(path)
		}
		a := &App{startupPath: path}
		fd, err := a.GetStartupFile()
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, worker+".ready"), nil, 0600); err != nil {
			t.Fatal(err)
		}
		waitForRevisionTestFile(t, filepath.Join(dir, "start"))
		if err := os.WriteFile(filepath.Join(dir, worker+".attempting"), nil, 0600); err != nil {
			t.Fatal(err)
		}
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
	func() {
		unlock, err := lockDocumentTarget(path)
		if err != nil {
			t.Fatal(err)
		}
		defer unlock()
		if err := os.WriteFile(filepath.Join(dir, "start"), nil, 0600); err != nil {
			t.Fatal(err)
		}
		for _, id := range []string{"a", "b"} {
			waitForRevisionTestFile(t, filepath.Join(dir, id+".attempting"))
		}
		time.Sleep(200 * time.Millisecond)
		for _, id := range []string{"a", "b"} {
			if _, err := os.Stat(filepath.Join(dir, id+".result")); !os.IsNotExist(err) {
				t.Fatalf("process %s bypassed the held target lock: %v", id, err)
			}
		}
	}()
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
