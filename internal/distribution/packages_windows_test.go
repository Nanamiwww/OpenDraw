package distribution

import (
	"archive/zip"
	"crypto/ed25519"
	"crypto/rand"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

// Optional end-to-end test of the release payloads. Both inputs are read
// only. The unsigned 1.0.43 release did not have an updater. For the disk
// transaction only we add manifests under a fresh, disposable test key to
// both copies, after verifying the actual signed candidate with PublicKey.
// The copies retain each original ZIP member (including the EXEs) verbatim.
func TestPackageTransaction(t *testing.T) {
	older, releases := os.Getenv("OPENDRAW_RELEASE_CASE_143"), os.Getenv("OPENDRAW_RELEASE_CASE_DIR")
	if older == "" && releases == "" {
		t.Skip("requires previous and current release ZIPs")
	}
	if older == "" || releases == "" {
		t.Fatal("both release locations are required")
	}
	const from = "1.0.43"
	const to = "1.0.44"
	for _, edition := range []string{Desktop, MCP} {
		t.Run(edition, func(t *testing.T) {
			if edition == MCP {
				requireTemporaryRestartManager(t)
			}
			source := "OpenDraw-windows-x64.zip"
			if edition == MCP {
				source = "OpenDraw-mcp-windows-x64.zip"
			}
			before, e := zip.OpenReader(filepath.Join(older, source))
			must(t, e)
			defer before.Close()
			old, e := Read(&before.Reader, from, edition, nil)
			must(t, e)
			current, e := zip.OpenReader(filepath.Join(releases, Asset(to, edition)))
			must(t, e)
			defer current.Close()
			next, e := Read(&current.Reader, to, edition, PublicKey())
			must(t, e)
			pub, testKey, e := ed25519.GenerateKey(rand.Reader)
			must(t, e)
			work, dir := filepath.Clean(t.TempDir()), filepath.Clean(t.TempDir())
			copyForTest := func(p *Package) *Pending {
				f, e := os.CreateTemp(work, "test-*.zip")
				must(t, e)
				z := zip.NewWriter(f)
				for _, item := range p.Files {
					must(t, z.Copy(p.Entries[item.Name]))
				}
				w, e := z.Create(Folder(p.Version, p.Edition) + "/" + ManifestName)
				must(t, e)
				m, e := p.Manifest.Sign(testKey)
				must(t, e)
				_, e = w.Write(m)
				must(t, e)
				must(t, z.Close())
				size, e := f.Seek(0, 1)
				must(t, e)
				_, e = f.Seek(0, 0)
				must(t, e)
				sum, e := Hash(f, size)
				must(t, e)
				res := &Pending{File: f, Size: size, Version: p.Version, Edition: p.Edition, Digest: "sha256:" + sum}
				t.Cleanup(res.Close)
				return res
			}
			setup, e := copyForTest(old).Inspect(pub)
			must(t, e)
			locks := pins{}
			e = setup.extract(dir, locks)
			locks.close()
			must(t, e)
			user := map[string]string{"notes/research.chemdoc": "example only", "docs/my-notes.md": "private", "custom.txt": "unmanaged"}
			put(t, dir, user)
			target := copyForTest(next)
			// Do not accept updates authenticated by a different installation.
			if err := target.Install(dir, from, PublicKey()); !errors.Is(err, ErrInvalid) {
				t.Fatal(err)
			}
			_, e = Local(dir, from, pub, true)
			must(t, e)
			check(t, dir, user)
			// Refuse to replace a file that is in use, even after verification.
			release, e := Hold(filepath.Join(dir, "OpenDraw.exe"))
			must(t, e)
			e = target.Install(dir, from, pub)
			release()
			if !errors.Is(e, ErrBusy) {
				t.Fatalf("expected busy: %v", e)
			}
			_, e = Local(dir, from, pub, true)
			must(t, e)
			must(t, target.Install(dir, from, pub))
			installed, e := Local(dir, to, pub, true)
			must(t, e)
			check(t, dir, user)
			if !slices.Equal(installed.Files, next.Files) {
				t.Fatal("installed files differ from the signed release")
			}
			var backups int
			files, e := os.ReadDir(dir)
			must(t, e)
			for _, entry := range files {
				if strings.HasPrefix(entry.Name(), ".OpenDraw-stage-") {
					t.Fatal("leftover staging folder")
				}
				if strings.HasPrefix(entry.Name(), "OpenDraw-backup-") {
					backups++
					b, e := Local(filepath.Join(dir, entry.Name()), from, pub, true)
					must(t, e)
					if !slices.Equal(b.Files, old.Files) {
						t.Fatal("backup differs from earlier distribution")
					}
				}
			}
			if backups != 1 {
				t.Fatal("expected exactly one backup")
			}
			if err := target.Install(dir, to, pub); !errors.Is(err, ErrInvalid) {
				t.Fatal("replay")
			}
			t.Logf("signed files %d, previous files %d, backup and user files intact", len(next.Files), len(old.Files))
		})
	}
}
