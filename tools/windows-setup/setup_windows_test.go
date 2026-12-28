package main

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

func requireOK(t *testing.T, e error) {
	t.Helper()
	if e != nil {
		t.Fatal(e)
	}
}
func privateStore(t *testing.T) registry.Key {
	t.Helper()
	name := filepath.Join(t.TempDir(), "empty.hiv")
	if _, e := os.Stat(name); !os.IsNotExist(e) {
		t.Fatal("new file required")
	}
	u, e := windows.UTF16PtrFromString(name)
	requireOK(t, e)
	var k registry.Key
	proc := windows.NewLazySystemDLL("advapi32.dll").NewProc("RegLoadAppKeyW")
	requireOK(t, proc.Find())
	rc, _, _ := proc.Call(uintptr(unsafe.Pointer(u)), uintptr(unsafe.Pointer(&k)), registry.ALL_ACCESS, 1, 0)
	if rc != 0 || k == 0 || k == registry.CURRENT_USER || k == registry.LOCAL_MACHINE || k == registry.CLASSES_ROOT {
		t.Fatalf("private hive error %d", rc)
	}
	t.Cleanup(func() {
		if e := k.Close(); e != nil {
			t.Error(e)
		}
	})
	if keys, e := k.ReadSubKeyNames(-1); e != nil || len(keys) > 0 {
		t.Fatal("nonempty private hive")
	}
	return k
}
func smallSession(t *testing.T) session {
	t.Helper()
	root := filepath.Join(t.TempDir(), "炭素 数据")
	p := locations{filepath.Join(root, "Programs", "OpenDraw", rootFolder), filepath.Join(root, "Start"), filepath.Join(root, "Desktop")}
	src := filepath.Join(root, "payload")
	for _, v := range []string{p.desktop, p.menu, src} {
		requireOK(t, os.MkdirAll(v, 0700))
	}
	s := session{cfg: probeStore{}, source: src, paths: p}
	var z bytes.Buffer
	pack := zip.NewWriter(&z)
	for _, n := range []string{"LICENSE", "OpenDraw.exe", "OpenDraw-Manual.html", "aspirin.chemdoc", "docs/guide.md", "models/parameters.bin"} {
		b := []byte("OpenDraw test fixture: " + n)
		part, err := pack.Create("OpenDraw-" + version + "/" + n)
		requireOK(t, err)
		_, err = part.Write(b)
		requireOK(t, err)
		s.cat.Entries = append(s.cat.Entries, entry{n, int64(len(b)), hexBytes(b)})
	}
	requireOK(t, pack.Close())
	s.cat.Zip = hexBytes(z.Bytes())
	requireOK(t, os.WriteFile(filepath.Join(src, archiveName), z.Bytes(), 0600))
	for _, v := range []string{uninstaller, "OpenDraw.lnk"} {
		requireOK(t, os.WriteFile(filepath.Join(src, v), []byte("data only, not launched"), 0600))
	}
	raw, e := json.Marshal(s.cat)
	requireOK(t, e)
	listHash = hexBytes(raw)
	requireOK(t, os.WriteFile(filepath.Join(src, "files.json"), raw, 0600))
	return s
}
func wantText(t *testing.T, p, expected string) {
	t.Helper()
	b, e := os.ReadFile(p)
	requireOK(t, e)
	if string(b) != expected {
		t.Fatalf("unexpected change to %s", filepath.Base(p))
	}
}
func TestAllOptions(t *testing.T) {
	for n := 0; n < 8; n++ {
		s := smallSession(t)
		o := options{n&1 != 0, n&2 != 0, n&4 != 0}
		requireOK(t, s.install(o))
		requireOK(t, s.cat.verify(s.paths.base))
		for k, p := range s.links() {
			ok := o.Menu
			if k == "Desktop" {
				ok = o.Desktop
			}
			if (absent(p) != nil) != ok {
				t.Fatal(n, k)
			}
		}
		if _, present, _ := s.cfg.read(openWith, progID); present != o.OpenWith {
			t.Fatal(n, "OpenWith")
		}
		if !errors.Is(s.install(o), conflict) {
			t.Fatal("existing copy must be protected")
		}
		kept, e := s.remove()
		requireOK(t, e)
		if kept || len(s.cfg.(probeStore)) != 0 || absent(s.paths.base) != nil {
			t.Fatal("uninstall left a fixture", n)
		}
	}
}
func TestPrivateWindowsRegistration(t *testing.T) {
	s := smallSession(t)
	w := userSettings{privateStore(t), privateStore(t)}
	s.cfg = w
	foreign := setting{openWith, "AnotherProgram", "keep"}
	requireOK(t, w.add(foreign))
	requireOK(t, s.install(options{true, true, true}))
	for _, v := range s.association() {
		value, ok, err := w.read(v.path, v.name)
		requireOK(t, err)
		if !ok || v.value != value {
			t.Fatal("missing association")
		}
	}
	if _, present, _ := w.read(`Software\Classes\.chemdoc`, ""); present {
		t.Fatal("claimed default association")
	}
	ole := setting{`Software\Classes\CLSID\{0911C262-1067-4445-A7C3-AEFE5FA43A4F}\LocalServer32`, "", `"` + filepath.Join(s.paths.base, "OpenDraw.exe") + `" -Embedding`}
	requireOK(t, w.add(ole))
	if _, e := s.remove(); !errors.Is(e, errOffice) {
		t.Fatalf("Office must be protected: %v", e)
	}
	requireOK(t, s.cat.verify(s.paths.base))
	requireOK(t, w.erase(ole))
	keep := filepath.Join(s.paths.base, "aspirin.chemdoc")
	note := filepath.Join(s.paths.base, "notes.txt")
	for _, p := range []string{keep, note, s.links()["Desktop"]} {
		requireOK(t, os.WriteFile(p, []byte("preserve"), 0600))
	}
	kept, err := s.remove()
	requireOK(t, err)
	if !kept {
		t.Fatal("changed files were not reported")
	}
	for _, p := range []string{keep, note, s.links()["Desktop"]} {
		wantText(t, p, "preserve")
	}
	for _, v := range append(s.association(), setting{arp, "UninstallString", ""}) {
		if _, ok, e := w.read(v.path, v.name); e != nil || ok {
			t.Fatal("owned key remains", v, e)
		}
	}
	if val, ok, e := w.read(openWith, "AnotherProgram"); e != nil || !ok || val != "keep" {
		t.Fatal("other association lost", e)
	}
	if names, e := w.machine.ReadSubKeyNames(-1); e != nil || len(names) != 0 {
		t.Fatal("machine hive modified")
	}
}
func TestNoOverwriteOrPartialRegistration(t *testing.T) {
	for _, collision := range []string{"program", "link", "command", "entry", "uninstall"} {
		t.Run(collision, func(t *testing.T) {
			s := smallSession(t)
			var sentinel string
			var key setting
			switch collision {
			case "program":
				requireOK(t, os.MkdirAll(s.paths.base, 0700))
				sentinel = filepath.Join(s.paths.base, "user.txt")
			case "link":
				sentinel = s.links()["Desktop"]
			case "command":
				key = s.association()[2]
			case "entry":
				key = setting{arp, "Publisher", ""}
			case "uninstall":
				key = setting{arp, "UninstallString", ""}
			}
			if sentinel != "" {
				requireOK(t, os.WriteFile(sentinel, []byte("existing"), 0600))
			} else {
				key.value = "other"
				requireOK(t, s.cfg.add(key))
			}
			if s.install(options{true, true, true}) == nil {
				t.Fatal("collision allowed")
			}
			if sentinel != "" {
				wantText(t, sentinel, "existing")
			} else if got, ok, e := s.cfg.read(key.path, key.name); e != nil || !ok || got != "other" {
				t.Fatal("existing registration lost")
			}
			if collision != "program" {
				requireOK(t, absent(s.paths.base))
			}
			requireOK(t, absent(s.links()["StartMenu"]))
			if n := len(s.cfg.(probeStore)); (sentinel == "" && n != 1) || (sentinel != "" && n != 0) {
				t.Fatal("partial registration")
			}
		})
	}
}
func TestNewOwnerSurvives(t *testing.T) {
	s := smallSession(t)
	requireOK(t, s.install(options{true, true, true}))
	key := s.association()[2]
	v := s.cfg.(probeStore)
	v[id(key.path, key.name)] = "other owner"
	_, e := s.remove()
	requireOK(t, e)
	if v[id(key.path, key.name)] != "other owner" {
		t.Fatal("changed open handler deleted")
	}
	if _, ok := v[id(openWith, progID)]; !ok {
		t.Fatal("changed association deleted")
	}
}
func TestUnexpectedPayload(t *testing.T) {
	for _, n := range []string{"..", "a/../b", "aux.txt", "a.", "a:alt", "/a", "a/b/", "a//b", "a\\c", ".hidden", "CON", "d:/file", "../outside"} {
		if validPath(n) {
			t.Fatal("unexpected name", n)
		}
	}
	s := smallSession(t)
	manifest := filepath.Join(s.source, "files.json")
	_, e := approved(manifest)
	requireOK(t, e)
	requireOK(t, os.WriteFile(manifest, []byte("{}"), 0600))
	if _, e = approved(manifest); e == nil {
		t.Fatal("changed manifest accepted")
	}
	orig := s.cat.Entries[0]
	s.cat.Entries[0].Hash = strings.Repeat("0", 64)
	if s.install(options{}) == nil {
		t.Fatal("changed member accepted")
	}
	requireOK(t, absent(s.paths.base))
	s.cat.Entries[0] = orig
	s.cat.Zip = strings.Repeat("0", 64)
	if s.install(options{}) == nil {
		t.Fatal("changed archive accepted")
	}
	requireOK(t, absent(s.paths.base))
	s.cat.Entries = append(s.cat.Entries, entry{"license", 1, orig.Hash})
	if s.cat.validate() == nil {
		t.Fatal("case collision")
	}
}
func TestEditedProgramOrRemovalTool(t *testing.T) {
	for _, name := range []string{"OpenDraw.exe", uninstaller} {
		s := smallSession(t)
		requireOK(t, s.install(options{}))
		p := filepath.Join(s.paths.base, name)
		requireOK(t, os.WriteFile(p, []byte("different build"), 0600))
		if _, e := s.remove(); e == nil {
			t.Fatal("unexpected removal", name)
		}
		wantText(t, p, "different build")
		if _, e := s.existing("UninstallString"); e != nil {
			t.Fatal("lost uninstall key")
		}
	}
}
func TestEmbeddedVerification(t *testing.T) { s := smallSession(t); requireOK(t, check(s)) }
