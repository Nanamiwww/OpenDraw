//go:build windows

package main

import (
	"os"
	"os/exec"
	"path/filepath"

	"golang.org/x/sys/windows"
)

func bootstrapDialogLanguage() string {
	languages, err := windows.GetUserPreferredUILanguages(windows.MUI_LANGUAGE_NAME)
	if err != nil {
		return "zh-CN"
	}
	return preferredDialogLanguage(languages)
}

// The WebView is already disconnected. Do not use its bridge to report
// the failure, replay startup arguments, or reopen an Office object.
func (a *App) notifyBrowserExit(embedded bool) {
	a.dialogText().recoverBrowserWindow(embedded, nativeWarning, a.restartDesktop)
}

func nativeWarning(message string, retry bool) bool {
	const idRetry = 4
	flags := uint32(windows.MB_ICONWARNING | windows.MB_SETFOREGROUND)
	if retry {
		flags |= windows.MB_RETRYCANCEL | windows.MB_DEFBUTTON2
	}
	text, _ := windows.UTF16PtrFromString(message)
	title, _ := windows.UTF16PtrFromString("OpenDraw")
	result, err := windows.MessageBox(0, text, title, flags)
	return retry && err == nil && result == idRetry
}

func (m *nativeMessages) recoverBrowserWindow(embedded bool, prompt func(string, bool) bool, restart func() error) {
	if embedded {
		prompt(m.ExitEmbedded, false)
		return
	}
	if !prompt(m.ExitDesktop, true) {
		return
	}
	if err := restart(); err != nil {
		prompt(m.RestartFailed, false)
	}
}

func (a *App) restartDesktop() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	cmd := a.recoveryCommand(exe)
	if err := cmd.Start(); err != nil {
		return err
	}
	_ = cmd.Process.Release()
	return nil
}

func (a *App) recoveryCommand(exe string) *exec.Cmd {
	cmd := desktopRestartCommand(exe)
	if id := a.recovery.current.Load(); id != nil && windowNonce.MatchString(*id) {
		cmd.Env = append(cmd.Env, retrySource+"="+*id)
	}
	return cmd
}

func desktopRestartCommand(exe string) *exec.Cmd {
	cmd := exec.Command(exe)
	cmd.Dir = filepath.Dir(exe)
	cmd.Env = append(cmd.Environ(), recoveryGraphics+"=1")
	return cmd
}
