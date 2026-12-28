//go:build windows

package main

import (
	"encoding/binary"
	goruntime "runtime"
	"strings"
	"syscall"
	"time"
	"unicode/utf16"
	"unicode/utf8"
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
	procDestroyClipWindow       = user32.NewProc("DestroyWindow")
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
	cdxFormat      = "ChemDraw Interchange Format"
)

func registerFormat(name string) uintptr {
	p, _ := syscall.UTF16PtrFromString(name)
	r, _, _ := procRegisterClipboardFormat.Call(uintptr(unsafe.Pointer(p)))
	return r
}

func openClipboard() error {
	return openClipboardFor(0)
}

func openClipboardFor(hwnd uintptr) error {
	for i := 0; i < 40; i++ {
		if r, _, _ := procOpenClipboard.Call(hwnd); r != 0 {
			return nil
		}
		time.Sleep(15 * time.Millisecond)
	}
	return pageErrorf("clipboard.busy", "剪贴板正被其他程序占用，请稍后再试")
}

// Keep clipboard ownership separate from encoding and global-memory transfer.
// Unit tests can exercise the Windows handles without touching user data.
type clipboardDriver struct {
	open  func(uintptr) error
	close func()
	clear func() bool
	put   func(uintptr, uintptr) error
	fetch func(uintptr) uintptr
	has   func(uintptr) bool
}

var systemClipboard = clipboardDriver{
	open:  openClipboardFor,
	close: func() { procCloseClipboard.Call() },
	clear: func() bool { r, _, _ := procEmptyClipboard.Call(); return r != 0 },
	put: func(format, h uintptr) error {
		if r, _, err := procSetClipboardData.Call(format, h); r == 0 {
			return err
		}
		return nil
	},
	fetch: func(format uintptr) uintptr { h, _, _ := procGetClipboardData.Call(format); return h },
	has:   func(format uintptr) bool { r, _, _ := procIsClipboardFormatAvail.Call(format); return r != 0 },
}

// putGlobal copies data into a movable global block and hands it to the clipboard.
func (cb clipboardDriver) putGlobal(format uintptr, data []byte) error {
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
	if err := cb.put(format, h); err != nil {
		procGlobalFree.Call(h)
		return err
	}
	return nil
}

func utf16z(s string) []byte {
	// The caller already rejected invalid UTF-8 and embedded NULs.
	n := 1
	for _, r := range s {
		n += utf16.RuneLen(r)
	}
	b := make([]byte, 0, n*2)
	for _, r := range s {
		if r <= 0xffff {
			b = binary.LittleEndian.AppendUint16(b, uint16(r))
		} else {
			hi, lo := utf16.EncodeRune(r)
			b = binary.LittleEndian.AppendUint16(b, uint16(hi))
			b = binary.LittleEndian.AppendUint16(b, uint16(lo))
		}
	}
	return append(b, 0, 0)
}

// Size the UTF-8 result first. A bounded UTF-16 allocation alone would
// still allow three output bytes for each two-byte code unit, in addition
// to the HGLOBAL copy and an editable selection already in memory.
func clipboardText(b []byte, limit int) (string, error) {
	var out strings.Builder
	for pass := 0; pass < 2; pass++ {
		n := 0
		for i := 0; i+1 < len(b); i += 2 {
			r := rune(binary.LittleEndian.Uint16(b[i:]))
			if r == 0 {
				break
			}
			if utf16.IsSurrogate(r) {
				if i+3 >= len(b) {
					return "", pageErrorf("clipboard.charset", "剪贴板内容含无效字符")
				}
				i += 2
				r = utf16.DecodeRune(r, rune(binary.LittleEndian.Uint16(b[i:])))
				if r == utf8.RuneError {
					return "", pageErrorf("clipboard.charset", "剪贴板内容含无效字符")
				}
			}
			if pass == 0 {
				n += utf8.RuneLen(r)
				if n > limit {
					return "", errClipboardTooLarge
				}
			} else {
				out.WriteRune(r)
			}
		}
		if pass == 0 {
			out.Grow(n)
		}
	}
	return out.String(), nil
}

func setClipboard(png, emf, cdx []byte, fragment, text string) error {
	return systemClipboard.write(png, emf, cdx, fragment, text)
}

