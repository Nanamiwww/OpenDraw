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
	"syscall"
	"time"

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
		return OleProbe{Error: "检查已取消", NotRun: true}
	}
	select {
	case probeProcessSlot <- struct{}{}:
	default:
		return OleProbe{Error: "上一次检查还没有结束", NotRun: true}
	}
	release := true
	defer func() {
		if release {
			<-probeProcessSlot
		}
	}()
	exe, err := os.Executable()
	if err != nil {
		return OleProbe{Error: err.Error(), NotRun: true}
	}
	dir, err := os.MkdirTemp("", "OpenDraw-activation-")
	if err != nil {
		return OleProbe{Error: "无法创建检查文件：" + err.Error(), NotRun: true}
	}
	// Only our own unique, flat directory and named file are removed.
	path := filepath.Join(dir, "result.json")
	defer os.Remove(dir)
	defer os.Remove(path)
	var nonce [16]byte
	if _, err := rand.Read(nonce[:]); err != nil {
		return OleProbe{Error: err.Error(), NotRun: true}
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

func waitProbeCommandContext(ctx context.Context, cmd *exec.Cmd, timeout time.Duration, path, token string) (OleProbe, <-chan error) {
	if ctx.Err() != nil {
		return OleProbe{Error: "检查已取消", NotRun: true}, nil
	}
	// A probe can be cancelled by closing the application as well as by its
	// timer. Keep this exact helper in a checked kill-on-close Job, so an
	// application exit/crash cannot abandon it inside a blocking COM call.
	job := newKillJob()
	if job.h == 0 {
		return OleProbe{Error: "无法建立检查程序退出保护，没有开始检查", NotRun: true}, nil
	}
	defer job.close()
	if err := cmd.Start(); err != nil {
		return OleProbe{Error: "无法开始检查：" + err.Error(), NotRun: true}, nil
	}
	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()
	if err := job.add(uint32(cmd.Process.Pid)); err != nil {
		select {
		case exitErr := <-done:
			// A fast helper may already have exited. Preserve its actual
			// exit status for the same result validation below.
			done <- exitErr
		default:
			result, pending := stopProbeCommand(cmd, done, "无法建立检查程序退出保护："+err.Error())
			result.NotRun = true
			return result, pending
		}
	}
	timer := time.NewTimer(timeout)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		result, pending := stopProbeCommand(cmd, done, "检查已取消")
		result.NotRun = true
		return result, pending
	case err := <-done:
		if err != nil {
			return OleProbe{Error: "检查程序未正常结束：" + err.Error()}, nil
		}
	case <-timer.C:
		return stopProbeCommand(cmd, done, fmt.Sprintf("检查在 %d 秒内未完成", int(timeout/time.Second)))
	}
	b, err := os.ReadFile(path)
	if err != nil {
		return OleProbe{Error: "检查程序没有返回完整结果"}, nil
	}
	var report probeWorkerReport
	if len(b) > 1<<20 || json.Unmarshal(b, &report) != nil || report.Schema != "opendraw.activation.v1" || report.Token != token || !report.Finished || report.Result.ClientPID != cmd.Process.Pid {
		return OleProbe{Error: "检查结果不完整或不属于本次检查"}, nil
	}
	report.Result.ProbeID = token
	return report.Result, nil
}

func stopProbeCommand(cmd *exec.Cmd, done <-chan error, reason string) (OleProbe, <-chan error) {
	killErr := cmd.Process.Kill() // exactly the helper created by this invocation
	join := time.NewTimer(2 * time.Second)
	defer join.Stop()
	select {
	case <-done:
		return OleProbe{Error: reason + "，已结束检查程序"}, nil
	case <-join.C:
		return OleProbe{Error: fmt.Sprintf("%s，检查程序退出尚未确认：%v", reason, killErr)}, done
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
			done <- OleProbe{Error: "COM 初始化失败：" + err.Error(), NotRun: true}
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
