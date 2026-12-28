package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	neturl "net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPubchemURLOK(t *testing.T) {
	for url, want := range map[string]bool{
		"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/ethanol/JSON": true,
		"https://PubChem.ncbi.nlm.nih.gov/rest/pug/x":                          true,
		"https://pubchem.ncbi.nlm.nih.gov:443/rest/pug/x":                      true,
		"http://pubchem.ncbi.nlm.nih.gov/rest/pug/x":                           false,
		"https://pubchem.ncbi.nlm.nih.gov/rest/view/x":                         false,
		"https://pubchem.ncbi.nlm.nih.gov.evil.example/rest/pug/x":             false,
		"https://user@pubchem.ncbi.nlm.nih.gov/rest/pug/x":                     false,
		"https://pubchem.ncbi.nlm.nih.gov:8443/rest/pug/x":                     false,
		"https://pubchem.ncbi.nlm.nih.gov/rest/pug/../../etc":                  false,
		"https://example.com/rest/pug/x":                                       false,
	} {
		u, err := neturl.Parse(url)
		if got := err == nil && pubchemURLOK(u); got != want {
			t.Errorf("%s: got %v, want %v", url, got, want)
		}
	}
}

// Even if the redirect rule regresses, no request may leave this fixture.
type redirectFixture struct {
	endpoint string
	next     http.RoundTripper
}

func (f redirectFixture) RoundTrip(r *http.Request) (*http.Response, error) {
	if r.URL.Scheme+"://"+r.URL.Host != f.endpoint {
		return nil, errors.New("attempted to leave loopback fixture")
	}
	return f.next.RoundTrip(r)
}

// A redirect away from PubChem is not followed (the rule FetchText uses).
func TestFetchRedirectRefused(t *testing.T) {
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "https://example.com/elsewhere", http.StatusFound)
	}))
	defer srv.Close()
	client := srv.Client()
	client.Transport = redirectFixture{srv.URL, client.Transport}
	client.CheckRedirect = pubchemRedirect
	_, err := client.Get(srv.URL)
	if err == nil || !strings.Contains(err.Error(), "已停止") {
		t.Fatalf("redirect followed (%v)", err)
	}
	ok, _ := http.NewRequest("GET", "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/702/JSON", nil)
	if pubchemRedirect(ok, nil) != nil {
		t.Fatal("redirect within PubChem refused")
	}
	if pubchemRedirect(ok, make([]*http.Request, 5)) == nil {
		t.Fatal("sixth redirect followed")
	}
}

func TestImportedDrawingNeedsNativeGrant(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	t.Setenv("XDG_CACHE_HOME", dir)
	a := &App{}
	for name, content := range map[string]string{
		"sketch.CDXML":  "<CDXML><page/></CDXML>",
		"scheme.rsmi":   "CC=O.O>>CC(O)O",
		"scheme.RXN":    "$RXN\n",
		"ethanol.InChI": "InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3\n",
	} {
		path := filepath.Join(dir, name)
		if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
		if _, err := a.ReadFile(path); err == nil {
			t.Fatal("unexpected read without a native grant")
		}
		file, err := a.readUserFile(path, true)
		if err != nil || file.Text != content || file.Name != name {
			t.Fatalf("selected %s: %v", name, err)
		}
		if _, err = a.ReadFile(path); err != nil {
			t.Fatalf("reopen %s: %v", name, err)
		}
	}
	if _, err := a.readUserFile(filepath.Join(dir, "unrelated.xml"), true); err == nil {
		t.Fatal("arbitrary XML must not be an input type")
	}
	// The common browser/desktop decoder honours only the XML declaration.
	legacy := []byte("<?xml version=\"1.0\" encoding=\"windows-1252\"?><CDXML><t>caf\xe9</t></CDXML>")
	for _, name := range []string{"legacy.CDXML", "not-xml.chemdoc"} {
		input := filepath.Join(dir, name)
		if err := os.WriteFile(input, legacy, 0o600); err != nil {
			t.Fatal(err)
		}
		f, err := a.readUserFile(input, true)
		if name == "not-xml.chemdoc" {
			if err == nil {
				t.Fatal("invalid native text must not pass via CDXML decoding")
			}
			continue
		}
		if err != nil || f.Text != "" || f.Data != base64.StdEncoding.EncodeToString(legacy) {
			t.Fatalf("host changed XML file bytes: %v", err)
		}
	}
	// ChemDraw's binary format reaches the page byte for byte
	binary := append([]byte("VjCD0100\x04\x03\x02\x01"), 0, 0xFF, 0xFE, 0x80, 0, 0, 0, 0, 0, 0, 0, 0x80, 0, 0, 0, 0, 0, 0)
	for name, data := range map[string][]byte{"a.cdx": binary, "b.CDX": binary, "text.cdx": []byte("<CDXML/>")} {
		path := filepath.Join(dir, name)
		if err := os.WriteFile(path, data, 0o600); err != nil {
			t.Fatal(err)
		}
		file, err := a.readUserFile(path, true)
		if err != nil {
			t.Fatal(name, err)
		}
		got, err := base64.StdEncoding.DecodeString(file.Data)
		if isCDX(data) != (file.Text == "") || (isCDX(data) && (err != nil || !bytes.Equal(got, data))) || (!isCDX(data) && file.Text != string(data)) {
			t.Fatalf("%s: %+v", name, file)
		}
	}
}

