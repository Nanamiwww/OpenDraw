package quantum

import (
	"strings"
	"testing"
)

func TestInitialPointAndWBO(t *testing.T) {
	summary := func(e, g string) string {
		return ":: SUMMARY ::\n::::\n:: total energy " + e + " Eh ::\n:: gradient norm 0.15 Eh/a0 ::\n:: HOMO-LUMO gap " + g + " eV ::\n"
	}
	steps := "*** GEOMETRY OPTIMIZATION CONVERGED AFTER 12 ITERATIONS ***\n| Final Singlepoint |\n"
	log := summary("-10.15", "3.41") + steps + summary("-10.60", "3.56") + "Wiberg/Mayer (AO) data.\n"
	j := Job{Optimize: true, Atoms: make([]Atom, 3)}
	parse := func(s string) *Result {
		r := &Result{Optimized: true, Energy: -10.60, Gap: 3.56}
		AttachProperties(j, r, s, []byte("  1  2  0.959\r\n 3 1 0.21\r\n"))
		return r
	}
	r := parse(log)
	if r.InitialPoint == nil || r.InitialPoint.Energy != -10.15 || r.InitialPoint.Gap != 3.41 || len(r.WBO) != 2 || r.WBO[1] != [3]float64{0, 2, .21} {
		t.Fatal(r)
	}
	for _, s := range []string{"", strings.Replace(log, "3.41", "-1", 1), strings.Replace(log, "3.56", "2", 1), strings.Replace(log, "-10.60", "NaN", 1),
		strings.Replace(log, "3.41", "NaN", 1), strings.Replace(log, "eV", "Eh", 1), strings.Replace(log, "Eh", "eV", 1), log + log, strings.Replace(log, steps, "", 1),
		strings.Replace(log, "Final Singlepoint", "", 1), steps + log, summary("1", "3") + log, strings.Replace(log, "-10.60", "-11", 1)} {
		if parse(s).InitialPoint != nil {
			t.Errorf("ambiguous summary retained %q", s)
		}
	}
	for _, s := range []string{"", "1 2 NaN", "1 3 Inf", "1 4 1", "0 3 1", "2 2 1", "1 2 1\n2 1 2", "1 2 0.9\n3", "3 1 100", "2 3 0.91 extra"} {
		if readWBO(3, []byte(s)) != nil {
			t.Errorf("invalid order %q", s)
		}
	}
	j.Solvent = "water"
	water := strings.ReplaceAll(log, ":: gradient", ":: w/o Gsasa/hb/shift -10.21 Eh ::\n:: gradient")
	if p := parse(water).InitialPoint; p == nil || p.Energy != -10.15 || p.Gap != 3.41 {
		t.Fatal("ALPB summary")
	}
	if parse(log).InitialPoint != nil {
		t.Fatal("missing ALPB line")
	}
	j.Solvent = ""
	j.Unpaired = 1
	if parse(log).InitialPoint != nil {
		t.Fatal("unconfirmed spin gap")
	}
}
