package main

import (
	"errors"
	"golang.org/x/sys/windows"
	"os"
	"path/filepath"
	"strings"
)

// The packaged self-check uses only its ephemeral NSIS directory and this store.
// It never opens the real Windows user registry or starts the editor.
type probeStore map[string]string

func id(p, n string) string                                 { return strings.ToLower(p + "\x00" + n) }
func (v probeStore) read(p, n string) (string, bool, error) { s, ok := v[id(p, n)]; return s, ok, nil }
func (v probeStore) add(r setting) error {
	if _, ok := v[id(r.path, r.name)]; ok {
		return conflict
	}
	v[id(r.path, r.name)] = r.value
	return nil
}
func (v probeStore) erase(r setting) error {
	if x, ok := v[id(r.path, r.name)]; ok && x == r.value {
		delete(v, id(r.path, r.name))
	}
	return nil
}
func (probeStore) office(string) (bool, error) { return false, nil }

func check(s session) error {
	test, err := os.MkdirTemp(s.source, "check-")
	if err != nil {
		return err
	}
	store := probeStore{}
	s.cfg = store
	s.paths = locations{filepath.Join(test, "OpenDraw", rootFolder), filepath.Join(test, "Menu"), filepath.Join(test, "Desktop")}
	for _, p := range []string{s.paths.menu, s.paths.desktop} {
		if err = os.Mkdir(p, 0700); err != nil {
			return err
		}
	}
	if err = s.install(options{true, true, true}); err != nil {
		return err
	}
	if err = s.cat.verify(s.paths.base); err != nil {
		return err
	}
	if len(store) < 16 {
		return conflict
	}
	if val, ok, _ := store.read(prog+`\shell\open\command`, ""); !ok || !strings.Contains(val, s.paths.base) {
		return conflict
	}
	for _, p := range s.links() {
		if _, err = os.Stat(p); err != nil {
			return err
		}
	}
	if err = s.install(options{}); !errors.Is(err, conflict) {
		return conflict
	}
	extra := filepath.Join(s.paths.base, "example-user.chemdoc")
	if err = os.WriteFile(extra, []byte("OpenDraw test"), 0600); err != nil {
		return err
	}
	kept, err := s.remove()
	if err != nil {
		return err
	}
	if !kept || len(store) > 0 {
		return conflict
	}
	if body, e := os.ReadFile(extra); e != nil || string(body) != "OpenDraw test" {
		return conflict
	}
	for _, p := range []string{extra, s.paths.base, filepath.Dir(s.paths.base), s.paths.menu, s.paths.desktop, test} {
		if err = os.Remove(p); err != nil {
			return err
		}
	}
	return nil
}

func run() int {
	exe, err := os.Executable()
	if err != nil {
		return 12
	}
	src := filepath.Dir(exe)
	if err = checkedDir(src, false); err != nil {
		return 12
	}
	cat, err := approved(filepath.Join(src, "files.json"))
	if err != nil {
		return 13
	}
	s := session{cat: cat, source: src}
	if len(os.Args) != 2 {
		return 14
	}
	arg := os.Args[1]
	if arg == "verify" {
		if check(s) != nil {
			return 15
		}
		return 0
	}
	if windows.GetCurrentProcessToken().IsElevated() {
		return 16
	}
	paths, err := systemPaths()
	if err != nil {
		return 17
	}
	s.cfg = activeUser()
	s.paths = paths
	saved := false
	switch {
	case arg == "remove":
		saved, err = s.remove()
	case strings.HasPrefix(arg, "install-") && len(arg) == 11 && strings.Trim(arg[8:], "01") == "":
		err = s.install(options{arg[8] == '1', arg[9] == '1', arg[10] == '1'})
	default:
		return 14
	}
	if errors.Is(err, errOffice) {
		return 18
	}
	if errors.Is(err, conflict) || errors.Is(err, os.ErrExist) {
		return 19
	}
	if err != nil {
		return 20
	}
	windows.NewLazySystemDLL("shell32.dll").NewProc("SHChangeNotify").Call(0x08000000, 0, 0, 0)
	if saved {
		return 21
	}
	return 0
}
func main() { os.Exit(run()) }
