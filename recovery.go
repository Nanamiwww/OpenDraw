package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync/atomic"
	"time"
)

// The retry child may distinguish freshly written copies from the
// interrupted window from those still used by another editor. Pass only
// an opaque window ID. Never send a document path or a backup body.
const retrySource = "OPENDRAW_RECOVERY_WINDOW"

var windowNonce = regexp.MustCompile("^[s][a-z0-9]{8,20}$")

type recoverySession struct {
	current  atomic.Pointer[string]
	previous string
}

func (a *App) recoveryRenderer(embedded bool, args []string) bool {
	software := takeRecoveryGraphics(embedded, args)
	origin := os.Getenv(retrySource)
	_ = os.Unsetenv(retrySource)
	a.recovery.previous = ""
	if software && windowNonce.MatchString(origin) {
		a.recovery.previous = origin
	}
	// A manual compatibility launch can still open a document. It has
	// no retry identity and does not affect later starts or OLE hosts.
	return software || (!embedded && len(args) > 0 && args[0] == "--software-rendering")
}

// RecoveryWindow records the current window once. The return value is a
// notification hint, never permission to delete a copy or to open a file.
func (a *App) RecoveryWindow(id string) string {
	if a.embedded || !windowNonce.MatchString(id) {
		return ""
	}
	a.recovery.current.CompareAndSwap(nil, &id)
	if *a.recovery.current.Load() != id || id == a.recovery.previous {
		return ""
	}
	return a.recovery.previous
}

// Copies of unsaved drawings for 文件 → 恢复未保存的绘图. Each copy is two
// files in %LOCALAPPDATA%\StructureStudio\Recovery (not the roaming profile;
// the folder keeps its pre-rename name so copies of earlier versions are found):
// <id>.meta (a small JSON object shown in the list) and <id>.doc (the document),
// the .meta written last. The page decides what to keep; ids are restricted so
// nothing outside this folder can be read or written.

var recoveryIDRe = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)

// names Windows maps to devices whatever the extension
var reservedNameRe = regexp.MustCompile(`(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])$`)

const (
	recoveryMaxDoc  = maxDocumentBytes
	recoveryMaxMeta = 64 << 10
	recoveryStale   = 10 * time.Minute // leftovers of an interrupted write
)

func recoveryDir() (string, error) {
	base, err := os.UserCacheDir()
	if err != nil {
		return "", err
	}
	d := filepath.Join(base, "StructureStudio", "Recovery")
	if err := ensureLocalCacheDir(d); err != nil {
		return "", err
	}
	return d, nil
}

func validRecoveryID(id string) bool {
	return recoveryIDRe.MatchString(id) && !reservedNameRe.MatchString(id)
}

func recoveryPath(id, ext string) (string, error) {
	if !validRecoveryID(id) {
		return "", pageErrorf("recovery.id", "无效的备份编号")
	}
	d, err := recoveryDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(d, id+ext), nil
}

// Stage the complete file in the target directory before publishing it.
func stagedRecoveryFile(p string, data []byte) (*os.File, error) {
	f, err := os.CreateTemp(filepath.Dir(p), ".opendraw-*.sstmp")
	if err != nil {
		return nil, err
	}
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	if err != nil {
		_ = f.Close()
		_ = os.Remove(f.Name())
		return nil, err
	}
	return f, nil
}

func stageReplacement(p string, data []byte) (string, error) {
	f, err := stagedRecoveryFile(p, data)
	if err != nil {
		return "", err
	}
	if err := f.Close(); err != nil {
		_ = os.Remove(f.Name())
		return "", err
	}
	return f.Name(), nil
}

func writeReplace(p string, data []byte) error {
	tmp, err := stageReplacement(p, data)
	if err != nil {
		return err
	}
	defer os.Remove(tmp)
	return renameRetry(tmp, p)
}

var errRecoveryChanged = errors.New("recovery entry changed")

