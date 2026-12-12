//go:build windows

package main

import (
	"os"
	"os/exec"
	"path/filepath"

	"golang.org/x/sys/windows"
)

// The WebView is already disconnected. Do not use its bridge to report
// the failure, replay startup arguments, or reopen an Office object.
func notifyBrowserExit(embedded bool) {
	recoverBrowserWindow(embedded, func(message string, retry bool) bool {
		const idRetry = 4
		flags := uint32(windows.MB_ICONWARNING | windows.MB_SETFOREGROUND)
		if retry {
			flags |= windows.MB_RETRYCANCEL | windows.MB_DEFBUTTON2
		}
		text, _ := windows.UTF16PtrFromString(message)
		title, _ := windows.UTF16PtrFromString("OpenDraw")
		result, err := windows.MessageBox(0, text, title, flags)
		return retry && err == nil && result == idRetry
	}, restartDesktop)
}

func recoverBrowserWindow(embedded bool, prompt func(string, bool) bool, restart func() error) {
	if embedded {
		prompt("WebView2 意外退出，结构编辑已中断。\n\n请返回 Word 或 PowerPoint，核对文档中的对象。未更新到文档的修改可能已丢失。", false)
		return
	}
	if !prompt("WebView2 意外退出。选择“重试”可重新启动 OpenDraw。\n\n重启后可在“文件 → 恢复未保存的绘图”检查备份。最近的修改可能尚未备份。", true) {
		return
	}
	if err := restart(); err != nil {
		prompt("无法重新启动。请从程序目录打开 OpenDraw.exe。", false)
	}
}

func restartDesktop() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	cmd := desktopRestartCommand(exe)
	if err := cmd.Start(); err != nil {
		return err
	}
	_ = cmd.Process.Release()
	return nil
}

func desktopRestartCommand(exe string) *exec.Cmd {
	cmd := exec.Command(exe)
	cmd.Dir = filepath.Dir(exe)
	return cmd
}
