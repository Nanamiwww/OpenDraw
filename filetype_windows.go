//go:build windows

package main

import (
	"bytes"
	"errors"
	"fmt"
	"os"
	"runtime"
	"strings"
	"sync"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

var fileAssociationMu sync.Mutex
var assocQueryStringW = windows.NewLazySystemDLL("shlwapi.dll").NewProc("AssocQueryStringW")

// The legacy bridge now registers eligibility only, not a claimed default.
func registerFileType() error { return configureFileAssociations([]string{".chemdoc"}) }

func configureFileAssociations(extensions []string) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	plan, err := fileAssociationPlan(exe, extensions)
	if err != nil {
		return err
	}
	fileAssociationMu.Lock()
	defer fileAssociationMu.Unlock()
	if err = applyFileAssociationPlan(registry.CURRENT_USER, plan); err != nil {
		return err
	}
	windows.NewLazySystemDLL("shell32.dll").NewProc("SHChangeNotify").Call(0x08000000, 0, 0, 0)
	return nil
}

// Explicit fallback only: some Windows configurations do not list the HKCU
// capability entry. Never infer this from elevation/UAC alone or silently
// broaden a per-user request. Snapshot both scopes before the first write.
func configureFileAssociationsAllUsers(extensions []string) error {
	if !windows.GetCurrentProcessToken().IsElevated() {
		return errors.New("为所有用户登记需要管理员权限，请用管理员权限启动 OpenDraw 后重试")
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	plan, err := fileAssociationPlan(exe, extensions)
	if err != nil {
		return err
	}
	fileAssociationMu.Lock()
	defer fileAssociationMu.Unlock()
	writes := scopedFileAssociationPlan(registry.CURRENT_USER, registry.LOCAL_MACHINE, plan)
	if err = applyFileAssociationWrites(writes); err != nil {
		return err
	}
	windows.NewLazySystemDLL("shell32.dll").NewProc("SHChangeNotify").Call(0x08000000, 0, 0, 0)
	return nil
}

type fileAssociationWrite struct {
	Root  registry.Key
	Entry fileAssociationEntry
}

func scopedFileAssociationPlan(user, machine registry.Key, plan []fileAssociationEntry) []fileAssociationWrite {
	writes := make([]fileAssociationWrite, 0, len(plan)*2)
	for _, root := range []registry.Key{machine, user} {
		for _, p := range plan {
			writes = append(writes, fileAssociationWrite{root, p})
		}
	}
	return writes
}

// Snapshot only individual values we own, including their original type.
// Failure restores those values, preserving unrelated values and defaults.
// Empty keys created during a failed registration may remain harmlessly.
func readAssociationValue(root registry.Key, path, name string) (*regValue, error) {
	k, err := registry.OpenKey(root, path, registry.QUERY_VALUE)
	if errors.Is(err, registry.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	defer k.Close()
	n, typ, err := k.GetValue(name, nil)
	if errors.Is(err, registry.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	b := make([]byte, n)
	if n > 0 {
		got, t, e := k.GetValue(name, b)
		if e != nil {
			return nil, e
		}
		if t != typ {
			return nil, errors.New("注册值在读取期间发生变化")
		}
		b = b[:got]
	}
	return &regValue{Name: name, Type: typ, Data: b}, nil
}
func equalAssociationValue(a, b *regValue) bool {
	if a == nil || b == nil {
		return a == b
	}
	return a.Name == b.Name && a.Type == b.Type && bytes.Equal(a.Data, b.Data)
}
func applyFileAssociationPlan(root registry.Key, plan []fileAssociationEntry) error {
	writes := make([]fileAssociationWrite, 0, len(plan))
	for _, p := range plan {
		writes = append(writes, fileAssociationWrite{root, p})
	}
	return applyFileAssociationWrites(writes)
}
func applyFileAssociationWrites(writes []fileAssociationWrite) error {
	old := make([]*regValue, len(writes))
	for i, w := range writes {
		root, p := w.Root, w.Entry
		v, e := readAssociationValue(root, p.Path, p.Name)
		if e != nil {
			return fmt.Errorf("无法读取文件类型注册：%w", e)
		}
		old[i] = v
	}
	rollback := func(last int, cause error) error {
		var failures []error
		for i := last; i >= 0; i-- {
			root, p := writes[i].Root, writes[i].Entry
			var e error
			if old[i] != nil {
				e = writeTree(root, p.Path, 0, &regTree{Values: []regValue{*old[i]}})
			} else {
				var k registry.Key
				k, e = registry.OpenKey(root, p.Path, registry.SET_VALUE)
				if e == nil {
					e = k.DeleteValue(p.Name)
					k.Close()
				}
				if errors.Is(e, registry.ErrNotExist) {
					e = nil
				}
			}
			if e == nil {
				var v *regValue
				v, e = readAssociationValue(root, p.Path, p.Name)
				if e == nil && !equalAssociationValue(v, old[i]) {
					e = errors.New("恢复核对不一致")
				}
			}
			if e != nil {
				failures = append(failures, e)
			}
		}
		if len(failures) > 0 {
			return fmt.Errorf("注册失败：%v；恢复部分注册值失败：%w", cause, errors.Join(failures...))
		}
		return fmt.Errorf("注册失败，原有注册值已恢复：%w", cause)
	}
	for i, w := range writes {
		root, p := w.Root, w.Entry
		k, _, e := registry.CreateKey(root, p.Path, registry.SET_VALUE|registry.QUERY_VALUE)
		if e != nil {
			return rollback(i-1, e)
		}
		e = k.SetStringValue(p.Name, p.Value)
		if e == nil {
			var v string
			v, _, e = k.GetStringValue(p.Name)
			if e == nil && v != p.Value {
				e = errors.New("注册写入核对不一致")
			}
		}
		k.Close()
		if e != nil {
			return rollback(i, e)
		}
	}
	return nil
}

func associationExecutable(ext string) (string, error) {
	p, err := windows.UTF16PtrFromString(ext)
	if err != nil {
		return "", err
	}
	verb, _ := windows.UTF16PtrFromString("open")
	n := uint32(512)
	for attempts := 0; attempts < 2; attempts++ {
		buf := make([]uint16, n)
		hr, _, _ := assocQueryStringW.Call(0, 2, uintptr(unsafe.Pointer(p)), uintptr(unsafe.Pointer(verb)), uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&n))) // ASSOCSTR_EXECUTABLE
		if uint32(hr) == 0 {
			return windows.UTF16ToString(buf), nil
		}
		if uint32(hr) == 0x80070483 || uint32(hr) == 0x80070002 {
			return "", nil
		}
		if (uint32(hr) == 1 || uint32(hr) == 0x8007007a) && n > uint32(len(buf)) && n <= 32768 {
			continue
		}
		return "", fmt.Errorf("无法确认默认应用（0x%08X）", uint32(hr))
	}
	return "", errors.New("默认应用路径过长")
}

// AL_EFFECTIVE and AssocQueryString can both return a newly registered
// eligible handler even while Explorer still asks the user to choose an app.
// Require AL_USER as well, so eligibility alone is never reported as success.
// This conservatively leaves legacy defaults without a user choice unconfirmed.
func associationDefaultIDs(ext string) (effective, user string, err error) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	e := windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED)
	if e == nil || e == syscall.Errno(1) {
		defer windows.CoUninitialize()
	} else if e != syscall.Errno(0x80010106) { // already initialized as MTA is usable
		return "", "", fmt.Errorf("无法检查用户默认应用：%w", e)
	}
	clsid, _ := windows.GUIDFromString("{591209c7-767b-42b2-9fba-44ee4615f2c7}")
	iid, _ := windows.GUIDFromString("{4e530b0a-e611-4c77-a3ac-9031d022281b}")
	var obj uintptr
	hr := comInvoke(procCoCreateInstance.Addr(), uintptr(unsafe.Pointer(&clsid)), 0, 1, uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&obj)))
	if failed(hr) {
		return "", "", fmt.Errorf("无法检查用户默认应用（0x%08X）", uint32(hr))
	}
	defer comRelease(obj)
	p, e := windows.UTF16PtrFromString(ext)
	if e != nil {
		return "", "", e
	}
	query := func(level uintptr) (string, error) {
		var out *uint16
		hr := comInvoke(comMethod(obj, 3), obj, uintptr(unsafe.Pointer(p)), 0, level, uintptr(unsafe.Pointer(&out)))
		if out != nil {
			defer ole32.NewProc("CoTaskMemFree").Call(uintptr(unsafe.Pointer(out)))
		}
		if uint32(hr) == 0x80070483 { // ERROR_NO_ASSOCIATION
			return "", nil
		}
		if failed(hr) {
			return "", fmt.Errorf("无法确认用户默认应用（0x%08X）", uint32(hr))
		}
		return windows.UTF16PtrToString(out), nil
	}
	user, err = query(2) // AL_USER
	if err != nil || user == "" {
		return "", user, err
	}
	effective, err = query(1) // AL_EFFECTIVE, also honor policy/other overrides
	return
}

