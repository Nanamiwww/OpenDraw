// Command windows-setup is the non-elevated file engine for the NSIS desktop
// installer. The launcher supplies only options, never a destination path.
package main

import (
	"archive/zip"
	"bytes"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"golang.org/x/sys/windows"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strings"
	"syscall"

	"opendraw/internal/distribution"
)

const (
	version     = "2.0.0"
	build       = "2301"
	product     = "OpenDraw " + version
	rootFolder  = version + "." + build
	uninstaller = "Remove OpenDraw.exe"
	shortcut    = product + ".lnk"
	archiveName = "OpenDraw-" + version + "-windows-x64.zip"
)

var listHash string // Pinned by build.ps1 for every installer and its uninstaller.
var conflict = errors.New("target already in use")
var errOffice = errors.New("Office integration still points to this copy")
var errReparse = errors.New("link or unexpected path type")
var safeName = regexp.MustCompile(`^[0-9A-Za-z._/-]+$`)
var reservedName = regexp.MustCompile(`(?i)^(?:aux|con|prn|nul|com[0-9]|lpt[0-9])(?:\.|$)`)
var validHash = regexp.MustCompile(`^[0-9a-f]{64}$`)

type entry struct {
	Name string `json:"name"`
	Size int64  `json:"size"`
	Hash string `json:"sha256"`
}
type catalog struct {
	Zip     string  `json:"zip"`
	Entries []entry `json:"entries"`
}

func hexBytes(b []byte) string { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }

func approved(p string) (catalog, error) {
	var cat catalog
	data, err := os.ReadFile(p)
	if err != nil {
		return cat, err
	}
	if !validHash.MatchString(listHash) || hexBytes(data) != listHash {
		return cat, errors.New("unexpected manifest")
	}
	if err = json.Unmarshal(data, &cat); err != nil {
		return cat, err
	}
	return cat, cat.validate()
}

func validPath(name string) bool {
	if len(name) > 175 || !safeName.MatchString(name) || !filepath.IsLocal(filepath.FromSlash(name)) ||
		strings.Contains(name, "\\") || strings.Contains(name, ":") {
		return false
	}
	for _, part := range strings.Split(name, "/") {
		if part == "" || strings.HasSuffix(part, ".") || strings.HasPrefix(part, ".") || reservedName.MatchString(part) {
			return false
		}
	}
	return true
}
func (cat catalog) validate() error {
	if !validHash.MatchString(cat.Zip) || len(cat.Entries) < 3 || len(cat.Entries) > 2048 {
		return errors.New("invalid desktop catalog")
	}
	seen := map[string]bool{}
	required := map[string]string{"opendraw.exe": "OpenDraw.exe", "opendraw-manual.html": "OpenDraw-Manual.html", "license": "LICENSE"}
	var total int64
	for _, e := range cat.Entries {
		key := strings.ToLower(e.Name)
		if !validPath(e.Name) || seen[key] || !validHash.MatchString(e.Hash) || e.Size < 0 || e.Size > 300<<20 {
			return errors.New("invalid file entry")
		}
		for _, prefix := range []string{"runtime/", "mcp/", "opendraw-3d/", "opendraw-xtb/"} {
			if strings.HasPrefix(key, prefix) {
				return errors.New("desktop package required")
			}
		}
		if key == strings.ToLower(distribution.ManifestName) && e.Name != distribution.ManifestName {
			return errors.New("invalid update record name")
		}
		if exact, ok := required[key]; ok && (e.Name != exact || e.Size == 0) {
			return errors.New("invalid required file")
		}
		seen[key] = true
		total += e.Size
	}
	if total > 500<<20 || !seen["opendraw.exe"] || !seen["opendraw-manual.html"] || !seen["license"] {
		return errors.New("missing desktop content")
	}
	return nil
}
func attrs(f os.FileInfo) (uint32, error) {
	stat, ok := f.Sys().(*syscall.Win32FileAttributeData)
	if !ok {
		return 0, errReparse
	}
	return stat.FileAttributes, nil
}
func plain(f os.FileInfo, dir bool) error {
	flags, err := attrs(f)
	if err != nil || flags&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 || dir != f.IsDir() || !dir && !f.Mode().IsRegular() {
		return errReparse
	}
	return nil
}

