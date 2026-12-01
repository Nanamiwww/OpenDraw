//go:build windows

package main

// ExtTextOutW is the same GDI text operation stored by the frontend. Capturing
// it inside a path preserves its font fallback and explicit character origins,
// instead of asking GDI+ to reinterpret Chinese through an Arial cmap.
// https://learn.microsoft.com/windows/win32/api/wingdi/nf-wingdi-exttextoutw
// https://learn.microsoft.com/windows/win32/api/wingdi/nf-wingdi-getpath
import (
	"bytes"
	"encoding/binary"
	"fmt"
	"runtime"
	"strings"
	"unicode"
	"unicode/utf16"
	"unsafe"
)

var (
	previewCreateFont   = gdi2.NewProc("CreateFontIndirectW")
	previewSelect       = gdi2.NewProc("SelectObject")
	previewDeleteObject = gdi2.NewProc("DeleteObject")
	previewTextFace     = gdi2.NewProc("GetTextFaceW")
	previewBeginPath    = gdi2.NewProc("BeginPath")
	previewAbortPath    = gdi2.NewProc("AbortPath")
	previewEndPath      = gdi2.NewProc("EndPath")
	previewGetPath      = gdi2.NewProc("GetPath")
	previewExtTextOut   = gdi2.NewProc("ExtTextOutW")
	previewSetTextAlign = gdi2.NewProc("SetTextAlign")
	previewSetBkMode    = gdi2.NewProc("SetBkMode")
)

func previewFontName(r []byte) string {
	var name []uint16
	for off := 40; off+2 <= len(r) && off < 104; off += 2 {
		c := binary.LittleEndian.Uint16(r[off:])
		if c == 0 {
			break
		}
		name = append(name, c)
	}
	return string(utf16.Decode(name))
}

func previewFontAllowed(name string) bool {
	switch strings.ToLower(name) {
	case "arial", "helvetica", "times new roman", "microsoft yahei", "微软雅黑", "simsun", "宋体":
		return true
	}
	return false
}

func previewFontResolved(requested, actual string) bool {
	if strings.EqualFold(requested, actual) {
		return true
	}
	switch strings.ToLower(requested) {
	case "helvetica":
		return strings.EqualFold(actual, "Arial")
	case "microsoft yahei", "微软雅黑":
		return strings.EqualFold(actual, "Microsoft YaHei") || actual == "微软雅黑"
	case "simsun", "宋体":
		return strings.EqualFold(actual, "SimSun") || actual == "宋体"
	}
	return false
}

// A deliberately bounded script set for chemistry captions. Joining scripts,
// combining sequences, surrogate pairs, symbols without tested positioning,
// custom/raster fonts and missing glyphs retain the original complete EMF.
func previewCharacterAllowed(c uint16) bool {
	if c >= 32 && c <= 126 {
		return true
	}
	if c == 0xa0 || c == 0x3000 {
		return true
	}
	r := rune(c)
	if c >= 0x4e00 && c <= 0x9fa5 {
		return true
	}
	if unicode.In(r, unicode.Greek) && unicode.IsLetter(r) {
		return true
	}
	if c >= 0xa0 && c <= 0x24f && (unicode.IsLetter(r) || unicode.IsNumber(r)) {
		return true
	}
	if c >= 0x2080 && c <= 0x209f && (unicode.IsLetter(r) || unicode.IsNumber(r)) {
		return true
	}
	switch c {
	case 0x00b0, 0x00b1, 0x00b7, 0x00d7, 0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2032, 0x2033, 0x2070, 0x2074, 0x2075, 0x2076, 0x2077, 0x2078, 0x2079, 0x207a, 0x207b, 0x207d, 0x207e, 0x208a, 0x208b, 0x208d, 0x208e, 0x2212, 0x3001, 0x3002, 0x3008, 0x3009, 0x300a, 0x300b, 0xff08, 0xff09, 0xff0c, 0xff0e, 0xff1a, 0xff1b:
		return true
	}
	return false
}

type previewPathPoint struct{ X, Y int32 }
type previewTextPath struct {
	Points []previewPathPoint
	Types  []byte
}

