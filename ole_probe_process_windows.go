//go:build windows

package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// The application never waits on COM Release/CoUninitialize in its own
// process. Only this purpose-created helper may be terminated on timeout;
// neither an OpenDraw server nor an Office process is terminated here.
var probeProcessSlot = make(chan struct{}, 1)

type probeWorkerReport struct {
	Schema   string
	Token    string
	Finished bool
	Result   OleProbe
}

func probeOwnProcess(timeout time.Duration) OleProbe {
	return probeOwnProcessContext(context.Background(), timeout)
}

func probeOwnProcessContext(ctx context.Context, timeout time.Duration) OleProbe {
	if ctx.Err() != nil {
		return OleProbe{Problem: &nativeProblem{Code: "action.cancelled"}, Error: "检查已取消", NotRun: true}
	}
	select {
	case probeProcessSlot <- struct{}{}:
	default:
		return OleProbe{Problem: &nativeProblem{Code: "probe.pending"}, Error: "上一次检查还没有结束", NotRun: true}
	}
	release := true
	defer func() {
		if release {
			<-probeProcessSlot
		}
	}()
	exe, err := os.Executable()
	if err != nil {
		return OleProbe{Problem: &nativeProblem{Code: "probe.start"}, Error: err.Error(), NotRun: true}
	}
	dir, err := os.MkdirTemp("", "OpenDraw-activation-")
	if err != nil {
		return OleProbe{Problem: &nativeProblem{Code: "probe.file"}, Error: "无法创建检查文件：" + err.Error(), NotRun: true}
	}
	// Only our own unique, flat directory and named file are removed.
	path := filepath.Join(dir, "result.json")
	defer os.Remove(dir)
	defer os.Remove(path)
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return OleProbe{Problem: &nativeProblem{Code: "probe.file"}, Error: err.Error(), NotRun: true}
	}
	token := hex.EncodeToString(nonce[:])
	cmd := exec.Command(exe, "--ole-probe-worker", path, token)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	result, pending := waitProbeCommandContext(ctx, cmd, timeout, path, token)
	if pending != nil {
		// A failed TerminateProcess is never hidden by starting more helpers.
		// The UI gets an immediate unconfirmed result; the one slot remains
		// owned until that exact process actually exits.
		release = false
		go func() { <-pending; <-probeProcessSlot }()
	}
	return result
}

func waitProbeCommand(cmd *exec.Cmd, timeout time.Duration, path, token string) (OleProbe, <-chan error) {
	return waitProbeCommandContext(context.Background(), cmd, timeout, path, token)
}

// The worker must belong to the Job before its first instruction. Adding
// it by PID after Cmd.Start leaves a window where an exiting application
// can abandon a worker. PROC_THREAD_ATTRIBUTE_JOB_LIST is supported by
// the Windows 10+ desktop target. Fail closed if the Job cannot be applied.
// https://learn.microsoft.com/windows/win32/api/processthreadsapi/nf-processthreadsapi-updateprocthreadattribute
func startProbeInJob(cmd *exec.Cmd, job *killJob) error {
	if cmd == nil || cmd.Dir != "" {
		return windows.ERROR_INVALID_PARAMETER
	}
	return startInJob(cmd, job, nil, nil, nil)
}

var jobLaunchMu sync.Mutex

