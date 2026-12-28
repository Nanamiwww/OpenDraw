// Package quantum decodes the fixed GFN2-xTB single-point and optimization interchange.
// No user-supplied argument, job path or environment is passed to the process.
package quantum

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
)

type Atom struct {
	Element string    `json:"el"`
	XYZ     []float64 `json:"xyz"` // Angstrom
}
type Job struct {
	Coordinates   bool   `json:"coordinates,omitempty"`
	SpinPolarized bool   `json:"spinPolarized,omitempty"`
	ESP           bool   `json:"esp,omitempty"`
	Atoms         []Atom `json:"atoms"`
	Charge        int    `json:"charge"`
	Solvent       string `json:"solvent"`
	Optimize      bool   `json:"optimize,omitempty"`
	Unpaired      int    `json:"unpaired,omitempty"`
}

func (j Job) electrons() int {
	n := -j.Charge
	for _, a := range j.Atoms {
		n += valence[a.Element]
	}
	return n
}

func (j Job) Valid() bool {
	if j.SpinPolarized && (j.Unpaired < 1 || j.electrons() <= j.Unpaired || j.Optimize || j.Solvent != "" || j.ESP) {
		return false
	}
	if j.ESP && len(j.Atoms) > 120 {
		return false
	}
	switch j.Solvent {
	case "", "water", "chcl3", "dmso", "acetonitrile", "toluene", "thf":
	default:
		return false
	}
	if len(j.Atoms) < 2 || len(j.Atoms) > 320 || j.Charge < -4 || j.Charge > 4 || j.Unpaired < 0 || j.Unpaired > 6 || j.electrons() < max(1, j.Unpaired) || (j.electrons()-j.Unpaired)%2 != 0 {
		return false
	}
	orbitals, metals := 0, 0
	for i, a := range j.Atoms {
		if coordinateMetals[a.Element] {
			metals++
			if !j.Coordinates || metals > 1 || j.Optimize || j.SpinPolarized || j.Solvent != "" || j.ESP {
				return false
			}
		}
		if valence[a.Element] == 0 || len(a.XYZ) != 3 {
			return false
		}
		for _, v := range a.XYZ {
			if !finite(v, 200) {
				return false
			}
		}
		switch {
		case a.Element == "H":
			orbitals++
		case numbers[a.Element] <= 9:
			orbitals += 4
		default:
			orbitals += 10
		}
		for _, b := range j.Atoms[:i] {
			d := 0.
			for k, v := range a.XYZ {
				d += (v - b.XYZ[k]) * (v - b.XYZ[k])
			}
			if d < .45*.45 || d > 90*90 {
				return false
			}
		}
	}
	return orbitals <= 1000 && (j.electrons()+j.Unpaired)/2 < orbitals
}
func finite(n, max float64) bool { return !math.IsNaN(n) && math.Abs(n) <= max }
func (j Job) XYZ() string {
	var out strings.Builder
	fmt.Fprintf(&out, "%d\nOpenDraw\n", len(j.Atoms))
	for _, a := range j.Atoms {
		fmt.Fprintf(&out, "%-2s %14.8f %14.8f %14.8f\n", a.Element, a.XYZ[0], a.XYZ[1], a.XYZ[2])
	}
	return out.String()
}
func (j Job) Args() []string {
	args := []string{"input.xyz", "--gfn", "2"}
	if j.Optimize {
		args = append(args, "--opt", "normal")
	} else {
		args = append(args, "--sp")
	}
	args = append(args, "--chrg", strconv.Itoa(j.Charge), "--uhf", strconv.Itoa(j.Unpaired), "--etemp", "300", "--molden", "--json", "--norestart")
	if j.SpinPolarized {
		args = append(args, "--tblite", "--spinpol")
	}
	if j.ESP {
		args = append(args, "--esp")
	}
	if j.Solvent != "" {
		args = append(args, "--alpb", j.Solvent)
	}
	return args
}

