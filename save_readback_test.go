package main

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestSavedFileReadback(t *testing.T) {
	path := filepath.Join(t.TempDir(), "检查-轨道.svg")
	raw := bytes.Repeat([]byte("<text>⁷Li ± Δ</text>\r\n\x00"), 8550)
	for _, expected := range [][]byte{nil, raw[:65536], raw[:65537], raw} {
		if err := writeSaveTransaction(path, expected, ""); err != nil {
			t.Fatal(err)
		}
		if err := verifySavedFile(path, expected); err != nil {
			t.Fatal(err)
		}
	}
	other := bytes.Clone(raw)
	other[65536] ^= 1
	for _, want := range [][]byte{nil, other, raw[:len(raw)-1], append(bytes.Clone(raw), ' ')} {
		if err := verifySavedFile(path, want); !errors.Is(err, errSaveReadback) {
			t.Fatalf("missed mismatch %v", err)
		}
	}
	if got, err := os.ReadFile(path); err != nil || !bytes.Equal(got, raw) {
		t.Fatal("readback modified file")
	}
	if err := writeSaveTransaction(path, other, ""); err != nil {
		t.Fatal(err)
	}
	if !errors.Is(verifySavedFile(path, raw), errSaveReadback) {
		t.Fatal("missed a replacement of equal length")
	}
	if got, err := os.ReadFile(path); err != nil || !bytes.Equal(got, other) {
		t.Fatal("verification overwrote a replacement")
	}
	for _, p := range []string{filepath.Dir(path), path + ".unavailable"} {
		if err := verifySavedFile(p, raw); !errors.Is(err, errSaveReadback) {
			t.Fatal("non-regular or missing file")
		}
	}
}
