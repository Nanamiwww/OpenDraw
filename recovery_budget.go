package main

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"strconv"
)

// Keep enough room for the old pair, the staged replacement and a reserve
// for saving a copy. A quota failure never deletes a recovery entry.
const (
	recoveryDefaultMiB = 4096
	recoveryMaxFiles   = 4096
)

var errRecoveryQuota = pageErrorf("recovery.quota", "恢复空间不足，未更新备份。请另存当前图稿，或检查恢复列表。")

type recoveryLimits struct {
	bytes   int64
	files   int
	reserve uint64
	free    func(string) (uint64, error)
}

func recoveryBudget() recoveryLimits {
	mib, err := strconv.ParseInt(os.Getenv("OPENDRAW_RECOVERY_MIB"), 10, 64)
	if err != nil || mib < 128 || mib > 16384 {
		mib = recoveryDefaultMiB
	}
	return recoveryLimits{mib << 20, recoveryMaxFiles, 128 << 20, recoveryFreeBytes}
}

// Lock order for all growing writes is entry, then directory. Never take
// an entry lock while holding the directory reservation. The latter spans
// both the check and publication so two windows cannot spend the same space.
func (b recoveryLimits) reserveWrite(mp string, metaBytes, docBytes int) (func(), error) {
	dir := filepath.Dir(mp)
	target, err := resolveSaveTarget(filepath.Join(dir, ".opendraw-recovery-budget"))
	if err != nil {
		return nil, err
	}
	target.key = "recovery-budget:" + target.key
	unlock, err := target.lock()
	if err != nil {
		return nil, err
	}
	if err := b.check(mp, metaBytes, docBytes); err != nil {
		unlock()
		return nil, err
	}
	return unlock, nil
}

func (b recoveryLimits) check(mp string, metaBytes, docBytes int) error {
	dir := filepath.Dir(mp)
	size := int64(metaBytes) + int64(docBytes)
	free, err := b.free(dir)
	if err != nil {
		return err
	}
	if free < b.reserve || free-b.reserve < uint64(size) {
		return errRecoveryQuota
	}
	delta, added := size, 0
	paths := []string{mp}
	if docBytes > 0 {
		paths = append(paths, mp[:len(mp)-len(".meta")]+".doc")
	}
	for _, path := range paths {
		info, err := os.Lstat(path)
		switch {
		case errors.Is(err, os.ErrNotExist):
			added++
		case err != nil:
			return err
		case !info.Mode().IsRegular() || info.Size() < 0:
			return pageErrorf("recovery.invalid", "备份无效")
		default:
			delta -= min(info.Size(), size)
		}
	}
	// A lower configured limit must still allow a heartbeat of the same
	// size and a smaller replacement. No prior snapshot is evicted.
	if delta <= 0 && added == 0 {
		return nil
	}
	f, err := os.Open(dir)
	if err != nil {
		return err
	}
	defer f.Close()
	remaining, slots := b.bytes-delta, b.files-added
	if remaining < 0 || slots < 0 {
		return errRecoveryQuota
	}
	for {
		entries, err := f.ReadDir(128)
		if err != nil && !errors.Is(err, io.EOF) {
			return err
		}
		for _, entry := range entries {
			if entry.IsDir() || entry.Type()&os.ModeSymlink != 0 {
				continue
			}
			info, e := entry.Info()
			if errors.Is(e, os.ErrNotExist) {
				continue // an unrelated snapshot was explicitly deleted
			}
			if e != nil {
				return e
			}
			if !info.Mode().IsRegular() {
				continue
			}
			if delta > 0 && (info.Size() < 0 || info.Size() > remaining) || added > 0 && slots == 0 {
				return errRecoveryQuota
			}
			if delta > 0 {
				remaining -= info.Size()
			}
			slots--
		}
		if errors.Is(err, io.EOF) {
			return nil
		}
	}
}