type summary struct {
	Method     string    `json:"method"`
	Version    string    `json:"xtb version"`
	Gap        float64   `json:"HOMO-LUMO gap / eV"`
	MO         int       `json:"number of molecular orbitals"`
	N          int       `json:"number of electrons"`
	U          int       `json:"number of unpaired electrons"`
	Total      float64   `json:"total energy"`
	Orbital    []float64 `json:"orbital energies / eV"`
	Occupation []float64 `json:"fractional occupation"`
	Dipole     []float64 `json:"dipole / a.u."`
	Charges    []float64 `json:"partial charges"`
}
type Shell struct {
	Atom  int          `json:"atom"`
	Kind  string       `json:"kind"`
	Terms [][2]float64 `json:"terms"`
}
type Result struct {
	InitialPoint *Point       `json:"initialPoint,omitempty"`
	WBO          [][3]float64 `json:"wbo,omitempty"`
	ESP          [][4]float64 `json:"esp,omitempty"`
	Beta         *SpinBand    `json:"beta,omitempty"`
	Core         [][]float64  `json:"core,omitempty"`
	Optimized    bool         `json:"optimized,omitempty"`
	XYZ          [][]float64  `json:"xyz,omitempty"`
	Unpaired     int          `json:"unpaired,omitempty"`
	Fractional   bool         `json:"fractional,omitempty"`
	Temperature  int          `json:"temperature"`
	EngineDigest string       `json:"engineDigest,omitempty"`
	Engine       string       `json:"engine"`
	Energy       float64      `json:"energy"` // Hartree
	Solvent      string       `json:"solvent"`
	Dipole       []float64    `json:"dipole"` // atomic units
	Charges      []float64    `json:"charges"`
	Levels       []float64    `json:"levels"` // eV
	Occupation   []float64    `json:"occupation"`
	Gap          float64      `json:"gap"`
	Homo         int          `json:"homo"` // zero based
	Shells       []Shell      `json:"shells"`
	Start        int          `json:"start"`
	MOs          [][]float64  `json:"mos"`
}

var ErrInvalid = errors.New("inconsistent orbital data")
var ErrOccupation = errors.New("ambiguous frontier occupation")

const bohr = .529177210903
const ev = 27.211386245988

// The Windows xTB 6.8.0 JSON writer emits the absolute, unescaped
// command path. Discard that entire metadata line before decoding. Neither
// stdout, the path, nor potentially sensitive command text leaves the job.
func Parse(job Job, raw, molden []byte) (*Result, error) {
	if job.Optimize || job.SpinPolarized || !job.Valid() || len(raw) > 1<<20 || len(molden) > 48<<20 {
		return nil, ErrInvalid
	}
	var buf bytes.Buffer
	for len(raw) > 0 {
		l, rest, _ := bytes.Cut(raw, []byte{'\n'})
		raw = rest
		if !bytes.HasPrefix(bytes.TrimSpace(l), []byte(`"program call"`)) {
			buf.Write(l)
			buf.WriteByte('\n')
		}
	}
	var s summary
	if json.Unmarshal(buf.Bytes(), &s) != nil || s.Method != "GFN2-xTB" || !strings.HasPrefix(s.Version, "6.8.0 ") ||
		s.U != job.Unpaired || s.N != job.electrons() || s.MO != len(s.Orbital) || s.MO != len(s.Occupation) || s.MO > 1000 || s.MO <= (s.N+s.U)/2 ||
		s.Total == 0 || !finite(s.Total, 1e6) || len(s.Dipole) != 3 || len(s.Charges) != len(job.Atoms) {
		return nil, ErrInvalid
	}
	sum := 0.
	for _, v := range s.Charges {
		if !finite(v, 10) {
			return nil, ErrInvalid
		}
		sum += v
	}
	if math.Abs(sum-float64(job.Charge)) > 1e-4 {
		return nil, ErrInvalid
	}
	for _, v := range s.Dipole {
		if !finite(v, 1e5) {
			return nil, ErrInvalid
		}
	}
	// xTB 6.8 emits one spatial-orbital series even when --uhf is
	// nonzero. N_alpha indexes the engine gap. Do not fabricate alpha
	// and beta orbitals, or force partial occupations to zero or two.
	h := (s.N+s.U)/2 - 1
	total, partial, nonAufbau := 0., false, false
	for i, x := range s.Orbital {
		if !finite(x, 1e4) || i > 0 && x < s.Orbital[i-1]-1e-6 {
			return nil, ErrInvalid
		}
		v := s.Occupation[i]
		if !finite(v, 2.000001) || v < -1e-6 || i > 0 && v > s.Occupation[i-1]+1e-5 {
			return nil, ErrOccupation
		}
		total += v
		if math.Abs(v-math.Round(v)) > 1e-5 {
			partial = true
		}
		want := 0.
		if i <= h {
			want++
		}
		if i <= h-s.U {
			want++
		}
		if math.Abs(v-want) > 1e-5 {
			nonAufbau = true
		}
	}
	if math.Abs(total-float64(s.N)) > 1e-4 || nonAufbau && !partial {
		return nil, ErrOccupation
	}
	if s.Gap < 0 || math.Abs(s.Orbital[h+1]-s.Orbital[h]-s.Gap) > .0001 {
		return nil, ErrInvalid
	}
	r := &Result{Engine: "GFN2-xTB 6.8.0", Energy: s.Total, Solvent: job.Solvent, Dipole: s.Dipole, Charges: s.Charges, Levels: s.Orbital, Occupation: s.Occupation, Gap: s.Gap, Homo: h, Start: max(0, h-5)}
	r.Unpaired, r.Fractional, r.Temperature = s.U, partial, 300
	if !r.readMolden(job, molden) {
		return nil, ErrInvalid
	}
	return r, nil
}