// Refuse reparse points, including existing parents. No shell expansion, drive
// relative paths or user-selectable external roots.
func checkedDir(dir string, create bool) error {
	dir = filepath.Clean(dir)
	vol := filepath.VolumeName(dir)
	if len(vol) != 2 || vol[1] != ':' || !filepath.IsAbs(dir) {
		return errReparse
	}
	here := vol + `\`
	for _, part := range strings.Split(strings.TrimPrefix(dir, here), `\`) {
		if part == "" {
			continue
		}
		here = filepath.Join(here, part)
		f, err := os.Lstat(here)
		if os.IsNotExist(err) && create {
			if err = os.Mkdir(here, 0700); err != nil && !os.IsExist(err) {
				return err
			}
			f, err = os.Lstat(here)
		}
		if err != nil {
			return err
		}
		if err = plain(f, true); err != nil {
			return err
		}
	}
	return nil
}
func absent(p string) error {
	if _, err := os.Lstat(p); os.IsNotExist(err) {
		return nil
	} else if err != nil {
		return err
	}
	return conflict
}
func fingerprint(r io.Reader) (string, error) {
	h := sha256.New()
	if _, err := io.Copy(h, r); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}
func verifyFile(p string, expected entry) error {
	if err := checkedDir(filepath.Dir(p), false); err != nil {
		return err
	}
	fi, err := os.Lstat(p)
	if err != nil {
		return err
	}
	if plain(fi, false) != nil || fi.Size() != expected.Size {
		return conflict
	}
	f, err := os.Open(p)
	if err != nil {
		return err
	}
	defer f.Close()
	actual, err := fingerprint(f)
	if err != nil {
		return err
	}
	if actual != expected.Hash {
		return conflict
	}
	return nil
}
func createMember(p string, src io.Reader, e entry) error {
	if err := checkedDir(filepath.Dir(p), true); err != nil {
		return err
	}
	dst, err := os.OpenFile(p, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	h := sha256.New()
	n, werr := io.Copy(io.MultiWriter(dst, h), io.LimitReader(src, e.Size+1))
	cerr := dst.Close()
	if werr != nil || cerr != nil || n != e.Size || hex.EncodeToString(h.Sum(nil)) != e.Hash {
		_ = os.Remove(p)
		return errors.New("file verification failed")
	}
	return nil
}
func copyMember(from, to string, limit int64) (entry, error) {
	var e entry
	if err := checkedDir(filepath.Dir(from), false); err != nil {
		return e, err
	}
	fi, err := os.Lstat(from)
	if err != nil || plain(fi, false) != nil || fi.Size() < 1 || fi.Size() > limit {
		return e, conflict
	}
	data, err := os.ReadFile(from)
	if err != nil {
		return e, err
	}
	e = entry{filepath.Base(to), int64(len(data)), hexBytes(data)}
	return e, createMember(to, bytes.NewReader(data), e)
}

// Versioned installations are upgraded with the next installer. Portable
// manifests authenticate the input but must never enable in-place updates.
func (cat catalog) installedEntries() []entry {
	entries := make([]entry, 0, len(cat.Entries))
	for _, e := range cat.Entries {
		if e.Name != distribution.ManifestName {
			entries = append(entries, e)
		}
	}
	return entries
}
func expand(p, dest string, cat catalog) error {
	return expandVerified(p, dest, cat, distribution.PublicKey())
}
func expandVerified(p, dest string, cat catalog, key ed25519.PublicKey) error {
	if err := cat.validate(); err != nil {
		return err
	}
	f, err := os.Open(p)
	if err != nil {
		return err
	}
	defer f.Close()
	fi, err := f.Stat()
	if err != nil {
		return err
	}
	sum, err := fingerprint(f)
	if err != nil || sum != cat.Zip {
		return errors.New("unexpected archive hash")
	}
	r, err := zip.NewReader(f, fi.Size())
	if err != nil {
		return err
	}
	if len(r.File) != len(cat.Entries) {
		return errors.New("archive inventory")
	}
	known := make(map[string]entry)
	for _, e := range cat.Entries {
		known["OpenDraw-"+version+"/"+e.Name] = e
	}
	if record, signed := known["OpenDraw-"+version+"/"+distribution.ManifestName]; signed {
		if len(key) != ed25519.PublicKeySize {
			return errors.New("missing update key")
		}
		verified, err := distribution.Read(r, version, distribution.Desktop, key)
		if err != nil {
			return fmt.Errorf("desktop update signature: %w", err)
		}
		if int64(len(verified.Signed)) != record.Size || hexBytes(verified.Signed) != record.Hash {
			return conflict
		}
	}
	for _, z := range r.File {
		e, ok := known[z.Name]
		delete(known, z.Name)
		if !ok || uint64(e.Size) != z.UncompressedSize64 || !z.Mode().IsRegular() || z.Flags&1 != 0 {
			return errors.New("unexpected archive member")
		}
		if e.Name == distribution.ManifestName {
			continue
		}
		in, err := z.Open()
		if err != nil {
			return err
		}
		err = createMember(filepath.Join(dest, filepath.FromSlash(e.Name)), in, e)
		closeErr := in.Close()
		if err != nil {
			return err
		}
		if closeErr != nil {
			return closeErr
		}
	}
	return nil
}
func moveNew(src, dst string) error {
	a, err := windows.UTF16PtrFromString(src)
	if err != nil {
		return err
	}
	b, err := windows.UTF16PtrFromString(dst)
	if err != nil {
		return err
	}
	return windows.MoveFile(a, b)
}

// Check access and sharing without requesting delete-on-close or changing a file.
func canRemove(p string) error {
	name, err := windows.UTF16PtrFromString(p)
	if err != nil {
		return err
	}
	h, err := windows.CreateFile(name, windows.DELETE, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE,
		nil, windows.OPEN_EXISTING, windows.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if err != nil {
		return err
	}
	return windows.CloseHandle(h)
}

func (cat catalog) checkLocks(base string) error {
	if err := canRemove(filepath.Join(base, uninstaller)); err != nil {
		return err
	}
	for _, e := range cat.installedEntries() {
		p := filepath.Join(base, filepath.FromSlash(e.Name))
		err := verifyFile(p, e)
		if os.IsNotExist(err) {
			continue
		}
		if e.Name != "OpenDraw.exe" && (errors.Is(err, conflict) || errors.Is(err, errReparse)) {
			continue
		}
		if err != nil {
			return err
		}
		if err = canRemove(p); err != nil {
			return err
		}
	}
	return nil
}

// Only the files in the embedded inventory are candidates for removal. Modified
// drawings, backups and other files stay in place. Directories must be empty.
func removeMembers(base string, entries []entry) (bool, error) {
	if err := checkedDir(base, false); err != nil {
		return false, err
	}
	preserved := false
	var dirs []string
	for _, e := range entries {
		p := filepath.Join(base, filepath.FromSlash(e.Name))
		if !validPath(e.Name) && e.Name != uninstaller {
			return false, conflict
		}
		for d := filepath.Dir(p); d != base; d = filepath.Dir(d) {
			if !strings.HasPrefix(d, base+`\`) {
				return false, errReparse
			}
			if !slices.Contains(dirs, d) {
				dirs = append(dirs, d)
			}
		}
		err := verifyFile(p, e)
		if os.IsNotExist(err) {
			continue
		}
		if errors.Is(err, conflict) || errors.Is(err, errReparse) {
			preserved = true
			continue
		}
		if err != nil {
			return preserved, err
		}
		if err = os.Remove(p); err != nil {
			return preserved, err
		}
	}
	sort.Slice(dirs, func(i, j int) bool { return len(dirs[i]) > len(dirs[j]) })
	for _, d := range dirs {
		if checkedDir(d, false) == nil {
			_ = os.Remove(d)
		}
	}
	return preserved, nil
}
func (cat catalog) verify(base string) error {
	if err := absent(filepath.Join(base, distribution.ManifestName)); err != nil {
		return err
	}
	for _, e := range cat.installedEntries() {
		if err := verifyFile(filepath.Join(base, e.Name), e); err != nil {
			return fmt.Errorf("verify payload: %w", err)
		}
	}
	return nil
}
