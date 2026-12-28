//go:build windows

package main

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"reflect"
	"strings"
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

// Compare every user field independently of the order of JSON keys. Host
// fields must be valid and the contents must match the actual fixture.
func sameRecoveryFields(row, meta, body string) bool {
	var actual, want map[string]any
	if json.Unmarshal([]byte(row), &actual) != nil || json.Unmarshal([]byte(meta), &want) != nil {
		return false
	}
	hash, stamp := actual["bodySHA256"], actual["bodyStamp"]
	delete(actual, "bodySHA256")
	delete(actual, "bodyStamp")
	if hash != fmt.Sprintf("%x", sha256.Sum256([]byte(body))) || !reflect.DeepEqual(actual, want) {
		return false
	}
	s, ok := stamp.(string)
	return ok && validRecoveryHash(s)
}

func recoveryOnlyRow(t *testing.T, app *App) string {
	t.Helper()
	list, err := app.RecoveryList()
	if err != nil || len(list) != 1 {
		t.Fatalf("list: %q %v", list, err)
	}
	return list[0]
}

func recoveryNamedRow(t *testing.T, app *App, meta, body string) string {
	t.Helper()
	row := recoveryOnlyRow(t, app)
	if !sameRecoveryFields(row, meta, body) {
		t.Fatalf("index fields or digest differ: %q", row)
	}
	return row
}

const recoveryIndexedMeta = `{"id":"demo","session":"sample","state":"open","t":5000,"t0":5000,"revision":4,"name":"first","atoms":1}`
const recoveryFirstDoc = `{"format":"StructureStudio","version":1,"atoms":[{"id":1,"el":"C","x":0,"y":0}],"bonds":[]}`
const recoveryOtherDoc = `{"format":"StructureStudio","version":1,"atoms":[{"id":1,"el":"S","x":0,"y":0}],"bonds":[]}`

func TestRecoveryObservedCleanup(t *testing.T) {
	if _, ok := reflect.TypeOf(&App{}).MethodByName("RecoveryDelete"); ok {
		t.Fatal("an ID-only deletion method is still exposed to the renderer")
	}
	for _, mode := range []string{"unchanged", "body-only", "new-session", "new-revision", "same-fields", "new-heartbeat"} {
		t.Run(mode, func(t *testing.T) {
			isolatedCache(t)
			owner, peer := &App{}, &App{}
			if err := owner.RecoveryPut("demo", recoveryIndexedMeta, recoveryFirstDoc); err != nil {
				t.Fatal(err)
			}
			row := recoveryNamedRow(t, owner, recoveryIndexedMeta, recoveryFirstDoc)
			next, body := recoveryIndexedMeta, recoveryOtherDoc
			switch mode {
			case "new-session":
				next = strings.Replace(next, "sample", "different", 1)
			case "new-revision":
				next = strings.Replace(next, `"revision":4`, `"revision":5`, 1)
			case "new-heartbeat":
				next = strings.Replace(next, `"t":5000`, `"t":5000,"beat":6000`, 1)
				body = recoveryFirstDoc
			}
			switch mode {
			case "unchanged":
				if ok, e := owner.RecoveryChange("demo", row, ""); !ok || e != nil {
					t.Fatal("ordinary cleanup", e)
				}
				if rows, e := peer.RecoveryList(); e != nil || len(rows) != 0 {
					t.Fatal("ordinary cleanup left a row", e)
				}
				// A new save can reuse the name, never the old observation.
				if e := peer.RecoveryPut("demo", next, body); e != nil {
					t.Fatal(e)
				}
			case "body-only":
				p, e := recoveryPath("demo", ".doc")
				if e != nil {
					t.Fatal(e)
				}
				if e := os.WriteFile(p, []byte(body), 0600); e != nil {
					t.Fatal(e)
				}
			case "new-heartbeat":
				if e := peer.RecoveryPut("demo", next, ""); e != nil {
					t.Fatal(e)
				}
			default:
				if e := peer.RecoveryPut("demo", next, body); e != nil {
					t.Fatal(e)
				}
			}
			fresh := recoveryOnlyRow(t, peer)
			for _, action := range []string{"", strings.Replace(row, "open", "discarded", 1)} {
				if ok, e := owner.RecoveryChange("demo", row, action); ok || e != nil {
					t.Fatal("applied stale cleanup or status", e)
				}
			}
			if got, e := (&App{}).RecoveryRead("demo", fresh); got != body || e != nil {
				t.Fatal("a replacement was removed or relabeled", e)
			}
			if ok, e := peer.RecoveryChange("demo", fresh, ""); !ok || e != nil {
				t.Fatal("could not explicitly delete the new copy", e)
			}
		})
	}
}

