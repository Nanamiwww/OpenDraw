//go:build windows

package main

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"unsafe"

	"golang.org/x/sys/windows"
)

// The default bridge and CLI always stay per user. Only UI flows which
// explicitly disclosed machine scope can request this distinct operation.
func (a *App) OleRegisterAllUsers() error {
	return a.changeOleRegistration(func() error { return oleRegisterWithScope(true) })
}

func registrationIdentityError() error {
	return pageErrorf("registration.identity", "无法确认与当前桌面使用同一账户。请用当前登录账户重新启动 OpenDraw。")
}

func registrationLocationError() error {
	return pageErrorf("registration.location", "无法确认程序所在位置受保护。请将程序安装到本机受保护的目录，或仅为当前用户登记。")
}

func protectedPrincipal(sid *windows.SID) bool {
	const trustedInstaller = "S-1-5-80-956008885-3418522649-1831038044-1853292631-2271478464"
	return sid != nil && sid.IsValid() && (sid.IsWellKnown(windows.WinLocalSystemSid) ||
		sid.IsWellKnown(windows.WinBuiltinAdministratorsSid) || sid.String() == trustedInstaller)
}

// Prove an upper bound on effective non-administrator rights. A deny ACE
// can only reduce it. Do not guess membership of arbitrary local/domain
// groups, conditional grants, or assume the current elevated token models
// every future caller. Ambiguous ACLs do not qualify for machine scope.
func protectedRegistrationACL(sd *windows.SECURITY_DESCRIPTOR, ancestor bool) bool {
	if sd == nil || !sd.IsValid() {
		return false
	}
	defer runtime.KeepAlive(sd)
	owner, _, err := sd.Owner()
	if err != nil || !protectedPrincipal(owner) {
		return false
	}
	acl, _, err := sd.DACL()
	if err != nil || acl == nil {
		return false
	}
	const deleteChild = 0x40
	danger := uint32(windows.DELETE | windows.WRITE_DAC | windows.WRITE_OWNER |
		windows.GENERIC_ALL | windows.GENERIC_WRITE | windows.FILE_WRITE_ATTRIBUTES |
		windows.FILE_WRITE_EA | deleteChild)
	if !ancestor {
		// At the install directory, adding files or subdirectories is
		// unsafe. On an ancestor (e.g. C:\) creating an unrelated sibling
		// alone does not allow replacing an existing protected child.
		danger |= windows.FILE_WRITE_DATA | windows.FILE_APPEND_DATA
	}
	for i := uint32(0); i < uint32(acl.AceCount); i++ {
		var ace *windows.ACCESS_ALLOWED_ACE
		if windows.GetAce(acl, i, &ace) != nil || ace == nil {
			return false
		}
		if ace.Header.AceFlags&windows.INHERIT_ONLY_ACE != 0 || ace.Header.AceType == windows.ACCESS_DENIED_ACE_TYPE {
			continue
		}
		if ace.Header.AceType != windows.ACCESS_ALLOWED_ACE_TYPE || uintptr(ace.Header.AceSize) < unsafe.Sizeof(*ace) {
			return false
		}
		if uint32(ace.Mask)&danger != 0 && !protectedPrincipal((*windows.SID)(unsafe.Pointer(&ace.SidStart))) {
			return false
		}
	}
	return true
}

// Keep every checked directory and the executable pinned for the whole
// registration transaction. Check each component before opening its child.
func pinMachineProgram(exe string) (func(), error) {
	if !filepath.IsAbs(exe) || len(filepath.VolumeName(exe)) != 2 || filepath.Clean(exe) != exe ||
		!strings.EqualFold(filepath.Ext(exe), ".exe") || strings.ContainsAny(exe[2:], "\"\x00:\r\n") {
		return nil, os.ErrPermission
	}
	var chain []string
	for path := exe; ; path = filepath.Dir(path) {
		chain = append(chain, path)
		if len(chain) > 256 {
			return nil, os.ErrPermission
		}
		if path == filepath.Dir(path) {
			break
		}
	}
	var handles []windows.Handle
	release := func() {
		for i := len(handles) - 1; i >= 0; i-- {
			windows.CloseHandle(handles[i])
		}
		handles = nil
	}
	ok := false
	defer func() {
		if !ok {
			release()
		}
	}()
	for i := len(chain) - 1; i >= 0; i-- {
		path, err := windows.UTF16PtrFromString(chain[i])
		if err != nil {
			return nil, err
		}
		if i == len(chain)-1 && windows.GetDriveType(path) != windows.DRIVE_FIXED {
			return nil, os.ErrPermission
		}
		share := uint32(windows.FILE_SHARE_READ)
		if i > 0 {
			share |= windows.FILE_SHARE_WRITE
		}
		h, err := windows.CreateFile(path, windows.READ_CONTROL|windows.FILE_READ_ATTRIBUTES, share, nil, windows.OPEN_EXISTING,
			windows.FILE_FLAG_OPEN_REPARSE_POINT|windows.FILE_FLAG_BACKUP_SEMANTICS, 0)
		if err != nil {
			return nil, err
		}
		handles = append(handles, h)
		var info windows.ByHandleFileInformation
		if windows.GetFileInformationByHandle(h, &info) != nil ||
			info.FileAttributes&(windows.FILE_ATTRIBUTE_REPARSE_POINT|windows.FILE_ATTRIBUTE_DEVICE) != 0 ||
			(info.FileAttributes&windows.FILE_ATTRIBUTE_DIRECTORY != 0) != (i > 0) {
			return nil, os.ErrPermission
		}
		sd, err := windows.GetSecurityInfo(h, windows.SE_FILE_OBJECT, windows.OWNER_SECURITY_INFORMATION|windows.DACL_SECURITY_INFORMATION)
		if err != nil || !protectedRegistrationACL(sd, i > 1) {
			return nil, os.ErrPermission
		}
	}
	// Reject paths resolved through per-session drive aliases, short names
	// or other redirection which can name a different target for another user.
	buf := make([]uint16, 32768)
	n, err := windows.GetFinalPathNameByHandle(handles[len(handles)-1], &buf[0], uint32(len(buf)), 0)
	if err != nil || n == 0 || n >= uint32(len(buf)) || !strings.EqualFold(windows.UTF16ToString(buf[:n]), `\\?\`+exe) {
		return nil, os.ErrPermission
	}
	ok = true
	return release, nil
}

// Require explicit machine scope, an elevated token and a verified desktop
// identity before consulting the installation ACL. Return a release function
// on success, including per-user operations.
func authorizeRegistration(machine, elevated bool, sameUser func() bool, pin func() (func(), error)) (func(), error) {
	if machine && !elevated {
		return nil, pageErrorf("fileType.admin", "为所有用户登记需要管理员权限，请用管理员权限启动 OpenDraw 后重试")
	}
	if elevated && !sameUser() {
		return nil, registrationIdentityError()
	}
	if !machine {
		return func() {}, nil
	}
	release, err := pin()
	if err != nil || release == nil {
		return nil, registrationLocationError()
	}
	return release, nil
}
