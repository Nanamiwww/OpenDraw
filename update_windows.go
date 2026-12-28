package main

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
	"opendraw/internal/distribution"
)

type UpdateInfo struct {
	Scope   string
	Current string
	Latest  string
	Edition string
	Status  string
	Size    int64
}

type updateSession struct {
	mu         sync.Mutex
	dir        string
	source     distribution.Source
	cancel     context.CancelFunc
	generation uint64
	closed     bool
	pending    *distribution.Pending
}

// Keep the whole package at a stable path for file associations and OLE.
// Browser content can never supply a path, executable, URL or signing key.
func (a *App) holdProgram() func() {
	exe, err := os.Executable()
	if err != nil || !strings.EqualFold(filepath.Base(exe), "OpenDraw.exe") {
		return func() {}
	}
	release, err := distribution.Hold(exe)
	if err != nil {
		return func() {}
	}
	a.updates.dir = filepath.Dir(exe)
	return release
}

func updateFailure(err error) string {
	switch {
	case errors.Is(err, distribution.ErrRestore):
		return "restore"
	case errors.Is(err, distribution.ErrInvalid):
		return "invalid"
	case errors.Is(err, distribution.ErrChanged):
		return "changed"
	case errors.Is(err, distribution.ErrLocal):
		return "local"
	case errors.Is(err, distribution.ErrBusy):
		return "busy"
	case errors.Is(err, distribution.ErrAsset):
		return "assets"
	default:
		return "offline"
	}
}

// Use the same explicit environment / Windows manual proxy policy as
// other desktop requests. Keep redirects, signatures and URL eligibility
// in distribution.Source. No proxy URL or credential enters the UI/log.
func desktopUpdateSource(s distribution.Source, proxy func(*http.Request) (*url.URL, error)) (distribution.Source, func()) {
	if s.Transport != nil {
		return s, func() {}
	}
	tr := http.DefaultTransport.(*http.Transport).Clone()
	tr.Proxy = proxy
	tr.ResponseHeaderTimeout = 20 * time.Second
	tr.DisableCompression = true
	s.Transport = tr
	return s, tr.CloseIdleConnections
}

func (a *App) recordInstallFailure(err error) {
	if err != nil {
		_ = a.LogError("[update.install." + updateFailure(err) + "]")
	}
}
func (a *App) UpdateStatus() UpdateInfo {
	s := &a.updates
	s.mu.Lock()
	defer s.mu.Unlock()
	r := UpdateInfo{Current: AppVersion, Status: "manual"}
	if a.embedded || s.dir == "" {
		return r
	}
	// Per-installation local preference key. Never part of a request.
	r.Scope = fmt.Sprintf("%x", sha256.Sum256([]byte(strings.ToLower(s.dir))))[:24]
	if p, e := distribution.Local(s.dir, AppVersion, distribution.PublicKey(), false); e == nil {
		r.Edition = p.Edition
		r.Status = "idle"
	}
	if p := s.pending; p != nil {
		r.Status = "ready"
		r.Latest = p.Version
		r.Size = p.Size
	}
	return r
}
func (a *App) CheckUpdate() UpdateInfo { return a.update(false, "") }
func (a *App) PrepareUpdate(version string) UpdateInfo {
	if !distribution.Newer(version, AppVersion) {
		return UpdateInfo{Status: "invalid", Current: AppVersion}
	}
	return a.update(true, version)
}
func (a *App) update(download bool, expected string) (result UpdateInfo) {
	result = UpdateInfo{Current: AppVersion, Status: "unavailable"}
	if a.embedded {
		return
	}
	s := &a.updates
	s.mu.Lock()
	if s.closed {
		s.mu.Unlock()
		return
	}
	if s.cancel != nil {
		result.Status = "working"
		s.mu.Unlock()
		return
	}
	if s.pending != nil {
		result.Status = "ready"
		result.Latest = s.pending.Version
		result.Edition = s.pending.Edition
		result.Size = s.pending.Size
		s.mu.Unlock()
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Minute)
	s.cancel = cancel
	s.generation++
	generation, dir := s.generation, s.dir
	s.mu.Unlock()
	var pending *distribution.Pending
	defer func() {
		s.mu.Lock()
		if generation != s.generation || s.closed || ctx.Err() != nil {
			pending.Close()
			if generation != s.generation || s.closed {
				result.Status = "cancelled"
			} else {
				result.Status = "offline"
			}
		} else if pending != nil {
			s.pending = pending
		}
		s.cancel = nil
		s.mu.Unlock()
		cancel()
	}()
	source, done := desktopUpdateSource(s.source, systemProxy)
	defer done()
	release, err := source.Latest(ctx)
	if err != nil {
		result.Status = updateFailure(err)
		return
	}
	result.Latest = release.Version()
	key := distribution.PublicKey()
	pkg, localErr := distribution.Local(dir, AppVersion, key, false)
	if localErr == nil {
		result.Edition = pkg.Edition
	}
	if !distribution.Newer(result.Latest, AppVersion) {
		result.Status = "current"
		return
	}
	if localErr != nil {
		result.Status = "manual"
		return
	}
	asset, _, found := release.Required(result.Edition)
	if !found {
		result.Status = "assets"
		return
	}
	result.Status = "available"
	result.Size = asset.Size
	if !download || result.Latest != expected {
		return
	}
	if _, err = distribution.Local(dir, AppVersion, key, true); err != nil {
		result.Status = updateFailure(err)
		return
	}
	pending, err = source.Download(ctx, release, AppVersion, result.Edition, key)
	if err != nil {
		result.Status = updateFailure(err)
		return
	}
	result.Status = "ready"
	return
}

// No active download ever implies that it is safe to quit the editor.
func (a *App) CancelUpdate() {
	s := &a.updates
	s.mu.Lock()
	defer s.mu.Unlock()
	s.generation++
	if s.cancel != nil {
		s.cancel()
	}
	s.pending.Close()
	s.pending = nil
}
func (a *App) OpenReleases() {
	if ctx := a.windowContext(); ctx != nil && !a.embedded {
		runtime.BrowserOpenURL(ctx, distribution.Releases)
	}
}

// Invoked only after the Wails message loop and shutdown hooks have returned.
// The ordinary tab close flow has already committed fields, prompted for all
// unsaved documents, and drained file-save and recovery queues.
func (a *App) finishUpdate(clean bool) error {
	s := &a.updates
	s.mu.Lock()
	s.closed = true
	if s.cancel != nil {
		s.cancel()
	}
	p := s.pending
	s.pending = nil
	s.mu.Unlock()
	if p == nil {
		return nil
	}
	defer p.Close()
	a.mu.Lock()
	confirmed := a.forceQuit && !a.embedded
	a.mu.Unlock()
	if !clean || !confirmed {
		return nil
	}
	err := p.Install(s.dir, AppVersion, distribution.PublicKey())
	a.recordInstallFailure(err)
	// A failed rollback may leave no executable in the installation root.
	// Do not rely on a subsequent launch or on the closed WebView.
	if errors.Is(err, distribution.ErrRestore) {
		nativeWarning(a.dialogText().RestoreFailed, false)
	}
	return err
}
