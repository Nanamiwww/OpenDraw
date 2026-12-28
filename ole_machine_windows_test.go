//go:build windows

package main

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// Keep registration tests in memory. No registry key, file ACL, or token
// is changed, and no installed application is activated.
func TestRegistrationScopeRequiresIdentityAndExplicitConsent(t *testing.T) {
	for _, tc := range []struct {
		machine, elevated, desktop, protected, want bool
	}{
		{false, false, false, false, true},
		{false, true, true, false, true},
		{false, true, false, true, false},
		{true, false, true, true, false},
		{true, true, false, true, false},
		{true, true, true, false, false},
		{true, true, true, true, true},
	} {
		checked, released := false, false
		unpin, err := authorizeRegistration(tc.machine, tc.elevated, func() bool { return tc.desktop }, func() (func(), error) {
			checked = true
			if !tc.protected {
				return nil, os.ErrPermission
			}
			return func() { released = true }, nil
		})
		if (err == nil) != tc.want || (unpin != nil) != tc.want || checked != (tc.machine && tc.elevated && tc.desktop) {
			t.Fatalf("scope %+v: %v", tc, err)
		}
		if unpin != nil {
			unpin()
		}
		if released != (tc.machine && tc.want) {
			t.Fatal("pin lifetime", tc)
		}
	}
}

func TestRegistrationConservativeACL(t *testing.T) {
	for _, tc := range []struct {
		sddl           string
		ancestor, want bool
	}{
		{"O:BAD:(A;;FA;;;SY)(A;;FA;;;BA)(A;;FRFX;;;BU)", false, true},
		{"O:SYD:(A;OICIIO;GA;;;CO)(A;;FA;;;BA)", false, true},
		{"O:BAD:(A;;0x00000004;;;AU)(A;;FA;;;BA)", true, true},
		{"O:BAD:(A;;0x00000004;;;AU)(A;;FA;;;BA)", false, false},
		{"O:BAD:(A;;0x00000040;;;AU)(A;;FA;;;BA)", true, false},
		{"O:BAD:(A;;WD;;;WD)", true, false},
		{"O:BAD:(A;;GW;;;S-1-5-21-111-222-333-2011)", false, false},
		{"O:BAD:(A;;GA;;;BU)", false, false},
		{"O:BUD:(A;;FA;;;BA)", false, false},
		{"O:BA", false, false},
		{"D:(A;;FA;;;BA)", false, false},
	} {
		sd, err := windows.SecurityDescriptorFromString(tc.sddl)
		if err != nil {
			t.Fatalf("SDDL %s: %v", tc.sddl, err)
		}
		if got := protectedRegistrationACL(sd, tc.ancestor); got != tc.want {
			t.Errorf("SDDL %s ancestor %v got %v", tc.sddl, tc.ancestor, got)
		}
	}
	for _, s := range []string{"relative.exe", `\\server\share\app.exe`, `C:\folder\..\app.exe`, `C:\app.exe:other.exe`} {
		if release, err := pinMachineProgram(s); err == nil {
			release()
			t.Fatal("accepted noncanonical program")
		}
	}
}

func TestRegistrationElevationEvidence(t *testing.T) {
	for _, tc := range []struct {
		rid                     uint32
		known, elevated         bool
		typ                     uint32
		knownType, always, self bool
	}{
		{0x2000, true, false, 1, true, false, false},
		{0x2100, true, false, 1, true, false, false},
		{0x3000, true, true, 1, true, true, false},
		{0x3000, true, true, 2, true, false, true},
		{0x3000, true, false, 1, true, false, true},
		{0x3000, true, true, 1, false, false, true},
		{0, false, true, 1, true, false, true},
		{0x2100, true, true, 1, true, false, true},
	} {
		a, s := registrationTokenState(tc.rid, tc.known, tc.elevated, tc.typ, tc.knownType)
		if a != tc.always || s != tc.self {
			t.Fatalf("unexpected scope %+v: %v %v", tc, a, s)
		}
	}
	if !registrationUAC(1, registry.DWORD, nil) || !registrationUAC(0, 0, registry.ErrNotExist) ||
		registrationUAC(0, registry.DWORD, nil) || registrationUAC(2, registry.DWORD, nil) ||
		registrationUAC(1, registry.QWORD, nil) || registrationUAC(1, registry.DWORD, windows.ERROR_ACCESS_DENIED) {
		t.Fatal("ambiguous machine scope")
	}
}