func confirmedFileDefault(exe, resolved, effective, user string) bool {
	return user != "" && strings.EqualFold(user, effective) && resolved != "" && samePath(resolved, exe)
}

func fileAssociationStatus() (FileAssociationState, error) {
	exe, err := os.Executable()
	if err != nil {
		return FileAssociationState{}, err
	}
	st := FileAssociationState{Supported: true, CanRegisterMachine: windows.GetCurrentProcessToken().IsElevated(), Types: []FileAssociation{}}
	for _, s := range fileTypeSpecs {
		p, e := associationExecutable(s.ext)
		effective, user, qe := associationDefaultIDs(s.ext)
		row := FileAssociation{Extension: s.ext, Name: s.name, Executable: p, Current: e == nil && qe == nil && confirmedFileDefault(exe, p, effective, user)}
		e = errors.Join(e, qe)
		if e != nil {
			row.Error = e.Error()
		} else if user == "" {
			row.Error = "尚未确认用户默认选择"
		}
		st.Types = append(st.Types, row)
	}
	return st, nil
}
func openFileAssociationSettings(allUsers bool) error {
	verb, _ := windows.UTF16PtrFromString("open")
	key := "registeredAppUser"
	if allUsers {
		key = "registeredAppMachine"
	}
	uri, _ := windows.UTF16PtrFromString("ms-settings:defaultapps?" + key + "=OpenDraw")
	r, _, _ := windows.NewLazySystemDLL("shell32.dll").NewProc("ShellExecuteW").Call(0, uintptr(unsafe.Pointer(verb)), uintptr(unsafe.Pointer(uri)), 0, 0, 1)
	if r <= 32 {
		return fmt.Errorf("无法打开 Windows 默认应用设置：%w", syscall.Errno(r))
	}
	return nil
}
