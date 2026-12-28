package main

import (
	"archive/zip"
	"bytes"
	"crypto/ed25519"
	"crypto/sha256"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"opendraw/internal/distribution"
)

type delivery struct {
	Edition          string
	ArchiveSHA256    string
	ArchiveBytes     int64
	Files            inventory
	FilesSHA256      string
	ComponentsSHA256 map[string]string
	Signatures       map[string]signature
	UpdateManifest   string
}

const (
	lab        = "lab"
	nodeTree   = "57620d11d6cbb46d6a4c7ea7f27504cfa4a3f5d18fabd0c6a18e0e3195b9b7fa"
	pythonTree = "cfaebb4d1901287fcf3ff5726efef802db1cbed943054b05118b544ee37de6d1"
	xtbTree    = "18ee8c2236a321a5ab6f050ce342eb046951aea0ed15e3efa41636297b4bd493"
	xtbExe     = "OpenDraw-xTB/stage/bin/xtb.exe"
)

var publishers = map[string]string{
	"runtime/node.exe":          "OpenJS Foundation",
	"OpenDraw-3D/python.exe":    "Python Software Foundation",
	"OpenDraw-3D/python314.dll": "Python Software Foundation",
}

func (d *delivery) trees() error {
	d.ComponentsSHA256 = map[string]string{}
	for _, entry := range []struct {
		prefix   string
		want     int
		hash     string
		required bool
	}{
		{"runtime/", 2, nodeTree, d.Edition != "desktop"},
		{"OpenDraw-3D/", 2052, pythonTree, d.Edition == lab},
		{"OpenDraw-xTB/", 30, xtbTree, d.Edition == lab},
	} {
		files := inventory{}
		for k, f := range d.Files {
			if key, ok := strings.CutPrefix(k, entry.prefix); ok {
				files[key] = f
			}
		}
		if !entry.required && len(files) == 0 {
			continue
		}
		if !entry.required || len(files) != entry.want || files.digest() != entry.hash {
			return fmt.Errorf("unexpected contents in %s", entry.prefix)
		}
		d.ComponentsSHA256[entry.prefix] = entry.hash
	}
	return nil
}

// The lab ZIP wraps a desktop MCP inventory and two separately pinned trees.
// A signed MCP manifest in that folder covers only its original MCP files.
// No lab payload can pass the updater's edition or compressed size gate.
func (d *delivery) inventory(z *zip.Reader, version string, stable bool) error {
	var core zip.Reader
	edition := d.Edition
	folder := distribution.Folder(version, edition) + "/"
	if edition == lab {
		folder = "OpenDraw-" + version + "-lab/"
		edition = distribution.MCP
	}
	if len(z.File) > distribution.MaxFiles+1+2052+30 {
		return fmt.Errorf("too many ZIP entries")
	}
	d.Files = inventory{}
	var extra uint64
	var signed bool
	seen := map[string]bool{}
	for _, f := range z.File {
		name, ok := strings.CutPrefix(f.Name, folder)
		lower := strings.ToLower(name)
		if !ok || !fs.ValidPath(name) || strings.ContainsAny(name, "\\:\r\n\x00") || !f.Mode().IsRegular() || seen[lower] ||
			f.Flags&1 != 0 || f.UncompressedSize64 > distribution.MaxFile || (f.Method != zip.Store && f.Method != zip.Deflate) {
			return fmt.Errorf("invalid, duplicate or misnamed ZIP entry")
		}
		seen[lower] = true
		if d.Edition == lab && (strings.HasPrefix(name, "OpenDraw-3D/") || strings.HasPrefix(name, "OpenDraw-xTB/")) {
			extra += f.UncompressedSize64
			if extra > 256<<20 {
				return fmt.Errorf("oversized optional component tree")
			}
			r, e := f.Open()
			if e != nil {
				return e
			}
			size := int64(f.UncompressedSize64)
			hash, e := distribution.Hash(r, size)
			r.Close()
			if e != nil {
				return e
			}
			d.Files[name] = distribution.File{Name: name, Size: size, SHA256: hash}
			continue
		}
		if name == distribution.ManifestName {
			signed = true
		}
		// Preserve the entry's original reader. Only the virtual folder differs.
		copy := *f
		copy.Name = distribution.Folder(version, edition) + "/" + name
		core.File = append(core.File, &copy)
	}
	var key ed25519.PublicKey
	d.UpdateManifest = "absent"
	if signed || stable {
		key = distribution.PublicKey()
		if len(key) != ed25519.PublicKeySize {
			return fmt.Errorf("invalid release public key")
		}
	}
	pkg, err := distribution.Read(&core, version, edition, key)
	if err != nil {
		return fmt.Errorf("package inventory or Ed25519 manifest mismatch: %w", err)
	}
	list := pkg.Files
	if signed {
		list = pkg.Inventory()
		d.UpdateManifest = "verified-" + edition
	}
	for _, f := range list {
		d.Files[f.Name] = f
	}
	if len(d.Files) != len(z.File) {
		return fmt.Errorf("ZIP inventory not exhaustive")
	}
	d.FilesSHA256 = d.Files.digest()
	return d.trees()
}

