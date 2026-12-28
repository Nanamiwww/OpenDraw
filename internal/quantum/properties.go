package quantum

import (
	"math"
	"strconv"
	"strings"
)

// Point records the two scalar values printed in the initial single point
// of an optimization. It says nothing about initial orbital coefficients.
type Point struct {
	Energy float64 `json:"energy"` // Eh
	Gap    float64 `json:"gap"`    // eV, as reported by xTB
}

// AttachProperties is deliberately optional. Keep validated electronic
// data usable when this build of the engine did not report a property.
// Do not echo any part of a log or a filesystem path to the webview.
func AttachProperties(job Job, r *Result, output string, wbo []byte) {
	if r == nil || job.SpinPolarized || r.Beta != nil || len(output) > 2<<20 || r.Optimized != job.Optimize {
		return
	}
	if strings.Count(output, "Wiberg/Mayer (AO) data.") == 1 {
		r.WBO = readWBO(len(job.Atoms), wbo)
	}
	if !job.Optimize || r.Fractional || job.Unpaired != 0 {
		return
	}
	// Accept exactly one initial and one final summary in the correct
	// phases. Optimization microiterations have a different format.
	lines := strings.Split(output, "\n")
	var initial *Point
	phase := 0
	for i, l := range lines {
		f := strings.Fields(l)
		if len(f) == 0 {
			continue
		}
		if len(f) == 3 && f[0] == "::" && f[1] == "SUMMARY" && f[2] == "::" {
			if (phase != 0 && phase != 3) || i+4 >= len(lines) {
				return
			}
			value := func(row int, a, b, unit string) float64 {
				v := strings.Fields(lines[i+row])
				if len(v) != 6 || v[0] != "::" || v[1] != a || v[2] != b || v[4] != unit || v[5] != "::" {
					return math.NaN()
				}
				return num(v[3])
			}
			// ALPB adds a second (uncorrected) energy line. It must
			// never replace the total energy of the solvated system.
			row := 4
			if job.Solvent != "" {
				if i+5 >= len(lines) || !finite(value(3, "w/o", "Gsasa/hb/shift", "Eh"), 1e6) {
					return
				}
				row = 5
			}
			if !finite(value(row-1, "gradient", "norm", "Eh/a0"), 1e6) {
				return
			}
			p := Point{Energy: value(2, "total", "energy", "Eh"), Gap: value(row, "HOMO-LUMO", "gap", "eV")}
			if !finite(p.Energy, 1e6) || !finite(p.Gap, 1e5) || p.Gap < 0 {
				return
			}
			if phase == 0 {
				initial = &p
				phase = 1
			} else {
				if !finite(r.Energy, 1e6) || !finite(r.Gap, 1e5) || math.Abs(p.Energy-r.Energy) > 1e-6 || math.Abs(p.Gap-r.Gap) > .00011 {
					return
				}
				phase = 4
			}
		} else if strings.Contains(l, "GEOMETRY OPTIMIZATION CONVERGED AFTER") {
			if phase != 1 || len(f) != 8 || f[0] != "***" || f[6] != "ITERATIONS" || f[7] != "***" {
				return
			}
			n, err := strconv.Atoi(f[5])
			if err != nil || n <= 0 || n > 10000 {
				return
			}
			phase = 2
		} else if len(f) == 4 && f[0] == "|" && f[1] == "Final" && f[2] == "Singlepoint" && f[3] == "|" {
			if phase != 2 {
				return
			}
			phase = 3
		}
	}
	if phase == 4 {
		r.InitialPoint = initial
	}
}

// The engine writes a sparse table. Keep the original order and do not
// synthesize values for omitted pairs. Indices in the internal contract
// are zero-based, exactly as for Result.Shells[*].Atom.
func readWBO(n int, b []byte) [][3]float64 {
	if n < 2 || n > 320 || len(b) == 0 || len(b) > 512<<10 {
		return nil
	}
	var out [][3]float64
	seen := make(map[[2]int]bool)
	for _, line := range strings.Split(string(b), "\n") {
		f := strings.Fields(line)
		if len(f) == 0 {
			continue
		}
		if len(f) != 3 || len(out) >= 4096 {
			return nil
		}
		i, e1 := strconv.Atoi(f[0])
		j, e2 := strconv.Atoi(f[1])
		v := num(f[2])
		if e1 != nil || e2 != nil || i < 1 || i > n || j < 1 || j > n || i == j || !finite(v, 20) {
			return nil
		}
		if i > j {
			i, j = j, i
		}
		key := [2]int{i, j}
		if seen[key] {
			return nil
		}
		seen[key] = true
		out = append(out, [3]float64{float64(i - 1), float64(j - 1), v})
	}
	return out
}
