//go:build windows

package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// These test-only subprocesses never initialize COM, Office, a window,
// clipboard or registry. They simulate a stuck Release and completion files.
func init() {
	mode := os.Getenv("OPENDRAW_DIAG131_TEST_CHILD")
	if mode == "" {
		return
	}
	if len(os.Args) > 1 && os.Args[1] == "--diag131-test-child" {
		if mode == "pipes" {
			data, err := io.ReadAll(io.LimitReader(os.Stdin, 1024))
			dir, dirErr := os.Getwd()
			if err != nil || dirErr != nil || !strings.EqualFold(dir, os.Getenv("OPENDRAW_DIAG131_WORK")) {
				os.Exit(8)
			}
			_, _ = os.Stdout.Write(data)
			_, _ = os.Stderr.WriteString("ok")
			os.Exit(0)
		}
		if mode == "exit7" {
			os.Exit(7)
		}
		for {
			time.Sleep(time.Hour)
		}
	}
	if len(os.Args) < 5 || os.Args[1] != "--office-diag-worker" {
		return
	}
	key, dir := os.Args[2], os.Args[3]
	part := map[string]string{"word": "Word", "ppt": "PowerPoint"}[key]
	stamp := time.Now()
	if mode == "release-future" {
		stamp = stamp.Add(24 * time.Hour)
	}
	_ = os.WriteFile(filepath.Join(dir, key+"-stage.txt"), []byte(stageLine(stamp.UnixMilli(), part+"：释放 Office 连接，退出检查进程")), 0600)
	if mode == "early-done" || mode == "done-exit" || mode == "done-error" || mode == "done-error-after-stop" {
		_ = os.WriteFile(filepath.Join(dir, key+"-done"), []byte("done"), 0600)
	}
	// Publish the test PID only after it is fully written. A reader can
	// otherwise observe the empty file between create and write.
	pidFile := filepath.Join(dir, "fake-child.pid")
	if err := os.WriteFile(pidFile+".tmp", []byte(strconv.Itoa(os.Getpid())), 0600); err != nil {
		os.Exit(8)
	}
	if err := os.Rename(pidFile+".tmp", pidFile); err != nil {
		os.Exit(8)
	}
	if mode == "done-error-after-stop" {
		for {
			if _, e := os.Stat(filepath.Join(dir, key+"-stop")); e == nil {
				os.Exit(7)
			}
			time.Sleep(10 * time.Millisecond)
		}
	}
	if mode == "done-exit" {
		os.Exit(0)
	}
	if mode == "done-error" {
		os.Exit(7)
	}
	for {
		time.Sleep(time.Hour)
	}
}

func diag131Run(t *testing.T, mode string) *diagRun {
	t.Helper()
	t.Setenv("OPENDRAW_DIAG131_TEST_CHILD", mode)
	dir := t.TempDir()
	exe, e := os.Executable()
	if e != nil {
		t.Fatal(e)
	}
	r := &diagRun{dir: dir, work: filepath.Join(dir, "work"), exe: exe, spared: map[uint32]bool{}}
	r.job = newKillJob()
	if r.job.h == 0 {
		t.Fatal("test helper job unavailable")
	}
	// Close only the job assigned at process creation. Reopening a stale
	// PID during cleanup could pick up an unrelated process.
	t.Cleanup(r.job.close)
	diagCtl.mu.Lock()
	diagCtl.st = DiagState{RunID: "isolated-test", Running: true}
	diagCtl.mu.Unlock()
	return r
}

func diag131Child(t *testing.T, dir string) (uint32, int64) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		if b, e := os.ReadFile(filepath.Join(dir, "fake-child.pid")); e == nil {
			n, e := strconv.Atoi(string(b))
			if e != nil {
				t.Fatal(e)
			}
			created, ok := processCreated(uint32(n))
			if !ok {
				t.Fatal("fake child identity unavailable")
			}
			return uint32(n), created
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("fake child did not start")
	return 0, 0
}

func TestDiag131DoneMarkerRequiresExitedHelper(t *testing.T) {
	r := diag131Run(t, "early-done")
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	finished := make(chan struct{})
	go func() { r.worker(ctx, "word"); close(finished) }()
	pid, created := diag131Child(t, r.dir)
	cancel()
	start := time.Now()
	if !waitDiagExit(finished, 8*time.Second) {
		t.Fatal("cancellation did not return")
	}
	if procAlive(pid, created) {
		t.Fatal("owned helper still alive after premature done marker")
	}
	st := diagSnapshot()
	for _, it := range st.Items {
		if strings.Contains(it.Detail, "检查进程已关闭它的文档") {
			t.Fatal("premature marker claimed documents closed")
		}
	}
	if time.Since(start) > 7*time.Second {
		t.Fatal("stop exceeded grace + bounded termination")
	}
}

