package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestRepair135TextEncoding(t *testing.T) {
	for _, c := range []struct {
		name  string
		bytes []byte
		text  string
		valid bool
	}{
		{"utf8", []byte("字段\nα"), "字段\nα", true},
		{"utf8-bom", append([]byte{239, 187, 191}, []byte("字段")...), "字段", true},
		{"utf16-le", []byte{255, 254, 0x57, 0x5b, 0xb5, 0x6b}, "字段", true},
		{"utf16-be", []byte{254, 255, 0x5b, 0x57, 0x6b, 0xb5}, "字段", true},
		{"surrogate-pair", []byte{255, 254, 0x3d, 0xd8, 0, 0xde}, "😀", true},
		{"empty", nil, "", true},
		{"broken-utf8-bom", []byte{239, 187, 191, 255}, "", false},
		{"unknown-legacy", []byte{0xd7, 0xd6, 0xb6, 0xce}, "", false},
		{"odd-utf16", []byte{255, 254, 65}, "", false},
		{"unpaired-high", []byte{255, 254, 0, 0xd8}, "", false},
		{"unpaired-low", []byte{255, 254, 0, 0xdc}, "", false},
		{"bad-pair", []byte{254, 255, 0xd8, 0, 0, 65}, "", false},
	} {
		t.Run(c.name, func(t *testing.T) {
			got, err := decodeText(c.bytes)
			if (err == nil) != c.valid || got != c.text {
				t.Fatalf("decode = %q, %v", got, err)
			}
			p := filepath.Join(t.TempDir(), "sample.mol")
			if err := os.WriteFile(p, c.bytes, 0600); err != nil {
				t.Fatal(err)
			}
			data, err := readFileData(p)
			if (err == nil) != c.valid || (!c.valid && data != nil) {
				t.Fatalf("read = %#v, %v", data, err)
			}
			saved, _ := os.ReadFile(p)
			if string(saved) != string(c.bytes) {
				t.Fatal("input changed")
			}
		})
	}
}
