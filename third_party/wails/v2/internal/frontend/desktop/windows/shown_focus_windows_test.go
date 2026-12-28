//go:build windows

package windows

import (
	"testing"

	"github.com/wailsapp/go-webview2/pkg/edge"
)

func TestOnlyVisibleOwnerReceivesDeferredFocus(t *testing.T) {
	c := edge.NewChromium()
	w := &Window{chromium: c}
	if w.needsShownFocus(7, 7, 7) {
		t.Fatal("not shown yet")
	}
	w.hasBeenShown = true
	for _, tc := range []struct {
		name                   string
		our, foreground, focus uintptr
		want                   bool
	}{
		{"outer frame", 7, 7, 7, true},
		{"activation without focus", 7, 7, 0, true},
		{"existing child", 7, 7, 8, false},
		{"dialog", 7, 8, 7, false},
		{"background", 7, 8, 0, false},
		{"teardown", 0, 0, 0, false},
	} {
		if got := w.needsShownFocus(tc.our, tc.foreground, tc.focus); got != tc.want {
			t.Errorf("%s: got %t", tc.name, got)
		}
	}
	w.browserExited = true
	if w.needsShownFocus(7, 7, 7) {
		t.Fatal("disconnected controller")
	}
	w.WndProc(wmShownFocus, 0, 0)
	w.browserExited, w.chromium = false, nil
	if w.needsShownFocus(7, 7, 7) {
		t.Fatal("missing controller")
	}
}
