package clip

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/color"
	"image/png"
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
