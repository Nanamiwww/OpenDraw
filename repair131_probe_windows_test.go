//go:build windows

package main

import (
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

func TestRepair131ProbeFromDesktopSTA(t *testing.T) {
	// Exercise the real apartment boundary without activating an OLE server
	// or touching registration. This is the state of the packaged desktop EXE.
	done := make(chan string, 1)
	go func() {
		runtime.LockOSThread()
		if err := windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED); err != nil && err != syscall.Errno(1) {
			done <- err.Error()
			return
		}
		defer windows.CoUninitialize()
		caller := windows.GetCurrentThreadId()
		p := collectActivationProbeOnFreshThread(func() OleProbe {
			if windows.GetCurrentThreadId() == caller {
				return OleProbe{Error: "reused caller STA"}
			}
			if err := windows.CoInitializeEx(0, windows.COINIT_MULTITHREADED); err != nil && err != syscall.Errno(1) {
				return OleProbe{Error: err.Error()}
			}
			windows.CoUninitialize()
			return OleProbe{OK: true}
		})
		if !p.OK {
			done <- "fresh MTA probe failed: " + p.Error
			return
		}
		done <- ""
	}()
	select {
	case err := <-done:
		if err != "" {
			t.Fatal(err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("fresh COM thread did not finish")
	}
}

// These are actual isolated Windows helper processes, with no COM activation,
// Office, clipboard, desktop input or registration changes.
func TestRepair131ProbeHelperProcess(t *testing.T) {
	mode := os.Getenv("OPENDRAW_131_PROBE_TEST")
	if mode == "" {
		return
	}
	if mode == "hang" {
		time.Sleep(30 * time.Second)
		os.Exit(0)
	}
	path, token := os.Getenv("OPENDRAW_131_PROBE_PATH"), os.Getenv("OPENDRAW_131_PROBE_TOKEN")
	report := probeWorkerReport{Schema: "opendraw.activation.v1", Token: token, Finished: true, Result: OleProbe{OK: true, Exe: `C:\synthetic\OpenDraw.exe`, ClientPID: os.Getpid()}}
	switch mode {
	case "bad-token":
		report.Token = strings.Repeat("f", 32)
	case "bad-pid":
		report.Result.ClientPID++
	case "unfinished":
		report.Finished = false
	case "early-report":
		// Old diagnosis wrote Done before releasing COM. A file existing is
		// never enough to return success while its worker remains alive.
	case "exit-error":
		os.Exit(7)
	case "missing":
		os.Exit(0)
	}
	b, _ := json.Marshal(report)
	if mode == "partial" {
		b = []byte(`{"Schema":`)
	}
	if mode == "oversize" {
		b = make([]byte, (1<<20)+1)
	}
	if err := os.WriteFile(path, b, 0o600); err != nil {
		os.Exit(8)
	}
	if mode == "early-report" {
		time.Sleep(30 * time.Second)
	}
	os.Exit(0)
}

func TestRepair131ProbeProcessBoundary(t *testing.T) {
	for _, mode := range []string{"success", "hang", "early-report", "bad-token", "bad-pid", "unfinished", "exit-error", "missing", "partial", "oversize"} {
		t.Run(mode, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "report.json")
			token := strings.Repeat("a", 32)
			cmd := exec.Command(os.Args[0], "-test.run=^TestRepair131ProbeHelperProcess$")
			cmd.Env = append(os.Environ(), "OPENDRAW_131_PROBE_TEST="+mode, "OPENDRAW_131_PROBE_PATH="+path, "OPENDRAW_131_PROBE_TOKEN="+token)
			limit := 3 * time.Second
			if mode == "hang" || mode == "early-report" {
				limit = 150 * time.Millisecond
			}
			if mode == "early-report" {
				limit = 500 * time.Millisecond
			}
			start := time.Now()
			p, pending := waitProbeCommand(cmd, limit, path, token)
			if pending != nil {
				t.Fatal("owned helper exit not confirmed")
			}
			if time.Since(start) > limit+2500*time.Millisecond {
				t.Fatal("helper wait exceeded the bounded cleanup allowance")
			}
			if mode == "early-report" {
				if _, err := os.Stat(path); err != nil {
					t.Fatal("early completion fixture must actually publish before hanging")
				}
			}
			if mode == "success" {
				if !p.OK || p.ProbeID != token || p.ClientPID != cmd.Process.Pid || p.Exe != `C:\synthetic\OpenDraw.exe` {
					t.Fatalf("complete own result not retained: %+v", p)
				}
			} else if p.OK || p.Error == "" {
				t.Fatalf("%s incorrectly accepted: %+v", mode, p)
			}
		})
	}
}

func TestRepair131ProbeBusyImmediate(t *testing.T) {
	probeProcessSlot <- struct{}{}
	defer func() { <-probeProcessSlot }()
	start := time.Now()
	p := probeOwnProcess(5 * time.Second)
	if !p.NotRun || p.OK || time.Since(start) > time.Second {
		t.Fatalf("busy probe should promptly report unconfirmed: %+v", p)
	}
}

func TestRepair131ProbeContextCancel(t *testing.T) {
	path := filepath.Join(t.TempDir(), "report.json")
	cmd := exec.Command(os.Args[0], "-test.run=^TestRepair131ProbeHelperProcess$")
	cmd.Env = append(os.Environ(), "OPENDRAW_131_PROBE_TEST=hang")
	ctx, cancel := context.WithCancel(context.Background())
	time.AfterFunc(200*time.Millisecond, cancel)
	start := time.Now()
	p, pending := waitProbeCommandContext(ctx, cmd, 20*time.Second, path, strings.Repeat("a", 32))
	if pending != nil || !p.NotRun || p.OK || !strings.Contains(p.Error, "取消") || time.Since(start) > 3*time.Second {
		t.Fatalf("cancel must bound only the owned helper, without a success result: %+v", p)
	}
	ctx2, cancel2 := context.WithCancel(context.Background())
	cancel2()
	before := time.Now()
	p2 := probeOwnProcessContext(ctx2, time.Minute)
	if !p2.NotRun || p2.OK || time.Since(before) > time.Second {
		t.Fatal("already-cancelled probe must not start a child")
	}
}
