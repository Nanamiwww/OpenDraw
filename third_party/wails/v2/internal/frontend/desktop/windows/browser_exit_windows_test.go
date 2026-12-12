//go:build windows

package windows

import (
	"runtime"
	"testing"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"github.com/wailsapp/wails/v2/internal/frontend/desktop/windows/winc/w32"
	"github.com/wailsapp/wails/v2/pkg/options"
	winopts "github.com/wailsapp/wails/v2/pkg/options/windows"
)

func TestBrowserExitLeavesCallbackBeforeRecovery(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	var msg w32.MSG
	// Ensure this test thread has its own queue. Never create a real UI.
	quit := func() bool {
		return w32.PeekMessage(&msg, 0, w32.WM_QUIT, w32.WM_QUIT, w32.PM_REMOVE) && msg.Message == w32.WM_QUIT
	}
	if quit() {
		t.Fatal("stale quit message")
	}
	calls := 0
	c := edge.NewChromium()
	f := &Frontend{chromium: c, mainWindow: &Window{chromium: c}, frontendOptions: &options.App{
		Windows: &winopts.Options{OnWebView2BrowserExit: func() { calls++ }},
	}}
	f.browserProcessExited()
	if !f.mainWindow.browserExited || calls != 0 || !quit() {
		t.Fatal("browser loss did not defer notification and post quit")
	}
	// No live controller: a re-entrant MoveFocus would crash here.
	f.onFocus(nil)
	f.navigationCompleted(nil, nil)
	f.mainWindow.SetPadding(edge.Rect{})
	f.browserProcessExited()
	if quit() || calls != 0 {
		t.Fatal("processed a second failure")
	}
	f.RunMainLoop()
	if calls != 1 {
		t.Fatal("missing host notification")
	}
}
