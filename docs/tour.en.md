# OpenDraw product tour

[Home](../README.en.md)　[简体中文](tour.md)

Use these examples to try drawing, bilingual naming and analysis in **OpenDraw 2.0.0**. [Installation](INSTALL.md#installation)　[Compatibility](updates.md#构建与文档兼容性)

**Edit part of a large drawing.** Fit the drawing with **Ctrl+0**, then press **Ctrl+3** and drag a box around the area to enlarge. Release to resume drawing with your current tool. **Ctrl+4** returns to the previous view. The zoom range is 5% to 1600%.

**Build a spiro compound.** Press `6` and click two blank areas to draw two rings. Press `V`, select a carbon on one ring and Shift-click a carbon on the other. Choose **Join structures… → Merge atoms**, check the preview and formula C₁₁H₂₀, then apply. [Illustrated steps](../frontend/dist/guide/en.md#guide-119)

**Try a drawing.** Press **Z** and drag on a blank canvas. Type `12` before releasing the mouse to draw a twelve-carbon chain. Press **V**, select a bond, then press **Ctrl+R** to orient the molecule along that bond. For a reaction series, select several arrows to enter a common solvent, temperature or time while preserving the yield for each step. [Illustrated manual](../frontend/dist/guide/en.md)

Press **A** and drag to draw a reaction arrow. You can adjust either end immediately. Dative bonds affect chemical calculations. If you accidentally connect two isolated carbon atoms, check the drawing and choose **Convert to reaction arrow**. [See arrows and conditions](../frontend/dist/guide/en.md#guide-17)

Use **Analysis → Reaction analysis** to check roles and quantities in a route that spans multiple rows. Choose **Analysis → Photophysics analysis…** or open the **Photophysics** tab in **Compound records**. Calculations from a previously linked structure remain available for reference.

## From structure to Chinese name and back

Open [dyes and fused heterocycles](../examples/rule-22.chemdoc) and press **Ctrl+K**. Select the first row and locate the positive charge and carboxylate in the rhodamine B zwitterion. Choose **Locants and groups** and hover over a group to highlight the matching atoms. The remaining rows show a partially thionated perylene diimide, porphyrin and a fused heterocycle with two bridgehead nitrogens.

![The structure, formula and Chinese and English names of the rhodamine B zwitterion](images/naming-workbench-r22-en.png)

Open [dibromodioctylfluorene](../examples/name-links.chemdoc). With the Select tool, point at “dioctyl” to highlight both side chains. Double-click the name to select a fragment, or point at Br to see the corresponding text in both languages.

Compare the two [boron-containing fused rings](../examples/nbn-series.chemdoc). Hover over “tetramethyl” under the right-hand structure to locate both boronate groups at positions 7 and 10.

Copy a name, press **Ctrl+Shift+N** and paste it. Check the preview before inserting the structure. Or type `2-(乙酰氧基)苯甲酸` to retrieve aspirin. Chinese names are parsed locally.

Chinese nomenclature follows the Chinese Chemical Society’s 2017 recommendations. See the [references and tested examples](naming-144-r22.md). Explore [coordination complexes and materials](../examples/rule-21.chemdoc), or switch to **Biochemical** in the [nucleoside, peptide and lipid drawing](../examples/rule-21-biochemical.chemdoc). [View eight examples](naming-144.md)

## Chinese names for complex structures

![A spiro compound, an iron terpyridine salt and the free acid of ATP paired with their Chinese names](images/showcase-en.svg)

**[Explore bilingual examples](../examples/naming/README.md)**　[Open the three structures above](../examples/naming/showcase.chemdoc)　[Naming guide in Chinese](naming-guide.md)

Select a complete structure and choose **Structure → More naming options → Generate Chinese name** or **Generate English name**. For the ATP free acid, use the biochemical naming command in the same menu to compare the systematic name above with **腺苷-5′-(三磷酸四氢酯)**, *adenosine 5′-(tetrahydrogen triphosphate)*.

The gallery includes a pair of stereoisomers at silicon, a ⁷⁷Se-labeled heterocycle, a ruthenium complex with two types of donor atom and a peptide with a disulfide bridge. Keep stereobonds, formal charges, coordination arrows and counterions intact when comparing results. [Rule 19 coverage](naming-142.md)　[Earlier rules](naming-scope.md)

## Getting started

Use [the 2.0.0 preview](https://github.com/Nanamiwww/OpenDraw/releases/tag/v2.0.0-rc.16g3) in a separate test account with copies of your drawings. Extract the portable ZIP to a fresh folder. The unsigned installer is for isolated tests only. Requires Windows 10 or 11 x64 and Microsoft Edge WebView2.

- Use the desktop edition for drawing, naming and spectral analysis. The MCP edition adds a portable Node.js runtime for AI clients.
- To compute orbitals, download [Lab Setup](https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/OpenDraw-2.0.0-lab-setup-windows-x64.zip). Extract it, run the utility and confirm the component downloads. [Instructions](../tools/lab-setup/README.md#instructions)

Select a molecule and press **Ctrl+Shift+K** to clean up its 2D layout. [See 16 common frameworks](images/structure-cleanup.png) or [compare spiro compounds and metal complexes](images/structure-cleanup-comparison.png). Press **Ctrl+Shift+L** to switch between drawings, **Ctrl+2** to zoom to the selection and **Ctrl+0** to fit the drawing. Use **Ctrl+Shift+P** to find a command by name or shortcut. Click the percentage in the status bar to enter a zoom level.

Open the [reaction with conditions and yield](../examples/figure-text.chemdoc). Press **Ctrl+H** to review and replace text, or select an arrow first to edit its attached conditions. Press **Ctrl+E** to choose one column, two columns or a custom width. Check the scaled type and line weights without resizing the drawing.

On first launch, OpenDraw uses the first supported language in your system list, falling back to English. Choose **View → Interface language…** to switch languages. In Simplified Chinese, use **视图 → 界面语言 / Language…**. The interface and illustrated guide also support Simplified and Traditional Chinese, Japanese, Korean, German, French, Spanish, Portuguese and Russian. The screenshots follow the selected language. Chemical names stay in Chinese and English. Open `OpenDraw-Manual.html` to read or print the guide offline. Its 120 sections are organized into 12 topics, including editing, reaction routes, series figures, spectra, and calculations.

Press **Ctrl+,** for language, atom shortcuts, abbreviations, default apps and Word / PPT double-click editing. Light mode is the default. In dark mode you can keep the canvas white. Copy, print and export preserve drawing colors.

Use **Help → Software update…** to check for updates or turn on notifications. Upgrade an installed copy with the new installer. Only portable copies with a valid signed update manifest can install updates automatically on exit. [Update settings and privacy](updates.md)

Open the bundled `rule-19.chemdoc`. The top-left structure gives **氯化苯基镁** and *phenylmagnesium chloride*. When selecting the coordination salt at the bottom left, include all four potassium ions.

For a second drawing, open [rule-22.chemdoc](../examples/rule-22.chemdoc) to compare a dye, a perylene derivative, a porphyrin and a fused heterocycle.

![Dyes and fused ring systems from rule-22.chemdoc in the English editor](images/editor-dyes-en.png)

[Quick start](../QUICKSTART.md)　[Illustrated guide for 2.0.0](../frontend/dist/guide/en.md)　[Editable examples](../examples/README.md)　[Documentation in Chinese](README.md)

## Calculate and compare molecular orbitals

Open [N,N′-dimethyl naphthalene diimide](../examples/dimethyl-ndi.chemdoc). Choose **Analysis → Molecular orbitals**, keep the gas phase and click **Calculate**. Drag either orbital to rotate both views together. Switch energy levels, adjust the isovalue or export images and numerical results.

![HOMO and LUMO isosurfaces for the same conformer](images/orbitals-ndi-en.png)

For the conformer shown, a GFN2-xTB single point gives a HOMO of −11.49 eV, a LUMO of −9.59 eV and an orbital gap of 1.90 eV. Values depend on the geometry, method and medium. An optical gap requires a different calculation or measurement. [Installation, methods and scope](orbitals.md)

A single point keeps the nuclei fixed. A geometry optimization lets them move. Both show orbitals for the final geometry. When the starting point can be verified, the summary also reports the change in the gap. Inspect level spacings, fragment charges, bond lengths and Wiberg bond orders, or plot a profile along a bond. [Save an ODMO file](orbitals.md#保存与恢复可复绘轨道) to check and redraw the stored orbitals on another computer.

You can compare conformers or media and inspect separate α and β orbitals for supported spin-polarized gas-phase single points. Preview CUBE grids or supported Molden files without changing the drawing. Check [electronic state and record matching](CALCULATION_IMPORT.md) before importing Gaussian or ORCA results. Keep the original when [sharing with an older build](LEGACY_ROUNDTRIP.md), even if the displayed version is the same.

## Analyze emission, chromaticity and lifetimes

Open the [simulated record](../examples/synthetic-record.chemdoc). Choose **Analysis → Photophysics analysis…**, select **Emission and chromaticity** and click **Example**. When **Example data** appears, view the spectrum and CIE 1931 diagram together or enlarge either plot. At a spacing of 2 nm, the sample peaks at 526 nm with a width at half maximum of 86.9 nm and a spectral centroid of 530.7 nm.

To reproduce the plot, import the [same simulated spectrum (TSV)](../examples/emission-cie.tsv). Choose **Energy**, set the baseline to 0 and use the full 380–780 nm range. The CIE 1931 coordinates are (0.267, 0.552).

![Example emission spectrum, CIE 1931 chromaticity and integrated intensity](images/emission-cie-en.png)

Spectral locus normalized from [CIE 2019 data, CC BY-SA 4.0](data-credits.md).

The same window supports lifetime fits, relative quantum yields and Stern–Volmer analysis. Display precision depends on sampling and uncertainty. Export TSV data for further analysis. [Photophysics](photophysics.md)　[Numerical display and export](precision.md)

## Predict NMR shifts and isotope patterns

Open [spectra.chemdoc](../examples/spectra.chemdoc) and choose **Analysis → NMR prediction…**. Overlay the ¹H or ¹³C predictions for CDCl₃ and DMSO-d₆. Hover over either trace to locate the corresponding atoms. Zoom in, measure peak separations or copy the predicted shifts of the main spectrum in descending δ order. Export the current spectrum, structure and full peak table as an SVG report.

![Predicted proton shifts for ethyl acetate in DMSO-d₆ and CDCl₃, linked to the selected atoms](images/nmr-overlay-en.png)

Predictions use [nmrshiftdb2 and NMRexp data](data-credits.md).

Use the ¹H settings to explore first-order splitting and small spin systems. [Try ethyl acetate](../frontend/dist/guide/en.md#guide-84). Switch to ¹⁹F, ³¹P or candidate HSQC, HMBC and COSY correlations. For isotope patterns, select the dibromobenzene example to examine the three main peaks. [Model scope and test results](nmr.md)

## Compare analogues and check reactions

Use the two buttons at the top right of an analysis window to dock it at the right or bottom of the canvas. Drag the divider to resize, then pan and zoom to inspect your drawing. Click the same button to float the window again.

Choose **Analysis → Live molecular properties** to work on the canvas while checking values. Pin a reference, then use the arrows to compare molecules. Choose **Structure → Structure check** to locate valence, overlap or reaction balance issues.

| Sample drawing | Try it |
| --- | --- |
| [Six benzoic acid derivatives](../examples/series.chemdoc) | Press Ctrl+Shift+F and search for `[F,Cl,Br,I]`. Compare properties, inspect a shared scaffold and R groups, and cluster the similarity matrix. |
| [Esterification](../examples/esterification.chemdoc) | Balance the reaction and calculate yield. Pin the oxygen from ethanol to its counterpart in the ester, check bond changes and copy mapped reaction SMILES. |

Each step stores one worksheet. Drawings with worksheets, structured conditions, reaction mapping, compound records or export areas use a protected container. Check the minimum reader in **Help → About OpenDraw**. Drawings that retain calculations from a previous structure require OpenDraw 2.0.0 or later. Keep the original and use **File → Save compatible copy…** when sharing the visible drawing with an older build.

## From a series to a report

- Enumerate the [pyridine core with two sites](../examples/pyridine-r.chemdoc). The 16 combinations give 15 unique structures. Filter with properties or SMARTS and export SDF.
- Target 6 mmol in the [two-step synthesis](../examples/stepwise.chemdoc) and work backwards to the starting amounts. Planned yields of 80% and 75% give 60% overall.
- Drag guides from the rulers. Hold **Alt** to skip snapping. Press **Ctrl+E** to [compare the exported file](interchange.md#choosing-an-exchange-format) with the drawing, including atom data and reaction mapping.
- Open the [polymer example](../examples/repeat-unit.chemdoc), define a repeat unit and expand an editable linear chain. [Polymer repeat units](../frontend/dist/guide/en.md#guide-79)

- Open the [R-group core](../examples/series-sites.chemdoc). Use **Structure → Series and polymer design → Generate structures from R-group table…** to generate analogs, compare substitutions, check duplicates and assign IDs.
- In the [linked reaction](../examples/linked-yield.chemdoc), change the recovered mass from 75 mg to 70 mg. Review the yield before updating the visible caption.
- Explore the [simulated record](../examples/synthetic-record.chemdoc) for HRMS, NMR, optical data and spectra. Independent structures stay separate. Use **Calculate by ratio** for a specific composition.
- Use **File → Export areas and batch export…** to set widths, formats and filenames for several selections. The ZIP includes a manifest.
- See the [workflow notes](workflows.md) and the practice files in the English guide. Stored 3D coordinates open directly. To generate conformers, add the optional [local 3D runtime](3d-runtime.md).

[Analysis walkthrough](analysis.md)　[Completed worksheet](../examples/reaction-worksheet.chemdoc)　[Matching RXN](../examples/reaction-worksheet.rxn)

## Reaction schemes

Select a structure and press **Ctrl+→** to add an arrow and a copy. Edit the copy to draw the product. Press **Ctrl+Shift+X** for a preview. **Align matching ring systems** uses unique matching rings of the same size and orientation across a step. It preserves bond lengths and configurations. To make a series, hold **Ctrl** while dragging a selection and press **Ctrl+D** to repeat the spacing.

Select a straight reaction arrow and choose **Structure → Draw reactions → Conditions…**. Enter both captions and check the preview. Before exporting a figure, press Ctrl+E and expand **Figure check**. Review the final type size and stroke width against your journal’s limits. Grayscale preview leaves the export colors intact.

Open [Esterification](../examples/esterification.chemdoc), press **V** and drag the product by a bond. A dashed guide aligns it with the arrow shaft. Paired marks show equal gaps. Hold **Alt** to move freely. Double-click the arrow to select the step. Press **Ctrl+Shift+X** to open **Clean up reaction** and preview spacing, arrow length and plus signs.

![The product snaps to the shaft while the two gaps around the plus sign match](images/align-reaction.webp)

Open the [six-step route to ibuprofen](../examples/route.chemdoc) and press **Ctrl+Shift+X**. The route is broken into three rows that fit a double column, with arrows, compound numbers and conditions aligned. Choose a single column, a custom width or a serpentine layout. Long conditions are folded.

![A six-step route set out in three rows](images/route-layout.png)

Mix a bold compound number with a colored yield in one caption. Attach reagents and conditions to an arrow. The ¹³C label in methanol appears in the methoxy group of the product. The yield of 85% is illustrative.

![Esterification with carbon-13-labeled methanol](images/figure-text.png)

[Open the reaction scheme](../examples/figure-text.chemdoc)  [Reaction layout](../frontend/dist/guide/en.md#guide-59)  [Routes](../frontend/dist/guide/en.md#guide-62)  [Structure perspective](../frontend/dist/guide/en.md#guide-55)  [Structure grid](../frontend/dist/guide/en.md#guide-56)

## Mechanisms, polymers and complexes

The 100 built-in templates include all 20 common proteinogenic amino acids. Search for RhB to choose the lactone, cation or zwitterion form of rhodamine B. Manage abbreviations under **Structure**. Select the start of a wedge to edit absolute, racemic (AND) or relative (OR) configurations in the atom properties panel.

The [graphics example](../examples/objects.chemdoc) shows repeat-unit and transition-state brackets, hydrogen bonds, a multicenter bond, orbitals and filled rings. Select a structure and choose **Object → Add brackets** to add [ ]n in one step. Color atoms and bonds, or group objects to move them together.

![Repeat unit, transition state, hydrogen bonds, multicenter bond, orbital lobes and ring fills](images/drawing-objects.svg)

## Edit in Word or PowerPoint

1. Enable double-click editing under **File → Preferences… → Word / PPT double-click editing…**. Select a structure, press `Ctrl+J` and paste it into Word or PowerPoint.
2. Double-click the object to edit it in OpenDraw. Click **Update document** and save the Word document or PowerPoint presentation.

<details>
<summary>Illustrated workflow in the Chinese interface with a simulated Office connection</summary>

![Editing an embedded benzene ring in OpenDraw and updating Word to show phenol](images/word-edit.gif)

</details>

Use `Ctrl+C` for a static image in Office. The clipboard can also contain selected structures and ordinary record fields. To share just the image, export a PNG with embedded structure data disabled. Re-enable the association after moving OpenDraw. For diagnostics, choose **Help → Word / PPT diagnostics…**.

## Calculated properties

Select the [aspirin example](../examples/aspirin.chemdoc) and open the **Chemical info** tab. The exact mass reads 180.0423 Da in the panel and 180.042259 Da when copied. Its protonated ion [M + H]⁺ has a calculated *m/z* of 181.0495.

![Calculated elemental composition and HRMS values for aspirin](images/editor-aspirin-en.png)

## Python and the local MCP server

In PowerShell, run `.\runtime\node.exe .\mcp\config.mjs` from the extracted MCP program folder. Add the printed entry to your client's `mcpServers`. Call `opendraw_name_structure` with `{"format":"smiles","structure":"CCO"}` to get 乙醇 and *ethanol*. With Python 3.10+ installed, run `python -B python/example.py` for an offline batch example. The client supports names, molecular properties, NMR shift estimates, reaction checks and spectra. [Setup and tool examples](MCP.md)

Use `opendraw_structure_from_name` to retrieve a structure by Chinese or English name. Submit up to 16 records to `opendraw_name_batch` and choose systematic or biochemical naming for each record.

Drawing, naming and calculations run locally. Press **Ctrl+Shift+N** to parse Chinese or English names on your computer. Enabling online lookup allows OpenDraw to send unresolved English names or CAS numbers to PubChem. Check the data handling policy of any external MCP client before sending structures.

## File formats

| Task | Format |
| --- | --- |
| Keep drawings, captions and records editable | Native `.chemdoc` |
| Import structures | MOL, single- or multi-record SDF, SMILES, standard InChI (Ctrl+I) and Chinese or English names |
| Exchange reaction files | Use V2000 or V3000 `.rxn` for one step and [MDL RDfile](interchange.md#choosing-an-exchange-format) for reaction sets. Save a `.chemdoc` for text and quantities. |
| Exchange mapped reactions | [Reaction SMILES](../examples/esterification.rsmi). Check the original map under Analysis → Reaction analysis → Reaction atom mapping… |
| Export or print artwork | PDF, SVG, EMF, PNG and TIFF |
| Exchange drawings with ChemDraw and other editors | Open and export [CDXML](../examples/aspirin.cdxml) and binary CDX, or copy and paste. Check labels, abbreviations and bond types. |

## Citation and feedback

Cite the version you used. Keep the input and record the rule revision and naming mode. OpenDraw 2.0.0 uses revision 22. [Citation metadata](../CITATION.cff)

[Report a naming issue](https://github.com/Nanamiwww/OpenDraw/issues/new?template=naming.yml)　[Report a bug](https://github.com/Nanamiwww/OpenDraw/issues/new?template=bug.yml)　[Build](BUILD.md)　[Tests](TESTING.md)　[Changelog](../CHANGELOG.md)　[Third-party licenses](../THIRD_PARTY_LICENSES.txt)
