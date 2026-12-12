//go:build windows

package main

import (
	"bytes"
	"errors"
	"image"
	"image/png"
	"testing"
)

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
		if err := cb.write(nil, nil, pair[0], pair[1]); err != nil {
			t.Fatal(err)
		}
		if err := cb.write(nil, nil, "\x00", ""); err == nil {
			t.Fatal("invalid NUL accepted")
		}
		f, s, err := cb.read()
		if err != nil || f != pair[0] || s != pair[1] || opened {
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
	if err := cb.write(b.Bytes(), nil, fragment, ""); err != nil {
		t.Fatal(err)
	}
	if !cb.has(cfDIB) || !cb.has(registerFormat("PNG")) || !cb.has(registerFormat(fragmentFormat)) {
		t.Fatal("missing formats")
	}
	deny = registerFormat(fragmentFormat)
	if err := cb.write(b.Bytes(), nil, fragment, ""); err == nil || opened {
		t.Fatal("partial image-only cut accepted")
	}
	deny = cfUnicodeText
	if err := cb.write(nil, nil, "", text); err == nil || opened {
		t.Fatal("text failure not reported")
	}
	cb.clear = func() bool { return false }
	if err := cb.write(nil, nil, fragment, ""); err == nil || opened {
		t.Fatal("clear failure not reported")
	}
	cb.open = func(uintptr) error { return errors.New("unavailable") }
	if err := cb.write(nil, nil, fragment, ""); err == nil {
		t.Fatal("open failure not reported")
	}
}