// startInJob creates only our own helper processes, hidden and already in
// their kill-on-close Job. The caller owns the Job, the pipe ends and
// cancellation. Use exec.Command and waitJobCommand. Cmd's automatic pipe
// handling, context and extra files are deliberately not used here.
func startInJob(cmd *exec.Cmd, job *killJob, stdin, stdout, stderr *os.File) error {
	if job == nil || job.h == 0 || cmd == nil || cmd.Err != nil || cmd.Process != nil ||
		!filepath.IsAbs(cmd.Path) || len(cmd.Args) == 0 || cmd.Cancel != nil ||
		cmd.Stdin != nil || cmd.Stdout != nil || cmd.Stderr != nil || len(cmd.ExtraFiles) != 0 {
		return windows.ERROR_INVALID_PARAMETER
	}
	inherit := stdin != nil || stdout != nil || stderr != nil
	if inherit && (stdin == nil || stdout == nil || stderr == nil) {
		return windows.ERROR_INVALID_PARAMETER
	}
	app, err := windows.UTF16PtrFromString(cmd.Path)
	if err != nil {
		return err
	}
	var dir *uint16
	if cmd.Dir != "" {
		if !filepath.IsAbs(cmd.Dir) {
			return windows.ERROR_INVALID_PARAMETER
		}
		if dir, err = windows.UTF16PtrFromString(cmd.Dir); err != nil {
			return err
		}
	}
	for _, arg := range cmd.Args {
		if strings.IndexByte(arg, 0) >= 0 {
			return windows.ERROR_INVALID_PARAMETER
		}
	}
	line, err := windows.UTF16PtrFromString(windows.ComposeCommandLine(cmd.Args))
	if err != nil {
		return err
	}
	var env *uint16
	if cmd.Env != nil {
		var block []uint16
		for _, entry := range cmd.Environ() {
			s, err := windows.UTF16FromString(entry)
			if err != nil {
				return err
			}
			block = append(block, s...)
		}
		block = append(block, 0, 0)
		env = &block[0]
	}
	count := uint32(1)
	if inherit {
		count++
	}
	attrs, err := windows.NewProcThreadAttributeList(count)
	if err != nil {
		return err
	}
	defer attrs.Delete()
	const jobList = 0x0002000d // ProcThreadAttributeValue(13, FALSE, TRUE, FALSE)
	if err = attrs.Update(jobList, unsafe.Pointer(&job.h), unsafe.Sizeof(job.h)); err != nil {
		return err
	}
	var si windows.StartupInfoEx
	si.Cb = uint32(unsafe.Sizeof(si))
	si.Flags = windows.STARTF_USESHOWWINDOW
	si.ShowWindow = windows.SW_HIDE
	si.ProcThreadAttributeList = attrs.List()
	// Original files remain non-inheritable. Only fresh, short-lived
	// duplicates are visible to this launch, never the Job, report or
	// another worker's handles. Do not change the parent pipe flags.
	jobLaunchMu.Lock()
	defer jobLaunchMu.Unlock()
	var handles [3]windows.Handle
	if inherit {
		for i, f := range []*os.File{stdin, stdout, stderr} {
			raw, err := f.SyscallConn()
			if err != nil {
				return err
			}
			var dupErr error
			if err = raw.Control(func(fd uintptr) {
				self := windows.CurrentProcess()
				dupErr = windows.DuplicateHandle(self, windows.Handle(fd), self, &handles[i], 0, true, windows.DUPLICATE_SAME_ACCESS)
			}); err != nil {
				return err
			}
			if dupErr != nil {
				return dupErr
			}
			defer windows.CloseHandle(handles[i])
		}
		si.Flags |= windows.STARTF_USESTDHANDLES
		si.StdInput, si.StdOutput, si.StdErr = handles[0], handles[1], handles[2]
		if err = attrs.Update(windows.PROC_THREAD_ATTRIBUTE_HANDLE_LIST, unsafe.Pointer(&handles[0]), unsafe.Sizeof(handles)); err != nil {
			return err
		}
	}
	var pi windows.ProcessInformation
	const flags = windows.CREATE_UNICODE_ENVIRONMENT | windows.EXTENDED_STARTUPINFO_PRESENT | windows.CREATE_NO_WINDOW
	if err = windows.CreateProcess(app, line, nil, nil, inherit, flags, env, dir, &si.StartupInfo, &pi); err != nil {
		return err
	}
	defer windows.CloseHandle(pi.Thread)
	defer windows.CloseHandle(pi.Process)
	// Pin the original process object until Go has its own handle, even if
	// this particular launch finished immediately. Never reacquire it later.
	cmd.Process, err = os.FindProcess(int(pi.ProcessId))
	if err != nil {
		_ = windows.TerminateProcess(pi.Process, 1)
	}
	return err
}

func waitJobCommand(cmd *exec.Cmd) error {
	if cmd == nil || cmd.Process == nil {
		return windows.ERROR_INVALID_PARAMETER
	}
	state, err := cmd.Process.Wait()
	cmd.ProcessState = state
	if err == nil && !state.Success() {
		err = &exec.ExitError{ProcessState: state}
	}
	return err
}

