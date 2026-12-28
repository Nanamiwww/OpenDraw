//go:build windows

package main

import (
	"context"
	"encoding/json"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"opendraw/internal/quantum"
)

// The official Windows OpenBLAS executable, v6.8.0, is an independent
// optional command-line component. Do not discover executables on PATH.
const xtbSHA256 = "9e825df458f43e2bb4b48a58a269cc6c40d2228ecc127eb23bd7b87373c8c0a1"

func xtbPath() string {
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	return filepath.Join(filepath.Dir(exe), "OpenDraw-xTB", "stage", "bin", "xtb.exe")
}
func (a *App) HasOrbitalRuntime() bool {
	return a.HasOrbitalEngine() && a.HasConformerRuntime()
}
func (a *App) HasOrbitalEngine() bool {
	info, err := os.Lstat(xtbPath())
	return err == nil && info.Mode().IsRegular()
}

func (a *App) CancelOrbitals(token string) {
	orbitalJob.stop(token, false)
}
func (a *App) CalculateOrbitals(token, raw string) string {
	var job quantum.Job
	if !validRecoveryID(token) || len(raw) > 48<<10 || json.Unmarshal([]byte(raw), &job) != nil || !job.Valid() {
		return `{"error":"scope"}`
	}
	parent := a.windowContext()
	if parent == nil {
		return `{"error":"engine"}`
	}
	timeout := 120 * time.Second
	if job.Optimize {
		timeout = 300 * time.Second
	}
	ctx, cancel := context.WithTimeout(parent, timeout)
	if !orbitalJob.begin(a, token, cancel) {
		cancel()
		return `{"error":"busy"}`
	}
	defer orbitalJob.complete(cancel)
	return runOrbitals(ctx, xtbPath(), job)
}

func runOrbitals(ctx context.Context, source string, job quantum.Job) string {
	if !job.Valid() {
		return `{"error":"scope"}`
	}
	if ctx.Err() != nil {
		return `{"error":"timeout"}`
	}
	temp, err := os.MkdirTemp("", "OpenDraw-MO-")
	if err != nil {
		return `{"error":"engine"}`
	}
	defer os.RemoveAll(temp)
	var pins runtimePins
	defer pins.close()
	if pins.dir(temp) != nil {
		return `{"error":"engine"}`
	}
	exe, release, err := acquireXtb(source)
	if err != nil {
		return `{"error":"xtb"}`
	}
	defer release()
	err = os.WriteFile(filepath.Join(temp, "input.xyz"), []byte(job.XYZ()), 0600)
	if err != nil {
		return `{"error":"engine"}`
	}
	cmd := exec.Command(exe, job.Args()...)
	cmd.Dir = temp
	cmd.Env = []string{"SystemRoot=" + os.Getenv("SystemRoot"), "PATH=" + filepath.Join(os.Getenv("SystemRoot"), "System32"),
		"OMP_NUM_THREADS=1", "OPENBLAS_NUM_THREADS=1", "MKL_NUM_THREADS=1", "XTBHOME=" + temp, "XTBPATH=" + temp,
		"HOME=" + temp, "TMP=" + temp, "TEMP=" + temp}
	output, err := runComputation(ctx, cmd, nil, true, 2<<20)
	if ctx.Err() != nil {
		return `{"error":"timeout"}`
	}
	if err == errComputationOutput {
		return `{"error":"output"}`
	}
	log := string(output)
	if err != nil || !strings.Contains(log, "normal termination of xtb") || !job.SpinPolarized && !strings.Contains(log, "convergence criteria satisfied") ||
		strings.Contains(log, "FAILED TO CONVERGE") || strings.Contains(log, "[ERROR]") {
		return `{"error":"scf"}`
	}
	if job.Solvent != "" {
		ok := false
		for _, l := range strings.Split(log, "\n") {
			f := strings.Fields(l)
			if len(f) == 2 && f[0] == "Solvent" && f[1] == job.Solvent {
				ok = true
				break
			}
		}
		if !ok || !strings.Contains(log, "internal GFN2-xTB/ALPB") {
			return `{"error":"solvent"}`
		}
	}
	read := func(name string, limit int64) []byte {
		p := filepath.Join(temp, name)
		info, e := os.Lstat(p)
		if e != nil || !info.Mode().IsRegular() || info.Size() > limit {
			return nil
		}
		f, e := os.Open(p)
		if e != nil {
			return nil
		}
		defer f.Close()
		b, e := io.ReadAll(io.LimitReader(f, limit+1))
		if e != nil || int64(len(b)) > limit {
			return nil
		}
		return b
	}
	var r *quantum.Result
	raw, molden := read("xtbout.json", 1<<20), read("molden.input", 48<<20)
	if job.SpinPolarized {
		r, err = quantum.ParseSpin(job, output, read("charges", 32<<10), molden)
	} else if job.Optimize {
		if !strings.Contains(log, "GEOMETRY OPTIMIZATION CONVERGED AFTER") || read(".xtboptok", 64) == nil {
			return `{"error":"optimize"}`
		}
		r, err = quantum.ParseOptimized(job, read("xtbopt.xyz", 64<<10), raw, molden)
	} else {
		r, err = quantum.Parse(job, raw, molden)
	}
	if err == quantum.ErrOccupation {
		return `{"error":"occupation"}`
	}
	if err != nil {
		return `{"error":"result"}`
	}
	r.EngineDigest = xtbSHA256
	if job.ESP && quantum.AttachPotential(job, r, read("xtb_esp.dat", 3<<20), log) != nil {
		return `{"error":"potential"}`
	}
	quantum.AttachProperties(job, r, log, read("wbo", 512<<10))
	b, err := json.Marshal(r)
	if err == nil && len(b) > 4<<20 && r.WBO != nil {
		r.WBO = nil
		b, err = json.Marshal(r)
	}
	if err != nil || len(b) > 4<<20 {
		return `{"error":"result"}`
	}
	return string(b)
}
