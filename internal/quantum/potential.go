package quantum

import (
	"math"
	"strings"
)

// AttachPotential keeps the actual surface samples written by --esp. It
// is not an interpolated volume and is never calculated from point charges.
// xTB's coordinates are in bohr. The UI also uses the final XYZ in angstrom.
func AttachPotential(job Job, r *Result, raw []byte, console string) error {
	if !job.ESP || job.SpinPolarized || r == nil || len(raw) == 0 || len(raw) > 3<<20 || !job.Valid() || r.Optimized != job.Optimize {
		return ErrInvalid
	}
	if job.Optimize && len(r.XYZ) != len(job.Atoms) {
		return ErrInvalid
	}
	count := 0
	var reference []float64
	for l := range strings.Lines(console) {
		f := strings.Fields(l)
		if len(f) == 4 && f[0] == "generated" && f[2] == "surface" && f[3] == "points" {
			x := num(f[1])
			if !finite(x, 32000) || x < 1 || math.Trunc(x) != x {
				return ErrInvalid
			}
			count = int(x)
		}
		if len(f) == 7 && f[0] == "maximum/minimum/av" && f[1] == "ESP" && f[2] == "value" && f[3] == ":" {
			reference = []float64{num(f[4]), num(f[5]), num(f[6])}
		}
	}
	if count == 0 || len(reference) != 3 {
		return ErrInvalid
	}
	pts := make([][4]float64, 0, count)
	lo, hi, sum := math.Inf(1), math.Inf(-1), 0.
	for l := range strings.Lines(string(raw)) {
		f := strings.Fields(l)
		if len(f) == 0 {
			continue
		}
		if len(f) != 4 || len(pts) >= count {
			return ErrInvalid
		}
		p := [4]float64{num(f[0]), num(f[1]), num(f[2]), num(f[3])}
		for k, v := range p {
			if !finite(v, 500) || k == 3 && math.Abs(v) > 100 {
				return ErrInvalid
			}
		}
		nearest := math.Inf(1)
		for i, a := range job.Atoms {
			v := a.XYZ
			if job.Optimize {
				v = r.XYZ[i]
			}
			if len(v) != 3 {
				return ErrInvalid
			}
			d := 0.
			for k, x := range v {
				delta := p[k]*bohr - x
				d += delta * delta
			}
			nearest = min(nearest, d)
		}
		if !(nearest > .2 && nearest < 16) {
			return ErrInvalid
		}
		pts = append(pts, p)
		lo = min(lo, p[3])
		hi = max(hi, p[3])
		sum += p[3]
	}
	if len(pts) != count || !finite(hi-reference[0], 1.1e-6) || !finite(lo-reference[1], 1.1e-6) ||
		!finite(sum/float64(count)-reference[2], 1.1e-6) {
		return ErrInvalid
	}
	r.ESP = pts
	return nil
}
