package quantum

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"testing"
)

// Small parser fixtures, not a reference electronic-structure calculation.
// Coordinates, basis dimensions, energies and occupations are independent
// fields so that a single corrupted channel can be tested at a time.
func exchange(t *testing.T, d bool) (Job, summary, string) {
	t.Helper()
	job := Job{Atoms: []Atom{{"H", []float64{0, 0, 0}}, {"H", []float64{0, 0, 2 * bohr}}}}
	m := summary{Method: "GFN2-xTB", Version: "6.8.0 (test)", N: 2, Total: -1, MO: 2, Gap: ev / 2, Charges: []float64{.20, -.20}, Dipole: []float64{0, 0, 0}}
	var b strings.Builder
	b.WriteString("[Molden Format]\n[Title]\n[Atoms] AU\nH 1 1 0 0 0\nH 2 1 0 0 2\n[GTO]\n1 0\ns 1 1\n2.1 .7\n2 0\ns 1 1\n2.0 .6\n")
	cols := 2
	if d {
		b.WriteString("d 1 1\n3.0 .9\n")
		cols += 6
		m.MO += 5
	}
	b.WriteString("[MO]\n")
	for i := range m.MO {
		occ := 0.
		if i == 0 {
			occ = 2
		}
		x := float64(i-1) * .5
		m.Occupation = append(m.Occupation, occ)
		m.Orbital = append(m.Orbital, x*ev)
		fmt.Fprintf(&b, "Sym= %da\nEne= %.8f\nSpin= Alpha\nOccup= %.8f\n", i+1, x, occ)
		for k := range cols {
			fmt.Fprintf(&b, "%d 0.50\n", k+1)
		}
	}
	return job, m, b.String()
}
func encoded(t *testing.T, m summary) []byte {
	t.Helper()
	b, e := json.Marshal(m)
	if e != nil {
		t.Fatal(e)
	}
	return b
}
func TestPinnedExchange(t *testing.T) {
	for _, d := range []bool{false, true} {
		j, m, b := exchange(t, d)
		raw := encoded(t, m)
		raw = append([]byte("{\r\n \t\"program call\": \"C:\\研究\\trial\\xtb.exe\",\r\n"), raw[1:]...)
		r, e := Parse(j, raw, []byte(b))
		if e != nil || len(r.MOs) != m.MO || len(r.MOs[0]) != map[bool]int{true: 8, false: 2}[d] || r.Homo != 0 || r.Fractional {
			t.Fatalf("d=%t %v", d, e)
		}
		out, _ := json.Marshal(r)
		if bytes.Contains(out, []byte("研究")) || bytes.Contains(out, []byte("program call")) {
			t.Fatal("command exposed")
		}
		if _, e := Parse(j, encoded(t, m), []byte(b[:strings.LastIndex(b, "\n")-4])); e == nil {
			t.Fatal("truncated MO")
		}
	}
}
func TestInvalidExchange(t *testing.T) {
	for _, mutate := range []func(*summary){
		func(m *summary) { m.N++ }, func(m *summary) { m.U++ }, func(m *summary) { m.Charges[0] += .01 },
		func(m *summary) { m.MO-- }, func(m *summary) { m.Total = 0 }, func(m *summary) { m.Gap++ },
		func(m *summary) { m.Orbital[1] = -200 }, func(m *summary) { m.Dipole = m.Dipole[:2] },
		func(m *summary) { m.Occupation[0] = 1.8 }, func(m *summary) { m.Occupation = []float64{1, 1} },
		func(m *summary) { m.Occupation = []float64{-.1, 2.1} }, func(m *summary) { m.Version = "6.8.01 (other)" },
	} {
		j, m, b := exchange(t, false)
		mutate(&m)
		if _, e := Parse(j, encoded(t, m), []byte(b)); e == nil {
			t.Fatal("invalid summary accepted")
		}
	}
	j, m, b := exchange(t, false)
	raw := encoded(t, m)
	for _, pair := range [][2]string{{"s 1 1", "s 13 1"}, {"s 1 1", "f 1 1"}, {"2.1 .7", "-1 .7"}, {"2.1 .7", "1e900 .7"},
		{"2.1 .7", "NaN .7"}, {"Spin= Alpha", "Spin= Beta"}, {"[Atoms] AU", "[Atoms] Angs"}, {"2 0\ns", "3 0\ns"},
		{"H 2 1 0 0 2", "H 2 1 0 0 1"}, {"2 0.50", "4 0.50"}, {"1a", "3a"}, {"[GTO]", "[5D]"}} {
		broken := strings.Replace(b, pair[0], pair[1], 1)
		if b == broken {
			t.Fatal("unmatched mutation")
		}
		if _, e := Parse(j, raw, []byte(broken)); e == nil {
			t.Fatal("invalid molden accepted", pair)
		}
	}
	if _, e := Parse(j, make([]byte, (1<<20)+1), []byte(b)); !errors.Is(e, ErrInvalid) {
		t.Fatal("JSON cap")
	}
	if _, e := Parse(j, raw, make([]byte, (48<<20)+1)); !errors.Is(e, ErrInvalid) {
		t.Fatal("Molden cap")
	}
}
func TestOccupationsAndGeometry(t *testing.T) {
	j, m, b := exchange(t, false)
	m.Occupation = []float64{1.95, .05}
	b = strings.NewReplacer("Occup= 2.00000000", "Occup= 1.95000000", "Occup= 0.00000000", "Occup= 0.05000000").Replace(b)
	if r, e := Parse(j, encoded(t, m), []byte(b)); e != nil || !r.Fractional {
		t.Fatal("partial", e)
	}
	j.Optimize = true
	j.Atoms[1].XYZ[2] = 1
	xyz := fmt.Sprintf("2\nenergy: -1 gnorm: 0.0002 xtb: 6.8.0\nH 0 0 0\nH 0 0 %.13f\n", 2*bohr)
	if _, e := Parse(j, encoded(t, m), []byte(b)); e == nil {
		t.Fatal("missing optimized geometry")
	}
	if r, e := ParseOptimized(j, []byte(xyz), encoded(t, m), []byte(b)); e != nil || !r.Optimized || r.XYZ[1][2] == 1 || j.Atoms[1].XYZ[2] != 1 {
		t.Fatal("geometry", e)
	}
	for _, p := range [][2]string{{"-1 ", "-1.1 "}, {"H 0", "C 0"}, {"gnorm:", "grad:"}, {"0.0002", "NaN"}, {"H 0 0 1.", "H 0 0 2."}} {
		if _, e := ParseOptimized(j, []byte(strings.Replace(xyz, p[0], p[1], 1)), encoded(t, m), []byte(b)); e == nil {
			t.Fatal("bad final geometry", p)
		}
	}
	j.Unpaired = 1
	if j.Valid() {
		t.Fatal("parity")
	}
	j.Charge = 1
	if !j.Valid() || !strings.Contains(strings.Join(j.Args(), " "), "--opt normal --chrg 1 --uhf 1 --etemp 300") {
		t.Fatal("options")
	}
}
