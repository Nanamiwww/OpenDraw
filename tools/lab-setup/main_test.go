package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"fmt"
	"io/fs"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestInputPolicies(t *testing.T) {
	for _, a := range inputs {
		u, e := url.Parse(a.url)
		if e != nil || !allowed(u) || len(a.digest) != 64 || a.bytes < 1 {
			t.Fatal(a.url)
		}
	}
	for _, bad := range []string{"http://github.com/", "https://github.com.example.com/", "https://user@github.com/", "https://github.com:9999/", "file:///local"} {
		u, e := url.Parse(bad)
		if e == nil && allowed(u) {
			t.Fatal(bad)
		}
	}
	for _, bad := range []string{"/abc", "../a", "thing/../../b", "C:/tmp/file", "a:b", "..\\name", ".", "a\nb", "a\rb"} {
		if _, e := destination("3d", bad); e == nil {
			t.Fatal(bad)
		}
	}
	if _, e := destination("mcp", "random.zip"); e == nil {
		t.Fatal("MCP prefix")
	}
	if x, e := destination("xtb", "stage/bin/cpx.exe"); e != nil || x != "" {
		t.Fatal("unexpected executable")
	}
	if x, e := destination("xtb", "stage/share/licenses/xtb/COPYING.LESSER"); e != nil || x != "OpenDraw-xTB/stage/share/licenses/xtb/COPYING.LESSER" {
		t.Fatal("missing notice")
	}
}

func TestExistingAndCorrupt(t *testing.T) {
	parent := t.TempDir()
	if err := os.Mkdir(filepath.Join(parent, output), 0700); err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(parent, output, "user.txt")
	if err := os.WriteFile(target, []byte("my document"), 0600); err != nil {
		t.Fatal(err)
	}
	if assemble(parent, false) == nil {
		t.Fatal("expected conflict")
	}
	if b, e := os.ReadFile(target); e != nil || string(b) != "my document" {
		t.Fatal("changed file")
	}
	parent = t.TempDir()
	if assemble(parent, false) == nil {
		t.Fatal("missing inputs")
	}
	if names, err := os.ReadDir(parent); err != nil || len(names) != 0 {
		t.Fatal(names, err)
	}
	if err := os.Mkdir(filepath.Join(parent, cache), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(parent, cache, "dummy.zip"), []byte("broken"), 0600); err != nil {
		t.Fatal(err)
	}
	dir, e := os.OpenRoot(parent)
	if e != nil {
		t.Fatal(e)
	}
	defer dir.Close()
	if _, e = readInput(dir, archive{"https://github.com/dummy.zip", strings.Repeat("0", 64), "3d", 6}, true); e == nil || !strings.Contains(e.Error(), "SHA-256") {
		t.Fatal("corrupt archive accepted")
	}
	if e = verify(dir); e == nil {
		t.Fatal("unexpected contents accepted")
	}
}
func TestExtractionErrors(t *testing.T) {
	for _, name := range []string{"../file", "stray\\file", "dup"} {
		var b bytes.Buffer
		z := zip.NewWriter(&b)
		for range 2 {
			w, e := z.Create(name)
			if e != nil {
				t.Fatal(e)
			}
			if _, e = w.Write([]byte("test")); e != nil {
				t.Fatal(e)
			}
		}
		if e := z.Close(); e != nil {
			t.Fatal(e)
		}
		root, e := os.OpenRoot(t.TempDir())
		if e != nil {
			t.Fatal(e)
		}
		if e = extract(root, "3d", b.Bytes()); e == nil {
			t.Fatal(name)
		}
		if name == "dup" {
			data, e := fs.ReadFile(root.FS(), "OpenDraw-3D/dup")
			if e != nil || string(data) != "test" {
				t.Fatal("duplicate overwrite")
			}
		}
		root.Close()
	}
}

func TestFixedLength(t *testing.T) {
	for _, bad := range []string{"aa", "aaaa"} {
		if _, e := readExact(strings.NewReader(bad), 3); e == nil {
			t.Fatal("size check")
		}
	}
	if data, e := readExact(strings.NewReader("abc"), 3); e != nil || string(data) != "abc" {
		t.Fatal(e)
	}
}
func TestPartialFolderPreserved(t *testing.T) {
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	w, e := z.Create("sample.chemdoc")
	if e != nil {
		t.Fatal(e)
	}
	if _, e = w.Write([]byte("keep me")); e != nil {
		t.Fatal(e)
	}
	if e = z.Close(); e != nil {
		t.Fatal(e)
	}
	parent := t.TempDir()
	d := filepath.Join(parent, cache)
	if e = os.Mkdir(d, 0700); e != nil {
		t.Fatal(e)
	}
	if e = os.WriteFile(filepath.Join(d, "dummy.zip"), b.Bytes(), 0600); e != nil {
		t.Fatal(e)
	}
	old := inputs
	defer func() { inputs = old }()
	inputs = []archive{{"https://github.com/dummy.zip", fmt.Sprintf("%x", sha256.Sum256(b.Bytes())), "3d", int64(b.Len())}}
	if assemble(parent, false) == nil {
		t.Fatal("incomplete tree accepted")
	}
	names, e := filepath.Glob(filepath.Join(parent, ".opendraw-lab-*", "OpenDraw-3D", "sample.chemdoc"))
	if e != nil || len(names) != 1 {
		t.Fatal("nonempty staging directory lost")
	}
	if b, e := os.ReadFile(names[0]); e != nil || string(b) != "keep me" {
		t.Fatal("data loss")
	}
}
