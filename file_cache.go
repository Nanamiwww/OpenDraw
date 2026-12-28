package main

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// Create one component at a time. A path through an application-cache
// junction must not cause a subdirectory to be created outside the cache.
func ensureLocalCacheDir(dir string) error {
	base, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	rel, err := filepath.Rel(base, dir)
	if err != nil || !filepath.IsLocal(rel) {
		return os.ErrPermission
	}
	for _, part := range strings.Split(rel, string(filepath.Separator)) {
		if part == "." {
			continue
		}
		base = filepath.Join(base, part)
		unpin, err := holdFileParents(base)
		if err != nil {
			return err
		}
		err = os.Mkdir(base, 0o700)
		unpin()
		if err != nil && !errors.Is(err, os.ErrExist) {
			return err
		}
	}
	unpin, err := holdFileParents(filepath.Join(dir, ".cache"))
	if err == nil {
		unpin()
	}
	return err
}

func lockCacheEntry(path string) (func(), error) {
	unpin, err := holdFileParents(path)
	if err != nil {
		return nil, err
	}
	target, err := resolveSaveTarget(path)
	if err != nil {
		unpin()
		return nil, err
	}
	unlock, err := target.lock()
	if err != nil {
		unpin()
		return nil, err
	}
	return func() { unlock(); unpin() }, nil
}

// The caller pins the parent directory. Check the file once as a directory
// entry and once on its open handle. Reads are bounded even on growth and
// a replacement is never returned as though it were the listed file.
func readRegularBounded(path string, limit int64, expected os.FileInfo) ([]byte, error) {
	entry, err := os.Lstat(path)
	if err != nil {
		return nil, err
	}
	if !entry.Mode().IsRegular() || entry.Size() > limit || expected != nil && !unchangedFile(expected, entry) {
		return nil, os.ErrInvalid
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !unchangedFile(entry, info) {
		return nil, os.ErrInvalid
	}
	b, err := io.ReadAll(io.LimitReader(f, info.Size()+1))
	if err != nil {
		return nil, err
	}
	after, err := os.Lstat(path)
	if err != nil || int64(len(b)) != info.Size() || !unchangedFile(info, after) {
		return nil, os.ErrInvalid
	}
	return b, nil
}
