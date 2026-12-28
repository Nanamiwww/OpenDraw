package main

import (
	"archive/zip"
	"os"
	"path/filepath"
	"testing"
)

func TestLabRejectsOtherArchives(t *testing.T) {
	dir := t.TempDir()
	name := filepath.Join(dir, "other.zip")
	f, err := os.Create(name)
	if err != nil {
		t.Fatal(err)
	}
	z := zip.NewWriter(f)
	if _, err = z.Create(runtimeRoot + "LICENSE"); err != nil {
		t.Fatal(err)
	}
	if err = z.Close(); err != nil {
		t.Fatal(err)
	}
	if err = f.Close(); err != nil {
		t.Fatal(err)
	}
	in, err := read(name, "", 1024)
	if err != nil {
		t.Fatal(err)
	}
	if runtimeOK(in) {
		t.Fatal("accepted incomplete runtime")
	}
	if _, err = read(name, xtbZip, 1024); err == nil {
		t.Fatal("accepted unrecognized xTB component")
	}
	if _, err = read(name, "", 1); err == nil {
		t.Fatal("ignored ZIP size bound")
	}
	output := filepath.Join(dir, "out.zip")
	if err = build(name, name, name, output); err == nil {
		t.Fatal("accepted unsigned MCP input")
	}
	if _, err = os.Stat(output); !os.IsNotExist(err) {
		t.Fatal("unexpected output")
	}
}

func TestLabPreservesInputs(t *testing.T) {
	file := filepath.Join(t.TempDir(), "keep.zip")
	if err := os.WriteFile(file, []byte("unchanged"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := write(file, nil); err == nil {
		t.Fatal("overwrote existing file")
	}
	data, err := os.ReadFile(file)
	if err != nil || string(data) != "unchanged" {
		t.Fatal("existing file changed")
	}
}
