//go:build windows

package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"testing"
	"time"
	"unsafe"
)

func assertPreviewPreserved(t *testing.T, src, out []byte) {
	t.Helper()
	if !emfPlusDual(out) {
		t.Fatal("missing dual vector representation")
	}
	sr, _ := previewRecords(src)
	or, err := previewRecords(out)
	if err != nil {
		t.Fatal(err)
	}
	h := append([]byte(nil), or[0]...)
	copy(h[48:56], sr[0][48:56])
	if !bytes.Equal(h, sr[0]) {
		t.Fatal("physical frame, bounds or device changed")
	}
	var fallback []byte
	for _, r := range or[1:] {
		if binary.LittleEndian.Uint32(r) != 70 {
			fallback = append(fallback, r...)
		}
	}
	if !bytes.Equal(fallback, src[len(sr[0]):]) {
		t.Fatal("original GDI fallback changed")
	}
}

func TestOlePreviewDualPreservesVectorsAndExtent(t *testing.T) {
	for _, path := range []string{"testdata/ole/real.emf", "testdata/ole/blank.emf", "ole_samples/sample-pyridine.emf", "testdata/ole/quality127.emf"} {
		t.Run(path, func(t *testing.T) {
			src, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			out, err := convertOlePreview(src)
			if err != nil {
				t.Fatal(err)
			}
			assertPreviewPreserved(t, src, out)
			if again := smoothOlePreview(out); !bytes.Equal(out, again) {
				t.Fatal("dual conversion is not idempotent")
			}
		})
	}
}

func TestOlePreviewUnsupportedKeepsOriginal(t *testing.T) {
	src, err := os.ReadFile("testdata/ole/real.emf")
	if err != nil {
		t.Fatal(err)
	}
	for _, kind := range []string{"Arabic", "Cyrillic", "combining mark", "surrogate", "unknown font", "unsupported record", "short"} {
		t.Run(kind, func(t *testing.T) {
			b := append([]byte(nil), src...)
			rr, _ := previewRecords(b)
			switch kind {
			case "Arabic", "Cyrillic", "combining mark", "surrogate":
				for _, r := range rr {
					if binary.LittleEndian.Uint32(r) == 84 {
						off := binary.LittleEndian.Uint32(r[48:])
						c := map[string]uint16{"Arabic": 0x0645, "Cyrillic": 0x0416, "combining mark": 0x0301, "surrogate": 0xd83d}[kind]
						binary.LittleEndian.PutUint16(r[off:], c)
						break
					}
				}
			case "unknown font":
				for _, r := range rr {
					if binary.LittleEndian.Uint32(r) == 82 {
						binary.LittleEndian.PutUint16(r[40:], 'X')
						break
					}
				}
			case "unsupported record":
				binary.LittleEndian.PutUint32(rr[1], 76)
			case "short":
				b = b[:len(b)-3]
			}
			if _, err := convertOlePreview(b); err == nil {
				t.Fatal("unsupported input converted")
			}
			chosen, cause := selectOlePreview(b)
			if cause == nil || !bytes.Equal(chosen, b) || !bytes.Equal(smoothOlePreview(b), b) {
				t.Fatalf("missing fallback cause or original data changed: %v", cause)
			}
		})
	}
}

func TestOlePreviewWorkingCopy(t *testing.T) {
	src, err := os.ReadFile("testdata/ole/real.emf")
	if err != nil {
		t.Fatal(err)
	}
	doc := []byte(`{"format":"StructureStudio","version":1,"atoms":[],"bonds":[],"texts":[]}`)
	e := &oleEmbed{}
	if err = e.setWorking(doc, src); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(e.wdoc, doc) {
		t.Fatal("editable document changed")
	}
	assertPreviewPreserved(t, src, e.wemf)
	e.commit()
	if !bytes.Equal(e.doc, doc) || !emfPlusDual(e.emf) {
		t.Fatal("commit lost document or preview")
	}
	e.markEnded()
	if err = e.setWorking(doc, src); err == nil {
		t.Fatal("closed object accepted new working state")
	}
}

