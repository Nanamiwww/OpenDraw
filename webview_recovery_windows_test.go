//go:build windows

package main

import (
	"errors"
	"os"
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
			new(App).dialogText().recoverBrowserWindow(c.embedded, func(message string, offerRestart bool) bool {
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
				if alerts == 1 && !c.embedded && !strings.Contains(message, "文件 → 历史与恢复 → 恢复未保存的绘图…") {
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

func TestRecoveryGraphicsAreOneShotAndDesktopOnly(t *testing.T) {
	t.Setenv(recoveryGraphics, "")
	cmd := desktopRestartCommand("OpenDraw.exe")
	if !strings.Contains("\n"+strings.Join(cmd.Environ(), "\n")+"\n", "\n"+recoveryGraphics+"=1\n") || os.Getenv(recoveryGraphics) != "" {
		t.Fatal("retry flag was not scoped to the new process")
	}
	for _, c := range []struct {
		flag  string
		embed bool
		args  []string
		want  bool
	}{
		{"1", false, nil, true},
		{"1", true, nil, false},
		{"1", false, []string{"input.chemdoc"}, false},
		{"other", false, nil, false},
	} {
		t.Setenv(recoveryGraphics, c.flag)
		if takeRecoveryGraphics(c.embed, c.args) != c.want {
			t.Fatalf("retry scope %+v", c)
		}
		if _, present := os.LookupEnv(recoveryGraphics); present || takeRecoveryGraphics(false, nil) {
			t.Fatal("second startup inherited the recovery option")
		}
	}
}

func TestExplicitSoftwareRenderingNeverReplaysRecovery(t *testing.T) {
	for _, tc := range []struct {
		args           []string
		embedded, want bool
	}{
		{[]string{"--software-rendering"}, false, true},
		{[]string{"--software-rendering", "drawing.chemdoc"}, false, true},
		{[]string{"--software-rendering", "-Embedding"}, true, false},
		{[]string{"drawing.chemdoc", "--software-rendering"}, false, false},
	} {
		t.Setenv(recoveryGraphics, "1")
		t.Setenv(retrySource, "sotherwindow123")
		a := &App{}
		if a.recoveryRenderer(tc.embedded, tc.args) != tc.want || a.recovery.previous != "" {
			t.Fatalf("wrong compatibility mode or reused identity for %+v", tc)
		}
		if a.recoveryRenderer(false, nil) {
			t.Fatal("option survived one launch")
		}
	}
}

func TestBrowserRetryMatchesOnlyPreviousWindow(t *testing.T) {
	const current = "saccount35608"
	const previous = "swindowa54678"
	for _, tc := range []struct {
		label, source, flag string
		embedded            bool
		args                []string
		want                string
	}{
		{"retry", previous, "1", false, nil, previous},
		{"ordinary", previous, "", false, nil, ""},
		{"invalid", "C:/personal/example.chemdoc", "1", false, nil, ""},
		{"same", current, "1", false, nil, ""},
		{"file", previous, "1", false, []string{"initial.chemdoc"}, ""},
		{"embedded", previous, "1", true, nil, ""},
	} {
		t.Run(tc.label, func(t *testing.T) {
			a := &App{embedded: tc.embedded}
			t.Setenv(recoveryGraphics, tc.flag)
			t.Setenv(retrySource, tc.source)
			a.recoveryRenderer(tc.embedded, tc.args)
			for _, key := range []string{retrySource, recoveryGraphics} {
				if _, present := os.LookupEnv(key); present {
					t.Fatal("startup hint not consumed")
				}
			}
			if a.RecoveryWindow("path/should-not-pass") != "" || a.RecoveryWindow(current) != tc.want || a.RecoveryWindow("sother012345") != "" {
				t.Fatal("unexpected source window or replacement registration")
			}
			cmd := a.recoveryCommand("OpenDraw.exe")
			if len(cmd.Args) != 1 {
				t.Fatal("replayed startup arguments")
			}
			var ids []string
			for _, entry := range cmd.Environ() {
				if strings.HasPrefix(entry, retrySource+"=") {
					ids = append(ids, strings.TrimPrefix(entry, retrySource+"="))
				}
			}
			if tc.embedded && len(ids) != 0 || !tc.embedded && (len(ids) != 1 || ids[0] != current) {
				t.Fatal("retry must carry only the interrupted desktop window")
			}
		})
	}
}

func TestBrowserExitUsesSelectedLanguage(t *testing.T) {
	for lang, m := range dialogCatalog {
		a := new(App)
		a.SetDialogLanguage(lang)
		var calls []string
		restarts := 0
		failRestart := func() error { restarts++; return errors.New("private-fixture") }
		a.dialogText().recoverBrowserWindow(false, func(s string, retry bool) bool {
			calls = append(calls, s)
			if retry != (len(calls) == 1) {
				t.Error(lang, "wrong restart offer")
			}
			return retry
		}, failRestart)
		if len(calls) != 2 || calls[0] != m.ExitDesktop || calls[1] != m.RestartFailed || restarts != 1 {
			t.Error(lang, "wrong retry handling")
		}
		a.dialogText().recoverBrowserWindow(true, func(s string, retry bool) bool {
			if retry || s != m.ExitEmbedded {
				t.Error(lang, "wrong Office prompt")
			}
			calls = append(calls, s)
			return true
		}, failRestart)
		if len(calls) != 3 || restarts != 1 {
			t.Error(lang, "must never restart embedded editing")
		}
	}
}
