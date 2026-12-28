//go:build windows

package main

// OLE previews retain the frontend's complete classic EMF and add an EMF+
// vector representation. GDI+ hosts can antialias it; GDI hosts still see the
// original picture. No bitmap, coordinate-DPI change or line-width change is
// involved. The document JSON is independent of both representations.
// https://learn.microsoft.com/windows/win32/api/gdiplusheaders/nf-gdiplusheaders-metafile-converttoemfplus(constgraphics_outint_emftype_constwchar)
// https://learn.microsoft.com/openspecs/windows_protocols/ms-emfplus/8b9363ba-cf5b-4d35-bced-0620e3b5b5ef
import (
	"bytes"
	"encoding/binary"
	"fmt"
	"runtime"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	previewGdip           = windows.NewLazySystemDLL("gdiplus.dll")
	previewStartup        = previewGdip.NewProc("GdiplusStartup")
	previewShutdown       = previewGdip.NewProc("GdiplusShutdown")
	previewFromEMF        = previewGdip.NewProc("GdipCreateMetafileFromEmf")
	previewDispose        = previewGdip.NewProc("GdipDisposeImage")
	previewFromHDC        = previewGdip.NewProc("GdipCreateFromHDC")
	previewDeleteGraphics = previewGdip.NewProc("GdipDeleteGraphics")
	previewSmoothing      = previewGdip.NewProc("GdipSetSmoothingMode")
	previewTextHint       = previewGdip.NewProc("GdipSetTextRenderingHint")
	previewPixelOffset    = previewGdip.NewProc("GdipSetPixelOffsetMode")
	previewConvert        = previewGdip.NewProc("GdipConvertToEmfPlus")
	previewGetEMF         = previewGdip.NewProc("GdipGetHemfFromMetafile")
	previewCreateDC       = gdi2.NewProc("CreateCompatibleDC")
	previewDeleteDC       = gdi2.NewProc("DeleteDC")
)

type previewStartupInput struct {
	Version                  uint32
	DebugCallback            uintptr
	SuppressBackgroundThread int32
	SuppressExternalCodecs   int32
	StartupParameters        int32 // GdiplusStartupInputEx (version 2)
}

func previewRecords(b []byte) ([][]byte, error) {
	var records [][]byte
	for off := 0; off < len(b); {
		if len(b)-off < 8 {
			return nil, fmt.Errorf("short EMF record")
		}
		n := int(binary.LittleEndian.Uint32(b[off+4:]))
		if n < 8 || n%4 != 0 || n > len(b)-off {
			return nil, fmt.Errorf("invalid EMF record length")
		}
		records = append(records, b[off:off+n])
		off += n
	}
	if len(records) < 2 || binary.LittleEndian.Uint32(records[0]) != 1 || binary.LittleEndian.Uint32(records[len(records)-1]) != 14 {
		return nil, fmt.Errorf("incomplete EMF")
	}
	return records, nil
}

func emfPlusDual(b []byte) bool {
	records, err := previewRecords(b)
	if err != nil {
		return false
	}
	for _, r := range records {
		if len(r) >= 44 && binary.LittleEndian.Uint32(r) == 70 && bytes.Equal(r[12:16], []byte("EMF+")) && binary.LittleEndian.Uint16(r[16:]) == 0x4001 {
			return binary.LittleEndian.Uint16(r[18:])&1 != 0
		}
	}
	return false
}