func TestDiag131ReleaseWatchdogUsesMonotonicTime(t *testing.T) {
	r := diag131Run(t, "release-future")
	finished := make(chan struct{})
	go func() { r.worker(context.Background(), "ppt"); close(finished) }()
	pid, created := diag131Child(t, r.dir)
	start := time.Now()
	if !waitDiagExit(finished, 20*time.Second) {
		t.Fatal("final Release defeated watchdog")
	}
	if procAlive(pid, created) {
		t.Fatal("stuck helper did not exit")
	}
	st := diagSnapshot()
	found := false
	for _, it := range st.Items {
		if it.Name == "PowerPoint：连接释放未确认" && it.Status == probeUnconfirmed {
			found = true
		}
	}
	if !found {
		t.Fatalf("missing explicit unconfirmed Release result: %+v", st.Items)
	}
	if time.Since(start) < 14*time.Second {
		t.Fatal("did not exercise real 15-second Release limit")
	}
	if diagVerdict(st.Items, false) == diagPass {
		t.Fatal("release timeout counted as all-pass")
	}
}

func TestDiag131WorkerExitStatusControlsCompletion(t *testing.T) {
	for _, mode := range []string{"done-exit", "done-error"} {
		t.Run(mode, func(t *testing.T) {
			r := diag131Run(t, mode)
			r.worker(context.Background(), "word")
			st := diagSnapshot()
			count := diagCount(st.Items)
			if mode == "done-exit" && count.Fail != 0 {
				t.Fatalf("normal helper failed: %+v", st.Items)
			}
			if mode == "done-error" && count.Fail != 1 {
				t.Fatalf("nonzero exit plus done marker was accepted: %+v", st.Items)
			}
		})
	}
}

func TestDiag131CancelledWorkerNonzeroExitIsNotClean(t *testing.T) {
	r := diag131Run(t, "done-error-after-stop")
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	finished := make(chan struct{})
	go func() { r.worker(ctx, "word"); close(finished) }()
	diag131Child(t, r.dir)
	cancel()
	if !waitDiagExit(finished, 8*time.Second) {
		t.Fatal("cancelled helper did not finish")
	}
	st := diagSnapshot()
	if diagCount(st.Items).Fail == 0 {
		t.Fatalf("nonzero exit during cancellation was not reported: %+v", st.Items)
	}
	for _, it := range st.Items {
		if strings.Contains(it.Detail, "已记录清理结果") {
			t.Fatal("nonzero exit plus marker claimed completed cleanup")
		}
	}
}

func TestDiag131ReportFolderUsesVisibleRun(t *testing.T) {
	diagCtl.mu.Lock()
	diagCtl.st = DiagState{RunID: "B", Dir: t.TempDir(), Done: true}
	want := diagCtl.st.Dir
	diagCtl.mu.Unlock()
	if _, err := diagFolderForRun("A"); err == nil {
		t.Fatal("old report selected another run's folder")
	}
	if got, err := diagFolderForRun("B"); err != nil || got != want {
		t.Fatalf("current report folder: %q, %v", got, err)
	}
}

func prepareDiagnosticOnly(t *testing.T) (DiagState, error) {
	t.Helper()
	return diagStartWithRunner(func(*diagRun, context.Context) {
		t.Error("preparation unexpectedly reached Office automation")
	})
}

