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

// These are numerical consistency checks on the packaged methods. No
// reference energies from experiment or a different level of theory.
func validationResult(t *testing.T, ctx context.Context, exe string, job quantum.Job) quantum.Result {
	t.Helper()
	raw := runOrbitals(ctx, exe, job)
	var r quantum.Result
	if json.Unmarshal([]byte(raw), &r) != nil || r.EngineDigest != xtbSHA256 || r.Optimized != job.Optimize || len(r.Dipole) != 3 || len(r.Charges) != len(job.Atoms) || r.Solvent != job.Solvent || r.Homo < 0 || r.Homo+1 >= len(r.Levels) {
		t.Fatalf("rejected job: %.96s", raw)
	}
	sum := 0.
	for _, q := range r.Charges {
		sum += q
	}
	if math.Abs(sum-float64(job.Charge)) > 1e-5 {
		t.Fatal("net charge", sum)
	}
	return r
}

func TestOrbitalFrameAndCache(t *testing.T) {
	exe := os.Getenv("OPENDRAW_TEST_XTB")
	if exe == "" {
		t.Skip("Set OPENDRAW_TEST_XTB")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Second)
	defer cancel()
	t.Cleanup(closeXtbCache)
	// Compare fresh private-image acquisition with re-acquisition of the
	// same pinned bytes. This is a warm OS cache, not a cold boot benchmark.
	for i := 0; i < 5; i++ {
		closeXtbCache()
		start := time.Now()
		first, release, e := acquireXtb(exe)
		if e != nil {
			t.Fatal(e)
		}
		release()
		fresh := time.Since(start)
		start = time.Now()
		for range 200 {
			next, release, e := acquireXtb(exe)
			if e != nil {
				t.Fatal(e)
			}
			release()
			if first != next || first == exe {
				t.Fatal("image lease did not reuse its own verified copy")
			}
		}
		t.Logf("fresh_us=%d mean_reuse_us=%.3f", fresh.Microseconds(), float64(time.Since(start).Nanoseconds())/2e5)
	}
	carbon := quantum.Job{Atoms: []quantum.Atom{
		{Element: "C", XYZ: []float64{0, 0, 0}},
		{Element: "O", XYZ: []float64{0, 0, 1.16}},
		{Element: "O", XYZ: []float64{0, 0, -1.16}},
	}}
	ammonium := quantum.Job{Charge: 1, Atoms: []quantum.Atom{
		{Element: "N", XYZ: []float64{0, 0, 0}}, {Element: "H", XYZ: []float64{.59, .59, .59}},
		{Element: "H", XYZ: []float64{.59, -.59, -.59}}, {Element: "H", XYZ: []float64{-.59, .59, -.59}}, {Element: "H", XYZ: []float64{-.59, -.59, .59}},
	}}
	for _, test := range []struct {
		name      string
		j         quantum.Job
		symmetric bool
	}{
		{"water", waterSP(), false}, {"CO2", carbon, true}, {"ammonium", ammonium, true},
	} {
		t.Run(test.name, func(t *testing.T) {
			j := test.j
			a := validationResult(t, ctx, exe, j)
			rot := func(v []float64) []float64 { return []float64{-v[1], v[2], -v[0]} }
			delta := []float64{1.17, -.83, 2.32}
			// Rotation with determinant +1 followed by an active translation
			// at fixed axes and origin. Dipole is in e*bohr, translation in Å.
			for i, p := range j.Atoms {
				v := rot(p.XYZ)
				for k := range v {
					v[k] += delta[k]
				}
				j.Atoms[i].XYZ = v
			}
			b := validationResult(t, ctx, exe, j)
			if math.Abs(a.Energy-b.Energy) > 1e-7 || math.Abs(a.Gap-b.Gap) > 1e-4 {
				t.Fatal("rigid transform changed energy or gap")
			}
			for i, q := range a.Charges {
				if math.Abs(q-b.Charges[i]) > 1e-5 {
					t.Fatal("rigid transform changed charges")
				}
			}
			want := rot(a.Dipole)
			for k, v := range delta {
				if test.symmetric && math.Abs(a.Dipole[k]) > 1e-6 {
					t.Fatal("symmetric reference dipole", a.Dipole)
				}
				want[k] += float64(j.Charge) * v / .529177210903
			}
			t.Logf("dipole_original=%v transformed=%v expected=%v", a.Dipole, b.Dipole, want)
			for k, v := range want {
				if math.Abs(v-b.Dipole[k]) > 1e-5 {
					t.Fatal("unexpected absolute dipole origin or frame")
				}
			}
		})
	}
}