// Only the frontend writer's untransformed vector subset is eligible. Text
// outside the existing Arial ASCII fast path uses bounded GDI glyph outlines;
// unknown fonts/scripts/layouts keep the original complete representation.
func previewSource(src []byte) ([][]byte, []uint16, error) {
	records, err := previewRecords(src)
	if err != nil {
		return nil, nil, err
	}
	le := binary.LittleEndian
	h := records[0]
	if len(h) != 108 || le.Uint32(h[48:]) != uint32(len(src)) || le.Uint32(h[52:]) != uint32(len(records)) || le.Uint32(h[72:]) != 14400 || le.Uint32(h[76:]) != 14400 || le.Uint32(h[80:]) != 254 || le.Uint32(h[84:]) != 254 || le.Uint32(h[8:]) != 0 || le.Uint32(h[12:]) != 0 {
		return nil, nil, fmt.Errorf("preview source is outside the frontend EMF subset")
	}
	var chars []uint16
	baselineLeft, winding, transparent := false, false, false
	for _, r := range records[1 : len(records)-1] {
		switch le.Uint32(r) {
		case 18, 22, 19, 17, 24, 37, 40:
			if len(r) != 12 {
				return nil, nil, fmt.Errorf("invalid EMF state record")
			}
			switch le.Uint32(r) {
			case 17:
				if le.Uint32(r[8:]) != 1 {
					return nil, nil, fmt.Errorf("unsupported mapping")
				}
			case 18:
				transparent = le.Uint32(r[8:]) == 1
			case 19:
				winding = le.Uint32(r[8:]) == 2
			case 22:
				baselineLeft = le.Uint32(r[8:]) == 24
			}
		case 3, 4:
			if len(r) < 28 || uint64(le.Uint32(r[24:]))*8+28 != uint64(len(r)) {
				return nil, nil, fmt.Errorf("invalid EMF polygon")
			}
		case 39:
			if len(r) != 24 || le.Uint32(r[12:]) != 0 {
				return nil, nil, fmt.Errorf("unsupported brush")
			}
		case 42:
			if len(r) != 24 {
				return nil, nil, fmt.Errorf("invalid ellipse")
			}
		case 95:
			if len(r) != 52 || le.Uint32(r[28:])&^uint32(0x300) != 0x10000 || le.Uint32(r[36:]) != 0 || le.Uint32(r[48:]) != 0 {
				return nil, nil, fmt.Errorf("unsupported pen")
			}
		case 82:
			if len(r) != 104 {
				return nil, nil, fmt.Errorf("unsupported font record")
			}
			if !previewFontAllowed(previewFontName(r)) || int32(le.Uint32(r[12:])) >= 0 || le.Uint32(r[16:]) != 0 || le.Uint32(r[20:]) != 0 || le.Uint32(r[24:]) != 0 || (le.Uint32(r[28:]) != 400 && le.Uint32(r[28:]) != 700) || r[32] > 1 || r[33] != 0 || r[34] != 0 {
				return nil, nil, fmt.Errorf("font/glyph conversion outside the verified subset")
			}
		case 84:
			// Outlined previews use these native GDI settings. Preserve the
			// original EMF for other alignments, fill rules or backgrounds.
			if !baselineLeft || !winding || !transparent {
				return nil, nil, fmt.Errorf("unsupported text rendering state")
			}
			if len(r) < 76 || le.Uint32(r[24:]) != 1 || le.Uint32(r[52:]) != 0 {
				return nil, nil, fmt.Errorf("unsupported text layout")
			}
			n, off, dx := uint64(le.Uint32(r[44:])), uint64(le.Uint32(r[48:])), uint64(le.Uint32(r[72:]))
			if off < 76 || off+2*n > uint64(len(r)) || dx < off+2*n || dx+4*n > uint64(len(r)) {
				return nil, nil, fmt.Errorf("invalid text run")
			}
			for i := uint64(0); i < n; i++ {
				c := le.Uint16(r[off+2*i:])
				if !previewCharacterAllowed(c) {
					return nil, nil, fmt.Errorf("glyph outside the verified subset")
				}
				chars = append(chars, c)
			}
		default:
			return nil, nil, fmt.Errorf("unsupported source EMF record %d", le.Uint32(r))
		}
	}
	return records, chars, nil
}

