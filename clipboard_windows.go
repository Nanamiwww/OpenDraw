//go:build windows

package main

import (
	"errors"
	goruntime "runtime"
	"syscall"
	"time"
	"unsafe"

	"github.com/wailsapp/go-webview2/webviewloader"
	"golang.org/x/sys/windows"

	"opendraw/internal/clip"
)

var (
	user32                      = windows.NewLazySystemDLL("user32.dll")
	kernel32                    = windows.NewLazySystemDLL("kernel32.dll")
	gdi32                       = windows.NewLazySystemDLL("gdi32.dll")
	procOpenClipboard           = user32.NewProc("OpenClipboard")
	procCloseClipboard          = user32.NewProc("CloseClipboard")
	procEmptyClipboard          = user32.NewProc("EmptyClipboard")
	procSetClipboardData        = user32.NewProc("SetClipboardData")
	procGetClipboardData        = user32.NewProc("GetClipboardData")
	procIsClipboardFormatAvail  = user32.NewProc("IsClipboardFormatAvailable")
	procRegisterClipboardFormat = user32.NewProc("RegisterClipboardFormatW")
	procGlobalAlloc             = kernel32.NewProc("GlobalAlloc")
	procGlobalFree              = kernel32.NewProc("GlobalFree")
	procGlobalLock              = kernel32.NewProc("GlobalLock")
	procGlobalUnlock            = kernel32.NewProc("GlobalUnlock")
	procGlobalSize              = kernel32.NewProc("GlobalSize")
	procRtlMoveMemory           = kernel32.NewProc("RtlMoveMemory")
	procSetEnhMetaFileBits      = gdi32.NewProc("SetEnhMetaFileBits")
	procDeleteEnhMetaFile       = gdi32.NewProc("DeleteEnhMetaFile")
)

const (
	cfDIB          = 8
	cfUnicodeText  = 13
	cfEnhMetafile  = 14
	gmemMoveable   = 0x0002
	gmemZeroInit   = 0x0040
	fragmentFormat = "StructureStudio.Fragment" // internal name kept after the rename to OpenDraw: copy/paste with earlier versions
)

func registerFormat(name string) uintptr {
	p, _ := syscall.UTF16PtrFromString(name)
	r, _, _ := procRegisterClipboardFormat.Call(uintptr(unsafe.Pointer(p)))
	return r
}

func openClipboard() error {
	for i := 0; i < 40; i++ {
		if r, _, _ := procOpenClipboard.Call(0); r != 0 {
			return nil
		}
		time.Sleep(15 * time.Millisecond)
	}
	return errors.New("剪贴板正被其他程序占用，请稍后再试")
}

// putGlobal copies data into a movable global block and hands it to the clipboard.
func putGlobal(format uintptr, data []byte) error {
	if len(data) == 0 {
		return nil
	}
	// zero-filled: GlobalSize may report more bytes than requested, readers then see NULs
	h, _, err := procGlobalAlloc.Call(gmemMoveable|gmemZeroInit, uintptr(len(data)))
	if h == 0 {
		return err
	}
	p, _, err := procGlobalLock.Call(h)
	if p == 0 {
		procGlobalFree.Call(h)
		return err
	}
	procRtlMoveMemory.Call(p, uintptr(unsafe.Pointer(&data[0])), uintptr(len(data)))
	procGlobalUnlock.Call(h)
	if r, _, err := procSetClipboardData.Call(format, h); r == 0 {
		procGlobalFree.Call(h)
		return err
	}
	return nil
}

func utf16z(s string) []byte {
	u, _ := syscall.UTF16FromString(s)
	b := make([]byte, len(u)*2)
	for i, c := range u {
		b[2*i] = byte(c)
		b[2*i+1] = byte(c >> 8)
	}
	return b
}

func setClipboard(png, emf []byte, fragment, text string) error {
	var firstErr error
	note := func(err error) {
		if err != nil && firstErr == nil {
			firstErr = err
		}
	}
	// convert before opening the clipboard: large images take a while and other
	// programs cannot use the clipboard while it is open
	var dib []byte
	if len(png) > 0 {
		d, _, _, err := clip.PNGToDIB(png, clip.PNGDPI(png))
		note(err)
		dib = d
	}

	goruntime.LockOSThread()
	defer goruntime.UnlockOSThread()
	if err := openClipboard(); err != nil {
		return err
	}
	defer procCloseClipboard.Call()
	procEmptyClipboard.Call()
	placed := 0
	put := func(format uintptr, data []byte) {
		if len(data) == 0 {
			return
		}
		if err := putGlobal(format, data); err != nil {
			note(err)
			return
		}
		placed++
	}
	if len(emf) > 0 {
		h, _, err := procSetEnhMetaFileBits.Call(uintptr(len(emf)), uintptr(unsafe.Pointer(&emf[0])))
		if h != 0 {
			if r, _, err2 := procSetClipboardData.Call(cfEnhMetafile, h); r == 0 {
				procDeleteEnhMetaFile.Call(h)
				note(err2)
			} else {
				placed++
			}
		} else {
			note(err)
		}
	}
	put(registerFormat("PNG"), png)
	put(cfDIB, dib)
	if fragment != "" {
		put(registerFormat(fragmentFormat), append([]byte(fragment), 0))
	}
	if text != "" {
		put(cfUnicodeText, utf16z(text))
	}
	if placed == 0 {
		if firstErr == nil {
			firstErr = errors.New("没有内容可复制")
		}
		return firstErr
	}
	return nil
}

func getGlobal(format uintptr) []byte {
	h, _, _ := procGetClipboardData.Call(format)
	if h == 0 {
		return nil
	}
	size, _, _ := procGlobalSize.Call(h)
	p, _, _ := procGlobalLock.Call(h)
	if p == 0 || size == 0 {
		return nil
	}
	defer procGlobalUnlock.Call(h)
	out := make([]byte, size)
	procRtlMoveMemory.Call(uintptr(unsafe.Pointer(&out[0])), p, size)
	return out
}

func readClipboard() (string, string, error) {
	goruntime.LockOSThread()
	defer goruntime.UnlockOSThread()
	if err := openClipboard(); err != nil {
		return "", "", err
	}
	defer procCloseClipboard.Call()
	frag := ""
	if f := registerFormat(fragmentFormat); f != 0 {
		if r, _, _ := procIsClipboardFormatAvail.Call(f); r != 0 {
			b := getGlobal(f)
			for len(b) > 0 && b[len(b)-1] == 0 {
				b = b[:len(b)-1]
			}
			frag = string(b)
		}
	}
	text := ""
	if r, _, _ := procIsClipboardFormatAvail.Call(cfUnicodeText); r != 0 {
		b := getGlobal(cfUnicodeText)
		u := make([]uint16, len(b)/2)
		for i := range u {
			u[i] = uint16(b[2*i]) | uint16(b[2*i+1])<<8
		}
		text = windows.UTF16ToString(u)
	}
	return frag, text, nil
}

func webviewVersion() string {
	v, err := webviewloader.GetAvailableCoreWebView2BrowserVersionString("")
	if err != nil {
		return ""
	}
	return v
}
