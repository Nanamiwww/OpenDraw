//go:build windows

package main

import (
	"bytes"
	"encoding/binary"
	"os"
	"runtime"
	"testing"
	"unsafe"
)

func TestOlePreviewChineseNameAndFonts(t *testing.T) {
	for _, path := range []string{"testdata/ole/quality128-chinese-name.emf", "testdata/ole/quality128-fonts.emf", "testdata/ole/quality128-long-text.emf"} {
		t.Run(path, func(t *testing.T) {
			src, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			rr, _, err := previewSource(src)
			if err != nil {
				t.Fatal(err)
			}
			intermediate, _, err := preparePreviewText(src, rr)
			if err != nil {
				t.Fatal(err)
			}
			if bytes.Equal(src, intermediate) {
				t.Fatal("non-ASCII runs were not outlined")
			}
			out, err := convertOlePreview(src)
			if err != nil {
				t.Fatal(err)
			}
			assertPreviewPreserved(t, src, out)
			if !bytes.Equal(out, smoothOlePreview(out)) {
				t.Fatal("dual preview converted twice")
			}
			// Unknown fonts/layouts cannot quietly borrow this font subset.
			for _, r := range rr {
				if binary.LittleEndian.Uint32(r) == 82 {
					binary.LittleEndian.PutUint16(r[40:], 'X')
					break
				}
			}
			if _, err = convertOlePreview(src); err == nil {
				t.Fatal("unknown font was accepted")
			}
		})
	}
}

func TestOlePreviewUnicodeSubscriptSourceAndFallback(t *testing.T) {
	// The old writer put Unicode subscripts in an ordinary Arial run. This
	// machine renders the Latin run's U+2081 as a missing-glyph box. Keep the
	// glyph check strict and the old source fallback exact; do not "fix" it
	// by claiming a tofu outline is an enhanced chemical digit.
	old, err := os.ReadFile("testdata/ole/quality128-subscript-before.emf")
	if err != nil {
		t.Fatal(err)
	}
	oldOut, oldErr := convertOlePreview(old)
	if oldErr != nil {
		if !bytes.Equal(smoothOlePreview(old), old) {
			t.Fatal("legacy missing-glyph fallback changed")
		}
		t.Logf("old Unicode source kept as classic fallback on this host: %v", oldErr)
	} else {
		// A different Windows/font version may contain these glyphs. Do not
		// make the product test require a missing font on every machine.
		assertPreviewPreserved(t, old, oldOut)
		t.Log("old Unicode glyphs available on this host; original records still preserved")
	}
	// New source uses original character origins with explicit ASCII digits
	// in small-font lowered runs. The JSON/display-list still holds Unicode.
	src, err := os.ReadFile("testdata/ole/quality128-subscript-fixed.emf")
	if err != nil {
		t.Fatal(err)
	}
	out, err := convertOlePreview(src)
	if err != nil {
		t.Fatal(err)
	}
	assertPreviewPreserved(t, src, out)
}

func TestOlePreviewMissingGlyphIsRejected(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	dc, _, _ := previewCreateDC.Call(0)
	if dc == 0 {
		t.Fatal("CreateCompatibleDC")
	}
	defer previewDeleteDC.Call(dc)
	previewSetTextAlign.Call(dc, 24)
	previewSetBkMode.Call(dc, 1)
	src, _ := os.ReadFile("testdata/ole/real.emf")
	rr, _ := previewRecords(src)
	for _, r := range rr {
		if binary.LittleEndian.Uint32(r) != 82 {
			continue
		}
		h, _, _ := previewCreateFont.Call(uintptr(unsafe.Pointer(&r[12])))
		if h == 0 {
			t.Fatal("CreateFontIndirectW")
		}
		old, _, _ := previewSelect.Call(dc, h)
		f := previewFont{Name: "Arial", Handle: h}
		if err := f.checkCharacters(dc, []uint16{0xffff}); err == nil {
			t.Error("missing-glyph outline accepted")
		}
		previewSelect.Call(dc, old)
		previewDeleteObject.Call(h)
		return
	}
	t.Fatal("no font fixture")
}

func TestOlePreviewChineseBoldItalic(t *testing.T) {
	src, err := os.ReadFile("testdata/ole/quality128-chinese-name.emf")
	if err != nil {
		t.Fatal(err)
	}
	rr, _ := previewRecords(src)
	for _, r := range rr {
		if binary.LittleEndian.Uint32(r) == 82 {
			binary.LittleEndian.PutUint32(r[28:], 700)
			r[32] = 1
		}
	}
	out, err := convertOlePreview(src)
	if err != nil {
		t.Fatal(err)
	}
	assertPreviewPreserved(t, src, out)
}

