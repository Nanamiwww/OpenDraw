package main

import (
	"encoding/json"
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

// A redirect away from PubChem is not followed (the rule FetchText uses).
func TestFetchRedirectRefused(t *testing.T) {
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "https://example.com/elsewhere", http.StatusFound)
	}))
	defer srv.Close()
	client := srv.Client()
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

// Reading a file the page names grants nothing; a chosen file is granted and
// remembered (only .chemdoc) across sessions; a path that differs only in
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
