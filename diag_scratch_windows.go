//go:build windows

package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

// A recovery record never supplies a filesystem path for deletion. Resolve
// a run ID beneath this user's current local TEMP and require the original
// directory identity, owner marker and an inactive controller.
type diagScratchLease struct {
	Run     string
	PID     uint32
	Created int64
	Volume  uint32
	FileID  uint64
}

const diagMarker = ".opendraw-office-run"
const maxDiagLeases = 32

var (
	diagRunID       = regexp.MustCompile(`^[0-9a-f]{32}$`)
	diagPrivateFile = regexp.MustCompile(`^(stage\.txt|progress\.txt|initial-association\.json|selftest\.json(\.progress\.jsonl)?|probe32\.(json|release)|(word|ppt)-(results\.jsonl|stage\.txt|office\.json|plan\.json|done|stop|copy(-real)?\.json|stall\.json)|word-(blank|paste-copy)\.docx|ppt-(blank|paste-copy)\.pptx|inspect-(OpenDraw-Diag-[0-9a-f]{32}-(word|ppt)-(paste|insert)|(word|ppt)-real-sample)-[0-9]{1,5}\.json)$`)
	diagWorkFile    = regexp.MustCompile(`^(OpenDraw-Diag-[0-9a-f]{32}-(word-(paste|insert)\.docx|ppt-(paste|insert)\.pptx)|word-real-sample\.docx|ppt-real-sample\.pptx)$`)
)

func (l diagScratchLease) path() string {
	if !diagRunID.MatchString(l.Run) || l.PID == 0 || l.Created <= 0 {
		return ""
	}
	return filepath.Join(os.TempDir(), "OpenDraw-Office-"+l.Run)
}

func (l *diagScratchLease) identify(h windows.Handle) bool {
	var info windows.ByHandleFileInformation
	if windows.GetFileInformationByHandle(h, &info) != nil || info.FileAttributes&(windows.FILE_ATTRIBUTE_DIRECTORY|windows.FILE_ATTRIBUTE_REPARSE_POINT) != windows.FILE_ATTRIBUTE_DIRECTORY {
		return false
	}
	l.Volume = info.VolumeSerialNumber
	l.FileID = uint64(info.FileIndexHigh)<<32 | uint64(info.FileIndexLow)
	return l.FileID != 0
}

// A Windows directory created by the current token may default to that
// user's SID or to the token's default owner (e.g. Administrators). Read
// the owner only after pinning every path component against replacement.
func diagScratchOwned(path string) bool {
	sd, err := windows.GetNamedSecurityInfo(path, windows.SE_FILE_OBJECT, windows.OWNER_SECURITY_INFORMATION)
	if err != nil {
		return false
	}
	owner, _, err := sd.Owner()
	if err != nil || owner == nil {
		return false
	}
	tok := windows.GetCurrentProcessToken()
	user, err := tok.GetTokenUser()
	return err == nil && (owner.Equals(user.User.Sid) || tok.IsElevated() && owner.IsWellKnown(windows.WinBuiltinAdministratorsSid))
}

func pendingDiagScratch(leases []diagScratchLease, finishedDir string, pid uint32, created int64) []diagScratchLease {
	var pending []diagScratchLease
	for _, l := range leases {
		finishedHere := finishedDir != "" && l.path() == finishedDir && l.PID == pid && l.Created == created
		if !cleanDiagScratch(l, finishedHere) {
			pending = append(pending, l)
		}
	}
	return pending
}

func newDiagScratch(pid uint32, born int64) (diagScratchLease, error) {
	var token [16]byte
	if _, err := rand.Read(token[:]); err != nil {
		return diagScratchLease{}, err
	}
	l := diagScratchLease{Run: hex.EncodeToString(token[:]), PID: pid, Created: born}
	path := l.path()
	if path == "" {
		return l, os.ErrInvalid
	}
	var pins runtimePins
	defer pins.close()
	if err := pins.dir(filepath.Dir(path)); err != nil {
		return l, err
	}
	if err := os.Mkdir(path, 0700); err != nil {
		return l, err
	}
	if err := pins.dir(path); err != nil || !l.identify(pins.dirs[path]) || !diagScratchOwned(path) {
		return l, os.ErrPermission
	}
	b, _ := json.Marshal(l)
	marker, err := os.OpenFile(filepath.Join(path, diagMarker), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return l, err
	}
	_, err = marker.Write(b)
	closeErr := marker.Close()
	if err == nil {
		err = closeErr
	}
	return l, err
}