func TestDiag131StartReturnsBeforeCleanupLockAndRunScopedStop(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	diagCtl.mu.Lock()
	diagCtl.st = DiagState{}
	diagCtl.mu.Unlock()
	diagCleanMu.Lock()
	defer diagCleanMu.Unlock()
	previousRunID := ""
	for n := 0; n < 2; n++ {
		start := time.Now()
		st, e := prepareDiagnosticOnly(t)
		if e != nil {
			t.Fatal(e)
		}
		if time.Since(start) > time.Second || st.RunID == "" || !st.Running {
			t.Fatalf("Start did not return promptly with ID: %+v", st)
		}
		if st.RunID == previousRunID {
			t.Fatal("new run reused an ID")
		}
		if previousRunID != "" && diagStopRun(previousRunID) == nil {
			t.Fatal("previous completed run stopped the new run")
		}
		joined, e := prepareDiagnosticOnly(t)
		if e != nil || joined.RunID != st.RunID {
			t.Fatal("duplicate Start did not join current run")
		}
		for _, bad := range []string{"", st.RunID + "-old"} {
			if diagStopRun(bad) == nil {
				t.Fatal("stale stop accepted")
			}
		}
		if diagSnapshot().Stopping {
			t.Fatal("stale stop cancelled current run")
		}
		if e := diagStopRun(st.RunID); e != nil {
			t.Fatal(e)
		}
		diagCtl.mu.Lock()
		done := diagCtl.done
		diagCtl.mu.Unlock()
		if !waitDiagExit(done, 2*time.Second) {
			t.Fatal("Stop cannot cancel local/named-lock preparation")
		}
		got := diagSnapshot()
		if !got.Done || got.Running || got.Result != diagStopped || got.RunID != st.RunID {
			t.Fatalf("cancelled state: %+v", got)
		}
		b, e := os.ReadFile(filepath.Join(got.Dir, "summary.json"))
		if e != nil {
			t.Fatal(e)
		}
		var saved DiagState
		if e = json.Unmarshal(b, &saved); e != nil || saved.RunID != st.RunID || saved.Result != diagStopped {
			t.Fatal("stopped report lost run identity")
		}
		if e := diagStopRun(st.RunID); e != nil {
			t.Fatal("same completed run stop not idempotent")
		}
		previousRunID = st.RunID
	}
}

func TestDiag131FailedTerminationWaitIsBounded(t *testing.T) {
	cmd := exec.Command(os.Args[0], "-test.run=^$")
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	cmd.Env = append(os.Environ(), "OPENDRAW_DIAG131_TEST_CHILD=")
	if e := cmd.Run(); e != nil {
		t.Fatal(e)
	}
	// A synthetic lost Wait completion signal, after an actual test child has
	// already exited. Killing this exited handle cannot affect another PID.
	never := make(chan struct{})
	start := time.Now()
	if gone, detail := stopDiagHelper(cmd, never, 40*time.Millisecond); gone || !strings.Contains(detail, "退出未确认") {
		t.Fatalf("false cleanup result: %v %s", gone, detail)
	}
	if time.Since(start) > time.Second {
		t.Fatal("unbounded post-kill wait")
	}
	if waitDiagExit(never, 10*time.Millisecond) {
		t.Fatal("unclosed signal passed")
	}
	closed := make(chan struct{})
	close(closed)
	if !waitDiagExit(closed, time.Second) {
		t.Fatal("completed signal lost")
	}
}

func TestDiag131RunChildCancelTimeoutAndExit(t *testing.T) {
	for _, kind := range []string{"cancelled-before-start", "timeout", "cancelled-running", "exit7"} {
		t.Run(kind, func(t *testing.T) {
			mode := "hang"
			if kind == "exit7" {
				mode = "exit7"
			}
			r := diag131Run(t, mode)
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			if kind == "cancelled-before-start" {
				cancel()
			}
			if kind == "cancelled-running" {
				time.AfterFunc(80*time.Millisecond, cancel)
			}
			// Only the timeout case should race a short deadline. Loading
			// the test executable under load can itself take over 150 ms.
			limit := 2 * time.Second
			if kind == "timeout" {
				limit = 150 * time.Millisecond
			}
			start := time.Now()
			code, timed, e := r.runChild(ctx, limit, "--diag131-test-child")
			if time.Since(start) > 4*time.Second {
				t.Fatal("runChild did not return within timeout + termination bound")
			}
			switch kind {
			case "cancelled-before-start", "cancelled-running":
				if code != -1 || !errors.Is(e, context.Canceled) || timed {
					t.Fatalf("cancel misclassified: %d %v %v", code, timed, e)
				}
			case "timeout":
				if code != -1 || !timed || e != nil {
					t.Fatalf("timeout: %d %v %v", code, timed, e)
				}
			case "exit7":
				if code != 7 || timed || e == nil {
					t.Fatalf("nonzero exit accepted: %d %v %v", code, timed, e)
				}
			}
		})
	}
}

