//go:build windows

package main

import (
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

// An event is a valid handle but not a Job. The OS must reject it
// during process creation; no unguarded fallback is allowed.
func TestProbeRequiresJobAtCreation(t *testing.T) {
	event, err := windows.CreateEvent(nil, 0, 0, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer windows.CloseHandle(event)
	cmd := exec.Command(os.Args[0], "-test.run=^$")
	err = startProbeInJob(cmd, &killJob{h: event})
	if cmd.Process != nil {
		_, _ = cmd.Process.Wait()
		t.Fatal("helper started before the job was validated")
	}
	if err == nil {
		t.Fatal("accepted a non-job handle")
	}
}

// Independent review: every process in this test is this test binary. No
// COM, Office, desktop, clipboard or registration API is called.
func TestIndependentReviewProbeParentExit(t *testing.T) {
	mode := os.Getenv("OPENDRAW_REVIEW_ORPHAN_MODE")
	dir := os.Getenv("OPENDRAW_REVIEW_ORPHAN_DIR")
	if mode == "grandchild" {
		born, _ := handleCreated(windows.CurrentProcess())
		b, _ := json.Marshal(struct {
			PID     int
			Created int64
		}{os.Getpid(), born})
		_ = os.WriteFile(filepath.Join(dir, "child.json"), b, 0600)
		time.Sleep(30 * time.Second)
		os.Exit(0)
	}
	if mode == "controller" {
		cmd := exec.Command(os.Args[0], "-test.run=^TestIndependentReviewProbeParentExit$")
		cmd.Env = append(os.Environ(), "OPENDRAW_REVIEW_ORPHAN_MODE=grandchild")
		cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
		go func() {
			// Invoke the actual product supervisor, with a long timeout.
			_, _ = waitProbeCommandContext(context.Background(), cmd, time.Minute,
				filepath.Join(dir, "unused-result.json"), strings.Repeat("a", 32))
		}()
		for until := time.Now().Add(8 * time.Second); time.Now().Before(until); {
			if _, e := os.Stat(filepath.Join(dir, "child.json")); e == nil {
				os.Exit(0)
			}
			time.Sleep(10 * time.Millisecond)
		}
		os.Exit(9)
	}
	dir = t.TempDir()
	controller := exec.Command(os.Args[0], "-test.run=^TestIndependentReviewProbeParentExit$")
	controller.Env = append(os.Environ(), "OPENDRAW_REVIEW_ORPHAN_MODE=controller", "OPENDRAW_REVIEW_ORPHAN_DIR="+dir)
	controller.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	if e := controller.Run(); e != nil {
		t.Fatal(e)
	}
	var child struct {
		PID     int
		Created int64
	}
	data, e := os.ReadFile(filepath.Join(dir, "child.json"))
	if e != nil {
		t.Fatal(e)
	}
	if e = json.Unmarshal(data, &child); e != nil {
		t.Fatal(e)
	}
	handle, e := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION|windows.PROCESS_TERMINATE|windows.SYNCHRONIZE, false, uint32(child.PID))
	if e != nil {
		t.Log("helper already exited with controller")
		return
	}
	defer windows.CloseHandle(handle)
	created, ok := handleCreated(handle)
	if !ok || created != child.Created {
		t.Fatal("controlled child identity mismatch; refusing cleanup")
	}
	// Exact created child handle retained for safe cleanup, even on test fail.
	defer func() { _ = windows.TerminateProcess(handle, 0); _, _ = windows.WaitForSingleObject(handle, 2000) }()
	time.Sleep(300 * time.Millisecond)
	if handleRunning(handle, child.Created) {
		t.Errorf("confirmed: actual waitProbeCommandContext helper PID=%d remained alive after controller PID=%d exited; parent exit protection absent", child.PID, controller.Process.Pid)
	}
}
