package distribution

import (
	"io"
	"strings"
	"testing"
)

func TestEditionTransportLimits(t *testing.T) {
	digest := "sha256:" + strings.Repeat("3", 64)
	if ArchiveLimit("lab") != 0 || ArchiveLimit("") != 0 || MaxFile != 160<<20 || MaxUnpacked != 320<<20 || MaxFiles != 512 || MaxManifest != 256<<10 {
		t.Fatal("unexpected transport or content limits")
	}
	for _, tc := range []struct {
		edition string
		limit   int64
	}{{Desktop, 144 << 20}, {MCP, 176 << 20}} {
		if ArchiveLimit(tc.edition) != tc.limit {
			t.Fatal(tc.edition)
		}
		for _, size := range []int64{-1, 0, 1, 144 << 20, 165093340, 160<<20 + 1, tc.limit, tc.limit + 1} {
			r := Release{Tag: "v2.0.1", Assets: []AssetInfo{
				{Name: Asset("2.0.1", tc.edition), Size: size, State: "uploaded", Digest: digest},
				{Name: sums, Size: 128, State: "uploaded", Digest: digest},
			}}
			if _, _, ok := r.Required(tc.edition); ok != (size > 0 && size <= tc.limit) {
				t.Fatalf("%s %d: %v", tc.edition, size, ok)
			}
			if _, _, ok := r.Required("lab"); ok {
				t.Fatal("lab is not an update channel")
			}
		}
	}
}

type transportZeros struct{}

func (transportZeros) Read(p []byte) (int, error) { clear(p); return len(p), nil }

func TestTransportAndMemberHashLimits(t *testing.T) {
	const n = MaxFile + 1
	zeros := io.LimitReader(transportZeros{}, n)
	if _, err := Hash(zeros, n); err != ErrInvalid {
		t.Fatal("member limit")
	}
	if _, err := boundedHash(zeros, n, ArchiveLimit(Desktop)); err != ErrInvalid {
		t.Fatal("desktop limit")
	}
	if sum, err := boundedHash(zeros, n, ArchiveLimit(MCP)); err != nil || !ValidDigest(sum) {
		t.Fatal("whole MCP archive", err)
	}
	for _, s := range []string{"12", "1234"} {
		if _, err := boundedHash(strings.NewReader(s), 3, ArchiveLimit(MCP)); err != ErrInvalid {
			t.Fatal("transport length")
		}
	}
}
