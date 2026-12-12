package main

import (
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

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
	if err := os.MkdirAll(d, 0o700); err != nil {
		return "", err
	}
	return d, nil
}

func validRecoveryID(id string) bool {
	return recoveryIDRe.MatchString(id) && !reservedNameRe.MatchString(id)
}

func recoveryPath(id, ext string) (string, error) {
	if !validRecoveryID(id) {
		return "", errors.New("无效的备份编号")
	}
	d, err := recoveryDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(d, id+ext), nil
}

// writeReplace writes through a temporary file, so a failed write never
// leaves a half-written copy behind.
func writeReplace(p string, data []byte) error {
	f, err := os.CreateTemp(filepath.Dir(p), ".opendraw-*.sstmp")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return renameRetry(f.Name(), p)
}

// RecoveryPut stores a copy; with an empty doc only the description changes.
func (a *App) RecoveryPut(id, meta, doc string) error {
	if len(meta) > recoveryMaxMeta || len(doc) > recoveryMaxDoc {
		return errors.New("绘图太大")
	}
	mp, err := recoveryPath(id, ".meta")
	if err != nil {
		return err
	}
	dp := filepath.Join(filepath.Dir(mp), id+".doc")
	target, err := resolveSaveTarget(mp)
	if err != nil {
		return err
	}
	release, err := target.lock()
	if err != nil {
		return err
	}
	defer release()
	if doc != "" {
		if err := writeReplace(dp, []byte(doc)); err != nil {
			return err
		}
	} else if _, err := os.Stat(dp); err != nil {
		return errors.New("备份不存在")
	}
	return writeReplace(mp, []byte(meta))
}

// RecoveryList returns the descriptions of all complete copies, and clears
// away what an interrupted write left behind.
func (a *App) RecoveryList() ([]string, error) {
	d, err := recoveryDir()
	if err != nil {
		return nil, err
	}
	ents, err := os.ReadDir(d)
	if err != nil {
		return nil, err
	}
	out := []string{}
	for _, e := range ents {
		n := e.Name()
		if e.IsDir() {
			continue
		}
		stale := func() bool {
			info, err := e.Info()
			return err == nil && time.Since(info.ModTime()) > recoveryStale
		}
		switch {
		case strings.HasSuffix(n, ".sstmp"):
			if stale() {
				_ = removeRetry(filepath.Join(d, n))
			}
			continue
		case strings.HasSuffix(n, ".doc"):
			// a document whose description was never written
			if _, err := os.Stat(filepath.Join(d, strings.TrimSuffix(n, ".doc")+".meta")); errors.Is(err, os.ErrNotExist) && stale() {
				_ = removeRetry(filepath.Join(d, n))
			}
			continue
		case !strings.HasSuffix(n, ".meta"):
			continue
		}
		id := strings.TrimSuffix(n, ".meta")
		if !validRecoveryID(id) {
			continue
		}
		if st, err := os.Stat(filepath.Join(d, id+".doc")); err != nil || st.IsDir() {
			continue
		}
		if info, err := e.Info(); err != nil || info.Size() > recoveryMaxMeta {
			continue
		}
		b, err := os.ReadFile(filepath.Join(d, n))
		if err != nil {
			continue
		}
		out = append(out, string(b))
	}
	return out, nil
}

// RecoveryGet returns the document of a copy.
func (a *App) RecoveryGet(id string) (string, error) {
	p, err := recoveryPath(id, ".doc")
	if err != nil {
		return "", err
	}
	st, err := os.Stat(p)
	if err != nil {
		return "", errors.New("备份不存在")
	}
	if st.IsDir() || st.Size() > recoveryMaxDoc {
		return "", errors.New("备份无效")
	}
	b, err := os.ReadFile(p)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// RecoveryDelete removes a copy (both files; missing ones are fine).
func (a *App) RecoveryDelete(id string) error {
	mp, err := recoveryPath(id, ".meta")
	if err != nil {
		return err
	}
	dp := filepath.Join(filepath.Dir(mp), id+".doc")
	target, err := resolveSaveTarget(mp)
	if err != nil {
		return err
	}
	release, err := target.lock()
	if err != nil {
		return err
	}
	defer release()
	for _, p := range []string{mp, dp, mp + ".sstmp", dp + ".sstmp"} {
		if err := removeRetry(p); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	return nil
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
