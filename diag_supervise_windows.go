//go:build windows

package main

import (
	"fmt"
	"os/exec"
	"strings"
	"time"
)

func (r *diagRun) attachHelper(cmd *exec.Cmd, exited <-chan struct{}) error {
	if err := r.job.add(uint32(cmd.Process.Pid)); err != nil {
		select {
		case <-exited:
			return nil
		default:
		}
		_, why := stopDiagHelper(cmd, exited, diagHelperExitLimit)
		return fmt.Errorf("无法建立辅助程序退出保护：%v；%s", err, why)
	}
	return nil
}

// A killed child may still be in Wait (or termination can fail). Never replace
// the diagnostic's timeout with an unbounded wait for that same child.
func waitDiagExit(exited <-chan struct{}, limit time.Duration) bool {
	t := time.NewTimer(limit)
	defer t.Stop()
	select {
	case <-exited:
		return true
	case <-t.C:
		return false
	}
}

func stopDiagHelper(cmd *exec.Cmd, exited <-chan struct{}, limit time.Duration) (bool, string) {
	select {
	case <-exited:
		return true, "检查进程已结束"
	default:
	}
	if cmd == nil || cmd.Process == nil {
		return false, "没有检查进程的句柄，退出未确认"
	}
	err := cmd.Process.Kill() // this exact child handle, never an Office PID
	if waitDiagExit(exited, limit) {
		return true, "已结束本次检查进程"
	}
	why := "检查进程退出未确认；不会无限等待，也未结束 Office"
	if err != nil {
		why += "：" + err.Error()
	}
	return false, why
}

func diagReleaseStage(stage string) bool {
	return strings.HasSuffix(stage, "：释放 Office 连接，退出检查进程")
}

func diagStageLimit(stage string) time.Duration {
	if diagReleaseStage(stage) {
		return diagReleaseLimit
	}
	return diagStallLimit
}
