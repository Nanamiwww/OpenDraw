package main

import (
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"opendraw/internal/distribution"
)

type updateRoundTrip func(*http.Request) (*http.Response, error)

func (fn updateRoundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return fn(r) }

func TestDesktopUpdateCancelledInFlight(t *testing.T) {
	a := &App{}
	a.updates.dir = t.TempDir()
	started := make(chan struct{})
	a.updates.source.Transport = updateRoundTrip(func(req *http.Request) (*http.Response, error) {
		close(started)
		<-req.Context().Done()
		return nil, req.Context().Err()
	})
	done := make(chan UpdateInfo, 1)
	go func() { done <- a.CheckUpdate() }()
	select {
	case <-started:
	case <-time.After(5 * time.Second):
		t.Fatal("version check not started")
	}
	if a.CheckUpdate().Status != "working" {
		t.Fatal("concurrent update not blocked")
	}
	a.CancelUpdate()
	select {
	case s := <-done:
		if s.Status != "cancelled" {
			t.Fatal(s)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("cancel did not interrupt lookup")
	}
}
func TestDesktopUpdateBoundaries(t *testing.T) {
	a := &App{}
	a.updates.dir = t.TempDir()
	status := a.UpdateStatus()
	if status.Status != "manual" || len(status.Scope) != 24 || status.Current != AppVersion || status.Edition != "" {
		t.Fatal(status)
	}
	hits := 0
	a.updates.source.Transport = updateRoundTrip(func(req *http.Request) (*http.Response, error) {
		hits++
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"tag_name":"v9.9.9"}`))}, nil
	})
	if s := a.CheckUpdate(); s.Status != "manual" || s.Latest != "9.9.9" {
		t.Fatal(s)
	}
	if s := a.PrepareUpdate(AppVersion); s.Status != "invalid" {
		t.Fatal(s)
	}
	if s := a.PrepareUpdate("../bad"); s.Status != "invalid" {
		t.Fatal(s)
	}
	a.embedded = true
	if a.UpdateStatus().Scope != "" || a.CheckUpdate().Status != "unavailable" || a.PrepareUpdate("9.9.9").Status != "unavailable" || hits != 1 {
		t.Fatal("unexpected request in embedded mode")
	}
}
func TestDesktopUpdateMustConfirmClose(t *testing.T) {
	for _, tt := range []struct{ clean, confirmed, embedded bool }{{true, false, false}, {false, true, false}, {true, true, true}} {
		a := &App{embedded: tt.embedded, forceQuit: tt.confirmed}
		dir := t.TempDir()
		f, e := os.CreateTemp(dir, "pending-*")
		if e != nil {
			t.Fatal(e)
		}
		a.updates.dir = dir
		a.updates.pending = &distribution.Pending{File: f, Version: "9.9.9", Edition: "desktop"}
		if err := a.finishUpdate(tt.clean); err != nil {
			t.Fatal("attempted unconfirmed install")
		}
		if _, err := os.Stat(f.Name()); !os.IsNotExist(err) {
			t.Fatal("pending download retained")
		}
		if a.CheckUpdate().Status != "unavailable" {
			t.Fatal("request during shutdown")
		}
	}
}

func TestDesktopUpdateProxyAndPrivacy(t *testing.T) {
	// No transport requests, registry queries or real proxy connections.
	addr := parseProxyServer("http=first.invalid:8080;https=second.invalid:8081", "https")
	if addr == nil || addr.String() != "http://second.invalid:8081" || !proxyBypassed("assets.lab.invalid", "<local>;*.lab.invalid") || proxyBypassed("assets.other.invalid", "*.lab.invalid") {
		t.Fatal("proxy scheme or exceptions")
	}
	t.Setenv("HTTPS_PROXY", "http://proxy.invalid:9999")
	if !hasEnvironmentProxy("https") {
		t.Fatal("ignores explicit proxy exceptions")
	}
	called := false
	source, closeSource := desktopUpdateSource(distribution.Source{}, func(req *http.Request) (*url.URL, error) {
		called = true
		return addr, nil
	})
	defer closeSource()
	tr, ok := source.Transport.(*http.Transport)
	if !ok || tr == http.DefaultTransport || tr.ResponseHeaderTimeout != 20*time.Second || !tr.DisableCompression {
		t.Fatal("shared or unbounded transport")
	}
	req, _ := http.NewRequest(http.MethodGet, distribution.Releases, nil)
	if u, err := tr.Proxy(req); err != nil || u != addr || !called {
		t.Fatal("proxy policy did not reach transport")
	}
	t.Setenv("LOCALAPPDATA", t.TempDir())
	a := &App{}
	for _, err := range []error{distribution.ErrRestore, distribution.ErrChanged, distribution.ErrBusy, distribution.ErrInvalid, distribution.ErrLocal} {
		a.recordInstallFailure(fmt.Errorf("private-path-sentinel: %w", err))
	}
	log, err := a.ErrorLog()
	if err != nil || strings.Contains(log, "private-path-sentinel") {
		t.Fatal("raw error leaked", err)
	}
	for _, code := range []string{"restore", "changed", "busy", "invalid", "local"} {
		if !strings.Contains(log, "[update.install."+code+"]") {
			t.Fatal("missing code", code)
		}
	}
}

func TestDesktopUpdateOfflineErrorDoesNotRevealProxy(t *testing.T) {
	a := &App{}
	a.updates.source.Transport = updateRoundTrip(func(r *http.Request) (*http.Response, error) {
		deadline, ok := r.Context().Deadline()
		if !ok || time.Until(deadline) > 20*time.Second {
			t.Fatal("missing latest-release timeout")
		}
		return nil, errors.New("proxy-private-sentinel")
	})
	info := a.CheckUpdate()
	if info.Status != "offline" || strings.Contains(fmt.Sprint(info), "sentinel") {
		t.Fatal("unexpected UI error", info)
	}
}