func TestDiag131NestedSelfHelperTimeoutIsBounded(t *testing.T) {
	t.Setenv("OPENDRAW_DIAG131_TEST_CHILD", "hang")
	w := &officeWorker{exe: os.Args[0]}
	start := time.Now()
	_, code, e := w.runSelf(120*time.Millisecond, filepath.Join(t.TempDir(), "never.json"), "--diag131-test-child")
	if e == nil || code != -1 || time.Since(start) > 4*time.Second {
		t.Fatalf("nested helper timeout misclassified: %d %v", code, e)
	}
}

func TestDiag131NeverForceTerminatesOfficeOrUnknownHiddenDocuments(t *testing.T) {
	for _, o := range []officeOwned{{Name: "WINWORD.EXE"}, {Name: "POWERPNT.EXE"}, {Name: "WINWORD.EXE", Shared: true}, {Name: "WINWORD.EXE", Keep: true}} {
		if may, _ := mayEnd(o); may {
			t.Fatal("window absence must never authorize terminating Office")
		}
	}
	t.Setenv("OPENDRAW_DIAG131_TEST_CHILD", "hang")
	cmd := exec.Command(os.Args[0], "--diag131-test-child")
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	if e := cmd.Start(); e != nil {
		t.Fatal(e)
	}
	defer func() { _ = cmd.Process.Kill(); _ = cmd.Wait() }()
	created, ok := processCreated(uint32(cmd.Process.Pid))
	if !ok {
		t.Fatal("child start time unavailable")
	}
	o := officeOwned{Name: filepath.Base(os.Args[0]), Pid: uint32(cmd.Process.Pid), Created: created}
	if gone, _ := endOffice(o, 10*time.Millisecond); gone {
		t.Fatal("force-ending arbitrary owned process was allowed")
	}
	if !procAlive(o.Pid, o.Created) {
		t.Fatal("stand-in hidden document owner was terminated")
	}
}

func TestDiag131OwnedHelperJobCleanupAndUnavailableProtection(t *testing.T) {
	t.Setenv("OPENDRAW_DIAG131_TEST_CHILD", "hang")
	startChild := func(job *killJob) chan struct{} {
		cmd := exec.Command(os.Args[0], "--diag131-test-child")
		cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
		if e := startProbeInJob(cmd, job); e != nil {
			t.Fatal(e)
		}
		exited := make(chan struct{})
		go func() { _ = waitJobCommand(cmd); close(exited) }()
		t.Cleanup(func() { _, _ = stopDiagHelper(cmd, exited, time.Second) })
		return exited
	}
	job := newKillJob()
	other := newKillJob()
	defer job.close()
	defer other.close()
	if job.h == 0 || other.h == 0 {
		t.Fatal("Windows job unavailable")
	}
	exited := startChild(job)
	otherExited := startChild(other)
	job.close()
	if !waitDiagExit(exited, 3*time.Second) {
		t.Fatal("closing own job left helper alive")
	}
	select {
	case <-otherExited:
		t.Fatal("unrelated stand-in was terminated")
	default:
	}
	cmd := exec.Command(os.Args[0], "--diag131-test-child")
	if e := startProbeInJob(cmd, job); e == nil || cmd.Process != nil {
		t.Fatal("missing helper protection silently accepted")
	}
	other.close()
	if !waitDiagExit(otherExited, 3*time.Second) {
		t.Fatal("second isolated helper not stopped")
	}
}

func TestDiag131JobExplicitPipesAndDirectory(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "space 中文")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	for _, merge := range []bool{true, false} {
		t.Run(strconv.FormatBool(merge), func(t *testing.T) {
			job := newKillJob()
			defer job.close()
			cmd := exec.Command(os.Args[0], "--diag131-test-child")
			cmd.Dir = dir
			cmd.Env = append(os.Environ(), "OPENDRAW_DIAG131_TEST_CHILD=pipes", "OPENDRAW_DIAG131_WORK="+dir)
			pipe := func() (*os.File, *os.File) {
				r, w, err := os.Pipe()
				if err != nil {
					t.Fatal(err)
				}
				t.Cleanup(func() { _ = r.Close(); _ = w.Close() })
				return r, w
			}
			inR, inW := pipe()
			outR, outW := pipe()
			errR, errW := outR, outW
			if !merge {
				errR, errW = pipe()
			}
			if err := startInJob(cmd, job, inR, outW, nil); err == nil || cmd.Process != nil {
				t.Fatal("partial handle list accepted")
			}
			if err := startInJob(cmd, job, inR, outW, errW); err != nil {
				t.Fatal(err)
			}
			_ = inR.Close()
			_ = outW.Close()
			if !merge {
				_ = errW.Close()
			}
			done := make(chan error, 1)
			go func() { done <- waitJobCommand(cmd) }()
			if _, err := inW.WriteString("input"); err != nil {
				t.Fatal(err)
			}
			_ = inW.Close()
			select {
			case err := <-done:
				if err != nil {
					t.Fatal(err)
				}
			case <-time.After(5 * time.Second):
				t.Fatal("pipe helper did not exit")
			}
			check := func(f *os.File, want string) {
				got, err := io.ReadAll(io.LimitReader(f, 1024))
				if err != nil || string(got) != want {
					t.Fatalf("pipe %q, %v, want %q", got, err, want)
				}
			}
			if merge {
				check(outR, "inputok")
			} else {
				check(outR, "input")
				check(errR, "ok")
			}
		})
	}
}

