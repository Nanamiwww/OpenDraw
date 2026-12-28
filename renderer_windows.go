//go:build windows

package main

import (
	"crypto/sha256"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/sys/windows"
)

// A WebView2 profile can reuse a single browser process across applications.
// Options must match even when Office opens the embedded editor first.
// An existing manual-reset event keeps its initial state. Each window holds
// one handle and no window changes the state. Windows releases the last one
// even after abnormal exit. The name contains no user or document path.
func shareRenderer(profile string, preferSoftware bool) (bool, func()) {
	if override := os.Getenv("WEBVIEW2_USER_DATA_FOLDER"); override != "" {
		profile = override
	}
	none := func() {}
	if profile == "" {
		return preferSoftware, none
	}
	if absolute, err := filepath.Abs(profile); err == nil {
		profile = absolute
	}
	key := sha256.Sum256([]byte(strings.ToLower(filepath.Clean(profile))))
	name, err := windows.UTF16PtrFromString(fmt.Sprintf("Local\\OpenDraw.WebView2.Graphics.%x", key))
	if err != nil {
		return preferSoftware, none
	}
	var state uint32
	if preferSoftware {
		state = 1
	}
	h, err := windows.CreateEvent(nil, 1, state, name)
	if h == 0 || (err != nil && err != windows.ERROR_ALREADY_EXISTS) {
		return preferSoftware, none
	}
	closeEvent := func() { _ = windows.CloseHandle(h) }
	status, err := windows.WaitForSingleObject(h, 0)
	if err != nil || (status != windows.WAIT_OBJECT_0 && status != uint32(windows.WAIT_TIMEOUT)) {
		closeEvent()
		return preferSoftware, none
	}
	return status == windows.WAIT_OBJECT_0, closeEvent
}
