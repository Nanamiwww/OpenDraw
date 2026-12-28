//go:build windows

package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"

	"opendraw/internal/quantum"
)

func TestComputationPipes(t *testing.T) {
	if v := os.Getenv("OPENDRAW_PIPE_TEST"); v != "" {
		if v == "quiet" {
			time.Sleep(15 * time.Second)
		}
		for range 10 {
			fmt.Fprint(os.Stdout, "abcdef")
			fmt.Fprint(os.Stderr, "123")
		}
		os.Exit(0)
	}
	exe, e := os.Executable()
	if e != nil {
		t.Fatal(e)
	}
	for _, v := range []struct {
		limit    int64
		combined bool
		want     int
		mode     string
	}{
		{60, false, 60, "text"}, {90, true, 90, "text"}, {59, false, -1, "text"}, {89, true, -1, "text"}, {256, false, -2, "quiet"},
	} {
		cmd := exec.Command(exe, "-test.run=^TestComputationPipes$")
		cmd.Env = append(os.Environ(), "OPENDRAW_PIPE_TEST="+v.mode)
		timeout := 10 * time.Second
		if v.mode == "quiet" {
			timeout = 300 * time.Millisecond
		}
		ctx, cancel := context.WithTimeout(context.Background(), timeout)
		b, e := runComputation(ctx, cmd, nil, v.combined, v.limit)
		cancel()
		switch v.want {
		case -2:
			if !errors.Is(e, context.DeadlineExceeded) {
				t.Fatalf("timeout %v", e)
			}
		case -1:
			if !errors.Is(e, errComputationOutput) {
				t.Fatalf("limit %v", e)
			}
		default:
			if e != nil || len(b) != v.want {
				t.Fatalf("pipe %v: %v, %d", v, e, len(b))
			}
		}
		if cmd.ProcessState == nil {
			t.Fatal("child was not reaped")
		}
	}
}
func TestComputationPinnedBytes(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "fixture.txt")
	if e := os.WriteFile(path, []byte("test"), 0600); e != nil {
		t.Fatal(e)
	}
	var pins runtimePins
	defer pins.close()
	if _, e := pins.file(path); e != nil {
		t.Fatal(e)
	}
	if f, e := os.OpenFile(path, os.O_WRONLY, 0600); e == nil {
		f.Close()
		t.Fatal("write shared")
	}
	if pins.dir("relative") == nil {
		t.Fatal("relative directory")
	}
	pins.close()
	if f, e := os.OpenFile(path, os.O_WRONLY, 0600); e != nil {
		t.Fatal("still locked")
	} else {
		f.Close()
	}
}
func TestOrbitalExtended(t *testing.T) {
	src, rd, out := os.Getenv("OPENDRAW_TEST_XTB"), os.Getenv("OPENDRAW_TEST_3D"), os.Getenv("OPENDRAW_TEST_ORBITALS")
	if src == "" || rd == "" {
		t.Skip("Set OPENDRAW_TEST_XTB and OPENDRAW_TEST_3D")
	}
	t.Cleanup(closeXtbCache)
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Minute)
	defer cancel()
	for _, sample := range []struct {
		name, smiles string
		u            int
		opt          bool
		sol          string
	}{
		{"water-opt", "O", 0, true, ""}, {"ethanol-opt", "CCO", 0, true, "water"},
		{"methyl", "[CH3]", 1, false, ""}, {"methylene", "[CH2]", 2, false, ""},
		{"hydroxyl", "[OH]", 1, false, "water"}, {"dioxygen", "[O][O]", 2, false, ""},
		{"germane", "C[Ge](C)(C)C", 0, false, ""}, {"arsine", "C[As](C)C", 0, false, ""},
		{"selenide", "C[Se]C", 0, false, ""}, {"stannane", "C[Sn](C)(C)C", 0, false, ""}, {"telluride", "C[Te]C", 0, false, ""},
	} {
		t.Run(sample.name, func(t *testing.T) {
			m := runGeometry(ctx, rd, sample.smiles, 1, true)
			var model struct {
				Atoms        [][]any
				Conformers   []struct{ XYZ [][]float64 }
				RadicalSites []int
			}
			if json.Unmarshal([]byte(m), &model) != nil || len(model.Conformers) != 1 || len(model.RadicalSites) != len(model.Atoms) {
				t.Fatalf("conformer %.100s", m)
			}
			job := quantum.Job{Unpaired: sample.u, Optimize: sample.opt, Solvent: sample.sol}
			for i, a := range model.Atoms {
				job.Atoms = append(job.Atoms, quantum.Atom{Element: a[0].(string), XYZ: model.Conformers[0].XYZ[i]})
				job.Charge += int(a[2].(float64))
			}
			result := runOrbitals(ctx, src, job)
			var r quantum.Result
			if json.Unmarshal([]byte(result), &r) != nil || len(r.MOs) < 2 || r.Optimized != job.Optimize || r.Unpaired != job.Unpaired ||
				r.EngineDigest != xtbSHA256 || r.Temperature != 300 {
				t.Fatalf("result %.120s", result)
			}
			if sample.opt {
				if len(r.XYZ) != len(job.Atoms) {
					t.Fatal("missing final coordinates")
				}
				displacement := 0.
				for i, a := range job.Atoms {
					for k, v := range a.XYZ {
						displacement += math.Abs(v - r.XYZ[i][k])
					}
				}
				if displacement < 1e-4 {
					t.Fatal("geometry unchanged")
				}
			}
			if sample.name == "hydroxyl" && !r.Fractional {
				t.Fatal("partial occupancy hidden")
			}
			t.Logf("Nlevels=%d total=%.8f U=%d fractional=%t optimized=%t", len(r.Levels), r.Energy, r.Unpaired, r.Fractional, r.Optimized)
			if out != "" {
				b, e := json.Marshal(map[string]json.RawMessage{"model": json.RawMessage(m), "result": json.RawMessage(result)})
				if e != nil {
					t.Fatal(e)
				}
				if e = os.WriteFile(filepath.Join(out, sample.name+".json"), b, 0600); e != nil {
					t.Fatal(e)
				}
			}
		})
	}
}

