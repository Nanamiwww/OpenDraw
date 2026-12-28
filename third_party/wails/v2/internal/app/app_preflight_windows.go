//go:build windows && !bindings

package app

import (
	"fmt"

	"github.com/wailsapp/wails/v2/internal/frontend/desktop/windows/winc"
	"github.com/wailsapp/wails/v2/internal/logger"
	"github.com/wailsapp/wails/v2/internal/wv2installer"
	"github.com/wailsapp/wails/v2/pkg/options"
	"golang.org/x/sys/windows"
)

func PreflightChecks(options *options.App, logger *logger.Logger) error {

	// Apply the requested process policy before the first control, GDI+
	// initialization or WebView2 discovery. Do not continue under a
	// different search policy if Windows rejected this one.
	if options.Windows != nil && options.Windows.DLLSearchPaths != 0 {
		if err := windows.SetDefaultDllDirectories(options.Windows.DLLSearchPaths); err != nil {
			return fmt.Errorf("set DLL search policy: %w", err)
		}
	}
	if err := winc.Initialize(); err != nil {
		return err
	}

	// Process the webview2 runtime situation. We can pass a strategy in via the `webview2` flag for `wails build`.
	// This will determine how wv2runtime.Process will handle a lack of valid runtime.
	installedVersion, err := wv2installer.Process(options)
	if installedVersion != "" {
		logger.Debug("WebView2 Runtime Version '%s' installed. Minimum version required: %s.",
			installedVersion, wv2installer.MinimumRuntimeVersion)
	}
	if err != nil {
		return err
	}

	return nil
}
