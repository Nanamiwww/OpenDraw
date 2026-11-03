//go:build windows

package main

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"
)

// Every executable is a copy of this controlled test binary. No COM, Office,
// registry or clipboard operation. All outputs under the auditor's directory.
func init() {
	mode := os.Getenv("OPENDRAW_FORMAL_PROBE32_MODE")
	if mode == "" {
		return
	}
	if len(os.Args) > 1 && os.Args[1] == "--formal-synthetic-server" {
		_ = os.MkdirAll(filepath.Dir(oleLogPath()), 0700)
		f, e := os.OpenFile(oleLogPath(), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0600)
		if e != nil {
			os.Exit(71)
		}
		fmt.Fprintf(f, "2030-01-01 00:00:00 [%d] server started: 1.0.31 %s\n2030-01-01 00:00:00 [%d] object created\n", os.Getpid(), os.Args[0], os.Getpid())
		f.Close()
		time.Sleep(20 * time.Second)
		os.Exit(0)
	}
	if len(os.Args) < 2 || os.Args[1] != "-NoProfile" {
		return
	}
	var report, release string
	for i := 1; i+1 < len(os.Args); i++ {
		if os.Args[i] == "-Report" {
			report = os.Args[i+1]
		}
		if os.Args[i] == "-Release" {
			release = os.Args[i+1]
		}
	}
	if report == "" || release == "" {
		os.Exit(72)
	}
	server := exec.Command(os.Getenv("OPENDRAW_FORMAL_PARENT_EXE"), "--formal-synthetic-server")
	server.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	if server.Start() != nil {
		os.Exit(73)
	}
	defer func() { _ = server.Process.Kill(); _ = server.Wait() }()
	for until := time.Now().Add(5 * time.Second); time.Now().Before(until); {
		if b, _ := os.ReadFile(oleLogPath()); strings.Contains(string(b), "object created") {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	_ = os.WriteFile(report, []byte(`{"Bits":32,"Phase":"holding"}`), 0600)
	for until := time.Now().Add(8 * time.Second); time.Now().Before(until); {
		if _, e := os.Stat(release); e == nil {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	if mode == "hang-release" {
		time.Sleep(20 * time.Second)
		os.Exit(0)
	}
	if mode == "exit7" {
		os.Exit(7)
	}
	_ = os.WriteFile(report, []byte(`{"Bits":32,"Phase":"released"}`), 0600)
	os.Exit(0)
}
func TestRepair131Probe32ReleaseAndExit(t *testing.T) {
	root := os.Getenv("OPENDRAW_FORMAL_OUTPUT")
	if root == "" {
		root = t.TempDir()
	}
	os.MkdirAll(root, 0700)
	var records []map[string]any
	for _, mode := range []string{"normal", "exit7", "hang-release"} {
		t.Run(mode, func(t *testing.T) {
			dir := filepath.Join(root, mode)
			os.MkdirAll(dir, 0700)
			t.Setenv("LOCALAPPDATA", filepath.Join(dir, "local"))
			t.Setenv("WINDIR", filepath.Join(dir, "win"))
			t.Setenv("OPENDRAW_FORMAL_PROBE32_MODE", mode)
			t.Setenv("OPENDRAW_FORMAL_PARENT_EXE", os.Args[0])
			fake := filepath.Join(os.Getenv("WINDIR"), `SysWOW64\WindowsPowerShell\v1.0\powershell.exe`)
			os.MkdirAll(filepath.Dir(fake), 0700)
			bytes, e := os.ReadFile(os.Args[0])
			if e != nil {
				t.Fatal(e)
			}
			if e = os.WriteFile(fake, bytes, 0700); e != nil {
				t.Fatal(e)
			}
			r := &diagRun{dir: dir, exe: os.Args[0], job: newKillJob(), spared: map[uint32]bool{}}
			defer r.job.close()
			if r.job.h == 0 {
				t.Fatal("no controlled helper job")
			}
			diagCtl.mu.Lock()
			diagCtl.st = DiagState{RunID: "formal-" + mode, Running: true}
			diagCtl.mu.Unlock()
			started := time.Now()
			r.probe32(context.Background())
			st := diagSnapshot()
			b, _ := os.ReadFile(filepath.Join(dir, "probe32.json"))
			records = append(records, map[string]any{"mode": mode, "elapsedMS": time.Since(started).Milliseconds(), "state": st, "lastWorkerReport": string(b)})
			if mode == "normal" {
				if diagCount(st.Items).Pass != 1 {
					t.Fatalf("normal control failed: %+v", st.Items)
				}
			} else {
				if diagCount(st.Items).Pass != 0 {
					t.Errorf("false pass after %s: %+v", mode, st.Items)
				}
			}
		})
	}
	b, _ := json.MarshalIndent(records, "", "  ")
	_ = os.WriteFile(filepath.Join(root, "probe32-evidence.json"), b, 0600)
}