func (cb clipboardDriver) write(png, emf, cdx []byte, fragment, text string) error {
	if fragment == "" && text == "" && len(png) == 0 && len(emf) == 0 {
		return pageErrorf("clipboard.empty", "没有可复制的内容")
	}
	if !utf8.ValidString(fragment) || !utf8.ValidString(text) || strings.ContainsRune(fragment, 0) || strings.ContainsRune(text, 0) {
		return pageErrorf("clipboard.charset", "剪贴板内容含无效字符")
	}
	if err := checkClipboardTransfer(len(png), len(emf), len(cdx), 0, len(fragment), len(text)); err != nil {
		return err
	}
	if len(emf) > 0 && !validOLEPreview(emf) {
		return pageErrorf("drawing.emf", "图片不是有效的 EMF")
	}
	fragmentID := registerFormat(fragmentFormat)
	if fragment != "" && fragmentID == 0 {
		return pageErrorf("clipboard.register", "无法注册可编辑结构的剪贴板格式")
	}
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
		if err != nil {
			return err
		}
		dib = d
	}
	if err := checkClipboardTransfer(len(png), len(emf), len(cdx), len(dib), len(fragment), len(text)); err != nil {
		return err
	}

	goruntime.LockOSThread()
	defer goruntime.UnlockOSThread()
	// EmptyClipboard needs a real owner to allow SetClipboardData. The
	// message-only window lives on this thread for the eager write only.
	class, _ := syscall.UTF16PtrFromString("STATIC")
	const messageOnly = ^uintptr(2)
	owner, _, _ := procCreateWindowExW.Call(0, uintptr(unsafe.Pointer(class)), 0, 0, 0, 0, 0, 0, messageOnly, 0, 0, 0)
	if owner == 0 {
		return pageErrorf("clipboard.window", "无法初始化剪贴板窗口")
	}
	defer procDestroyClipWindow.Call(owner)
	if err := cb.open(owner); err != nil {
		return err
	}
	defer cb.close()
	if !cb.clear() {
		return pageErrorf("clipboard.update", "无法更新剪贴板，请稍后重试")
	}
	placed := 0
	// A bitmap is not a restorable OpenDraw selection. Require the editable
	// payload to succeed before copyNow may delete anything for Ctrl+X.
	if fragment != "" {
		if err := cb.putGlobal(fragmentID, append([]byte(fragment), 0)); err != nil {
			return pageErrorf("clipboard.structure", "无法将可编辑结构写入剪贴板")
		}
		placed++
	}
	if text != "" {
		if err := cb.putGlobal(cfUnicodeText, utf16z(text)); err != nil {
			return pageErrorf("clipboard.text", "无法将文字写入剪贴板")
		}
		placed++
	}
	put := func(format uintptr, data []byte) {
		if format == 0 || len(data) == 0 {
			return
		}
		if err := cb.putGlobal(format, data); err != nil {
			note(err)
			return
		}
		placed++
	}
	if len(emf) > 0 {
		h, _, err := procSetEnhMetaFileBits.Call(uintptr(len(emf)), uintptr(unsafe.Pointer(&emf[0])))
		if h != 0 {
			if err2 := cb.put(cfEnhMetafile, h); err2 != nil {
				procDeleteEnhMetaFile.Call(h)
				note(err2)
			} else {
				placed++
			}
		} else {
			note(err)
		}
	}
	// editable structures for ChemDraw and programs that read its format
	if isCDX(cdx) {
		put(registerFormat(cdxFormat), cdx)
	}
	put(registerFormat("PNG"), png)
	put(cfDIB, dib)
	if placed == 0 {
		if firstErr == nil {
			firstErr = pageErrorf("clipboard.nothing", "没有内容可复制")
		}
		return firstErr
	}
	return nil
}

func (cb clipboardDriver) getGlobal(format, limit uintptr) ([]byte, error) {
	h := cb.fetch(format)
	if h == 0 {
		return nil, pageErrorf("clipboard.read", "无法读取剪贴板内容")
	}
	size, _, _ := procGlobalSize.Call(h)
	if size == 0 || size > limit {
		return nil, pageErrorf("clipboard.size", "剪贴板数据为空或过大，请缩小选区")
	}
	p, _, _ := procGlobalLock.Call(h)
	if p == 0 {
		return nil, pageErrorf("clipboard.access", "无法访问剪贴板内容")
	}
	defer procGlobalUnlock.Call(h)
	out := make([]byte, size)
	procRtlMoveMemory.Call(uintptr(unsafe.Pointer(&out[0])), p, size)
	return out, nil
}

func readClipboard() (string, string, []byte, error) {
	return systemClipboard.read()
}

func (cb clipboardDriver) read() (string, string, []byte, error) {
	goruntime.LockOSThread()
	defer goruntime.UnlockOSThread()
	if err := cb.open(0); err != nil {
		return "", "", nil, err
	}
	defer cb.close()
	frag := ""
	if f := registerFormat(fragmentFormat); f != 0 {
		if cb.has(f) {
			// Allow room for the terminator and global allocator padding.
			b, err := cb.getGlobal(f, maxDocumentBytes+4096)
			if err != nil {
				return "", "", nil, err
			}
			for len(b) > 0 && b[len(b)-1] == 0 {
				b = b[:len(b)-1]
			}
			if len(b) > maxDocumentBytes || !utf8.Valid(b) {
				return "", "", nil, pageErrorf("clipboard.encoding", "剪贴板中的结构数据过大或编码无效")
			}
			frag = string(b)
		}
	}
	// What ChemDraw copied. Our own fragment says more, so it goes first; a
	// block that cannot be read leaves the text to be pasted instead.
	var cdx []byte
	if f := registerFormat(cdxFormat); f != 0 && frag == "" && cb.has(f) {
		if b, err := cb.getGlobal(f, maxDocumentBytes); err == nil && isCDX(b) {
			cdx = b
		}
	}
	text := ""
	if cb.has(cfUnicodeText) {
		remaining := min(maxDocumentBytes, maxClipboardPayload-len(frag)-len(cdx))
		b, err := cb.getGlobal(cfUnicodeText, uintptr(2*remaining+4096))
		if err != nil {
			if frag != "" || cdx != nil {
				return frag, "", cdx, nil
			}
			return "", "", nil, err
		}
		text, err = clipboardText(b, remaining)
		if err != nil {
			if frag != "" || cdx != nil {
				return frag, "", cdx, nil
			}
			return "", "", nil, err
		}
	}
	return frag, text, cdx, nil
}

func webviewVersion() string {
	v, err := webviewloader.GetAvailableCoreWebView2BrowserVersionString("")
	if err != nil {
		return ""
	}
	return v
}
