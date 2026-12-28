//go:build windows

package main

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

// Exercise the production path with two harmless, private test children.
// Both acknowledge startup; a renderer loss must cancel them without JS.
func TestComputationShutdown(t *testing.T) {
	if signal := os.Getenv("OPENDRAW_EXIT_CHILD"); (signal == "conformer" || signal == "orbital") &&
		len(os.Args) == 2 && os.Args[1] == "-test.run=^TestComputationShutdown$" {
		// Only create a fresh leaf in the parent's isolated working directory.
		marker, err := os.OpenFile(signal+".ready", os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if err != nil || marker.Close() != nil {
			os.Exit(21)
		}
		time.Sleep(20 * time.Second)
		os.Exit(22)
	}
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	for _, normal := range []bool{true, false} {
		a := &App{ctx: context.Background()}
		dir := t.TempDir()
		workers := []*computationSlot{&conformerJob, &orbitalJob}
		commands := make([]*exec.Cmd, 2)
		finished := make(chan error, 2)
		for i, slot := range workers {
			token := []string{"conformer", "orbital"}[i]
			marker := filepath.Join(dir, token+".ready")
			cmd := exec.Command(exe, "-test.run=^TestComputationShutdown$")
			commands[i] = cmd
			cmd.Dir = dir
			cmd.Env = append(os.Environ(), "OPENDRAW_EXIT_CHILD="+token)
			ctx, cancel := context.WithTimeout(a.ctx, 30*time.Second)
			if !slot.begin(a, token, cancel) {
				cancel()
				t.Fatal("slot busy")
			}
			if i == 1 {
				xtbCache.Lock()
			}
			go func() {
				_, e := runComputation(ctx, cmd, nil, i == 1, 4096)
				if i == 1 {
					xtbCache.Unlock()
				}
				slot.complete(cancel)
				finished <- e
			}()
			end := time.Now().Add(8 * time.Second)
			for {
				if _, err := os.Stat(marker); err == nil {
					break
				}
				if time.Now().After(end) {
					a.finishComputations()
					t.Fatal("child did not start")
				}
				time.Sleep(10 * time.Millisecond)
			}
			slot.stop("stale", false)
			if ctx.Err() != nil {
				a.finishComputations()
				t.Fatal("wrong token cancelled a worker")
			}
		}
		start := time.Now()
		if normal {
			a.shutdown(a.ctx)
		}
		a.finishComputations()
		for _, slot := range workers {
			select {
			case err := <-finished:
				if !errors.Is(err, context.Canceled) {
					t.Fatal(err)
				}
			case <-time.After(time.Second):
				t.Fatal("worker survived window shutdown")
			}
			_, cancel := context.WithCancel(context.Background())
			if slot.begin(a, "late", cancel) {
				slot.complete(cancel)
				t.Fatal("late start")
			}
			cancel()
		}
		for _, cmd := range commands {
			if cmd.ProcessState == nil {
				t.Fatal("child was not reaped")
			}
		}
		t.Logf("OnShutdown=%v, both children reaped in %v", normal, time.Since(start))
	}
}

func TestComputationShutdownAdmission(t *testing.T) {
	for range 256 {
		a := &App{}
		ctx, cancel := context.WithCancel(context.Background())
		started := make(chan bool, 1)
		go func() { started <- orbitalJob.begin(a, "job", cancel) }()
		a.stopComputations()
		if <-started {
			err := ctx.Err()
			orbitalJob.complete(cancel)
			if !errors.Is(err, context.Canceled) {
				t.Fatal("job admitted without cancellation")
			}
		} else {
			cancel()
		}
	}
}
