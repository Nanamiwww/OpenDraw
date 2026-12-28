//go:build windows

package main

import (
	"bytes"
	"errors"
	"image"
	"image/png"
	"testing"
)

func TestClipboardPreflight(t *testing.T) {
	for _, text := range []string{"", "a", "1H 甲醇", "¹H °C 🧪"} {
		b := utf16z(text)
		if got, err := clipboardText(b, len(text)); err != nil || got != text {
			t.Fatalf("UTF-16 roundtrip %q: %q %v", text, got, err)
		}
		if len(text) > 0 {
			if _, err := clipboardText(b, len(text)-1); !errors.Is(err, errClipboardTooLarge) {
				t.Fatal("decoded UTF-8 length not checked", err)
			}
		}
	}
	if _, err := clipboardText([]byte{0, 0xd8, 0, 0}, 64); err == nil {
		t.Fatal("invalid UTF-16 accepted")
	}
	cb := clipboardDriver{open: func(uintptr) error { t.Fatal("invalid input opened the clipboard"); return nil }}
	if err := cb.write([]byte("bad PNG"), nil, nil, "{}", ""); err == nil {
		t.Fatal("invalid image accepted")
	}
	if err := cb.write(nil, []byte("bad EMF"), nil, "{}", ""); err == nil {
		t.Fatal("invalid metafile accepted")
	}
}

// Real owner window, registered formats, HGLOBALs and DIB conversion. The
// simulated clipboard owns successful handles. No system clipboard access.
func TestClipboardHandleRoundtrip(t *testing.T) {
	handles := map[uintptr]uintptr{}
	release := func() bool {
		for id, h := range handles {
			procGlobalFree.Call(h)
			delete(handles, id)
		}
		return true
	}
	defer release()
	var owner, deny uintptr
	var opened bool
	cb := clipboardDriver{
		open: func(h uintptr) error {
			if opened {
				t.Fatal("nested open")
			}
			opened = true
			owner = h
			return nil
		},
		close: func() { opened = false },
		clear: func() bool {
			if !opened || owner == 0 {
				t.Fatal("missing owner")
			}
			return release()
		},
		put: func(id, h uintptr) error {
			if !opened || owner == 0 || id == 0 || h == 0 || handles[id] != 0 {
				t.Fatal("invalid transfer")
			}
			if id == deny {
				return errors.New("injected failure")
			}
			handles[id] = h
			return nil
		},
		fetch: func(id uintptr) uintptr { return handles[id] },
		has:   func(id uintptr) bool { return handles[id] != 0 },
	}
	const fragment = `{"format":"StructureStudio","atoms":[{"id":1,"el":"O"}]}`
	const text = "乙醇\tC₂H₆O\r\n甲胺\tCH₅N\r\n"
	for _, pair := range [][2]string{{fragment, ""}, {"", text}, {fragment, text}} {
		if err := cb.write(nil, nil, nil, pair[0], pair[1]); err != nil {
			t.Fatal(err)
		}
		if err := cb.write(nil, nil, nil, "\x00", ""); err == nil {
			t.Fatal("invalid NUL accepted")
		}
		f, s, x, err := cb.read()
		if err != nil || f != pair[0] || s != pair[1] || x != nil || opened {
			t.Fatalf("fragment/text did not round-trip: %v", err)
		}
	}
	if _, err := cb.getGlobal(cfUnicodeText, 2); err == nil {
		t.Fatal("oversized read accepted")
	}
	var b bytes.Buffer
	if err := png.Encode(&b, image.NewRGBA(image.Rect(0, 0, 4, 4))); err != nil {
		t.Fatal(err)
	}
	if err := cb.write(b.Bytes(), nil, nil, fragment, ""); err != nil {
		t.Fatal(err)
	}
	if !cb.has(cfDIB) || !cb.has(registerFormat("PNG")) || !cb.has(registerFormat(fragmentFormat)) {
		t.Fatal("missing formats")
	}
	// ChemDraw's format beside ours, and alone as ChemDraw leaves it. The
	// block may be longer than its contents.
	cdx := append([]byte("VjCD0100\x04\x03\x02\x01"), make([]byte, 24)...)
	if err := cb.write(nil, nil, cdx, fragment, ""); err != nil {
		t.Fatal(err)
	}
	if f, _, x, err := cb.read(); err != nil || f != fragment || x != nil {
		t.Fatalf("our own fragment goes first: %v", err)
	}
	if err := cb.write(nil, nil, cdx, "", text); err != nil {
		t.Fatal(err)
	}
	if _, s, x, err := cb.read(); err != nil || s != text || !bytes.HasPrefix(x, cdx) {
		t.Fatalf("ChemDraw data did not round-trip: %v", err)
	}
	if err := cb.write(nil, nil, []byte("not a ChemDraw file, but long enough"), fragment, ""); err != nil || cb.has(registerFormat(cdxFormat)) {
		t.Fatalf("other data offered as ChemDraw's: %v", err)
	}
	deny = registerFormat(fragmentFormat)
	if err := cb.write(b.Bytes(), nil, nil, fragment, ""); err == nil || opened {
		t.Fatal("partial image-only cut accepted")
	}
	deny = cfUnicodeText
	if err := cb.write(nil, nil, nil, "", text); err == nil || opened {
		t.Fatal("text failure not reported")
	}
	cb.clear = func() bool { return false }
	if err := cb.write(nil, nil, nil, fragment, ""); err == nil || opened {
		t.Fatal("clear failure not reported")
	}
	cb.open = func(uintptr) error { return errors.New("unavailable") }
	if err := cb.write(nil, nil, nil, fragment, ""); err == nil {
		t.Fatal("open failure not reported")
	}
}
