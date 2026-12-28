package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"strings"

	"opendraw/internal/distribution"
)

// Decode the API data from disk, never from a URL. Reject ambiguous duplicate
// keys, including case variants that encoding/json would otherwise merge.
func unambiguousJson(data []byte) bool {
	d := json.NewDecoder(bytes.NewReader(data))
	d.UseNumber()
	var visit func(int) bool
	visit = func(depth int) bool {
		if depth > 32 {
			return false
		}
		v, err := d.Token()
		if err != nil {
			return false
		}
		switch v {
		case json.Delim('{'):
			keys := map[string]bool{}
			for d.More() {
				t, e := d.Token()
				key, ok := t.(string)
				key = strings.ToLower(key)
				if e != nil || !ok || keys[key] {
					return false
				}
				keys[key] = true
				if !visit(depth + 1) {
					return false
				}
			}
			t, e := d.Token()
			return e == nil && t == json.Delim('}')
		case json.Delim('['):
			for d.More() {
				if !visit(depth + 1) {
					return false
				}
			}
			t, e := d.Token()
			return e == nil && t == json.Delim(']')
		default:
			return true
		}
	}
	if !visit(0) {
		return false
	}
	_, err := d.Token()
	return err == io.EOF
}

func checkChannel(data []byte, version, edition string) (distribution.Release, error) {
	var release distribution.Release
	var links struct {
		Page    string `json:"html_url"`
		Draft   *bool  `json:"draft"`
		Preview *bool  `json:"prerelease"`
		Assets  []struct {
			Name string `json:"name"`
			URL  string `json:"browser_download_url"`
		} `json:"assets"`
	}
	bad := fmt.Errorf("missing or ambiguous release channel metadata")
	if len(data) > 2<<20 || !unambiguousJson(data) || json.Unmarshal(data, &release) != nil || json.Unmarshal(data, &links) != nil ||
		release.Version() != version || links.Draft == nil || links.Preview == nil ||
		links.Page != distribution.Releases+"/tag/v"+version {
		return release, bad
	}
	for _, a := range links.Assets {
		if a.Name == distribution.Asset(version, edition) || a.Name == "SHA256SUMS.txt" {
			if a.URL != distribution.Releases+"/download/v"+version+"/"+a.Name {
				return release, bad
			}
		}
	}
	return release, nil
}
