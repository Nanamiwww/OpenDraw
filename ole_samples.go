package main

import _ "embed"

// Pictures made with the program's own renderer (tools/gen_ole_samples.mjs).

// placeholderEMF is what Word / PowerPoint show for an object with no drawing
// yet (inserted new, or emptied): a visible frame of fixed size, never a
// zero-sized shape nobody can see or double-click.
//
//go:embed ole_samples/placeholder.emf
var placeholderEMF []byte

// The Word / PPT diagnosis pastes this drawing, made as Ctrl+J makes one, to
// check the size Office shows (the synthetic test pictures only probe the
// cache: they are drawn against the screen and Office scales them).
//
//go:embed ole_samples/sample-pyridine.emf
var sampleEMF []byte

//go:embed ole_samples/sample-pyridine.chemdoc
var sampleDoc []byte

const sampleSummary = "6 atoms (C5 N1)"

// pictureOrPlaceholder: the picture an object hands its container.
func pictureOrPlaceholder(emf []byte, cx, cy int32) ([]byte, int32, int32) {
	if len(emf) == 0 || cx <= 0 || cy <= 0 {
		if pcx, pcy, ok := emfFrame(placeholderEMF); ok {
			return placeholderEMF, pcx, pcy
		}
	}
	return emf, cx, cy
}
