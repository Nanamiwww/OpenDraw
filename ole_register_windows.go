//go:build windows

package main

// Registering OpenDraw as the program that edits "OpenDraw 结构式" objects:
// for the current Windows user (HKCU – no administrator rights needed), in
// both registry views, so 32-bit and 64-bit Office find it. This user's
// registration comes before one for all users (HKLM) in the merged view.
//
// OpenDraw 1.0.12–1.0.13 also wrote HKLM wherever every program ran with
// administrator rights, on the theory that Office would ignore HKCU there.
// A machine with UAC off (built-in Administrator) showed COM starting the
// program HKCU names, so HKLM is written only where that is untested and
// harmless: every program with full rights and UAC on (MachineToo). A
// registration for all users – stale, or pointing at a folder the user can
// change, which is unsafe with split tokens – can be removed
// (oleRemoveMachine; Windows asks for the rights). Whether a double-click
// really opens this program, only the probe shows (oleCheck): the registry
// as read here is the setting, not proof.

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

var (
	advapi2             = windows.NewLazySystemDLL("advapi32.dll")
	procRegDeleteTreeW  = advapi2.NewProc("RegDeleteTreeW")
	procRegDeleteKeyExW = advapi2.NewProc("RegDeleteKeyExW")
)

const classesRoot = `Software\Classes\`

var (
	regViews = []uint32{registry.WOW64_64KEY, registry.WOW64_32KEY}
	regBits  = []int{64, 32}
	// this user's registrations, then those for all users
	oleHives = []struct {
		key     registry.Key
		machine bool
	}{{registry.CURRENT_USER, false}, {registry.LOCAL_MACHINE, true}}
)

// registeredPath reads the program registered in one hive and view ("" if none).
func registeredPath(root registry.Key, view uint32) string {
	p, _ := registeredPathChecked(root, view)
	return p
}

func registeredPathChecked(root registry.Key, view uint32) (string, error) {
	k, err := registry.OpenKey(root, classesRoot+`CLSID\`+oleCLSID+`\LocalServer32`, registry.QUERY_VALUE|view)
	if err != nil {
		return "", registrationReadError(err)
	}
	defer k.Close()
	v, typ, err := k.GetStringValue("")
	if err != nil {
		return "", registrationReadError(err)
	}
	if strings.TrimSpace(v) == "" {
		return "", nil
	}
	if typ == registry.EXPAND_SZ {
		v, err = registry.ExpandString(v)
		if err != nil {
			return "", err
		}
	}
	return serverPath(v), nil
}

func registrationReadError(err error) error {
	if errors.Is(err, registry.ErrNotExist) || errors.Is(err, windows.ERROR_PATH_NOT_FOUND) {
		return nil
	}
	return err
}

// progIDComplete: the name Office inserts objects by points at our class.
func progIDComplete(root registry.Key) bool {
	ok, _ := progIDCompleteChecked(root)
	return ok
}

func progIDCompleteChecked(root registry.Key) (bool, error) {
	k, err := registry.OpenKey(root, classesRoot+oleProgID+`\CLSID`, registry.QUERY_VALUE)
	if err != nil {
		return false, registrationReadError(err)
	}
	defer k.Close()
	cls, _, err := k.GetStringValue("")
	if err != nil {
		return false, registrationReadError(err)
	}
	return strings.EqualFold(cls, oleCLSID), nil
}

func oleStatus() OleState {
	st := OleState{Supported: true}
	st.Elevated, st.AdminSelf = adminState()
	st.MachineToo = st.Elevated && luaEnabled()
	st.OtherUser = st.AdminSelf && !sameUserAsDesktop()
	exe, _ := os.Executable()
	for _, h := range oleHives {
		complete, err := progIDCompleteChecked(h.key)
		if err != nil {
			st.ReadError += fmt.Sprintf("%s ProgID: %v\n", map[bool]string{true: "HKLM", false: "HKCU"}[h.machine], err)
		}
		for i, view := range regViews {
			p, err := registeredPathChecked(h.key, view)
			if err != nil {
				st.ReadError += fmt.Sprintf("%s %d 位: %v\n", map[bool]string{true: "HKLM", false: "HKCU"}[h.machine], regBits[i], err)
			}
			if p == "" {
				continue
			}
			r := OleReg{Machine: h.machine, Bits: regBits[i], Path: p, Incomplete: !complete}
			r.Current = exe != "" && samePath(exe, p)
			if _, err := os.Stat(p); err != nil {
				r.Missing = true
			}
			st.Regs = append(st.Regs, r)
		}
	}
	oleSummarize(&st)
	if st.ReadError != "" {
		st.Current = false
	}
	return st
}

func samePath(a, b string) bool {
	ca, cb := filepath.Clean(a), filepath.Clean(b)
	if ra, err := filepath.EvalSymlinks(ca); err == nil {
		ca = ra
	}
	if rb, err := filepath.EvalSymlinks(cb); err == nil {
		cb = rb
	}
	return strings.EqualFold(ca, cb)
}

// integrityRID: the integrity level of this process (SECURITY_MANDATORY_*_RID).
func integrityRID() (uint32, bool) {
	t := windows.GetCurrentProcessToken()
	var n uint32
	_ = windows.GetTokenInformation(t, windows.TokenIntegrityLevel, nil, 0, &n)
	if n < uint32(unsafe.Sizeof(windows.Tokenmandatorylabel{})) {
		return 0, false
	}
	b := make([]byte, n)
	if err := windows.GetTokenInformation(t, windows.TokenIntegrityLevel, &b[0], n, &n); err != nil {
		return 0, false
	}
	sid := (*windows.Tokenmandatorylabel)(unsafe.Pointer(&b[0])).Label.Sid
	c := sid.SubAuthorityCount()
	if c == 0 {
		return 0, false
	}
	rid := sid.SubAuthority(uint32(c) - 1)
	runtime.KeepAlive(b)
	return rid, true
}

// adminState: does this program run with administrator rights (above medium
// integrity), and is that so for every program of the user (always: no split
// token, as with UAC off or the built-in Administrator account) or only for
// this one (self: started "as administrator" with UAC on)? For the details,
// for refusing to enable from another account, and – self – for not trusting
// this program's own COM requests to stand for a normally started Office's.
func adminState() (always, self bool) {
	high := false
	if rid, ok := integrityRID(); ok {
		high = rid > 0x2000 // SECURITY_MANDATORY_MEDIUM_RID
	} else {
		high = windows.GetCurrentProcessToken().IsElevated()
	}
	if !high {
		return false, false
	}
	var typ, n uint32
	err := windows.GetTokenInformation(windows.GetCurrentProcessToken(), windows.TokenElevationType, (*byte)(unsafe.Pointer(&typ)), uint32(unsafe.Sizeof(typ)), &n)
	if err == nil && typ == 2 { // TokenElevationTypeFull: the elevated half of a split token
		return false, true
	}
	return true, false
}

// luaEnabled: UAC is on (EnableLUA; on when the value is missing).
func luaEnabled() bool {
	k, err := registry.OpenKey(registry.LOCAL_MACHINE, `SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System`, registry.QUERY_VALUE)
	if err != nil {
		return true
	}
	defer k.Close()
	v, _, err := k.GetIntegerValue("EnableLUA")
	return err != nil || v != 0
}

// sameUserAsDesktop: this program runs as the user who owns the desktop
// (the shell's process); true when that cannot be told.
func sameUserAsDesktop() bool {
	var pid uint32
	if _, err := windows.GetWindowThreadProcessId(windows.GetShellWindow(), &pid); err != nil || pid == 0 {
		return true
	}
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return true
	}
	defer windows.CloseHandle(h)
	var tok windows.Token
	if err := windows.OpenProcessToken(h, windows.TOKEN_QUERY, &tok); err != nil {
		return true
	}
	defer tok.Close()
	shell, err1 := tok.GetTokenUser()
	self, err2 := windows.GetCurrentProcessToken().GetTokenUser()
	if err1 != nil || err2 != nil {
		return true
	}
	return shell.User.Sid.Equals(self.User.Sid)
}

func thisExe() (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	if strings.ContainsAny(exe, `"`) {
		return "", errors.New("程序路径中有引号，无法启用")
	}
	return exe, nil
}

