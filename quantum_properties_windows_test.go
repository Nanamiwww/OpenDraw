//go:build windows

package main

import (
	"context"
	"encoding/json"
	"math"
	"opendraw/internal/quantum"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// With the pinned engine, verify the beginning and end of an optimization
// independently. These additional single points run only in the test.
func TestQuantumPointPairs(t *testing.T) {
	src, x := os.Getenv("OPENDRAW_TEST_ORBITALS"), os.Getenv("OPENDRAW_TEST_XTB")
	if src == "" || x == "" {
		t.Skip("Requires the actual xTB runtime and the integration geometries")
	}
	t.Cleanup(closeXtbCache)
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Minute)
	defer cancel()
	for _, name := range []string{"water-opt", "ethanol-opt", "ndi"} {
		t.Run(name, func(t *testing.T) {
			raw, err := os.ReadFile(filepath.Join(src, name+".json"))
			if err != nil {
				t.Fatal("Generate the integration geometry before this test")
			}
			var rec struct {
				Model struct {
					Atoms      [][]any
					Conformers []struct{ XYZ [][]float64 }
				}
				Result quantum.Result
			}
			if json.Unmarshal(raw, &rec) != nil {
				t.Fatal("invalid fixture")
			}
			job := quantum.Job{Solvent: rec.Result.Solvent}
			for i, a := range rec.Model.Atoms {
				job.Atoms = append(job.Atoms, quantum.Atom{Element: a[0].(string), XYZ: rec.Model.Conformers[0].XYZ[i]})
				job.Charge += int(a[2].(float64))
			}
			run := func(phase string) quantum.Result {
				var r quantum.Result
				out := runOrbitals(ctx, x, job)
				if json.Unmarshal([]byte(out), &r) != nil || len(r.MOs) < 2 || r.Optimized != job.Optimize ||
					(r.InitialPoint != nil) != job.Optimize || len(r.WBO) == 0 {
					t.Fatalf("missing validated property %s %.45s", phase, out)
				}
				if dir := os.Getenv("OPENDRAW_TEST_POINT_OUTPUT"); dir != "" {
					if os.WriteFile(filepath.Join(dir, name+"-"+phase+".json"), []byte(out), 0600) != nil {
						t.Fatal("could not store test result")
					}
				}
				return r
			}
			sp := run("start")
			job.Optimize = true
			opt := run("opt")
			if math.Abs(opt.InitialPoint.Energy-sp.Energy) > 1e-6 || math.Abs(opt.InitialPoint.Gap-sp.Gap) > .00011 {
				t.Fatal("initial single point mismatch")
			}
			job.Optimize = false
			for i, xyz := range opt.XYZ {
				job.Atoms[i].XYZ = xyz
			}
			end := run("final")
			if math.Abs(end.Energy-opt.Energy) > 1e-5 || math.Abs(end.Gap-opt.Gap) > .001 {
				t.Fatal("final single point mismatch")
			}
			// Sparse xTB order lists are compared by their centre pair.
			ref := map[[2]int]float64{}
			for _, p := range end.WBO {
				ref[[2]int{int(p[0]), int(p[1])}] = p[2]
			}
			delta := 0.
			for _, p := range opt.WBO {
				v, ok := ref[[2]int{int(p[0]), int(p[1])}]
				if !ok {
					t.Fatal("atom pair absent from fixed endpoint")
				}
				delta = math.Max(delta, math.Abs(p[2]-v))
			}
			if delta > .001 {
				t.Fatal("bond order mismatch", delta)
			}
			t.Logf("gap (eV): %.8f -> %.8f (end check %.8f), WBO %d, largest |difference| %.8g", sp.Gap, opt.Gap, end.Gap, len(opt.WBO), delta)
		})
	}
}
