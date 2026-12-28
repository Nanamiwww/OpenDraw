package main

import (
	"crypto/rand"
	"os"
	"slices"
)

// The picker may be used just to insert a drawing. It must not change
// approved, observed or recent files until the user chooses to open it.
// Keep only the identity and digest, never a second copy of the document.
type importSelection struct {
	id, path, key, digest string
	info                  os.FileInfo
}

func (a *App) stageImport(target saveTarget, fd *FileData) string {
	pick := importSelection{rand.Text(), fd.Path, target.key, fd.digest, fd.source}
	a.mu.Lock()
	defer a.mu.Unlock()
	// Ordinarily there is one modal. Bound abandoned or overlapping requests
	// even if the page goes away before it can dismiss them.
	if len(a.imports) >= 16 {
		a.imports = slices.Delete(a.imports, 0, 1)
	}
	a.imports = append(a.imports, pick)
	return pick.id
}

func (a *App) takeImport(id string) (importSelection, bool) {
	a.mu.Lock()
	defer a.mu.Unlock()
	for i, pick := range a.imports {
		if pick.id == id {
			a.imports = slices.Delete(a.imports, i, i+1)
			return pick, true
		}
	}
	return importSelection{}, false
}

// DismissImport is idempotent, including after a successful confirmation.
func (a *App) DismissImport(id string) { a.takeImport(id) }

type ImportReceipt struct {
	Existing string // activate this open tab without changing its observation
	Path     string
	Revision string
}

// ConfirmImport consumes exactly one native selection. The caller cannot
// substitute a path, an alias, a guessed digest or another window's token.
// The original bytes are already on the page. Recheck the file itself
// while holding the same directory and per-entry protection as a save.
func (a *App) ConfirmImport(id, path string, open []string) (ImportReceipt, error) {
	pick, ok := a.takeImport(id)
	req := SaveRequest{Path: path, BlockedPaths: open}
	if !ok || pick.path != path || !validateFileMetadata(req) {
		return ImportReceipt{}, errSaveMetadata
	}
	unpin, err := holdFileParents(pick.path)
	if err != nil {
		return ImportReceipt{}, errDocumentChanged
	}
	defer unpin()
	target, err := resolveSaveTarget(pick.path)
	if err != nil || target.key != pick.key {
		return ImportReceipt{}, errDocumentChanged
	}
	unlock, err := target.lock()
	if err != nil {
		return ImportReceipt{}, err
	}
	defer unlock()
	if err := checkDocumentRevision(pick.path, pick.digest, pick.info); err != nil {
		return ImportReceipt{}, errDocumentChanged
	}
	r, err := a.acceptImport(pick, target, open)
	if err == nil && r.Path != "" {
		rememberTrusted(r.Path)
	}
	return r, err
}

func (a *App) acceptImport(pick importSelection, target saveTarget, open []string) (ImportReceipt, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	// Consult only host-observed metadata. In particular a hard link, case
	// variant or previous spelling of an open document must not renew it.
	var match string
	for _, p := range open {
		v, ok := a.observed[p]
		if !ok {
			return ImportReceipt{}, errSaveMetadata
		}
		if match == "" && v.matches(target, pick.info) {
			match = p
		}
	}
	if match != "" {
		return ImportReceipt{Existing: match}, nil
	}
	// Even a missing tab hint must never let an earlier equal-byte receipt
	// authorize a replacement. An explicit native reopen is still available.
	if old, ok := a.observed[pick.path]; ok && old.writable && old.revision == pick.digest &&
		(old.key != pick.key || !os.SameFile(old.info, pick.info)) {
		return ImportReceipt{}, errDocumentChanged
	}
	r := ImportReceipt{Path: pick.path}
	if saveFormat(r.Path) == ".chemdoc" {
		r.Revision = pick.digest
	}
	if a.approved == nil {
		a.approved = make(map[string]bool)
	}
	if a.observed == nil {
		a.observed = make(map[string]fileObservation)
	}
	a.approved[r.Path] = false // the selection was already read and consumed
	a.observed[r.Path] = fileObservation{r.Path, pick.key, r.Revision, pick.info, r.Revision != ""}
	return r, nil
}
