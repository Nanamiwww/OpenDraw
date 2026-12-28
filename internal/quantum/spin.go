package quantum

import (
	"math"
	"strconv"
	"strings"
)

// The pinned tblite 0.8.0 writer emits separate sets of unit-occupancy
// spatial functions. Unlike the native xTB writer it has no xtbout.json.
// Preserve both validated channels without inventing a cross-spin gap.
type SpinBand struct {
	Levels     []float64   `json:"levels"`
	Occupation []float64   `json:"occupation"`
	Homo       int         `json:"homo"`
	Gap        float64     `json:"gap"`
	Start      int         `json:"start"`
	MOs        [][]float64 `json:"mos"`
	Core       [][]float64 `json:"core,omitempty"`
	Fractional bool        `json:"fractional,omitempty"`
}

func readCore(t *reader, j Job) bool {
	symbols := map[string]bool{}
	for _, a := range j.Atoms {
		symbols[a.Element] = true
	}
	if strings.Join(t.next(), " ") != "[Core]" {
		return false
	}
	seen := map[string]bool{}
	for range len(symbols) {
		f := t.next()
		if len(f) != 3 || !symbols[f[0]] || seen[f[0]] || f[1] != ":" || num(f[2]) != float64(numbers[f[0]]-valence[f[0]]) {
			return false
		}
		seen[f[0]] = true
	}
	if strings.Join(t.next(), " ") != "[Pseudo]" {
		return false
	}
	for i, a := range j.Atoms {
		f := t.next()
		if len(f) != 3 || f[0] != a.Element || f[1] != strconv.Itoa(i+1) || f[2] != strconv.Itoa(valence[a.Element]) {
			return false
		}
	}
	if strings.Join(t.next(), " ") != "[Nval]" {
		return false
	}
	for range len(symbols) {
		f := t.next()
		if len(f) != 2 || !seen[f[0]] || f[1] != strconv.Itoa(valence[f[0]]) {
			return false
		}
		delete(seen, f[0])
	}
	return true
}

func spinBand(t *reader, name string, cols, n, electrons int) *SpinBand {
	if electrons <= 0 || electrons >= n || n > 1000 {
		return nil
	}
	r := &SpinBand{Homo: electrons - 1, Start: max(0, electrons-6)}
	total := 0.
	for i := range n {
		f := t.next()
		if len(f) != 3 || f[0] != "Sym=" || f[1] != strconv.Itoa(i+1)+"a" || f[2] != "("+strings.ToLower(name)+")" {
			return nil
		}
		level := num(t.header("Ene=")) * ev
		if t.header("Spin=") != name {
			return nil
		}
		occ := num(t.header("Occup="))
		if !finite(level, 1e4) || !finite(occ, 1.000001) || occ < -1e-6 || i > 0 && (level < r.Levels[i-1]-1e-5 || occ > r.Occupation[i-1]+1e-5) {
			return nil
		}
		if math.Abs(occ-math.Round(occ)) > 1e-5 {
			r.Fractional = true
		}
		total += occ
		r.Levels = append(r.Levels, level)
		r.Occupation = append(r.Occupation, occ)
		keep := i <= r.Homo+6 && (i >= r.Start || n <= 128)
		var row []float64
		if keep {
			row = make([]float64, cols)
		}
		norm := 0.
		for k := range cols {
			c := num(t.header(strconv.Itoa(k + 1)))
			if !finite(c, 1e4) {
				return nil
			}
			norm += c * c
			if keep {
				row[k] = c
			}
		}
		if norm < 1e-14 {
			return nil
		}
		if keep {
			if i < r.Start {
				r.Core = append(r.Core, row)
			} else {
				r.MOs = append(r.MOs, row)
			}
		}
	}
	if math.Abs(total-float64(electrons)) > 1e-4 {
		return nil
	}
	r.Gap = r.Levels[electrons] - r.Levels[electrons-1]
	if r.Gap < 0 {
		return nil
	}
	return r
}

