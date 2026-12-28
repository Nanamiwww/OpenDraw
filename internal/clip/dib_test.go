package clip

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/color"
	"image/png"
	"math"
	"testing"
)

func TestClipboardImageDimensionLimit(t *testing.T) {
	img := image.NewGray(image.Rect(0, 0, 12001, 1))
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	if _, _, _, err := PNGToDIB(buf.Bytes(), 96); err == nil {
		t.Fatal("clipboard dimension limit was not applied")
	}
}

func TestPNGToDIB(t *testing.T) {
	img := image.NewNRGBA(image.Rect(0, 0, 3, 2))
	img.SetNRGBA(0, 0, color.NRGBA{255, 0, 0, 255}) // top-left red
	img.SetNRGBA(2, 1, color.NRGBA{0, 0, 0, 0})     // bottom-right transparent → white
	img.SetNRGBA(1, 1, color.NRGBA{0, 0, 255, 255}) // bottom-middle blue
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	dib, w, h, err := PNGToDIB(buf.Bytes(), 600)
	if err != nil {
		t.Fatal(err)
	}
	if w != 3 || h != 2 {
		t.Fatalf("size %dx%d", w, h)
	}
	if binary.LittleEndian.Uint32(dib[0:]) != 40 || binary.LittleEndian.Uint16(dib[14:]) != 24 {
		t.Fatal("bad header")
	}
	if ppm := binary.LittleEndian.Uint32(dib[24:]); ppm != 23622 {
		t.Fatalf("ppm %d", ppm)
	}
	row := (3*3 + 3) &^ 3 // 12
	px := dib[40:]
	// bottom-up: first stored row is image row 1
	if px[3] != 255 || px[4] != 0 || px[5] != 0 { // (1,1) blue in BGR
		t.Fatalf("blue pixel %v", px[3:6])
	}
	if px[6] != 255 || px[7] != 255 || px[8] != 255 { // transparent → white
		t.Fatalf("white pixel %v", px[6:9])
	}
	top := px[row:]
	if top[0] != 0 || top[1] != 0 || top[2] != 255 { // (0,0) red in BGR
		t.Fatalf("red pixel %v", top[0:3])
	}
}

func TestPNGDPI(t *testing.T) {
	img := image.NewNRGBA(image.Rect(0, 0, 1, 1))
	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	if PNGDPI(buf.Bytes()) != 0 {
		t.Fatal("expected no pHYs")
	}
}

func TestPNGDensityLimits(t *testing.T) {
	var imageData bytes.Buffer
	if err := png.Encode(&imageData, image.NewGray(image.Rect(0, 0, 1, 1))); err != nil {
		t.Fatal(err)
	}
	for _, dpi := range []float64{0, -1, math.Inf(1), math.NaN(), 1e50, math.SmallestNonzeroFloat64} {
		dib, _, _, err := PNGToDIB(imageData.Bytes(), dpi)
		if err != nil || binary.LittleEndian.Uint32(dib[24:]) != 3780 || binary.LittleEndian.Uint32(dib[28:]) != 3780 {
			t.Fatalf("fallback for %v: %v", dpi, err)
		}
	}
	b := make([]byte, 29)
	copy(b, imageData.Bytes()[:8])
	be := binary.BigEndian
	be.PutUint32(b[8:], 9)
	copy(b[12:], "pHYs")
	be.PutUint32(b[16:], 10000)
	be.PutUint32(b[20:], 10000)
	b[24] = 1
	if PNGDPI(b) != 254 {
		t.Fatal("physical size lost")
	}
	for _, n := range []uint32{0, 1, math.MaxUint32} {
		be.PutUint32(b[20:], n)
		if PNGDPI(b) != 0 {
			t.Fatal("invalid or unequal density")
		}
	}
	be.PutUint32(b[8:], math.MaxUint32)
	if PNGDPI(b) != 0 {
		t.Fatal("chunk overflow")
	}
}

// The fast paths must give exactly what the generic per-pixel conversion gives.
func TestPNGToDIBFastPathsMatchGeneric(t *testing.T) {
	mk := func(img image.Image) []byte {
		var buf bytes.Buffer
		if err := png.Encode(&buf, img); err != nil {
			t.Fatal(err)
		}
		return buf.Bytes()
	}
	nrgba := image.NewNRGBA(image.Rect(0, 0, 5, 3))
	opaque := image.NewRGBA(image.Rect(0, 0, 5, 3))
	for y := 0; y < 3; y++ {
		for x := 0; x < 5; x++ {
			nrgba.SetNRGBA(x, y, color.NRGBA{uint8(40 * x), uint8(70 * y), uint8(13 * (x + y)), uint8(50*x + 20*y)})
			opaque.SetRGBA(x, y, color.RGBA{uint8(40 * x), uint8(70 * y), uint8(13 * (x + y)), 255})
		}
	}
	for name, img := range map[string]image.Image{"nrgba": nrgba, "opaque": opaque} {
		data := mk(img)
		dec, _ := png.Decode(bytes.NewReader(data))
		dib, w, h, err := PNGToDIB(data, 300)
		if err != nil {
			t.Fatal(err)
		}
		row := (w*3 + 3) &^ 3
		for y := 0; y < h; y++ {
			for x := 0; x < w; x++ {
				c := color.NRGBAModel.Convert(dec.At(x, y)).(color.NRGBA)
				a := uint32(c.A)
				want := [3]byte{byte((uint32(c.B)*a + 255*(255-a)) / 255), byte((uint32(c.G)*a + 255*(255-a)) / 255), byte((uint32(c.R)*a + 255*(255-a)) / 255)}
				p := dib[40+(h-1-y)*row+x*3:]
				for k := 0; k < 3; k++ {
					if d := int(p[k]) - int(want[k]); d > 1 || d < -1 {
						t.Fatalf("%s (%d,%d) channel %d: got %d want %d", name, x, y, k, p[k], want[k])
					}
				}
			}
		}
	}
}
