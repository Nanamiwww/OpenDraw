// Command package-lab assembles the signed Windows MCP distribution with
// the two local computation components. It does not sign or run any input.
package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"os"
	"slices"
	"strings"
	"time"

	"opendraw/internal/distribution"
)

const (
	version      = "2.0.0"
	root         = "OpenDraw-" + version + "-lab/"
	runtimeRoot  = "OpenDraw-3D/"
	runtimeCount = 2052
	runtimeTree  = "cfaebb4d1901287fcf3ff5726efef802db1cbed943054b05118b544ee37de6d1"
	xtbZip       = "abd7f74d60908925a7e88a030f83d448253ff4e087451f9b13aeda755eb7b98d"
	xtbBin       = "stage/bin/xtb.exe"
	xtbHash      = "9e825df458f43e2bb4b48a58a269cc6c40d2228ecc127eb23bd7b87373c8c0a1"
)

func main() {
	core := flag.String("mcp", "", "signed Windows MCP ZIP")
	runtime := flag.String("3d", "", "matching OpenDraw-3D ZIP")
	xtb := flag.String("xtb", "", "official xTB 6.8.0 Windows x86_64 OpenBLAS ZIP")
	out := flag.String("out", "", "new lab ZIP to write")
	flag.Parse()
	if flag.NArg() != 0 || *core == "" || *runtime == "" || *xtb == "" || *out == "" {
		flag.Usage()
		os.Exit(2)
	}
	if err := build(*core, *runtime, *xtb, *out); err != nil {
		fmt.Fprintln(os.Stderr, "package-lab:", err)
		os.Exit(1)
	}
}

// Work from the same immutable bytes that were verified. The ZIPs are
// bounded independently and no input is unpacked into the filesystem.
func read(name, want string, limit int64) (*zip.Reader, error) {
	f, err := os.Open(name)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	if s, e := f.Stat(); e != nil || !s.Mode().IsRegular() || s.Size() < 1 || s.Size() > limit {
		return nil, distribution.ErrInvalid
	}
	data, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil || int64(len(data)) > limit || (want != "" && fmt.Sprintf("%x", sha256.Sum256(data)) != want) {
		return nil, distribution.ErrInvalid
	}
	return zip.NewReader(bytes.NewReader(data), int64(len(data)))
}

func digest(file *zip.File) (string, error) {
	if !file.Mode().IsRegular() || file.UncompressedSize64 > distribution.MaxFile {
		return "", distribution.ErrInvalid
	}
	in, err := file.Open()
	if err != nil {
		return "", err
	}
	defer in.Close()
	return distribution.Hash(in, int64(file.UncompressedSize64))
}

// Validate the same tree as the runtime loader. Compression differences
// between builders do not change the runtime identity.
func runtimeOK(z *zip.Reader) bool {
	if len(z.File) != runtimeCount {
		return false
	}
	type row struct{ name, hash string }
	entries := make([]row, 0, len(z.File))
	var total uint64
	for _, file := range z.File {
		name, ok := strings.CutPrefix(file.Name, runtimeRoot)
		if !ok || !fs.ValidPath(name) || strings.ContainsAny(name, "\\:\r\n") || file.UncompressedSize64 > distribution.MaxFile {
			return false
		}
		total += file.UncompressedSize64
		if total > 200<<20 {
			return false
		}
		hash, err := digest(file)
		if err != nil {
			return false
		}
		entries = append(entries, row{name, hash})
	}
	slices.SortFunc(entries, func(a, b row) int { return strings.Compare(a.name, b.name) })
	h := sha256.New()
	for _, item := range entries {
		fmt.Fprintf(h, "%s  %s\n", item.hash, item.name)
	}
	return fmt.Sprintf("%x", h.Sum(nil)) == runtimeTree
}

func build(mcp, threeD, xtb, out string) error {
	app, err := read(mcp, "", distribution.ArchiveLimit(distribution.MCP))
	if err != nil {
		return fmt.Errorf("MCP archive: %w", err)
	}
	key := distribution.PublicKey()
	if len(key) == 0 {
		return distribution.ErrInvalid
	}
	pkg, err := distribution.Read(app, version, distribution.MCP, key)
	if err != nil {
		return fmt.Errorf("MCP signature or inventory: %w", err)
	}
	rt, err := read(threeD, "", 85<<20)
	if err != nil || !runtimeOK(rt) {
		return fmt.Errorf("3D runtime: %w", distribution.ErrInvalid)
	}
	engine, err := read(xtb, xtbZip, 48<<20)
	if err != nil {
		return fmt.Errorf("xTB archive: %w", err)
	}
	files := pkg.Entries
	for _, file := range rt.File {
		files[file.Name] = file
	}
	for _, file := range engine.File {
		if file.Name == xtbBin || (strings.HasPrefix(file.Name, "stage/share/licenses/") && !file.FileInfo().IsDir()) {
			files["OpenDraw-xTB/"+file.Name] = file
		}
	}
	exe := files["OpenDraw-xTB/"+xtbBin]
	if exe == nil || files["OpenDraw-xTB/stage/share/licenses/xtb/COPYING.LESSER"] == nil {
		return distribution.ErrInvalid
	}
	if hash, e := digest(exe); e != nil || hash != xtbHash {
		return distribution.ErrInvalid
	}
	return write(out, files)
}

func write(name string, files map[string]*zip.File) (err error) {
	names := make([]string, 0, len(files))
	for path := range files {
		names = append(names, path)
	}
	slices.Sort(names)
	f, err := os.OpenFile(name, os.O_EXCL|os.O_CREATE|os.O_WRONLY, 0644)
	if err != nil {
		return err
	}
	defer func() {
		if e := f.Close(); err == nil {
			err = e
		}
		if err != nil {
			_ = os.Remove(name)
		}
	}()
	z := zip.NewWriter(f)
	for _, path := range names {
		h := &zip.FileHeader{Name: root + path, Method: zip.Deflate, Modified: time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC)}
		w, e := z.CreateHeader(h)
		if e != nil {
			return e
		}
		in, e := files[path].Open()
		if e != nil {
			return e
		}
		n, e := io.Copy(w, in)
		in.Close()
		if e != nil {
			return e
		}
		if uint64(n) != files[path].UncompressedSize64 {
			return io.ErrUnexpectedEOF
		}
	}
	return z.Close()
}
