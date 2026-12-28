# OpenDraw artwork and examples

The artwork uses public examples. Each structure in the naming illustrations has an editable source. The product tour uses clean views. Numbered instructions remain in the step-by-step manuals.

| Asset | Source |
| --- | --- |
| `cover-zh.png`, `cover-en.png` | Project logo and the [spiro compound](../../examples/naming/showcase.chemdoc) with two boronate groups highlighted. See [site assets](../WEBSITE.md). |
| `showcase-zh.svg`, `showcase-en.svg` | Vector renderings of [three structures](../../examples/naming/showcase.chemdoc) with Chinese systematic names. The section title is in Markdown. |
| `editor-aspirin*`, `editor-dyes*`, `editor-reaction*` | Original Chinese and English editor views of [aspirin](../../examples/aspirin.chemdoc), [dyes](../../examples/rule-22.chemdoc) and [esterification](../../examples/figure-text.chemdoc). |
| `locants*`, `spiro-locants*`, `naming-workbench-r22*` | Naming workspace captures. The GIF cycles through genuine fragment highlights of the [spiro compound](../../examples/naming/showcase.chemdoc). |
| `nmr-overlay*`, `emission-cie*` | Chinese and English views of the predicted NMR spectrum of ethyl acetate and a [synthetic emission spectrum](../../examples/emission-cie.tsv) from the built-in example (energy, zero baseline, 380–780 nm). |
| `drawing-objects.svg`, `align-reaction.webp` | [Objects](../../examples/objects.chemdoc) exported as SVG and the original language-neutral view of native alignment guides. |
| `chinese-naming.png` (earlier artwork) | Structures rendered from the [three showcase examples](../../examples/naming/showcase.chemdoc) and the corresponding Chinese systematic names. The layout uses separate headings and line breaks. |
| `social-preview.png` | The project [icon](../../build/icon/icon.svg) and the spiro structure from the same file, prepared for GitHub link previews. |
| `opendraw-rule19.png` | The editor displaying the bundled [rule 19 examples](../../examples/rule-19.chemdoc). |
| `orbitals-ndi.png` and `orbitals-ndi-en.png` | Chinese and English captures of the molecular orbital dialog with the [dimethyl NDI example](../../examples/dimethyl-ndi.chemdoc). Both views use the same saved, local gas-phase GFN2-xTB single point. The energy difference is an orbital gap. |
| `figure-text.png` | The [reaction scheme](../../examples/figure-text.chemdoc) rendered from OpenDraw's vector output. The yield is illustrative. |
| `route-layout.png` | The [ibuprofen route](../../examples/route.chemdoc) as drawn and after Clean up reaction at double-column width, both from OpenDraw's vector output. |
| `analysis.png` | A composite of the OpenDraw structure and calculated data panels for [aspirin](../../examples/aspirin.chemdoc). |
| `word-edit.gif` | An edited walkthrough using a synthetic Word document, Word views and the OpenDraw editor. The editing sequence uses a simulated host connection and an animated pointer. The final document shows phenol. |

The [bilingual gallery](../../examples/naming/README.md) pairs six numbered diagrams with native documents. The numbers follow reading order. The diagrams use OpenDraw's SVG renderer with a dark blue ink colour and individually scaled structures. Run `node tools/test-gallery.mjs` to reproduce the names.

## Earlier artwork

- `opendraw-banner.png` is AI-assisted promotional artwork featuring the project logo.
- `opendraw-interface.png` shows the OpenDraw 1.0.39 frontend in an isolated browser with [the original naming example](../../examples/structure-and-naming.chemdoc).
