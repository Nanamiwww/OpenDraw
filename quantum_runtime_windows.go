//go:build windows

package main

import (
	"crypto/sha256"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sync"
)

// Reuse only a private, verified image. Keep the exact image and its
// ancestors pinned. Job data, restart files and environment are never
// shared across calculations. Do not cache any path supplied by a document.
type xtbImage struct {
	source, dir, exe string
	pins             runtimePins
}

func (v *xtbImage) close() {
	v.pins.close()
	if v.exe != "" {
		_ = os.Remove(v.exe)
	}
	if v.dir != "" {
		_ = os.Remove(v.dir)
	}
}
func (v *xtbImage) clean() bool {
	entries, e := os.ReadDir(v.dir)
	return e == nil && len(entries) == 1 && entries[0].Name() == "xtb.exe" && entries[0].Type().IsRegular()
}
func newXtbImage(source string) (*xtbImage, error) {
	if !localProgram(source) {
		return nil, os.ErrPermission
	}
	var src runtimePins
	defer src.close()
	f, e := src.file(source)
	if e != nil {
		return nil, e
	}
	info, e := f.Stat()
	if e != nil || info.Size() <= 0 || info.Size() > 128<<20 {
		return nil, os.ErrInvalid
	}
	dir, e := os.MkdirTemp("", "OpenDraw-engine-")
	if e != nil {
		return nil, e
	}
	img := &xtbImage{source: source, dir: dir, exe: filepath.Join(dir, "xtb.exe")}
	ok := false
	defer func() {
		if !ok {
			img.close()
		}
	}()
	if e := img.pins.dir(dir); e != nil {
		return nil, e
	}
	out, e := os.OpenFile(img.exe, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0700)
	if e != nil {
		return nil, e
	}
	n, e := io.Copy(out, io.LimitReader(f, info.Size()+1))
	if out.Close() != nil || e != nil || n != info.Size() {
		return nil, os.ErrInvalid
	}
	locked, e := img.pins.file(img.exe)
	if e != nil {
		return nil, e
	}
	hash := sha256.New()
	n, e = io.Copy(hash, io.LimitReader(locked, info.Size()+1))
	if e != nil || n != info.Size() || fmt.Sprintf("%x", hash.Sum(nil)) != xtbSHA256 || !img.clean() {
		return nil, os.ErrInvalid
	}
	ok = true
	return img, nil
}

var xtbCache struct {
	sync.Mutex
	image *xtbImage
}

// The application already serializes orbital jobs. The lease also makes
// shutdown wait for the final cancelled job to relinquish the pinned file.
func acquireXtb(source string) (string, func(), error) {
	xtbCache.Lock()
	old := xtbCache.image
	if old != nil && (old.source != source || !old.clean()) {
		old.close()
		xtbCache.image = nil
	}
	if xtbCache.image == nil {
		v, e := newXtbImage(source)
		if e != nil {
			xtbCache.Unlock()
			return "", nil, e
		}
		xtbCache.image = v
	}
	return xtbCache.image.exe, xtbCache.Unlock, nil
}
func closeXtbCache() {
	xtbCache.Lock()
	defer xtbCache.Unlock()
	if xtbCache.image != nil {
		xtbCache.image.close()
		xtbCache.image = nil
	}
}
