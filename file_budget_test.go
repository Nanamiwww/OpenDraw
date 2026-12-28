package main

import (
	"encoding/base64"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestOrbitalReplayExport(t *testing.T) {
	const limit = 6 << 20
	path := filepath.Join(isolatedCache(t), "orbital.ODMO")
	if err := validateSaveName(filepath.Base(path)); err != nil || saveFormat(path) != ".odmo" {
		t.Fatal("orbital replay name", err)
	}
	data := strings.Repeat("a", limit-1) + "é"
	if err := checkExportPayload(SaveRequest{Data: data[:limit-1] + "b"}, path); err != nil {
		t.Fatal("exact limit", err)
	}
	app := &App{}
	const sample = "{\"format\":\"OpenDraw-MO\",\"test\":-0}\n"
	if _, err := app.commitSave(path, SaveRequest{Data: sample}); err != nil {
		t.Fatal("write", err)
	}
	for _, payload := range []SaveRequest{{Data: data}, {Data: base64.StdEncoding.EncodeToString([]byte(data)), Base64: true}} {
		if _, err := app.commitSave(path, payload); !errors.Is(err, errExportTooLarge) {
			t.Fatal("accepted oversized replay", err)
		}
	}
	if b, err := os.ReadFile(path); err != nil || string(b) != sample {
		t.Fatal("failed write replaced the saved file", err)
	}
}

func TestExportAndClipboardBudgets(t *testing.T) {
	for _, tc := range []struct {
		name  string
		limit int
	}{{"A.TIFF", 192 << 20}, {"a.PDF", 192 << 20}, {"a.png", 192 << 20}, {"a.zip", 128 << 20}, {"a.CUBE", 128 << 20}, {"a.ODMO", 6 << 20}, {"a.svg", 128 << 20}, {"a.cdx", 64 << 20}, {"a.tsv", 64 << 20}, {"a.csv", 64 << 20}, {"a.sdf", 64 << 20}} {
		if got := exportLimit(tc.name); got != tc.limit {
			t.Errorf("%s limit %d", tc.name, got)
		}
	}
	// For each possible padding and boundary, preflight and real decoding
	// must agree, even when the encoded lengths straddle the same quantum.
	for limit := 0; limit <= 40; limit++ {
		for n := 0; n <= 42; n++ {
			raw := base64.StdEncoding.EncodeToString(make([]byte, n))
			got, err := binaryLength(raw, limit, errExportTooLarge)
			if n <= limit && (err != nil || got != n) || n > limit && !errors.Is(err, errExportTooLarge) {
				t.Fatalf("limit=%d n=%d got=%d err=%v", limit, n, got, err)
			}
		}
	}
	for _, s := range []string{"a", "ab", "abc", "AA\r\n", "AAAA\n"} {
		if _, err := binaryLength(s, 128, errExportTooLarge); err == nil {
			t.Fatal("malformed framing accepted")
		}
	}
	const mib = 1 << 20
	if err := checkClipboardTransfer(64*mib, 32*mib, 16*mib, 64*mib, 16*mib, 0); err != nil {
		t.Fatal("valid aggregate rejected", err)
	}
	for _, sizes := range [][6]int{
		{64 * mib, 32 * mib, 16 * mib, 64 * mib, 16 * mib, 1},
		{0, 32*mib + 1, 0, 0, 0, 0},
		{0, 0, 64*mib + 1, 0, 0, 0},
		{32 * mib, 32 * mib, 0, 96 * mib, 0, 64 * mib},
	} {
		if !errors.Is(checkClipboardTransfer(sizes[0], sizes[1], sizes[2], sizes[3], sizes[4], sizes[5]), errClipboardTooLarge) {
			t.Fatal("aggregate accepted", sizes)
		}
	}
	dir := isolatedCache(t)
	p := filepath.Join(dir, "old.tsv")
	if err := os.WriteFile(p, []byte("preserve"), 0600); err != nil {
		t.Fatal(err)
	}
	a := &App{}
	data := strings.Repeat("a", maxDocumentBytes+1)
	if err := checkExportPayload(SaveRequest{Data: data[:maxDocumentBytes]}, p); err != nil {
		t.Fatal("exact threshold refused", err)
	}
	if _, err := a.commitSave(p, SaveRequest{Data: data}); !errors.Is(err, errExportTooLarge) {
		t.Fatal("over-budget export", err)
	}
	if _, err := a.commitSave(p, SaveRequest{Base64: true, Data: "!!!!"}); err == nil {
		t.Fatal("corrupt base64 exported")
	}
	if b, err := os.ReadFile(p); err != nil || string(b) != "preserve" {
		t.Fatal("failed export changed original")
	}
	if err := checkClipboardPayload(ClipPayload{Fragment: data[:maxDocumentBytes], Text: data[:maxDocumentBytes], PNG: "YQ=="}); !errors.Is(err, errClipboardTooLarge) {
		t.Fatal("encoded aggregate accepted", err)
	}
	if _, _, err := decodeDrawing("{}", data); err == nil || !strings.Contains(err.Error(), "图片太大") {
		t.Fatal("oversize preview reached decoding", err)
	}
}
