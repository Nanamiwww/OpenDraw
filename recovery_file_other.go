//go:build !windows

package main

import "os"

// Development builds without a native change stamp use a bounded digest.
func openRecoveryFile(path string, listing, deleting bool) (*os.File, error) {
	return os.Open(path)
}

func recoveryFileStamp(f *os.File) (string, int64) { return "", 0 }

// The cache and staging files are in the same directory.
func moveRecoveryNew(from, to string) error {
	if err := os.Link(from, to); err != nil {
		return err
	}
	return os.Remove(from)
}

func reserveMissingRecoveryMeta(path string) (func(), error) {
	return func() {}, recoveryAbsent(path)
}

func deleteRecoveryPair(index, body *os.File) error {
	if index != nil {
		if err := deleteRecoveryBody(index); err != nil {
			return err
		}
	}
	return deleteRecoveryBody(body)
}

func deleteRecoveryBody(f *os.File) error {
	before, err := f.Stat()
	if err != nil {
		return err
	}
	current, err := os.Lstat(f.Name())
	if err != nil || !unchangedFile(before, current) {
		return os.ErrInvalid
	}
	return os.Remove(f.Name())
}