func TestPreviewConversionProof(t *testing.T) {
	path := os.Getenv("OPENDRAW_PREVIEW_SOURCE")
	if path == "" {
		t.Skip("synthetic preview fixture not selected")
	}
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	out, err := convertOlePreview(b)
	if err != nil {
		t.Fatal(err)
	}
	assertPreviewPreserved(t, b, out)
	rr, _, err := previewSource(b)
	if err != nil {
		t.Fatal(err)
	}
	intermediate, _, err := preparePreviewText(b, rr)
	if err != nil {
		t.Fatal(err)
	}
	dir := os.Getenv("OPENDRAW_PREVIEW_OUTPUT")
	if dir == "" {
		t.Fatal("OPENDRAW_PREVIEW_OUTPUT required")
	}
	if err = os.MkdirAll(dir, 0755); err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(filepath.Join(dir, "emfplus-dual.emf"), out, 0600); err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(filepath.Join(dir, "outline-intermediate.emf"), intermediate, 0600); err != nil {
		t.Fatal(err)
	}
	x, y, _ := emfFrame(b)
	xx, yy, _ := emfFrame(out)
	j, _ := json.MarshalIndent(map[string]any{"scope": "Windows in-memory EMF conversion, no Office/UI", "inputBytes": len(b), "outputBytes": len(out), "inputFrame": []int32{x, y}, "outputFrame": []int32{xx, yy}, "dual": emfPlusDual(out)}, "", "  ")
	os.WriteFile(filepath.Join(dir, "conversion-proof.json"), j, 0600)
	t.Log(string(j))
	start := time.Now()
	const runs = 50
	for i := 0; i < runs; i++ {
		if _, err := convertOlePreview(b); err != nil {
			t.Fatal(err)
		}
	}
	t.Logf("50 conversions total %.3f ms; average %.3f ms (Windows in-memory, not Office)", float64(time.Since(start).Microseconds())/1000, float64(time.Since(start).Microseconds())/1000/runs)
}

func TestPreviewCacheProof(t *testing.T) {
	dir := os.Getenv("OPENDRAW_PREVIEW_OUTPUT")
	if dir == "" {
		t.Skip("local output not selected")
	}
	emf, err := os.ReadFile(filepath.Join(dir, "emfplus-dual.emf"))
	if err != nil {
		t.Fatal(err)
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	hr, _, _ := procOleInitialize.Call(0)
	if failed(hr) {
		t.Fatal(hrText(hr))
	}
	defer procOleUninitialize.Call()
	stg, err := buildObjectStorage([]byte(`{"molecules":[]}`), emf)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(stg)
	raw, err := stgReadStream(stg, olePresStream, 64<<20)
	if err != nil {
		t.Fatal(err)
	}
	os.WriteFile(filepath.Join(dir, "dual-cache.olepres"), raw, 0600)
	p, ok := parseOlePres(raw)
	t.Logf("cache %+v ok=%v", p, ok)
	if sourcePath := os.Getenv("OPENDRAW_PREVIEW_SOURCE"); sourcePath != "" {
		source, err := os.ReadFile(sourcePath)
		if err != nil {
			t.Fatal(err)
		}
		original, err := buildObjectStorage([]byte(`{"molecules":[]}`), source)
		if err != nil {
			t.Fatal(err)
		}
		originalRaw, err := stgReadStream(original, olePresStream, 64<<20)
		comRelease(original)
		if err != nil {
			t.Fatal(err)
		}
		op, ok := parseOlePres(originalRaw)
		if !ok || p.Width != op.Width || p.Height != op.Height {
			t.Fatalf("cache extent changed: before=%+v after=%+v", op, p)
		}
		t.Logf("cache physical extent equals unmodified-source cache: %d x %d HIMETRIC", p.Width, p.Height)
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
	b := make([]byte, n)
	procGetEnhMetaFileBits.Call(med.data, n, uintptr(unsafe.Pointer(&b[0])))
	os.WriteFile(filepath.Join(dir, "dual-cache-retrieved.emf"), b, 0600)
	if !emfPlusDual(b) {
		t.Fatal("OLE cache lost enhanced vector representation")
	}
	doc, stored, err := readObjectStorage(stg)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(stored, emf) || !bytes.Equal(doc, []byte(`{"molecules":[]}`)) {
		t.Fatal("OLE storage roundtrip changed document or preview")
	}
	t.Logf("retrieved EMF %d bytes", len(b))
}
