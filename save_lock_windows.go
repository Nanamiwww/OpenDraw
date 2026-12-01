package main

import (
	"crypto/sha256"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"unsafe"

	"golang.org/x/sys/windows"
)

var rtlUpcaseUnicodeChar = windows.NewLazySystemDLL("ntdll.dll").NewProc("RtlUpcaseUnicodeChar")

// Windows filesystems compare UTF-16 code units using an ordinal uppercase
// table. Go's Unicode case folding, e.g. for the Kelvin sign, differs.
func upperSaveName(name string) (string, error) {
	units, err := windows.UTF16FromString(name)
	if err != nil {
		return "", err
	}
	for i, u := range units {
		if u >= 'a' && u <= 'z' {
			units[i] = u - ('a' - 'A')
		} else if u >= 128 {
			upper, _, _ := rtlUpcaseUnicodeChar.Call(uintptr(u))
			units[i] = uint16(upper)
		}
	}
	return windows.UTF16ToString(units), nil
}

// A rename replaces a directory entry, not every hard link to the old inode.
// The parent handle follows junctions and works with DOS, extended and UNC
// spellings. Its identity stays stable across deletion and replacement.
func resolveSaveTarget(path string) (saveTarget, error) {
	abs, err := filepath.Abs(path)
	if err != nil {
		return saveTarget{}, err
	}
	dir, err := windows.UTF16PtrFromString(filepath.Dir(abs))
	if err != nil {
		return saveTarget{}, err
	}
	h, err := windows.CreateFile(dir, windows.FILE_READ_ATTRIBUTES, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_BACKUP_SEMANTICS, 0)
	if err != nil {
		return saveTarget{}, err
	}
	defer windows.CloseHandle(h)
	parent, err := saveDirectoryID(h)
	if err != nil {
		return saveTarget{}, err
	}
	var flags uint32
	err = windows.GetFileInformationByHandleEx(h, windows.FileCaseSensitiveInfo, (*byte)(unsafe.Pointer(&flags)), uint32(unsafe.Sizeof(flags)))
	if err != nil && err != windows.ERROR_INVALID_PARAMETER && err != windows.ERROR_INVALID_FUNCTION && err != windows.ERROR_NOT_SUPPORTED && err != windows.ERROR_INVALID_LEVEL {
		return saveTarget{}, err
	}
	name, err := longSaveName(abs)
	if err != nil {
		return saveTarget{}, err
	}
	if name != filepath.Base(path) {
		path = filepath.Join(filepath.Dir(path), name)
	}
	if flags&1 == 0 { // FILE_CS_FLAG_CASE_SENSITIVE_DIR
		name, err = upperSaveName(name)
		if err != nil {
			return saveTarget{}, err
		}
	}
	return saveTarget{path: path, key: parent + "\x00" + name}, nil
}

func longSaveName(abs string) (string, error) {
	name := filepath.Base(abs)
	p, err := windows.UTF16PtrFromString(abs)
	if err != nil {
		return "", err
	}
	// MOVEFILE_REPLACE_EXISTING with the short spelling may install the
	// replacement *under the 8.3 name* and delete the visible long name.
	buf := make([]uint16, 260)
	for {
		n, err := windows.GetLongPathName(p, &buf[0], uint32(len(buf)))
		if os.IsNotExist(err) {
			break
		}
		if err != nil {
			return "", err
		}
		if n < uint32(len(buf)) {
			name = filepath.Base(windows.UTF16ToString(buf[:n]))
			break
		}
		buf = make([]uint16, n+1)
	}
	if !strings.HasPrefix(abs, `\\?\`) && !strings.HasPrefix(abs, `\\.\`) {
		name = strings.TrimRight(name, ". ")
	}
	return name, nil
}

func saveDirectoryID(h windows.Handle) (string, error) {
	// FILE_ID_INFO includes the 128-bit file ID required on ReFS.
	var id struct {
		Volume uint64
		File   [16]byte
	}
	if err := windows.GetFileInformationByHandleEx(h, windows.FileIdInfo, (*byte)(unsafe.Pointer(&id)), uint32(unsafe.Sizeof(id))); err == nil && id.File != [16]byte{} {
		return fmt.Sprintf("%x/%x", id.Volume, id.File), nil
	}
	// Some network and removable filesystems do not provide a stable file ID.
	buf := make([]uint16, 260)
	for {
		n, err := windows.GetFinalPathNameByHandle(h, &buf[0], uint32(len(buf)), 0)
		if err != nil {
			return "", err
		}
		if n < uint32(len(buf)) {
			return windows.UTF16ToString(buf[:n]), nil
		}
		buf = make([]uint16, n+1)
	}
}

func lockSaveKey(key string) (func(), error) {
	name, err := windows.UTF16PtrFromString(fmt.Sprintf(`Local\OpenDraw.Save.%x`, sha256.Sum256([]byte(key))))
	if err != nil {
		return nil, err
	}
	h, err := windows.CreateMutex(nil, false, name)
	if err != nil && err != windows.ERROR_ALREADY_EXISTS {
		return nil, err
	}
	// Windows mutex ownership is tied to a native thread.
	runtime.LockOSThread()
	status, err := windows.WaitForSingleObject(h, 30000)
	if err != nil || (status != windows.WAIT_OBJECT_0 && status != windows.WAIT_ABANDONED) {
		runtime.UnlockOSThread()
		windows.CloseHandle(h)
		if status == uint32(windows.WAIT_TIMEOUT) {
			return nil, fmt.Errorf("等待其他 OpenDraw 窗口完成操作超时，请稍后再试")
		}
		return nil, fmt.Errorf("无法锁定文档 (%d): %v", status, err)
	}
	return func() {
		windows.ReleaseMutex(h)
		runtime.UnlockOSThread()
		windows.CloseHandle(h)
	}, nil
}