func TestDiag131InitialAssociationIsBeforeAndCannotBeOverwrittenByLaterSuccess(t *testing.T) {
	r := diag131Run(t, "unused")
	initial := OleState{Supported: true, Path: "old-version.exe", Current: false}
	called := 0
	if !r.initialAssociation(context.Background(), initial, func(ctx context.Context, limit time.Duration) OleProbe {
		called++
		if limit != 45*time.Second {
			t.Fatal("natural probe deadline lost")
		}
		// The initial configuration was persisted before the probe began.
		b, e := os.ReadFile(filepath.Join(r.dir, "initial-association.json"))
		if e != nil {
			t.Fatal(e)
		}
		var record struct {
			Phase string
			State OleState
			Probe *OleProbe
		}
		if e = json.Unmarshal(b, &record); e != nil || record.Phase != "before-selftest-registration" || record.State.Path != "其他程序" || record.State.Current || record.Probe != nil || bytes.Contains(b, []byte("old-version.exe")) {
			t.Fatal("initial state was not written first")
		}
		return OleProbe{OK: true, Exe: "old-version.exe", Current: false}
	}) {
		t.Fatal("normal observation aborted")
	}
	if called != 1 {
		t.Fatal("unexpected probe count")
	}
	r.add(DiagItem{Part: "自检", Name: "后续登记后的测试", Status: diagPass})
	st := diagSnapshot()
	if diagVerdict(st.Items, false) != diagFail {
		t.Fatal("later success erased initial actual activation failure")
	}
	b, e := os.ReadFile(filepath.Join(r.dir, "initial-association.json"))
	if e != nil {
		t.Fatal(e)
	}
	var record struct {
		State       OleState
		Probe       *OleProbe
		FinishedUTC string
	}
	if e = json.Unmarshal(b, &record); e != nil || record.State.Path != "其他程序" || record.Probe == nil || record.Probe.Exe != "其他程序" || record.Probe.Current || record.Probe.Status != probeFail || record.FinishedUTC == "" || bytes.Contains(b, []byte("old-version.exe")) {
		t.Fatal("initial result overwritten or incomplete")
	}
}

func TestDiag131InitialAssociationCancellationDoesNotStartProbe(t *testing.T) {
	r := diag131Run(t, "unused")
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if r.initialAssociation(ctx, OleState{}, func(context.Context, time.Duration) OleProbe {
		t.Fatal("cancelled preparation started COM probe")
		return OleProbe{}
	}) {
		t.Fatal("cancelled observation continued")
	}
	if c := diagCount(diagSnapshot().Items); c.Skipped != 1 || c.Fail != 0 {
		t.Fatal("cancelled probe was counted as failure or pass")
	}
}

func TestDiag131InitialAssociationWriteFailureDoesNotContinue(t *testing.T) {
	r := diag131Run(t, "unused")
	blocked := filepath.Join(r.dir, "not-a-directory")
	if e := os.WriteFile(blocked, []byte("keep"), 0600); e != nil {
		t.Fatal(e)
	}
	r.dir = blocked
	if r.initialAssociation(context.Background(), OleState{}, func(context.Context, time.Duration) OleProbe {
		t.Fatal("failed evidence write still started probe")
		return OleProbe{}
	}) {
		t.Fatal("failed evidence write continued")
	}
	if diagCount(diagSnapshot().Items).Fail != 1 {
		t.Fatal("failed initial evidence write was not recorded")
	}
	if b, e := os.ReadFile(blocked); e != nil || string(b) != "keep" {
		t.Fatal("existing file damaged")
	}
}