// An access error or missing creation identity is not evidence of exit.
func diagControllerGone(pid uint32, born int64) bool {
	if pid == 0 || born <= 0 {
		return false
	}
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION|windows.SYNCHRONIZE, false, pid)
	if err != nil {
		return errors.Is(err, windows.ERROR_INVALID_PARAMETER)
	}
	defer windows.CloseHandle(h)
	start, ok := handleCreated(h)
	if !ok {
		return false
	}
	if start != born {
		return true
	}
	status, err := windows.WaitForSingleObject(h, 0)
	return err == nil && status == windows.WAIT_OBJECT_0
}

func diagScratchInventory(root *os.Root, sub string) ([]string, error) {
	dir, err := root.Open(sub)
	if err != nil {
		return nil, err
	}
	defer dir.Close()
	names, err := dir.Readdirnames(512)
	if err != nil && !errors.Is(err, io.EOF) || len(names) >= 512 {
		return nil, os.ErrInvalid
	}
	var files []string
	for _, leaf := range names {
		path := filepath.Join(sub, leaf)
		st, err := root.Lstat(path)
		if err != nil {
			return nil, err
		}
		info, ok := st.Sys().(*syscall.Win32FileAttributeData)
		if !ok || info.FileAttributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
			return nil, os.ErrInvalid
		}
		if sub == "." && leaf == "documents" && st.IsDir() {
			children, err := diagScratchInventory(root, path)
			if err != nil {
				return nil, err
			}
			files = append(files, children...)
		} else {
			if !st.Mode().IsRegular() {
				return nil, os.ErrInvalid
			}
			if sub == "." && leaf == diagMarker {
				continue
			}
			if sub == "." && !diagPrivateFile.MatchString(leaf) || sub != "." && !diagWorkFile.MatchString(leaf) {
				return nil, os.ErrInvalid
			}
		}
		files = append(files, path)
	}
	return files, nil
}

func cleanDiagScratch(l diagScratchLease, finishedHere bool) bool {
	path := l.path()
	if path == "" || l.FileID == 0 {
		return false
	}
	if !finishedHere && !diagControllerGone(l.PID, l.Created) {
		return false
	}
	var pins runtimePins
	defer pins.close()
	if err := pins.dir(filepath.Dir(path)); err != nil {
		return false
	}
	if err := pins.dir(path); err != nil {
		return os.IsNotExist(err)
	}
	got := l
	if !got.identify(pins.dirs[path]) || got != l || !diagScratchOwned(path) {
		return false
	}
	root, err := os.OpenRoot(path)
	if err != nil {
		return false
	}
	defer root.Close()
	// Inventory first. Unknown, nested or redirected content stops the
	// entire cleanup. The marker is removed only after every known file.
	files, err := diagScratchInventory(root, ".")
	if err != nil {
		return false
	}
	marker, err := root.Open(diagMarker)
	if err != nil {
		return false
	}
	data, err := io.ReadAll(io.LimitReader(marker, 1024))
	marker.Close()
	want, _ := json.Marshal(l)
	if err != nil || !bytes.Equal(data, want) {
		return false
	}
	for _, file := range files {
		if err = root.Remove(file); err != nil {
			return false
		}
	}
	if err = root.Remove(diagMarker); err != nil {
		return false
	}
	root.Close()
	windows.CloseHandle(pins.dirs[path])
	delete(pins.dirs, path)
	// Reopen for deletion and verify the same directory again through the
	// exact handle being deleted. An unexpected file is never removed.
	name, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return false
	}
	h, err := windows.CreateFile(name, windows.DELETE|windows.FILE_READ_ATTRIBUTES, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_BACKUP_SEMANTICS|windows.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if err != nil {
		return os.IsNotExist(err)
	}
	defer windows.CloseHandle(h)
	if !got.identify(h) || got != l {
		return false
	}
	var remove byte = 1
	return windows.SetFileInformationByHandle(h, windows.FileDispositionInfo, &remove, uint32(unsafe.Sizeof(remove))) == nil
}
