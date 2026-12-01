package main

import (
	"crypto/sha256"
	"fmt"
	"path/filepath"
	"runtime"

	"golang.org/x/sys/windows"
)

// Serialize compare-and-replace across separate OpenDraw processes. Resolve
// the directory because rename replaces the directory entry at this path.
func lockDocumentTarget(path string) (func(), error) {
	abs, err := filepath.Abs(path)
	if err != nil {
		return nil, err
	}
	if dir, err := filepath.EvalSymlinks(filepath.Dir(abs)); err == nil {
		abs = filepath.Join(dir, filepath.Base(abs))
	}
	// The long filename and its DOS 8.3 alias address the same entry.
	if p, err := windows.UTF16PtrFromString(abs); err == nil {
		var entry windows.Win32finddata
		if find, err := windows.FindFirstFile(p, &entry); err == nil {
			windows.FindClose(find)
			abs = filepath.Join(filepath.Dir(abs), windows.UTF16ToString(entry.FileName[:]))
		}
	}
	name, err := windows.UTF16PtrFromString(fmt.Sprintf(`Local\OpenDraw.Save.%x`, sha256.Sum256([]byte(pathKey(abs)))))
	if err != nil {
		return nil, err
	}
	h, err := windows.CreateMutex(nil, false, name)
	if err != nil && err != windows.ERROR_ALREADY_EXISTS {
		return nil, err
	}
	// Windows mutex ownership is tied to a native thread.
	runtime.LockOSThread()
	status, err := windows.WaitForSingleObject(h, windows.INFINITE)
	if err != nil || (status != windows.WAIT_OBJECT_0 && status != windows.WAIT_ABANDONED) {
		runtime.UnlockOSThread()
		windows.CloseHandle(h)
		return nil, fmt.Errorf("无法锁定文档 (%d): %v", status, err)
	}
	return func() {
		windows.ReleaseMutex(h)
		runtime.UnlockOSThread()
		windows.CloseHandle(h)
	}, nil
}
