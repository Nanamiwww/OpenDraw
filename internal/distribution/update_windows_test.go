package distribution

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"golang.org/x/sys/windows"
)

const oldVersion = "1.0.44"
const newVersion = "1.0.45"

type fixture struct {
	dir, edition string
	key          ed25519.PrivateKey
	pub          ed25519.PublicKey
	older, newer map[string]string
	pkg          *Pending
}

func must(t *testing.T, e error) {
	t.Helper()
	if e != nil {
		t.Fatal(e)
	}
}
func digest(data string) string { return fmt.Sprintf("%x", sha256.Sum256([]byte(data))) }
func content(t *testing.T, version, edition string, key ed25519.PrivateKey, exe string) map[string]string {
	files := map[string]string{
		"OpenDraw.exe": exe, "LICENSE": "license-" + version, "OpenDraw-Manual.html": "guide-" + version,
		"docs/naming-guide.md": "reference-" + version, "aspirin.chemdoc": "example-" + version,
	}
	if edition == MCP {
		for _, n := range []string{"runtime/node.exe", "runtime/LICENSE-node.txt", "mcp/server.mjs", "mcp/worker.mjs", "frontend/dist/lib/RDKit_minimal.wasm",
			"python/opendraw.py", "frontend/dist/models/aqueous.json.gz", "frontend/dist/lib/opsin/opsin.dat",
			"frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv"} {
			files[n] = n + version
		}
	}
	if version == oldVersion {
		files["docs/legacy.md"] = "old"
	} else {
		files["docs/current.md"] = "new"
		files["reaction-worksheet.rxn"] = "reaction"
		files["simulated-abs.tsv"] = "data"
	}
	m := Manifest{Format: 1, Version: version, Edition: edition}
	for name, data := range files {
		m.Files = append(m.Files, File{name, int64(len(data)), digest(data)})
	}
	slices.SortFunc(m.Files, func(a, b File) int { return strings.Compare(a.Name, b.Name) })
	b, e := m.Sign(key)
	must(t, e)
	files[ManifestName] = string(b)
	return files
}
func zipData(t *testing.T, files map[string]string, edition, extra string, mode os.FileMode) string {
	var out bytes.Buffer
	z := zip.NewWriter(&out)
	for name, body := range files {
		w, e := z.Create(Folder(newVersion, edition) + "/" + name)
		must(t, e)
		_, e = io.WriteString(w, body)
		must(t, e)
	}
	if extra != "" {
		h := zip.FileHeader{Name: extra}
		h.SetMode(mode)
		w, e := z.CreateHeader(&h)
		must(t, e)
		_, e = io.WriteString(w, "fake")
		must(t, e)
	}
	must(t, z.Close())
	return out.String()
}
func pending(t *testing.T, archive, edition string) *Pending {
	f, e := os.CreateTemp(t.TempDir(), "test-*")
	must(t, e)
	_, e = io.WriteString(f, archive)
	must(t, e)
	p := &Pending{f, int64(len(archive)), newVersion, edition, "sha256:" + digest(archive)}
	t.Cleanup(p.Close)
	return p
}
func put(t *testing.T, dir string, files map[string]string) {
	for name, content := range files {
		dest := filepath.Join(dir, name)
		must(t, os.MkdirAll(filepath.Dir(dest), 0700))
		must(t, os.WriteFile(dest, []byte(content), 0600))
	}
}
func demo(t *testing.T, edition string) fixture {
	pub, key, e := ed25519.GenerateKey(rand.Reader)
	must(t, e)
	// Production passes filepath.Dir(os.Executable()), which is clean. A
	// GOTMPDIR containing slashes can leave t.TempDir with mixed separators.
	f := fixture{dir: filepath.Clean(t.TempDir()), edition: edition, key: key, pub: pub}
	f.older = content(t, oldVersion, edition, key, "old binary")
	f.newer = content(t, newVersion, edition, key, "new binary")
	put(t, f.dir, f.older)
	f.pkg = pending(t, zipData(t, f.newer, edition, "", 0), edition)
	return f
}
func check(t *testing.T, dir string, files map[string]string) {
	t.Helper()
	for n, expected := range files {
		b, e := os.ReadFile(filepath.Join(dir, n))
		must(t, e)
		if string(b) != expected {
			t.Fatalf("unexpected content of %s", n)
		}
	}
}
func TestRejectUncleanInstallDirectory(t *testing.T) {
	f := demo(t, Desktop)
	// A mixed path still resolves to this fixture, but must be rejected
	// before any replacement or backup is attempted.
	alias := filepath.ToSlash(f.dir)
	if alias == f.dir || filepath.Clean(alias) != f.dir {
		t.Fatal("invalid directory fixture")
	}
	if e := f.pkg.Install(alias, oldVersion, f.pub); !errors.Is(e, ErrInvalid) {
		t.Fatalf("unclean directory: %v", e)
	}
	check(t, f.dir, f.older)
	backups, e := filepath.Glob(filepath.Join(f.dir, "OpenDraw-backup-*"))
	must(t, e)
	if len(backups) != 0 {
		t.Fatal("unexpected backup")
	}
}

