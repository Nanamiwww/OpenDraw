package main

import (
	"crypto/sha256"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"syscall"

	"golang.org/x/sys/windows"

	"opendraw/internal/distribution"
)

func hashBytes(data []byte) string { return fmt.Sprintf("%x", sha256.Sum256(data)) }

type inventory map[string]distribution.File

func (files inventory) digest() string {
	keys := make([]string, 0, len(files))
	for name := range files {
		keys = append(keys, name)
	}
	slices.Sort(keys)
	h := sha256.New()
	for _, name := range keys {
		fmt.Fprintf(h, "%s  %s\n", files[name].SHA256, name)
	}
	return fmt.Sprintf("%x", h.Sum(nil))
}

func localPath(path string) (string, error) {
	path, err := filepath.Abs(path)
	if err != nil {
		return "", err
	}
	vol := filepath.VolumeName(path)
	if len(vol) != 2 || vol[1] != ':' || strings.Contains(path[2:], ":") {
		return "", fmt.Errorf("expected a local path")
	}
	drive, err := windows.UTF16PtrFromString(vol + "\\")
	if err != nil {
		return "", err
	}
	switch windows.GetDriveType(drive) {
	case windows.DRIVE_FIXED, windows.DRIVE_REMOVABLE, windows.DRIVE_RAMDISK:
	default:
		return "", fmt.Errorf("expected a local volume")
	}
	var chain []string
	for dir := filepath.Dir(path); dir != filepath.Dir(dir); dir = filepath.Dir(dir) {
		chain = append(chain, dir)
	}
	for i := len(chain) - 1; i >= 0; i-- {
		dir := chain[i]
		info, err := os.Lstat(dir)
		if err != nil || !info.IsDir() || linked(info) {
			return "", fmt.Errorf("unexpected path component")
		}
	}
	return path, nil
}

// Keep sharing read-only while evaluating bytes, trust and the PE version.
// Tool inputs must be ordinary local files, never archives mounted as links.
func locked(path string, limit int64) (*os.File, int64, error) {
	path, err := localPath(path)
	if err != nil {
		return nil, 0, err
	}
	p, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return nil, 0, err
	}
	h, err := windows.CreateFile(p, windows.GENERIC_READ, windows.FILE_SHARE_READ, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if err != nil {
		return nil, 0, err
	}
	f := os.NewFile(uintptr(h), path)
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() || linked(info) || info.Size() > limit {
		f.Close()
		return nil, 0, fmt.Errorf("not a bounded regular file")
	}
	return f, info.Size(), nil
}

func linked(info fs.FileInfo) bool {
	in, ok := info.Sys().(*syscall.Win32FileAttributeData)
	return !ok || in.FileAttributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0
}

func readSmall(path string, max int64) ([]byte, error) {
	f, n, err := locked(path, max)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	b, e := io.ReadAll(io.LimitReader(f, n+1))
	if e != nil || int64(len(b)) != n {
		return nil, fmt.Errorf("cannot read complete file")
	}
	return b, nil
}

func checkedFile(path string, expected distribution.File, inspect func(*os.File) error) error {
	f, n, err := locked(path, expected.Size)
	if err != nil {
		return err
	}
	defer f.Close()
	digest, err := distribution.Hash(f, n)
	if err != nil || n != expected.Size || digest != expected.SHA256 {
		return fmt.Errorf("SHA-256 or size mismatch")
	}
	if inspect != nil {
		if _, err = f.Seek(0, 0); err != nil {
			return err
		}
		return inspect(f)
	}
	return nil
}

func checkTree(dir string, files inventory, visit func(string, *os.File) error) error {
	dir, e := localPath(dir)
	if e != nil {
		return e
	}
	count := 0
	err := filepath.WalkDir(dir, func(path string, d fs.DirEntry, e error) error {
		if e != nil {
			return e
		}
		info, e := d.Info()
		if e != nil || linked(info) {
			return fmt.Errorf("link or inaccessible file in extracted tree")
		}
		if info.IsDir() {
			return nil
		}
		rel, err := filepath.Rel(dir, path)
		if err != nil {
			return err
		}
		name := filepath.ToSlash(rel)
		file, ok := files[name]
		if !ok {
			return fmt.Errorf("unexpected file %q in extracted tree", name)
		}
		count++
		if err = checkedFile(path, file, func(f *os.File) error { return visit(name, f) }); err != nil {
			return fmt.Errorf("%s: %w", name, err)
		}
		return nil
	})
	if err != nil {
		return err
	}
	if count != len(files) {
		return fmt.Errorf("extracted tree has %d of %d files", count, len(files))
	}
	return nil
}
