//go:build !windows

package main

import (
	"os"
	"path/filepath"
)

func allowedFileVolume(vol string) bool { return vol == "" }
func holdFileParents(path string) (func(), error) {
	for dir := filepath.Dir(path); ; dir = filepath.Dir(dir) {
		if dir == filepath.Dir(dir) {
			break
		}
		st, err := os.Lstat(dir)
		if err != nil {
			return nil, err
		}
		if !st.IsDir() || st.Mode()&os.ModeSymlink != 0 {
			return nil, os.ErrPermission
		}
	}
	return func() {}, nil
}

// The released desktop host is Windows. Non-Windows development builds
// retain the logical directory budget and rely on the OS for ENOSPC.
func recoveryFreeBytes(string) (uint64, error) { return ^uint64(0), nil }
