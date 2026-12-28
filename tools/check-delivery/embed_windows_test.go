package main

import (
	"bytes"
	"encoding/binary"
	"testing"

	"opendraw/internal/distribution"
)

func TestEmbeddedAssetsStayInReadOnlySection(t *testing.T) {
	const name = "frontend/dist/exact.js"
	const payload = "source content"
	const image = uint64(0x140000000)
	const base = image + 0x3000
	const first = 512
	const table = 64 + 24 + 0xf0
	// Synthetic in-memory header and one Go embed.FS record. There is no
	// executable section and the buffer is never written to disk.
	file := make([]byte, 1024)
	le := binary.LittleEndian
	copy(file, "MZ")
	le.PutUint32(file[60:], 64)
	copy(file[64:], "PE\x00\x00")
	le.PutUint16(file[68:], 0x8664)
	le.PutUint16(file[70:], 1)
	le.PutUint16(file[84:], 0xf0)
	le.PutUint16(file[88:], 0x20b)
	le.PutUint64(file[112:], image)
	h := file[table:]
	copy(h, ".rdata")
	le.PutUint32(h[8:], 256)
	le.PutUint32(h[12:], 0x3000)
	le.PutUint32(h[16:], 256)
	le.PutUint32(h[20:], first)
	le.PutUint32(h[36:], 0x40000040)
	record := file[first:]
	le.PutUint64(record, base+96)
	le.PutUint64(record[8:], uint64(len(name)))
	le.PutUint64(record[16:], base+128)
	le.PutUint64(record[24:], uint64(len(payload)))
	copy(record[96:], name)
	copy(record[128:], payload)
	copy(record[320:], payload) // overlay decoy, outside .rdata
	in := inventory{name: {Name: name, SHA256: hashBytes([]byte(payload)), Size: int64(len(payload))}}
	inspect := func(data []byte) error {
		s, err := rdata(bytes.NewReader(data), int64(len(data)))
		if err != nil {
			return err
		}
		return s.frontend(in)
	}
	if err := inspect(file); err != nil {
		t.Fatal(err)
	}
	for _, edit := range []func([]byte){
		func(b []byte) { b[first+128] ^= 1 },
		func(b []byte) { le.PutUint64(b[first+16:], base+320) },
		func(b []byte) { le.PutUint64(b[first+16:], ^uint64(0)) },
		func(b []byte) { le.PutUint64(b[first+24:], ^uint64(0)) },
		func(b []byte) { copy(b[first+48:first+96], b[first:first+48]) },
		func(b []byte) { b[first+96] = 0 },
		func(b []byte) { le.PutUint32(b[table+36:], 0xc0000040) },
		func(b []byte) { le.PutUint32(b[table+20:], ^uint32(0)) },
		func(b []byte) { le.PutUint64(b[112:], ^uint64(0)) },
	} {
		changed := bytes.Clone(file)
		edit(changed)
		if inspect(changed) == nil {
			t.Fatal("accepted malformed metadata or a different payload")
		}
	}
	for n := 0; n < 768; n++ {
		if inspect(file[:n]) == nil {
			t.Fatalf("accepted truncated bytes at %d", n)
		}
	}
	if _, err := rdata(bytes.NewReader(file), distribution.MaxFile+1); err == nil {
		t.Fatal("accepted oversized program")
	}
}

func TestEmbeddedTableRequiresEveryFile(t *testing.T) {
	if (section{}).frontend(inventory{"frontend/dist/one": {}}) == nil {
		t.Error("accepted empty table")
	}
}
