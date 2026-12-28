//go:build windows

package distribution

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

func TestUpdateLockProcess(t *testing.T) {
	const key = "OPENDRAW_TEST_BUSY_INSTALLATION"
	if dir := os.Getenv(key); dir != "" {
		release, err := claimInstallation(dir)
		if release != nil {
			release()
		}
		if !errors.Is(err, ErrBusy) {
			t.Fatalf("second process acquired a live installation: %v", err)
		}
		return
	}
	f := demo(t, Desktop)
	release, err := claimInstallation(f.dir)
	must(t, err)
	defer func() {
		if release != nil {
			release()
		}
	}()
	for _, path := range []string{f.dir, strings.ToUpper(f.dir)} {
		if err := f.pkg.Install(path, oldVersion, f.pub); !errors.Is(err, ErrBusy) {
			t.Fatalf("recursive acquisition of %q: %v", path, err)
		}
	}
	other, err := claimInstallation(filepath.Clean(t.TempDir()))
	must(t, err)
	other()
	self, err := os.Executable()
	must(t, err)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, self, "-test.run=^TestUpdateLockProcess$")
	cmd.Env = append(os.Environ(), key+"="+f.dir)
	cmd.SysProcAttr = &windows.SysProcAttr{CreationFlags: windows.CREATE_NO_WINDOW}
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("competing updater: %v %s", err, output)
	}
	check(t, f.dir, f.older)
	release()
	release = nil
	must(t, f.pkg.Install(f.dir, oldVersion, f.pub))
	if err = f.pkg.Install(f.dir, oldVersion, f.pub); !errors.Is(err, ErrChanged) {
		t.Fatalf("stale second window replay: %v", err)
	}
	check(t, f.dir, f.newer)
}

func TestTransactionTransientForwardAndReverse(t *testing.T) {
	f := demo(t, Desktop)
	forward, reverse := 0, 0
	assertLocked := func() {
		t.Helper()
		release, err := claimInstallation(f.dir)
		if release != nil {
			release()
		}
		if !errors.Is(err, ErrBusy) {
			t.Fatalf("transaction lock not held: %v", err)
		}
	}
	move := func(from *os.File, to string) error {
		assertLocked()
		forward++
		switch forward {
		case 1:
			return &os.PathError{Op: "move", Path: from.Name(), Err: windows.ERROR_SHARING_VIOLATION}
		case 2:
			return windows.ERROR_LOCK_VIOLATION
		case 4:
			return windows.ERROR_ACCESS_DENIED
		}
		return moveNew(from, to)
	}
	undo := func(from *os.File, to string) error {
		assertLocked()
		reverse++
		if reverse == 1 {
			return windows.ERROR_SHARING_VIOLATION
		}
		return moveNew(from, to)
	}
	err := f.pkg.transact(f.dir, oldVersion, f.pub, move, undo, nil)
	if !errors.Is(err, ErrBusy) || forward != 4 || reverse != 2 {
		t.Fatalf("invalid retry policy: %v %d %d", err, forward, reverse)
	}
	check(t, f.dir, f.older)
	for _, pattern := range []string{".OpenDraw-stage-*", "OpenDraw-backup-*"} {
		found, err := filepath.Glob(filepath.Join(f.dir, pattern))
		if err != nil || len(found) != 0 {
			t.Fatalf("unexpected leftovers %v %v", found, err)
		}
	}
}

func TestTransactionRuntimeOccupancy(t *testing.T) {
	f := demo(t, MCP)
	runtime := filepath.Join(f.dir, "runtime", "node.exe")
	checks := 0
	free := func(path string) bool {
		checks++
		if path != runtime {
			t.Fatal("checked an unrelated runtime")
		}
		return checks > 1
	}
	if err := f.pkg.transact(f.dir, oldVersion, f.pub, moveNew, moveNew, free); !errors.Is(err, ErrBusy) {
		t.Fatal("occupied runtime", err)
	}
	check(t, f.dir, f.older)
	must(t, f.pkg.transact(f.dir, oldVersion, f.pub, moveNew, moveNew, free))
	check(t, f.dir, f.newer)
	if checks != 2 {
		t.Fatal("missing runtime preflight")
	}
}

