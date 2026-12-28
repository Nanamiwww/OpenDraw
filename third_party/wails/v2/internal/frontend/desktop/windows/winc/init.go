//go:build windows

/*
 * Copyright (C) 2019 The Winc Authors. All Rights Reserved.
 * Copyright (C) 2010-2013 Allen Dang. All Rights Reserved.
 */

package winc

import (
	"sync"

	"github.com/wailsapp/wails/v2/internal/frontend/desktop/windows/winc/w32"
)

// Initialize is called on the UI thread by the Windows app preflight.
// Console helpers and in-memory OLE operations need no Winc window state.
func Initialize() error { return initialize() }

var initialize = sync.OnceValue(func() error {
	if err := initApp(); err != nil {
		return err
	}
	if err := checkIconModules(); err != nil {
		return err
	}
	gControllerRegistry = make(map[w32.HWND]Controller)
	gRegisteredClasses = make([]string, 0)
	DefaultFont = NewFont("MS Shell Dlg 2", 8, 0)
	wmInvokeCallback = RegisterWindowMessage("WincV0.InvokeCallback")

	var si w32.GdiplusStartupInput
	si.GdiplusVersion = 1
	return w32.GdiplusStartup(&si, nil)
})
