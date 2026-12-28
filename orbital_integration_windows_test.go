//go:build windows

package main

import (
	"context"
	"encoding/json"
	"opendraw/internal/quantum"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// The UI test renders the numerical results from these actual CLI jobs,
// without depending on a running desktop shell or writing into any drawing.
func TestOrbitalSeries(t *testing.T) {
	x, rd, out := os.Getenv("OPENDRAW_TEST_XTB"), os.Getenv("OPENDRAW_TEST_3D"), os.Getenv("OPENDRAW_TEST_ORBITALS")
	if x == "" || rd == "" || out == "" {
		t.Skip("Set all three test locations for the offline integration run")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	defer cancel()
	for _, pair := range [][2]string{
		{"benzene", "c1ccccc1"}, {"ethanol", "CCO"}, {"amine", "C[NH3+]"}, {"thio", "CSc1ccc(Br)cc1"},
		{"ndi", "CN1C(=O)c2ccc3c4c(ccc(c24)C1=O)C(=O)N(C)C3=O"},
		{"iodochloro", "Ic1ccc(Cl)cc1"}, {"pboron", "COB(OC)c1ccc(P(=O)(C)C)cc1"},
	} {
		name, s := pair[0], pair[1]
		t.Run(name, func(t *testing.T) {
			m := runConformers(ctx, rd, s, 1)
			var c struct {
				Atoms      [][]any
				Conformers []struct{ XYZ [][]float64 }
			}
			if json.Unmarshal([]byte(m), &c) != nil || len(c.Conformers) != 1 {
				t.Fatalf("conformer %.65s", m)
			}
			j := quantum.Job{}
			for i, a := range c.Atoms {
				j.Atoms = append(j.Atoms, quantum.Atom{Element: a[0].(string), XYZ: c.Conformers[0].XYZ[i]})
				j.Charge += int(a[2].(float64))
			}
			z := runOrbitals(ctx, x, j)
			var r quantum.Result
			if json.Unmarshal([]byte(z), &r) != nil || r.Gap <= 0 || len(r.MOs) < 2 {
				t.Fatalf("orbitals %.70s", z)
			}
			t.Logf("%d atoms, HOMO %.6f, LUMO %.6f, gap %.6f", len(c.Atoms), r.Levels[r.Homo], r.Levels[r.Homo+1], r.Gap)
			b, _ := json.Marshal(map[string]json.RawMessage{"model": json.RawMessage(m), "result": json.RawMessage(z)})
			if err := os.WriteFile(filepath.Join(out, name+".json"), b, 0600); err != nil {
				t.Fatal(err)
			}
		})
	}
}
