//go:build windows

package winc

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/wailsapp/wails/v2/internal/frontend/desktop/windows/winc/w32"
	"golang.org/x/sys/windows"
)

// Test process only. Use the real common controls, fonts, GDI+ and theme
// APIs without creating a window or placing any DLL in a search directory.
func TestWincDeferredSystemControls(t *testing.T) {
	// Initialize and SetDefaultDllDirectories are process-wide. Give every
	// repetition a clean package init without altering other Winc tests.
	const marker = "OPENDRAW_TEST_WINC_PREFLIGHT"
	if os.Getenv(marker) != "1" {
		self, err := os.Executable()
		if err != nil {
			t.Fatal(err)
		}
		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, self, "-test.run=^TestWincDeferredSystemControls$", "-test.v")
		cmd.Env = append(os.Environ(), marker+"=1")
		cmd.SysProcAttr = &windows.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW}
		out, err := cmd.CombinedOutput()
		if err != nil || !strings.Contains(string(out), "--- PASS: TestWincDeferredSystemControls") {
			t.Fatalf("startup check failed: %v\n%s", err, out)
		}
		t.Logf("fresh process:\n%s", out)
		return
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if DefaultFont != nil || gAppInstance != 0 || wmInvokeCallback != 0 {
		t.Fatal("Winc initialized before preflight")
	}
	if err := windows.SetDefaultDllDirectories(windows.LOAD_LIBRARY_SEARCH_SYSTEM32); err != nil {
		t.Fatal(err)
	}
	if err := Initialize(); err != nil {
		t.Fatal(err)
	}
	defer w32.GdiplusShutdown()
	font := DefaultFont
	if font == nil || font.hfont == 0 || gAppInstance == 0 || wmInvokeCallback == 0 || gControllerRegistry == nil {
		t.Fatal("incomplete Windows initialization")
	}
	defer font.Dispose()
	if err := Initialize(); err != nil || DefaultFont != font {
		t.Fatal("duplicate initialization", err)
	}
	w32.Init()
	base, err := windows.GetWindowsDirectory()
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"comctl32.dll", "gdi32.dll", "gdiplus.dll", "kernel32.dll", "user32.dll", "uxtheme.dll"} {
		var h windows.Handle
		module, err := windows.UTF16PtrFromString(name)
		if err != nil {
			t.Fatal(err)
		}
		if err = windows.GetModuleHandleEx(windows.GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT, module, &h); err != nil {
			t.Fatalf("%s was not loaded: %v", name, err)
		}
		buf := make([]uint16, 32768)
		n, e := windows.GetModuleFileName(h, &buf[0], uint32(len(buf)))
		if e != nil || n == 0 || int(n) >= len(buf) {
			t.Fatal(name, e)
		}
		rel, e := filepath.Rel(base, windows.UTF16ToString(buf[:n]))
		if e != nil || !filepath.IsLocal(rel) || !strings.EqualFold(filepath.Base(rel), name) {
			t.Fatalf("%s outside Windows system tree", name)
		}
		part, _, _ := strings.Cut(filepath.ToSlash(rel), "/")
		switch strings.ToLower(part) {
		case "system32", "syswow64", "winsxs":
			t.Logf("%s loaded from %s", name, part)
		default:
			t.Fatalf("unexpected source for %s: %s", name, part)
		}
	}
}