// oleRegister points the object class at this program for this user – and,
// MachineToo, for all users, that one first – replacing any earlier
// registration (e.g. of an OpenDraw in another folder). All or nothing: if a
// step fails, the keys are put back exactly as they were (changeHives).
func oleRegister() error {
	return oleRegisterWithScope(false)
}

// The startup offer is explicitly limited to the current user, even when
// the older settings-page workflow also offers an all-users registration.
func oleRegisterCurrentUser() error {
	return oleRegisterWithScope(true)
}

func oleRegisterWithScope(currentUserOnly bool) error {
	release, err := lockSaveKey("OpenDraw.OLE.Registration")
	if err != nil {
		return err
	}
	defer release()
	exe, err := thisExe()
	if err != nil {
		return err
	}
	always, self := adminState()
	if self && !always && !sameUserAsDesktop() {
		return errors.New("OpenDraw 正以另一个 Windows 账户运行，启用不会对当前登录的用户生效。请直接双击运行 OpenDraw（不要以管理员身份运行）再启用")
	}
	machine := !currentUserOnly && always && luaEnabled()
	if err := changeHives(hivesToChange(machine, func(root registry.Key) error { return writeRegistration(root, exe) })); err != nil {
		return err
	}
	oleLog("registered %s%s", exe, map[bool]string{true: " (this user and all users)", false: ""}[machine])
	return nil
}