func TestOlePreviewChineseStorageAndCache(t *testing.T) {
	doc, err := os.ReadFile("testdata/ole/quality128-chinese-name.chemdoc")
	if err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{"testdata/ole/quality128-chinese-name.emf", "testdata/ole/quality128-long-text.emf"} {
		t.Run(path, func(t *testing.T) {
			// t.Run executes on a different goroutine; the parent's OS
			// thread lock/COM apartment does not bind this subtest.
			runtime.LockOSThread()
			defer runtime.UnlockOSThread()
			hr, _, _ := procOleInitialize.Call(0)
			if failed(hr) {
				t.Fatal(hrText(hr))
			}
			defer procOleUninitialize.Call()
			src, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			out, err := convertOlePreview(src)
			if err != nil {
				t.Fatal(err)
			}
			if path == "testdata/ole/quality128-long-text.emf" && len(out) <= 65536 {
				t.Fatal("long preview did not exercise an EMF larger than 64 KiB")
			}
			stg, err := buildObjectStorage(doc, out)
			if err != nil {
				t.Fatal(err)
			}
			defer comRelease(stg)
			roundDoc, roundEMF, err := readObjectStorage(stg)
			if err != nil {
				t.Fatal(err)
			}
			if !bytes.Equal(roundDoc, doc) || !bytes.Equal(roundEMF, out) {
				t.Fatal("Unicode JSON/name binding or preview changed in storage")
			}
			var ps uintptr
			hr, _, _ = procCreateDataCache.Call(0, uintptr(unsafe.Pointer(&clsidOpenDraw)), uintptr(unsafe.Pointer(&iidIPersistStorage)), uintptr(unsafe.Pointer(&ps)))
			if failed(hr) {
				t.Fatal(hrText(hr))
			}
			defer comRelease(ps)
			if hr = comInvoke(comMethod(ps, 6), ps, stg); failed(hr) {
				t.Fatal(hrText(hr))
			}
			obj, hr := comQuery(ps, &iidIDataObject)
			if failed(hr) {
				t.Fatal(hrText(hr))
			}
			defer comRelease(obj)
			fe := pictureFormats[0]
			var med stgMedium
			if hr = comInvoke(comMethod(obj, 3), obj, uintptr(unsafe.Pointer(&fe)), uintptr(unsafe.Pointer(&med))); failed(hr) {
				t.Fatal(hrText(hr))
			}
			defer procReleaseStgMedium.Call(uintptr(unsafe.Pointer(&med)))
			n, _, _ := procGetEnhMetaFileBits.Call(med.data, 0, 0)
			if n == 0 || n > oleMaxEMF {
				t.Fatal("invalid cache EMF size")
			}
			cached := make([]byte, n)
			procGetEnhMetaFileBits.Call(med.data, n, uintptr(unsafe.Pointer(&cached[0])))
			if !bytes.Equal(cached, out) {
				t.Fatal("system OLE cache changed the dual vector preview")
			}
			e := &oleEmbed{}
			if err = e.setWorking(doc, src); err != nil {
				t.Fatal(err)
			}
			e.commit()
			if !bytes.Equal(e.doc, doc) || !emfPlusDual(e.emf) {
				t.Fatal("working-copy commit lost Unicode JSON or preview")
			}
		})
	}
}

func TestOlePreviewRetainsNonstandardTextState(t *testing.T) {
	source, err := os.ReadFile("testdata/ole/quality128-chinese-name.emf")
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name        string
		kind, value uint32
	}{
		{"right-aligned", 22, 26}, {"alternate-fill", 19, 1}, {"opaque", 18, 2},
	} {
		t.Run(tc.name, func(t *testing.T) {
			src := append([]byte(nil), source...)
			records, err := previewRecords(src)
			if err != nil {
				t.Fatal(err)
			}
			found := false
			for _, r := range records {
				if binary.LittleEndian.Uint32(r) == tc.kind {
					binary.LittleEndian.PutUint32(r[8:], tc.value)
					found = true
				}
			}
			if !found {
				t.Fatal("fixture missing native rendering state")
			}
			if _, _, err := previewSource(src); err == nil {
				t.Error("wrongly eligible for outlined preview")
			}
			if !bytes.Equal(smoothOlePreview(src), src) {
				t.Error("original text rendering state changed")
			}
		})
	}
}
