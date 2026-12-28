//go:build windows

package main

import (
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

// The scientific runtime is optional. It is never fetched at launch. The
// reader chooses no path, program, arguments, module or script. The only
// request passed to the worker is a single JSON record on standard input.
//
//go:embed internal/conformer/engine.py
var conformerEngine string

const runtimeTree = "cfaebb4d1901287fcf3ff5726efef802db1cbed943054b05118b544ee37de6d1"

func runtimeDirectory() string {
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	return filepath.Join(filepath.Dir(exe), "OpenDraw-3D")
}

func (a *App) HasConformerRuntime() bool {
	dir := runtimeDirectory()
	if dir == "" {
		return false
	}
	f, err := os.Lstat(filepath.Join(dir, "python.exe"))
	return err == nil && f.Mode().IsRegular()
}

func (a *App) CancelConformers(token string) {
	conformerJob.stop(token, false)
}

func (a *App) GenerateConformers(token, smiles string, count int) string {
	return a.generateGeometry(token, smiles, count, false)
}

// Orbital jobs have their own explicit spin selection. Do not silently
// change the scope of the ordinary force-field structure export.
func (a *App) GenerateOrbitalConformers(token, smiles string, count int) string {
	return a.generateGeometry(token, smiles, count, true)
}
func (a *App) generateGeometry(token, smiles string, count int, orbital bool) string {
	if !validRecoveryID(token) || len(smiles) == 0 || len(smiles) > 2500 || strings.ContainsAny(smiles, ".>\r\n\t |*") ||
		count != 1 && count != 3 && count != 6 {
		return `{"error":"scope"}`
	}
	parent := a.windowContext()
	if parent == nil {
		return `{"error":"engine"}`
	}
	ctx, cancel := context.WithTimeout(parent, 45*time.Second)
	if !conformerJob.begin(a, token, cancel) {
		cancel()
		return `{"error":"busy"}`
	}
	defer conformerJob.complete(cancel)
	return runGeometry(ctx, runtimeDirectory(), smiles, count, orbital)
}

func runtimeValid(ctx context.Context, dir string) bool {
	var pins runtimePins
	defer pins.close()
	return lockRuntime(ctx, dir, &pins)
}
func lockRuntime(ctx context.Context, dir string, pins *runtimePins) bool {
	if !localProgram(filepath.Join(dir, "python.exe")) || pins.dir(dir) != nil {
		return false
	}
	paths := []string{}
	var size int64
	err := filepath.WalkDir(dir, func(p string, e fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if e.Type()&os.ModeSymlink != 0 {
			return os.ErrInvalid
		}
		if e.IsDir() {
			return pins.dir(p)
		}
		rel, e1 := filepath.Rel(dir, p)
		info, e2 := e.Info()
		if e1 != nil || e2 != nil || !info.Mode().IsRegular() || !filepath.IsLocal(rel) || len(paths) >= 2052 {
			return os.ErrInvalid
		}
		size += info.Size()
		if size > 160<<20 {
			return os.ErrInvalid
		}
		paths = append(paths, filepath.ToSlash(rel))
		return nil
	})
	if err != nil || len(paths) != 2052 {
		return false
	}
	sort.Strings(paths)
	tree := sha256.New()
	for _, p := range paths {
		if ctx.Err() != nil {
			return false
		}
		f, err := pins.file(filepath.Join(dir, filepath.FromSlash(p)))
		if err != nil {
			return false
		}
		h := sha256.New()
		n, err := io.Copy(h, io.LimitReader(f, size+1))
		size -= n
		if err != nil || size < 0 {
			return false
		}
		fmt.Fprintf(tree, "%x  %s\n", h.Sum(nil), p)
	}
	return size == 0 && fmt.Sprintf("%x", tree.Sum(nil)) == runtimeTree
}

func runConformers(ctx context.Context, dir, smiles string, count int) string {
	return runGeometry(ctx, dir, smiles, count, false)
}
func runGeometry(ctx context.Context, dir, smiles string, count int, orbital bool) string {
	var pins runtimePins
	defer pins.close()
	if !lockRuntime(ctx, dir, &pins) {
		if ctx.Err() != nil {
			return `{"error":"timeout"}`
		}
		return `{"error":"runtime"}`
	}
	req, _ := json.Marshal(map[string]any{"smiles": smiles, "count": count, "orbital": orbital})
	cmd := exec.Command(filepath.Join(dir, "python.exe"), "-I", "-B", "-S", "-X", "utf8", "-c", conformerEngine)
	cmd.Dir = dir
	cmd.Env = []string{"SystemRoot=" + os.Getenv("SystemRoot"), "PATH=" + filepath.Join(os.Getenv("SystemRoot"), "System32"), "OPENBLAS_NUM_THREADS=1", "OMP_NUM_THREADS=1"}
	output, err := runComputation(ctx, cmd, req, false, 2<<20)
	if ctx.Err() != nil {
		return `{"error":"timeout"}`
	}
	if err != nil || len(output) > 2<<20 || !json.Valid(output) {
		return `{"error":"engine"}`
	}
	return string(output)
}