func capturePreviewText(hdc uintptr, x, y int32, text []uint16, dx []int32) (previewTextPath, error) {
	if len(text) == 0 || len(text) > 8192 || (len(dx) != 0 && len(dx) != len(text)) {
		return previewTextPath{}, fmt.Errorf("unsupported text run length")
	}
	if r, _, _ := previewBeginPath.Call(hdc); r == 0 {
		return previewTextPath{}, fmt.Errorf("BeginPath")
	}
	var advances *int32
	if len(dx) > 0 {
		advances = &dx[0]
	}
	r, _, lastErr := previewExtTextOut.Call(hdc, uintptr(x), uintptr(y), 0, 0, uintptr(unsafe.Pointer(&text[0])), uintptr(len(text)), uintptr(unsafe.Pointer(advances)))
	runtime.KeepAlive(text)
	runtime.KeepAlive(dx)
	if r == 0 {
		previewAbortPath.Call(hdc)
		return previewTextPath{}, fmt.Errorf("ExtTextOutW (%d UTF-16 units): %w", len(text), lastErr)
	}
	if r, _, err := previewEndPath.Call(hdc); r == 0 {
		previewAbortPath.Call(hdc)
		return previewTextPath{}, fmt.Errorf("EndPath: %w", err)
	}
	count, _, lastErr := previewGetPath.Call(hdc, 0, 0, 0)
	n := int32(count)
	if n < 0 || n > 1<<20 {
		return previewTextPath{}, fmt.Errorf("GetPath size %d: %w", n, lastErr)
	}
	p := previewTextPath{Points: make([]previewPathPoint, int(n)), Types: make([]byte, int(n))}
	if n > 0 {
		got, _, err := previewGetPath.Call(hdc, uintptr(unsafe.Pointer(&p.Points[0])), uintptr(unsafe.Pointer(&p.Types[0])), uintptr(n))
		if int32(got) != n {
			return previewTextPath{}, fmt.Errorf("GetPath read %d of %d points (%d UTF-16 units): %w", int32(got), n, len(text), err)
		}
	}
	return p, nil
}

func (p previewTextPath) signature() []byte {
	b := make([]byte, len(p.Points)*8+len(p.Types))
	le := binary.LittleEndian
	for i, q := range p.Points {
		le.PutUint32(b[i*8:], uint32(q.X))
		le.PutUint32(b[i*8+4:], uint32(q.Y))
	}
	copy(b[len(p.Points)*8:], p.Types)
	return b
}

type previewFont struct {
	Name    string
	LogFont []byte
	Handle  uintptr
	Checked map[uint16]bool
	Missing [][]byte
}

func (f *previewFont) checkCharacters(hdc uintptr, chars []uint16) error {
	if f.Checked == nil {
		f.Checked = map[uint16]bool{}
		for _, c := range []uint16{0xffff, 0x0378} {
			p, err := capturePreviewText(hdc, 0, 0, []uint16{c}, nil)
			if err != nil {
				return err
			}
			f.Missing = append(f.Missing, p.signature())
		}
	}
	for _, c := range chars {
		if c == 32 || c == 0xa0 || c == 0x3000 || f.Checked[c] {
			continue
		}
		p, err := capturePreviewText(hdc, 0, 0, []uint16{c}, nil)
		if err != nil {
			return err
		}
		if len(p.Points) == 0 {
			return fmt.Errorf("empty glyph outline U+%04X", c)
		}
		sig := p.signature()
		for _, m := range f.Missing {
			if bytes.Equal(sig, m) {
				return fmt.Errorf("missing glyph U+%04X", c)
			}
		}
		f.Checked[c] = true
	}
	return nil
}

func previewEMFRecord(kind uint32, data []byte) []byte {
	r := make([]byte, 8+len(data))
	binary.LittleEndian.PutUint32(r, kind)
	binary.LittleEndian.PutUint32(r[4:], uint32(len(r)))
	copy(r[8:], data)
	return r
}
func previewU32(v uint32) []byte { b := make([]byte, 4); binary.LittleEndian.PutUint32(b, v); return b }

func (p previewTextPath) records(brush, color uint32) ([][]byte, error) {
	if len(p.Points) == 0 {
		return nil, nil
	} // an all-space run
	le := binary.LittleEndian
	box := [4]int32{p.Points[0].X, p.Points[0].Y, p.Points[0].X, p.Points[0].Y}
	for _, q := range p.Points {
		if q.X < box[0] {
			box[0] = q.X
		}
		if q.Y < box[1] {
			box[1] = q.Y
		}
		if q.X > box[2] {
			box[2] = q.X
		}
		if q.Y > box[3] {
			box[3] = q.Y
		}
	}
	bounds := make([]byte, 16)
	for i, v := range box {
		le.PutUint32(bounds[i*4:], uint32(v))
	}
	data := make([]byte, (20+len(p.Points)*9+3)&^3)
	copy(data, bounds)
	le.PutUint32(data[16:], uint32(len(p.Points)))
	for i, q := range p.Points {
		le.PutUint32(data[20+i*8:], uint32(q.X))
		le.PutUint32(data[24+i*8:], uint32(q.Y))
	}
	copy(data[20+len(p.Points)*8:], p.Types)
	brushData := make([]byte, 16)
	le.PutUint32(brushData, brush)
	le.PutUint32(brushData[8:], color)
	return [][]byte{previewEMFRecord(33, nil), previewEMFRecord(39, brushData), previewEMFRecord(37, previewU32(brush)), previewEMFRecord(59, nil), previewEMFRecord(56, data), previewEMFRecord(60, nil), previewEMFRecord(62, bounds), previewEMFRecord(34, previewU32(0xffffffff)), previewEMFRecord(40, previewU32(brush))}, nil
}

