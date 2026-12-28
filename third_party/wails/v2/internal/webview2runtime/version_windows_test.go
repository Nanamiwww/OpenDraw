//go:build windows && !native_webview2loader

package webview2runtime

import "testing"

func TestComparedWebViewVersions(t *testing.T) {
	for _, tc := range []struct {
		version        string
		older, invalid bool
	}{
		{"94.0.992.30", true, false}, {"94.0.992.31", false, false}, {"110.0.1.2", false, false}, {"invalid", false, true},
	} {
		older, err := (&Info{Version: tc.version}).IsOlderThan("94.0.992.31")
		if (err != nil) != tc.invalid || older != tc.older {
			t.Fatalf("%s: %v %v", tc.version, older, err)
		}
	}
}
