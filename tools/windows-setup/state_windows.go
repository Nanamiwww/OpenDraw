package main

import (
	"errors"
	"fmt"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

const (
	arp      = `Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenDraw.Desktop.` + rootFolder
	progID   = "OpenDraw.ChemDoc." + rootFolder
	prog     = `Software\Classes\` + progID
	openWith = `Software\Classes\.chemdoc\OpenWithProgids`
)

type setting struct{ path, name, value string }
type settings interface {
	read(string, string) (string, bool, error)
	add(setting) error
	erase(setting) error
	office(string) (bool, error)
}
type userSettings struct{ user, machine registry.Key }

func activeUser() userSettings { return userSettings{registry.CURRENT_USER, registry.LOCAL_MACHINE} }

func (w userSettings) read(path, name string) (string, bool, error) {
	k, err := registry.OpenKey(w.user, path, registry.QUERY_VALUE)
	if errors.Is(err, registry.ErrNotExist) {
		return "", false, nil
	}
	if err != nil {
		return "", false, err
	}
	defer k.Close()
	s, _, err := k.GetStringValue(name)
	if errors.Is(err, registry.ErrNotExist) {
		return "", false, nil
	}
	return s, err == nil, err
}
func (w userSettings) add(v setting) error {
	k, _, err := registry.CreateKey(w.user, v.path, registry.SET_VALUE|registry.QUERY_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	if _, ok, err := w.read(v.path, v.name); err != nil {
		return err
	} else if ok {
		return conflict
	}
	return k.SetStringValue(v.name, v.value)
}
func (w userSettings) erase(v setting) error {
	// Never delete a value that now points at another installation.
	s, ok, err := w.read(v.path, v.name)
	if err != nil || !ok || s != v.value {
		return err
	}
	k, err := registry.OpenKey(w.user, v.path, registry.SET_VALUE|registry.QUERY_VALUE)
	if err != nil {
		return err
	}
	err = k.DeleteValue(v.name)
	k.Close()
	if err != nil {
		return err
	}
	if v.path == arp || v.path == prog || strings.HasPrefix(v.path, prog+`\`) {
		for key := v.path; key == arp || key == prog || strings.HasPrefix(key, prog+`\`); key = filepath.Dir(key) {
			sub, err := registry.OpenKey(w.user, key, registry.READ)
			if err != nil {
				break
			}
			info, err := sub.Stat()
			sub.Close()
			if err != nil || info.ValueCount != 0 || info.SubKeyCount != 0 {
				break
			}
			if registry.DeleteKey(w.user, key) != nil {
				break
			}
		}
	}
	return nil
}
func (w userSettings) office(exe string) (bool, error) {
	const server = `Software\Classes\CLSID\{0911C262-1067-4445-A7C3-AEFE5FA43A4F}\LocalServer32`
	for _, root := range []registry.Key{w.user, w.machine} {
		for _, view := range []uint32{registry.WOW64_64KEY, registry.WOW64_32KEY} {
			k, err := registry.OpenKey(root, server, registry.QUERY_VALUE|view)
			if errors.Is(err, registry.ErrNotExist) {
				continue
			}
			if err != nil {
				return false, err
			}
			defer k.Close()
			for _, name := range []string{"ServerExecutable", ""} {
				val, kind, err := k.GetStringValue(name)
				if errors.Is(err, registry.ErrNotExist) {
					continue
				}
				if err != nil {
					return false, err
				}
				if kind == registry.EXPAND_SZ {
					val, err = registry.ExpandString(val)
					if err != nil {
						return false, err
					}
				}
				if strings.Contains(strings.ToLower(val), strings.ToLower(exe)) {
					return true, nil
				}
			}
		}
	}
	return false, nil
}

type locations struct{ base, menu, desktop string }

func systemPaths() (locations, error) {
	var paths locations
	get := func(id *windows.KNOWNFOLDERID) (string, error) { return windows.KnownFolderPath(id, 0x4000) }
	local, err := get(windows.FOLDERID_LocalAppData)
	if err != nil {
		return paths, err
	}
	paths.base = filepath.Join(local, "Programs", "OpenDraw", rootFolder)
	paths.menu, err = get(windows.FOLDERID_Programs)
	if err != nil {
		return paths, err
	}
	paths.desktop, err = get(windows.FOLDERID_Desktop)
	return paths, err
}

type session struct {
	paths  locations
	cfg    settings
	source string
	cat    catalog
}
type options struct{ Menu, Desktop, OpenWith bool }

func (s session) association() []setting {
	exe := filepath.Join(s.paths.base, "OpenDraw.exe")
	return []setting{
		{prog, "", "OpenDraw Document"},
		{prog + `\DefaultIcon`, "", `"` + exe + `",0`},
		{prog + `\shell\open\command`, "", `"` + exe + `" "%1"`},
		{openWith, progID, ""},
	}
}
func (s session) product(remove entry) []setting {
	p := s.paths.base
	return []setting{
		{arp, "DisplayName", product + " (x64)"},
		{arp, "DisplayVersion", version + "." + build},
		{arp, "Publisher", "OpenDraw contributors"},
		{arp, "DisplayIcon", `"` + filepath.Join(p, "OpenDraw.exe") + `",0`},
		{arp, "URLInfoAbout", "https://github.com/Nanamiwww/OpenDraw"},
		{arp, "InstallLocation", p},
		{arp, "ProductInventory", listHash},
		{arp, "RemovalSHA256", remove.Hash},
		{arp, "RemovalSize", strconv.FormatInt(remove.Size, 10)},
		{arp, "UninstallString", `"` + filepath.Join(p, uninstaller) + `"`},
	}
}
func (s session) existing(name string) (string, error) {
	x, ok, err := s.cfg.read(arp, name)
	if err != nil {
		return "", err
	}
	if !ok {
		return "", conflict
	}
	return x, nil
}
func (s session) links() map[string]string {
	return map[string]string{"StartMenu": filepath.Join(s.paths.menu, shortcut), "Desktop": filepath.Join(s.paths.desktop, shortcut)}
}
func (o options) bits() string {
	v := []byte("000")
	for i, enabled := range []bool{o.Menu, o.Desktop, o.OpenWith} {
		if enabled {
			v[i] = '1'
		}
	}
	return string(v)
}
func pathHash(path string) string { return hexBytes([]byte(strings.ToLower(filepath.Clean(path)))) }

// Decline stale data even for options which were not requested. Only the
// choices committed by this installation can authorize later cleanup.
func (s session) checkRegistration(o options) error {
	fields := append(s.product(entry{}), setting{arp, "StartMenu", ""}, setting{arp, "Desktop", ""}, setting{arp, "ChemDoc", ""}, setting{arp, "InstallChoices", ""})
	if o.OpenWith {
		fields = append(fields, s.association()...)
	}
	for _, v := range fields {
		if _, exists, err := s.cfg.read(v.path, v.name); err != nil {
			return err
		} else if exists {
			return conflict
		}
	}
	return nil
}

func (s session) install(o options) (err error) {
	target := s.paths.base
	parent := filepath.Dir(target)
	if err = checkedDir(parent, true); err != nil {
		return err
	}
	if err = absent(target); err != nil {
		return err
	}
	if e := s.checkRegistration(o); e != nil {
		return e
	}
	stage, e := os.MkdirTemp(parent, ".OpenDraw-stage-")
	if e != nil {
		return e
	}
	var wrote []setting
	links := map[string]entry{}
	rollback := true
	entries := s.cat.installedEntries()
	defer func() {
		if !rollback {
			return
		}
		for i := len(wrote) - 1; i >= 0; i-- {
			_ = s.cfg.erase(wrote[i])
		}
		for path, node := range links {
			if verifyFile(path, node) == nil {
				_ = os.Remove(path)
			}
		}
		if checkedDir(stage, false) == nil {
			_, _ = removeMembers(stage, entries)
			_ = os.Remove(stage)
		}
	}()
	if err = expand(filepath.Join(s.source, archiveName), stage, s.cat); err != nil {
		return err
	}
	remove, e := copyMember(filepath.Join(s.source, uninstaller), filepath.Join(stage, uninstaller), 5<<20)
	if e != nil {
		return e
	}
	entries = append(entries, remove)
	if err = s.cat.verify(stage); err != nil {
		return err
	}
	if err = moveNew(stage, target); err != nil {
		return err
	}
	stage = target
	prefs := append(s.product(remove), setting{arp, "InstallChoices", o.bits()})
	if o.OpenWith {
		prefs = append(prefs, setting{arp, "ChemDoc", "1"})
		prefs = append(prefs, s.association()...)
	}
	for name, p := range s.links() {
		if name == "StartMenu" && !o.Menu || name == "Desktop" && !o.Desktop {
			continue
		}
		if err = checkedDir(filepath.Dir(p), false); err != nil {
			return err
		}
		link, e := copyMember(filepath.Join(s.source, "OpenDraw.lnk"), p, 128<<10)
		if e != nil {
			return e
		}
		links[p] = link
		prefs = append(prefs, setting{arp, name, link.Hash + ":" + strconv.FormatInt(link.Size, 10) + ":" + pathHash(p)})
	}
	for _, v := range prefs {
		if err = s.cfg.add(v); err != nil {
			return fmt.Errorf("register: %w", err)
		}
		wrote = append(wrote, v)
	}
	rollback = false
	return nil
}
func (s session) remove() (preserved bool, err error) {
	base := s.paths.base
	if err = checkedDir(base, false); err != nil {
		return
	}
	exe := filepath.Join(base, "OpenDraw.exe")
	if ok, e := s.cfg.office(exe); e != nil {
		return false, e
	} else if ok {
		return false, errOffice
	}
	dig, e := s.existing("RemovalSHA256")
	if e != nil || !validHash.MatchString(dig) {
		return false, conflict
	}
	size, e := s.existing("RemovalSize")
	if e != nil {
		return false, e
	}
	length, e := strconv.ParseInt(size, 10, 64)
	if e != nil || length <= 0 || length > 5<<20 {
		return false, conflict
	}
	remove := entry{uninstaller, length, dig}
	productSettings := s.product(remove)
	for _, v := range productSettings {
		if v.name == "InstallLocation" || v.name == "ProductInventory" || v.name == "UninstallString" {
			actual, e := s.existing(v.name)
			if e != nil || actual != v.value {
				return false, conflict
			}
		}
	}
	if err = verifyFile(filepath.Join(base, uninstaller), remove); err != nil {
		return
	}
	choices, e := s.existing("InstallChoices")
	if e != nil || len(choices) != 3 || strings.Trim(choices, "01") != "" {
		return false, conflict
	}
	productSettings = append(productSettings, setting{arp, "InstallChoices", choices})
	// Never use a stored path as a deletion target. Match the original known
	// folder and the file's digest before touching the current link.
	links := map[string]entry{}
	for name, p := range s.links() {
		if (name == "StartMenu" && choices[0] != '1') || (name == "Desktop" && choices[1] != '1') {
			continue
		}
		meta, e := s.existing(name)
		if e != nil {
			return false, e
		}
		digest, rest, ok := strings.Cut(meta, ":")
		str, location, hasPath := strings.Cut(rest, ":")
		n, e := strconv.ParseInt(str, 10, 64)
		if !ok || !hasPath || e != nil || n < 1 || n > 128<<10 || !validHash.MatchString(digest) || !validHash.MatchString(location) {
			return false, conflict
		}
		productSettings = append(productSettings, setting{arp, name, meta})
		if location != pathHash(p) {
			preserved = true
			continue
		}
		link := entry{shortcut, n, digest}
		if e = verifyFile(p, link); e == nil {
			if e = canRemove(p); e != nil {
				return false, e
			}
			links[p] = link
		} else if errors.Is(e, conflict) || errors.Is(e, errReparse) {
			preserved = true
		} else if !os.IsNotExist(e) {
			return false, e
		}
	}
	if choices[2] == '1' {
		v, e := s.existing("ChemDoc")
		if e != nil || v != "1" {
			return false, conflict
		}
		productSettings = append(productSettings, setting{arp, "ChemDoc", v})
		association := s.association()
		// Read every entry before changing files. Never tear down a handler
		// taken over by a newer installation.
		owns := true
		for _, a := range association {
			val, found, err := s.cfg.read(a.path, a.name)
			if err != nil {
				return false, err
			}
			if found && val != a.value {
				owns = false
			}
		}
		if owns {
			for i := len(association) - 1; i >= 0; i-- {
				productSettings = append(productSettings, association[i])
			}
		} else {
			preserved = true
		}
	}
	if err = s.cat.checkLocks(base); err != nil {
		return
	}
	// Fail first on a running program or a newer owner. A retry may find that
	// the previous attempt already removed the EXE before hitting a locked file.
	for _, node := range s.cat.Entries {
		if node.Name != "OpenDraw.exe" {
			continue
		}
		if e = verifyFile(exe, node); e == nil {
			if err = os.Remove(exe); err != nil {
				return
			}
		} else if !os.IsNotExist(e) {
			return false, e
		}
	}
	kept, e := removeMembers(base, s.cat.installedEntries())
	if e != nil {
		return preserved, e
	}
	preserved = preserved || kept
	for p, link := range links {
		if e = verifyFile(p, link); e == nil {
			if err = os.Remove(p); err != nil {
				return
			}
		} else if !os.IsNotExist(e) {
			preserved = true
		}
	}
	// Only drop the removal tool after its registration has been retired.
	// If a write fails restore the owned values so another run can finish.
	var erased []setting
	defer func() {
		if err == nil {
			return
		}
		for i := len(erased) - 1; i >= 0; i-- {
			v := erased[i]
			if e := s.cfg.add(v); e != nil && !errors.Is(e, conflict) {
				err = errors.Join(err, e)
			}
		}
	}()
	for _, v := range productSettings {
		value, exists, e := s.cfg.read(v.path, v.name)
		if e != nil {
			return preserved, e
		}
		if !exists || value != v.value {
			continue
		}
		if err = s.cfg.erase(v); err != nil {
			return
		}
		erased = append(erased, v)
	}
	if err = verifyFile(filepath.Join(base, uninstaller), remove); err != nil {
		return
	}
	if err = os.Remove(filepath.Join(base, uninstaller)); err != nil {
		return
	}
	if os.Remove(base) != nil {
		preserved = true
	}
	return
}