func TestOrbitalGeometryReferences(t *testing.T) {
	exe, rd, out := os.Getenv("OPENDRAW_TEST_XTB"), os.Getenv("OPENDRAW_TEST_3D"), os.Getenv("OPENDRAW_TEST_ORBITALS")
	if exe == "" || rd == "" {
		t.Skip("Set OPENDRAW_TEST_XTB and OPENDRAW_TEST_3D")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Minute)
	defer cancel()
	t.Cleanup(closeXtbCache)
	var results []map[string]any
	for _, test := range []struct{ name, smiles, medium string }{
		{"biaryl", "c1ccc(-c2ccccc2)cc1", ""},
		{"ortho-hydroxyacid", "O=C(O)c1ccccc1O", ""},
		{"flexible", "CCCCCC", ""},
		{"acetate", "CC(=O)[O-]", "water"},
		{"methylammonium", "C[NH3+]", ""},
		{"small-ring", "C1CC1", ""},
		{"lactic-A", "C[C@@H](O)C(=O)O", ""},
		{"lactic-B", "C[C@H](O)C(=O)O", ""},
	} {
		t.Run(test.name, func(t *testing.T) {
			raw := runGeometry(ctx, rd, test.smiles, 1, true)
			var m struct {
				Atoms      [][]any
				Conformers []struct{ XYZ [][]float64 }
				Bonds      [][]int
			}
			if json.Unmarshal([]byte(raw), &m) != nil || len(m.Conformers) != 1 || len(m.Atoms) < 3 {
				t.Fatalf("conformer: %.96s", raw)
			}
			job := quantum.Job{Solvent: test.medium}
			start := m.Conformers[0].XYZ
			for i, a := range m.Atoms {
				job.Atoms = append(job.Atoms, quantum.Atom{Element: a[0].(string), XYZ: start[i]})
				job.Charge += int(a[2].(float64))
			}
			fixed := validationResult(t, ctx, exe, job)
			job.Optimize = true
			opt := validationResult(t, ctx, exe, job)
			if len(opt.XYZ) != len(start) || opt.Energy > fixed.Energy+1e-6 {
				t.Fatal("missing or uphill reference geometry", fixed.Energy, opt.Energy)
			}
			dist := func(x, y []float64) float64 { return math.Hypot(math.Hypot(x[0]-y[0], x[1]-y[1]), x[2]-y[2]) }
			change := 0.
			for _, b := range m.Bonds {
				l, r := b[0], b[1]
				d := math.Abs(dist(start[l], start[r]) - dist(opt.XYZ[l], opt.XYZ[r]))
				if math.IsNaN(d) || d > .3 {
					t.Fatal("unexpected reference bond change", l, r, d)
				}
				change = math.Max(change, d)
			}
			// Independent single point at the final coordinates. Do not use the
			// start geometry's energy or its wavefunction for an optimized plot.
			verify := quantum.Job{Solvent: job.Solvent, Charge: job.Charge}
			for i, a := range job.Atoms {
				verify.Atoms = append(verify.Atoms, quantum.Atom{Element: a.Element, XYZ: opt.XYZ[i]})
			}
			again := validationResult(t, ctx, exe, verify)
			t.Logf("initial_Eh=%.10f final_Eh=%.10f recheck_Eh=%.10f initial_gap_eV=%.7f final_gap_eV=%.7f recheck_gap_eV=%.7f max_bond_delta_A=%.5f", fixed.Energy, opt.Energy, again.Energy, fixed.Gap, opt.Gap, again.Gap, change)
			if math.Abs(again.Energy-opt.Energy) > 2e-6 || math.Abs(again.Gap-opt.Gap) > .003 || math.Abs(again.Levels[again.Homo]-opt.Levels[opt.Homo]) > .003 {
				t.Fatal("optimized output differs from the final-geometry check")
			}
			results = append(results, map[string]any{"name": test.name, "model": json.RawMessage(raw), "job": job, "result": opt, "startEnergy": fixed.Energy, "startGap": fixed.Gap, "finalSP": again.Energy, "finalGap": again.Gap})
		})
	}
	if out != "" && !t.Failed() {
		b, e := json.Marshal(results)
		if e != nil {
			t.Fatal(e)
		}
		if e = os.WriteFile(filepath.Join(out, "meta-geometry.json"), b, 0600); e != nil {
			t.Fatal(e)
		}
	}
}
