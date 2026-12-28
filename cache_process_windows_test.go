//go:build windows

package main

import (
	"bytes"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// Each worker uses the same private test cache. They race for one remaining
// recovery slot and then append independent, identifiable log records.
func TestCacheProcesses(t *testing.T) {
	const records = 24
	if id := os.Getenv("OPENDRAW_TEST_CACHE_WORKER"); id == "a" || id == "b" {
		dir := os.Getenv("OPENDRAW_TEST_CACHE_DIR")
		if dir == "" || dir != os.Getenv("LOCALAPPDATA") {
			t.Fatal("missing isolated cache")
		}
		if err := os.WriteFile(filepath.Join(dir, id+".ready"), nil, 0600); err != nil {
			t.Fatal(err)
		}
		waitForRevisionTestFile(t, filepath.Join(dir, "start"))
		a := &App{}
		err := a.recoveryPut(id, "{}", id, smallRecoveryBudget(5))
		if err != nil && !errors.Is(err, errRecoveryQuota) {
			t.Fatal(err)
		}
		if err == nil {
			if err := os.WriteFile(filepath.Join(dir, id+".saved"), nil, 0600); err != nil {
				t.Fatal(err)
			}
		}
		for i := 0; i < records; i++ {
			if err := a.LogError(fmt.Sprintf("worker=%s%02d\n\ncontinuation=%s%02d", id, i, id, i)); err != nil {
				t.Fatal(err)
			}
		}
		return
	}

	dir := isolatedCache(t)
	app := &App{}
	if err := app.LogError("starting"); err != nil {
		t.Fatal(err)
	}
	// Trigger one rotation on the first worker write.
	p, err := errorLogFile()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Truncate(p, errorLogMax-1); err != nil {
		t.Fatal(err)
	}
	var cmds []*exec.Cmd
	for _, id := range []string{"a", "b"} {
		c := exec.Command(os.Args[0], "-test.run=^TestCacheProcesses$")
		c.Env = append(os.Environ(), "OPENDRAW_TEST_CACHE_WORKER="+id, "OPENDRAW_TEST_CACHE_DIR="+dir)
		c.Stdout = new(bytes.Buffer)
		c.Stderr = c.Stdout
		if err := c.Start(); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = c.Process.Kill() })
		cmds = append(cmds, c)
		waitForRevisionTestFile(t, filepath.Join(dir, id+".ready"))
	}
	if err := os.WriteFile(filepath.Join(dir, "start"), nil, 0600); err != nil {
		t.Fatal(err)
	}
	for _, c := range cmds {
		if err := c.Wait(); err != nil {
			t.Fatal(err, c.Stdout)
		}
	}
	winners, err := filepath.Glob(filepath.Join(dir, "*.saved"))
	if err != nil || len(winners) != 1 {
		t.Fatalf("budget race winners %q, %v", winners, err)
	}
	id := strings.TrimSuffix(filepath.Base(winners[0]), ".saved")
	if b, err := app.RecoveryGet(id); err != nil || b != id {
		t.Fatalf("wrong recovered body %q, %v", b, err)
	}
	if metas, err := app.RecoveryList(); err != nil || len(metas) != 1 {
		t.Fatalf("quota exceeded: %q, %v", metas, err)
	}
	log, err := app.ErrorLog()
	if err != nil || len(log) > errorLogMax || strings.Contains(log, "\x00") {
		t.Fatalf("log rotation: %d bytes, %v", len(log), err)
	}
	for _, id := range []string{"a", "b"} {
		for i := 0; i < records; i++ {
			needle := fmt.Sprintf("worker=%s%02d\n\ncontinuation=%s%02d\n\n", id, i, id, i)
			if strings.Count(log, needle) != 1 {
				t.Fatalf("missing or duplicated complete log entry %q", needle)
			}
		}
	}
}

func TestErrorLogBoundedTail(t *testing.T) {
	isolatedCache(t)
	app := &App{}
	if err := app.LogError("excluded"); err != nil {
		t.Fatal(err)
	}
	p, err := errorLogFile()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Truncate(p, 16*errorLogMax); err != nil {
		t.Fatal(err)
	}
	f, err := os.OpenFile(p, os.O_APPEND|os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := f.WriteString("end of older record\n\n2025-01-02 03:04:05 +0800  OpenDraw 1.0\nrecord\n\ntrace\n\n"); err != nil {
		t.Fatal(err)
	}
	if err := f.Close(); err != nil {
		t.Fatal(err)
	}
	for _, rotate := range []bool{false, true} {
		if rotate {
			if err := app.LogError("next"); err != nil {
				t.Fatal(err)
			}
		}
		log, err := app.ErrorLog()
		if err != nil || !strings.HasPrefix(log, "2025-01-02") || !strings.Contains(log, "record\n\ntrace\n\n") ||
			strings.Contains(log, "next") != rotate || strings.Contains(log, "excluded") || len(log) > 512 {
			t.Fatalf("bounded tail: rotate=%v, %q, %v", rotate, log, err)
		}
	}
}