func TestVerifiedMoveRechecksAndNeverReplaces(t *testing.T) {
	for _, tc := range []string{"during-retry", "during-rename", "budget", "brief-lock"} {
		t.Run(tc, func(t *testing.T) {
			f := demo(t, Desktop)
			out := filepath.Clean(t.TempDir())
			body := f.older["OpenDraw.exe"]
			item := File{"OpenDraw.exe", int64(len(body)), digest(body)}
			src, dst := filepath.Join(f.dir, item.Name), filepath.Join(out, item.Name)
			var b moveBudget
			if tc == "budget" {
				b.waited = 2 * time.Second
			}
			if tc == "brief-lock" {
				release, err := Hold(src)
				must(t, err)
				timer := time.AfterFunc(80*time.Millisecond, release)
				defer func() {
					if timer.Stop() {
						release()
					}
				}()
			}
			calls := 0
			err := b.transfer(f.dir, out, item, func(file *os.File, to string) error {
				calls++
				if tc == "budget" {
					return windows.ERROR_LOCK_VIOLATION
				}
				if tc == "brief-lock" {
					return moveNew(file, to)
				}
				if calls != 1 {
					t.Fatal("preflight skipped after conflict")
				}
				if e := os.Rename(src, src+".renamed"); e == nil {
					t.Fatal("verified file was replaceable during move")
				}
				must(t, os.WriteFile(to, []byte("unmanaged"), 0600))
				if tc == "during-retry" {
					return windows.ERROR_SHARING_VIOLATION
				}
				return moveNew(file, to)
			})
			if tc == "brief-lock" {
				if err != nil || calls != 1 || b.waited == 0 {
					t.Fatalf("could not recover from real sharing conflict %v %d", err, calls)
				}
				check(t, out, map[string]string{item.Name: body})
				return
			}
			if tc == "budget" {
				if !errors.Is(err, ErrBusy) || calls != 1 {
					t.Fatal("exceeded total retry budget", err, calls)
				}
			} else {
				if !errors.Is(err, ErrChanged) || calls != 1 {
					t.Fatalf("did not detect conflict: %v, calls %d", err, calls)
				}
				if got, e := os.ReadFile(dst); e != nil || string(got) != "unmanaged" {
					t.Fatal("overwrote an unrelated file", e)
				}
			}
			check(t, f.dir, f.older)
		})
	}
}

func TestTransactionCleanupRefusesChangedIdentity(t *testing.T) {
	f := demo(t, Desktop)
	root := filepath.Clean(t.TempDir())
	path := filepath.Join(root, "owned")
	must(t, os.Mkdir(path, 0700))
	locks := pins{}
	var tree privateTree
	must(t, tree.remember(path, locks))
	locks.close()
	must(t, os.Rename(path, filepath.Join(root, "original")))
	put(t, path, f.older)
	old, err := Local(path, oldVersion, f.pub, true)
	must(t, err)
	tree.clean(old.Inventory())
	check(t, path, f.older)
}

