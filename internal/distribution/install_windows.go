package distribution

import (
	"crypto/ed25519"
	"errors"
	"io"
	"os"
	"path/filepath"
	"slices"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	ErrChanged = errors.New("installed files differ from the signed inventory")
	ErrBusy    = errors.New("another application is using the installation")
	ErrRestore = errors.New("manual restore required")
)

func localDir(dir string) bool {
	v := filepath.VolumeName(dir)
	if len(v) != 2 || !filepath.IsAbs(dir) || filepath.Clean(dir) != dir || len(dir) <= 3 {
		return false
	}
	volume, e := windows.UTF16PtrFromString(v + `\`)
	return e == nil && windows.GetDriveType(volume) == windows.DRIVE_FIXED
}
func regular(path string, size int64) bool {
	fi, e := os.Lstat(path)
	if e != nil || !fi.Mode().IsRegular() || fi.Size() > MaxFile || size >= 0 && fi.Size() != size {
		return false
	}
	name, e := windows.UTF16PtrFromString(path)
	if e != nil {
		return false
	}
	a, e := windows.GetFileAttributes(name)
	return e == nil && a&windows.FILE_ATTRIBUTE_REPARSE_POINT == 0
}

// Keep a delete-denying read handle on the running program until a clean
// shutdown. An additional desktop or embedded instance prevents replacement.
func Hold(path string) (func(), error) {
	p, e := windows.UTF16PtrFromString(path)
	if e != nil {
		return nil, e
	}
	h, e := windows.CreateFile(p, windows.GENERIC_READ, windows.FILE_SHARE_READ, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL, 0)
	if e != nil {
		return nil, e
	}
	return func() { windows.CloseHandle(h) }, nil
}

// Ask Restart Manager about the bundled runtime only. No process is stopped.
func runtimeFree(file string) bool {
	dll := windows.NewLazySystemDLL("rstrtmgr.dll")
	start, register, list, end := dll.NewProc("RmStartSession"), dll.NewProc("RmRegisterResources"), dll.NewProc("RmGetList"), dll.NewProc("RmEndSession")
	if start.Find() != nil || register.Find() != nil || list.Find() != nil || end.Find() != nil {
		return false
	}
	p, e := windows.UTF16PtrFromString(file)
	if e != nil {
		return false
	}
	var session, needed, n, reason uint32
	var key [33]uint16
	rc, _, _ := start.Call(uintptr(unsafe.Pointer(&session)), 0, uintptr(unsafe.Pointer(&key[0])))
	if rc != 0 {
		return false
	}
	defer end.Call(uintptr(session))
	rc, _, _ = register.Call(uintptr(session), 1, uintptr(unsafe.Pointer(&p)), 0, 0, 0, 0)
	if rc != 0 {
		return false
	}
	rc, _, _ = list.Call(uintptr(session), uintptr(unsafe.Pointer(&needed)), uintptr(unsafe.Pointer(&n)), 0, uintptr(unsafe.Pointer(&reason)))
	return rc == 0 && needed == 0 && n == 0
}

// Pin each directory from the drive root down. Refuse junctions and symbolic
// links, including ones that point back into another installation subfolder.
type pins map[string]windows.Handle

func (p pins) close() {
	for _, h := range p {
		windows.CloseHandle(h)
	}
}
func (p pins) dir(path string, create bool) error {
	if _, ok := p[path]; ok {
		return nil
	}
	parent := filepath.Dir(path)
	if parent == path {
		return nil
	}
	if e := p.dir(parent, create); e != nil {
		return e
	}
	if create {
		if err := os.Mkdir(path, 0700); err != nil && !os.IsExist(err) {
			return ErrLocal
		}
	}
	name, e := windows.UTF16PtrFromString(path)
	if e != nil {
		return ErrLocal
	}
	h, e := windows.CreateFile(name, windows.FILE_READ_ATTRIBUTES, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE, nil, windows.OPEN_EXISTING, windows.FILE_FLAG_BACKUP_SEMANTICS|windows.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if e != nil {
		return ErrLocal
	}
	var info windows.ByHandleFileInformation
	if windows.GetFileInformationByHandle(h, &info) != nil || info.FileAttributes&(windows.FILE_ATTRIBUTE_DIRECTORY|windows.FILE_ATTRIBUTE_REPARSE_POINT) != windows.FILE_ATTRIBUTE_DIRECTORY {
		windows.CloseHandle(h)
		return ErrLocal
	}
	p[path] = h
	return nil
}
func verifyInstalledFile(dir string, f File, budget *moveBudget) error {
	return budget.retry(func() error {
		in, e := inventoryFile(filepath.Join(dir, f.Name), f, 0)
		if e != nil {
			return e
		}
		defer in.Close()
		digest, e := hashWithReadError(in, f.Size)
		if e != nil {
			return e
		}
		if digest != f.SHA256 {
			return ErrChanged
		}
		return nil
	})
}

func Local(dir, version string, key ed25519.PublicKey, deep bool) (*Package, error) {
	return localWithBudget(dir, version, key, deep, nil)
}

func localWithBudget(dir, version string, key ed25519.PublicKey, deep bool, budget *moveBudget) (*Package, error) {
	if !localDir(dir) {
		return nil, ErrLocal
	}
	path := filepath.Join(dir, ManifestName)
	var data []byte
	e := budget.retry(func() error {
		if !regular(path, -1) {
			return ErrChanged
		}
		in, err := os.Open(path)
		if err != nil {
			return err
		}
		defer in.Close()
		data, err = io.ReadAll(io.LimitReader(in, MaxManifest+1))
		return err
	})
	if errors.Is(e, ErrBusy) {
		return nil, ErrBusy
	}
	if e != nil {
		return nil, ErrChanged
	}
	m, e := Verify(data, key)
	if e != nil || m.Version != version {
		return nil, ErrChanged
	}
	p := &Package{Manifest: m, Signed: data}
	if deep {
		locks := pins{}
		defer locks.close()
		for _, f := range p.Inventory() {
			if locks.dir(filepath.Dir(filepath.Join(dir, f.Name)), false) != nil {
				return nil, ErrChanged
			}
			if err := verifyInstalledFile(dir, f, budget); err != nil {
				if errors.Is(err, ErrBusy) {
					return nil, ErrBusy
				}
				return nil, ErrChanged
			}
		}
	}
	return p, nil
}

func exeRank(f File) int {
	switch f.Name {
	case "OpenDraw.exe":
		return 0
	case "runtime/node.exe":
		return 1
	}
	return 2
}

func (p *Package) extract(dir string, locks pins) error {
	return p.extractWithBudget(dir, locks, nil)
}

func (p *Package) extractWithBudget(dir string, locks pins, budget *moveBudget) error {
	root, e := os.OpenRoot(dir)
	if e != nil {
		return ErrLocal
	}
	defer root.Close()
	for _, item := range p.Inventory() {
		if locks.dir(filepath.Dir(filepath.Join(dir, item.Name)), true) != nil {
			return ErrLocal
		}
		src, e := p.Entries[item.Name].Open()
		if e != nil {
			return ErrInvalid
		}
		f, e := root.OpenFile(filepath.FromSlash(item.Name), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if e != nil {
			src.Close()
			return ErrLocal
		}
		n, e := io.Copy(f, io.LimitReader(src, item.Size+1))
		src.Close()
		syncErr := f.Sync()
		closeErr := f.Close()
		if e != nil || n != item.Size || syncErr != nil || closeErr != nil {
			return ErrLocal
		}
		if err := verifyInstalledFile(dir, item, budget); err != nil {
			if errors.Is(err, ErrBusy) {
				return ErrBusy
			}
			return ErrInvalid
		}
	}
	return nil
}

func (p *Pending) Install(dir, current string, key ed25519.PublicKey) error {
	return p.install(dir, current, key, moveNew)
}
func (p *Pending) install(dir, current string, key ed25519.PublicKey, move moveFn) error {
	return p.transact(dir, current, key, move, moveNew, runtimeFree)
}

func (p *Pending) transact(dir, current string, key ed25519.PublicKey, move, undo moveFn, available func(string) bool) error {
	if p == nil || !Newer(p.Version, current) || !localDir(dir) {
		return ErrInvalid
	}
	release, e := claimInstallation(dir)
	if e != nil {
		return e
	}
	defer release() // through verification, staging, rollback and cleanup
	pkg, e := p.Inspect(key)
	if e != nil {
		return e
	}
	var forward moveBudget
	old, e := localWithBudget(dir, current, key, true, &forward)
	if e != nil {
		return e
	}
	if pkg.Edition != old.Edition {
		return ErrInvalid
	}
	if old.Edition == MCP && (available == nil || !available(filepath.Join(dir, "runtime", "node.exe"))) {
		return ErrBusy
	}
	oldFiles, newFiles := old.Inventory(), pkg.Inventory()
	managed := map[string]bool{}
	for _, f := range oldFiles {
		managed[f.Name] = true
	}
	for _, f := range newFiles {
		if managed[f.Name] {
			continue
		}
		if _, e := os.Lstat(filepath.Join(dir, f.Name)); !os.IsNotExist(e) {
			return ErrChanged
		}
	}
	locks := pins{}
	if locks.dir(dir, false) != nil {
		locks.close()
		return ErrLocal
	}
	// Create private staging directories inside the SAME installation. No
	// command line parameters, scripts, elevation or shell-wide moves.
	stage, e := os.MkdirTemp(dir, ".OpenDraw-stage-")
	if e != nil {
		locks.close()
		return ErrLocal
	}
	keepStage := false
	previous := filepath.Join(stage, "previous")
	var staged, snapshot, backed privateTree
	defer func() {
		locks.close()
		if !keepStage {
			snapshot.clean(oldFiles)
			staged.clean(newFiles)
		}
	}()
	if e = staged.remember(stage, locks); e != nil {
		return e
	}
	if e = pkg.extractWithBudget(stage, locks, &forward); e != nil {
		return e
	}
	backup, e := os.MkdirTemp(dir, "OpenDraw-backup-"+current+"-")
	if e != nil {
		return ErrLocal
	}
	keepBackup := false
	defer func() {
		if !keepBackup {
			locks.close()
			clear(locks)
			backed.clean(nil)
		}
	}()
	if e = backed.remember(backup, locks); e != nil {
		return e
	}
	for _, f := range oldFiles {
		if locks.dir(filepath.Dir(filepath.Join(dir, f.Name)), false) != nil ||
			locks.dir(filepath.Dir(filepath.Join(backup, f.Name)), true) != nil {
			return ErrLocal
		}
	}
	for _, f := range newFiles {
		if locks.dir(filepath.Dir(filepath.Join(dir, f.Name)), true) != nil {
			return ErrLocal
		}
	}
	if e = os.Mkdir(previous, 0700); e != nil || snapshot.remember(previous, locks) != nil {
		return ErrLocal
	}
	if e = snapshotInventory(dir, previous, oldFiles, locks, &forward); e != nil {
		return e
	}
	if _, e = localWithBudget(previous, current, key, true, &forward); e != nil {
		if errors.Is(e, ErrBusy) {
			return ErrBusy
		}
		return ErrLocal
	}
	// Close both executable entry points first, restore them last. If the
	// installation has been modified since preflight, reverse all our moves.
	slices.SortStableFunc(oldFiles, func(a, b File) int { return exeRank(a) - exeRank(b) })
	slices.SortStableFunc(newFiles, func(a, b File) int { return exeRank(b) - exeRank(a) })
	type change struct {
		from, to string
		file     File
	}
	var moves []change
	rollback := func(reason error) error {
		var reverse moveBudget
		for i := len(moves) - 1; i >= 0; i-- {
			m := moves[i]
			if reverse.transfer(m.to, m.from, m.file, undo) != nil {
				keepStage = true
				keepBackup = true
				return ErrRestore
			}
		}
		if len(moves) > 0 {
			if _, err := localWithBudget(dir, current, key, true, &reverse); err != nil {
				keepStage, keepBackup = true, true
				return ErrRestore
			}
		}
		return reason
	}
	for _, set := range []struct {
		src, dst string
		files    []File
	}{{dir, backup, oldFiles}, {stage, dir, newFiles}} {
		for _, f := range set.files {
			if e = forward.transfer(set.src, set.dst, f, move); e != nil {
				return rollback(e)
			}
			moves = append(moves, change{set.src, set.dst, f})
		}
	}
	if _, e = localWithBudget(dir, p.Version, key, true, &forward); e != nil {
		if errors.Is(e, ErrBusy) {
			return rollback(ErrBusy)
		}
		return rollback(ErrChanged)
	}
	if _, e = localWithBudget(backup, current, key, true, &forward); e != nil {
		if errors.Is(e, ErrBusy) {
			return rollback(ErrBusy)
		}
		return rollback(ErrChanged)
	}
	keepBackup = true
	return nil
}
