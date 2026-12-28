//go:build windows

package distribution

import (
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

type directoryID struct {
	Volume uint64
	File   [16]byte
}

func directoryIdentity(h windows.Handle) (directoryID, error) {
	var id directoryID
	if h == 0 || windows.GetFileInformationByHandleEx(h, windows.FileIdInfo, (*byte)(unsafe.Pointer(&id)), uint32(unsafe.Sizeof(id))) != nil || id.File == [16]byte{} {
		return directoryID{}, ErrLocal
	}
	return id, nil
}

// Only the process that creates this kernel object may proceed. An
// existing handle means busy even on the same thread. No recursive
// ownership or unbounded wait, and a crash cannot leave a lock file.
// Use the pinned volume and directory identity, not the name supplied by
// the caller (including drive letter case and DOS short-name aliases).
func claimInstallation(dir string) (func(), error) {
	if !localDir(dir) {
		return nil, ErrInvalid
	}
	chain := pins{}
	if err := chain.dir(dir, false); err != nil {
		chain.close()
		return nil, err
	}
	id, err := directoryIdentity(chain[dir])
	if err != nil {
		chain.close()
		return nil, ErrLocal
	}
	name, err := windows.UTF16PtrFromString(fmt.Sprintf(`Global\OpenDraw.Install.%016x.%x`, id.Volume, id.File))
	if err != nil {
		chain.close()
		return nil, ErrLocal
	}
	mutex, err := windows.CreateMutex(nil, false, name)
	if err != nil || mutex == 0 {
		if mutex != 0 {
			windows.CloseHandle(mutex)
		}
		chain.close()
		if errors.Is(err, windows.ERROR_ALREADY_EXISTS) || errors.Is(err, windows.ERROR_ACCESS_DENIED) {
			return nil, ErrBusy
		}
		return nil, ErrLocal
	}
	return func() { chain.close(); windows.CloseHandle(mutex) }, nil
}

// A file that has been checked must be the one we move. Disallow writes,
// deletion, extra hard links, reparse points, device paths and replacement
// from open through hash verification and the handle-based rename.
func inventoryFile(path string, item File, extra uint32) (*os.File, error) {
	name, err := windows.UTF16PtrFromString(path)
	if err != nil || item.Size < 1 || item.Size > MaxFile {
		return nil, ErrInvalid
	}
	h, err := windows.CreateFile(name, windows.GENERIC_READ|extra, windows.FILE_SHARE_READ, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_OPEN_REPARSE_POINT|windows.FILE_FLAG_SEQUENTIAL_SCAN, 0)
	if err != nil {
		return nil, err
	}
	var info windows.ByHandleFileInformation
	if windows.GetFileInformationByHandle(h, &info) != nil || info.FileAttributes&(windows.FILE_ATTRIBUTE_DIRECTORY|windows.FILE_ATTRIBUTE_REPARSE_POINT|windows.FILE_ATTRIBUTE_DEVICE) != 0 || info.NumberOfLinks != 1 ||
		uint64(info.FileSizeHigh)<<32|uint64(info.FileSizeLow) != uint64(item.Size) {
		windows.CloseHandle(h)
		return nil, ErrChanged
	}
	return os.NewFile(uintptr(h), path), nil
}

type moveFn func(*os.File, string) error

func moveNew(file *os.File, to string) error {
	if !filepath.IsAbs(to) || len(filepath.VolumeName(to)) != 2 || filepath.Clean(to) != to {
		return ErrInvalid
	}
	name, err := windows.UTF16FromString(to)
	if err != nil || len(name) > 32767 {
		return ErrInvalid
	}
	// FILE_RENAME_INFO: never set ReplaceIfExists, even during rollback.
	type renameInfo struct {
		Flags  uint32
		Root   windows.Handle
		Length uint32
		Name   uint16
	}
	offset := int(unsafe.Offsetof(renameInfo{}.Name))
	buf := make([]byte, offset+2*len(name))
	info := (*renameInfo)(unsafe.Pointer(&buf[0]))
	info.Length = uint32(2 * (len(name) - 1))
	copy(unsafe.Slice(&info.Name, len(name)), name)
	return windows.SetFileInformationByHandle(windows.Handle(file.Fd()), windows.FileRenameInfo, &buf[0], uint32(len(buf)))
}

func checkedMove(from, to string, item File, move moveFn) error {
	if _, err := os.Lstat(to); !os.IsNotExist(err) {
		if err == nil {
			return ErrChanged
		}
		return err
	}
	source, err := inventoryFile(from, item, windows.DELETE)
	if err != nil {
		return err
	}
	defer source.Close()
	digest, err := hashWithReadError(source, item.Size)
	if err != nil {
		return err
	}
	if digest != item.SHA256 {
		return ErrChanged
	}
	return move(source, to)
}

// Retry only a sharing or byte-range lock conflict. The budget covers
// the entire pass, not each file. Rollback gets its own fresh allowance.
type moveBudget struct{ waited time.Duration }

func (b *moveBudget) retry(action func() error) error {
	for delay := 25 * time.Millisecond; ; delay *= 2 {
		err := action()
		if b == nil || (!errors.Is(err, windows.ERROR_LOCK_VIOLATION) && !errors.Is(err, windows.ERROR_SHARING_VIOLATION)) {
			return err
		}
		if delay > 400*time.Millisecond || b.waited+delay > 2*time.Second {
			return ErrBusy
		}
		b.waited += delay
		time.Sleep(delay)
	}
}

func (b *moveBudget) transfer(src, dst string, item File, move moveFn) error {
	from, to := filepath.Join(src, item.Name), filepath.Join(dst, item.Name)
	err := b.retry(func() error { return checkedMove(from, to, item, move) })
	switch {
	case err == nil:
		return nil
	case errors.Is(err, ErrInvalid), errors.Is(err, ErrChanged), errors.Is(err, os.ErrNotExist), errors.Is(err, os.ErrExist):
		return ErrChanged
	case errors.Is(err, os.ErrPermission), errors.Is(err, ErrBusy):
		return ErrBusy
	default:
		return ErrLocal
	}
}

// Keep a separate complete, verified copy of the old signed inventory
// until the new installation and the permanent backup both verify. Even
// a collision part-way through rollback cannot strand the only old copy
// split across the installation and backup folders.
func snapshotInventory(dir, previous string, files []File, locks pins, budget *moveBudget) error {
	root, err := os.OpenRoot(previous)
	if err != nil {
		return ErrLocal
	}
	defer root.Close()
	for _, item := range files {
		if locks.dir(filepath.Dir(filepath.Join(previous, item.Name)), true) != nil {
			return ErrLocal
		}
		out, err := root.OpenFile(filepath.FromSlash(item.Name), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if err != nil {
			return ErrLocal
		}
		err = budget.retry(func() error {
			src, e := inventoryFile(filepath.Join(dir, item.Name), item, 0)
			if e != nil {
				return e
			}
			defer src.Close()
			// Rewind the same exclusively created file. A retry must always
			// re-read all bytes and never append to a partial copy.
			if _, e = out.Seek(0, io.SeekStart); e != nil {
				return e
			}
			sum, e := hashWithReadError(io.TeeReader(src, out), item.Size)
			if e != nil {
				return e
			}
			if sum != item.SHA256 {
				return ErrChanged
			}
			return nil
		})
		synced := out.Sync()
		closed := out.Close()
		if errors.Is(err, ErrBusy) {
			return ErrBusy
		}
		if errors.Is(err, ErrChanged) || errors.Is(err, os.ErrNotExist) {
			return ErrChanged
		}
		if err != nil || synced != nil || closed != nil {
			return ErrLocal
		}
	}
	return nil
}

type privateTree struct {
	path string
	id   directoryID
}

func (tree *privateTree) remember(path string, locks pins) error {
	if err := locks.dir(path, false); err != nil {
		return err
	}
	id, err := directoryIdentity(locks[path])
	if err != nil {
		return err
	}
	tree.path, tree.id = path, id
	return nil
}

func dispose(h windows.Handle) {
	var flag byte = 1
	_ = windows.SetFileInformationByHandle(h, windows.FileDispositionInfo, &flag, 1)
}

// Cleanup never follows a substituted tree and never deletes an unverified
// file by name after closing its verification handle. If another application
// has claimed a file or directory, preserve it for inspection.
func (tree privateTree) clean(files []File) {
	if tree.path == "" {
		return
	}
	guard := pins{}
	defer guard.close()
	if guard.dir(tree.path, false) != nil {
		return
	}
	if id, err := directoryIdentity(guard[tree.path]); err != nil || id != tree.id {
		return
	}
	root, err := os.OpenRoot(tree.path)
	if err != nil {
		return
	}
	for _, item := range files {
		path := filepath.Join(tree.path, item.Name)
		if guard.dir(filepath.Dir(path), false) != nil {
			continue
		}
		f, err := inventoryFile(path, item, windows.DELETE)
		if err != nil {
			continue
		}
		if sum, err := Hash(f, item.Size); err == nil && sum == item.SHA256 {
			dispose(windows.Handle(f.Fd()))
		}
		f.Close()
	}
	for key, h := range guard {
		if len(key) > len(tree.path) {
			windows.CloseHandle(h)
			delete(guard, key)
		}
	}
	for _, sub := range []string{
		"nmr", "frontend/dist/js", "frontend/dist/models", "frontend/dist/lib/opsin", "frontend/dist/lib/cie1931",
		"frontend/dist/lib", "frontend/dist", "frontend", "runtime", "mcp", "python", "third_party/inchi", "third_party", "docs",
	} {
		if fi, e := root.Lstat(sub); e == nil && fi.IsDir() {
			root.Remove(sub)
		}
	}
	root.Close()
	windows.CloseHandle(guard[tree.path])
	delete(guard, tree.path)
	name, err := windows.UTF16PtrFromString(tree.path)
	if err != nil {
		return
	}
	h, err := windows.CreateFile(name, windows.DELETE|windows.FILE_READ_ATTRIBUTES, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_OPEN_REPARSE_POINT|windows.FILE_FLAG_BACKUP_SEMANTICS, 0)
	if err != nil {
		return
	}
	defer windows.CloseHandle(h)
	if id, e := directoryIdentity(h); e == nil && id == tree.id {
		dispose(h)
	}
}