// Native conversion can rebuild the EMF header using the current display's
// dimensions. Keep only its independent EMF+ records and retain the frontend
// header and *all* original GDI records byte for byte. The final EMF+ EOF is
// placed immediately before the original EMF EOF as required by MS-EMFPLUS.
func joinPreviewDual(src, converted []byte, chars []uint16) ([]byte, error) {
	orig, err := previewRecords(src)
	if err != nil {
		return nil, err
	}
	records, err := previewRecords(converted)
	if err != nil {
		return nil, err
	}
	le := binary.LittleEndian
	var body, eof []byte
	var convertedChars []uint16
	headers, ends := 0, 0
	for _, r := range records {
		if le.Uint32(r) != 70 || len(r) < 16 || !bytes.Equal(r[12:16], []byte("EMF+")) {
			continue
		}
		limit := int(le.Uint32(r[8:])) + 12
		if limit > len(r) || limit < 16 {
			return nil, fmt.Errorf("invalid EMF+ comment")
		}
		for off := 16; off < limit; {
			if limit-off < 12 {
				return nil, fmt.Errorf("short EMF+ record")
			}
			n := int(le.Uint32(r[off+4:]))
			if n < 12 || n%4 != 0 || n > limit-off {
				return nil, fmt.Errorf("invalid EMF+ record")
			}
			p := append([]byte(nil), r[off:off+n]...)
			switch le.Uint16(p) {
			case 0x4001:
				headers++
				if len(body) != 0 || n != 28 {
					return nil, fmt.Errorf("invalid EMF+ header")
				}
				le.PutUint16(p[2:], le.Uint16(p[2:])|1) // complete GDI fallback retained below
			case 0x4002:
				ends++
				eof = append(eof, p...)
				off += n
				continue
			case 0x4004, 0x401a, 0x401b:
				return nil, fmt.Errorf("conversion needs GDI or bitmap emulation")
			case 0x4008:
				kind := (le.Uint16(p[2:]) >> 8) & 0x7f
				if kind == 5 || kind == 8 {
					return nil, fmt.Errorf("conversion contains a bitmap")
				}
			case 0x4036:
				if n < 28 || le.Uint32(p[16:]) != 1 {
					return nil, fmt.Errorf("conversion changed character mapping")
				}
				count := uint64(le.Uint32(p[24:]))
				if 28+count*2 > uint64(n) {
					return nil, fmt.Errorf("invalid converted text")
				}
				for i := uint64(0); i < count; i++ {
					convertedChars = append(convertedChars, le.Uint16(p[28+2*i:]))
				}
			}
			if ends != 0 {
				return nil, fmt.Errorf("EMF+ record after EOF")
			}
			body = append(body, p...)
			off += n
		}
	}
	if headers != 1 || ends != 1 || len(convertedChars) != len(chars) {
		return nil, fmt.Errorf("incomplete conversion")
	}
	for i, c := range chars {
		if convertedChars[i] != c {
			return nil, fmt.Errorf("conversion changed text")
		}
	}
	comment := func(p []byte) []byte {
		r := make([]byte, 16+len(p))
		le.PutUint32(r, 70)
		le.PutUint32(r[4:], uint32(len(r)))
		le.PutUint32(r[8:], uint32(len(p)+4))
		copy(r[12:], "EMF+")
		copy(r[16:], p)
		return r
	}
	out := append([]byte(nil), orig[0]...)
	out = append(out, comment(body)...)
	for _, r := range orig[1 : len(orig)-1] {
		out = append(out, r...)
	}
	out = append(out, comment(eof)...)
	out = append(out, orig[len(orig)-1]...)
	if len(out) > oleMaxEMF {
		return nil, fmt.Errorf("converted preview is too large")
	}
	le.PutUint32(out[48:], uint32(len(out)))
	le.PutUint32(out[52:], uint32(len(orig)+2))
	return out, nil
}

// No window, screen capture, clipboard, registry or Office call occurs here.
// A failed or unsupported conversion keeps the input representation intact.
func smoothOlePreview(src []byte) []byte {
	chosen, _ := selectOlePreview(src)
	return chosen
}