func TestOrbitalPropertyChannels(t *testing.T) {
	src, out := os.Getenv("OPENDRAW_TEST_XTB"), os.Getenv("OPENDRAW_TEST_ORBITALS")
	if src == "" {
		t.Skip("Set OPENDRAW_TEST_XTB")
	}
	t.Cleanup(closeXtbCache)
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	for _, v := range []struct {
		name  string
		u     int
		atoms []quantum.Atom
	}{
		{"oxygen", 2, []quantum.Atom{{Element: "O", XYZ: []float64{0, 0, 0}}, {Element: "O", XYZ: []float64{1.21, 0, 0}}}},
		{"mercapto", 1, []quantum.Atom{{Element: "S", XYZ: []float64{0, 0, 0}}, {Element: "H", XYZ: []float64{1.35, 0, 0}}}},
		{"hydroxyl", 1, []quantum.Atom{{Element: "O", XYZ: []float64{0, 0, 0}}, {Element: "H", XYZ: []float64{.968, 0, 0}}}},
		{"methyl", 1, []quantum.Atom{{Element: "C", XYZ: []float64{0, 0, 0}}, {Element: "H", XYZ: []float64{1.08, 0, 0}}, {Element: "H", XYZ: []float64{-.54, .935, 0}}, {Element: "H", XYZ: []float64{-.54, -.935, 0}}}},
		{"potential", 0, waterSP().Atoms}, {"potential-opt", 0, waterSP().Atoms},
	} {
		t.Run(v.name, func(t *testing.T) {
			j := quantum.Job{Atoms: v.atoms, Unpaired: v.u, SpinPolarized: v.u > 0, ESP: v.u == 0, Optimize: v.name == "potential-opt"}
			z := runOrbitals(ctx, src, j)
			var r quantum.Result
			if json.Unmarshal([]byte(z), &r) != nil || r.Homo < 0 || len(r.MOs) == 0 || (r.Beta != nil) != j.SpinPolarized || (len(r.ESP) > 0) != j.ESP {
				t.Fatalf("%.160s", z)
			}
			if j.SpinPolarized && (r.Beta.Homo != r.Homo-v.u || len(r.Levels) != len(r.Beta.Levels)) {
				t.Fatal("spin count")
			}
			if v.name == "methyl" && (math.Abs(r.Gap-12.4758771) > 2e-5 || math.Abs(r.Beta.Gap-4.3073) > .0001) {
				t.Fatal("methyl reference")
			}
			if out != "" {
				b, e := json.Marshal(map[string]any{"job": j, "result": r})
				if e != nil {
					t.Fatal(e)
				}
				if e = os.WriteFile(filepath.Join(out, "field-"+v.name+".json"), b, 0600); e != nil {
					t.Fatal(e)
				}
			}
		})
	}
}
