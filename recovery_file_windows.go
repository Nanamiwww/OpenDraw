//go:build windows

package main

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"os"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Lock out independent writers and renames for the whole observation,
// including the metadata change or deletion. Do not follow a leaf link.
// Listing only asks for attributes and does not block other readers.
func openRecoveryFile(path string, listing, deleting bool) (*os.File, error) {
	p, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return nil, err
	}
	access, share := uint32(windows.GENERIC_READ), uint32(windows.FILE_SHARE_READ)
	if listing {
		access = windows.FILE_READ_ATTRIBUTES
		share |= windows.FILE_SHARE_WRITE | windows.FILE_SHARE_DELETE
	}
	if deleting {
		access |= windows.DELETE
	}
	h, err := windows.CreateFile(p, access, share, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if err != nil {
		return nil, err
	}
	return os.NewFile(uintptr(h), path), nil
}

// The stamp is just a cheap invalidation hint for the picker. NTFS updates
// ChangeTime even if a restore tool puts LastWriteTime back. Neither the
// volume serial number nor the file ID is exposed to the page.
func recoveryFileStamp(f *os.File) (string, int64) {
	h := windows.Handle(f.Fd())
	var id struct {
		Volume uint64
		File   [16]byte
	}
	var basic struct {
		Created, Accessed, Written, Changed int64
		Attributes, Pad                     uint32
	}
	if windows.GetFileInformationByHandleEx(h, windows.FileBasicInfo, (*byte)(unsafe.Pointer(&basic)), uint32(unsafe.Sizeof(basic))) != nil ||
		basic.Changed == 0 || basic.Attributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 ||
		windows.GetFileInformationByHandleEx(h, windows.FileIdInfo, (*byte)(unsafe.Pointer(&id)), uint32(unsafe.Sizeof(id))) != nil || id.File == [16]byte{} {
		return "", 0
	}
	info, err := f.Stat()
	if err != nil {
		return "", 0
	}
	key := fmt.Sprintf("%x/%x/%x/%x/%x/%x", id.Volume, id.File, basic.Created, basic.Written, basic.Changed, info.Size())
	return fmt.Sprintf("%x", sha256.Sum256([]byte(key))), basic.Changed
}

// Keep an orphan's empty index slot reserved only until the body has
// been marked for deletion. A late restore wins CREATE_NEW; no existing
// entry is ever opened here. The OS removes the reservation on close.
func reserveMissingRecoveryMeta(path string) (func(), error) {
	p, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return nil, err
	}
	h, err := windows.CreateFile(p, windows.DELETE, 0, nil, windows.CREATE_NEW,
		windows.FILE_ATTRIBUTE_TEMPORARY|windows.FILE_FLAG_DELETE_ON_CLOSE|windows.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if errors.Is(err, os.ErrExist) {
		return nil, errRecoveryChanged
	}
	if err != nil {
		return nil, err
	}
	return func() { windows.CloseHandle(h) }, nil
}

// Both handles deny competing writers and renames. Keep the checked
// index open while marking the body, so a failure can cancel its delete.
func deleteRecoveryPair(index, body *os.File) error {
	set := func(f *os.File, dispose byte) error {
		return windows.SetFileInformationByHandle(windows.Handle(f.Fd()), windows.FileDispositionInfo, &dispose, 1)
	}
	if index != nil {
		if err := set(index, 1); err != nil {
			return err
		}
	}
	if err := set(body, 1); err != nil {
		if index != nil {
			if undo := set(index, 0); undo != nil {
				return errors.Join(err, undo)
			}
		}
		return err
	}
	return nil
}

// Never pass MOVEFILE_REPLACE_EXISTING, including when restoring an index.
func moveRecoveryNew(from, to string) error {
	src, err := windows.UTF16PtrFromString(from)
	if err != nil {
		return err
	}
	dst, err := windows.UTF16PtrFromString(to)
	if err != nil {
		return err
	}
	return windows.MoveFileEx(src, dst, 0)
}