func TestRegistrationLocationReadOnlyControl(t *testing.T) {
	dir, err := windows.GetSystemDirectory()
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "notepad.exe")
	if _, err = os.Stat(path); err != nil {
		t.Skip("system reference binary unavailable")
	}
	// Hardened images and managed desktops can legitimately deny pinning
	// or use non-standard system ACLs. This is an observation, not authority.
	release, err := pinMachineProgram(path)
	if err != nil {
		t.Log("reference installation does not meet conservative policy", err)
		return
	}
	release()
	t.Log("system directory control met the pin and ACL checks")
}

func TestRegistrationServerCommandAndRedirect(t *testing.T) {
	for _, bad := range []string{
		`C:\Program Files\OpenDraw.exe`, `"C:\data\OpenDraw.exe`, `"C:\data\OpenDraw.exe"-Embedding`,
		`"C:\data\OpenDraw.exe" -Embedding -extra`, `"C:\data\OpenDraw.exe" a`, `OpenDraw.exe`,
		`C:\a.exe\other.bat`, `C:\a\..\OpenDraw.exe`, `C:\a.exe:arg.exe`,
	} {
		if got := serverPath(bad); got != "" {
			t.Errorf("accepted %q as %q", bad, got)
		}
	}
	const program = `C:\v.exe\My Program\OpenDraw.exe`
	const command = `"C:\v.exe\My Program\OpenDraw.exe" -Embedding`
	if got := serverPath(command); got != program {
		t.Fatal(got)
	}
	if got := serverPath(`C:\v.exe\OpenDraw.exe`); got != `C:\v.exe\OpenDraw.exe` {
		t.Fatal(got)
	}
	for _, test := range []struct {
		redirect, executable string
		fail, want           error
	}{
		{"", "", nil, nil}, {"", program, nil, nil}, {"{other}", "", nil, errOLERedirected},
		{"", `C:\other.exe`, nil, errOLERedirected}, {"", "", windows.ERROR_ACCESS_DENIED, windows.ERROR_ACCESS_DENIED},
	} {
		path, err := checkedServerValues(func(key, name string) (string, error) {
			if key == "TreatAs" {
				return test.redirect, test.fail
			}
			if name == "ServerExecutable" {
				return test.executable, nil
			}
			return command, nil
		})
		if !errors.Is(err, test.want) || test.want == nil && path != program || test.want != nil && path != "" {
			t.Fatalf("classification %q %v", path, err)
		}
	}
}

func TestRegistrationSnapshotPreflightIsAtomic(t *testing.T) {
	for _, bad := range []string{"a\x00b", "\xff"} {
		s := hiveSnapshot{"user": {Name: "Root", Keys: []*regTree{{Name: "Child", Values: []regValue{{Name: bad}}}}}}
		written := false
		step := func(snapshot hiveSnapshot) hiveChange {
			return hiveChange{Read: func() (hiveSnapshot, error) { return snapshot, nil }, Change: func() error { written = true; return nil }}
		}
		if err := changeHives([]hiveChange{step(hiveSnapshot{}), step(s)}); err == nil || written {
			t.Fatal("snapshot accepted or first hive touched")
		}
		if err := restoreSnapshot(s, func() (hiveSnapshot, error) { return nil, nil }, func() error { written = true; return nil }, func(hiveSnapshot) error { written = true; return nil }); err == nil || written {
			t.Fatal("invalid rollback touched destination")
		}
	}
}
