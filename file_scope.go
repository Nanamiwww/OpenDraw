package main

import (
	"encoding/hex"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf8"
)

// The page currently has at most 32 tabs, each with an original and a
// current filename. Save As may retain older receipts belonging to one tab.
const (
	maxBlockedFiles  = 64
	maxSeenFiles     = 512
	maxFileMetadata  = 2 << 20
	maxHostPathBytes = 3 * 32767
)

var errSaveMetadata = pageErrorf("file.metadata", "保存路径或版本信息无效。请重新打开文件或另存为副本。")

// This is lexical only. No page-supplied path can probe the current
// directory, a drive's working directory or an alternate data stream.
func absoluteFilePath(path string) string {
	if path == "" || len(path) > maxHostPathBytes || !utf8.ValidString(path) ||
		strings.ContainsAny(path, "\x00\r\n") || !filepath.IsAbs(path) {
		return ""
	}
	p := filepath.Clean(path)
	vol := filepath.VolumeName(p)
	if !allowedFileVolume(vol) {
		return ""
	}
	rel := strings.TrimLeft(p[len(vol):], "/\\")
	if rel == "" || strings.ContainsRune(rel, ':') || !filepath.IsLocal(rel) {
		return ""
	}
	for _, part := range strings.Split(rel, string(filepath.Separator)) {
		if part == "" || strings.TrimRight(part, ". ") != part {
			return ""
		}
	}
	return p
}

// An observation belongs to this window only. It never comes from JSON or
// from the on-disk recent-file list. The entry key and open-file identity
// protect against both parent redirection and replacement with equal bytes.
type fileObservation struct {
	path, key, revision string
	info                os.FileInfo
	writable            bool
}

func (a *App) observeFile(target saveTarget, path, revision string, info os.FileInfo, chosen bool) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.observed == nil {
		a.observed = make(map[string]fileObservation)
	}
	fresh, granted := a.approved[path]
	writable := chosen || granted
	if granted {
		// A native drop or multi-selection authorizes the next successful
		// read even if a different file used to occupy its name.
		a.approved[path] = false
	}
	if old, ok := a.observed[path]; ok && !chosen && !fresh && (old.key != target.key || !os.SameFile(old.info, info)) {
		// A read of a different file at a familiar path cannot renew write access.
		writable = false
		delete(a.approved, path)
	}
	a.observed[path] = fileObservation{path, target.key, revision, info, writable && revision != ""}
}

// Use only the spellings the host actually delivered to the page. This
// prevents aliases in untrusted tab metadata from causing new disk access.
func (a *App) observation(path string) (fileObservation, bool) {
	g := absoluteFilePath(path)
	if g == "" {
		return fileObservation{}, false
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	v, ok := a.observed[g]
	return v, ok
}

func validateFileMetadata(req SaveRequest) bool {
	if len(req.BlockedPaths) > maxBlockedFiles || len(req.ExpectedRevisions) > maxSeenFiles ||
		len(req.Path) > maxHostPathBytes || len(req.DefaultName) > maxHostPathBytes || len(req.Title) > 4096 ||
		len(req.Filters) > 64 {
		return false
	}
	total := len(req.Path) + len(req.DefaultName) + len(req.Title)
	for _, p := range req.BlockedPaths {
		if len(p) > maxHostPathBytes {
			return false
		}
		total += len(p)
	}
	for _, seen := range req.ExpectedRevisions {
		if len(seen.Path) > maxHostPathBytes || len(seen.Revision) > 64 {
			return false
		}
		total += len(seen.Path) + len(seen.Revision)
	}
	for _, f := range req.Filters {
		if len(f.DisplayName) > 4096 || len(f.Pattern) > 4096 {
			return false
		}
		total += len(f.DisplayName) + len(f.Pattern)
	}
	return total <= maxFileMetadata
}

// Resolve only known host observations, not arbitrary paths supplied as
// hints. A missing revision is never sufficient for an unattended save.
func (a *App) checkedMetadata(req *SaveRequest) (map[string]fileObservation, error) {
	if !validateFileMetadata(*req) {
		return nil, errSaveMetadata
	}
	known := make(map[string]fileObservation)
	blocked := make([]string, 0, len(req.BlockedPaths))
	for _, p := range req.BlockedPaths {
		v, ok := a.observation(p)
		if !ok {
			return nil, errSaveMetadata
		}
		blocked = append(blocked, v.path)
		known[v.path] = v
	}
	seen := make([]DocumentReceipt, 0, len(req.ExpectedRevisions))
	for _, r := range req.ExpectedRevisions {
		v, ok := a.observation(r.Path)
		if !ok || v.revision == "" {
			return nil, errSaveMetadata
		}
		if r.Revision == "" {
			continue
		}
		if _, err := hex.DecodeString(r.Revision); err != nil || len(r.Revision) != 64 {
			return nil, errSaveMetadata
		}
		seen = append(seen, DocumentReceipt{v.path, r.Revision})
		known[v.path] = v
	}
	req.BlockedPaths = blocked
	req.ExpectedRevisions = seen
	return known, nil
}

// Only the final native target is looked up. Host-issued observations supply
// directory-entry keys and handle identities for all other tabs, including
// aliases on drives or shares that have since been removed or redirected.
func (v fileObservation) matches(target saveTarget, current os.FileInfo) bool {
	return v.path == target.path || v.key == target.key ||
		v.info != nil && current != nil && current.Mode().IsRegular() && os.SameFile(v.info, current)
}

func (a *App) silentObservation(req SaveRequest) (*fileObservation, error) {
	if saveFormat(req.Path) != ".chemdoc" || req.DefaultName != "" && saveFormat(req.DefaultName) != ".chemdoc" {
		return nil, nil
	}
	v, ok := a.observation(req.Path)
	if !ok || !v.writable {
		return nil, nil
	}
	for _, seen := range req.ExpectedRevisions {
		if seen.Path != v.path {
			continue
		}
		if seen.Revision != v.revision {
			return nil, errDocumentChanged
		}
		return &v, nil
	}
	return nil, nil
}

func unchangedFile(expected, current os.FileInfo) bool {
	return expected != nil && current != nil && current.Mode().IsRegular() && os.SameFile(expected, current) &&
		current.Size() == expected.Size() && current.ModTime().Equal(expected.ModTime())
}
