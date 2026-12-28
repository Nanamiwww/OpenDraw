//go:build windows

package main

import (
	"os"

	"golang.org/x/sys/windows"
)

// The CLI, diagnostic helpers and COM activation can return without ever
// constructing a Wails frontend. Cover all entry points before main. Go
// imports initialize earlier, so their own system loads must also use the
// restricted loader. This setting belongs to this process only.
func init() {
	if err := windows.SetDefaultDllDirectories(windows.LOAD_LIBRARY_SEARCH_SYSTEM32); err != nil {
		_, _ = os.Stderr.WriteString("OpenDraw cannot restrict Windows DLL lookup. Startup stopped.\n")
		os.Exit(1)
	}
}
