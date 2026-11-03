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

// Which documents may be saved back silently (Ctrl+S without a dialog).
//
// Only a path the user chose is granted: one picked in an open or save
// dialog, the file Windows started the program with (double-click, Open
// with…), or a file dropped on the window. Reading a file the page asks for
// (a recent file, a dropped path) grants nothing by itself, so a script that
// got into the page could read structure files but not overwrite documents
// the user never chose.
//
// Granted .chemdoc paths are also kept in %LOCALAPPDATA%\StructureStudio\
// trusted-files.json, so that a document from the recent-files list can still
// be saved with Ctrl+S after a restart. The list is read from disk each time
// (several OpenDraw windows share it) and a document saved again moves to its
// front, so one in daily use is not pushed out by newer ones.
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
	b, err := os.ReadFile(f)
	if err != nil || len(b) > 1<<20 {
		return nil
	}
	var list []string
	if json.Unmarshal(b, &list) != nil {
		return nil
	}
	out := list[:0]
	for _, p := range list {
		if p != "" && filepath.IsAbs(p) && len(out) < trustedMax {
			out = append(out, p)
		}
	}
	return out
}

// rememberTrusted puts p at the front of the list on disk.
func rememberTrusted(p string) {
	trustedMu.Lock()
	defer trustedMu.Unlock()
	list := []string{p}
	for _, q := range readTrusted() {
		if q != p && len(list) < trustedMax {
			list = append(list, q)
		}
	}
	f, err := trustedFile()
	if err != nil {
		return
	}
	b, err := json.Marshal(list)
	if err != nil || os.MkdirAll(filepath.Dir(f), 0o700) != nil {
		return
	}
	tmp := f + ".tmp"
	if os.WriteFile(tmp, b, 0o600) == nil {
		if renameRetry(tmp, f) != nil {
			_ = os.Remove(tmp)
		}
	}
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
	return filepath.Clean(abs)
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
	if g == "" {
		return
	}
	a.mu.Lock()
	if a.approved == nil {
		a.approved = map[string]bool{}
	}
	a.approved[g] = true
	a.mu.Unlock()
	if strings.EqualFold(filepath.Ext(g), ".chemdoc") {
		rememberTrusted(g)
	}
}

// may be saved back without a dialog
func (a *App) isApproved(p string) bool {
	g := grantPath(p)
	if g == "" {
		return false
	}
	a.mu.Lock()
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
		for _, p := range droppedPaths(data) {
			a.grant(p)
		}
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
		if p != "" && filepath.IsAbs(p) && !strings.ContainsAny(p, "\r\n") {
			out = append(out, p)
		}
	}
	return out
}
