package main

import (
	"archive/zip"
	"bytes"
	"crypto/ed25519"
	"crypto/rand"
	"errors"
	"strconv"
	"strings"

	"opendraw/internal/distribution"
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/windows"
)

type flakySettings struct {
	settings
	block string
}

func (s *flakySettings) erase(row setting) error {
	if s.block == row.name && row.path == arp {
		return os.ErrPermission
	}
	return s.settings.erase(row)
}

func TestRetryRegistrationFailure(t *testing.T) {
	for _, field := range []string{"DisplayVersion", "RemovalSize", "UninstallString", "Desktop"} {
		t.Run(field, func(t *testing.T) {
			s := smallSession(t)
			cfg := &flakySettings{s.cfg, field}
			s.cfg = cfg
			requireOK(t, s.install(options{true, true, true}))
			if _, err := s.remove(); !errors.Is(err, os.ErrPermission) {
				t.Fatalf("expected write failure, got %v", err)
			}
			if _, err := os.Stat(filepath.Join(s.paths.base, uninstaller)); err != nil {
				t.Fatal("lost removal tool")
			}
			for _, key := range []string{"UninstallString", "RemovalSize", "RemovalSHA256", "InstallLocation", "ProductInventory"} {
				if _, err := s.existing(key); err != nil {
					t.Fatal("lost retry key", key)
				}
			}
			cfg.block = ""
			_, err := s.remove()
			requireOK(t, err)
			requireOK(t, absent(s.paths.base))
			if len(cfg.settings.(probeStore)) != 0 {
				t.Fatal("registry residue after retry")
			}
		})
	}
}

