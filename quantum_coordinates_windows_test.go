//go:build windows

package main

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"

	"opendraw/internal/quantum"
)

// Idealized chloride geometries test interface, electron count and basis
// conventions, not experimental bond lengths or ground-state assignments.
func TestOrbitalCoordinates(t *testing.T) {
	src, out := os.Getenv("OPENDRAW_TEST_XTB"), os.Getenv("OPENDRAW_TEST_ORBITALS")
	t.Cleanup(closeXtbCache)
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	for _, sample := range []struct {
		el     string
		q, u   int
		shape  string
		radius float64
	}{
		{"Fe", -1, 5, "tetra", 1.26}, {"Cu", -2, 1, "tetra", 1.30}, {"Zn", -2, 0, "tetra", 1.33},
		{"Pd", -2, 0, "square", 2.32}, {"Pt", -2, 0, "square", 2.31}, {"Ir", -3, 0, "oct", 2.35},
		{"Ru", -3, 1, "oct", 2.36}, {"Ni", -2, 2, "tetra", 1.30}, {"Co", -2, 3, "tetra", 1.30},
		{"Ag", -1, 0, "lin", 2.37}, {"Au", -1, 0, "square", 2.30},
	} {
		t.Run(sample.el, func(t *testing.T) {
			j := quantum.Job{Charge: sample.q, Unpaired: sample.u, Atoms: []quantum.Atom{{Element: sample.el, XYZ: []float64{0, 0, 0}}}}
			r := sample.radius
			pts := [][]float64{{r, 0, 0}, {-r, 0, 0}, {0, r, 0}, {0, -r, 0}, {0, 0, r}, {0, 0, -r}}
			switch sample.shape {
			case "lin":
				pts = pts[:2]
			case "square":
				pts = pts[:4]
			case "tetra":
				pts = [][]float64{{r, r, r}, {r, -r, -r}, {-r, r, -r}, {-r, -r, r}}
			}
			for _, p := range pts {
				j.Atoms = append(j.Atoms, quantum.Atom{Element: "Cl", XYZ: p})
			}
			if j.Valid() {
				t.Fatal("metal without explicit coordinate input")
			}
			j.Coordinates = true
			j.Optimize = true
			if j.Valid() {
				t.Fatal("metal optimization")
			}
			j.Optimize = false
			if !j.Valid() {
				t.Fatal("valid test geometry rejected")
			}
			if src == "" {
				t.Skip("Set OPENDRAW_TEST_XTB for optional process test")
			}
			z := runOrbitals(ctx, src, j)
			var v quantum.Result
			if json.Unmarshal([]byte(z), &v) != nil || len(v.MOs) < 2 || v.Unpaired != j.Unpaired || len(v.Charges) != len(j.Atoms) {
				t.Fatalf("unusable output %.96s", z)
			}
			if out != "" {
				b, e := json.Marshal(map[string]any{"job": j, "result": v})
				if e != nil {
					t.Fatal(e)
				}
				if e = os.WriteFile(filepath.Join(out, "ion-"+sample.el+".json"), b, 0600); e != nil {
					t.Fatal(e)
				}
			}
			t.Logf("%d levels, fractional=%t", len(v.Levels), v.Fractional)
		})
	}
}
