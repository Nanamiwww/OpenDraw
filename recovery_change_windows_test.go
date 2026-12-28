//go:build windows

package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestRecoveryChangeRequiresOriginalRevision(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	owner, peer := &App{}, &App{}
	const id = "only-copy"
	const first = `{"id":"only-copy","session":"one","state":"open","t":1,"t0":1,"revision":1}`
	const again = `{"id":"only-copy","session":"one","state":"open","t":1,"t0":1,"revision":2}`
	const clone = `{"id":"only-copy","session":"one","state":"restored","t":1,"t0":1,"revision":1}`
	const beat = `{"id":"only-copy","session":"one","state":"open","t":1,"t0":1,"revision":2,"beat":2}`
	const prompted = `{"id":"only-copy","session":"one","state":"open","t":1,"t0":1,"revision":2,"beat":2,"prompted":true}`
	write := func(meta, doc string) {
		t.Helper()
		if err := owner.RecoveryPut(id, meta, doc); err != nil {
			t.Fatal(err)
		}
	}
	check := func(before, after string, want bool) {
		t.Helper()
		if ok, err := peer.RecoveryChange(id, before, after); err != nil || ok != want {
			t.Fatalf("change %q -> %q returned %t, %v", before, after, ok, err)
		}
	}
	write(first, "a")
	firstRow := recoveryNamedRow(t, peer, first, "a")
	if body, err := peer.RecoveryRead(id, firstRow); err != nil || body != "a" {
		t.Fatal("the displayed copy was not readable", err)
	}
	if list, err := peer.RecoveryList(); err != nil || len(list) != 1 || list[0] != firstRow {
		t.Fatalf("initial list %q: %v", list, err)
	}
	write(again, "b")
	againRow := recoveryNamedRow(t, peer, again, "b")
	if body, err := peer.RecoveryRead(id, firstRow); err != nil || body != "" {
		t.Fatal("stale picker row exposed a new body", err)
	}
	if body, err := peer.RecoveryRead(id, againRow); err != nil || body != "b" {
		t.Fatal("rereading the new revision failed", err)
	}
	check(firstRow, clone, false)
	check(firstRow, "", false)
	write(beat, "")
	beatRow := recoveryNamedRow(t, peer, beat, "b")
	check(againRow, "", false)
	if _, err := peer.RecoveryChange(id, beatRow, `{"id":"unrelated","session":"one"}`); err == nil {
		t.Fatal("changed snapshot ID")
	}
	if _, err := peer.RecoveryChange("../bad", beatRow, ""); err == nil {
		t.Fatal("accepted bad ID")
	}
	check(beatRow, prompted, true)
	promptedRow := recoveryNamedRow(t, peer, prompted, "b")
	if list, err := peer.RecoveryList(); err != nil || len(list) != 1 || list[0] != promptedRow {
		t.Fatalf("re-read %q: %v", list, err)
	}
	if doc, err := owner.RecoveryGet(id); err != nil || doc != "b" {
		t.Fatalf("newer drawing lost: %q %v", doc, err)
	}
	check(beatRow, "", false)
	check(promptedRow, "", true)
	check(promptedRow, beat, false)
	if _, err := peer.RecoveryGet(id); err == nil {
		t.Fatal("deleted snapshot came back")
	}
}

func TestRecoveryChangeChecksOrphanAndContendedWrites(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	dir, err := recoveryDir()
	if err != nil {
		t.Fatal(err)
	}
	a, b := &App{}, &App{}
	const id = "peer"
	const old = `{"id":"peer","session":"s","t":12,"t0":10,"state":"open"}`
	const fresh = `{"id":"peer","session":"s","t":13,"t0":10,"state":"open"}`
	const restored = `{"id":"peer","session":"s","t":12,"t0":10,"state":"restored"}`
	const body = `{"format":"StructureStudio","atoms":[]}`
	if err := os.WriteFile(filepath.Join(dir, id+".doc"), []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	list, err := a.RecoveryList()
	if err != nil || len(list) != 1 {
		t.Fatal("missing orphan", err)
	}
	if err = b.RecoveryPut(id, old, body); err != nil {
		t.Fatal(err)
	}
	if ok, err := a.RecoveryChange(id, list[0], ""); err != nil || ok {
		t.Fatal("orphan deleted a named document", err)
	}
	for i := 0; i < 16; i++ {
		if err = a.RecoveryPut(id, old, "old"); err != nil {
			t.Fatal(err)
		}
		oldRow := recoveryNamedRow(t, b, old, "old")
		done := make(chan error, 1)
		go func() { done <- a.RecoveryPut(id, fresh, "fresh") }()
		replacement := ""
		if i%2 == 0 {
			replacement = restored
		}
		_, e := b.RecoveryChange(id, oldRow, replacement)
		if err = <-done; err != nil || e != nil {
			t.Fatalf("concurrent write %v, %v", err, e)
		}
		if doc, err := a.RecoveryGet(id); doc != "fresh" || err != nil {
			t.Fatalf("newer backup removed %q %v", doc, err)
		}
		if items, err := a.RecoveryList(); err != nil || len(items) != 1 || !sameRecoveryFields(items[0], fresh, "fresh") {
			t.Fatalf("stale status %q %v", items, err)
		}
	}
}