// oleUnregister removes this user's registration – and, MachineToo, the one
// for all users if it names this program (enabling wrote it). Otherwise that
// one stays (it may be an OpenDraw an administrator set up for everyone); the
// page offers to remove it.
func oleUnregister() error {
	release, err := lockSaveKey("OpenDraw.OLE.Registration")
	if err != nil {
		return err
	}
	defer release()
	always, _ := adminState()
	return changeHives(hivesToChange(always && luaEnabled() && machineNamesThis(), removeRegistration))
}

// machineNamesThis: the registration for all users names this program (in
// either registry view).
func machineNamesThis() bool {
	exe, err := os.Executable()
	if err != nil {
		return false
	}
	for _, view := range regViews {
		if p := registeredPath(registry.LOCAL_MACHINE, view); p != "" && samePath(p, exe) {
			return true
		}
	}
	return false
}

// hivesToChange: this user's registration and – machine – the one for all
// users, first.
func hivesToChange(machine bool, change func(registry.Key) error) []hiveChange {
	hs := []hiveChange{hiveStep(registry.CURRENT_USER, change)}
	if machine {
		hs = append([]hiveChange{hiveStep(registry.LOCAL_MACHINE, change)}, hs...)
	}
	return hs
}

// hiveStep: one hive for changeHives – read with snapshotHive, put back with
// restoreSnapshot.
func hiveStep(root registry.Key, change func(registry.Key) error) hiveChange {
	read := func() (hiveSnapshot, error) { return snapshotHive(root) }
	prefix, name := errUserPrefix, userName
	if root == registry.LOCAL_MACHINE {
		prefix, name = errMachinePrefix, machineName
	}
	return hiveChange{
		Prefix: prefix,
		Name:   name,
		Read:   read,
		Change: func() error { return change(root) },
		Restore: func(s hiveSnapshot) error {
			return restoreSnapshot(s, read, func() error { return removeRegistration(root) }, func(s hiveSnapshot) error { return writeSnapshot(root, s) })
		},
	}
}

