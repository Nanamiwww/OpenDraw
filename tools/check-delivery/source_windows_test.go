package main

import (
	"strings"
	"testing"
)

func TestSourceInventory(t *testing.T) {
	current, err := source("../..", "source")
	if err != nil {
		t.Fatal(err)
	}
	t.Log("components", len(current.Components), "Go modules", len(current.Modules), "Action pins", len(current.Actions), "source evidence digest", current.SourceFilesSHA256)
	for edition, want := range map[string]int{"desktop": 26, "mcp": 27, "lab": 47} {
		rows, e := catalog(components, edition)
		if e != nil || len(rows) != want {
			t.Errorf("%s inventory: %d %v", edition, len(rows), e)
		}
	}
	if quadmathNotice([]byte("License file: libquadmath/COPYING.LIB (GNU LGPL 2.1)\n\nshort")) {
		t.Fatal("accepted incomplete license")
	}
	if _, err := catalog(strings.Replace(components, "xtb-libquadmath", "missing-quadmath", 1), "lab"); err == nil {
		t.Fatal("accepted missing runtime component")
	}
	if _, err := catalog(components+"\n"+strings.Split(components, "\n")[1], "lab"); err == nil {
		t.Fatal("accepted duplicate component")
	}
}

func TestWorkflowPins(t *testing.T) {
	for _, v := range []string{"- uses: actions/checkout@main", "uses: actions/checkout@v6", "uses: local", "a: {uses: actions/u@branch}", "uses: " + strings.Repeat("0", 40)} {
		if _, err := workflow(v); err == nil {
			t.Errorf("accepted %q", v)
		}
	}
	if a, err := workflow("- uses: actions/checkout@" + strings.Repeat("1", 40) + " # comment"); err != nil || len(a) != 1 {
		t.Fatal("pinned action")
	}
}
