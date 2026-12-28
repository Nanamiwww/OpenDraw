//go:build windows

package main

import (
	"encoding/json"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"testing"
	"time"
)

func TestRecoveryFindsUnindexedDocumentsWithoutWriting(t *testing.T) {
	t.Setenv("LOCALAPPDATA", t.TempDir())
	dir, err := recoveryDir()
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	old := now.Add(-40 * 24 * time.Hour)
	const regular = `{"format":"StructureStudio","atoms":[{},{}],"bonds":[],"arrows":[{}],"texts":[{}],"graphics":[{}]}`
	const protected = `{"format":"OpenDraw.Document","requires":["worksheet"],"drawing":{"format":"StructureStudio","atoms":[{}],"texts":[],"arrows":[],"measurements":[{}]}}`
	const metadata = `{"id":"pair","session":"open-session","t":1,"t0":1,"name":"Fixture"}`
	files := map[string]string{
		"pair.doc": regular, "pair.meta": metadata,
		"missing.doc":   regular,
		"protected.doc": protected,
		"badmeta.doc":   regular, "badmeta.meta": "{",
		"empty.doc": regular, "empty.meta": "{}",
		"foreign.doc": protected, "foreign.meta": metadata,
		"lag.doc": regular, "lag.meta": `{"id":"lag","session":"obsolete","t":1,"t0":1}`,
		"broken.doc":    `{"format":"StructureStudio","atoms":[`,
		"unrelated.doc": `{"format":"unknown","atoms":[]}`,
		"unknown.sstmp": "not created by this program",
	}
	// Write the complete legacy pair in publication order. The native
	// last-change timestamp also records Chtimes, independent of mtime.
	for _, name := range slices.Sorted(maps.Keys(files)) {
		body := files[name]
		file := filepath.Join(dir, name)
		if err := os.WriteFile(file, []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
		stamp := old
		if name == "lag.doc" {
			stamp = now
		}
		if err := os.Chtimes(file, stamp, stamp); err != nil {
			t.Fatal(err)
		}
	}
	app := &App{}
	for pass := 0; pass < 2; pass++ {
		list, err := app.RecoveryList()
		if err != nil || len(list) != 7 {
			t.Fatalf("got %d entries: %q %v", len(list), list, err)
		}
		seen := map[string]bool{}
		for _, s := range list {
			var row struct {
				ID, Session                string
				Unindexed                  bool
				Atoms, Arrows, Texts, Size int
			}
			if err := json.Unmarshal([]byte(s), &row); err != nil {
				t.Fatal(err)
			}
			if seen[row.ID] || files[row.ID+".doc"] == "" {
				t.Fatal("unusable id", row)
			}
			seen[row.ID] = true
			if row.ID == "pair" {
				if !sameLegacyFields(s, metadata, regular) {
					t.Fatal("valid metadata changed")
				}
				if body, err := app.RecoveryRead(row.ID, s); err != nil || body != regular {
					t.Fatal("legacy index payload", err)
				}
				continue
			}
			if !row.Unindexed || row.Session != "unindexed-"+row.ID {
				t.Fatal("reused invalid metadata", row)
			}
			data, err := app.RecoveryGet(row.ID)
			if err != nil || data != files[row.ID+".doc"] || len(data) != row.Size {
				t.Fatal("wrong document", row, err)
			}
			if data == regular && (row.Atoms != 2 || row.Arrows != 2 || row.Texts != 1) || data == protected && row.Atoms != 1 {
				t.Fatal("wrong counts", row)
			}
		}
		entries, err := os.ReadDir(dir)
		if err != nil || len(entries) != len(files) {
			t.Fatal("enumeration changed directory", err)
		}
		for _, e := range entries {
			data, err := os.ReadFile(filepath.Join(dir, e.Name()))
			if err != nil || string(data) != files[e.Name()] {
				t.Fatal("input changed", e.Name(), err)
			}
		}
	}
}
