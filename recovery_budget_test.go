package main

import (
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

func smallRecoveryBudget(n int64) recoveryLimits {
	return recoveryLimits{bytes: n, files: 6, reserve: 16, free: func(string) (uint64, error) { return 4096, nil }}
}

func TestRecoveryBudgetConfiguration(t *testing.T) {
	for _, tc := range []struct {
		raw string
		mib int64
	}{{"", 4096}, {"bad", 4096}, {"127", 4096}, {"128", 128}, {"16384", 16384}, {"16385", 4096}} {
		t.Setenv("OPENDRAW_RECOVERY_MIB", tc.raw)
		b := recoveryBudget()
		if b.bytes != tc.mib<<20 || b.reserve != 128<<20 {
			t.Errorf("%q: %+v", tc.raw, b)
		}
	}
}

func isolatedCache(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	t.Setenv("XDG_CACHE_HOME", dir)
	return dir
}

func TestRecoveryBudgetKeepsOldPair(t *testing.T) {
	isolatedCache(t)
	app := &App{}
	b := smallRecoveryBudget(10)
	put := func(meta, doc string) error { return app.recoveryPut("one", meta, doc, b) }
	check := func(meta, doc string) {
		t.Helper()
		path, err := recoveryPath("one", ".meta")
		if err != nil {
			t.Fatal(err)
		}
		raw, err := os.ReadFile(path)
		if err != nil || string(raw) != meta {
			t.Fatalf("metadata %q: %v", raw, err)
		}
		if actual, err := app.RecoveryGet("one"); err != nil || actual != doc {
			t.Fatalf("document %q: %v", actual, err)
		}
		if entries, err := os.ReadDir(filepath.Dir(path)); err != nil || len(entries) != 2 {
			t.Fatalf("unexpected files %v %v", entries, err)
		}
	}
	if err := put("01", "12345678"); err != nil {
		t.Fatal(err)
	}
	for _, tc := range [][2]string{{"X", "1234567890"}, {"123", ""}} {
		if err := put(tc[0], tc[1]); !errors.Is(err, errRecoveryQuota) {
			t.Fatalf("accepted excess %q (%v)", tc, err)
		}
		check("01", "12345678")
	}
	b.free = func(string) (uint64, error) { return 25, nil }
	if err := put("02", "abcdefgh"); !errors.Is(err, errRecoveryQuota) {
		t.Fatal("no space for both a staged pair and the reserve", err)
	}
	check("01", "12345678")
	b.free = func(string) (uint64, error) { return 26, nil }
	if err := put("02", "abcdefgh"); err != nil {
		t.Fatal("exact free-space boundary", err)
	}
	b.bytes = 4
	if err := put("03", ""); err != nil {
		t.Fatal("heartbeat without growth after quota reduction", err)
	}
	check("03", "abcdefgh")
	if err := put("04", "abc"); err != nil {
		t.Fatal("smaller replacement should fit", err)
	}
	check("04", "abc")
	b.free = func(string) (uint64, error) { return 0, os.ErrPermission }
	if err := put("05", "a"); !errors.Is(err, os.ErrPermission) {
		t.Fatal("free-space check failed open", err)
	}
	check("04", "abc")
}

func TestRecoveryBudgetConcurrentWindows(t *testing.T) {
	for _, countOnly := range []bool{false, true} {
		t.Run(strconv.FormatBool(countOnly), func(t *testing.T) {
			isolatedCache(t)
			b := smallRecoveryBudget(9)
			if countOnly {
				b.bytes, b.files = 512, 2
			}
			start := make(chan struct{})
			done := make(chan error, 2)
			for _, id := range []string{"a", "b"} {
				go func() {
					<-start
					done <- (&App{}).recoveryPut(id, "{}", "abc", b)
				}()
			}
			close(start)
			x, y := <-done, <-done
			if !(x == nil && errors.Is(y, errRecoveryQuota) || y == nil && errors.Is(x, errRecoveryQuota)) {
				t.Fatalf("expected a single committed pair: %v %v", x, y)
			}
			d, err := recoveryDir()
			if err != nil {
				t.Fatal(err)
			}
			files, err := os.ReadDir(d)
			if err != nil || len(files) != 2 || strings.TrimSuffix(files[0].Name(), ".doc") != strings.TrimSuffix(files[1].Name(), ".meta") {
				t.Fatalf("torn pair %v, %v", files, err)
			}
		})
	}
}

func TestBoundedSnapshotReads(t *testing.T) {
	dir := isolatedCache(t)
	p := filepath.Join(dir, "sample")
	write := func(s string) {
		t.Helper()
		if err := os.WriteFile(p, []byte(s), 0600); err != nil {
			t.Fatal(err)
		}
	}
	write("abc")
	before, err := os.Lstat(p)
	if err != nil {
		t.Fatal(err)
	}
	if data, err := readRegularBounded(p, 3, before); string(data) != "abc" || err != nil {
		t.Fatalf("%q %v", data, err)
	}
	if err := os.Rename(p, p+".old"); err != nil {
		t.Fatal(err)
	}
	write("xyz")
	if err := os.Chtimes(p, before.ModTime(), before.ModTime()); err != nil {
		t.Fatal(err)
	}
	if data, err := readRegularBounded(p, 3, before); data != nil || err == nil {
		t.Fatal("same-size replacement read using an old identity")
	}
	write("abcd")
	if data, err := readRegularBounded(p, 3, nil); data != nil || err == nil {
		t.Fatal("read beyond limit")
	}
	if data, err := readRegularBounded(dir, 3, nil); data != nil || err == nil {
		t.Fatal("directory treated as regular file")
	}
}

// Legacy writer for cache fixtures, external-restore simulations and lock tests.
// Never exported by the desktop host. The production entry is RecoveryCommit.
func (a *App) RecoveryPut(id, meta, doc string) error {
	return a.recoveryPut(id, meta, doc, recoveryBudget())
}

func (a *App) recoveryPut(id, meta, doc string, budget recoveryLimits) error {
	if len(meta) > recoveryMaxMeta || len(doc) > recoveryMaxDoc {
		return pageErrorf("drawing.large", "绘图太大")
	}
	mp, err := recoveryPath(id, ".meta")
	if err != nil {
		return err
	}
	dp := filepath.Join(filepath.Dir(mp), id+".doc")
	release, err := lockCacheEntry(mp)
	if err != nil {
		return err
	}
	defer release()
	raw := []byte(meta)
	m, indexed := decodeRecoveryIndex(raw, id)
	if !indexed && (m.fields["id"] != nil || m.fields["bodySHA256"] != nil || m.fields["bodyStamp"] != nil) {
		return pageErrorf("recovery.invalid", "备份无效")
	}
	if doc != "" {
		body := []byte(doc)
		var hash string
		if indexed {
			hash = recoveryHash(body)
			raw, err = m.bound(hash, "")
			if err != nil {
				return err
			}
		}
		return saveRecoveryBody(mp, dp, raw, body, hash, budget, func() (*recoveryEntry, error) {
			entry, err := openRecoveryEntry(mp, false)
			if errors.Is(err, os.ErrNotExist) {
				return nil, nil
			}
			return entry, err
		})
	}
	// A stale timer must never turn a restored body into a new snapshot
	// carrying the old name, revision or state.
	e, err := openRecoveryEntry(mp, false)
	if err != nil {
		return pageErrorf("recovery.missing", "备份不存在")
	}
	defer e.body.Close()
	if !indexed && e.opaque {
		return writeRecoveryMeta(mp, e.raw, raw, budget)
	}
	if !indexed || !e.indexed || e.index.hash == "" && m.stamp == "" && m.hash == "" {
		return pageErrorf("recovery.invalid", "备份无效")
	}
	_, hash, err := e.read()
	if err != nil {
		return err
	}
	return e.update(mp, m, hash, budget)
}

// Exercise the same receipt returned to the embedded UI. Restores below use
// only files under isolatedCache, never the user's real backup directory.
func TestRecoveryCommitBindsEveryWrite(t *testing.T) {
	isolatedCache(t)
	app, peer := &App{}, &App{}
	const id = "editing"
	const first = `{"id":"editing","session":"same","inst":"home","state":"open","t":10,"t0":10,"revision":1}`
	const beat = `{"id":"editing","session":"same","inst":"home","state":"open","t":10,"t0":10,"revision":1,"beat":20}`
	const next = `{"id":"editing","session":"same","inst":"home","state":"open","t":11,"t0":10,"revision":2}`
	const a = `{"atoms":[],"texts":[{"text":"α"}]}`
	const b = `{"atoms":[],"texts":[{"text":"β"}]}`
	write := func(before, meta, body string, expect bool) string {
		t.Helper()
		row, err := app.RecoveryCommit(id, before, meta, body)
		if err != nil || (row != "") != expect {
			t.Fatalf("commit(%q, %t): %q, %v", meta, expect, row, err)
		}
		if expect {
			rows, err := peer.RecoveryList()
			if err != nil || len(rows) != 1 || rows[0] != row {
				t.Fatalf("issued receipt differs from persisted row: %q vs %q: %v", row, rows, err)
			}
		}
		return row
	}
	r1 := write("", first, a, true)
	write("", first, b, false)
	r2 := write(r1, beat, "", true)
	write(r1, next, b, false)
	r3 := write(r2, next, b, true)
	if got, err := peer.RecoveryRead(id, r3); err != nil || got != b {
		t.Fatal("wrong committed body", err)
	}
	for _, meta := range []string{first, strings.Replace(first, "home", "away", 1),
		strings.Replace(first, "same", "other", 1), next, beat} {
		if err := peer.RecoveryPut(id, first, a); err != nil {
			t.Fatal(err)
		}
		rows, err := app.RecoveryList()
		if err != nil || len(rows) != 1 {
			t.Fatal("missing original", err)
		}
		if err := peer.RecoveryPut(id, meta, b); err != nil {
			t.Fatal(err)
		}
		stored, err := peer.RecoveryList()
		if err != nil || len(stored) != 1 {
			t.Fatal("missing replacement", err)
		}
		write(rows[0], beat, "", false)
		write(rows[0], next, a, false)
		write("", first, a, false)
		if got, err := peer.RecoveryRead(id, stored[0]); err != nil || got != b {
			t.Fatal("lost replacement", err)
		}
	}
	if err := peer.RecoveryPut(id, first, a); err != nil {
		t.Fatal(err)
	}
	rows, err := app.RecoveryList()
	if err != nil || len(rows) != 1 {
		t.Fatal("missing row", err)
	}
	write(rows[0], strings.Replace(next, "home", "away", 1), b, false)
	dp, err := recoveryPath(id, ".doc")
	if err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(dp, []byte(b), 0600); err != nil {
		t.Fatal(err)
	}
	write(rows[0], beat, "", false)
	write(rows[0], next, a, false)
	if got, err := os.ReadFile(dp); err != nil || string(got) != b {
		t.Fatal("lost restored body", err)
	}
	if err = os.Remove(strings.TrimSuffix(dp, ".doc") + ".meta"); err != nil {
		t.Fatal(err)
	}
	write("", first, a, false)
	if err = os.Remove(dp); err != nil {
		t.Fatal(err)
	}
	write(rows[0], next, a, false)
	write("", first, a, true)
}
