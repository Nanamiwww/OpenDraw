package main

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"opendraw/internal/distribution"
)

// Test only the release-metadata comparison here. The checked ZIP and signer
// are injected values, not evidence of any real signature or publisher.
func TestReleaseReceiptFilters(t *testing.T) {
	const version = "2.0.0"
	name := distribution.Asset(version, "desktop")
	archiveDigest, cert := hashBytes([]byte("independent ZIP")), hashBytes([]byte("approved certificate"))
	sig := signature{Status: "trusted-offline", CertificateSHA256: cert, Publisher: "Example", TimeAuthority: "Example", VerifiedAsOfUTC: "2030-01-01T00:00:00Z"}
	d := delivery{Edition: "desktop", ArchiveBytes: 400, ArchiveSHA256: archiveDigest, UpdateManifest: "verified-desktop", Signatures: map[string]signature{"OpenDraw.exe": sig}}
	rows := []byte(archiveDigest + "  " + name + "\r\n")
	receipt := func(rows []byte) []byte {
		asset := func(name, hash string, size int) map[string]any {
			return map[string]any{"name": name, "digest": "sha256:" + hash, "state": "uploaded", "size": size, "browser_download_url": distribution.Releases + "/download/v" + version + "/" + name}
		}
		r := map[string]any{"tag_name": "v" + version, "draft": false, "prerelease": false, "html_url": distribution.Releases + "/tag/v" + version,
			"assets": []any{asset(name, archiveDigest, 400), asset("SHA256SUMS.txt", hashBytes(rows), len(rows))}}
		data, e := json.Marshal(r)
		if e != nil {
			t.Fatal(e)
		}
		return data
	}
	proper := receipt(rows)
	if err := d.verifyStable(version, cert, proper, rows); err != nil {
		t.Fatal(err)
	}
	for _, change := range [][2]string{
		{`"draft":false`, `"draft":true`}, {`"draft":false`, `"draft":true,"draft":false`},
		{`"prerelease":false`, `"prerelease":true`}, {`"prerelease":false`, `"unrelated":false`},
		{"github.com/Nanamiwww/", "github.com/example/"}, {"/download/v2.0.0/", "/download/v2.0.1/"},
		{"uploaded", "new"}, {`"size":400`, `"size":399`}, {archiveDigest, cert}, {`"tag_name":"v2.0.0"`, `"tag_name":"v2.0.1"`},
	} {
		changed := bytes.Replace(proper, []byte(change[0]), []byte(change[1]), 1)
		if d.verifyStable(version, cert, changed, rows) == nil {
			t.Errorf("accepted %v", change)
		}
	}
	for _, bad := range [][]byte{append(bytes.Clone(rows), rows...), []byte(cert + "  " + name), []byte(archiveDigest + "  other.zip"), []byte("malformed")} {
		if d.verifyStable(version, cert, receipt(bad), bad) == nil {
			t.Error("accepted wrong checksum evidence")
		}
	}
	if d.verifyStable(version, archiveDigest, proper, rows) == nil {
		t.Error("accepted other certificate")
	}
	for _, bad := range []signature{{Status: "unsigned"}, {Status: "trusted-offline", Publisher: sig.Publisher, CertificateSHA256: cert}} {
		d.Signatures["OpenDraw.exe"] = bad
		if d.verifyStable(version, cert, proper, rows) == nil {
			t.Error("accepted unsigned or untimestamped binary")
		}
	}
	d.Signatures["OpenDraw.exe"] = sig
	d.UpdateManifest = "verified-mcp"
	if d.verifyStable(version, cert, proper, rows) == nil {
		t.Error("accepted different signed edition")
	}
	if _, err := check(options{stable: true, edition: "lab"}); err == nil {
		t.Error("lab used as update")
	}
}

func tinyZip(t *testing.T, entries ...string) *zip.Reader {
	t.Helper()
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	for _, name := range entries {
		f, err := z.Create("OpenDraw-2.0.0/" + name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = f.Write([]byte("inert")); err != nil {
			t.Fatal(err)
		}
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}
	r, err := zip.NewReader(bytes.NewReader(b.Bytes()), int64(b.Len()))
	if err != nil {
		t.Fatal(err)
	}
	return r
}

func TestUpdateRequiresRealSignedManifest(t *testing.T) {
	d := delivery{Edition: "desktop"}
	basic := []string{"OpenDraw.exe", "OpenDraw-Manual.html", "LICENSE"}
	if err := d.inventory(tinyZip(t, basic...), "2.0.0", false); err != nil {
		t.Fatal(err)
	}
	if d.UpdateManifest != "absent" {
		t.Fatal("invented a manifest")
	}
	if err := d.inventory(tinyZip(t, basic...), "2.0.0", true); err == nil {
		t.Fatal("unsigned archive passed stable checks")
	}
	for _, extra := range []string{"OpenDraw.update.json", "License", "LICENSE", "../name", "runtime/node.exe", "sidecar.exe"} {
		files := append([]string{extra}, basic...)
		if err := d.inventory(tinyZip(t, files...), "2.0.0", false); err == nil {
			t.Errorf("accepted %s", extra)
		}
	}
	if d.sourceFiles("../..") == nil {
		t.Fatal("accepted missing notices")
	}
	d.Files = inventory{"runtime/node.exe": {}}
	d.Edition = "mcp"
	if d.trees() == nil {
		t.Fatal("accepted incomplete Node tree")
	}
	d.Edition = "lab"
	if d.trees() == nil {
		t.Fatal("accepted incomplete lab tree")
	}
}

func TestDirectoryMatchesEveryArchiveEntry(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "data")
	write := func(p, v string) {
		t.Helper()
		if err := os.WriteFile(p, []byte(v), 0600); err != nil {
			t.Fatal(err)
		}
	}
	files := inventory{"data": {Name: "data", Size: 4, SHA256: hashBytes([]byte("body"))}}
	check := func() error { return checkTree(dir, files, func(string, *os.File) error { return nil }) }
	if check() == nil {
		t.Fatal("accepted missing data")
	}
	write(path, "body")
	if err := check(); err != nil {
		t.Fatal(err)
	}
	write(path, "text")
	if check() == nil {
		t.Fatal("accepted modified data of the same size")
	}
	write(path, "body")
	write(filepath.Join(dir, "other"), "irrelevant")
	if check() == nil {
		t.Fatal("accepted extra data")
	}
}

func TestMetadataBounds(t *testing.T) {
	for _, bad := range []string{`{"a":false,"A":true}`, `{"a":1} {}`, strings.Repeat("[", 35) + strings.Repeat("]", 35), `{"a":[{"s":2,"s":3}]}`} {
		if unambiguousJson([]byte(bad)) {
			t.Errorf("accepted ambiguous document %q", bad)
		}
	}
}