// Record the outcome of the same conversion that supplied the bytes.
// A second Windows graphics call is not evidence for the first call.
func selectOlePreview(src []byte) ([]byte, error) {
	if len(src) == 0 || emfPlusDual(src) {
		return src, nil
	}
	b, err := convertOlePreview(src)
	if err != nil {
		oleLog("preview: keeping original EMF: %v", err)
		return src, err
	}
	return b, nil
}

func convertOlePreview(src []byte) ([]byte, error) {
	if _, _, ok := emfFrame(src); !ok {
		return nil, fmt.Errorf("invalid source frame")
	}
	records, _, err := previewSource(src)
	if err != nil {
		return nil, err
	}
	intermediate, chars, err := preparePreviewText(src, records)
	if err != nil {
		return nil, err
	}
	if err = previewConvert.Find(); err != nil {
		return nil, err
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	var token uintptr
	in := previewStartupInput{Version: 2, SuppressExternalCodecs: 1}
	if s, _, _ := previewStartup.Call(uintptr(unsafe.Pointer(&token)), uintptr(unsafe.Pointer(&in)), 0); s != 0 {
		return nil, fmt.Errorf("GdiplusStartup: %d", s)
	}
	defer previewShutdown.Call(token)
	hdc, _, _ := previewCreateDC.Call(0)
	if hdc == 0 {
		return nil, fmt.Errorf("CreateCompatibleDC")
	}
	defer previewDeleteDC.Call(hdc)
	var graphics uintptr
	if s, _, _ := previewFromHDC.Call(hdc, uintptr(unsafe.Pointer(&graphics))); s != 0 {
		return nil, fmt.Errorf("GdipCreateFromHDC: %d", s)
	}
	defer previewDeleteGraphics.Call(graphics)
	for _, c := range []struct {
		p *windows.LazyProc
		v uintptr
	}{{previewSmoothing, 4}, {previewTextHint, 4}, {previewPixelOffset, 4}} {
		if s, _, _ := c.p.Call(graphics, c.v); s != 0 {
			return nil, fmt.Errorf("preview setting: %d", s)
		}
	}
	h := emfHandle(intermediate)
	if h == 0 {
		return nil, fmt.Errorf("SetEnhMetaFileBits")
	}
	var source uintptr
	if s, _, _ := previewFromEMF.Call(h, 1, uintptr(unsafe.Pointer(&source))); s != 0 {
		procDeleteEnhMetaFile.Call(h)
		return nil, fmt.Errorf("GdipCreateMetafileFromEmf: %d", s)
	}
	defer previewDispose.Call(source)
	var converted uintptr
	var flags int32
	if s, _, _ := previewConvert.Call(graphics, source, uintptr(unsafe.Pointer(&flags)), 5, 0, uintptr(unsafe.Pointer(&converted))); s != 0 || converted == 0 {
		return nil, fmt.Errorf("GdipConvertToEmfPlus: %d / %d", s, flags)
	}
	defer previewDispose.Call(converted)
	// The Windows API reports Text=2 for its DrawDriverString conversion.
	// Accept only this verified text subset, after the character check above
	// and below; reject raster-op and invalid-record conversion flags.
	if flags&^2 != 0 {
		return nil, fmt.Errorf("unsupported conversion flags: %d", flags)
	}
	var out uintptr
	if s, _, _ := previewGetEMF.Call(converted, uintptr(unsafe.Pointer(&out))); s != 0 || out == 0 {
		return nil, fmt.Errorf("GdipGetHemfFromMetafile: %d", s)
	}
	defer procDeleteEnhMetaFile.Call(out)
	n, _, _ := procGetEnhMetaFileBits.Call(out, 0, 0)
	if n < 108 || n > oleMaxEMF {
		return nil, fmt.Errorf("converted size: %d", n)
	}
	b := make([]byte, n)
	if r, _, _ := procGetEnhMetaFileBits.Call(out, n, uintptr(unsafe.Pointer(&b[0]))); r != n {
		return nil, fmt.Errorf("GetEnhMetaFileBits")
	}
	return joinPreviewDual(src, b, chars)
}