func TestRecoveryIndexedBodyBinding(t *testing.T) {
	for _, mode := range []string{"same-time", "index-time", "rename", "invalid", "newer", "reused-row"} {
		t.Run(mode, func(t *testing.T) {
			isolatedCache(t)
			app := &App{}
			if err := app.RecoveryPut("demo", recoveryIndexedMeta, recoveryFirstDoc); err != nil {
				t.Fatal(err)
			}
			row := recoveryNamedRow(t, app, recoveryIndexedMeta, recoveryFirstDoc)
			if got, e := app.RecoveryRead("demo", row); got != recoveryFirstDoc || e != nil {
				t.Fatal("first preview", e)
			}
			path, err := recoveryPath("demo", ".doc")
			if err != nil {
				t.Fatal(err)
			}
			mp, err := recoveryPath("demo", ".meta")
			if err != nil {
				t.Fatal(err)
			}
			st, err := os.Stat(path)
			if err != nil {
				t.Fatal(err)
			}
			stamp := st.ModTime()
			if mode == "index-time" {
				st, err = os.Stat(mp)
				if err != nil {
					t.Fatal(err)
				}
				stamp = st.ModTime()
			}
			next := recoveryOtherDoc
			if mode == "invalid" {
				next = strings.Repeat("!", len(next))
			}
			if mode == "newer" {
				stamp = stamp.Add(2 * time.Second)
			}
			if mode == "reused-row" {
				if err = app.RecoveryPut("demo", recoveryIndexedMeta, next); err != nil {
					t.Fatal(err)
				}
			} else {
				if mode == "rename" {
					if err = os.Rename(path, path+".saved"); err != nil {
						t.Fatal(err)
					}
				}
				if err = os.WriteFile(path, []byte(next), 0600); err != nil {
					t.Fatal(err)
				}
				if err = os.Chtimes(path, stamp, stamp); err != nil {
					t.Fatal(err)
				}
			}
			prior, err := os.ReadFile(mp)
			if err != nil {
				t.Fatal(err)
			}
			app = &App{} // no observation or receipt survives a restart
			if got, e := app.RecoveryRead("demo", row); got != "" || e != nil {
				t.Fatal("stale preview", e)
			}
			for _, replacement := range []string{strings.Replace(row, "open", "restored", 1), ""} {
				if changed, e := app.RecoveryChange("demo", row, replacement); changed || e != nil {
					t.Fatal("stale row accepted", e)
				}
			}
			if mode != "reused-row" {
				if err = app.RecoveryPut("demo", recoveryIndexedMeta, ""); err == nil {
					t.Fatal("heartbeat adopted substituted body")
				}
			}
			if ok, err := app.RecoveryChange("demo", "", ""); ok || err == nil {
				t.Fatal("owner discarded substituted body without an observation")
			}
			if b, e := os.ReadFile(path); string(b) != next || e != nil {
				t.Fatal("changed substituted body", e)
			}
			if b, e := os.ReadFile(mp); string(b) != string(prior) || e != nil {
				t.Fatal("changed stale metadata", e)
			}
			if mode == "invalid" {
				if rows, e := app.RecoveryList(); len(rows) != 0 || e != nil {
					t.Fatal("corrupt replacement listed", e)
				}
				return
			}
			if mode == "reused-row" {
				recoveryNamedRow(t, app, recoveryIndexedMeta, next)
				return
			}
			fresh := recoveryOnlyRow(t, app)
			var o map[string]any
			if json.Unmarshal([]byte(fresh), &o) != nil || o["name"] != nil || o["session"] != "unindexed-demo" || o["unindexed"] != true || o["state"] != "unknown" || o["revision"] != nil {
				t.Fatalf("reused stale identity: %s", fresh)
			}
			if got, e := app.RecoveryRead("demo", fresh); got != next || e != nil {
				t.Fatal("lost orphan", e)
			}
			if ok, e := app.RecoveryChange("demo", fresh, ""); !ok || e != nil {
				t.Fatal("remove confirmed orphan", e)
			}
		})
	}
}

const recoveryLegacyBody = `{"atoms":[{"id":1,"el":"C","x":0,"y":0}],"bonds":[]}`

