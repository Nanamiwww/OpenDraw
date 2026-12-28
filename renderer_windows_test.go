//go:build windows

package main

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestProfileRendererLifetime(t *testing.T) {
	t.Setenv("WEBVIEW2_USER_DATA_FOLDER", "")
	for _, first := range []bool{true, false} {
		profile := filepath.Join(t.TempDir(), "Profile")
		a, releaseA := shareRenderer(profile, first)
		b, releaseB := shareRenderer(strings.ToUpper(profile), !first)
		releaseA()
		c, releaseC := shareRenderer(profile, !first)
		d, releaseD := shareRenderer(profile+"-separate", !first)
		releaseB()
		releaseC()
		releaseD()
		e, releaseE := shareRenderer(profile, !first)
		releaseE()
		if a != first || b != first || c != first || d == first || e == first {
			t.Fatalf("initial %v, shared %v, retained %v, isolated %v, new %v", a, b, c, d, e)
		}
	}
}

func TestProfileRendererOverride(t *testing.T) {
	t.Setenv("WEBVIEW2_USER_DATA_FOLDER", filepath.Join(t.TempDir(), "图形"))
	desktop, releaseDesktop := shareRenderer("desktop", false)
	defer releaseDesktop()
	embedded, releaseEmbedded := shareRenderer("office", true)
	defer releaseEmbedded()
	if desktop || embedded {
		t.Fatal("shared override did not retain the first editor's mode")
	}
}

func TestProfileRendererAcrossProcesses(t *testing.T) {
	t.Setenv("WEBVIEW2_USER_DATA_FOLDER", "")
	const marker = "OPENDRAW_TEST_RENDERER_CHILD"
	const folder = "OPENDRAW_TEST_RENDERER_PROFILE"
	if s := os.Getenv(marker); s != "" {
		expected := s == "software"
		mode, release := shareRenderer(os.Getenv(folder), !expected)
		defer release()
		if mode != expected {
			t.Fatal("second window used different browser options")
		}
		return
	}
	profile := filepath.Join(t.TempDir(), "图形")
	for _, kind := range []string{"software", "default"} {
		t.Run(kind, func(t *testing.T) {
			expected := kind == "software"
			mode, release := shareRenderer(profile, expected)
			defer release()
			if mode != expected {
				t.Fatal("previous session mode persisted")
			}
			ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
			defer cancel()
			cmd := exec.CommandContext(ctx, os.Args[0], "-test.run=^TestProfileRendererAcrossProcesses$")
			cmd.Env = append(cmd.Environ(), marker+"="+kind, folder+"="+profile)
			if out, err := cmd.CombinedOutput(); err != nil {
				t.Fatalf("second window: %v %s", err, out)
			}
		})
	}
}
