//go:build !windows

package main

import "path/filepath"

// The desktop application ships on Windows. Other builds share the
// in-process save queue for browser development and tests.
func resolveSaveTarget(path string) (saveTarget, error) {
	key, err := filepath.Abs(path)
	return saveTarget{path: path, key: key}, err
}
func lockSaveKey(string) (func(), error) { return func() {}, nil }
