// Package distribution is shared by the offline publisher and the desktop.
// A release key authorizes a complete file inventory for one stable edition.
package distribution

import (
	"archive/zip"
	"bytes"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

const (
	ManifestName  = "OpenDraw.update.json"
	MaxManifest   = 256 << 10
	MaxArchive    = 144 << 20
	MaxMCPArchive = 176 << 20
	MaxUnpacked   = 320 << 20
	MaxFile       = 160 << 20
	MaxFiles      = 512
	domain        = "OpenDraw/Windows-x64/release/1\x00"
	Desktop       = "desktop"
	MCP           = "mcp"
)

var ErrInvalid = errors.New("invalid OpenDraw distribution")
var versionRE = regexp.MustCompile(`^(0|[1-9][0-9]{0,4})\.(0|[1-9][0-9]{0,4})\.(0|[1-9][0-9]{0,4})$`)
var hexRE = regexp.MustCompile(`^[a-f0-9]{64}$`)
var plain = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$`)
var common = regexp.MustCompile(`^(OpenDraw\.exe|OpenDraw-Manual\.html|nmr/((1H|13C|19F|31P|reference|solvents|(environment|spatial)-(1H|13C))\.json\.gz|DATABASE-LICENSE\.txt)|LICENSE|THIRD_PARTY_LICENSES\.txt|QUICKSTART\.md|[a-z0-9_-]+\.chemdoc|aspirin\.cdxml|esterification\.rsmi|reaction-worksheet\.rxn|lactic-acid-3d\.sdf|carbon-skeleton\.png|simulated-(abs|em|titration)\.tsv|docs/([a-zA-Z0-9_-]+\.md|(perspective-comparison|route-layout)\.png|(objects|rx-arrange|snap-reaction)\.webp)|third_party/inchi/InChI-1\.06-source\.zip)$`)
var extra = regexp.MustCompile(`^(runtime/(node\.exe|LICENSE-node\.txt)|mcp/[a-zA-Z0-9_-]+\.mjs|python/(opendraw|example)\.py|frontend/dist/(models/aqueous\.json\.gz|lib/cie1931/CIE_xyz_1931_2deg\.csv(_metadata\.json)?|lib/RDKit_minimal\.(js|wasm)|lib/opsin/(opsin\.(js|dat)|package\.json)|js/([a-zA-Z0-9_-]+\.js|package\.json)))$`)

// ArchiveLimit applies to the entire transport ZIP. Member and unpacked
// limits are independent of the edition and remain enforced by Read.
func ArchiveLimit(edition string) int64 {
	switch edition {
	case Desktop:
		return MaxArchive
	case MCP:
		return MaxMCPArchive
	default:
		return 0
	}
}

func Version(s string) bool {
	if !versionRE.MatchString(s) {
		return false
	}
	for _, p := range strings.Split(s, ".") {
		if n, _ := strconv.Atoi(p); n > 65535 {
			return false
		}
	}
	return true
}
func Newer(v, old string) bool {
	if !Version(v) || !Version(old) {
		return false
	}
	from := strings.Split(old, ".")
	for i, k := range strings.Split(v, ".") {
		a, _ := strconv.Atoi(k)
		b, _ := strconv.Atoi(from[i])
		if a != b {
			return a > b
		}
	}
	return false
}
func Folder(v, edition string) string {
	if edition == MCP {
		return "OpenDraw-" + v + "-mcp"
	}
	return "OpenDraw-" + v
}
func Asset(v, edition string) string { return Folder(v, edition) + "-windows-x64.zip" }
func ValidDigest(s string) bool      { return hexRE.MatchString(s) }

type File struct {
	Name   string `json:"name"`
	Size   int64  `json:"size"`
	SHA256 string `json:"sha256"`
}
type Manifest struct {
	Format  int    `json:"format"`
	Version string `json:"version"`
	Edition string `json:"edition"`
	Files   []File `json:"files"`
}
type envelope struct {
	Payload   []byte `json:"payload"`
	Signature []byte `json:"signature"`
}

func (m Manifest) Valid() bool {
	if m.Format != 1 || !Version(m.Version) || (m.Edition != MCP && m.Edition != Desktop) || len(m.Files) > MaxFiles {
		return false
	}
	seen := make(map[string]bool)
	var sum int64
	for _, f := range m.Files {
		k := strings.ToLower(f.Name)
		if seen[k] || f.Size < 1 || f.Size > MaxFile || !ValidDigest(f.SHA256) || !allowed(f.Name, m.Edition) {
			return false
		}
		seen[k] = true
		sum += f.Size
	}
	if sum > MaxUnpacked || !seen["opendraw.exe"] || !seen["license"] || !seen["opendraw-manual.html"] {
		return false
	}
	if m.Edition == MCP {
		for _, key := range []string{"runtime/node.exe", "runtime/license-node.txt", "mcp/server.mjs", "mcp/worker.mjs", "frontend/dist/lib/rdkit_minimal.wasm"} {
			if !seen[key] {
				return false
			}
		}
	}
	return true
}
func allowed(s, edition string) bool {
	if len(s) > 180 || !filepath.IsLocal(s) || !(common.MatchString(s) || edition == MCP && extra.MatchString(s)) {
		return false
	}
	for _, component := range strings.Split(s, "/") {
		if !plain.MatchString(component) || strings.HasSuffix(component, ".") || strings.Contains(component, "..") {
			return false
		}
		base, _, _ := strings.Cut(strings.ToLower(component), ".")
		switch base {
		case "aux", "con", "prn", "nul", "com0", "lpt0":
			return false
		}
		if len(base) == 4 && (strings.HasPrefix(base, "com") || strings.HasPrefix(base, "lpt")) && base[3] >= '1' && base[3] <= '9' {
			return false
		}
	}
	return true
}
func encode(m Manifest) ([]byte, error) {
	if !m.Valid() {
		return nil, ErrInvalid
	}
	return json.Marshal(m)
}
func (m Manifest) Sign(key ed25519.PrivateKey) ([]byte, error) {
	raw, e := encode(m)
	if e != nil || len(key) != ed25519.PrivateKeySize {
		return nil, ErrInvalid
	}
	return json.Marshal(envelope{raw, ed25519.Sign(key, append([]byte(domain), raw...))})
}

// Requiring the same canonical encoding forbids unknown and duplicate fields.
func Verify(data []byte, key ed25519.PublicKey) (Manifest, error) {
	var env envelope
	var m Manifest
	if len(data) > MaxManifest || len(key) != ed25519.PublicKeySize || json.Unmarshal(data, &env) != nil ||
		!ed25519.Verify(key, append([]byte(domain), env.Payload...), env.Signature) || json.Unmarshal(env.Payload, &m) != nil {
		return Manifest{}, ErrInvalid
	}
	raw, e := encode(m)
	expect, _ := json.Marshal(env)
	if e != nil || !bytes.Equal(env.Payload, raw) || !bytes.Equal(expect, data) {
		return Manifest{}, ErrInvalid
	}
	return m, nil
}
func Hash(r io.Reader, size int64) (string, error) {
	digest, err := hashWithReadError(r, size)
	if err != nil {
		return "", ErrInvalid
	}
	return digest, nil
}

// Keep the original read error only inside the local installation transaction
// so Windows sharing and range-lock conflicts can be retried. Public package
// and network callers still receive ErrInvalid for any unreadable input.
func hashWithReadError(r io.Reader, size int64) (string, error) {
	return boundedHash(r, size, MaxFile)
}

func boundedHash(r io.Reader, size, limit int64) (string, error) {
	if size < 0 || size > limit {
		return "", ErrInvalid
	}
	h := sha256.New()
	n, e := io.Copy(h, io.LimitReader(r, size+1))
	if e != nil {
		return "", e
	}
	if n != size {
		return "", ErrInvalid
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

type Package struct {
	Manifest
	Signed  []byte
	Entries map[string]*zip.File
}

// Read checks every ZIP entry including on-disk names, sizes, flags and
// hashes. Only the publisher may read an unsigned, locally built archive.
func Read(z *zip.Reader, version, edition string, key ed25519.PublicKey) (*Package, error) {
	if !Version(version) || len(z.File) > MaxFiles+1 {
		return nil, ErrInvalid
	}
	dir := Folder(version, edition) + "/"
	p := &Package{Manifest: Manifest{Format: 1, Version: version, Edition: edition}, Entries: map[string]*zip.File{}}
	var sum uint64
	for _, item := range z.File {
		name, ok := strings.CutPrefix(item.Name, dir)
		if !ok || p.Entries[name] != nil || !item.Mode().IsRegular() || item.Flags&1 != 0 || item.UncompressedSize64 > MaxFile ||
			(item.Method != zip.Store && item.Method != zip.Deflate) {
			return nil, ErrInvalid
		}
		sum += item.UncompressedSize64
		if sum > MaxUnpacked+MaxManifest {
			return nil, ErrInvalid
		}
		p.Entries[name] = item
		if name == ManifestName {
			if key == nil || item.UncompressedSize64 > MaxManifest {
				return nil, ErrInvalid
			}
			r, e := item.Open()
			if e != nil {
				return nil, ErrInvalid
			}
			p.Signed, e = io.ReadAll(io.LimitReader(r, MaxManifest+1))
			r.Close()
			if e != nil {
				return nil, ErrInvalid
			}
			continue
		}
		if !allowed(name, edition) {
			return nil, ErrInvalid
		}
		size := int64(item.UncompressedSize64)
		r, e := item.Open()
		if e != nil {
			return nil, ErrInvalid
		}
		digest, e := Hash(r, size)
		r.Close()
		if e != nil {
			return nil, ErrInvalid
		}
		p.Files = append(p.Files, File{name, size, digest})
	}
	slices.SortFunc(p.Files, func(a, b File) int { return strings.Compare(a.Name, b.Name) })
	if !p.Valid() {
		return nil, ErrInvalid
	}
	if key != nil {
		m, e := Verify(p.Signed, key)
		if e != nil || m.Version != version || m.Edition != edition || !slices.Equal(m.Files, p.Files) {
			return nil, ErrInvalid
		}
	}
	return p, nil
}
func (p *Package) Inventory() []File {
	return append(slices.Clone(p.Files), File{ManifestName, int64(len(p.Signed)), fmt.Sprintf("%x", sha256.Sum256(p.Signed))})
}
