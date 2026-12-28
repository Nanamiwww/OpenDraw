package main

import (
	"bytes"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sync"
)

// All saves to one normalized target reserve a FIFO turn before decoding or
// writing. Different App windows in this process share the queue; each
// transaction owns its temporary file and only removes that file on failure.
var saveTargets = struct {
	sync.Mutex
	queues map[string]*saveTargetQueue
}{queues: make(map[string]*saveTargetQueue)}

type saveTargetQueue struct {
	tail  chan struct{}
	users int
}

type saveTarget struct {
	path string // preserved long name of the directory entry to replace
	key  string // shared by all supported spellings of that entry
}

// Each target takes its process queue followed by its system mutex.
// Recovery may then reserve the directory under a separate key, in that order.
// Compute the entry identity once so both reservations address the same name.
func (target saveTarget) lock() (func(), error) {
	release := reserveSaveTurn(target.key)
	unlock, err := lockSaveKey(target.key)
	if err != nil {
		release()
		return nil, err
	}
	return func() { unlock(); release() }, nil
}

func sameSaveEntry(a, b string) bool {
	first, ea := resolveSaveTarget(a)
	second, eb := resolveSaveTarget(b)
	return ea == nil && eb == nil && first.key == second.key
}

func reserveSaveTurn(key string) func() {
	saveTargets.Lock()
	q := saveTargets.queues[key]
	if q == nil {
		q = &saveTargetQueue{}
		saveTargets.queues[key] = q
	}
	before, done := q.tail, make(chan struct{})
	q.tail, q.users = done, q.users+1
	saveTargets.Unlock()
	if before != nil {
		<-before
	}
	return func() {
		saveTargets.Lock()
		close(done)
		q.users--
		if q.users == 0 {
			delete(saveTargets.queues, key)
		}
		saveTargets.Unlock()
	}
}

// Read back the final directory entry while still holding the per-target
// reservation. Compare with the exact payload (including XML encodings, binary
// headers and line endings) without making another copy of a large export.
// A concurrent external replacement is a failed check, never a reason to
// overwrite, retry the write, or delete the replacement.
var errSaveReadback = pageErrorf("file.readback", "文件已写入，但回读未通过。请保留当前图稿并另存副本。")

func verifySavedFile(path string, data []byte, observed ...*os.FileInfo) error {
	info, err := os.Lstat(path)
	if err != nil || !info.Mode().IsRegular() || info.Size() != int64(len(data)) {
		return errSaveReadback
	}
	f, err := os.Open(path)
	if err != nil {
		return errSaveReadback
	}
	defer f.Close()
	current, err := f.Stat()
	if err != nil || !os.SameFile(info, current) {
		return errSaveReadback
	}
	var buf [64 * 1024]byte
	for len(data) > 0 {
		size := min(len(buf), len(data))
		if _, err := io.ReadFull(f, buf[:size]); err != nil || !bytes.Equal(buf[:size], data[:size]) {
			return errSaveReadback
		}
		data = data[size:]
	}
	if n, err := f.Read(buf[:1]); n != 0 || err != io.EOF {
		return errSaveReadback
	}
	after, err := os.Lstat(path)
	if err != nil || !os.SameFile(current, after) || after.Size() != current.Size() || !after.ModTime().Equal(current.ModTime()) {
		return errSaveReadback
	}
	if len(observed) > 0 {
		*observed[0] = current
	}
	return nil
}

// The user selected this directory entry in the native picker. Never
// populate this from page input. An empty choice means create only.
type dialogDestination struct {
	info  os.FileInfo
	stamp string
}

func observeDialogDestination(path string) (*dialogDestination, error) {
	info, err := os.Lstat(path)
	if errors.Is(err, os.ErrNotExist) {
		return &dialogDestination{}, nil
	}
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() {
		return nil, errSaveMetadata
	}
	// Windows: attributes only, no data read, no reparse point traversal.
	// Freeze identity now, before any wait (Lstat alone may defer file ID).
	f, err := openRecoveryFile(path, true, false)
	if errors.Is(err, os.ErrNotExist) {
		return nil, errDocumentChanged
	}
	if err != nil {
		return nil, err
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || !unchangedFile(info, st) {
		return nil, errDocumentChanged
	}
	stamp, _ := recoveryFileStamp(f)
	return &dialogDestination{st, stamp}, nil
}

func (choice *dialogDestination) publish(from, to string) error {
	if choice != nil {
		if choice.info == nil {
			// Same-directory move without replacement. A second stat alone
			// cannot protect a new filename against concurrent creation.
			err := moveRecoveryNew(from, to)
			if errors.Is(err, os.ErrExist) {
				return errDocumentChanged
			}
			return err
		}
		now, err := observeDialogDestination(to)
		if err != nil {
			return err
		}
		if !unchangedFile(choice.info, now.info) || choice.stamp != now.stamp {
			return errDocumentChanged
		}
	}
	return os.Rename(from, to)
}

func writeSaveTransaction(path string, data []byte, expected string, prior ...os.FileInfo) error {
	return writeSelectedSave(path, data, expected, nil, prior...)
}

// The caller holds its target's save turn. Temp creation, data flush and close
// all finish before the atomic replacement; the old target survives failures.
func writeSelectedSave(path string, data []byte, expected string, choice *dialogDestination, prior ...os.FileInfo) error {
	f, err := os.CreateTemp(filepath.Dir(path), ".opendraw-save-*.sstmp")
	if err != nil {
		return err
	}
	tmp := f.Name()
	defer os.Remove(tmp)
	if err = f.Chmod(0o644); err == nil {
		_, err = f.Write(data)
	}
	if err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return replaceChecked(tmp, path, expected, choice, prior...)
}

var errDocumentChanged = pageErrorf("file.changed", "磁盘上的文档已修改或删除。请用新的文件名另存为副本以保留当前修改。如需查看磁盘版本，可先保存副本再重新打开原文件。")

func checkDocumentRevision(path, expected string, prior ...os.FileInfo) error {
	info, err := os.Lstat(path)
	if os.IsNotExist(err) {
		return errDocumentChanged
	}
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() || info.Size() > maxDocumentBytes {
		return errDocumentChanged
	}
	f, err := os.Open(path)
	if os.IsNotExist(err) {
		return errDocumentChanged
	}
	if err != nil {
		return err
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || !unchangedFile(info, st) || len(prior) > 0 && prior[0] != nil && !os.SameFile(prior[0], st) {
		return errDocumentChanged
	}
	h := sha256.New()
	n, err := io.Copy(h, io.LimitReader(f, maxDocumentBytes+1))
	if err != nil {
		return err
	}
	after, err := os.Lstat(path)
	if err != nil || n != st.Size() || !unchangedFile(st, after) || fmt.Sprintf("%x", h.Sum(nil)) != expected {
		return errDocumentChanged
	}
	return nil
}