// ParseOptimized requires both a converged-job marker at the call site and
// a consistent final XYZ, electronic summary and basis. No input geometry
// is silently substituted for a failed optimization. A converged geometry
// is a stationary-point candidate, not proof of a vibrational minimum.
func ParseOptimized(job Job, xyz, raw, molden []byte) (*Result, error) {
	if !job.Valid() || !job.Optimize || len(xyz) > 64<<10 {
		return nil, ErrInvalid
	}
	t := reader{string(xyz)}
	first := t.next()
	meta := t.next()
	if len(first) != 1 || first[0] != strconv.Itoa(len(job.Atoms)) || len(meta) < 6 ||
		meta[0] != "energy:" || meta[2] != "gnorm:" || meta[4] != "xtb:" || meta[5] != "6.8.0" ||
		!finite(num(meta[1]), 1e6) || !finite(num(meta[3]), 1e3) || num(meta[3]) < 0 {
		return nil, ErrInvalid
	}
	final := job
	final.Optimize = false
	final.Atoms = make([]Atom, len(job.Atoms))
	coords := make([][]float64, len(job.Atoms))
	for i, a := range job.Atoms {
		f := t.next()
		if len(f) != 4 || f[0] != a.Element {
			return nil, ErrInvalid
		}
		coords[i] = []float64{num(f[1]), num(f[2]), num(f[3])}
		final.Atoms[i] = Atom{Element: a.Element, XYZ: coords[i]}
	}
	if t.next() != nil {
		return nil, ErrInvalid
	}
	r, err := Parse(final, raw, molden)
	if err != nil {
		return nil, err
	}
	if math.Abs(r.Energy-num(meta[1])) > 1e-6 {
		return nil, ErrInvalid
	}
	r.XYZ = coords
	r.Optimized = true
	return r, nil
}

type reader struct{ data string }

func (t *reader) next() []string {
	for len(t.data) > 0 {
		var line string
		line, t.data, _ = strings.Cut(t.data, "\n")
		if a := strings.Fields(line); len(a) > 0 {
			return a
		}
	}
	return nil
}
func num(s string) float64 {
	v, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return math.NaN()
	}
	return v
}
func (t *reader) header(key string) string {
	a := t.next()
	if len(a) != 2 || a[0] != key {
		return ""
	}
	return a[1]
}

