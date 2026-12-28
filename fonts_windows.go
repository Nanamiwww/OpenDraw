//go:build windows

package main

import (
	"path/filepath"
	"strings"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

func localFontRoot(path string) string {
	vol := filepath.VolumeName(path)
	if len(vol) != 2 || vol[1] != ':' || !filepath.IsAbs(path) {
		return ""
	}
	p, err := windows.UTF16PtrFromString(vol + `\`)
	if err != nil || windows.GetDriveType(p) != windows.DRIVE_FIXED {
		return ""
	}
	return filepath.Clean(path)
}

// A registry value can name a leaf in an approved local font directory.
// Never resolve it against the working directory or open an arbitrary path
// to determine whether it is a font. Rebuild from the known folder spelling.
func registeredFontPath(raw, system, user string, perUser bool) string {
	if raw == "" || len(raw) > maxHostPathBytes || strings.ContainsAny(raw, "\x00\r\n") {
		return ""
	}
	switch strings.ToLower(filepath.Ext(raw)) {
	case ".ttf", ".ttc", ".otf":
	default:
		return ""
	}
	for _, part := range strings.FieldsFunc(raw, func(r rune) bool { return r == '/' || r == '\\' }) {
		if part == "." || part == ".." {
			return ""
		}
	}
	leaf := filepath.Base(raw)
	base, _, _ := strings.Cut(leaf, ".")
	if !filepath.IsLocal(leaf) || !filepath.IsLocal(strings.TrimRight(base, " ")) || strings.ContainsAny(leaf, `:*?"<>|`) {
		return ""
	}
	if !filepath.IsAbs(raw) {
		if leaf != raw {
			return ""
		}
		if perUser && user != "" {
			return filepath.Join(user, leaf)
		}
		if system != "" {
			return filepath.Join(system, leaf)
		}
		return ""
	}
	p := absoluteFilePath(raw)
	if p == "" || len(filepath.VolumeName(p)) != 2 {
		return ""
	}
	dir := filepath.Dir(p)
	if system != "" && strings.EqualFold(dir, system) {
		return filepath.Join(system, leaf)
	}
	if perUser && user != "" && strings.EqualFold(dir, user) {
		return filepath.Join(user, leaf)
	}
	return ""
}

// installedFonts reads Windows' list: fonts of the computer, then those this
// user installed. Each is restricted to a known local font directory.
func installedFonts() []fontEntry {
	dir, err := windows.KnownFolderPath(windows.FOLDERID_Fonts, 0)
	if err != nil {
		if root, e := windows.GetWindowsDirectory(); e == nil {
			dir = filepath.Join(root, "Fonts")
		}
	}
	dir = localFontRoot(dir)
	user := ""
	if root, err := windows.KnownFolderPath(windows.FOLDERID_LocalAppData, 0); err == nil {
		user = localFontRoot(filepath.Join(root, "Microsoft", "Windows", "Fonts"))
	}
	var out []fontEntry
	for _, root := range []registry.Key{registry.LOCAL_MACHINE, registry.CURRENT_USER} {
		k, err := registry.OpenKey(root, `SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts`, registry.QUERY_VALUE|registry.WOW64_64KEY)
		if err != nil {
			continue
		}
		names, _ := k.ReadValueNames(-1)
		for _, name := range names {
			p, _, err := k.GetStringValue(name)
			if err != nil || p == "" {
				continue
			}
			if path := registeredFontPath(p, dir, user, root == registry.CURRENT_USER); path != "" {
				out = append(out, fontEntry{name, path})
			}
		}
		k.Close()
	}
	return out
}
