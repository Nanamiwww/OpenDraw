<p align="right"><a href="README.md">简体中文</a>　<b>English</b></p>

![OpenDraw. Draw structures. Name them in Chinese.](docs/images/cover-en.png)

**OpenDraw is an open-source chemical structure editor for Windows.** Generate Chinese and English names locally, check locants against the drawing, and keep structures editable in Word and PowerPoint. Examples range from spiro compounds and coordination complexes to nucleotides and peptides.

[Website](https://nanamiwww.github.io/OpenDraw/index-en.html)　[Illustrated manual](https://nanamiwww.github.io/OpenDraw/manual/index.html#en/guide-01)　[24 examples](examples/naming/README.md)　[Product tour](docs/tour.en.md)　[Changelog](CHANGELOG.md)

## Getting started

<!-- public-downloads -->
**2.0.0 preview** (build 2301) · [Release notes](https://github.com/Nanamiwww/OpenDraw/releases/tag/v2.0.0-rc.16g3) · [Stable 1.0.43](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.43)

[Desktop ZIP](https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/OpenDraw-2.0.0-windows-x64.zip) · [Desktop + MCP](https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/OpenDraw-2.0.0-mcp-windows-x64.zip) · [Lab Setup](https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/OpenDraw-2.0.0-lab-setup-windows-x64.zip) · [Test installer](https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/OpenDraw-2.0.0-windows-x64-setup.exe) · [Source](https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/OpenDraw-2.0.0-source.zip) · [SHA-256](https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/SHA256SUMS.txt)

The preview is unsigned. Use a separate test account and copies of your files. Upgrade manually.
<!-- /public-downloads -->

| What you need | Edition |
| --- | --- |
| Drawing, bilingual naming and spectral analysis | **Desktop ZIP** for portable use. Try the installer only in an isolated environment. |
| Local tools for Python or AI clients | **MCP** includes Desktop and portable Node.js |
| HOMO and LUMO calculations from 2D drawings | [Lab Setup](tools/lab-setup/README.md#instructions) assembles MCP, 3D and xTB locally after confirmation |

Requires Windows 10 or 11 x64 and Microsoft Edge WebView2. For a portable edition, extract the whole ZIP into a new folder and run `OpenDraw.exe`.

[Installation and upgrades](docs/INSTALL.md#installation)　[Security](SECURITY.md#report-privately)

## Match a name to its atoms

Open the [spiro example](examples/naming/showcase.chemdoc) and press **Ctrl+K**. Point to the phenyl group, the locants 2 and 7, or the spiro parent to identify the corresponding atoms and Chinese name fragments.

<p align="center"><img width="450" src="docs/images/spiro-locants-en.gif" alt="The naming workspace highlights the spiro parent, phenyl, positions 2 and 7 and two boronate substituents"></p>

Press **Ctrl+Shift+N**, enter `2-(乙酰氧基)苯甲酸` and check the preview before inserting aspirin. Chinese naming follows the Chinese Chemical Society's 2017 recommendations within the supported scope. Generating names and parsing them cover different sets of structures.

[Scope](docs/naming-guide.md)　[Examples from the 2017 rules](docs/naming-144-r22.md)　[Complexes and spiro compounds](examples/rule-21.chemdoc)　[Biochemical names](examples/rule-21-biochemical.chemdoc)

## Drawing and analysis

![An esterification scheme with a carbon-13 label, conditions and a yield in the English editor](docs/images/editor-reaction-en.png)

| Task | Try it |
| --- | --- |
| Prepare a figure | [Align reaction schemes](frontend/dist/guide/en.md#guide-59)　[Clean up a structure](frontend/dist/guide/en.md#guide-20)　[Editable drawing](examples/figure-text.chemdoc) |
| Compare spectra | [Predict NMR shifts in different solvents](frontend/dist/guide/en.md#guide-49)　[Analyze emission spectra](frontend/dist/guide/en.md#guide-85) |
| Compute orbitals | [Local calculations](frontend/dist/guide/en.md#guide-83)　[Import calculation results](docs/CALCULATION_IMPORT.md) |
| Automate a workflow | [Connect MCP](frontend/dist/guide/en.md#guide-39)　[Compare a series](frontend/dist/guide/en.md#guide-97) |

[Data credits for NMR predictions and CIE chromaticity](docs/data-credits.md)

<details>
<summary>View a molecular orbital calculation</summary>

![HOMO and LUMO of an NDI derivative](docs/images/orbitals-ndi-en.png)

This [NDI example](examples/dimethyl-ndi.chemdoc) uses a gas-phase GFN2-xTB single point. The value of 1.90 eV is an orbital energy gap. Optical gaps require a different analysis.

</details>

## Edit in Word or PowerPoint

Enable double-click editing for the current copy of OpenDraw. Select a structure, press **Ctrl+J** and paste in Office. Double-click the object, make changes, choose **Update document** and save the host file. [Illustrated steps](frontend/dist/guide/en.md#guide-37)

## FAQ

<details>
<summary>Which languages are available?</summary>

In 2.0.0, choose **View → Language** for English, 简体中文, 繁體中文, 日本語, 한국어, Deutsch, Français, Español, Português or Русский. Each [manual](docs/README.md) has 120 sections and localized screenshots. Search offline with `OpenDraw-Manual.html`. Compound names are available in Chinese and English.

</details>

<details>
<summary>What leaves my computer?</summary>

Drawing, Chinese naming and bundled predictions run locally. Optional PubChem lookups send an unrecognized English name or CAS number. Update checks contact GitHub and are manual by default. Check the data policy of any external client you connect.

</details>

<details>
<summary>How do I migrate from 1.0.43?</summary>

Back up your work and install the new release manually. If the folder changes, check Office integration, file associations and client paths. To share work with an earlier version, save a compatible copy and inspect it in the receiving version.

</details>

## Develop, cite and report

[Build](docs/BUILD.md)　[Tests](docs/TESTING.md)　[Website](docs/WEBSITE.md)　[Contributing](CONTRIBUTING.md)　[Roadmap](docs/ROADMAP.md)

[Naming issue](https://github.com/Nanamiwww/OpenDraw/issues/new?template=naming.yml)　[Bug report](https://github.com/Nanamiwww/OpenDraw/issues/new?template=bug.yml)　[Feature request](https://github.com/Nanamiwww/OpenDraw/issues/new?template=feature_request.yml)

Cite the [version](CITATION.cff) you used, along with the calculation method and input conditions. OpenDraw uses the [MIT license](LICENSE). Components and datasets retain their [own terms](THIRD_PARTY_LICENSES.txt).

<details>
<summary>BibTeX for version 2.0.0</summary>

```bibtex
@software{opendraw200,
  author = {{OpenDraw contributors}},
  title = {{OpenDraw}},
  version = {2.0.0},
  note = {Build 2301},
  url = {https://github.com/Nanamiwww/OpenDraw}
}
```

</details>

## Related research tools

[Modu Markdown](https://github.com/Nanamiwww/modu-markdown) is an offline Markdown reader and editor for Windows. Include PNG files exported from OpenDraw in your notes alongside reactions, references and experimental data.