func sameLegacyFields(row, meta, body string) bool {
	var got, want map[string]any
	if json.Unmarshal([]byte(row), &got) != nil || json.Unmarshal([]byte(meta), &want) != nil {
		return false
	}
	stamp, hasStamp := got["bodyStamp"].(string)
	hash, hasHash := got["bodySHA256"].(string)
	if hasStamp == hasHash || hasStamp && !validRecoveryHash(stamp) || hasHash && hash != fmt.Sprintf("%x", sha256.Sum256([]byte(body))) {
		return false
	}
	delete(got, "bodyStamp")
	delete(got, "bodySHA256")
	return reflect.DeepEqual(got, want)
}

func recoveryTestPair(t *testing.T, body, meta string) (string, string) {
	t.Helper()
	p, err := recoveryPath("demo", ".doc")
	if err != nil {
		t.Fatal(err)
	}
	mp, err := recoveryPath("demo", ".meta")
	if err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(p, []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	if meta != "" {
		if err = os.WriteFile(mp, []byte(meta), 0600); err != nil {
			t.Fatal(err)
		}
	}
	return p, mp
}

func TestRecoveryLegacyObservation(t *testing.T) {
	t.Run("no-file-stamp", func(t *testing.T) {
		const legacy = `{"id":"demo","session":"old","t":5,"t0":2}`
		row := legacyObservation([]byte(legacy), recoveryHash([]byte(recoveryLegacyBody)), "")
		if !sameLegacyFields(row, legacy, recoveryLegacyBody) || !strings.Contains(row, `"bodySHA256"`) {
			t.Fatal("missing digest fallback")
		}
	})
	for _, mode := range []string{"read-only", "upgrade", "replaced", "full-index"} {
		t.Run(mode, func(t *testing.T) {
			isolatedCache(t)
			const old = `{"id":"demo","session":"old","t":5,"t0":2,"state":"open","name":"old","vendor":[42,"α"]}`
			meta := old
			if mode == "full-index" {
				meta = strings.Replace(old, "vendor", strings.Repeat("k", recoveryMaxMeta-len(old)+6), 1)
			}
			dp, mp := recoveryTestPair(t, recoveryLegacyBody, meta)
			app := &App{}
			row := recoveryOnlyRow(t, app)
			if !sameLegacyFields(row, meta, recoveryLegacyBody) {
				t.Fatal("legacy fields or observation missing")
			}
			if data, e := app.RecoveryRead("demo", meta); e != nil || data != "" {
				t.Fatal("accepted an unobserved row", e)
			}
			if got, e := app.RecoveryRead("demo", row); e != nil || got != recoveryLegacyBody {
				t.Fatal("legacy body", e)
			}
			if changed, e := app.RecoveryChange("demo", meta, ""); e != nil || changed {
				t.Fatal("unobserved legacy delete", e)
			}
			if data, e := os.ReadFile(mp); string(data) != meta || e != nil {
				t.Fatal("listing modified legacy index", e)
			}
			next := strings.Replace(row, "open", "restored", 1)
			switch mode {
			case "upgrade":
				if ok, e := app.RecoveryChange("demo", row, next); e != nil || !ok {
					t.Fatal("upgrade", e)
				}
				fresh := recoveryNamedRow(t, app, strings.Replace(old, "open", "restored", 1), recoveryLegacyBody)
				if data, e := app.RecoveryRead("demo", row); e != nil || data != "" {
					t.Fatal("old row survived upgrade", e)
				}
				if data, e := app.RecoveryRead("demo", fresh); e != nil || data != recoveryLegacyBody {
					t.Fatal("upgraded contents", e)
				}
			case "replaced":
				info, e := os.Stat(dp)
				if e != nil {
					t.Fatal(e)
				}
				replacement := strings.Replace(recoveryLegacyBody, `"C"`, `"S"`, 1)
				if e = os.WriteFile(dp, []byte(replacement), 0600); e != nil {
					t.Fatal(e)
				}
				if e = os.Chtimes(dp, info.ModTime(), info.ModTime()); e != nil {
					t.Fatal(e)
				}
				app = &App{}
				if data, e := app.RecoveryRead("demo", row); e != nil || data != "" {
					t.Fatal("legacy stale read", e)
				}
				for _, s := range []string{next, ""} {
					if ok, e := app.RecoveryChange("demo", row, s); ok || e != nil {
						t.Fatal("legacy stale write", e)
					}
				}
				if e := app.RecoveryPut("demo", next, ""); e == nil {
					t.Fatal("heartbeat adopted changed legacy body")
				}
				fresh := recoveryOnlyRow(t, app)
				if !strings.Contains(fresh, `"unindexed":true`) || strings.Contains(fresh, `"name"`) {
					t.Fatalf("legacy name reused: %s", fresh)
				}
				if data, e := app.RecoveryRead("demo", fresh); e != nil || data != replacement {
					t.Fatal("changed legacy orphan unreadable", e)
				}
			case "full-index":
				if len(meta) != recoveryMaxMeta || len(row) <= recoveryMaxMeta || len(row) > recoveryMaxObserved {
					t.Fatal("unexpected boundary", len(meta), len(row))
				}
				if ok, e := app.RecoveryChange("demo", row, next); e == nil || ok {
					t.Fatal("oversized replacement written")
				}
				if data, e := os.ReadFile(mp); string(data) != meta || e != nil {
					t.Fatal("failed update damaged old index", e)
				}
				if ok, e := app.RecoveryChange("demo", row, ""); e != nil || !ok {
					t.Fatal("cannot discard confirmed full legacy row", e)
				}
			}
		})
	}
}

func TestRecoveryLegacyOrphans(t *testing.T) {
	for _, tc := range []struct {
		name, body, meta string
		want             bool
	}{
		{"no-index", recoveryLegacyBody, "", true},
		{"damaged-index", recoveryLegacyBody, "{", true},
		{"legacy-version", `{"version":1,"atoms":[{"x":0,"y":1}]}`, "", true},
		{"text-only", `{"texts":[{"x":4,"y":1,"text":"样品"}]}`, "", true},
		{"arrow-only", `{"arrows":[{"x1":1,"x2":2,"y1":4,"y2":5}]}`, "", true},
		{"line-only", `{"graphics":[{"kind":"line","x1":1,"x2":2,"y1":4,"y2":5}]}`, "", true},
		{"unknown", `{"format":"Alien","atoms":[{"x":0,"y":1}]}`, "", false},
		{"unknown-version", `{"version":99,"atoms":[{"x":0,"y":1}]}`, "", false},
		{"future-native", `{"format":"StructureStudio","version":3,"atoms":[]}`, "", false},
		{"empty-object", `{}`, "", false},
		{"no-content", `{"atoms":[],"bonds":[]}`, "", false},
		{"bad-atom", `{"atoms":[{"x":null,"y":1}]}`, "", false},
		{"invalid-array", `{"bonds":null,"atoms":[{"x":0,"y":1}]}`, "", false},
		{"not-drawing", `{"atoms":[{"symbol":"C"}]}`, "", false},
		{"truncated", recoveryLegacyBody[:30], "", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			isolatedCache(t)
			dp, mp := recoveryTestPair(t, tc.body, tc.meta)
			app := &App{}
			rows, e := app.RecoveryList()
			if e != nil || len(rows) > 1 || (len(rows) == 1) != tc.want {
				t.Fatalf("wrong list %s %v", rows, e)
			}
			if tc.want {
				var m map[string]any
				if json.Unmarshal([]byte(rows[0]), &m) != nil || m["state"] != "unknown" || m["name"] != nil || m["unindexed"] != true || m["bodySHA256"] != fmt.Sprintf("%x", sha256.Sum256([]byte(tc.body))) {
					t.Fatal("wrong fallback fields")
				}
				if body, e := app.RecoveryRead("demo", rows[0]); e != nil || body != tc.body {
					t.Fatal("orphan content", e)
				}
			}
			if b, e := os.ReadFile(dp); e != nil || string(b) != tc.body {
				t.Fatal("input changed", e)
			}
			if b, e := os.ReadFile(mp); tc.meta == "" && !os.IsNotExist(e) || tc.meta != "" && (e != nil || string(b) != tc.meta) {
				t.Fatal("index changed", e)
			}
		})
	}
}

