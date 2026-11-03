package main

import (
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

func reserveSaveTurn(path string) func() {
	abs, err := filepath.Abs(path)
	if err != nil {
		abs = path
	}
	key := pathKey(abs)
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

// The caller holds its target's save turn. Temp creation, data flush and close
// all finish before the atomic replacement; the old target survives failures.
func writeSaveTransaction(path string, data []byte) error {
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
	return renameRetry(tmp, path)
}