func requireTemporaryRestartManager(t *testing.T) {
	t.Helper()
	if os.Getenv("OPENDRAW_TEST_RESTART_MANAGER") != "CHECK_TEMPORARY_RUNTIME_ONLY" {
		t.Skip("opt in to a Windows Restart Manager query on a temporary MCP runtime")
	}
}

func TestInstallAndBackup(t *testing.T) {
	// Use the original Install entry point for both live branches. The
	// isolated MCP branch changes only the occupancy query, which also has
	// a separate failure-path test in TestTransactionRuntimeOccupancy.
	for _, name := range []string{Desktop, MCP, "mcp-isolated"} {
		t.Run(name, func(t *testing.T) {
			edition := name
			if name == MCP {
				requireTemporaryRestartManager(t)
			} else if name == "mcp-isolated" {
				edition = MCP
			}
			f := demo(t, edition)
			checks := 0
			install := func(current string) error {
				if name != "mcp-isolated" {
					return f.pkg.Install(f.dir, current, f.pub)
				}
				return f.pkg.transact(f.dir, current, f.pub, moveNew, moveNew, func(path string) bool {
					checks++
					if path != filepath.Join(f.dir, "runtime", "node.exe") {
						t.Fatal("unexpected occupancy target")
					}
					return true
				})
			}
			personal := map[string]string{"untouched.chemdoc": "synthetic", "docs/custom.md": "user text", "notes/test.txt": "notes"}
			put(t, f.dir, personal)
			must(t, install(oldVersion))
			check(t, f.dir, f.newer)
			check(t, f.dir, personal)
			backups, e := filepath.Glob(filepath.Join(f.dir, "OpenDraw-backup-*"))
			must(t, e)
			if len(backups) != 1 {
				t.Fatal("backup count", len(backups))
			}
			check(t, backups[0], f.older)
			stages, e := filepath.Glob(filepath.Join(f.dir, ".OpenDraw-stage-*"))
			must(t, e)
			if len(stages) != 0 {
				t.Fatal("staging directories left after update")
			}
			if _, e := os.Stat(filepath.Join(f.dir, "docs", "legacy.md")); !os.IsNotExist(e) {
				t.Fatal("legacy file not moved")
			}
			if e := install(newVersion); e == nil {
				t.Fatal("replay")
			}
			if name == "mcp-isolated" && checks != 1 {
				t.Fatal("expected one runtime query before replacement and none for replay", checks)
			}
		})
	}
}
func TestRollbackEveryStep(t *testing.T) {
	f := demo(t, Desktop)
	for failure := 1; failure <= len(f.newer)+len(f.older); failure++ {
		count := 0
		e := f.pkg.install(f.dir, oldVersion, f.pub, func(from *os.File, to string) error {
			count++
			if count == failure {
				return os.ErrPermission
			}
			return moveNew(from, to)
		})
		if !errors.Is(e, ErrBusy) || count != failure {
			t.Fatalf("step %d/%d: %v", count, failure, e)
		}
		check(t, f.dir, f.older)
		if _, e := os.Stat(filepath.Join(f.dir, "docs/current.md")); !os.IsNotExist(e) {
			t.Fatal("unexpected leftover")
		}
		dirs, _ := os.ReadDir(f.dir)
		for _, d := range dirs {
			if strings.Contains(d.Name(), "-stage-") || strings.Contains(d.Name(), "-backup-") {
				t.Fatal("left temporary directory", d.Name())
			}
		}
	}
}
func TestRollbackCollisionKeepsBothCopies(t *testing.T) {
	f := demo(t, Desktop)
	var first, backup string
	// After the executable was backed up, another writer claimed the old
	// name. Neither its file nor the signed backup belongs to cleanup.
	err := f.pkg.install(f.dir, oldVersion, f.pub, func(from *os.File, to string) error {
		if first != "" {
			must(t, os.WriteFile(first, []byte("external file"), 0600))
			return os.ErrPermission
		}
		first, backup = from.Name(), to
		return moveNew(from, to)
	})
	if !errors.Is(err, ErrRestore) {
		t.Fatal(err)
	}
	verify := func(path, expected string) {
		got, err := os.ReadFile(path)
		must(t, err)
		if string(got) != expected {
			t.Fatal("lost file", filepath.Base(path))
		}
	}
	verify(first, "external file")
	verify(backup, f.older["OpenDraw.exe"])
	stages, err := filepath.Glob(filepath.Join(f.dir, ".OpenDraw-stage-*"))
	must(t, err)
	if len(stages) != 1 {
		t.Fatal("missing new files")
	}
	check(t, stages[0], f.newer)
	check(t, filepath.Join(stages[0], "previous"), f.older)
}
func TestRefuseLocalChanges(t *testing.T) {
	for _, name := range []string{"OpenDraw.exe", ManifestName, "aspirin.chemdoc", "docs/current.md"} {
		f := demo(t, Desktop)
		data := map[string]string{name: "user change"}
		put(t, f.dir, data)
		if e := f.pkg.Install(f.dir, oldVersion, f.pub); !errors.Is(e, ErrChanged) {
			t.Fatalf("collision %s: %v", name, e)
		}
		check(t, f.dir, data)
	}
	f := demo(t, Desktop)
	release, e := Hold(filepath.Join(f.dir, "OpenDraw.exe"))
	must(t, e)
	defer release()
	if e = f.pkg.Install(f.dir, oldVersion, f.pub); !errors.Is(e, ErrBusy) {
		t.Fatalf("shared app %v", e)
	}
	check(t, f.dir, f.older)
	other := demo(t, MCP)
	if e = other.pkg.Install(f.dir, oldVersion, other.pub); e == nil {
		t.Fatal("wrong signer")
	}
	wrong := content(t, newVersion, MCP, f.key, "new")
	if e = pending(t, zipData(t, wrong, MCP, "", 0), MCP).Install(f.dir, oldVersion, f.pub); !errors.Is(e, ErrInvalid) {
		t.Fatal("edition mismatch", e)
	}
}
func TestRefuseBadPathsAndSignatures(t *testing.T) {
	f := demo(t, Desktop)
	folder := Folder(newVersion, Desktop) + "/"
	for _, name := range []string{"../bad", "C:/bad", "./OpenDraw.exe", "docs/a.md:evil", "docs/CON.md", "docs/COM2.md", "not-a-document.txt", "LICENSE", "opendraw.exe", "docs\\\\a.md", "file.chemdoc.", "runtime/node.exe"} {
		p := pending(t, zipData(t, f.newer, Desktop, folder+name, 0600), Desktop)
		if _, e := p.Inspect(f.pub); e == nil {
			t.Fatal("unexpected file", name)
		}
	}
	p := pending(t, zipData(t, f.newer, Desktop, folder+"docs/link.md", os.ModeSymlink|0600), Desktop)
	if _, e := p.Inspect(f.pub); e == nil {
		t.Fatal("symlink")
	}
	if _, e := f.pkg.Inspect(nil); e == nil {
		t.Fatal("unsigned")
	}
	if _, e := f.pkg.Inspect(PublicKey()); e == nil {
		t.Fatal("untrusted release")
	}
	if _, e := f.pkg.Inspect(f.pub); e != nil {
		t.Fatal(e)
	}
	f.newer["LICENSE"] = "changed"
	if _, e := pending(t, zipData(t, f.newer, Desktop, "", 0), Desktop).Inspect(f.pub); e == nil {
		t.Fatal("substitution")
	}
	f.newer[ManifestName] += " "
	if _, e := Verify([]byte(f.newer[ManifestName]), f.pub); e == nil {
		t.Fatal("tampering")
	}
	delete(f.newer, ManifestName)
	if _, e := pending(t, zipData(t, f.newer, Desktop, "", 0), Desktop).Inspect(f.pub); e == nil {
		t.Fatal("unsigned package")
	}
	f.pkg.File.WriteAt([]byte("X"), 10)
	if _, e := f.pkg.Inspect(f.pub); e == nil {
		t.Fatal("staged archive changed")
	}
}

