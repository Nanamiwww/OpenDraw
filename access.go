package main

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// Only native file choices (dialog, startup argument and drop) grant access.
// Remember readable formats across restarts for the recent-files menu.
// This list never grants a silent save. See file_scope.go for that proof.
//
// Paths are compared as written (absolute, cleaned); one that differs only in
// letter case counts only when it is the very same file (os.SameFile), since
// Go's case folding is not the file system's.

const trustedMax = 100

var trustedMu sync.Mutex // one writer at a time (within this process)

func trustedFile() (string, error) {
	base, err := os.UserCacheDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(base, "StructureStudio", "trusted-files.json"), nil
}

func readTrusted() []string {
	f, err := trustedFile()
	if err != nil {
		return nil
	}
	unpin, err := holdFileParents(f)
	if err != nil {
		return nil
	}
	defer unpin()
	b, err := readRegularBounded(f, 1<<20, nil)
	if err != nil {
		return nil
	}
	var list []string
	if json.Unmarshal(b, &list) != nil {
		return nil
	}
	out := list[:0]
	for _, p := range list {
		if g := absoluteFilePath(p); g != "" && readableExt[strings.ToLower(filepath.Ext(g))] && len(out) < trustedMax {
			out = append(out, g)
		}
	}
	return out
}

// rememberTrusted puts p at the front of the list on disk.
func rememberTrusted(p string) {
	_ = changeTrusted(p)
}

// ClearTrustedFiles revokes historical reads without changing an open
// tab's current-session grants or making any change to its backing file.
func (a *App) ClearTrustedFiles() error { return changeTrusted("") }

func changeTrusted(p string) error {
	trustedMu.Lock()
	defer trustedMu.Unlock()
	f, err := trustedFile()
	if err != nil {
		return err
	}
	if err := ensureLocalCacheDir(filepath.Dir(f)); err != nil {
		return err
	}
	unpin, err := holdFileParents(f)
	if err != nil {
		return err
	}
	defer unpin()
	if p != "" && (absoluteFilePath(p) == "" || !readableExt[strings.ToLower(filepath.Ext(p))]) {
		return errSaveMetadata
	}
	target, err := resolveSaveTarget(f)
	if err != nil {
		return err
	}
	release, err := lockSaveKey("trusted-files:" + target.key)
	if err != nil {
		return err
	}
	defer release()
	if p == "" {
		return writeReplace(f, []byte("[]"))
	}
	list := []string{p}
	for _, q := range readTrusted() {
		if q != p && len(list) < trustedMax {
			list = append(list, q)
		}
	}
	b, err := json.Marshal(list)
	if err != nil {
		return err
	}
	for len(b) > 1<<20 && len(list) > 1 {
		list = list[:len(list)-1]
		b, err = json.Marshal(list)
		if err != nil {
			return err
		}
	}
	return writeReplace(f, b)
}

// grantPath: the form a path is granted and compared in ("" if unusable).
func grantPath(p string) string {
	if p == "" {
		return ""
	}
	abs, err := filepath.Abs(p)
	if err != nil {
		return ""
	}
	return absoluteFilePath(abs)
}

// sameGrantedPath: q is p, or (differing in letter case only) the very same file.
func sameGrantedPath(p, q string) bool {
	if p == q {
		return true
	}
	if !strings.EqualFold(p, q) {
		return false
	}
	a, err1 := os.Stat(p)
	b, err2 := os.Stat(q)
	return err1 == nil && err2 == nil && os.SameFile(a, b)
}

// grant: the user chose this file (dialog, start-up argument, drop).
func (a *App) grant(p string) {
	g := grantPath(p)
	if g == "" || !readableExt[strings.ToLower(filepath.Ext(g))] {
		return
	}
	a.mu.Lock()
	if a.approved == nil {
		a.approved = map[string]bool{}
	}
	a.approved[g] = true
	a.mu.Unlock()
	rememberTrusted(g)
}

// May be read by absolute path. This result is never a write capability.
func (a *App) isApproved(p string) bool {
	g := absoluteFilePath(p)
	if g == "" {
		return false
	}
	a.mu.Lock()
	if _, ok := a.approved[g]; ok {
		a.mu.Unlock()
		return true
	}
	var mine []string
	for q := range a.approved {
		mine = append(mine, q)
	}
	a.mu.Unlock()
	for _, q := range append(mine, readTrusted()...) {
		if sameGrantedPath(q, g) {
			return true
		}
	}
	return false
}

// watchDrops grants the files the user drops on the window. A genuine drop
// comes from the WebView's native drop message, which the host turns into
// Go values (int coordinates, []string paths; the vendored Wails checks that
// message, see drop_message.go there); an event of the same name sent from
// page script arrives decoded from JSON (float64, []interface{}) and is
// ignored, so the page cannot grant itself a path.
func (a *App) watchDrops(ctx context.Context) {
	runtime.EventsOn(ctx, "wails:file-drop", func(data ...interface{}) {
		paths := droppedPaths(data)
		if len(paths) == 0 {
			return
		}
		for _, p := range paths {
			a.grant(p)
		}
		// Wails runs backend event listeners asynchronously. Announce the drop
		// to the page only after all grants are available to its first read.
		runtime.EventsEmit(ctx, "opendraw:files-chosen", data[0], data[1], paths)
	})
}

// the paths of a genuine drop event (see watchDrops), else none
func droppedPaths(data []interface{}) []string {
	if len(data) != 3 {
		return nil
	}
	if _, ok := data[0].(int); !ok {
		return nil
	}
	if _, ok := data[1].(int); !ok {
		return nil
	}
	paths, ok := data[2].([]string)
	if !ok {
		return nil
	}
	out := make([]string, 0, len(paths))
	for _, p := range paths {
		if g := absoluteFilePath(p); g != "" && readableExt[strings.ToLower(filepath.Ext(g))] {
			out = append(out, g)
		}
	}
	return out
}