// Only read the Cartesian s,p,d variant written by the pinned engine.
// Its coefficients already contain primitive normalization. A d shell has
// six Cartesian coefficients but contributes only five independent orbitals.
func (r *Result) readBasis(job Job, t *reader) (int, int) {

	if strings.Join(t.next(), " ") != "[Molden Format]" || strings.Join(t.next(), " ") != "[Title]" {
		return 0, 0
	}
	if job.SpinPolarized && strings.Join(t.next(), " ") != "tblite version 0.8.0" {
		return 0, 0
	}
	if t.header("[Atoms]") != "AU" {
		return 0, 0
	}
	for i, a := range job.Atoms {
		v := t.next()
		if len(v) != 6 || v[0] != a.Element || v[1] != strconv.Itoa(i+1) || v[2] != strconv.Itoa(numbers[a.Element]) {
			return 0, 0
		}
		for k, x := range a.XYZ {
			if !finite(num(v[3+k])*bohr-x, 1e-5) {
				return 0, 0
			}
		}
	}
	if job.SpinPolarized && !readCore(t, job) {
		return 0, 0
	}
	if strings.Join(t.next(), " ") != "[GTO]" {
		return 0, 0
	}
	n, atom, independent := 0, -1, 0
	for {
		f := t.next()
		if job.SpinPolarized && len(f) == 1 && f[0] == "[6D]" {
			if independent == n || strings.Join(t.next(), " ") != "[MO]" {
				return 0, 0
			}
			break
		}
		if len(f) == 1 && f[0] == "[MO]" {
			if job.SpinPolarized && independent != n {
				return 0, 0
			}
			break
		}
		if len(f) == 2 && f[0] == strconv.Itoa(atom+2) && f[1] == "0" {
			if atom >= 0 && (n == 0 || r.Shells[len(r.Shells)-1].Atom != atom) {
				return 0, 0
			}
			atom++
			if atom >= len(job.Atoms) {
				return 0, 0
			}
			continue
		}
		if atom < 0 || len(f) != 3 || num(f[2]) != 1 {
			return 0, 0
		}
		k, e := strconv.Atoi(f[1])
		if e != nil || k < 1 || k > 12 {
			return 0, 0
		}
		size := map[string]int{"s": 1, "p": 3, "d": 6}[f[0]]
		if size == 0 || n+size > 1000 {
			return 0, 0
		}
		sh := Shell{Atom: atom, Kind: f[0]}
		for range k {
			row := t.next()
			if len(row) != 2 {
				return 0, 0
			}
			a, b := num(row[0]), num(row[1])
			if !finite(a, 1e5) || a <= 0 || !finite(b, 1e5) {
				return 0, 0
			}
			sh.Terms = append(sh.Terms, [2]float64{a, b})
		}
		r.Shells = append(r.Shells, sh)
		n += size
		independent += min(size, 5)
	}
	if atom != len(job.Atoms)-1 || len(r.Shells) == 0 || r.Shells[len(r.Shells)-1].Atom != atom {
		return 0, 0
	}
	return n, independent
}
func (r *Result) readMolden(job Job, data []byte) bool {
	t := reader{string(data)}
	n, independent := r.readBasis(job, &t)
	if n == 0 || independent != len(r.Levels) {
		return false
	}
	for i, x := range r.Levels {
		if t.header("Sym=") != strconv.Itoa(i+1)+"a" || !finite(num(t.header("Ene="))*ev-x, .0001) ||
			t.header("Spin=") != "Alpha" || !finite(num(t.header("Occup="))-r.Occupation[i], 1e-5) {
			return false
		}
		keep := i >= r.Start && i <= r.Homo+6 || i < r.Start && independent <= 128
		var mo []float64
		if keep {
			mo = make([]float64, n)
		}
		for col := range n {
			c := num(t.header(strconv.Itoa(col + 1)))
			if !finite(c, 1e4) {
				return false
			}
			if keep {
				mo[col] = c
			}
		}
		if keep {
			if i < r.Start {
				r.Core = append(r.Core, mo)
			} else {
				r.MOs = append(r.MOs, mo)
			}
		}
	}
	return len(t.next()) == 0
}