// oleRoots calls f for each key that holds the registration, in each
// registry view it is written to (the class in both, the names once).
func oleRoots(f func(root string, view uint32) error) error {
	for _, r := range oleRegistryRoots() {
		views := []uint32{0}
		if strings.HasPrefix(r, `CLSID\`) {
			views = regViews
		}
		for _, view := range views {
			if err := f(r, view); err != nil {
				return err
			}
		}
	}
	return nil
}

// snapshotHive reads OpenDraw's keys in one hive, everything below them included.
func snapshotHive(root registry.Key) (hiveSnapshot, error) {
	s := hiveSnapshot{}
	err := oleRoots(func(r string, view uint32) error {
		t, err := readTree(root, classesRoot+r, view)
		s[snapKey(view, r)] = t
		return err
	})
	return s, err
}

// writeSnapshot writes the keys of a snapshot (after removeRegistration).
func writeSnapshot(root registry.Key, s hiveSnapshot) error {
	return oleRoots(func(r string, view uint32) error {
		if t := s[snapKey(view, r)]; t != nil {
			return writeTree(root, classesRoot+r, view, t)
		}
		return nil
	})
}

// readTree reads a key with its values and subkeys (nil if it does not exist).
func readTree(root registry.Key, path string, view uint32) (*regTree, error) {
	k, err := registry.OpenKey(root, path, registry.QUERY_VALUE|registry.ENUMERATE_SUB_KEYS|view)
	if err != nil {
		if errors.Is(err, registry.ErrNotExist) {
			return nil, nil
		}
		return nil, err
	}
	defer k.Close()
	t := &regTree{Name: path[strings.LastIndex(path, `\`)+1:]}
	names, err := k.ReadValueNames(0)
	if err != nil {
		return nil, err
	}
	for _, n := range names {
		size, typ, err := k.GetValue(n, nil)
		if err != nil {
			return nil, err
		}
		data := make([]byte, size)
		if size > 0 {
			got, typ2, err := k.GetValue(n, data)
			if err != nil {
				return nil, err
			}
			data, typ = data[:got], typ2
		}
		t.Values = append(t.Values, regValue{Name: n, Type: typ, Data: data})
	}
	subs, err := k.ReadSubKeyNames(0)
	if err != nil {
		return nil, err
	}
	for _, sub := range subs {
		c, err := readTree(root, path+`\`+sub, view)
		if err != nil {
			return nil, err
		}
		if c != nil {
			t.Keys = append(t.Keys, c)
		}
	}
	return t, nil
}

var procRegSetValueExW = advapi2.NewProc("RegSetValueExW")

// writeTree creates a key as read by readTree: values of any type, as they were.
func writeTree(root registry.Key, path string, view uint32, t *regTree) error {
	k, _, err := registry.CreateKey(root, path, registry.SET_VALUE|view)
	if err != nil {
		return err
	}
	for _, v := range t.Values {
		name, _ := syscall.UTF16PtrFromString(v.Name)
		// RegSetValueEx adds a terminator to a string value without one when
		// the character after the data is 0: never let it be, so the value is
		// written back exactly as read
		buf := make([]byte, len(v.Data)+2)
		copy(buf, v.Data)
		buf[len(v.Data)], buf[len(v.Data)+1] = 0xFF, 0xFF
		r, _, _ := procRegSetValueExW.Call(uintptr(k), uintptr(unsafe.Pointer(name)), 0, uintptr(v.Type), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(v.Data)))
		runtime.KeepAlive(buf)
		if r != 0 {
			k.Close()
			return syscall.Errno(r)
		}
	}
	k.Close()
	for _, c := range t.Keys {
		if err := writeTree(root, path+`\`+c.Name, view, c); err != nil {
			return err
		}
	}
	return nil
}

// writeRegistration writes everything for exe into one hive, replacing what
// was there.
func writeRegistration(root registry.Key, exe string) error {
	if err := removeRegistration(root); err != nil {
		return err
	}
	for _, e := range oleRegistryEntries(exe) {
		views := []uint32{0}
		if strings.HasPrefix(e.Key, `CLSID\`) {
			views = regViews
		}
		for _, view := range views {
			k, _, err := registry.CreateKey(root, classesRoot+e.Key, registry.SET_VALUE|view)
			if err != nil {
				return err
			}
			if !e.Bare {
				err = k.SetStringValue(e.Name, e.Value)
			}
			k.Close()
			if err != nil {
				return err
			}
		}
	}
	return nil
}

// removeRegistration removes the class and its names from one hive (both views).
func removeRegistration(root registry.Key) error {
	return oleRoots(func(r string, view uint32) error {
		parent, name := classesRoot, r
		if i := strings.LastIndex(r, `\`); i >= 0 {
			parent, name = classesRoot+r[:i], r[i+1:]
		}
		return deleteTree(root, parent, name, view)
	})
}

// deleteTree removes parent\name with everything below it. It asks for
// rights on that key only: RegDeleteKeyEx needs DELETE on the key being
// removed, whatever the parent's handle allows – and on some computers
// HKLM\Software\Classes itself grants administrators only reading and
// adding keys.
func deleteTree(root registry.Key, parent, name string, view uint32) error {
	parent = strings.TrimSuffix(parent, `\`)
	if name == "" || strings.ContainsAny(name, `\/`) || parent == "" {
		// never the parent itself: everything below it would go
		return fmt.Errorf("refusing to delete %q under %q", name, parent)
	}
	k, err := registry.OpenKey(root, parent+`\`+name, windows.DELETE|registry.ENUMERATE_SUB_KEYS|registry.QUERY_VALUE|registry.SET_VALUE|view)
	if err != nil {
		if errors.Is(err, registry.ErrNotExist) {
			return nil // nothing to remove
		}
		return err
	}
	r, _, _ := procRegDeleteTreeW.Call(uintptr(k), 0) // its values and subkeys
	k.Close()
	if r != 0 && syscall.Errno(r) != windows.ERROR_FILE_NOT_FOUND {
		return syscall.Errno(r)
	}
	p, err := registry.OpenKey(root, parent, registry.QUERY_VALUE|view)
	if err != nil {
		if errors.Is(err, registry.ErrNotExist) {
			return nil
		}
		return err
	}
	defer p.Close()
	n, _ := syscall.UTF16PtrFromString(name)
	r, _, _ = procRegDeleteKeyExW.Call(uintptr(p), uintptr(unsafe.Pointer(n)), uintptr(view), 0) // the key itself, now empty
	if r != 0 && syscall.Errno(r) != windows.ERROR_FILE_NOT_FOUND {
		return syscall.Errno(r)
	}
	return nil
}

// machineGone: no registration for all users is left.
func machineGone(st OleState) bool {
	for _, r := range st.Regs {
		if r.Machine {
			return false
		}
	}
	return true
}

var procShellExecuteExW = shell2.NewProc("ShellExecuteExW")

const (
	seeMaskNoCloseProcess = 0x00000040
	seeMaskNoAsync        = 0x00000100
)

// oleRemoveMachine removes the registration for all users: this program runs
// once more with administrator rights (Windows asks), as
// "--ole-machine-unregister". The elevated process returns an exit code.
func oleRemoveMachine() error {
	exe, err := thisExe()
	if err != nil {
		return err
	}
	type started struct {
		proc windows.Handle
		err  error
	}
	sc := make(chan started, 1)
	go func() {
		// a thread of its own with COM set up, as the shell expects; it ends
		// with the goroutine (never unlocked), so nothing of it is reused
		runtime.LockOSThread()
		if err := windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED|windows.COINIT_DISABLE_OLE1DDE); err == nil || err == syscall.Errno(1) {
			defer windows.CoUninitialize()
		}
		verb, _ := windows.UTF16PtrFromString("runas")
		file, _ := windows.UTF16PtrFromString(exe)
		args, _ := windows.UTF16PtrFromString("--ole-machine-unregister")
		sei := shellExecuteInfo{mask: seeMaskNoCloseProcess | seeMaskNoAsync, hwnd: uintptr(windows.GetForegroundWindow()),
			verb: verb, file: file, parameters: args, show: windows.SW_HIDE}
		sei.size = uint32(unsafe.Sizeof(sei))
		r, _, e := procShellExecuteExW.Call(uintptr(unsafe.Pointer(&sei)))
		runtime.KeepAlive(verb)
		runtime.KeepAlive(file)
		runtime.KeepAlive(args)
		if r == 0 {
			sc <- started{err: e}
			return
		}
		sc <- started{proc: windows.Handle(sei.process)}
	}()
	st := <-sc
	if st.err != nil {
		if errors.Is(st.err, windows.ERROR_CANCELLED) {
			return errors.New("已取消")
		}
		return fmt.Errorf("无法以管理员身份运行：%v", st.err)
	}
	if st.proc != 0 {
		defer windows.CloseHandle(st.proc)
		status, err := windows.WaitForSingleObject(st.proc, 60000)
		if err != nil {
			return err
		}
		if status != windows.WAIT_OBJECT_0 {
			return errors.New("等待管理员程序完成超时，请稍后重新检查关联")
		}
		var code uint32
		if err := windows.GetExitCodeProcess(st.proc, &code); err != nil {
			return err
		}
		if code != 0 {
			return fmt.Errorf("移除全电脑关联失败（退出码 %d）", code)
		}
	} else {
		// no process to wait for: watch the registry instead
		for end := time.Now().Add(20 * time.Second); time.Now().Before(end) && !machineGone(oleStatus()); time.Sleep(250 * time.Millisecond) {
		}
	}
	if machineGone(oleStatus()) {
		return nil
	}
	return errors.New("没有完成，请再试一次")
}