func TestLockedFileLeavesWorkingCopy(t *testing.T) {
	for _, rel := range []string{"OpenDraw.exe", "docs/guide.md", uninstaller} {
		t.Run(rel, func(t *testing.T) {
			s := smallSession(t)
			requireOK(t, s.install(options{true, true, true}))
			file, err := windows.UTF16PtrFromString(filepath.Join(s.paths.base, rel))
			requireOK(t, err)
			lock, err := windows.CreateFile(file, windows.GENERIC_READ, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
			requireOK(t, err)
			_, err = s.remove()
			requireOK(t, windows.CloseHandle(lock))
			if err == nil {
				t.Fatal("locked file not reported")
			}
			requireOK(t, s.cat.verify(s.paths.base))
			if _, err := s.existing("UninstallString"); err != nil {
				t.Fatal("lost retry key")
			}
			_, err = s.remove()
			requireOK(t, err)
			requireOK(t, absent(s.paths.base))
		})
	}
}

func TestCatalogCasing(t *testing.T) {
	s := smallSession(t)
	for i, e := range s.cat.Entries {
		if e.Name == "OpenDraw.exe" {
			s.cat.Entries[i].Name = "opendraw.exe"
		}
	}
	if s.cat.validate() == nil {
		t.Fatal("required executable must use its canonical name")
	}
}

func TestStaleOptOutMetadataNeverClaimed(t *testing.T) {
	for _, field := range []string{"ChemDoc", "StartMenu", "Desktop", "InstallChoices", "RemovalSize", "Publisher"} {
		t.Run(field, func(t *testing.T) {
			s := smallSession(t)
			target := s.links()["Desktop"]
			old := []byte("preexisting user file")
			requireOK(t, os.WriteFile(target, old, 0600))
			value := "1"
			if field == "Desktop" {
				value = hexBytes(old) + ":" + strconv.Itoa(len(old)) + ":" + pathHash(target)
			}
			original := setting{arp, field, value}
			requireOK(t, s.cfg.add(original))
			for _, entry := range s.association() {
				requireOK(t, s.cfg.add(entry))
			}
			if err := s.install(options{}); !errors.Is(err, conflict) {
				t.Fatal("stale installation value accepted", err)
			}
			requireOK(t, absent(s.paths.base))
			wantText(t, target, string(old))
			for _, v := range append(s.association(), original) {
				if cur, yes, err := s.cfg.read(v.path, v.name); err != nil || !yes || cur != v.value {
					t.Fatal("preexisting data lost", v.name)
				}
			}
		})
	}
}

func TestUnselectedOptionsStayForeign(t *testing.T) {
	s := smallSession(t)
	requireOK(t, s.install(options{}))
	path := s.links()["Desktop"]
	old := []byte("extra user file")
	requireOK(t, os.WriteFile(path, old, 0600))
	entries := append(s.association(), setting{arp, "ChemDoc", "1"}, setting{arp, "Desktop", hexBytes(old) + ":" + strconv.Itoa(len(old)) + ":" + pathHash(path)})
	for _, v := range entries {
		requireOK(t, s.cfg.add(v))
	}
	_, err := s.remove()
	requireOK(t, err)
	wantText(t, path, string(old))
	for _, v := range entries {
		if cur, yes, err := s.cfg.read(v.path, v.name); err != nil || !yes || cur != v.value {
			t.Fatal("unowned data lost")
		}
	}
}
func TestLinkLockAndMove(t *testing.T) {
	for _, location := range []string{"Desktop", "StartMenu"} {
		t.Run(location, func(t *testing.T) {
			s := smallSession(t)
			requireOK(t, s.install(options{true, true, true}))
			p := s.links()[location]
			u, err := windows.UTF16PtrFromString(p)
			requireOK(t, err)
			h, err := windows.CreateFile(u, windows.GENERIC_READ, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
			requireOK(t, err)
			_, err = s.remove()
			requireOK(t, windows.CloseHandle(h))
			if err == nil {
				t.Fatal("lock ignored")
			}
			requireOK(t, s.cat.verify(s.paths.base))
			original, err := os.ReadFile(p)
			requireOK(t, err)
			if location == "Desktop" {
				s.paths.desktop = t.TempDir()
			} else {
				s.paths.menu = t.TempDir()
			}
			next := s.links()[location]
			requireOK(t, os.WriteFile(next, original, 0600))
			kept, err := s.remove()
			requireOK(t, err)
			if !kept {
				t.Fatal("shortcut left in place without notice")
			}
			wantText(t, p, string(original))
			wantText(t, next, string(original))
		})
	}
}

// Exercise the same manifest verification using an ephemeral testing key.
// No production signing key or signed package is needed.
func TestInstalledCopyHasNoPortableUpdateRecord(t *testing.T) {
	key, private, err := ed25519.GenerateKey(rand.Reader)
	requireOK(t, err)
	m := distribution.Manifest{Format: 1, Edition: distribution.Desktop, Version: version}
	var b bytes.Buffer
	pack := zip.NewWriter(&b)
	var cat catalog
	add := func(n string, data []byte) {
		w, err := pack.Create("OpenDraw-" + version + "/" + n)
		requireOK(t, err)
		_, err = w.Write(data)
		requireOK(t, err)
		cat.Entries = append(cat.Entries, entry{n, int64(len(data)), hexBytes(data)})
	}
	for _, n := range []string{"LICENSE", "OpenDraw-Manual.html", "OpenDraw.exe"} {
		body := []byte("fixture " + n)
		add(n, body)
		m.Files = append(m.Files, distribution.File{Name: n, Size: int64(len(body)), SHA256: hexBytes(body)})
	}
	signed, err := m.Sign(private)
	requireOK(t, err)
	add(distribution.ManifestName, signed)
	requireOK(t, pack.Close())
	cat.Zip = hexBytes(b.Bytes())
	file := filepath.Join(t.TempDir(), archiveName)
	requireOK(t, os.WriteFile(file, b.Bytes(), 0600))
	wrong := t.TempDir()
	if err = expand(file, wrong, cat); err == nil {
		t.Fatal("wrong signing identity accepted")
	}
	if entries, err := os.ReadDir(wrong); err != nil || len(entries) != 0 {
		t.Fatal("wrote files for an unverified package")
	}
	stage := t.TempDir()
	requireOK(t, expandVerified(file, stage, cat, key))
	requireOK(t, cat.verify(stage))
	update := filepath.Join(stage, distribution.ManifestName)
	requireOK(t, absent(update))
	if _, err = distribution.Local(stage, version, key, false); err == nil {
		t.Fatal("installed editor can update in-place")
	}
	requireOK(t, os.WriteFile(update, signed, 0600))
	if _, err = distribution.Local(stage, version, key, true); err != nil {
		t.Fatal("invalid signed test fixture", err)
	}
	_, err = removeMembers(stage, cat.installedEntries())
	requireOK(t, err)
	wantText(t, update, string(signed))
	cat.Entries[len(cat.Entries)-1].Name = strings.ToLower(distribution.ManifestName)
	if cat.validate() == nil {
		t.Fatal("noncanonical update record")
	}
}
