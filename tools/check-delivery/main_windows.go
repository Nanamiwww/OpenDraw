// Command check-delivery is a local, read-only verifier. It neither downloads,
// signs, executes nor extracts an artifact. A successful check confirms only
// the listed evidence, never legal compliance or permission to publish.
package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"opendraw/internal/distribution"
)

type options struct {
	root, edition, archive, tree, expected, publisher, release, sums string
	stable                                                           bool
}
type report struct {
	Mode     string
	Source   sourceEvidence
	Delivery *delivery
	Review   string
}

func main() {
	var c options
	flag.StringVar(&c.root, "root", ".", "matching OpenDraw source root")
	flag.StringVar(&c.edition, "edition", "source", "source, desktop, mcp, or lab")
	flag.StringVar(&c.archive, "archive", "", "local ZIP with its original name")
	flag.StringVar(&c.tree, "tree", "", "already extracted portable folder containing OpenDraw.exe")
	flag.StringVar(&c.expected, "sha256", "", "independently supplied SHA-256 of the final ZIP")
	flag.BoolVar(&c.stable, "stable", false, "require final stable-channel evidence for a desktop or mcp update")
	flag.StringVar(&c.publisher, "publisher", "", "independently approved SHA-256 of the OpenDraw publisher's leaf certificate (DER)")
	flag.StringVar(&c.release, "release", "", "local copy of the published GitHub Release API JSON")
	flag.StringVar(&c.sums, "sums", "", "local published SHA256SUMS.txt")
	flag.Parse()
	if flag.NArg() != 0 {
		flag.Usage()
		os.Exit(2)
	}
	r, err := check(c)
	if err != nil {
		fmt.Fprintln(os.Stderr, "check-delivery:", err)
		os.Exit(1)
	}
	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")
	if err = enc.Encode(r); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func check(c options) (r report, err error) {
	r.Mode = "source"
	r.Review = "Local evidence only. Recheck source history, rights, online revocation and independent release approval before any public distribution."
	if c.edition != "source" && c.edition != "desktop" && c.edition != "mcp" && c.edition != lab {
		return r, fmt.Errorf("unknown edition")
	}
	if !c.stable && (c.publisher != "" || c.release != "" || c.sums != "") {
		return r, fmt.Errorf("publisher and release options require -stable")
	}
	if c.stable && (c.edition != "desktop" && c.edition != "mcp" || c.release == "" || filepath.Base(c.sums) != "SHA256SUMS.txt" ||
		!distribution.ValidDigest(c.publisher) || !distribution.ValidDigest(c.expected)) {
		return r, fmt.Errorf("stable checks require desktop or mcp, -release, -sums SHA256SUMS.txt, -publisher and -sha256")
	}
	r.Source, err = source(c.root, c.edition)
	if err != nil {
		return r, err
	}
	if c.edition == "source" {
		if c.archive != "" || c.tree != "" || c.expected != "" {
			return r, fmt.Errorf("select a portable edition for artifact checks")
		}
		return r, nil
	}
	if c.archive == "" || c.tree == "" {
		return r, fmt.Errorf("both -archive and -tree are required")
	}
	r.Mode = "candidate-only"
	d := &delivery{Edition: c.edition}
	r.Delivery = d
	if err = d.archive(c.archive, r.Source.Version, c.stable); err != nil {
		return r, err
	}
	if c.expected != "" && c.expected != d.ArchiveSHA256 {
		return r, fmt.Errorf("independent archive checksum mismatch")
	}
	if err = d.sourceFiles(c.root); err != nil {
		return r, err
	}
	if err = d.extracted(c.tree, r.Source); err != nil {
		return r, err
	}
	if c.stable {
		meta, e := readSmall(c.release, 2<<20)
		if e != nil {
			return r, e
		}
		sums, e := readSmall(c.sums, 64<<10)
		if e != nil {
			return r, e
		}
		if e = d.verifyStable(r.Source.Version, c.publisher, meta, sums); e != nil {
			return r, e
		}
		r.Mode = "stable-technical-checks"
	}
	return r, nil
}

func (d delivery) verifyStable(version, publisher string, metadata, sums []byte) error {
	if (d.Edition != "desktop" && d.Edition != "mcp") || d.UpdateManifest != "verified-"+d.Edition {
		return fmt.Errorf("signed manifest for this update edition is required")
	}
	sig := d.Signatures["OpenDraw.exe"]
	if sig.Status != "trusted-offline" || sig.TimeAuthority == "" || sig.VerifiedAsOfUTC == "" || sig.Publisher == "" ||
		!distribution.ValidDigest(publisher) || sig.CertificateSHA256 != publisher {
		return fmt.Errorf("signed OpenDraw publisher, approved leaf certificate or timestamp missing or mismatched")
	}
	// GitHub's API carries many unrelated keys. Never follow any URL from it.
	// Release.Required applies the same tag, duplicate asset, size, digest,
	// state, draft and prerelease constraints as the application.
	release, err := checkChannel(metadata, version, d.Edition)
	if err != nil {
		return err
	}
	asset, checks, ok := release.Required(d.Edition)
	if !ok || asset.Size != d.ArchiveBytes || asset.Digest != "sha256:"+d.ArchiveSHA256 || checks.Size != int64(len(sums)) || checks.Digest != "sha256:"+hashBytes(sums) {
		return fmt.Errorf("release asset metadata mismatch")
	}
	count := 0
	for _, line := range strings.Split(string(bytes.TrimPrefix(sums, []byte{0xef, 0xbb, 0xbf})), "\n") {
		fields := strings.Fields(line)
		if len(fields) == 0 {
			continue
		}
		if len(fields) != 2 || !distribution.ValidDigest(strings.ToLower(fields[0])) {
			return fmt.Errorf("malformed SHA256SUMS.txt row")
		}
		name := strings.TrimPrefix(fields[1], "*")
		if strings.EqualFold(name, asset.Name) {
			if name != asset.Name || strings.ToLower(fields[0]) != d.ArchiveSHA256 {
				return fmt.Errorf("archive checksum mismatch")
			}
			count++
		}
	}
	if count != 1 {
		return fmt.Errorf("expected exactly one published archive checksum")
	}
	return nil
}