func TestExportFormats(t *testing.T) {
	for name, want := range map[string]string{"a.cdx": ".cdx", "a.PDF": ".pdf", "a.tif": ".tif", "a.tiff": ".tif", "a.cdxml": ".cdxml", "a.exe": "", "a": ""} {
		if got := saveFormat(name); got != want {
			t.Errorf("%s: %q, want %q", name, got, want)
		}
	}
}

// Reading a file the page names grants nothing; a chosen file is granted and
// remembered across sessions; a path that differs only in
// letter case counts only when it is the same file.
func TestGrantOnlyChosen(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	t.Setenv("XDG_CACHE_HOME", dir)
	doc := filepath.Join(dir, "a.chemdoc")
	other := filepath.Join(dir, "b.chemdoc")
	for _, p := range []string{doc, other} {
		if err := os.WriteFile(p, []byte("{}"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	a := &App{}
	if _, err := a.ReadFile(other); err == nil {
		t.Fatal("a document without a native grant was read")
	}
	if a.isApproved(other) {
		t.Fatal("a read granted silent save")
	}
	if _, err := a.readUserFile(doc, true); err != nil {
		t.Fatal(err)
	}
	if !a.isApproved(doc) {
		t.Fatal("chosen file not granted")
	}
	// another session (or window) sees the remembered list, not the other file
	b := &App{}
	if !b.isApproved(doc) || b.isApproved(other) {
		t.Fatalf("remembered list: %v %v", b.isApproved(doc), b.isApproved(other))
	}
	// letter case: the same file counts (on a case-insensitive file system),
	// a different file whose name folds the same does not
	upper := filepath.Join(dir, "A.chemdoc")
	if _, err := os.Stat(upper); err == nil {
		if !b.isApproved(upper) {
			t.Error("same file in other case refused")
		}
	} else if b.isApproved(upper) {
		t.Error("a different file granted by case folding")
	}
	// a relative path is made absolute before it is granted
	wd, _ := os.Getwd()
	defer os.Chdir(wd)
	if err := os.Chdir(dir); err != nil {
		t.Fatal(err)
	}
	c := &App{}
	c.grant("b.chemdoc")
	if !c.isApproved(other) {
		t.Fatal("relative grant not resolved")
	}
	for _, p := range readTrusted() {
		if !filepath.IsAbs(p) {
			t.Fatalf("relative path remembered: %q", p)
		}
	}
	// a document saved again moves to the front of the list
	a.grant(doc)
	if l := readTrusted(); len(l) < 2 || l[0] != doc {
		t.Fatalf("order %v", l)
	}
}

func TestRecentStructureReadNeedsNativeChoice(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	t.Setenv("XDG_CACHE_HOME", dir)
	p := filepath.Join(dir, "sample.smi")
	if err := os.WriteFile(p, []byte("CCO"), 0600); err != nil {
		t.Fatal(err)
	}
	first := &App{}
	if _, err := first.ReadFile(p); err == nil {
		t.Fatal("read before choice")
	}
	first.grant(p)
	for _, a := range []*App{first, {}} {
		if fd, err := a.ReadFile(p); err != nil || fd.Text != "CCO" {
			t.Fatalf("selected structure unavailable: %v", err)
		}
	}
}

// Only the host's own drop event grants paths; the same event sent from page
// script arrives decoded from JSON and grants nothing.
func TestDroppedPaths(t *testing.T) {
	abs, _ := filepath.Abs("x.chemdoc")
	if got := droppedPaths([]interface{}{10, 20, []string{abs, "", "rel.chemdoc"}}); len(got) != 1 || got[0] != abs {
		t.Fatalf("genuine drop: %v", got)
	}
	var fake []interface{}
	if err := json.Unmarshal([]byte(`[10, 20, ["`+filepath.ToSlash(abs)+`"]]`), &fake); err != nil {
		t.Fatal(err)
	}
	if got := droppedPaths(fake); got != nil {
		t.Fatalf("page-sent event granted %v", got)
	}
	if got := droppedPaths(nil); got != nil {
		t.Fatal("empty event")
	}
}