func waitProbeCommandContext(ctx context.Context, cmd *exec.Cmd, timeout time.Duration, path, token string) (OleProbe, <-chan error) {
	if ctx.Err() != nil {
		return OleProbe{Problem: &nativeProblem{Code: "action.cancelled"}, Error: "检查已取消", NotRun: true}, nil
	}
	// A probe can be cancelled by closing the application as well as by its
	// timer. Keep this exact helper in a checked kill-on-close Job, so an
	// application exit/crash cannot abandon it inside a blocking COM call.
	job := newKillJob()
	if job.h == 0 {
		return OleProbe{Problem: &nativeProblem{Code: "probe.guard"}, Error: "无法建立检查程序退出保护，没有开始检查", NotRun: true}, nil
	}
	defer job.close()
	if err := startProbeInJob(cmd, job); err != nil {
		return OleProbe{Problem: &nativeProblem{Code: "probe.guard"}, Error: "无法建立检查程序退出保护：" + err.Error(), NotRun: true}, nil
	}
	done := make(chan error, 1)
	go func() { done <- waitJobCommand(cmd) }()
	timer := time.NewTimer(timeout)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		result, pending := stopProbeCommand(cmd, done, nativeProblem{Code: "action.cancelled"}, "检查已取消")
		result.NotRun = true
		return result, pending
	case err := <-done:
		if err != nil {
			return OleProbe{Problem: &nativeProblem{Code: "probe.abnormal"}, Error: "检查程序未正常结束：" + err.Error()}, nil
		}
	case <-timer.C:
		return stopProbeCommand(cmd, done, nativeProblem{Code: "probe.timeout", Args: []string{fmt.Sprint(int(timeout / time.Second))}}, fmt.Sprintf("检查在 %d 秒内未完成", int(timeout/time.Second)))
	}
	b, err := os.ReadFile(path)
	if err != nil {
		return OleProbe{Problem: &nativeProblem{Code: "probe.incomplete"}, Error: "检查程序没有返回完整结果"}, nil
	}
	var report probeWorkerReport
	if len(b) > 1<<20 || json.Unmarshal(b, &report) != nil || report.Schema != "opendraw.activation.v1" || report.Token != token || !report.Finished || report.Result.ClientPID != cmd.Process.Pid {
		return OleProbe{Problem: &nativeProblem{Code: "probe.invalid"}, Error: "检查结果不完整或不属于本次检查"}, nil
	}
	report.Result.ProbeID = token
	return report.Result, nil
}

func stopProbeCommand(cmd *exec.Cmd, done <-chan error, problem nativeProblem, reason string) (OleProbe, <-chan error) {
	killErr := cmd.Process.Kill() // exactly the helper created by this invocation
	join := time.NewTimer(2 * time.Second)
	defer join.Stop()
	select {
	case <-done:
		return OleProbe{Problem: &problem, Error: reason + "，已结束检查程序"}, nil
	case <-join.C:
		return OleProbe{Problem: &nativeProblem{Code: "probe.end", Cause: &problem}, Error: fmt.Sprintf("%s，检查程序退出尚未确认：%v", reason, killErr)}, done
	}
}

func runProbeWorker(path, token string) int {
	if len(token) != 32 || path == "" {
		return 64
	}
	if b, err := hex.DecodeString(token); err != nil || len(b) != 16 {
		return 64
	}
	p := collectActivationProbe()
	p.ClientPID, p.ProbeID = os.Getpid(), token
	b, err := json.Marshal(probeWorkerReport{Schema: "opendraw.activation.v1", Token: token, Finished: true, Result: p})
	if err != nil {
		return 2
	}
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return 2
	}
	_, writeErr := f.Write(b)
	closeErr := f.Close()
	if writeErr != nil || closeErr != nil {
		return 2
	}
	return 0
}

func collectActivationProbe() OleProbe {
	return collectActivationProbeOnFreshThread(probeOnce)
}

func collectActivationProbeOnFreshThread(probe func() OleProbe) OleProbe {
	// Desktop dependencies initialise the main thread as STA before main.
	// A CLI branch in that same executable must not try to change it to MTA.
	// Keep the caller's thread occupied and use a separate locked COM thread.
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	done := make(chan OleProbe, 1)
	go func() {
		runtime.LockOSThread() // retire this thread when the goroutine returns
		if err := windows.CoInitializeEx(0, windows.COINIT_MULTITHREADED); err != nil && err != syscall.Errno(1) {
			done <- OleProbe{Problem: &nativeProblem{Code: "probe.com"}, Error: "无法启动 Office 连接：" + err.Error(), NotRun: true}
			return
		}
		p := probe()
		// A hanging Release or CoUninitialize prevents publication. The
		// parent still bounds this entire helper process, including this wait.
		windows.CoUninitialize()
		done <- p
	}()
	return <-done
}
