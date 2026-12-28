package main

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"io"
	"io/fs"
	"path/filepath"
	"strings"

	"opendraw/internal/distribution"
)

// OpenDraw 2.0.0 uses Go 1.27.3, amd64, //go:embed all:frontend/dist.
// Read only PE headers and the declared read-only .rdata section. In
// particular, never search an Authenticode overlay for strings that happen
// to look like assets. A toolchain/layout change requires fresh review.
type section struct {
	base uint64
	data []byte
}

func rdata(f io.ReaderAt, n int64) (section, error) {
	bad := fmt.Errorf("unexpected Windows x64 .rdata layout")
	if n < 64 || n > distribution.MaxFile {
		return section{}, bad
	}
	read := func(off, count int64) []byte {
		if off < 0 || count < 0 || count > n || off > n-count {
			return nil
		}
		b := make([]byte, count)
		if _, err := f.ReadAt(b, off); err != nil {
			return nil
		}
		return b
	}
	le := binary.LittleEndian
	dos := read(0, 64)
	if dos == nil || string(dos[:2]) != "MZ" {
		return section{}, bad
	}
	pe := int64(le.Uint32(dos[60:]))
	head := read(pe, 24+32)
	if head == nil || string(head[:4]) != "PE\x00\x00" || le.Uint16(head[4:]) != 0x8664 || le.Uint16(head[24:]) != 0x20b {
		return section{}, bad
	}
	count, optional := int64(le.Uint16(head[6:])), int64(le.Uint16(head[20:]))
	if count < 1 || count > 96 || optional < 32 {
		return section{}, bad
	}
	image := le.Uint64(head[48:])
	headers := read(pe+24+optional, count*40)
	if headers == nil {
		return section{}, bad
	}
	var out section
	for i := 0; i < len(headers); i += 40 {
		h := headers[i : i+40]
		if string(h[:8]) != ".rdata\x00\x00" {
			continue
		}
		virtual := uint64(le.Uint32(h[12:]))
		size := int64(min(le.Uint32(h[8:]), le.Uint32(h[16:])))
		offset := int64(le.Uint32(h[20:]))
		if out.data != nil || le.Uint32(h[36:])&0xe0000000 != 0x40000000 || size < 48 || image+virtual < image || image+virtual+uint64(size) < image+virtual || offset < pe+24+optional+count*40 {
			return section{}, bad
		}
		out = section{image + virtual, read(offset, size)}
		if out.data == nil {
			return section{}, bad
		}
	}
	if out.data == nil {
		return section{}, bad
	}
	return out, nil
}

func (s section) at(addr, size uint64) []byte {
	pos := addr - s.base
	if pos > uint64(len(s.data)) || size > uint64(len(s.data))-pos {
		return nil
	}
	return s.data[pos : pos+size]
}

// Layout from Go's cmd/compile/internal/staticdata.WriteEmbed. Each x64
// record has two string headers followed by the compiler's private 16-byte
// hash. Recompute the full SHA-256 over actual bytes, ignoring that shortcut.
func (s section) frontend(want inventory) error {
	le := binary.LittleEndian
	prefix := []byte("frontend/dist/")
	seen := map[string]bool{}
	for i := 0; i <= len(s.data)-48; i += 8 {
		row := s.data[i : i+48]
		length := le.Uint64(row[8:])
		if length < uint64(len(prefix)) || length > 512 {
			continue
		}
		nameBytes := s.at(le.Uint64(row), length)
		if !bytes.HasPrefix(nameBytes, prefix) || nameBytes[len(nameBytes)-1] == '/' {
			continue
		}
		name := string(nameBytes)
		entry, ok := want[name]
		if !ok || seen[name] || uint64(entry.Size) != le.Uint64(row[24:]) {
			return fmt.Errorf("unexpected, repeated or resized embedded file %q", name)
		}
		data := s.at(le.Uint64(row[16:]), uint64(entry.Size))
		if entry.Size > 0 && data == nil || hashBytes(data) != entry.SHA256 {
			return fmt.Errorf("embedded bytes differ: %s", name)
		}
		seen[name] = true
	}
	if len(seen) == 0 || len(seen) != len(want) {
		return fmt.Errorf("matched %d of %d embedded files", len(seen), len(want))
	}
	return nil
}

func frontendSource(root string) (inventory, error) {
	files := inventory{}
	var total int64
	err := filepath.WalkDir(filepath.Join(root, "frontend", "dist"), func(path string, d fs.DirEntry, e error) error {
		if e != nil {
			return e
		}
		info, err := d.Info()
		if err != nil || linked(info) {
			return fmt.Errorf("link or inaccessible entry in frontend/dist")
		}
		if info.IsDir() {
			return nil
		}
		name, err := filepath.Rel(root, path)
		if err != nil {
			return err
		}
		name = filepath.ToSlash(name)
		if !strings.HasPrefix(name, "frontend/dist/") || len(name) > 512 || !fs.ValidPath(name) || strings.ContainsAny(name, "\r\n") || len(files) >= 10000 {
			return fmt.Errorf("unexpected embedded path")
		}
		f, n, err := locked(path, distribution.MaxFile)
		if err != nil {
			return err
		}
		defer f.Close()
		total += n
		if total > distribution.MaxFile {
			return fmt.Errorf("embedded tree exceeds executable limit")
		}
		h, err := distribution.Hash(f, n)
		if err != nil {
			return err
		}
		files[name] = distribution.File{Name: name, Size: n, SHA256: h}
		return nil
	})
	return files, err
}