func TestRecoveryLegacyPrimitives(t *testing.T) {
	var fixtures struct {
		Valid, Invalid map[string]json.RawMessage
	}
	b, err := os.ReadFile("testdata/recovery/legacy-geometry.json")
	if err != nil || json.Unmarshal(b, &fixtures) != nil || len(fixtures.Valid) < 23 || len(fixtures.Invalid) < 29 {
		t.Fatal("incomplete shared legacy fixtures", err)
	}
	path := func(n int) json.RawMessage {
		return json.RawMessage(`{"graphics":[{"kind":"path","pts":[` + strings.Repeat("1,", n-1) + `2]}]}`)
	}
	fixtures.Valid["path-limit"] = path(6002)
	fixtures.Invalid["path-excess"] = path(6008)
	for _, set := range []struct {
		cases map[string]json.RawMessage
		want  bool
	}{{fixtures.Valid, true}, {fixtures.Invalid, false}} {
		for name, raw := range set.cases {
			t.Run(name, func(t *testing.T) {
				isolatedCache(t)
				dp, mp := recoveryTestPair(t, string(raw), "")
				a := &App{}
				for _, sidecar := range []string{"", "{", recoveryIndexedMeta} {
					if sidecar == recoveryIndexedMeta && !set.want {
						break // an existing index is a separate discovery mechanism
					}
					if sidecar != "" {
						if e := os.WriteFile(mp, []byte(sidecar), 0600); e != nil {
							t.Fatal(e)
						}
					}
					rows, e := a.RecoveryList()
					if e != nil || len(rows) > 1 || (len(rows) == 1) != set.want {
						t.Fatalf("sidecar %q: unexpected rows %q %v", sidecar, rows, e)
					}
					if set.want {
						var m struct {
							Unindexed            bool
							Atoms, Texts, Arrows int
						}
						if json.Unmarshal([]byte(rows[0]), &m) != nil || m.Unindexed != (sidecar != recoveryIndexedMeta) ||
							m.Unindexed && m.Atoms+m.Texts+m.Arrows == 0 {
							t.Fatal("unexpected observation", rows[0])
						}
						if got, e := a.RecoveryRead("demo", rows[0]); e != nil || got != string(raw) {
							t.Fatal("could not read the exact original bytes", e)
						}
					}
					if got, e := os.ReadFile(dp); e != nil || string(got) != string(raw) {
						t.Fatal("changed original drawing", e)
					}
					if got, e := os.ReadFile(mp); sidecar == "" && !os.IsNotExist(e) ||
						sidecar != "" && (e != nil || string(got) != sidecar) {
						t.Fatal("changed original index", e)
					}
				}
			})
		}
	}
}

