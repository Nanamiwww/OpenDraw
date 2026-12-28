// Package clip converts PNG images into the formats the Windows clipboard
// expects. It is platform independent so it can be unit tested anywhere.
package clip

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"math"
)

// PNGToDIB returns a CF_DIB payload (BITMAPINFOHEADER + 24-bit bottom-up
// pixels) with transparent pixels composited onto white. dpi is written into
// the header so applications can place the bitmap at its physical size.
func PNGToDIB(data []byte, dpi float64) ([]byte, int, int, error) {
	cfg, err := png.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return nil, 0, 0, err
	}
	// Bound both the decoder's pixel buffer and the clipboard copy before
	// allocating either. The exporter already caps either side at 12000.
	if cfg.Width > 12000 || cfg.Height > 12000 || int64(cfg.Width)*int64(cfg.Height) > 32<<20 {
		return nil, 0, 0, fmt.Errorf("剪贴板图片过大（%d × %d），请降低导出分辨率", cfg.Width, cfg.Height)
	}
	img, err := png.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, 0, 0, err
	}
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	row := (w*3 + 3) &^ 3
	size := row * h
	out := make([]byte, 40+size)
	ppm := int32(3780) // 96 dpi for unknown or out-of-range density
	if density := math.Round(dpi / 0.0254); density >= 1 && density <= math.MaxInt32 {
		ppm = int32(density)
	}
	hdr := out[:40]
	binary.LittleEndian.PutUint32(hdr[0:], 40)
	binary.LittleEndian.PutUint32(hdr[4:], uint32(int32(w)))
	binary.LittleEndian.PutUint32(hdr[8:], uint32(int32(h))) // positive: bottom-up
	binary.LittleEndian.PutUint16(hdr[12:], 1)
	binary.LittleEndian.PutUint16(hdr[14:], 24)
	binary.LittleEndian.PutUint32(hdr[16:], 0) // BI_RGB
	binary.LittleEndian.PutUint32(hdr[20:], uint32(size))
	binary.LittleEndian.PutUint32(hdr[24:], uint32(ppm))
	binary.LittleEndian.PutUint32(hdr[28:], uint32(ppm))
	px := out[40:]
	// fast paths for what the PNG decoder returns for our exports (no per-pixel interface calls)
	switch m := img.(type) {
	case *image.NRGBA:
		for y := 0; y < h; y++ {
			dst := px[(h-1-y)*row:]
			src := m.Pix[y*m.Stride:]
			for x := 0; x < w; x++ {
				s := src[x*4 : x*4+4 : x*4+4]
				a := uint32(s[3])
				dst[x*3+0] = byte((uint32(s[2])*a + 255*(255-a)) / 255)
				dst[x*3+1] = byte((uint32(s[1])*a + 255*(255-a)) / 255)
				dst[x*3+2] = byte((uint32(s[0])*a + 255*(255-a)) / 255)
			}
		}
		return out, w, h, nil
	case *image.RGBA: // premultiplied: over white is c + (255 - a)
		for y := 0; y < h; y++ {
			dst := px[(h-1-y)*row:]
			src := m.Pix[y*m.Stride:]
			for x := 0; x < w; x++ {
				s := src[x*4 : x*4+4 : x*4+4]
				k := 255 - uint32(s[3])
				dst[x*3+0] = byte(min(255, uint32(s[2])+k))
				dst[x*3+1] = byte(min(255, uint32(s[1])+k))
				dst[x*3+2] = byte(min(255, uint32(s[0])+k))
			}
		}
		return out, w, h, nil
	}
	for y := 0; y < h; y++ {
		dst := px[(h-1-y)*row:]
		for x := 0; x < w; x++ {
			c := color.NRGBAModel.Convert(img.At(b.Min.X+x, b.Min.Y+y)).(color.NRGBA)
			a := uint32(c.A)
			// composite over white
			r := (uint32(c.R)*a + 255*(255-a)) / 255
			g := (uint32(c.G)*a + 255*(255-a)) / 255
			bl := (uint32(c.B)*a + 255*(255-a)) / 255
			dst[x*3+0] = byte(bl)
			dst[x*3+1] = byte(g)
			dst[x*3+2] = byte(r)
		}
	}
	return out, w, h, nil
}

// PNGDPI reads the physical resolution stored in a PNG pHYs chunk (0 if absent).
func PNGDPI(data []byte) float64 {
	if len(data) < 8 || string(data[:8]) != "\x89PNG\r\n\x1a\n" {
		return 0
	}
	o := 8
	for len(data)-o >= 12 {
		n := binary.BigEndian.Uint32(data[o:])
		if uint64(n) > uint64(len(data)-o-12) {
			return 0
		}
		typ := string(data[o+4 : o+8])
		if typ == "pHYs" && n == 9 {
			ppu := binary.BigEndian.Uint32(data[o+8:])
			if data[o+16] == 1 && ppu > 0 && ppu <= math.MaxInt32 && ppu == binary.BigEndian.Uint32(data[o+12:]) {
				return float64(ppu) * 0.0254
			}
			return 0
		}
		if typ == "IDAT" || typ == "IEND" {
			return 0
		}
		o += 12 + int(n)
	}
	return 0
}

// keep image import used on all platforms
var _ image.Image
