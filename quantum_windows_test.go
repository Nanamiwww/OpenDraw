//go:build windows

package main

import (
	"context"
	"encoding/json"
	"math"
	"os"
	"strings"
	"testing"
	"time"

	"opendraw/internal/quantum"
)

func waterSP() quantum.Job {
	return quantum.Job{Atoms: []quantum.Atom{
		{Element: "O", XYZ: []float64{0, 0, 0}},
		{Element: "H", XYZ: []float64{.757, .586, 0}},
		{Element: "H", XYZ: []float64{-.757, .586, 0}}}}
}
func TestOrbitalScope(t *testing.T) {
	j := waterSP()
	if !j.Valid() {
		t.Fatal("water")
	}
	j.Solvent = "water --opt"
	if j.Valid() {
		t.Fatal("solvent list")
	}
	j = waterSP()
	j.Atoms[1].Element = "H\n"
	if j.Valid() {
		t.Fatal("element")
	}
	j = waterSP()
	j.Charge = 1
	if j.Valid() {
		t.Fatal("unpaired electron")
	}
	j = waterSP()
	j.Atoms[1].XYZ[2] = math.NaN()
	if j.Valid() {
		t.Fatal("NaN")
	}
	j = waterSP()
	j.Atoms[1].XYZ = j.Atoms[2].XYZ
	if j.Valid() {
		t.Fatal("coincident atoms")
	}
	if got := runOrbitals(context.Background(), "go.mod", waterSP()); got != `{"error":"xtb"}` {
		t.Fatal("wrong executable accepted")
	}
}
func TestOrbitalReference(t *testing.T) {
	t.Cleanup(closeXtbCache)
	src := os.Getenv("OPENDRAW_TEST_XTB")
	if src == "" {
		t.Skip("Set OPENDRAW_TEST_XTB to the pinned executable")
	}
	for _, mode := range []string{"", "water", "chcl3", "dmso", "acetonitrile", "toluene", "thf"} {
		j := waterSP()
		j.Solvent = mode
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		s := runOrbitals(ctx, src, j)
		cancel()
		var r quantum.Result
		if json.Unmarshal([]byte(s), &r) != nil || r.Homo != 3 || len(r.Levels) != 6 || len(r.MOs) != 6 || r.Solvent != mode || strings.Contains(s, `\`) {
			t.Fatalf("mode %s: %.100s", mode, s)
		}
		if mode == "" && (math.Abs(r.Levels[3]+12.17723482) > 2e-5 || math.Abs(r.Levels[4]-2.47157304) > 2e-5 || math.Abs(r.Energy+5.07036982) > 2e-6) {
			t.Fatal("gas reference")
		}
		if mode == "dmso" && math.Abs(r.Gap-15.02854199) > 2e-5 {
			t.Fatal("DMSO reference")
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if runOrbitals(ctx, src, waterSP()) != `{"error":"timeout"}` {
		t.Fatal("stale result after cancellation")
	}
}