func TestRecoveryIndexLimits(t *testing.T) {
	for _, mode := range []string{"attributes-only", "exact-limit", "budget", "damaged-hash", "heartbeat", "spoofed-field", "held-body"} {
		t.Run(mode, func(t *testing.T) {
			isolatedCache(t)
			a := &App{}
			if err := a.RecoveryPut("demo", recoveryIndexedMeta, recoveryFirstDoc); err != nil {
				t.Fatal(err)
			}
			row := recoveryNamedRow(t, a, recoveryIndexedMeta, recoveryFirstDoc)
			mp, err := recoveryPath("demo", ".meta")
			if err != nil {
				t.Fatal(err)
			}
			dp, err := recoveryPath("demo", ".doc")
			if err != nil {
				t.Fatal(err)
			}
			switch mode {
			case "attributes-only":
				p, e := windows.UTF16PtrFromString(dp)
				if e != nil {
					t.Fatal(e)
				}
				// An open handle does not prove that a payload can be read.
				// Hold a mandatory byte-range lock and probe the actual read.
				h, e := windows.CreateFile(p, windows.GENERIC_READ, windows.FILE_SHARE_READ, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
				if e != nil {
					t.Fatal(e)
				}
				defer windows.CloseHandle(h)
				var lock windows.Overlapped
				size := uint32(len(recoveryFirstDoc))
				if e = windows.LockFileEx(h, windows.LOCKFILE_EXCLUSIVE_LOCK|windows.LOCKFILE_FAIL_IMMEDIATELY, 0, size, 0, &lock); e != nil {
					t.Fatal(e)
				}
				if data, e := os.ReadFile(dp); !errors.Is(e, windows.ERROR_LOCK_VIOLATION) || len(data) != 0 {
					t.Fatalf("expected a locked payload, got %d bytes and %v", len(data), e)
				}
				if fresh := recoveryOnlyRow(t, &App{}); fresh != row {
					t.Fatal("list needed payload reads")
				}
				if data, e := a.RecoveryRead("demo", row); e == nil || data != "" {
					t.Fatalf("locked data was readable: %d bytes, %v", len(data), e)
				}
				if e = windows.UnlockFileEx(h, 0, size, 0, &lock); e != nil {
					t.Fatal(e)
				}
				if data, e := a.RecoveryRead("demo", row); e != nil || data != recoveryFirstDoc {
					t.Fatalf("unlocked recovery failed: %d bytes, %v", len(data), e)
				}
			case "exact-limit":
				pad := strings.Repeat("x", recoveryMaxMeta-len(row))
				meta := strings.Replace(recoveryIndexedMeta, "first", "first"+pad, 1)
				if err = a.RecoveryPut("demo", meta, recoveryFirstDoc); err != nil {
					t.Fatal(err)
				}
				full := recoveryNamedRow(t, a, meta, recoveryFirstDoc)
				if len(full) != recoveryMaxMeta {
					t.Fatal("host fields not included in limit")
				}
				if err = a.RecoveryPut("demo", strings.Replace(meta, "first", "firstx", 1), recoveryOtherDoc); err == nil {
					t.Fatal("oversize allowed")
				}
				if got, e := a.RecoveryRead("demo", full); e != nil || got != recoveryFirstDoc {
					t.Fatal("old copy lost", e)
				}
			case "budget":
				n := int64(len(row) + len(recoveryFirstDoc))
				b := smallRecoveryBudget(n - 1)
				if ok, e := a.RecoveryChange("demo", row, ""); !ok || e != nil {
					t.Fatal(e)
				}
				if err = a.recoveryPut("demo", recoveryIndexedMeta, recoveryFirstDoc, b); err != errRecoveryQuota {
					t.Fatal("undercharged binding", err)
				}
				b.bytes = n
				if err = a.recoveryPut("demo", recoveryIndexedMeta, recoveryFirstDoc, b); err != nil {
					t.Fatal("exact indexed quota", err)
				}
				recoveryNamedRow(t, a, recoveryIndexedMeta, recoveryFirstDoc)
			case "damaged-hash":
				corrupt := strings.Replace(row, fmt.Sprintf("%x", sha256.Sum256([]byte(recoveryFirstDoc))), strings.Repeat("f", 64), 1)
				if err = os.WriteFile(mp, []byte(corrupt), 0600); err != nil {
					t.Fatal(err)
				}
				fresh := recoveryOnlyRow(t, a)
				if !strings.Contains(fresh, `"unindexed":true`) {
					t.Fatal("corrupted digest concealed drawing")
				}
				if got, e := a.RecoveryRead("demo", fresh); e != nil || got != recoveryFirstDoc {
					t.Fatal("orphan read", e)
				}
			case "heartbeat":
				beat := strings.TrimSuffix(recoveryIndexedMeta, "}") + `,"beat":7000}`
				if err = a.RecoveryPut("demo", beat, ""); err != nil {
					t.Fatal(err)
				}
				fresh := recoveryNamedRow(t, a, beat, recoveryFirstDoc)
				if ok, e := a.RecoveryChange("demo", row, ""); e != nil || ok {
					t.Fatal("heartbeat discarded", e)
				}
				if err = a.RecoveryPut("demo", strings.Replace(beat, `"revision":4`, `"revision":3`, 1), ""); err == nil {
					t.Fatal("revision regressed")
				}
				if err = a.RecoveryPut("demo", strings.Replace(beat, "sample", "foreign", 1), ""); err == nil {
					t.Fatal("foreign session")
				}
				if recoveryOnlyRow(t, a) != fresh {
					t.Fatal("wrong heartbeat")
				}
			case "spoofed-field":
				meta := strings.TrimSuffix(recoveryIndexedMeta, "}") + `,"bodySHA256":"` + strings.Repeat("d", 64) + `","bodyStamp":"` + strings.Repeat("a", 64) + `"}`
				if err = a.RecoveryPut("demo", meta, recoveryFirstDoc); err != nil {
					t.Fatal(err)
				}
				fresh := recoveryNamedRow(t, a, recoveryIndexedMeta, recoveryFirstDoc)
				if strings.Contains(fresh, strings.Repeat("a", 64)) {
					t.Fatal("trusted supplied stamp")
				}
				if ok, e := a.RecoveryChange("demo", fresh, meta); ok || e == nil {
					t.Fatal("accepted forged status")
				}
			case "held-body":
				entry, e := openRecoveryEntry(mp, true)
				if e != nil {
					t.Fatal(e)
				}
				defer entry.body.Close()
				if err = os.Rename(dp, dp+".moved"); err == nil {
					t.Fatal("external rename not excluded")
				}
				if f, e := os.OpenFile(dp, os.O_WRONLY, 0); e == nil {
					f.Close()
					t.Fatal("external writer not excluded")
				}
				if b, _, ok, e := entry.match("demo", row); !ok || e != nil || string(b) != recoveryFirstDoc {
					t.Fatal("checked bytes changed", e)
				}
			}
		})
	}
}