func TestVersionAndOrigin(t *testing.T) {
	for _, s := range []string{"01.2.3", "1.0", "1.0.43-beta", "v1.0.43", "1.2.99999", "1.2.3\\n", "1.2.-1", "1.0.43+ci"} {
		if Version(s) {
			t.Fatal(s)
		}
	}
	if !Newer("1.0.100", "1.0.99") || Newer("1.0.43", oldVersion) || Newer(oldVersion, oldVersion) {
		t.Fatal("numeric ordering")
	}
	if len(PublicKey()) != ed25519.PublicKeySize {
		t.Fatal("pinned key")
	}
	for _, u := range []string{"http://api.github.com/", "https://example.test/", "https://github.com@objects.githubusercontent.com/path", "https://github.com:443/x", "https://github.com.example.test/", "https://api.github.com/other", "file:///disk"} {
		parsed, e := url.Parse(u)
		must(t, e)
		if allowedURL(parsed) {
			t.Fatal(u)
		}
	}
	for _, r := range []Release{{Tag: "v" + newVersion, Draft: true}, {Tag: "v" + newVersion, Preview: true}, {Tag: "v1.0.90-beta"}, {Tag: "1.2.3"}} {
		if r.Version() != "" {
			t.Fatal("unstable release")
		}
	}
}

