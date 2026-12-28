package main

import (
	"encoding/binary"
	"io"
	"os"
)

type fontGrant struct {
	path string
	info os.FileInfo
}

func openFontFile(path string, expected os.FileInfo) (*os.File, os.FileInfo, error) {
	unpin, err := holdFileParents(path)
	if err != nil {
		return nil, nil, err
	}
	defer unpin()
	entry, err := os.Lstat(path)
	if err != nil || !entry.Mode().IsRegular() || entry.Size() < 12 || entry.Size() > 1<<32 {
		return nil, nil, os.ErrInvalid
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, nil, err
	}
	st, err := f.Stat()
	if err != nil || !unchangedFile(entry, st) || expected != nil && !unchangedFile(expected, st) ||
		!fontContainer(f, st.Size()) {
		f.Close()
		return nil, nil, os.ErrInvalid
	}
	return f, st, nil
}

// Inspect SFNT and collection directories without loading outlines. The
// JavaScript reader uses offsets from the beginning of the entire file,
// including for tables shared between faces of a collection.
func fontContainer(r io.ReaderAt, size int64) bool {
	var head [12]byte
	if _, err := r.ReadAt(head[:], 0); err != nil {
		return false
	}
	be := binary.BigEndian
	offsets := []int64{0}
	if string(head[:4]) == "ttcf" {
		version, count := be.Uint32(head[4:]), be.Uint32(head[8:])
		if version != 0x00010000 && version != 0x00020000 || count == 0 || count > 256 {
			return false
		}
		list := make([]byte, 4*count)
		if _, err := r.ReadAt(list, 12); err != nil {
			return false
		}
		offsets = make([]int64, count)
		for i := range offsets {
			offsets[i] = int64(be.Uint32(list[4*i:]))
			if offsets[i] < int64(12+len(list)) || offsets[i] > size-12 {
				return false
			}
		}
	}
	tables := 0
	for _, offset := range offsets {
		if offset > 0 {
			if _, err := r.ReadAt(head[:], offset); err != nil {
				return false
			}
		}
		switch string(head[:4]) {
		case "\x00\x01\x00\x00", "true", "OTTO":
		default:
			return false
		}
		n := int(be.Uint16(head[4:]))
		tables += n
		if n == 0 || n > 4095 || tables > 16384 || offset+12+16*int64(n) > size {
			return false
		}
		dir := make([]byte, 16*n)
		if _, err := r.ReadAt(dir, offset+12); err != nil {
			return false
		}
		for i := 0; i < len(dir); i += 16 {
			start, length := int64(be.Uint32(dir[i+8:])), int64(be.Uint32(dir[i+12:]))
			if start+length > size {
				return false
			}
		}
	}
	return true
}
