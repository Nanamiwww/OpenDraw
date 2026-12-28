package main

import (
	"os"
	"path/filepath"
	"testing"
)

// Optional fixture is a frozen, already extracted lab package. Only read
// metadata and verify signing chains. Never launch any program in this tree.
func TestFrozenLabSignatures(t *testing.T) {
	dir := os.Getenv("OPENDRAW_CHECK_LAB")
	if dir == "" {
		t.Skip("supply a local lab tree for Windows signature integration")
	}
	for _, p := range []string{"OpenDraw.exe", "runtime/node.exe", "OpenDraw-3D/python.exe", "OpenDraw-3D/python314.dll", "OpenDraw-xTB/stage/bin/xtb.exe"} {
		t.Run(p, func(t *testing.T) {
			f, _, err := locked(filepath.Join(dir, p), 160<<20)
			if err != nil {
				t.Fatal(err)
			}
			defer f.Close()
			sig, err := authenticode(f)
			if err != nil {
				t.Fatal(err)
			}
			t.Logf("%s %s %s", sig.Status, sig.Publisher, sig.VerifiedAsOfUTC)
			if p == "OpenDraw.exe" {
				if err := checkVersion(f.Name(), "2.0.0", 2301); err != nil {
					t.Fatal(err)
				}
				if checkVersion(f.Name(), "2.0.0", 2302) == nil {
					t.Fatal("accepted wrong build")
				}
			}
			if p == "runtime/node.exe" || p == "OpenDraw-3D/python.exe" || p == "OpenDraw-3D/python314.dll" {
				if sig.Status != "trusted-offline" || sig.VerifiedAsOfUTC == "" {
					t.Fatal("missing runtime signature or timestamp")
				}
			}
		})
	}
}