type fake func(*http.Request) (*http.Response, error)

func (fn fake) RoundTrip(r *http.Request) (*http.Response, error) { return fn(r) }
func asset(name, content string) AssetInfo {
	return AssetInfo{name, int64(len(content)), "uploaded", "sha256:" + digest(content)}
}
func TestDownload(t *testing.T) {
	f := demo(t, Desktop)
	blob := zipData(t, f.newer, Desktop, "", 0)
	name := Asset(newVersion, Desktop)
	checksum := digest(blob) + "  " + name + "\r\n"
	r := Release{Tag: "v" + newVersion, Assets: []AssetInfo{asset(name, blob), asset(sums, checksum)}}
	requests := 0
	source := Source{Transport: fake(func(req *http.Request) (*http.Response, error) {
		requests++
		if req.Header.Get("Cookie") != "" || req.Header.Get("Authorization") != "" || req.Header.Get("User-Agent") != "OpenDraw-Update" {
			t.Fatal("request privacy")
		}
		var b string
		switch req.URL.String() {
		case latest:
			raw, _ := json.Marshal(r)
			b = string(raw)
		case Releases + "/download/" + r.Tag + "/" + sums:
			b = checksum
		case Releases + "/download/" + r.Tag + "/" + name:
			b = blob
		default:
			t.Fatal("unexpected network destination")
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(b)), ContentLength: int64(len(b))}, nil
	})}
	ctx := context.Background()
	release, e := source.Latest(ctx)
	must(t, e)
	p, e := source.Download(ctx, release, oldVersion, Desktop, f.pub)
	must(t, e)
	p.Close()
	if requests != 3 {
		t.Fatal(requests)
	}
	if _, e = source.Download(ctx, release, newVersion, Desktop, f.pub); e == nil || requests != 3 {
		t.Fatal("downgrade")
	}
	release.Assets = append(release.Assets, release.Assets[0])
	if _, e = source.Download(ctx, release, oldVersion, Desktop, f.pub); e == nil {
		t.Fatal("duplicate asset")
	}
	checksum = "bad  " + name
	r.Assets[1] = asset(sums, checksum)
	if _, e = source.Download(ctx, r, oldVersion, Desktop, f.pub); e == nil {
		t.Fatal("bad checksum")
	}
	checksum = digest(blob) + "  " + name
	r.Assets[1] = asset(sums, checksum)
	blob += "!"
	if _, e = source.Download(ctx, r, oldVersion, Desktop, f.pub); e == nil {
		t.Fatal("changed bytes")
	}
}
func TestInProcessDesktopReplacement(t *testing.T) {
	if os.Getenv("OPENDRAW_SYNTHETIC_CHILD") == "yes" {
		self, e := os.Executable()
		must(t, e)
		// Only the fresh randomly named test directory carrying this marker
		// can run this branch. No existing application or user files are used.
		dir := filepath.Dir(self)
		if filepath.Base(self) != "OpenDraw.exe" || !strings.HasPrefix(filepath.Base(dir), "app-test-") {
			t.Fatal("not a synthetic app")
		}
		entries, e := os.ReadDir(dir)
		must(t, e)
		if len(entries) != 1 {
			t.Fatal("unexpected content")
		}
		bin, e := os.ReadFile(self)
		must(t, e)
		f := demo(t, Desktop)
		f.older = content(t, oldVersion, Desktop, f.key, string(bin))
		delete(f.older, "OpenDraw.exe")
		put(t, dir, f.older)
		release, e := Hold(self)
		must(t, e)
		release()
		must(t, f.pkg.Install(dir, oldVersion, f.pub))
		check(t, dir, f.newer)
		return
	}
	dir, e := os.MkdirTemp(t.TempDir(), "app-test-")
	must(t, e)
	self, e := os.Executable()
	must(t, e)
	bin, e := os.ReadFile(self)
	must(t, e)
	exe := filepath.Join(dir, "OpenDraw.exe")
	must(t, os.WriteFile(exe, bin, 0700))
	cmd := exec.Command(exe, "-test.run=^TestInProcessDesktopReplacement$", "-test.v")
	cmd.Env = append(os.Environ(), "OPENDRAW_SYNTHETIC_CHILD=yes")
	cmd.SysProcAttr = &windows.SysProcAttr{HideWindow: true}
	b, e := cmd.CombinedOutput()
	if e != nil {
		t.Fatalf("%v %s", e, b)
	}
	check(t, dir, map[string]string{"OpenDraw.exe": "new binary"})
}
