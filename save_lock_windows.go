package main

import (
	"crypto/sha256"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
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
	name, err := longSaveName(abs, h, flags&1 != 0)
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

func longSaveName(abs string, parent windows.Handle, sensitive bool) (string, error) {
	return longSaveNameWith(abs, windows.GetLongPathName, time.Sleep, func(p *uint16) string {
		return pendingSaveName(parent, sensitive, p, filepath.Base(abs))
	})
}

// During the interval between marking a file for deletion and closing
// the last handle, GetLongPathName can map STATUS_DELETE_PENDING to
// ERROR_ACCESS_DENIED. Distinguish it from an actual permissions error.
// Only consult the directory entry for a literal, direct child. Opening
// relative to the existing parent with FILE_OPEN requests attributes
// alone, with no creation, replacement, or reparse point traversal.
func pendingSaveName(parent windows.Handle, sensitive bool, path *uint16, leaf string) string {
	if leaf == "" || strings.ContainsAny(leaf, "*/?\\:<>\"|") || strings.TrimRight(leaf, ". ") != leaf {
		return ""
	}
	u, err := windows.NewNTUnicodeString(leaf)
	if err != nil {
		return ""
	}
	oa := windows.OBJECT_ATTRIBUTES{RootDirectory: parent, ObjectName: u}
	oa.Length = uint32(unsafe.Sizeof(oa))
	if !sensitive {
		oa.Attributes = windows.OBJ_CASE_INSENSITIVE
	}
	var h windows.Handle
	var status windows.IO_STATUS_BLOCK
	err = windows.NtCreateFile(&h, windows.FILE_READ_ATTRIBUTES, &oa, &status, nil, 0,
		windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE,
		windows.FILE_OPEN, windows.FILE_NON_DIRECTORY_FILE|windows.FILE_OPEN_REPARSE_POINT, 0, 0)
	if err == nil {
		windows.CloseHandle(h)
		return ""
	}
	if err != windows.STATUS_DELETE_PENDING {
		return ""
	}

	var data windows.Win32finddata
	search, err := windows.FindFirstFile(path, &data)
	if err != nil {
		return ""
	}
	windows.FindClose(search)
	if data.FileAttributes&(windows.FILE_ATTRIBUTE_DIRECTORY|windows.FILE_ATTRIBUTE_REPARSE_POINT) != 0 {
		return ""
	}
	long := windows.UTF16ToString(data.FileName[:])
	short := windows.UTF16ToString(data.AlternateFileName[:])
	if long == "" || long == "." || long == ".." || filepath.Base(long) != long {
		return ""
	}
	if leaf == long || (short != "" && leaf == short) {
		return long
	}
	if !sensitive {
		key, err := upperSaveName(leaf)
		full, err1 := upperSaveName(long)
		alt, err2 := upperSaveName(short)
		if err == nil && err1 == nil && err2 == nil && (key == full || short != "" && key == alt) {
			return long
		}
	}
	return ""
}

// Keep retry state local to this lookup. Other windows, including a
// second save to an unrelated folder, must not inherit the delay.
func longSaveNameWith(abs string, lookup func(*uint16, *uint16, uint32) (uint32, error), wait func(time.Duration), pending func(*uint16) string) (string, error) {
	name := filepath.Base(abs)
	p, err := windows.UTF16PtrFromString(abs)
	if err != nil {
		return "", err
	}
	// MOVEFILE_REPLACE_EXISTING with the short spelling may install the
	// replacement *under the 8.3 name* and delete the visible long name.
	buf := make([]uint16, 260)
	retries := 0
	for {
		n, err := lookup(p, &buf[0], uint32(len(buf)))
		if os.IsNotExist(err) {
			break
		}
		if err != nil {
			if err == windows.ERROR_ACCESS_DENIED && pending != nil {
				if entry := pending(p); entry != "" {
					name = entry
					break
				}
			}
			// Lookup precedes the entry lock. During a concurrent unlink
			// GetLongPathName can report ACCESS_DENIED instead of NOT_FOUND.
			// Retry the lookup, never switch to an unverified alias.
			// Cap each interval at 64 ms and the total scheduled
			// wait at 447 ms. Permanent errors keep their original code.
			if !isTransientFSError(err) || retries >= 12 {
				return "", err
			}
			wait(time.Millisecond << min(retries, 6))
			retries++
			continue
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
			return nil, pageErrorf("file.wait", "等待其他 OpenDraw 窗口完成操作超时，请稍后再试")
		}
		return nil, pageErrorf("file.lock", "无法锁定文档 (%d): %v", status, err)
	}
	return func() {
		windows.ReleaseMutex(h)
		runtime.UnlockOSThread()
		windows.CloseHandle(h)
	}, nil
}