// Keep the old fast path for Arial ASCII. Outline only the other verified
// runs in an intermediate EMF; joinPreviewDual always keeps the ORIGINAL
// source's complete classic records, not this intermediate representation.
func preparePreviewText(src []byte, records [][]byte) ([]byte, []uint16, error) {
	le := binary.LittleEndian
	fonts := map[uint32]*previewFont{}
	var current *previewFont
	var driverChars []uint16
	var dc, originalFont uintptr
	// A memory DC created with NULL belongs to its creating thread.
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	defer func() {
		if dc != 0 {
			if originalFont != 0 {
				previewSelect.Call(dc, originalFont)
			}
			for _, f := range fonts {
				if f.Handle != 0 {
					previewDeleteObject.Call(f.Handle)
				}
			}
			previewDeleteDC.Call(dc)
		}
	}()
	var result [][]byte
	changed := false
	color := uint32(0)
	brush := uint32(le.Uint16(src[56:]))
	size := len(records[0])
	for _, r := range records[1:] {
		kind := le.Uint32(r)
		switch kind {
		case 82:
			h := le.Uint32(r[8:])
			if fonts[h] != nil {
				return nil, nil, fmt.Errorf("font handle %d already active", h)
			}
			fonts[h] = &previewFont{Name: previewFontName(r), LogFont: r[12:104]}
		case 40: // EMR_DELETEOBJECT: a later font may reuse this slot.
			h := le.Uint32(r[8:])
			if f := fonts[h]; f != nil {
				if current == f {
					current = nil
				}
				if f.Handle != 0 {
					// The outline DC may still select this font even when the
					// source EMF has already selected a stock or ASCII font.
					previewSelect.Call(dc, originalFont)
					if ok, _, err := previewDeleteObject.Call(f.Handle); ok == 0 {
						return nil, nil, fmt.Errorf("DeleteObject font: %w", err)
					}
				}
				delete(fonts, h)
			}
		case 37:
			h := le.Uint32(r[8:])
			if f := fonts[h]; f != nil {
				current = f
			} else if h == 0x8000000d {
				current = nil
			}
		case 24:
			color = le.Uint32(r[8:])
		}
		if kind != 84 {
			result = append(result, r)
			size += len(r)
			continue
		}
		if current == nil {
			return nil, nil, fmt.Errorf("text has no verified font")
		}
		n, off, dxoff := int(le.Uint32(r[44:])), int(le.Uint32(r[48:])), int(le.Uint32(r[72:]))
		chars := make([]uint16, n)
		dx := make([]int32, n)
		ascii := strings.EqualFold(current.Name, "Arial")
		for i := range chars {
			chars[i] = le.Uint16(r[off+i*2:])
			dx[i] = int32(le.Uint32(r[dxoff+i*4:]))
			if chars[i] < 32 || chars[i] > 126 {
				ascii = false
			}
		}
		if ascii {
			driverChars = append(driverChars, chars...)
			result = append(result, r)
			size += len(r)
			continue
		}
		if dc == 0 {
			if brush == 0xffff {
				return nil, nil, fmt.Errorf("no outline brush handle available")
			}
			dc, _, _ = previewCreateDC.Call(0)
			if dc == 0 {
				return nil, nil, fmt.Errorf("CreateCompatibleDC for outlines")
			}
			previewSetTextAlign.Call(dc, 24)
			previewSetBkMode.Call(dc, 1)
		}
		if current.Handle == 0 {
			lf := current.LogFont
			current.Handle, _, _ = previewCreateFont.Call(uintptr(unsafe.Pointer(&lf[0])))
			runtime.KeepAlive(lf)
			if current.Handle == 0 {
				return nil, nil, fmt.Errorf("CreateFontIndirectW")
			}
		}
		old, _, _ := previewSelect.Call(dc, current.Handle)
		if old == 0 || old == ^uintptr(0) {
			return nil, nil, fmt.Errorf("SelectObject font")
		}
		if originalFont == 0 {
			originalFont = old
		}
		face := make([]uint16, 64)
		got, _, _ := previewTextFace.Call(dc, uintptr(len(face)), uintptr(unsafe.Pointer(&face[0])))
		if got == 0 || got >= uintptr(len(face)) || !previewFontResolved(current.Name, strings.TrimRight(string(utf16.Decode(face[:got])), "\x00")) {
			return nil, nil, fmt.Errorf("requested font unavailable: %s", current.Name)
		}
		if err := current.checkCharacters(dc, chars); err != nil {
			return nil, nil, fmt.Errorf("font %s: %w", current.Name, err)
		}
		p, err := capturePreviewText(dc, int32(le.Uint32(r[36:])), int32(le.Uint32(r[40:])), chars, dx)
		if err != nil {
			return nil, nil, err
		}
		rr, err := p.records(brush, color)
		if err != nil {
			return nil, nil, err
		}
		for _, pr := range rr {
			size += len(pr)
		}
		if size > oleMaxEMF {
			return nil, nil, fmt.Errorf("outlined preview exceeds size limit")
		}
		result = append(result, rr...)
		changed = true
	}
	if !changed {
		return src, driverChars, nil
	}
	b := append([]byte(nil), records[0]...)
	for _, r := range result {
		b = append(b, r...)
	}
	le.PutUint32(b[48:], uint32(len(b)))
	le.PutUint32(b[52:], uint32(len(result)+1))
	le.PutUint16(b[56:], uint16(brush+1))
	return b, driverChars, nil
}