func TestTransferRealByteRangeLock(t *testing.T) {
	dir, out := t.TempDir(), t.TempDir()
	const body = "verified content"
	item := File{"带 空格.txt", int64(len(body)), digest(body)}
	path := filepath.Join(dir, item.Name)
	must(t, os.WriteFile(path, []byte(body), 0600))
	name, err := windows.UTF16PtrFromString(path)
	must(t, err)
	h, err := windows.CreateFile(name, windows.GENERIC_READ, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
	must(t, err)
	defer windows.CloseHandle(h)
	var ov windows.Overlapped
	must(t, windows.LockFileEx(h, windows.LOCKFILE_EXCLUSIVE_LOCK|windows.LOCKFILE_FAIL_IMMEDIATELY, 0, 1, 0, &ov))
	unlocked := make(chan error, 1)
	time.AfterFunc(120*time.Millisecond, func() { unlocked <- windows.UnlockFileEx(h, 0, 1, 0, &ov) })
	var budget moveBudget
	err = budget.transfer(dir, out, item, moveNew)
	must(t, <-unlocked)
	if err != nil || budget.waited == 0 {
		t.Fatalf("byte-range lock did not recover: %v; waited %v", err, budget.waited)
	}
	check(t, out, map[string]string{item.Name: body})
}

func TestTransferChecksSourceAfterConflict(t *testing.T) {
	dir, out := t.TempDir(), t.TempDir()
	item := File{"part.txt", 4, digest("good")}
	path := filepath.Join(dir, item.Name)
	must(t, os.WriteFile(path, []byte("good"), 0600))
	calls := 0
	var budget moveBudget
	err := budget.transfer(dir, out, item, func(f *os.File, _ string) error {
		calls++
		// End the first pass and model a writer acting before retry.
		must(t, f.Close())
		must(t, os.WriteFile(path, []byte("edit"), 0600))
		return windows.ERROR_SHARING_VIOLATION
	})
	if !errors.Is(err, ErrChanged) || calls != 1 {
		t.Fatalf("missed source drift %v, %d calls", err, calls)
	}
	check(t, dir, map[string]string{item.Name: "edit"})
	if _, err := os.Lstat(filepath.Join(out, item.Name)); !os.IsNotExist(err) {
		t.Fatal("unexpected destination", err)
	}
}

func TestTransactionResumesVerificationAfterRangeLock(t *testing.T) {
	for _, step := range []string{"preflight", "snapshot"} {
		t.Run(step, func(t *testing.T) {
			dir, out := t.TempDir(), t.TempDir()
			body := strings.Repeat("ABCDEFGH", 20<<10)
			item := File{"notice.txt", int64(len(body)), digest(body)}
			path := filepath.Join(dir, item.Name)
			must(t, os.WriteFile(path, []byte(body), 0600))
			name, err := windows.UTF16PtrFromString(path)
			must(t, err)
			h, err := windows.CreateFile(name, windows.GENERIC_READ, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
			must(t, err)
			defer windows.CloseHandle(h)
			ov := windows.Overlapped{Offset: 64 << 10}
			must(t, windows.LockFileEx(h, windows.LOCKFILE_EXCLUSIVE_LOCK|windows.LOCKFILE_FAIL_IMMEDIATELY, 0, 1, 0, &ov))
			// Confirm that the actual copy reader sees a lock, not corrupt data.
			if err = verifyInstalledFile(dir, item, nil); !errors.Is(err, windows.ERROR_LOCK_VIOLATION) {
				t.Fatal("lost lock error", err)
			}
			done := make(chan error, 1)
			time.AfterFunc(100*time.Millisecond, func() { done <- windows.UnlockFileEx(h, 0, 1, 0, &ov) })
			var budget moveBudget
			if step == "preflight" {
				err = verifyInstalledFile(dir, item, &budget)
			} else {
				locks := pins{}
				defer locks.close()
				err = snapshotInventory(dir, out, []File{item}, locks, &budget)
			}
			must(t, <-done)
			must(t, err)
			if step == "snapshot" {
				check(t, out, map[string]string{item.Name: body})
			}
			check(t, dir, map[string]string{item.Name: body})
		})
	}
}

func TestTransactionIncompleteRollbackRetainsWholeOldVersion(t *testing.T) {
	f := demo(t, Desktop)
	calls := 0
	move := func(source *os.File, to string) error {
		calls++
		if calls == 3 {
			return windows.ERROR_ACCESS_DENIED
		}
		return moveNew(source, to)
	}
	undo := func(*os.File, string) error { return windows.ERROR_ACCESS_DENIED }
	err := f.pkg.transact(f.dir, oldVersion, f.pub, move, undo, nil)
	if !errors.Is(err, ErrRestore) {
		t.Fatalf("missing recovery warning: %v", err)
	}
	stages, err := filepath.Glob(filepath.Join(f.dir, ".OpenDraw-stage-*"))
	must(t, err)
	if len(stages) != 1 {
		t.Fatalf("missing staged recovery %v", stages)
	}
	old := filepath.Join(stages[0], "previous")
	if _, err = Local(old, oldVersion, f.pub, true); err != nil {
		t.Fatal("independent inventory invalid", err)
	}
	check(t, old, f.older)
}
