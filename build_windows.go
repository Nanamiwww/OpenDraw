package main

import (
	"crypto/sha256"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/sys/windows"
)

// Unnumbered builds share the same old file version. Identify only the
// exact baseline that has been round-tripped, never guess from the path.
const audited144SHA = "e25f4d29c9e9a2b058ed7f06a6a9945a5c5320d877e739f5295cdb6d1e559c53"

func localProgram(path string) bool {
	drive := filepath.VolumeName(path)
	if len(drive) != 2 || !filepath.IsAbs(path) || !strings.EqualFold(filepath.Ext(path), ".exe") {
		return false
	}
	volume, e := windows.UTF16PtrFromString(drive + "\\")
	if e != nil || windows.GetDriveType(volume) != windows.DRIVE_FIXED {
		return false
	}
	// Do not follow a directory junction or network redirection.
	for current := filepath.Clean(path); len(current) > 3; current = filepath.Dir(current) {
		name, e := windows.UTF16PtrFromString(current)
		if e != nil {
			return false
		}
		attr, e := windows.GetFileAttributes(name)
		if e != nil || attr&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
			return false
		}
	}
	return true
}

func legacyBuild(path, version string) string {
	const expectedSize = 78436352
	if version != "1.0.44" || !localProgram(path) {
		return ""
	}
	f, e := os.Open(path)
	if e != nil {
		return ""
	}
	defer f.Close()
	info, e := f.Stat()
	if e != nil || !info.Mode().IsRegular() || info.Size() != expectedSize {
		return ""
	}
	h := sha256.New()
	if n, e := io.Copy(h, io.LimitReader(f, expectedSize+1)); e == nil && n == expectedSize && fmt.Sprintf("%x", h.Sum(nil)) == audited144SHA {
		return audited144SHA[:8]
	}
	return ""
}

func officeBindings(st OleState) []OfficeBinding {
	if !st.Supported {
		return nil
	}
	var result []OfficeBinding
	known := map[string]OfficeBinding{}
	for _, bits := range []int{64, 32} {
		e := oleEffective(st.Regs, bits)
		b := OfficeBinding{Bits: bits}
		switch {
		case st.ReadError != "":
			b.Status = "unknown"
		case e == nil:
			b.Status = "none"
		case e.Missing:
			b.Status = "missing"
		case e.Incomplete:
			b.Status = "incomplete"
		case e.Current:
			b.Status = "current"
			b.Version = fmt.Sprintf("%s.%d", AppVersion, AppBuild)
		default:
			key := strings.ToLower(e.Path)
			if previous, ok := known[key]; ok {
				b = previous
				b.Bits = bits
			} else {
				b.Status = "other"
				if localProgram(e.Path) {
					b.Version = fileVersion(e.Path)
					b.LegacyBuild = legacyBuild(e.Path, b.Version)
				}
				known[key] = b
			}
		}
		result = append(result, b)
	}
	return result
}
