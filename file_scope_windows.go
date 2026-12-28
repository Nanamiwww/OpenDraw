//go:build windows

package main

import (
	"os"
	"path/filepath"
	"strings"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Permit normal DOS drives and UNC shares, including their extended-length
// spellings. Reject the device namespace and any reserved NT object prefix.
func allowedFileVolume(vol string) bool {
	if strings.HasPrefix(vol, `\\?\`) {
		vol = vol[4:]
		if len(vol) > 4 && strings.EqualFold(vol[:4], `UNC\`) {
			vol = `\\` + vol[4:]
		}
	}
	if len(vol) == 2 && vol[1] == ':' {
		return vol[0] >= 'a' && vol[0] <= 'z' || vol[0] >= 'A' && vol[0] <= 'Z'
	}
	if !strings.HasPrefix(vol, `\\`) {
		return false
	}
	parts := strings.Split(vol[2:], `\`)
	if len(parts) != 2 {
		return false
	}
	for _, part := range parts {
		if part == "" || part == "." || part == ".." || strings.ContainsAny(part, ":*?<>|\"") {
			return false
		}
	}
	return true
}

// Keep each ancestor pinned while a file is checked and used. Open the
// reparse point itself and reject name surrogates (junctions and symlinks).
// Cloud placeholders with no name redirection remain usable.
func holdFileParents(path string) (func(), error) {
	var dirs []string
	for dir := filepath.Dir(path); ; dir = filepath.Dir(dir) {
		if dir == filepath.Dir(dir) {
			break
		}
		if len(dirs) >= 512 {
			return nil, errSaveMetadata
		}
		dirs = append(dirs, dir)
	}
	var handles []windows.Handle
	release := func() {
		for i := len(handles) - 1; i >= 0; i-- {
			windows.CloseHandle(handles[i])
		}
	}
	for i := len(dirs) - 1; i >= 0; i-- {
		p, err := windows.UTF16PtrFromString(dirs[i])
		if err != nil {
			release()
			return nil, err
		}
		h, err := windows.CreateFile(p, windows.FILE_READ_ATTRIBUTES, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE,
			nil, windows.OPEN_EXISTING, windows.FILE_FLAG_BACKUP_SEMANTICS|windows.FILE_FLAG_OPEN_REPARSE_POINT, 0)
		if err != nil {
			release()
			return nil, err
		}
		handles = append(handles, h)
		var info windows.ByHandleFileInformation
		if windows.GetFileInformationByHandle(h, &info) != nil || info.FileAttributes&windows.FILE_ATTRIBUTE_DIRECTORY == 0 {
			release()
			return nil, os.ErrPermission
		}
		if info.FileAttributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
			var tag struct{ Attributes, Tag uint32 }
			if windows.GetFileInformationByHandleEx(h, windows.FileAttributeTagInfo, (*byte)(unsafe.Pointer(&tag)), uint32(unsafe.Sizeof(tag))) != nil ||
				tag.Tag == 0 || tag.Tag&0x20000000 != 0 {
				release()
				return nil, os.ErrPermission
			}
		}
	}
	return release, nil
}

func recoveryFreeBytes(dir string) (uint64, error) {
	name, err := windows.UTF16PtrFromString(dir)
	if err != nil {
		return 0, err
	}
	var available uint64
	err = windows.GetDiskFreeSpaceEx(name, &available, nil, nil)
	return available, err
}
