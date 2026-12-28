# OpenDraw

[简体中文](README.md) · English

[![OpenDraw 1.0.43](https://img.shields.io/badge/Windows_x64-1.0.43-145bc4)](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.43)
[![MIT](https://img.shields.io/badge/license-MIT-157765)](LICENSE)
[![Downloads](https://img.shields.io/github/downloads/Nanamiwww/OpenDraw/total?color=365f93)](https://github.com/Nanamiwww/OpenDraw/releases)
[![Chemistry](https://github.com/Nanamiwww/OpenDraw/actions/workflows/chemistry.yml/badge.svg?branch=main)](https://github.com/Nanamiwww/OpenDraw/actions/workflows/chemistry.yml)

**Draw a structure and generate its Chinese name offline.** OpenDraw is an open-source chemical structure editor for Windows. Compare Chinese and English names for supported structures, from spiro compounds and coordination salts to nucleotides and peptides. Keep the drawings editable in Word and PowerPoint.

**[Download desktop](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.43/OpenDraw-1.0.43-windows-x64.zip)** · **[Download desktop + MCP](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.43/OpenDraw-1.0.43-mcp-windows-x64.zip)** · [Release notes and SHA-256](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.43)

**1.0.43 · Rule revision 20**　Press **Ctrl+K** to compare Chinese and English names across multiple structures. Both editions include eight new examples and a searchable offline manual in Chinese. [Download the illustrated manual (PDF, Chinese)](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.43/OpenDraw-1.0.43-Manual.pdf)

## Compare Chinese and English names side by side

Open the [coordination and materials drawing](examples/rule-20.chemdoc) and press **Ctrl+K**. Select a name on the left to inspect the structure, formula and monoisotopic mass on the right. Filter the list, then insert names into the drawing or export the results as TSV.

![Bilingual naming workbench showing a platinum complex, a fused selenium heterocycle, a phosphonate and a dithiocarbamate](docs/images/naming-workbench-r20.png)

In the [nucleoside and peptide drawing](examples/rule-20-biochemical.chemdoc), select **生化专用名** (biochemical names). In *2′-deoxy-2′-fluoro-5-iodo-5′-O-methylcytidine*, compare position 5 on the base with 5′ on the sugar. [Eight bilingual examples and coverage limits](docs/naming-143.md)

## Chinese names for complex structures

![Chinese systematic names for a spiro compound, an iron terpyridine salt and the free acid of ATP](docs/images/chinese-naming.png)

**[Explore 24 bilingual examples](examples/naming/README.md)** · [Download the three structures above](https://github.com/Nanamiwww/OpenDraw/raw/refs/heads/main/examples/naming/showcase.chemdoc) · [Naming guide in Chinese](docs/naming-guide.md)

The interface is in Chinese. Open the example file, select a complete structure and choose **结构 → 生成中文名称** for Chinese or **生成英文名称** for English. For the ATP free acid, use the biochemical naming command in the same menu to compare the systematic name above with **腺苷-5′-(三磷酸四氢酯)**, *adenosine 5′-(tetrahydrogen triphosphate)*.

The gallery includes a pair of stereoisomers at silicon, a ⁷⁷Se-labelled heterocycle, a ruthenium complex with two types of donor atom and a peptide with a disulfide bridge. Keep stereobonds, formal charges, coordination arrows and counterions intact when comparing results. [Rule 19 coverage](docs/naming-142.md) · [Technical reference](docs/naming-scope.md)

## Getting started

Both editions include the editor. Choose the MCP package for the local server and portable Node.js runtime. Extract the entire ZIP to a permanent folder and run `OpenDraw.exe` on Windows 10 or 11 x64 with Microsoft Edge WebView2.

Open the bundled `rule-19.chemdoc`. The top-left structure gives **苯基氯化镁** and *phenylmagnesium chloride*. When selecting the coordination salt at the bottom left, include all four potassium ions.

![Four bundled examples for naming rule revision 19](docs/images/opendraw-rule19.png)

[Quick start](QUICKSTART.md) · [Illustrated guide for 1.0.43 (Chinese)](frontend/dist/guide/manual.md) · [Editable examples](examples/README.md) · [Documentation in Chinese](docs/README.md)

## Reaction schemes

Mix a bold compound number with a coloured yield in one caption. Attach reagents and conditions to an arrow. The ¹³C label in methanol appears in the methoxy group of the product. The yield of 85% is illustrative.

![Esterification with carbon-13-labelled methanol](docs/images/figure-text.png)

[Download the reaction scheme](https://github.com/Nanamiwww/OpenDraw/raw/refs/heads/main/examples/figure-text.chemdoc) · [Formatting and export](docs/figure-text.md)

## Edit in Word or PowerPoint

1. Enable double-click editing under **文件 → Word / PPT 双击编辑…**. Select a structure, press `Ctrl+J` and paste it into Word or PowerPoint.
2. Double-click the object to edit it in OpenDraw. Click **更新文档** (Update document) and save the Word document or PowerPoint presentation.

![Editing an embedded benzene ring in OpenDraw and updating Word to show phenol](docs/images/word-edit.gif)

Use `Ctrl+C` for a static image. Re-enable the association after moving or upgrading OpenDraw. For diagnostics, choose **帮助 → Word / PPT 诊断…**.

## Calculated properties

Select the [aspirin example](https://github.com/Nanamiwww/OpenDraw/raw/refs/heads/main/examples/aspirin.chemdoc) and open the **化学信息** (Chemical information) tab. The neutral molecule has an exact mass of 180.0423 Da. Its protonated ion [M + H]⁺ has a calculated *m/z* of 181.0495.

![Calculated elemental composition and HRMS values for aspirin](docs/images/analysis.png)

## Local MCP server

In PowerShell, run `.\runtime\node.exe .\mcp\config.mjs` from the extracted MCP program folder. Add the printed entry to your client's `mcpServers`. Call `opendraw_name_structure` with `{"format":"smiles","structure":"CCO"}` to get 乙醇 and *ethanol*. [Setup and tool examples](docs/MCP.md)

Version 1.0.43 adds `opendraw_name_batch`. Submit up to 16 records in one call and choose systematic or biochemical naming for each record.

Drawing, naming and calculations run locally. An explicit PubChem lookup sends the query to PubChem. Check the data handling policy of any external MCP client before sending structures.

## File formats

| Task | Format |
| --- | --- |
| Keep drawings, captions and records editable | Native `.chemdoc` |
| Import structures | MOL and single- or multi-record SDF |
| Export artwork | SVG, EMF and PNG |
| Transfer a drawing to another chemical editor | CDXML export. Check labels and bond types after import. |

## Citation and feedback

Cite the version you used. Keep the input and record the rule revision and naming mode. [OpenDraw 1.0.43](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.43) uses revision 20. [Citation metadata](CITATION.cff)

[Report a naming issue](https://github.com/Nanamiwww/OpenDraw/issues/new?template=naming.yml) · [Report a bug](https://github.com/Nanamiwww/OpenDraw/issues/new?template=bug.yml) · [Build](docs/BUILD.md) · [Tests](docs/TESTING.md) · [Changelog](CHANGELOG.md) · [Third-party licences](THIRD_PARTY_LICENSES.txt)

## Related research tools

[Modu Markdown](https://github.com/Nanamiwww/modu-markdown) is an offline Markdown reader and editor for Windows. Include PNG files exported from OpenDraw in your notes alongside reactions, references and experimental data.
