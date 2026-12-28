package main

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

func TestBuildReaderIdentity(t *testing.T) {
	self, e := os.Executable()
	if e != nil {
		t.Fatal(e)
	}
	expected := fmt.Sprintf("%s.%d", AppVersion, AppBuild)
	if v := fileVersion(self); v != expected {
		t.Fatalf("rebuild rsrc_windows_amd64.syso: got %q expected %q", v, expected)
	}
	// These are temporary data structures only. Never change a registration.
	empty := officeBindings(OleState{Supported: true})
	if len(empty) != 2 || empty[0].Status != "none" {
		t.Fatal(empty)
	}
	both := officeBindings(OleState{Supported: true, Regs: []OleReg{{Bits: 64, Path: self, Current: true}}})
	if len(both) != 2 || both[0].Version != expected || both[1].Version != expected {
		t.Fatal(both)
	}
	if localProgram(`\\unavailable\remote\OpenDraw.exe`) || localProgram("OpenDraw.exe") || localProgram(filepath.Join(t.TempDir(), "note.txt")) {
		t.Fatal("unexpected source of a version")
	}
	missing := officeBindings(OleState{Supported: true, Regs: []OleReg{{Bits: 64, Path: self, Current: true}, {Bits: 32, Path: "missing.exe", Missing: true}}})
	if missing[1].Status != "missing" || missing[0].Status != "current" {
		t.Fatal(missing)
	}
	bad := officeBindings(OleState{Supported: true, ReadError: "failure"})
	if bad[0].Status != "unknown" {
		t.Fatal(bad)
	}
	t.Log("Windows file version", expected)
}

func TestBuildEarlierVerifiedPrograms(t *testing.T) {
	a, b := os.Getenv("OPENDRAW_TEST_143"), os.Getenv("OPENDRAW_TEST_144_ORIGINAL")
	if a == "" || b == "" {
		t.Skip("supply the two original local executable paths")
	}
	views := officeBindings(OleState{Supported: true, Regs: []OleReg{{Bits: 32, Path: a}, {Bits: 64, Path: b}}})
	if len(views) != 2 || views[0].Version != "1.0.44" || views[0].LegacyBuild != audited144SHA[:8] || views[1].Version != "1.0.43" || views[1].LegacyBuild != "" {
		t.Fatal(views)
	}
	t.Log("PE resources and exact legacy binary", views)
}
