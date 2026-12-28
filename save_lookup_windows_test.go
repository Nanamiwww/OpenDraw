package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Exercise the slow path without changing Windows access permissions
// or relying on the scheduler to hit a particular deletion window.
func TestSaveNameLookupRetry(t *testing.T) {
	path := filepath.Join(t.TempDir(), "MATERI~1.CHE")
	const visible = "materials and spectra.chemdoc"
	var waits []time.Duration
	pause := func(d time.Duration) {
		if d < time.Millisecond || d > 64*time.Millisecond {
			t.Fatalf("invalid retry interval %v", d)
		}
		waits = append(waits, d)
	}
	calls := 0
	lookup := func(p *uint16, buf *uint16, size uint32) (uint32, error) {
		calls++
		if windows.UTF16PtrToString(p) != path {
			t.Fatal("lookup changed target during retry")
		}
		if calls <= 9 {
			return 0, []error{windows.ERROR_ACCESS_DENIED, windows.ERROR_SHARING_VIOLATION, windows.ERROR_LOCK_VIOLATION}[calls%3]
		}
		full, err := windows.UTF16FromString(filepath.Join(filepath.Dir(path), strings.Repeat("a", 220), visible))
		if err != nil {
			t.Fatal(err)
		}
		if len(full) > int(size) {
			return uint32(len(full)), nil
		}
		copy(unsafe.Slice(buf, size), full)
		return uint32(len(full) - 1), nil
	}
	got, err := longSaveNameWith(path, lookup, pause, nil)
	if err != nil || got != visible || len(waits) != 9 || calls != 11 {
		t.Fatalf("long name %q, error %v, %d calls with waits %v", got, err, calls, waits)
	}
	for _, failure := range []error{windows.ERROR_ACCESS_DENIED, windows.ERROR_INVALID_NAME, windows.ERROR_FILE_NOT_FOUND} {
		calls = 0
		waits = nil
		got, err := longSaveNameWith(path, func(*uint16, *uint16, uint32) (uint32, error) {
			calls++
			if calls > 13 {
				t.Fatal("unbounded file name lookup")
			}
			return 0, failure
		}, pause, func(*uint16) string { return "" })
		attempts, expected, want := 1, "", failure
		switch failure {
		case windows.ERROR_ACCESS_DENIED:
			attempts = 13
		case windows.ERROR_FILE_NOT_FOUND:
			expected, want = filepath.Base(path), nil
		}
		if err != want || got != expected || calls != attempts || len(waits) != attempts-1 {
			t.Fatalf("lookup %v returned %q, %v in %d attempts with waits %v", failure, got, err, calls, waits)
		}
	}
}

// resolveSaveTarget runs before the per-entry lock. An old list can be
// removing a sidecar while the owner is reserving its next snapshot.
func TestSaveTargetConcurrentRecreation(t *testing.T) {
	file := filepath.Join(t.TempDir(), "editing-window.meta")
	want, err := resolveSaveTarget(file)
	if err != nil {
		t.Fatal(err)
	}
	const readers = 3
	start := make(chan struct{})
	done := make(chan struct{})
	results := make(chan error, readers)
	var ready sync.WaitGroup
	ready.Add(readers)
	for i := 0; i < readers; i++ {
		go func() {
			ready.Done()
			<-start
			for {
				got, err := resolveSaveTarget(file)
				if err != nil || got != want {
					results <- fmt.Errorf("target changed during replacement: %v, error %v", got != want, err)
					return
				}
				select {
				case <-done:
					results <- nil
					return
				default:
				}
			}
		}()
	}
	ready.Wait()
	close(start)
	for i := 0; i < 96; i++ {
		if err := writeReplace(file, []byte("{}")); err != nil {
			t.Error(err)
			break
		}
		if err := removeRetry(file); err != nil {
			t.Error(err)
			break
		}
	}
	close(done)
	for i := 0; i < readers; i++ {
		if err := <-results; err != nil {
			t.Error(err)
		}
	}
}

// Hold a real DELETE_PENDING entry open beyond any retry loop. Windows
// may map this state to ACCESS_DENIED, while a live directory listing
// still contains its primary and short names. Never create an alias.
func TestSavePendingName(t *testing.T) {
	for _, leaf := range []string{"editing-window.meta", "含氟配合物 1.chemdoc", "SAVE123.CHE"} {
		t.Run(leaf, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), leaf)
			if err := os.WriteFile(path, []byte("{}"), 0600); err != nil {
				t.Fatal(err)
			}
			want, err := resolveSaveTarget(path)
			if err != nil {
				t.Fatal(err)
			}
			parent, err := windows.UTF16PtrFromString(filepath.Dir(path))
			if err != nil {
				t.Fatal(err)
			}
			const share = windows.FILE_SHARE_READ | windows.FILE_SHARE_WRITE | windows.FILE_SHARE_DELETE
			dir, err := windows.CreateFile(parent, windows.FILE_READ_ATTRIBUTES, share, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_BACKUP_SEMANTICS, 0)
			if err != nil {
				t.Fatal(err)
			}
			defer windows.CloseHandle(dir)
			p, err := windows.UTF16PtrFromString(path)
			if err != nil {
				t.Fatal(err)
			}
			// Even if the caller supplied a synthetic denial, the entry
			// must actually be pending. Never use a listing by itself.
			if got := pendingSaveName(dir, false, p, leaf); got != "" {
				t.Fatalf("ordinary listing used after denial: %q", got)
			}
			paths := []string{path}
			var buf [1024]uint16
			if n, err := windows.GetShortPathName(p, &buf[0], uint32(len(buf))); err == nil && n > 0 && n < uint32(len(buf)) {
				if short := filepath.Base(windows.UTF16ToString(buf[:n])); short != leaf {
					paths = append(paths, filepath.Join(filepath.Dir(path), short))
				}
			}
			h, err := windows.CreateFile(p, windows.DELETE|windows.GENERIC_READ, share, nil, windows.OPEN_EXISTING, 0, 0)
			if err != nil {
				t.Fatal(err)
			}
			defer windows.CloseHandle(h)
			var pending byte = 1
			if err := windows.SetFileInformationByHandle(h, windows.FileDispositionInfo, &pending, 1); err != nil {
				t.Fatal(err)
			}
			for _, invalid := range []string{"*.meta", ".", "..", "a:b", "a/b", "a\\b", "other."} {
				if got := pendingSaveName(dir, false, p, invalid); got != "" {
					t.Fatalf("nonliteral match %q for %q", got, invalid)
				}
			}
			for _, alias := range paths {
				ptr, err := windows.UTF16PtrFromString(alias)
				if err != nil {
					t.Fatal(err)
				}
				// Filesystems with immediate unlink may no longer have
				// any entry. In that case the short name is no alias.
				var data windows.Win32finddata
				find, err := windows.FindFirstFile(ptr, &data)
				if os.IsNotExist(err) && alias != path {
					continue
				}
				if err == nil {
					windows.FindClose(find)
				}
				t.Logf("pending %q", filepath.Base(alias))
				got, err := resolveSaveTarget(alias)
				if err != nil || got.key != want.key || got.path != path {
					t.Fatalf("pending %q changed target: %v, %v", filepath.Base(alias), got, err)
				}
			}
		})
	}
}
