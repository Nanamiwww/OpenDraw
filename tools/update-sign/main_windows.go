// Offline Windows signing utility. The protected key lives outside the
// checkout. Only the verification key belongs in the source distribution.
package main

import (
	"archive/zip"
	"bytes"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
	"opendraw/internal/distribution"
)

func crypt(input []byte, protect bool) ([]byte, error) {
	if len(input) < 1 || len(input) > 4096 {
		return nil, distribution.ErrInvalid
	}
	in := windows.DataBlob{Size: uint32(len(input)), Data: &input[0]}
	var out windows.DataBlob
	var err error
	if protect {
		err = windows.CryptProtectData(&in, nil, nil, 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out)
	} else {
		err = windows.CryptUnprotectData(&in, nil, nil, 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out)
	}
	if err != nil {
		return nil, err
	}
	defer windows.LocalFree(windows.Handle(unsafe.Pointer(out.Data)))
	buf := unsafe.Slice(out.Data, out.Size)
	defer clear(buf)
	return bytes.Clone(buf), nil
}

func create(path string) error {
	pub, key, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		return err
	}
	defer clear(key)
	protected, err := crypt(key, true)
	if err != nil {
		return err
	}
	test, err := crypt(protected, false)
	if err != nil {
		return err
	}
	defer clear(test)
	if !bytes.Equal(test, key) {
		return distribution.ErrInvalid
	}
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	if _, err = f.Write(protected); err != nil {
		f.Close()
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	fmt.Println(hex.EncodeToString(pub))
	return nil
}

func writeZip(out *os.File, z *zip.ReadCloser, data []byte, name string) error {
	w := zip.NewWriter(out)
	for _, entry := range z.File {
		if err := w.Copy(entry); err != nil {
			return err
		}
	}
	h := zip.FileHeader{Name: name, Method: zip.Deflate}
	h.SetModTime(time.Date(2000, 1, 1, 0, 0, 0, 0, time.UTC))
	f, e := w.CreateHeader(&h)
	if e != nil {
		return e
	}
	if _, e = f.Write(data); e != nil {
		return e
	}
	return w.Close()
}
func sign(keyPath, path, version, edition, expected string) error {
	if !distribution.Version(version) || !distribution.ValidDigest(expected) {
		return distribution.ErrInvalid
	}
	src, e := os.Open(keyPath)
	if e != nil {
		return e
	}
	blob, e := io.ReadAll(io.LimitReader(src, 4097))
	src.Close()
	if e != nil {
		return e
	}
	key, e := crypt(blob, false)
	if e != nil {
		return e
	}
	defer clear(key)
	if len(key) != ed25519.PrivateKeySize || hex.EncodeToString(key[32:]) != expected {
		return errors.New("release key mismatch")
	}
	z, e := zip.OpenReader(path)
	if e != nil {
		return e
	}
	defer z.Close()
	p, e := distribution.Read(&z.Reader, version, edition, nil)
	if e != nil {
		return e
	}
	signed, e := p.Manifest.Sign(key)
	if e != nil {
		return e
	}
	tmp, e := os.CreateTemp(filepath.Dir(path), ".signed-*.zip")
	if e != nil {
		return e
	}
	defer os.Remove(tmp.Name())
	e = writeZip(tmp, z, signed, distribution.Folder(version, edition)+"/"+distribution.ManifestName)
	closeErr := tmp.Close()
	if e != nil {
		return e
	}
	if closeErr != nil {
		return closeErr
	}
	z.Close()
	final, e := zip.OpenReader(tmp.Name())
	if e != nil {
		return e
	}
	_, e = distribution.Read(&final.Reader, version, edition, ed25519.PublicKey(key[32:]))
	final.Close()
	if e != nil {
		return e
	}
	return os.Rename(tmp.Name(), path)
}
func run() error {
	initKey := flag.Bool("init", false, "create the protected key once")
	key := flag.String("key", "", "DPAPI file outside the checkout")
	archive := flag.String("archive", "", "temporary package to sign")
	version := flag.String("version", "", "stable release")
	edition := flag.String("edition", "", "desktop or mcp")
	expected := flag.String("public", "", "pinned Ed25519 public key (hex)")
	flag.Parse()
	if !filepath.IsAbs(*key) || !strings.HasSuffix(*key, ".dpapi") {
		return errors.New("an absolute key path ending in .dpapi is required")
	}
	if *initKey {
		return create(*key)
	}
	return sign(*key, *archive, *version, *edition, *expected)
}
func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
