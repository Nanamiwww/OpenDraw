//go:build windows

package main

import (
	"context"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"time"

	"golang.org/x/sys/windows"
)

var errComputationOutput = errors.New("computation output exceeded its limit")

type computationSlot struct {
	sync.Mutex
	token  string
	cancel context.CancelFunc
	done   chan struct{}
}

var conformerJob, orbitalJob computationSlot

func (s *computationSlot) begin(a *App, token string, cancel context.CancelFunc) bool {
	s.Lock()
	defer s.Unlock()
	// Check under the same lock used by stopComputations. No request can
	// slip in between shutdown's signal and its snapshot of the workers.
	if a.computationsClosed.Load() || s.cancel != nil {
		return false
	}
	s.token, s.cancel, s.done = token, cancel, make(chan struct{})
	return true
}

func (s *computationSlot) complete(cancel context.CancelFunc) {
	cancel()
	s.Lock()
	close(s.done)
	s.token, s.cancel, s.done = "", nil, nil
	s.Unlock()
}

func (s *computationSlot) stop(token string, shutdown bool) <-chan struct{} {
	s.Lock()
	cancel, done, match := s.cancel, s.done, shutdown || token == s.token
	s.Unlock()
	if match && cancel != nil {
		cancel()
	}
	return done
}

func (a *App) stopComputations() [2]<-chan struct{} {
	a.computationsClosed.Store(true)
	return [2]<-chan struct{}{conformerJob.stop("", true), orbitalJob.stop("", true)}
}

func (a *App) finishComputations() {
	// Also cover startup failures and early returns without OnShutdown.
	// The image must stay pinned until the job releases its lease. A hung
	// driver must not hold the window open for an entire optimization.
	workers := a.stopComputations()
	cleaned := make(chan struct{})
	go func() {
		for _, done := range workers {
			if done != nil {
				<-done
			}
		}
		closeXtbCache()
		close(cleaned)
	}()
	select {
	case <-cleaned:
	case <-time.After(3 * time.Second):
	}
}

// A fresh job owns only the child and its descendants. There is no period
// between creation and assignment. Bound both pipes, including on failures.
// No console text or paths from either stream are shared with the renderer.
func runComputation(ctx context.Context, cmd *exec.Cmd, input []byte, combined bool, limit int64) ([]byte, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if limit < 1 || limit > 4<<20 || len(input) > 64<<10 {
		return nil, os.ErrInvalid
	}
	job := newKillJob()
	if job.h == 0 {
		return nil, os.ErrPermission
	}
	defer job.close()
	in, feed, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	defer in.Close()
	defer feed.Close()
	out, write, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	defer out.Close()
	defer write.Close()
	var diag *os.File
	errWrite := write
	if !combined {
		diag, errWrite, err = os.Pipe()
		if err != nil {
			return nil, err
		}
		defer diag.Close()
		defer errWrite.Close()
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if err := startInJob(cmd, job, in, write, errWrite); err != nil {
		return nil, err
	}
	in.Close()
	write.Close()
	if !combined {
		errWrite.Close()
	}
	type response struct {
		data   []byte
		err    error
		exited bool
	}
	done := make(chan response, 4)
	n := 3
	go func() { done <- response{err: waitJobCommand(cmd), exited: true} }()
	go func() {
		var e error
		if len(input) > 0 {
			_, e = feed.Write(input)
		}
		feed.Close()
		done <- response{err: e}
	}()
	read := func(f *os.File, cap int64, keep bool) {
		b, e := io.ReadAll(io.LimitReader(f, cap+1))
		if int64(len(b)) > cap {
			e = errComputationOutput
		}
		if !keep {
			b = nil
		}
		done <- response{data: b, err: e}
	}
	go read(out, limit, true)
	if !combined {
		n++
		go read(diag, min(limit, 256<<10), false)
	}
	cancel := ctx.Done()
	var output []byte
	for n > 0 {
		select {
		case <-cancel:
			cancel = nil
			err = ctx.Err()
			job.close()
		case r := <-done:
			n--
			// A completed parent must not leave descendants keeping pipes open.
			if r.exited || r.err != nil {
				job.close()
			}
			if r.err != nil && (err == nil || r.err == errComputationOutput) {
				err = r.err
			}
			if r.data != nil {
				output = r.data
			}
		}
	}
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if err != nil {
		return nil, err
	}
	return output, nil
}

// Verify file identity through the same handle used to hash each artifact.
// Keep directory components pinned (no delete sharing) and file bytes locked
// (neither write nor delete sharing) until the corresponding process exits.
type runtimePins struct {
	dirs  map[string]windows.Handle
	files []*os.File
}

func (p *runtimePins) close() {
	for i := len(p.files) - 1; i >= 0; i-- {
		p.files[i].Close()
	}
	for _, h := range p.dirs {
		windows.CloseHandle(h)
	}
	p.dirs = nil
	p.files = nil
}
func (p *runtimePins) dir(path string) error {
	if !filepath.IsAbs(path) || len(filepath.VolumeName(path)) != 2 || filepath.Clean(path) != path {
		return os.ErrInvalid
	}
	if _, ok := p.dirs[path]; ok {
		return nil
	}
	if p.dirs == nil {
		p.dirs = map[string]windows.Handle{}
	}
	name, e := windows.UTF16PtrFromString(path)
	if e != nil {
		return e
	}
	if filepath.Dir(path) == path {
		if windows.GetDriveType(name) != windows.DRIVE_FIXED {
			return os.ErrPermission
		}
		return nil
	}
	if len(p.dirs) > 1024 {
		return os.ErrInvalid
	}
	if e := p.dir(filepath.Dir(path)); e != nil {
		return e
	}
	h, e := windows.CreateFile(name, windows.FILE_READ_ATTRIBUTES, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_BACKUP_SEMANTICS|windows.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if e != nil {
		return e
	}
	var info windows.ByHandleFileInformation
	if windows.GetFileInformationByHandle(h, &info) != nil || info.FileAttributes&(windows.FILE_ATTRIBUTE_DIRECTORY|windows.FILE_ATTRIBUTE_REPARSE_POINT) != windows.FILE_ATTRIBUTE_DIRECTORY {
		windows.CloseHandle(h)
		return os.ErrPermission
	}
	p.dirs[path] = h
	return nil
}
func (p *runtimePins) file(path string) (*os.File, error) {
	if filepath.Clean(path) != path || len(p.files) >= 2100 {
		return nil, os.ErrInvalid
	}
	if e := p.dir(filepath.Dir(path)); e != nil {
		return nil, e
	}
	name, e := windows.UTF16PtrFromString(path)
	if e != nil {
		return nil, e
	}
	h, e := windows.CreateFile(name, windows.GENERIC_READ, windows.FILE_SHARE_READ, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_OPEN_REPARSE_POINT|windows.FILE_FLAG_SEQUENTIAL_SCAN, 0)
	if e != nil {
		return nil, e
	}
	var info windows.ByHandleFileInformation
	if windows.GetFileInformationByHandle(h, &info) != nil || info.FileAttributes&(windows.FILE_ATTRIBUTE_DIRECTORY|windows.FILE_ATTRIBUTE_REPARSE_POINT|windows.FILE_ATTRIBUTE_DEVICE) != 0 {
		windows.CloseHandle(h)
		return nil, os.ErrPermission
	}
	f := os.NewFile(uintptr(h), path)
	p.files = append(p.files, f)
	return f, nil
}
