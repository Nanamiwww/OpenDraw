//go:build windows

package main

import (
	"errors"
	"path/filepath"
	"strings"
	"testing"
)

func TestBrowserRecoveryChoices(t *testing.T) {
	for _, c := range []struct {
		name                         string
		embedded, retry, launchError bool
		alerts, launches             int
	}{
		{"desktop_cancel", false, false, false, 1, 0},
		{"desktop_retry", false, true, false, 1, 1},
		{"desktop_retry_failed", false, true, true, 2, 1},
		{"embedded_no_restart", true, true, false, 1, 0},
	} {
		t.Run(c.name, func(t *testing.T) {
			alerts, launches := 0, 0
			recoverBrowserWindow(c.embedded, func(message string, offerRestart bool) bool {
				alerts++
				if offerRestart != (!c.embedded && alerts == 1) {
					t.Fatalf("unexpected retry action %d", alerts)
				}
				if strings.Contains(message, "private-fixture") {
					t.Fatal("raw launch error in user message")
				}
				if alerts == 1 && c.embedded && (!strings.Contains(message, "PowerPoint") || strings.Contains(message, "恢复未保存的绘图")) {
					t.Fatal("incorrect Office recovery advice")
				}
				if alerts == 1 && !c.embedded && !strings.Contains(message, "文件 → 恢复未保存的绘图") {
					t.Fatal("no recovery command")
				}
				return c.retry
			}, func() error {
				launches++
				if c.launchError {
					return errors.New("private-fixture")
				}
				return nil
			})
			if alerts != c.alerts || launches != c.launches {
				t.Fatalf("alerts %d launches %d", alerts, launches)
			}
		})
	}
}

func TestBrowserRetryDoesNotReplayArguments(t *testing.T) {
	const exe = `C:\Test App\OpenDraw.exe`
	cmd := desktopRestartCommand(exe)
	if cmd.Path != exe || len(cmd.Args) != 1 || cmd.Args[0] != exe || cmd.Dir != filepath.Dir(exe) {
		t.Fatal("restart must only start the same executable with no arguments")
	}
}