func (d *delivery) archive(path, version string, stable bool) error {
	name := distribution.Asset(version, d.Edition)
	limit := distribution.ArchiveLimit(d.Edition)
	if d.Edition == lab {
		if stable {
			return fmt.Errorf("lab bundles are not an update channel")
		}
		name = "OpenDraw-" + version + "-lab-windows-x64.zip"
		limit = 256 << 20
	}
	if filepath.Base(path) != name {
		return fmt.Errorf("archive name must be %s", name)
	}
	f, n, err := locked(path, limit)
	if err != nil {
		return err
	}
	defer f.Close()
	h := sha256.New()
	if copied, e := io.Copy(h, io.NewSectionReader(f, 0, n)); e != nil || copied != n {
		return fmt.Errorf("cannot hash complete archive")
	}
	d.ArchiveSHA256 = fmt.Sprintf("%x", h.Sum(nil))
	d.ArchiveBytes = n
	z, err := zip.NewReader(f, n)
	if err != nil {
		return err
	}
	return d.inventory(z, version, stable)
}

func (d *delivery) sourceFiles(root string) error {
	required := []string{
		"LICENSE", "THIRD_PARTY_LICENSES.txt", "QUICKSTART.md", "docs/nmr.md", "docs/aqueous.md",
		"docs/naming-144-r22.md", "docs/orbitals.md", "docs/3d-runtime.md",
		"nmr/DATABASE-LICENSE.txt", "nmr/1H.json.gz", "nmr/13C.json.gz", "nmr/19F.json.gz",
		"nmr/31P.json.gz", "nmr/reference.json.gz", "nmr/solvents.json.gz", "nmr/environment-1H.json.gz",
		"nmr/environment-13C.json.gz", "nmr/spatial-1H.json.gz", "nmr/spatial-13C.json.gz",
	}
	if d.Edition != distribution.Desktop {
		required = append(required, "docs/MCP.md", "mcp/config.mjs", "mcp/server.mjs", "mcp/worker.mjs", "mcp/chemistry.mjs",
			"mcp/tools.mjs", "mcp/research.mjs", "python/opendraw.py", "python/example.py", "frontend/dist/js/package.json",
			"frontend/dist/lib/RDKit_minimal.js", "frontend/dist/lib/RDKit_minimal.wasm",
			"frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv", "frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv_metadata.json",
			"frontend/dist/lib/opsin/opsin.js", "frontend/dist/lib/opsin/opsin.dat", "frontend/dist/lib/opsin/package.json",
			"frontend/dist/models/aqueous.json.gz")
	}
	for _, name := range required {
		if _, ok := d.Files[name]; !ok {
			return fmt.Errorf("missing required file %s", name)
		}
	}
	for name, f := range d.Files {
		source := name
		switch {
		case strings.HasPrefix(name, "nmr/"):
			source = "frontend/dist/" + name
		case name == "LICENSE" || name == "THIRD_PARTY_LICENSES.txt" || strings.HasPrefix(name, "frontend/dist/") || strings.HasPrefix(name, "mcp/") || strings.HasPrefix(name, "python/"):
		default:
			continue
		}
		if err := checkedFile(filepath.Join(root, source), f, nil); err != nil {
			return fmt.Errorf("%s does not match selected source: %w", name, err)
		}
	}
	return nil
}

func (d *delivery) extracted(dir string, src sourceEvidence) error {
	d.Signatures = map[string]signature{}
	notices := map[string][]component{}
	for _, item := range src.Components {
		if _, ok := d.Files[item.Notice]; !ok {
			return fmt.Errorf("missing packaged notice for %s", item.ID)
		}
		notices[item.Notice] = append(notices[item.Notice], item)
	}
	return checkTree(dir, d.Files, func(name string, f *os.File) error {
		if group := notices[name]; len(group) > 0 {
			data, err := io.ReadAll(io.LimitReader(f, 4<<20))
			if err != nil || int64(len(data)) != d.Files[name].Size {
				return fmt.Errorf("cannot read complete notice")
			}
			for _, item := range group {
				if !bytes.Contains(data, []byte(item.Marker)) {
					return fmt.Errorf("missing notice for %s", item.ID)
				}
			}
		}
		publisher, runtime := publishers[name]
		if !runtime && name != "OpenDraw.exe" && name != xtbExe {
			return nil
		}
		if name == "OpenDraw.exe" {
			if err := checkVersion(f.Name(), src.Version, src.Build); err != nil {
				return err
			}
			if err := src.binary(f); err != nil {
				return err
			}
			section, err := rdata(f, d.Files[name].Size)
			if err != nil {
				return err
			}
			if err = section.frontend(src.frontend); err != nil {
				return err
			}
		}
		sig, err := authenticode(f)
		if err != nil {
			return err
		}
		d.Signatures[name] = sig
		if runtime && (sig.Status != "trusted-offline" || sig.Publisher != publisher || sig.VerifiedAsOfUTC == "") {
			return fmt.Errorf("unexpected signed runtime publisher or timestamp")
		}
		return nil
	})
}
