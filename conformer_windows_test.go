//go:build windows

package main

import (
	"context"
	"encoding/json"
	"os"
	"strings"
	"testing"
	"time"
)

func TestRuntimeMustMatch(t *testing.T) {
	dir := t.TempDir()
	if runtimeValid(context.Background(), dir) {
		t.Fatal("empty runtime accepted")
	}
	if result := runConformers(context.Background(), dir, "CC", 1); !strings.Contains(result, "runtime") {
		t.Fatal(result)
	}
	a := NewApp()
	for _, s := range []string{"", "CC.Cl", "CCO\nabc", strings.Repeat("C", 2600)} {
		if !strings.Contains(a.GenerateConformers("local1", s, 1), "scope") {
			t.Fatal("invalid job scope")
		}
	}
}

func TestOptionalConformerRuntime(t *testing.T) {
	dir := os.Getenv("OPENDRAW_TEST_3D")
	if dir == "" {
		t.Skip("optional isolated runtime")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	for _, s := range []string{"C[C@H](O)C(=O)O", "CCCCCC", "CC(O)C(=O)O", "F/C=C/F", "c1ccccc1O"} {
		var result struct {
			Error      string
			Engine     string
			Unassigned int
			Conformers []struct {
				Block  string
				XYZ    [][]float64
				Energy float64
			}
		}
		text := runConformers(ctx, dir, s, 3)
		if err := json.Unmarshal([]byte(text), &result); err != nil || result.Error != "" || len(result.Conformers) == 0 || result.Engine == "" {
			t.Fatalf("%s: no result (%s) %v", s, result.Error, err)
		}
		for _, c := range result.Conformers {
			if len(c.XYZ) < 4 || (s == "CC(O)C(=O)O") != (c.Block == "") {
				t.Fatal("stereo gate", s, result.Unassigned)
			}
		}
		t.Log(s, result.Engine, len(result.Conformers), result.Unassigned)
	}
}