func recoveryAbsent(path string) error {
	_, err := os.Lstat(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err == nil {
		return errRecoveryChanged
	}
	return err
}

// A restore tool need not participate in either OpenDraw lock. Re-read
// the small sidecar after staging and on every sharing-violation retry.
func checkRecoveryMeta(mp string, expected []byte) error {
	if expected == nil {
		return recoveryAbsent(mp)
	}
	actual, err := readRegularBounded(mp, recoveryMaxMeta, nil)
	if errors.Is(err, os.ErrNotExist) || errors.Is(err, os.ErrInvalid) || err == nil && !bytes.Equal(actual, expected) {
		return errRecoveryChanged
	}
	return err
}

func retryRecoveryRename(action func() error) error {
	for i := 0; ; i++ {
		err := action()
		if err == nil || i == 11 || errors.Is(err, errRecoveryChanged) || !isTransientFSError(err) {
			return err
		}
		time.Sleep(time.Duration(40+20*i) * time.Millisecond)
	}
}

func publishRecoveryNew(from, to string) error {
	err := moveRecoveryNew(from, to)
	if errors.Is(err, os.ErrExist) {
		return errRecoveryChanged
	}
	return err
}

// A non-nil result holds the verified old body against writers and
// renames on Windows. A nil result permits only create-if-absent.
type recoveryCheck func() (*recoveryEntry, error)

// A stale writer must still switch IDs when quota or staging fails. Only
// use this before installation, never to mask an actual publication error.
func (check recoveryCheck) beforeInstallError(cause error) error {
	entry, err := check()
	if entry != nil {
		entry.body.Close()
	}
	if err == errRecoveryChanged {
		return err
	}
	return cause
}

func installRecoveryBody(mp, dp, body string, check recoveryCheck) error {
	previous := body + ".prior.sstmp"
	return retryRecoveryRename(func() error {
		entry, err := check()
		if err != nil {
			return err
		}
		if entry == nil {
			return publishRecoveryNew(body, dp)
		}
		if err = checkRecoveryMeta(mp, entry.raw); err != nil {
			entry.body.Close()
			return err
		}
		if entry.raw != nil {
			if err = moveRecoveryNew(mp, previous); err != nil {
				entry.body.Close()
				if errors.Is(err, os.ErrNotExist) {
					return errRecoveryChanged
				}
				return err
			}
			// Check what was actually retired, including a last-moment
			// sidecar-only restore. Never overwrite a new index on rollback.
			err = checkRecoveryMeta(previous, entry.raw)
			if err == nil {
				err = recoveryAbsent(mp)
			}
		}
		// Close immediately before a single atomic replacement. Never
		// move the only old drawing aside, even for a moment.
		if closeErr := entry.body.Close(); err == nil {
			err = closeErr
		}
		if err == nil {
			err = os.Rename(body, dp)
		}
		if entry.raw != nil {
			if err == nil {
				_ = os.Remove(previous)
			} else if undo := retryRecoveryRename(func() error { return publishRecoveryNew(previous, mp) }); undo != nil {
				if undo == errRecoveryChanged {
					return errRecoveryChanged
				}
				// No further replacement attempts after a failed rollback.
				// Surface both I/O errors instead of an empty receipt.
				return errors.Join(errRecoveryChanged, err, undo)
			}
		}
		return err
	})
}

// The per-entry lock serializes writers, but cannot commit two files at
// once. Prepare both before touching either one. Retire the previous
// description before publishing a new body. An interrupted commit leaves
// a recoverable drawing, never a new drawing with an old deletion token.
func commitRecovery(mp, dp string, meta, doc []byte, hash string, check recoveryCheck) error {
	body, err := stageReplacement(dp, doc)
	if err != nil {
		return check.beforeInstallError(err)
	}
	defer os.Remove(body)
	index, err := stagedRecoveryFile(mp, meta)
	if err != nil {
		return check.beforeInstallError(err)
	}
	next := index.Name()
	defer os.Remove(next)
	defer index.Close()

	if err := installRecoveryBody(mp, dp, body, check); err != nil {
		return err
	}
	// A rename can change the NTFS change time. Complete the reserved
	// fixed-width slot before making the sidecar visible. A failure here
	// leaves the drawing recoverable without a misleading old label.
	if hash != "" {
		f, err := openRecoveryFile(dp, false, false)
		if err != nil {
			return err
		}
		defer f.Close()
		// An external restore between rename and open must never receive
		// our fast-path stamp and label for different bytes.
		if err := verifyRecoveryBody(f, hash); err != nil {
			return err
		}
		if stamp, _ := recoveryFileStamp(f); stamp != "" {
			stamp = recoveryBinding(stamp, hash)
			at := len(meta) - len(stamp) - 2
			copy(meta[at:], stamp)
			if _, err := index.WriteAt(meta[at:at+len(stamp)], int64(at)); err != nil {
				return err
			}
			if err := index.Sync(); err != nil {
				return err
			}
		}
	}
	if err := index.Close(); err != nil {
		return err
	}
	return retryRecoveryRename(func() error { return publishRecoveryNew(next, mp) })
}

// RecoveryCommit is the only page API that stores an editable copy.
// Creation never replaces an existing file. Rolling writes and heartbeats
// must present the exact receipt issued while the prior commit held this
// entry's interprocess lock. An empty response means "keep it, use a new id".
func (a *App) RecoveryCommit(id, observed, meta, doc string) (string, error) {
	row, err := recoveryCommit(id, observed, meta, doc, recoveryBudget())
	if err == errRecoveryChanged {
		return "", nil
	}
	return row, err
}

func recoveryCommit(id, observed, meta, doc string, budget recoveryLimits) (string, error) {
	if len(observed) > recoveryMaxObserved || len(meta) > recoveryMaxMeta || len(doc) > recoveryMaxDoc {
		return "", pageErrorf("drawing.large", "绘图太大")
	}
	mp, err := recoveryPath(id, ".meta")
	if err != nil {
		return "", err
	}
	next, ok := decodeRecoveryIndex([]byte(meta), id)
	if !ok || next.hash != "" || next.stamp != "" || observed == "" && doc == "" {
		return "", pageErrorf("recovery.invalid", "备份无效")
	}
	dp := filepath.Join(filepath.Dir(mp), id+".doc")
	release, err := lockCacheEntry(mp)
	if err != nil {
		return "", err
	}
	defer release()
	check := recoveryCheck(func() (*recoveryEntry, error) {
		if observed == "" {
			if err := recoveryAbsent(mp); err != nil {
				return nil, err
			}
			return nil, recoveryAbsent(dp)
		}
		e, err := openRecoveryEntry(mp, false)
		if errors.Is(err, os.ErrNotExist) || errors.Is(err, os.ErrInvalid) {
			return nil, errRecoveryChanged
		}
		if err != nil {
			return nil, err
		}
		if !e.indexed || e.index.hash == "" || !e.index.sameOwner(next) || e.index.t0 != next.t0 || string(e.raw) != observed {
			e.body.Close()
			return nil, errRecoveryChanged
		}
		// The sidecar may still be the right one even after a body-only
		// restore. Verify the bytes, not just the revision or file stamp.
		if err := verifyRecoveryBody(e.body, e.index.hash); err != nil {
			e.body.Close()
			return nil, err
		}
		return e, nil
	})
	if doc == "" {
		e, err := check()
		if err != nil {
			return "", err
		}
		defer e.body.Close()
		return e.updateReceipt(mp, next, e.index.hash, budget)
	}
	body := []byte(doc)
	hash := recoveryHash(body)
	raw, err := next.bound(hash, "")
	if err != nil {
		return "", check.beforeInstallError(err)
	}
	if err := saveRecoveryBody(mp, dp, raw, body, hash, budget, check); err != nil {
		return "", err
	}
	// commitRecovery finalized the stamp in this same private buffer.
	return string(raw), nil
}

func saveRecoveryBody(mp, dp string, raw, body []byte, hash string, budget recoveryLimits, check recoveryCheck) error {
	unlock, err := budget.reserveWrite(mp, len(raw), len(body))
	if err != nil {
		return check.beforeInstallError(err)
	}
	defer unlock()
	return commitRecovery(mp, dp, raw, body, hash, check)
}

// RecoveryList enumerates from document files. Scanning an orphan is read
// only. Only stale internal temporary files can be cleaned up here.
func (a *App) RecoveryList() ([]string, error) {
	d, err := recoveryDir()
	if err != nil {
		return nil, err
	}
	unpin, err := holdFileParents(filepath.Join(d, ".list"))
	if err != nil {
		return nil, err
	}
	defer unpin()
	ents, err := os.ReadDir(d)
	if err != nil {
		return nil, err
	}
	out := []string{}
	for _, e := range ents {
		n := e.Name()
		if e.IsDir() || e.Type()&os.ModeSymlink != 0 {
			continue
		}
		if strings.HasPrefix(n, ".opendraw-") && strings.HasSuffix(n, ".sstmp") {
			if info, err := e.Info(); err == nil && time.Since(info.ModTime()) > recoveryStale {
				_ = removeRetry(filepath.Join(d, n))
			}
			continue
		}
		id, ok := strings.CutSuffix(n, ".doc")
		if !ok || !validRecoveryID(id) {
			continue
		}
		info, err := e.Info()
		if err != nil || !info.Mode().IsRegular() || info.Size() > recoveryMaxDoc {
			continue
		}
		if s := recoveryDescription(d, id, info); s != "" {
			out = append(out, s)
		}
	}
	return out, nil
}

// RecoveryRead pairs the drawing with exactly the row seen in the picker.
// The empty result means "refresh the list", not an empty drawing. Hold
// the writer's cross-process lock across both reads, including orphans.
func (a *App) RecoveryRead(id, observed string) (string, error) {
	if len(observed) == 0 || len(observed) > recoveryMaxObserved {
		return "", pageErrorf("recovery.invalid", "备份无效")
	}
	mp, err := recoveryPath(id, ".meta")
	if err != nil {
		return "", err
	}
	release, err := lockCacheEntry(mp)
	if err != nil {
		return "", err
	}
	defer release()
	e, err := openRecoveryEntry(mp, false)
	if errors.Is(err, os.ErrNotExist) || errors.Is(err, os.ErrInvalid) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	defer e.body.Close()
	b, _, matched, err := e.match(id, observed)
	if err != nil || !matched {
		return "", err
	}
	return string(b), nil
}

// RecoveryGet returns the current document without attributing a list row.
func (a *App) RecoveryGet(id string) (string, error) {
	p, err := recoveryPath(id, ".doc")
	if err != nil {
		return "", err
	}
	unpin, err := holdFileParents(p)
	if err != nil {
		return "", err
	}
	defer unpin()
	st, err := os.Lstat(p)
	if err != nil {
		return "", pageErrorf("recovery.missing", "备份不存在")
	}
	if !st.Mode().IsRegular() || st.Size() > recoveryMaxDoc {
		return "", pageErrorf("recovery.invalid", "备份无效")
	}
	b, err := readRegularBounded(p, recoveryMaxDoc, st)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// RecoveryChange applies an action from a previously enumerated row.
// This is the only deletion API, including cleanup after a successful
// save. Even a valid, matching pair can belong to a different revision.
// Compare while holding exactly the same cross-process reservation as a
// snapshot or heartbeat. A newer edit, close or delete wins over an old
// dialog. The empty replacement means delete, never create a document.
func (a *App) RecoveryChange(id, observed, replacement string) (bool, error) {
	if len(observed) == 0 || len(observed) > recoveryMaxObserved || len(replacement) > recoveryMaxMeta {
		return false, pageErrorf("recovery.invalid", "备份无效")
	}
	mp, err := recoveryPath(id, ".meta")
	if err != nil {
		return false, err
	}
	var before struct {
		ID, Session string
		Unindexed   bool
	}
	if json.Unmarshal([]byte(observed), &before) != nil || before.ID != id || before.Session == "" {
		return false, pageErrorf("recovery.invalid", "备份无效")
	}
	var after recoveryIndex
	if replacement != "" {
		var ok bool
		after, ok = decodeRecoveryIndex([]byte(replacement), id)
		if before.Unindexed || !ok || after.session != before.Session {
			return false, pageErrorf("recovery.invalid", "备份无效")
		}
	}
	release, err := lockCacheEntry(mp)
	if err != nil {
		return false, err
	}
	defer release()
	e, err := openRecoveryEntry(mp, replacement == "")
	if errors.Is(err, os.ErrNotExist) || errors.Is(err, os.ErrInvalid) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	defer e.body.Close()
	_, hash, matched, err := e.match(id, observed)
	if err != nil || !matched {
		return false, err
	}
	if replacement == "" {
		err = e.remove(mp)
	} else {
		err = e.update(mp, after, hash, recoveryBudget())
	}
	if err == errRecoveryChanged {
		return false, nil
	}
	return err == nil, err
}

// removeRetry deletes a file, retrying while a virus scanner or the indexer
// briefly holds it open.
func removeRetry(p string) error {
	var err error
	for i := 0; i < 12; i++ {
		if err = os.Remove(p); err == nil || !isTransientFSError(err) {
			return err
		}
		time.Sleep(time.Duration(40+20*i) * time.Millisecond)
	}
	return err
}