func ParseSpin(job Job, console, charges, molden []byte) (*Result, error) {
	if !job.Valid() || !job.SpinPolarized || len(console) > 2<<20 || len(charges) > 32<<10 || len(molden) > 48<<20 {
		return nil, ErrInvalid
	}
	log := strings.ReplaceAll(string(console), "\r", "")
	if !strings.Contains(log, "xtb version 6.8.0 (4b8c987)") || !strings.Contains(log, "normal termination of xtb") ||
		strings.Contains(log, "[ERROR]") || strings.Contains(log, "FAILED TO CONVERGE") ||
		strings.Count(log, "MOs/occ written to file <molden.input>") != 1 {
		return nil, ErrInvalid
	}
	values := strings.Fields(string(charges))
	if len(values) != len(job.Atoms) {
		return nil, ErrInvalid
	}
	r := &Result{Engine: "spGFN2-xTB 6.8.0 / tblite 0.8.0", Unpaired: job.Unpaired, Temperature: 300}
	sum := 0.
	for _, s := range values {
		q := num(s)
		if !finite(q, 10) {
			return nil, ErrInvalid
		}
		r.Charges = append(r.Charges, q)
		sum += q
	}
	if math.Abs(sum-float64(job.Charge)) > 1e-4 {
		return nil, ErrInvalid
	}

	// Check the independent summary, terminal SCF iteration and both printed
	// frontier pairs. Avoid matching paths or echoing the program-call line.
	cycles := 0
	inCycle, inDipole := false, false
	electrons, charge, summaryEnergy, finalEnergy := math.NaN(), math.NaN(), math.NaN(), math.NaN()
	residual, delta, lastEnergy := math.NaN(), math.NaN(), math.NaN()
	var frontiers []float64
	for s := range strings.Lines(log) {
		f := strings.Fields(s)
		if len(f) == 0 {
			continue
		}
		switch {
		case len(f) == 5 && strings.Join(f[:3], " ") == "number of electrons" && f[4] == "e":
			electrons = num(f[3])
		case strings.Join(f, " ") == "cycle total energy energy error density error":
			inCycle = true
		case inCycle && len(f) == 4 && f[0] == strconv.Itoa(cycles+1):
			cycles++
			lastEnergy = num(f[1])
			delta = num(f[2])
			residual = num(f[3])
		case inCycle && cycles > 0:
			inCycle = false
		case len(f) == 6 && f[0] == "::" && f[1] == "GFN2-xTB" && f[2] == "energy" && f[4] == "Eh":
			summaryEnergy = num(f[3])
		case len(f) == 6 && f[0] == "::" && f[1] == "total" && f[2] == "charge" && f[4] == "e":
			charge = num(f[3])
		case len(f) == 6 && f[0] == "|" && f[1] == "TOTAL" && f[2] == "ENERGY" && f[4] == "Eh":
			finalEnergy = num(f[3])
		case len(f) >= 4 && (f[len(f)-1] == "(HOMO)" || f[len(f)-1] == "(LUMO)"):
			want := "(HOMO)"
			if len(frontiers)%2 == 1 {
				want = "(LUMO)"
			}
			if f[len(f)-1] != want {
				return nil, ErrInvalid
			}
			frontiers = append(frontiers, num(f[len(f)-2]))
		case strings.HasPrefix(strings.TrimSpace(s), "Atomic dipole moments (in atomic units)"):
			inDipole = true
		case inDipole && len(f) == 4 && f[0] == "total":
			r.Dipole = []float64{num(f[1]), num(f[2]), num(f[3])}
			inDipole = false
		}
	}
	if !finite(electrons-float64(job.electrons()), 1e-6) || !finite(charge-float64(job.Charge), 1e-5) ||
		!finite(finalEnergy, 1e6) || !finite(summaryEnergy-finalEnergy, 1e-7) || !finite(lastEnergy-finalEnergy, 1e-6) ||
		cycles == 0 || !finite(residual, 1e-3) || !finite(delta, 1e-5) || len(r.Dipole) != 3 || len(frontiers) != 4 {
		return nil, ErrInvalid
	}
	for _, v := range r.Dipole {
		if !finite(v, 1e5) {
			return nil, ErrInvalid
		}
	}
	t := reader{string(molden)}
	cols, n := r.readBasis(job, &t)
	if cols == 0 || n < 2 {
		return nil, ErrInvalid
	}
	a := spinBand(&t, "Alpha", cols, n, (job.electrons()+job.Unpaired)/2)
	b := spinBand(&t, "Beta", cols, n, (job.electrons()-job.Unpaired)/2)
	if a == nil || b == nil || t.next() != nil {
		return nil, ErrInvalid
	}
	for i, x := range []float64{a.Levels[a.Homo], a.Levels[a.Homo+1], b.Levels[b.Homo], b.Levels[b.Homo+1]} {
		if !finite(x-frontiers[i], .00011) {
			return nil, ErrInvalid
		}
	}
	r.Energy = finalEnergy
	r.MOs, r.Core, r.Levels, r.Occupation, r.Start, r.Homo, r.Gap, r.Fractional = a.MOs, a.Core, a.Levels, a.Occupation, a.Start, a.Homo, a.Gap, a.Fractional
	r.Beta = b
	return r, nil
}
