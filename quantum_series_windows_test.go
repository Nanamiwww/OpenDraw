//go:build windows

package main

import (
	"context"
	"encoding/json"
	"math"
	"os"
	"path/filepath"
	"testing"
	"time"

	"opendraw/internal/quantum"
)

// The UI replay bridge accepts only a native job for which the exact geometry
// and settings were computed here. No energy, occupancy or coordinate editing.
func TestOrbitalComparisons(t *testing.T) {
	src, rd, out := os.Getenv("OPENDRAW_TEST_XTB"), os.Getenv("OPENDRAW_TEST_3D"), os.Getenv("OPENDRAW_TEST_ORBITALS")
	if src == "" || rd == "" {
		t.Skip("set OPENDRAW_TEST_XTB and OPENDRAW_TEST_3D")
	}
	t.Cleanup(closeXtbCache)
	ctx, cancel := context.WithTimeout(context.Background(), 150*time.Second)
	defer cancel()
	var series []map[string]any
	for _, smiles := range []string{"CCO", "CCCCCC", "O", "[CH3]"} {
		m := runGeometry(ctx, rd, smiles, 3, true)
		var model struct {
			Atoms      [][]any
			Conformers []struct{ XYZ [][]float64 }
		}
		if json.Unmarshal([]byte(m), &model) != nil || len(model.Conformers) == 0 || len(model.Conformers) > 3 || smiles == "CCCCCC" && len(model.Conformers) < 2 {
			t.Fatalf("%s conformers %.120s", smiles, m)
		}
		for i, c := range model.Conformers {
			solvents := []string{""}
			if smiles == "CCO" && i == 0 {
				solvents = append(solvents, "water", "chcl3", "dmso", "acetonitrile", "toluene", "thf")
			}
			jobs := make([]quantum.Job, 0, len(solvents)+1)
			for _, s := range solvents {
				jobs = append(jobs, quantum.Job{Solvent: s})
			}
			if smiles == "O" {
				jobs = append(jobs, quantum.Job{Optimize: true, ESP: true})
			}
			if smiles == "[CH3]" {
				jobs = []quantum.Job{{Unpaired: 1, SpinPolarized: true}}
			}
			for _, j := range jobs {
				s := j.Solvent
				for k, a := range model.Atoms {
					j.Atoms = append(j.Atoms, quantum.Atom{Element: a[0].(string), XYZ: c.XYZ[k]})
					j.Charge += int(a[2].(float64))
				}
				z := runOrbitals(ctx, src, j)
				var r quantum.Result
				if json.Unmarshal([]byte(z), &r) != nil || r.Solvent != s || len(r.MOs) < 2 || math.IsNaN(r.Energy) || r.Energy >= 0 || r.EngineDigest != xtbSHA256 {
					t.Fatalf("%s %s #%d: %.120s", smiles, s, i+1, z)
				}
				series = append(series, map[string]any{"model": json.RawMessage(m), "job": j, "index": i, "result": json.RawMessage(z)})
				if j.ESP && len(r.ESP) == 0 || r.Optimized != j.Optimize || j.SpinPolarized != (r.Beta != nil) {
					t.Fatal("channel mismatch")
				}
				t.Logf("%s #%d %s %.8f Eh", smiles, i+1, s, r.Energy)
			}
		}
	}
	if out != "" {
		b, e := json.Marshal(series)
		if e != nil {
			t.Fatal(e)
		}
		if e = os.WriteFile(filepath.Join(out, "meta-series.json"), b, 0600); e != nil {
			t.Fatal(e)
		}
	}
}
