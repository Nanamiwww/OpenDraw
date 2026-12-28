package distribution

import (
	"archive/zip"
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

//go:embed key.pub
var releaseKey string

func PublicKey() ed25519.PublicKey {
	b, _ := hex.DecodeString(strings.TrimSpace(releaseKey))
	return b
}

const (
	Releases = "https://github.com/Nanamiwww/OpenDraw/releases"
	latest   = "https://api.github.com/repos/Nanamiwww/OpenDraw/releases/latest"
	sums     = "SHA256SUMS.txt"
)

var ErrOffline = errors.New("release information unavailable")
var ErrAsset = errors.New("missing release assets")
var ErrLocal = errors.New("staging unavailable")

type AssetInfo struct {
	Name   string `json:"name"`
	Size   int64  `json:"size"`
	State  string `json:"state"`
	Digest string `json:"digest"`
}
type Release struct {
	Tag     string      `json:"tag_name"`
	Draft   bool        `json:"draft"`
	Preview bool        `json:"prerelease"`
	Assets  []AssetInfo `json:"assets"`
}

func (r Release) Version() string {
	v, ok := strings.CutPrefix(r.Tag, "v")
	if !ok || !Version(v) || r.Draft || r.Preview {
		return ""
	}
	return v
}
func (r Release) asset(name string, limit int64) (a AssetInfo, ok bool) {
	for _, x := range r.Assets {
		if x.Name != name {
			continue
		}
		if ok || x.State != "uploaded" || x.Size < 1 || x.Size > limit || !strings.HasPrefix(x.Digest, "sha256:") || !ValidDigest(x.Digest[7:]) {
			return AssetInfo{}, false
		}
		a, ok = x, true
	}
	return
}
func (r Release) Required(edition string) (a, s AssetInfo, ok bool) {
	if r.Version() == "" || (edition != Desktop && edition != MCP) {
		return
	}
	a, ok = r.asset(Asset(r.Version(), edition), ArchiveLimit(edition))
	if !ok {
		return
	}
	s, ok = r.asset(sums, 64<<10)
	return
}

func allowedURL(u *url.URL) bool {
	if u == nil || u.Scheme != "https" || u.User != nil || u.Fragment != "" || u.Opaque != "" || u.Host == "" {
		return false
	}
	switch u.Host {
	case "api.github.com":
		return u.String() == latest
	case "github.com":
		return strings.HasPrefix(u.EscapedPath(), "/Nanamiwww/OpenDraw/releases/download/v") && u.RawQuery == ""
	case "release-assets.githubusercontent.com", "objects.githubusercontent.com", "github-releases.githubusercontent.com":
		return true
	}
	return false
}
func redirect(req *http.Request, via []*http.Request) error {
	if len(via) > 3 || len(via) == 0 || via[0].URL.Host != "github.com" || !allowedURL(req.URL) ||
		req.URL.Host == "api.github.com" || req.URL.Host == "github.com" {
		return ErrOffline
	}
	return nil
}

// The transport is injectable only in Go tests. Ignore server-provided URL
// fields. Never forward cookies or tokens, or include machine-specific data.
type Source struct{ Transport http.RoundTripper }

func (s Source) get(ctx context.Context, address string) (*http.Response, error) {
	req, e := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if e != nil || !allowedURL(req.URL) {
		return nil, ErrInvalid
	}
	req.Header.Set("User-Agent", "OpenDraw-Update")
	req.Header.Set("Accept-Encoding", "identity")
	if address == latest {
		req.Header.Set("Accept", "application/vnd.github+json")
	}
	client := http.Client{Transport: s.Transport, CheckRedirect: redirect, Timeout: 2 * time.Minute}
	res, e := client.Do(req)
	if e != nil {
		return nil, ErrOffline
	}
	if res.StatusCode != http.StatusOK {
		res.Body.Close()
		return nil, ErrOffline
	}
	return res, nil
}
func (s Source) Latest(ctx context.Context) (Release, error) {
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	res, e := s.get(ctx, latest)
	if e != nil {
		return Release{}, e
	}
	defer res.Body.Close()
	const limit = 2 << 20
	b, e := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if e != nil || len(b) > limit {
		return Release{}, ErrOffline
	}
	var r Release
	if json.Unmarshal(b, &r) != nil || r.Version() == "" {
		return Release{}, ErrInvalid
	}
	return r, nil
}

func (s Source) fetch(ctx context.Context, r Release, a AssetInfo, w io.Writer) error {
	res, e := s.get(ctx, Releases+"/download/"+r.Tag+"/"+a.Name)
	if e != nil {
		return e
	}
	defer res.Body.Close()
	if res.ContentLength >= 0 && res.ContentLength != a.Size {
		return ErrInvalid
	}
	h := sha256.New()
	n, e := io.Copy(io.MultiWriter(w, h), io.LimitReader(res.Body, a.Size+1))
	if e != nil {
		return ErrOffline
	}
	if n != a.Size || a.Digest != "sha256:"+hex.EncodeToString(h.Sum(nil)) {
		return ErrInvalid
	}
	return nil
}
func confirms(data string, a AssetInfo) bool {
	count := 0
	for _, line := range strings.Split(strings.TrimPrefix(data, "\ufeff"), "\n") {
		fields := strings.Fields(line)
		if len(fields) == 2 && strings.TrimPrefix(fields[1], "*") == a.Name {
			if "sha256:"+strings.ToLower(fields[0]) != a.Digest {
				return false
			}
			count++
		}
	}
	return count == 1
}

type Pending struct {
	File                     *os.File
	Size                     int64
	Version, Edition, Digest string
}

func (p *Pending) Close() {
	if p == nil || p.File == nil {
		return
	}
	p.File.Close()
	os.Remove(p.File.Name())
	p.File = nil
}
func (p *Pending) Inspect(key ed25519.PublicKey) (*Package, error) {
	if p == nil || p.File == nil || len(key) != ed25519.PublicKeySize || p.Size <= 0 || p.Size > ArchiveLimit(p.Edition) {
		return nil, ErrInvalid
	}
	hash, e := boundedHash(io.NewSectionReader(p.File, 0, p.Size+1), p.Size, ArchiveLimit(p.Edition))
	if e != nil || p.Digest != "sha256:"+hash {
		return nil, ErrInvalid
	}
	z, e := zip.NewReader(p.File, p.Size)
	if e != nil {
		return nil, ErrInvalid
	}
	return Read(z, p.Version, p.Edition, key)
}

func (s Source) Download(ctx context.Context, r Release, current, edition string, key ed25519.PublicKey) (*Pending, error) {
	if !Newer(r.Version(), current) {
		return nil, ErrInvalid
	}
	a, checks, ok := r.Required(edition)
	if !ok {
		return nil, ErrAsset
	}
	var list strings.Builder
	if e := s.fetch(ctx, r, checks, &list); e != nil {
		return nil, e
	}
	if !confirms(list.String(), a) {
		return nil, ErrInvalid
	}
	f, err := os.CreateTemp("", "OpenDraw-*.download")
	if err != nil {
		return nil, ErrLocal
	}
	p := &Pending{f, a.Size, r.Version(), edition, a.Digest}
	good := false
	defer func() {
		if !good {
			p.Close()
		}
	}()
	if err = s.fetch(ctx, r, a, f); err != nil {
		return nil, err
	}
	if err = f.Sync(); err != nil {
		return nil, ErrLocal
	}
	if _, err = p.Inspect(key); err != nil {
		return nil, fmt.Errorf("release package: %w", err)
	}
	if ctx.Err() != nil {
		return nil, ErrOffline
	}
	good = true
	return p, nil
}
