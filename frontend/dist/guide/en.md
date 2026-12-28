# OpenDraw 2.0.0 · Illustrated manual

## Getting started and workspace

<a id="guide-01"></a>

### Your first drawing

Use Windows 10/11 x64 with Microsoft Edge WebView2. Extract the whole package and run `OpenDraw.exe`. You can set file associations later. AI clients use the MCP edition. Local orbitals require `OpenDraw-3D` and `OpenDraw-xTB`.

![① Structure　② All tools　③ Naming workspace　④ Inspector　⑤ Document style　⑥ ±](figs/en/overview.webp)

Open `aspirin.chemdoc` with `Ctrl+O`. Press `V` and double-click a bond to select the molecule. Compare the Chinese and English names in ③ and check C₉H₈O₄ in ④. Save a practice copy with `Ctrl+Shift+S`.

#### Choose a task

- [Arrows and conditions](#guide-17) → [Routes of several steps](#guide-62) → [Journal presets](#guide-22) → [Export artwork](#guide-34)
- [Brackets, orbitals and shapes](#guide-60) → [Color, groups and scaling](#guide-61)
- [Compare both names](#guide-24) → [Records and fields](#guide-31) → [Exchange structures](#guide-35)
- [Substructure search](#guide-43) → [Scaffolds and R groups](#guide-45) → [Balance and yield](#guide-47)
- [Predict NMR shifts](#guide-49) → [Measure and export](#guide-50) → [Isotope pattern](#guide-52)
- [Connect an MCP client](#guide-39) → [Batch naming](#guide-40)

- **Getting started and workspace**　[Customize workspace](#guide-89)
- **Import and local libraries**　[Extract structure from image](#guide-75) · [Local compound library](#guide-76) · [Local reaction library](#guide-99)
- **Drawing and editing structures**　[Polymer repeat units](#guide-79) · [Fine editing](#guide-91) · [Axial, helical and planar chirality](#guide-92) · [Polymer design](#guide-94)
- **Text, layout, and styles**　[Tilt a structure on the page](#guide-55) · [Arrange structures in a grid](#guide-56) · [Manage guides](#guide-78) · [Layout alternatives](#guide-90) · [Unify artwork style](#guide-93)
- **Chemical nomenclature**　[Locants and groups](#guide-77)
- **Properties, records, and series design**　[Calculate by ratio](#guide-64) · [Substituent table](#guide-65) · [Align and compare scaffolds](#guide-66) · [Compound records](#guide-70) · [Enumerate and filter](#guide-80) · [Structure differences](#guide-95) · [Atom data](#guide-96) · [Series workspace](#guide-97) · [Export series figures and tables](#guide-98)
- **Reactions, routes, and stoichiometry**　[Check reaction route](#guide-67) · [Multistep quantities](#guide-81) · [Branch allocation and route comparison](#guide-100)
- **NMR and mass spectrometry**　[Measured spectra](#guide-71) · [First-order splitting](#guide-72) · [Spin simulation](#guide-84) · [Compare NMR spectra](#guide-101)
- **Solution properties and photophysics**　[Dissociation and partitioning](#guide-73) · [Emission and chromaticity](#guide-85) · [Lifetime fit](#guide-86) · [Relative quantum yield](#guide-87) · [Stern–Volmer](#guide-88) · [Predict pKₐ, log S and isotope fine structure](#guide-102) · [Assign spectra](#guide-103)
- **3D conformers and computational chemistry**　[3D conformers](#guide-74) · [Molecular orbitals](#guide-83) · [Gaussian and ORCA](#guide-104)
- **Export, Office, and MCP**　[Export ZIP](#guide-68) · [Local history](#guide-69) · [Compare after reopening](#guide-82) · [Save compatible copy](#guide-105)

> [!TIP]
> Reopen this searchable guide from **Help → Illustrated manual…**. Click a figure to enlarge it. See also [Tabs, language and appearance](#guide-53) and [Software updates](#guide-54).

<a id="guide-02"></a>

### Draw anisole

Press `Ctrl+N`. Draw the bond first, then change its free end to a methoxy group.

1. Move to empty space, press `B` and click to place benzene. Check for a six-membered ring with three alternating double bonds.
2. Move back to empty space and press `1` for a single bond. Click a vertex on the right side of the ring to extend a bond outward.

![① B → 1　② Enter → OMe](figs/anisole.webp)

![COc1ccccc1](figs/anisole2.webp)
3. Point at the **outer end** and type `Enter` → `OMe` → `Enter`. The methyl group should connect to the ring through oxygen. If OMe replaced a ring atom, undo with `Ctrl+Z` and try the free end.
4. Press `V` and double-click a ring bond. Verify C₇H₈O on the right. Choose **Structure → Abbreviated groups → Expand abbreviations** to see the O–C bond. Use `Ctrl+Z` to restore the abbreviation.

> [!TIP]
> If `B` gives Br, the pointer was on an atom. Undo and move to empty space.

#### Check the Chinese name

With the whole molecule selected, right-click empty space in the selection and choose **Generate Chinese name**. Look for **甲氧基苯** (methoxybenzene) below the structure and `COc1ccccc1` under **Chemical info**.

<a id="guide-03"></a>

### Name a selection

![① Generate Chinese name　② Generate English name　③ More naming options　④ Naming workspace](figs/en/context.webp)

1. Press `V`. Double-click a bond or drag a box around the structure. Right-click **empty space inside the selection**. Right-clicking a bond opens its editing menu.
2. Choose ① **Generate Chinese name** / ② **Generate English name**. The name appears below the structure. For both names, reselect the structure and choose the other command.
3. To compare both before inserting, press `Ctrl+K`. With no selection, the workspace checks the entire canvas.

#### Look up a single specialized name

- Select one complete charged component and choose ③ **More naming options → View ion names…**. Include all ligands attached to the center of a complex ion.
- For a supported biochemical structure, choose **More naming options → View biochemical names…**, then **Copy Chinese name** / **Copy English name**. To insert the result, open ④ and switch naming methods. See [Sugars, peptides and nucleosides](#guide-27) and [When a name is missing](#guide-28).

> [!TIP]
> All naming commands are also under **Structure**. Before naming a salt, put the main component and counterions in one record and verify the charges and ratio. See [Salts and grouping](#guide-32).

<a id="guide-04"></a>

### Files and tabs

![① Open…　② History and recovery　③ Import　④ Local library　⑤ Export…　⑥ Preferences…](figs/en/file.webp)

1. Press `Ctrl+O` and hold Ctrl to pick `aspirin.chemdoc` and `figure-text.chemdoc` together. Each opens in a separate tab.
2. In `figure-text`, use `Ctrl+Shift+S` to save `route-practice.chemdoc`. Hover over the tab to check the full path. `Ctrl+S` now saves to that file.
3. Edit some text. A dot marks unsaved changes until you press `Ctrl+S`. Move forward with `Ctrl+Tab` and back with `Ctrl+Shift+Tab`. Each tab keeps its selection, view and undo history.

| Task | How it works |
| --- | --- |
| New | `Ctrl+N` or +. With focus on the tabs, use ←/→ or Home/End. Up to 32 tabs per regular window. |
| Ctrl+Shift+L | Find a file. Drag tabs to reorder them. See [Tabs, language and appearance](#guide-53). |
| File → Open recent | Shows eight files and keeps edits in open tabs. Past access is read-only, so Ctrl+S may ask where to save. “Clear recent files and past read permissions” keeps files on disk. |
| Drag files | Drop several files into a regular window to open them separately. |
| File → Import → Import to canvas… | Activate the destination tab first. The inserted file stays selected for moving. Undo with `Ctrl+Z`. |
| Close tab | Click ×, middle-click or press `Ctrl+W`. Delete also works on a focused tab. Closing the last tab leaves a blank canvas. |
| File → Exit | Closing the window prompts for each modified tab. Canceling or a failed save leaves the window open. |

`Ctrl+S` saves only the current tab. After opening MOL, SDF or SMILES, choose a path for the first native save. Keep the `.chemdoc` with structures, styles, text, arrows, records and import checks even after exporting with `Ctrl+E`.

If the file on disk changed or disappeared, choose **Save as a copy**, give it a new name and compare versions. You cannot overwrite another tab’s source file.

<a id="guide-05"></a>

### Recovery and default apps

1. If WebView2 stops unexpectedly, choose **Retry** to restart OpenDraw. In a regular drawing window, choose **File → History and recovery → Recover unsaved drawings…** or click **View…** in the startup notice.
2. Check the time, thumbnail and counts of atoms, text and arrows. **Closed without saving** includes drawings you chose to discard. For **May be open in another window**, check the original window first.
3. **Restore** opens an unsaved copy in a new tab. Check recent edits and save a new file with `Ctrl+Shift+S`. For Office objects, also check what was last written back in Word or PowerPoint.
4. Only clean up once the copy is safe. **Delete** removes one backup. **Delete other backups** shows a count before deleting all backups that are not in use.

Edits update a local backup. After about 10 more minutes of editing, a new copy starts. History normally lasts 30 days, up to 20 copies overall and 6 per document session. Active copies are protected. Saving clears the current automatic backup. A crash may lose the last few edits. If backup fails, save a new native file immediately and verify it. If space runs out, the previous backup remains but the latest changes are unsaved.

#### Set default apps

![① Format　② Set default apps　③ Check again](figs/en/files.webp)

Open **File → Preferences… → Default apps for files…**. `.chemdoc` is preselected. Other choices include MOL (`.mol`), SDF (`.sdf`, `.sd`), SMILES (`.smi`, `.smiles`). Click **Set default apps**. If Windows opens Settings, select OpenDraw there. Return, click **Check again** and look for **Opens with this app** on each row.

Expand **OpenDraw missing from the list?** to register for all users. The signed-in account needs administrator rights and OpenDraw must be in a protected local folder. Confirm defaults in Windows. You can dismiss the startup notice. Set up Office double-click editing separately in [Edit in Word or PowerPoint](#guide-37).

<a id="guide-53"></a>

### Tabs, language and appearance

![Find an open file](figs/en/switcher.webp)

![Interface language](figs/en/languages.webp)

#### Work on several drawings

- Press `Ctrl+Shift+L` and type part of a filename or path. Select with ↑ or ↓. Enter opens it and Esc cancels. A check marks the current file and a dot indicates unsaved work.
- Drag tabs to reorder, or focus one and press `Ctrl+Shift+←` or `Ctrl+Shift+→`. Scroll the tab bar for more. Middle-click to close.
- For appending structures from **File**, switching and saving, see [Files and tabs](#guide-04).

#### Interface language

Choose **View → Interface language…** and click a language. Menus, panels and the in-app manual update together. Your choice is remembered.

Compound names are still available in Chinese and English. Text on the drawing, filenames, personal template names and record fields keep their original wording.

In `OpenDraw-Manual.html`, use the navigation menu to switch text, captions and screenshots. All chapters are available in ten languages.

On first launch, OpenDraw uses the first supported language in the system list, then English if none match. A manual choice takes priority.

#### Preferences

Press `Ctrl+,` or choose **File → Preferences…** for language, atom shortcuts and **My abbreviations**. The standalone desktop window also has default apps and Word / PPT double-click editing.

Light is the default. Turn on **Dark mode** here or in **View**. Choose **Keep canvas white** to check colors on white. Copy, print and export preserve drawing colors.

<a id="guide-54"></a>

### Software updates

In a regular drawing window, choose **Help → Software update…**. The current version appears below the title.

![① Update mode　② Check now　③ Updates and privacy](figs/en/updater.webp)

| ① Update mode | What happens |
| --- | --- |
| Check manually | Default. Click ② to check GitHub releases. If a newer release is available, choose **Download update**. |
| Check automatically and notify | Checks once a day while open. Decide whether to download when notified. |
| Download automatically, install on exit | Downloads and verifies the update. Cancel installation in this window before exiting if needed. |

1. When the update is ready, save your drawings and close other OpenDraw windows, embedded Office editors and MCP servers.
2. Exit normally. After installation reopen OpenDraw from the original folder and check the version.
3. If installed files have changed or the signed manifest is missing, open **Releases**. Extract the full package into a separate empty folder. Keep the original files and your drawings.

See ③ for network use. Version checks omit structures, filenames and local paths. Automatic installation accepts signed packages of the same edition and keeps a backup.

<a id="guide-89"></a>

### Customize workspace

![① Workspace　② Toolbar　③ Find a command　④ Additional shortcut　⑤ Apply](figs/en/guide-workspace.webp)

1. Open **View → Workspace → Customize workspace…**. In ① choose Drawing, Synthesis, Analysis or Publication. Set the inspector position and the wheel and middle button actions.

2. ② lists toolbar commands. Search in ③ and tick a tool to add it, or click × to remove it. Pick an available shortcut in ④ and click ⑤. Use **Restore defaults** to reset.

## Import and local libraries

<a id="guide-06"></a>

### Import structures

Open a file with `Ctrl+O` or append to the drawing with **File → Import → Import to canvas…**. Both accept `.chemdoc`, MOL, SDF / SD, SMI / SMILES, RXN, `.inchi` and `.txt` containing SMILES or InChI. See also [Import reaction SMILES and RXN files](#guide-57) and [Open and inspect ChemDraw files](#guide-58). The desktop limit is 64 MiB per input file or saved native document. For encoding errors, resave as UTF-8 or UTF-16 with BOM in the source application. Keep the original to check for lost information.

![① SMILES / InChI　② Input help　③ Import](figs/en/import.webp)

**Try importing two compounds.** On a blank page, press `Ctrl+I` or choose **File → Import → Import SMILES or InChI…**. Paste both lines and click **Import**.

```text
CCO EtOH-01
CC(=O)Oc1ccccc1C(=O)O ASA-01
```

Start each line with a structure string, optionally followed by a space and record name. `Shift+Enter` adds a line, `Enter` submits. Use `@`, `@@`, `/`, `\` for stereochemistry. Local RDKit generates 2D coordinates. Select the whole second structure. Check `ASA-01` and C₉H₈O₄ on the right. Correct any invalid line and resubmit. If the chemistry engine is loading, try again shortly.

**Standard InChI.** Try ethanol separately with `InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3`. Enter one per line, at most 64 per batch and 32,768 characters per line. OpenDraw reconstructs and checks each structure offline. If any fail, none are added. Correct the indicated lines. Use full identifiers, not InChIKeys. Normalization may change the drawing and proton positions.

**MOL and SDF.** Both V2000 and V3000 are supported. One MOL connection table can hold several ions of a salt. SDF is read record by record, keeping usable names and fields. For skipped entries, **Details** shows the original index, available name and reason for the first 8. They stay off the canvas. A failed single record leaves the drawing intact.

Query atoms or bonds, reaction maps, complex S-groups and unsupported attributes can block MOL/SDF import. Export a copy with explicit 2D structures, retaining charges, explicit H, isotopes, wedges and double-bond geometry. Images cannot open as structures. ChemDraw `.cdx` and `.cdxml` open directly, see [Open and inspect ChemDraw files](#guide-58).

<a id="guide-07"></a>

### Review an import

![① To review　② Locate on canvas　③ Mark as reviewed](figs/en/check.webp)
![Structure check](figs/en/structure-check.webp)

1. Choose **Structure → Review import…**. The number in parentheses counts pending items. Or select a flagged structure and click **Details** on the right. [3D copy](#guide-117)
2. Under **To review**, read the source and note. **Locate on canvas** selects the structure. Compare with the file or a verified drawing and correct it as needed.
3. Reopen and click **Mark as reviewed** or use **Reviewed** on the right. To reopen a check, use **All → Mark for review**. Only the first 200 items are listed. **Mark all as reviewed** includes pending items outside the list.

| Notice | What to check |
| --- | --- |
| N–H inferred or uncertain | Which N bears H, aromatic bond orders and tautomer. Formula alone cannot locate H. |
| Projected 3D coordinates | Check wedges and double bonds. `Ctrl+Shift+K` tidies 2D. Keep the source for 3D. |
| Partial S-group loss | Check underlying atoms, attachments, repeat units and abbreviations. Re-export cannot restore lost groups. |
| Mixed or relative groups | Check whether retained. AND / OR groups preclude a unique absolute name, ordinary SMILES or standard InChI. With groups lost in older files, wedges may be interpreted as absolute. |

**Reviewed** only changes the review status. It does not move H, recover groups or prove configuration.

Choose **Structure → Structure check** while drawing. Click an issue to select its objects. Check valence and hydrogen counts first. Review overlaps, bond lengths, angles and wedge directions visually. Reaction balance uses saved coefficients or 1 by default.

<a id="guide-08"></a>

### Find a structure by name

![① Name　② Ask PubChem　③ Find and insert](figs/en/lookup.webp)

1. Press `Ctrl+Shift+N` to open **Find structure by name…**. Type a Chinese or English name such as `2-(乙酰氧基)苯甲酸` in ①. Check the local preview and formula, then click ③. Selecting a name on the canvas first fills in the field. Check wedge bonds and double bonds against R/S and E/Z.
2. OpenDraw reads `aspirin` and `acetaminophen` offline. Enable ② to look up other unresolved English names or CAS numbers such as `50-78-2` in PubChem. The Data tab shows `PUBCHEM_COMPOUND_CID` and `PUBCHEM_IUPAC_NAME` for the first match. Cancel stops the request.
3. The entry becomes the record name. Compare `3-cyanopyridine 1-oxide` and `pyridine-3-carbonitrile oxide`. Both have the same formula. Oxygen binds to the ring N in the first and the nitrile N in the second. Check stereochemistry, salt and hydration. `Ctrl+Z` undoes insertion.
4. After editing, select one outdated record and click **Look up again** to refresh its CID and IUPAC name, if available. **Remove outdated data** clears stale lookup names and tracked IDs, keeping manual names and other fields. Verify manual names and file titles of uncertain origin.
5. Try `Leu-D-Glu-L-aThr-D-Val-Leu` or `cyclo-(Ala-Gly-)`. In `ambo-Ala-Leu`, only the alanine residue occurs in both configurations. The ratio is unspecified.

> [!WARNING]
> **Network use.** Chinese names stay on this computer. OpenDraw may send an unresolved English name or a CAS number to PubChem only when ② is on. A fresh query by structure sends the current SMILES. For confidential work, leave ② off and avoid that query.

<a id="guide-57"></a>

### Import reaction SMILES and RXN files

Open `esterification.rsmi` with Ctrl+O, or press Ctrl+I and enter one reaction per line. Use `reactants>agents>products` with dots between components. With no agents, use two adjacent separators as in `CCO>>CC=O`. Each structure and the arrow remain editable.

Write several steps on one line as `A>agent>B>agent>C`. Steps on separate lines are linked when one uses the product of another. Both are set out as a [route](#guide-62).

![① Original map　② Atom pairs　③ Copy reaction SMILES](figs/en/rx-input.webp)

Choose Analysis → Reaction analysis → Reaction atom mapping. Inspect the input numbers in ① and check corresponding atoms in ②. Use ③ to copy the reaction and paste it into a blank drawing.

Import up to 32 reactions at a time with up to 36 components each. Mapped reactions allow 84 atoms per side. Use each map number from 1 to 999 only once per side. A .chemdoc keeps the original map. Manual pins last for the current session.

**RXN files** Open, drop or append one V2000 or V3000 `.rxn` file, or paste `$RXN` text onto the canvas. Check reactants, products and agents above the arrow. Up to 36 components and 2,048 atoms per role are supported. Correct duplicate map numbers, numbers over 999 or mismatched elements in the source. Reaction center flags are discarded.

Open reaction-only MDL RDfiles as described in [section 67](#guide-96).  Press Ctrl+E and select **RXN reaction file** for one complete step. Choose automatic, V2000 or V3000. To adjust roles or atom pairs, export from the [mapping window](#guide-48). Save a `.chemdoc` for text, quantities and page layout.

<a id="guide-58"></a>

### Open and inspect ChemDraw files

Open `aspirin.cdxml` with Ctrl+O. Binary `.cdx` files open the same way. Press V and click ①. Check ② in the inspector. Auto places the short line inside the benzene ring. Choose Left or Right to set it manually, or center a carbonyl bond.

![① Ring double bond　② Double bond position](figs/en/cdxml.webp)

Structures, wedges, text, arrows, colors, brackets, shapes, orbitals and multicenter bonds remain editable. Single-attachment abbreviations with an internal connection table can expand. Pages stack vertically. A notice lists what was simplified or left out, such as tables, spectra and embedded pictures. Compare with the original.

Use Ctrl+Shift+S to save the `.chemdoc`, then Ctrl+E to export [CDXML or CDX](#guide-82). Check atom pairs in each exchanged step. Save reaction SMILES separately if the map numbers matter.

Exporting a fragment to CDX or CDXML recalculates implicit hydrogens at cut bonds and may expand an isolated abbreviation. Select the whole molecule to keep all connections and original labels.

Reopen the export in OpenDraw. Compare the spacing of double bonds, the wide ends of solid and hashed wedges, and the conditions above and below each arrow. Change a reaction time, export to the other format and check again. If coordinates exceed the CDX range, use CDXML. Verify the layout and connectivity in the receiving application as well.

Export complete SDF records to keep solvate declarations. No-reaction arrows use a cross. If an atom label conflicts with the structure, check the indicated atom number in the source file.

<a id="guide-75"></a>

### Recover an embedded structure or trace a carbon skeleton

![① Original / Preview　② Detection threshold　③ Elements, connectivity and bond orders checked　④ Insert structure](figs/en/image-carbon.webp)

1. Choose **File → Import → Extract structure from image** and open `carbon-skeleton.png`. Compare the original and preview at ①. If needed, drag around one structure with a white margin and adjust ②.
2. Verify the six-membered ring and three alternating double bonds. Check ③ and click ④. Run **Structure check** and confirm C₆H₆.
3. Embedded structures in PNG or SVG take precedence. The line drawing reader recognizes some element labels. Click atoms and bonds in the preview to correct elements and bond orders. Crop to a single structure on white without crossings or stereobonds.

> [!WARNING]
> Compare the recognized structure with the original image. Check wedge bonds, heteroatoms, and charges carefully.

<a id="guide-76"></a>

### Local compound library

![① Add structures from canvas　② SMARTS　③ Search results　④ Insert structure](figs/en/compound-library.webp)

1. Open `series.chemdoc` and clear the selection. Use ① in **File → Local library → Local compound library** to add all six structures. You can also add local files or folders. The library holds up to 5,000 entries.
2. Choose **Substructure**, enter `c1ccccc1` at ② and search. In ③ check the ring and substitution sites. Verify stereochemistry separately. **Similar structures** ranks by Morgan fingerprint similarity.
3. Click ④ to regenerate 2D coordinates and insert the structure. The index retains identifiers, names and filenames. Keep the original drawings. Removing a library entry leaves its source file intact. Check skipped `.smi` entries with unsupported extensions and incomplete SDF records before importing again.

<a id="guide-99"></a>

### Local reaction library

![① Reaction equation　② Structure preview　③ Add to library](figs/en/guide-catalog.webp)

1. Open `allocation.chemdoc` and choose **File → Local library → Local reaction library → Add from drawing**. Tick steps in ① and review ②. For arrow text, select **Include arrow conditions** before collecting. Click ③ to store locally. Edits stay in the draft until you click ③. **Discard edits to this reaction** reverts one entry. **Cancel batch** discards the pending batch.

2. Search by reactant, reagent or product. Reuse via **Insert reaction** or save components via **Save participants**. **Export results…** saves all hits in a ZIP. Restore via **Import files…**.

## Drawing and editing structures

<a id="guide-09"></a>

### Tools and elements

**All tools** at the foot of the left toolbar lists groups and shortcuts. A triangle marks a button that remembers its last tool. Click its lower right, right-click or hold for about 0.4 s. With keyboard focus, use `↓` or `Alt+Enter`. The status bar previews what a click will do on the canvas. `F1` opens **Help → Shortcuts and controls**.

| Group | Tools | Common actions |
| --- | --- | --- |
| Selection | Select / move (rectangle), Lasso, Eraser | `V` last selection mode, `E` erase |
| Bonds | Single bond, Double bond, Triple bond, Solid wedge, Hashed wedge | `1` · `2` · `3` · `W` · `H` |
| More bond types | Dative bond, Hashed bond (parallel), Wavy bond, Bold bond, Dashed bond, Crossed double bond | Click a bond to change it. |
| Chains, rings | Carbon chain, Benzene ring, Cyclohexane, Cyclopentane, Structure templates | `Z` · `B` · `6` · `5` |
| More rings | Cyclopropane, Cyclobutane, Cycloheptane, Cyclooctane, [chairs](#guide-10) | `4`, `7`, `8` by size. Over a bond, `V` fuses a triangle and `3` makes a triple bond. |
| Atom | C, N, O, S, Cl · More elements (F, Br, I, P, H, B, Periodic table) | Click space to place or an atom to replace. Drag from an atom to attach by a single bond. |
| Notes | Text, Positive charge, Negative charge, Radical, Arrow, Hydrogen bond | `T` Text, `A` Reaction arrow |
| Graphics | Shapes and lines, Brackets, Freehand, Ring display, Orbitals, Chemical symbols | [Brackets, orbitals and shapes](#guide-60) |

![More elements → Periodic table](figs/en/table.webp)

<a id="guide-10"></a>

### Shortcuts under the pointer

Except for multi-atom labels, keys act under the pointer. Move to empty space to switch tools. In fields, keys edit text.

| Key | Empty space | Over an atom | Over a bond |
| --- | --- | --- | --- |
| `1` `2` `3` | Single, double, triple | Single · carbonyl or acetyl · phenyl | Single, double, triple |
| `4`–`8` | Ring by size | `4` Solid wedge, `5` Hashed wedge, `6` c-C₆H₁₁, `7` c-C₅H₉, `8` =CH₂ | Fuse ring of that size |
| `9` / `0` | Chair, `9` left up, `0` right up | `9` two methyls or isopropyl, `0` single bond toward ring closure | Fuse that chair at a single bond |
| `A` | Reaction arrow | Phenyl | Fuse benzene |
| `Z` | Carbon chain | Alkynyl | Fuse cyclopentadiene |
| `B` | Benzene ring | Br | Bold bond |
| `H` | Hashed wedge | H | Hashed wedge · `Shift+H` Hashed bond (parallel) |
| `W` | Solid wedge | N | Solid wedge |
| `V` | Last selection mode | — | Fuse a three-membered ring |
| `D` `Y` | — | `D` → ²H | Dashed · wavy |
| `L` `C` `R` | — | Cl · C · R | Double bond left, center, right |

Over blank canvas, press `9` for **Cyclohexane chair (left up)** or `0` for **Cyclohexane chair (right up)**, then click to place it. With **Single bond**, click a ring carbon for an equatorial bond or drag axially to snap. Hold `Shift` with the benzene tool to swap double bonds.

**Over an atom** · `Q X Shift+C Shift+N` → O, X, Cl, Na. `C N O S P F I K` → C, N, O, S, P, F, I, K. `M E` → Me, Et. `Shift` + `P A E O F B S` → Ph, Ac, CO₂Me, OMe, CF₃, B, Si. The keys follow ChemDraw conventions. Customize in [Own abbreviations and keys](#guide-63). Check charge, isotope and specified H count after replacement.

#### More bond types

![① Hashed bond (parallel)　② Wavy bond (unknown configuration)　③ E/Z ?](figs/en/bonds.webp)

To change a bond, point at its middle. To draw a new one, choose its type and drag in the desired direction.

<a id="guide-11"></a>

### Bonds, chains and rings

**Draw a bond.** Click empty space to start, or an atom for a suggested direction. Drag to snap to a nearby local bond angle or to 15° steps. Hold `Alt` for free angles, `Shift` for free length or both. Dropping on an atom joins it or edits the existing bond.

**Bond order.** Repeated clicks with **Single bond** remove a special style first, then cycle 1 → 2 → 3 → 1. Click a regular double bond with **Double bond** to cycle offsets, or right-click for **Double bond position → Auto / Center / Left / Right**. This only shifts the parallel line.

**Draw a carbon chain.** Press `Z` over empty space. Drag from there or from an atom. Angles snap in 15° steps. `Shift` flips the zigzag. Hold `Ctrl` at the start or mid-drag to turn. Retrace to shorten. A click adds three bonds in empty space or one at an atom. `Alt`-click to repeat the last carbon count added in this tab.

C≡C–, –C≡C and =C= align by default. Drag to a target atom to join. If the two ends cannot align, the drawing stays unchanged. Flip or retrace and reroute around atoms or labels. `Alt`-drag for any angle.

**Set the carbon count.** During a normal drag, keep the mouse button down and type a number from `1` to `200`. Correct it with `Backspace`. Type `12` on empty canvas for C₁₂ (12 carbons, 11 bonds). Starting at an atom, +C₁₂ adds 12 carbons. Release to draw or press `Esc` to cancel. The steering mode ignores number keys.

**Rings.** Choose a ring and hover to check the preview and status bar. If it overlaps, turn it or move its neighbor.

| Target | Result |
| --- | --- |
| Empty space | Click to place separately. Drag to rotate, `Alt` releases the 15° snap. |
| Middle of a bond | Click to share the edge or drag to either side to preview fusion. Release to place. |
| Plain C with two bonds in a saturated ring | A saturated ring tool shares this atom to form a spiro junction. |
| Heteroatom, group label, or benzene tool on C with ≥2 neighbors | A linking bond is added. Click a benzene vertex with the benzene tool for biphenyl. |

**Attach by a single bond.** Choose a ring or template and `Alt`-click an atom with a free valence. For example, use the cyclopentane tool on a cyclohexane vertex to link the rings without sharing that vertex. For fusion, drag from a bond toward the desired side. If the rings remain separate, zoom in and check the connection.

![① Drag out from the middle of a benzene bond　② Check the blue preview　③ Release to form naphthalene](figs/drag-ring.webp)

<a id="guide-12"></a>

### Atom labels and groups

Press `V` and double-click an atom, hover and press `Enter` or `F2`, or right-click and choose **Edit label…**. `Enter` commits, `Esc` cancels. Commit an empty label to restore a skeletal carbon. Limit 200 characters per label.

With the selection tool, Shift-click two terminal carbons. Press `N` for nitrogen or `Shift+O` for OMe. Select only atoms. If any connection is incompatible, nothing changes. `Ctrl+Z` undoes the batch.

| Input to copy | Use |
| --- | --- |
| `13CH3`, `D`, `T` | Terminal ¹³CH₃, deuterium or tritium. |
| `NH3+`, `O-`, `Fe3+` | Specify H count and charge. Check adjacent bonds. |
| `OMe`, `CO2Et`, `NHBoc`, `CH2OH`, `B(OH)2`, `PPh3` | Select recognized groups and use **Structure → Abbreviated groups → Expand abbreviations**. Save long groups in [Own abbreviations and keys](#guide-63). |
| `R1`, `Ar` | Generic placeholders. Undefined groups prevent complete mass and elemental analysis. |
| `[Ar]`, `[Ac]`, `[Pr]`, `[Ts]` | Brackets specify an element. `Ac` is acetyl, `[Ac]` actinium. |

Expansion applies to eligible selected sites, or the whole drawing if nothing is selected. Placeholders and arbitrary text cannot be expanded to specific structures.

To show Boc on a drawn structure, right-click the connecting single bond, choose **Recognize terminal group…** and [check the preview](#guide-63).

> [!TIP]
> For figure numbers or conditions, click empty space with **Text**. An atom label changes how the structure is interpreted.

<a id="guide-13"></a>

### Charge, isotopes and radicals

![① Element or label　② More atom properties　③ Show carbon symbol](figs/en/atom.webp)

Select one atom, edit **Element/label** and press `Enter`. If the panel is hidden, enable **View → Inspector**. Expand **More atom properties**.

| Property | Action |
| --- | --- |
| Charge | Set with `−2 − 0 + +2`. Step from −8 to +8 with the charge tools or hover and press `+` / `=`, `-`. |
| Isotope | Mass number 1–999 is an input limit only. Clear for natural abundance. |
| Radical | Choose 0, 1 or 2 unpaired electrons. Click with the tool or hover and press `.` to cycle 1 → 2 → 0. |
| Hydrogen count | Blank for automatic, `0` for no H. Recheck after changing bond order. |
| Lone pairs | Choose 0–4 pairs or use the lone-pair tool in **Chemical symbols**. Display only, no change to valence. |
| Show carbon symbol | Set one carbon at a time. Right-click to show or **Hide carbon symbol**. |

Two radical dots on one atom mean two unpaired electrons, a triplet in MOL (`RAD=3`). For a lone pair use **Lone pairs**. The dots cannot represent a singlet (`RAD=1`). Verify the whole molecule’s spin multiplicity separately, see [Solvates and declarations](#guide-33).

In a partial selection, atoms and bonds appear separately. **Mixed / Multiple values** means values differ. Edits apply to all listed objects. For a whole molecule, use **Atoms and bonds → Batch edit…**, then **Finish batch edit**. Edit isolated atoms directly under **Atoms and bonds**. Orange frames flag valence issues. Check element, bond order, charge, H count and group attachments.

<a id="guide-14"></a>

### Stereochemistry and coordination

![① Stereo and line style　② Double bond position　③ Delete bond](figs/en/bond.webp)

| Representation | How to draw and check |
| --- | --- |
| Solid wedge, Hashed wedge | Drag outward from the stereocenter. The narrow end is at the start. To convert a bond, click its shaft near the center atom. Click again with the same tool to reverse, or right-click **Reverse wedge**. |
| Wavy bond (unknown configuration) | Use for an unknown single-bond configuration. Parallel hashes, dashed and bold bonds have separate tools. These styles set the order to one. |
| Crossed double bond (unknown geometry) | Repeat to restore an ordinary double bond. Some small rings and conjugated macrocycles still look ordinary. Read the type and note at right. |
| Dative bond | Drag donor to acceptor. Click again or right-click **Reverse dative bond** to reverse. A reaction arrow never bonds atoms. |

Enable **View → Structure display → Show R/S and E/Z labels**. Place **Structure templates → Biomolecules → L-Alanine** and look for a purple S at the chiral center. Assignment uses RDKit. A missing label does not rule out stereoisomerism.

**Check stereochemistry.** Prefer one wedge at a stereocenter with an implicit H. Use **Structure check** to locate ambiguous wedges. Flipping the whole structure swaps solid and hashed wedges to preserve configuration. To draw the enantiomer, edit and recheck the centers.

Select a wedge origin or an already grouped center. In **More atom properties → Configuration**, choose **Absolute / Mixture (AND) / Relative (OR)**. Reuse a group in the molecule or create one via **Stereogroup / New group**. Multiple selection, undo and redo work.

`&1` and `or1` remain visible with R/S off. Numbering starts at 1 per molecule and type. R in `R &1` describes only the drawing. V2000 chiral flag 0 may yield AND groups. Confirm absolute configurations before bulk conversion. Save groups in `.chemdoc`, V3000 or CDXML.

> [!TIP]
> Reaction arrows have no molecular formula. If a dative bond joins two isolated carbons, check the drawing. For an unintended bond, select it and choose **Convert to reaction arrow**. Undo with `Ctrl+Z`.

<a id="guide-15"></a>

### Use or save a template

1. Open **Chains, rings → Structure templates** on the left. Search for `NDI` and click **Naphthalene diimide (NDI)** or press `Enter` for the first result. Chinese and English names and abbreviations work, e.g. `indole` and `THF`. In search, `Esc` clears the query, then closes the library.
2. Click empty space to place or drag to rotate. Press `V` to return to selection.
3. Hover over an atom or bond to preview. A terminal carbon may merge with the template carbon. Other sites can form a single bond. Drag from a compatible edge to choose the side for fusion. At a full site, choose another attachment or place the template separately. To retain a terminal carbon, `Alt`-click it to attach the template by a single bond.
4. The star at top right toggles a favorite. **Recent** keeps the last 12 choices. On a focused category tab, use `←`, `→`, `Home` and `End`.

![① Find templates　② Select　③ Save as template](figs/en/templates.webp)

![① Template name　② Atom　③ Save template](figs/en/saveTpl.webp)

#### My templates

1. Double-click a bond for the whole structure or lasso a fragment. Only selected atoms and their internal bonds are saved. Separate notes and arrows stay out.
2. **Structure → Save as template…** / **Structure templates → Save as template…**
3. Name it and **click the future attachment atom** in the preview. Check the blue circle, click **Save template**, then reuse from **My templates**. Delete on the thumbnail. Use **Undo** in the notice immediately if needed.

Local limits are 200 templates, 80 characters per name, 2,000 atoms and 4,000 bonds each. Relative or mixed stereogroups, specific Pt geometries, solvate declarations and import checks may prevent saving. See **Structure → Review import…**. Keep a native copy for full fidelity.

<a id="guide-16"></a>

### 100 built-in templates

Browse the library by category. **Biphenyl** is in **Other** because its benzene rings are connected by a single bond and share no edge.

| Template category | Template |
| --- | --- |
| Aromatic heterocycles (14) | Pyridine, Pyrimidine, Pyrazine, Pyridazine, 1,3,5-Triazine, Furan, Thiophene, Pyrrole, Imidazole, Pyrazole, Oxazole, Thiazole, 1,2,3-Triazole, Tetrazole |
| Saturated heterocycles (10) | Piperidine, Pyrrolidine, Morpholine, Piperazine, Tetrahydrofuran, Tetrahydropyran, 1,4-Dioxane, Oxirane, Azetidine, Tetrahydrothiophene |
| Fused rings (26) | Naphthalene, Anthracene, Phenanthrene, Pyrene, Fluorene, Indene, Tetralin, Indole, Benzofuran, Benzothiophene, Benzimidazole, Benzothiazole, Quinoline, Isoquinoline, Quinoxaline, Purine, Carbazole, Acridine, Phenothiazine, Phenoxazine, Dibenzofuran, Dibenzothiophene, Phenazine, 1,10-Phenanthroline, Perylene, Triphenylene |
| Fluorophores / dyes (17) | Coumarin, 1,8-Naphthalimide, Naphthalene diimide (NDI), Perylene diimide (PDI), BODIPY, Fluorescein (lactone), Fluorescein (dianion), Rhodamine B (lactone), Rhodamine B (cation), Rhodamine B (zwitterion), Cyanidin (cation), Anthraquinone, Diketopyrrolopyrrole (DPP), Triphenylamine, Tetraphenylethene, Porphyrin, Benzothiadiazole (BTD) |
| Biomolecules (25) | Glycine, L-Alanine, L-Phenylalanine, L-Cysteine, L-Tyrosine, L-Tryptophan, L-Lysine, L-Proline, L-Arginine, L-Asparagine, L-Aspartic acid, L-Glutamine, L-Glutamic acid, L-Histidine, L-Isoleucine, L-Leucine, L-Methionine, L-Serine, L-Threonine, L-Valine, Adenine, Guanine, Cytosine, Thymine, Uracil |
| Other (8) | Adamantane, 18-Crown-6, Cyclopentadiene, Norbornane, Decalin, Cyclohexene, 1,4-Cyclohexadiene, Biphenyl |

<a id="guide-60"></a>

### Brackets, orbitals and shapes

![① Repeat unit　② Transition state　③ Hydrogen bond　④ Multicenter bond　⑤ Orbitals　⑥ Filled ring and circle](figs/objects.webp)

Open `objects.chemdoc` to try these. They change the drawing only, not the formula, the name or a MOL file. The tools are in the Graphics group on the left, hydrogen bonds and other links in the Notes group. A small triangle on a button [opens](#guide-09) the other tools of its group.

| Tools | Use |
| --- | --- |
| Square brackets, parentheses, braces | Select a structure and choose Object → Add brackets for [ ]ₙ or [ ]‡. Or click a structure or drag a box. Double-click a bracket to edit its subscript. Set superscript, style or a single side on the right. |
| Hydrogen bonds, dashed connection | Drag from one atom to the other |
| Multicenter bond, multicenter dative bond | Drag from the metal to a ring center or the middle of a bond. The dative bond has an arrowhead |
| Rectangle, rounded rectangle, ellipse, circle | Drag. Shift gives a square or circle, Alt draws from the center |
| Straight line, dashed line, bold line, wavy line, arc | Drag from start to end. Drag the middle of an arc to bend it |
| Freehand curve, curve with arrowhead, closed curve | Hold the mouse button and draw. Ends that meet are joined |
| p orbital, s orbital, hybrid orbital, single lobe, d orbital, d orbital (z²) | Click an atom, or drag to set the direction. Change shading and phase on the right |
| Lone pairs, single electron | Click an atom to attach the mark. Click again for more lone pairs. |
| Circled plus, circled minus, radical cation, radical anion, δ⁺, δ⁻, transition state ‡, dagger † | Click to place. Circled signs are graphics. Positive charge and Negative charge change the charge |
| Fill ring, delocalized ring (circle) | Click inside the ring. Click again to remove it |

Drag the squares around a selected shape to resize it and the round handle to turn it. Set color, fill, line type and width on the right.

> [!NOTE]
> **Single electron** on an atom marks a radical and affects the hydrogen count and MOL export. On empty space it places a graphic.

<a id="guide-63"></a>

### Own abbreviations and keys

![① Abbreviation and side　② Before and after　③ Contract to abbreviation](figs/en/nick.webp)

`Ctrl+I` → `CC(C)(C)OC(=O)N[C@@H](CO)C(=O)OC`

**Recognize a built-in group.** On a Boc-protected amine, right-click the single bond between nitrogen and the carbonyl carbon of Boc. Choose **Recognize terminal group…**. In ① check Boc, the side and the count of 7 atoms. If both sides match, choose the intended one. Compare the attachment point and wedges in ②, then click ③. `Esc` cancels.

Recognition covers terminal groups of 2 to 200 atoms with one attachment. The drawing stays unchanged if identity cannot be verified or an edit would lose atom mapping or quantities. Expansion may redraw the group. To restore the original positions, press `Ctrl+Z` immediately.

#### My abbreviations

1. Select a substituent attached to the rest of the molecule by just one single bond. Choose **Structure → Abbreviated groups → Contract to abbreviation…** and check the composition shown.
2. Enter a custom name such as `OTEG`. Save it to **My abbreviations** for use in other drawings. To replace the selection now, check the option to contract it and click **OK**.
3. Formula, mass and SMILES use the complete group. **Structure → Abbreviated groups → Expand abbreviations** restores its structure. The drawing carries its definitions to other computers.

Use **Structure → Abbreviated groups → My abbreviations…** to list or delete saved abbreviations. For an isolated group, draw an `R` at its attachment point and select the whole group before contracting it.

Help → Customize atom shortcuts lists the letter keys used over an atom. Click Add key, press `T`, enter `OTBS` and save. From then on `T` over an atom sets this label. Restore defaults undoes all changes. Plain `A` and `Z` add phenyl and ethynyl. `Shift+A` defaults to Ac. You can assign `Shift+Z`.

<a id="guide-79"></a>

### Polymer repeat units

![① Unit label　② Preview　③ Chain length　④ Insert copy](figs/en/guide-repeat.webp)

1. Open `repeat-unit.chemdoc` and choose **Structure → Series and polymer design → Polymer repeat units**. To define your own unit, select its internal atoms with one single bond crossing each end.
2. Set the label and connectivity at ①. Choose **Expanded copy** at ②. Enter 3 at ③ and check for C₈H₁₈O₃.
3. Click ④ for a separate editable chain. Expansion handles one linear head-to-tail unit, repeated 1 to 128 times. Switch back to the unit preview to save the brackets and label only.

<a id="guide-91"></a>

### Fine editing

![① Set direction　② Structure preview　③ Apply](figs/en/guide-turn.webp)

`Ctrl+I` → `C[C@@H](O)C(=O)O`

1. Press `V` and select a bond, such as the one between the stereocenter and the carboxyl carbon in lactic acid. Alternatively, use `Shift` to select two atoms in the same molecule. Press `Ctrl+R`, choose **Set direction** in ① and enter 45°. Angles run clockwise from the rightward horizontal. The whole structure takes the shorter turn to a parallel orientation. Check ② and click ③.

**Make bonds parallel.** Click the reference bond first, then `Shift`-click one bond in each of the other molecules. Press `Ctrl+R` and choose **Parallel to first bond**. For a relative turn, select a whole structure and enter an angle under **Rotate clockwise**.

To rotate or flip about one atom, select it and choose **Object → Fine editing → Transform about atom…**.

2. Shift-select two single bonds to substituents and use **Swap substituents…**. Swapping different attachment sites changes connectivity. Select the last carbon of a straight alkyl chain and use **Resize carbon chain…** to set its carbon count.

3. Under **Lock and isolate** use **Lock selection**, **Unlock selection** or **Unlock all**. Temporarily use **Hide selection** or **Isolate selection**, then **Show all objects**.  [Join two structures](#guide-119)

<a id="guide-119"></a>

### Join two structures

![① Method　② Preview　③ Fixed structure　④ Apply](figs/en/guide-join.webp)

1. Press `6` and click two open areas to draw separate rings. Press `V`, click a carbon in the first ring and `Shift`-click a carbon in the second. Choose **Join structures…** in the inspector.

2. In ① choose **Add a single bond** to link the rings. Choose **Merge atoms** to share one carbon and form the spiro compound in ②. The blue mark shows the join in the preview only. Check the formula below.

3. The first structure stays in place. Click ③ to anchor the other structure. Click ④ to apply. One `Ctrl+Z` restores both originals.

**Fuse an edge.** Select a single bond on each ring. For two ordinary benzene rings, choose a double bond on each to form naphthalene. If fusing single bonds would exceed carbon valence, select the double bonds instead.

Joining changes connectivity. Stereo marks, locks and linked records can prevent a join. For positioning, see [Select and rotate](#guide-120).

<a id="guide-92"></a>

### Axial, helical and planar chirality

![① Configuration　② Name　③ Apply](figs/en/guide-axis.webp)

1. Use Ctrl+I to import the [6]helicene below. Open **Structure → Axial, helical and planar chirality**, choose P or M at ①, review ② and click ③.

```
c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12
```

2. Assign only known configurations. Selected allenes, hindered biaryls and monosubstituted [2.2]paracyclophanes are also supported. Use **Unspecified** to clear. Keep `.chemdoc` or a full SDF record with the declaration.

<a id="guide-94"></a>

### Polymer design

![① Architecture　② Monomer　③ Add block　④ Copy　⑤ Insert structure](figs/en/guide-chains.webp)

1. Open **Structure → Series and polymer design → Polymer design**. In ① select **Block copolymer** with Cl and OH end groups. In ② select PS followed by PMMA and label the blocks n and m.

2. Add blocks at ③. Check brackets, end groups and order. Copy names at ④ and insert repeat units at ⑤. For a finite chain select **Expanded copy** and enter integer lengths.

## Text, layout, and styles

<a id="guide-18"></a>

### Text and scripts

![2a (85%)](figs/en/text.webp)

![① Size (pt)　② Line spacing (×)　③ Rotation (°)　④ Formula formatting](figs/en/details.webp)

**Edit → Find and replace text…** · `EtOH` → `MeOH`

Press `Ctrl+H` to change captions or reaction conditions. Select an arrow first to include its attached conditions. Each row previews the first change in one text box and shows the total number of changes. Clear the boxes you want to keep. A blank replacement removes matched text. One `Ctrl+Z` restores the whole batch. Atom labels, generated names and molecular records stay unchanged.

**Text**. Press `T` and click empty space. Clicking an atom edits its label. `Enter` starts a line, `Ctrl+Enter` finishes, `Esc` discards this edit. Double-click text or hover and use `Enter` or `F2` to reopen. Commit empty text to remove it. Editing a generated name detaches it from the structure.

**Selected characters.** Use **B** (`Ctrl+B`), **I** (`Ctrl+I`), **x²**, **x₂** for bold, italic, superscript and subscript. Change font or color, or insert from **Symbols** (α, β, λ, Φ, Å, ±, ×, →, ⇌, ≤, ≥). The input keeps raw text. A preview appears when space allows. Check scripts on the canvas after committing.

Enable **Formula formatting** on the right. Some subscripts are automatic. Use `^` and `_` for scripts, with braces for several characters.

| Copy this | Check the result |
| --- | --- |
| `H2O`, `C6H5OH` | H₂O, C₆H₅OH |
| `SO4^{2-}`, `Fe^{3+}` | SO₄²⁻, Fe³⁺ |
| `λ_{em} = 520 nm` | Only em is subscript. |
| `10^{-3} mol L^{-1}` | 10⁻³ mol L⁻¹ |
| Element/label · `R^a`, `BAr^F_4` | Automatic · `R1`, `CO2Me`, `C1-6alkyl` |

To keep a sample ID underscore, disable formatting or type `\_`. For plain text, select text alone and right-click **Copy text**.

**Whole text boxes.** Select one or more with `V`. Set size (2–400 pt), font, color, line spacing (0.5–5×), wrapping width (1–10,000 pt), rotation (−360° to 360°), bold, italic and left, center or right alignment. Clear size or font to inherit the style, choose **Default** for color, clear width to fit content. A single box has a right-hand width handle.

<a id="guide-19"></a>

### Select, move and delete

| Goal | Action |
| --- | --- |
| Connected structure | Press `V` and double-click a bond, or right-click an atom or bond and choose **Select entire structure**. On a record atom, **Select entire record** includes the entire record. |
| Adjust selection | Drag a box from empty space or use the triangle to switch to the lasso. `Shift`+click adds or removes one item. Hold `Shift` to add another region. `Esc` cancels the lasso. |
| Text, arrows, bonds | Enclose the full text box with a rectangle, just its center with the lasso. Include both arrow ends. Selecting both atoms includes the bond. |
| Move a structure | With no selection, drag a bond. With a box, drag its contents, empty interior or border. |
| Move one atom | Clear the selection and drag the atom. Dropping on a nonadjacent atom may merge them. Watch the target hint. Conflicting properties cancel the merge. |
| Nudge and copy | Arrow keys nudge, `Shift` ×10. `Ctrl`+drag copies a selection. `Ctrl+D` repeats the offset. Undo with `Ctrl+Z` and redo with `Ctrl+Y` or `Ctrl+Shift+Z`. |

**Navigate without moving the drawing.** Clear the selection, point at an atom or bond and use the arrow keys to move between atoms and bonds. Hold `Shift` to move between items of the same type, or `Shift+Alt` to jump to an atom in a nearby structure. Check the highlight before typing an element or bond order. Move the pointer or press `Esc` to exit.

**Delete objects.** `Delete` or `Backspace` deletes the selection. If nothing is selected, it deletes the item under the pointer. Clicking a bond selects both atoms. To break just the bond, right-click it and choose **Delete bond**. Isolated unlabeled carbons may disappear. Click or drag with `E` to erase.

`Esc` cancels a drag, clears selection, then returns to selection mode. Other drawing tools also clear selection. `Ctrl+A` selects all. Right-click empty space for **Paste** or **Select all**, or with a selection for **Apply journal style · Clean up structure · Rotate and flip · Align and distribute · Save as template…**. A right-click on a bond opens its own menu first.

![① Ctrl+drag the selection　② Ctrl+D repeats the spacing](figs/drag-copy.webp)

<a id="guide-120"></a>

### Select and rotate about a point

![① Selection center　② Carbonyl carbon fixed　③ 60° clockwise](figs/drag-turn.webp)

1. Open `aspirin.chemdoc`, press `V` and double-click a bond. Hold `Alt` and drag the center in ① onto the lower carbonyl carbon. To place the center without snapping, hold `Shift`.

2. Alternatively, click the rotation handle and then the point to keep fixed. Check ②. Drag the handle to 60° as in ③. Hold `Alt` for free rotation or press `Esc` to cancel. Changing the selection resets the center.

You can also choose **Structure → Transform and perspective → Set rotation center** and click the canvas. The command then changes to **Reset rotation center**.

3. Select a bond and press `Ctrl+R` to fix either end. After rotating a whole molecule, select another and press `F4` or choose **Repeat rotation** in the same menu. Custom shortcuts take priority.

**Select several.** `Shift`-double-click to add or remove a molecule. Use `Tab` and `Shift+Tab` on the canvas to move between structures. Dragging the space between frames leaves the molecules in place.

**Adjust the outline.** The marquee and lasso highlight objects as you draw. Hold Space to move the outline. `Esc` keeps the original selection. A continuous arrow-key nudge takes one undo.

<a id="guide-20"></a>

### Align and clean up

#### Align and distribute

1. Arrange two structures and an arrow roughly left to right, leaving space between the outer objects. Box-select the three or add with `Shift`. Add conditions later.
2. Choose **Structure → Align and distribute → Center vertically** for a common horizontal centerline, then **Distribute horizontally**. Outer items stay fixed. Internal items move to equalize edge-to-edge gaps. If they overlap, separate the outer items first.
3. For a column use **Center horizontally → Distribute vertically**. Left, right, top and bottom alignment are also available under **Arrange** at right. Alignment requires 2 objects, distribution 3. A partly selected connected structure counts as one whole object.

#### Rotate and flip · Clean up structure

| Control | Scope and effect |
| --- | --- |
| Round handle above | Rotate by 15° or freely with `Alt`. For a single text box, enter its angle at right. |
| Precise rotation · `Ctrl+R` | Use a bond or two atoms as a reference. See [Fine editing](#guide-91). |
| Lower-right square | Scale proportionally, see [Color, groups and scaling](#guide-61). |
| Structure → Transform and perspective → Rotate 90° clockwise / Rotate 90° counterclockwise | Selection or, if empty, whole drawing · around its center |
| Structure → Transform and perspective → Flip horizontally / Flip vertically | `Ctrl+Shift+H` / `Ctrl+Shift+V` · Selection or, if empty, whole drawing |
| Structure → Clean up structure | `Ctrl+Shift+K` uses RDKit. Even one atom selects its whole structure and other record components may move. Without selection, all. Skips unsafe or crowded cases with reasons. |
| Structure → Layout and style → Normalize bond lengths | Scales each structure’s median bond length to the document target, preserving internal ratios. Document styling can reset local styles and sizes. For local distortion try cleanup first. |

![Adamantane and fluorenone before and after cleanup](figs/cleanup.webp)

Linked names follow whole structures during cleanup. Arrows and manual notes stay put. Move neighbors aside if space is tight. `Ctrl+Z` undoes.

<a id="guide-21"></a>

### Zoom and inspect

![View](figs/en/view.webp)

![① Record name　② Rotate and flip　③ Atoms and bonds](figs/en/name.webp)

- `Ctrl+wheel` zooms at the pointer. Use **View → Zoom in / Zoom out** (`Ctrl+=` / `Ctrl+-`) or click the status bar percentage for a preset or a value from 5% to 1600%.
- `Ctrl+0` fits the drawing, `Ctrl+1` shows 100% and `Ctrl+2` fits the selection. For **Box zoom** (`Ctrl+3`), drag a rectangle or click to double the scale. Press `Esc` to cancel or `Ctrl+4` for the previous view.
- `Wheel / Shift+wheel` scrolls vertically or horizontally. Hold Space and drag, or drag with the middle button to pan.
- **View** · Color atoms, Show terminal CH₃, Show R/S and E/Z labels, Show atom numbers, Grid, Inspector. Drag the edge next to the canvas to resize. Double-click to reset.
- Atom numbers reflect the current order, not systematic locants. The grid, atom numbers and purple stereo labels stay out of normal image exports. Add text for permanent notes. See [Snap objects and lay out a reaction](#guide-59) for alignment and reactions.

**View results alongside the drawing.** Use **Dock on the right / Dock at the bottom** at the top right of an analysis window. Drag the divider to resize, double-click to reset. Drag to pan, scroll to zoom, double-click to fit the drawing. Click the active docking button again to float.

While docked, locating a result highlights the structure temporarily. Table values stay intact and drawing is paused. Closing restores the view and selection. The next analysis remembers the docking preference.

<a id="guide-22"></a>

### Journal presets

![① Journal styles　② Compare styles　③ Selected structures　④ Apply to document　⑤ Edit settings](figs/en/style.webp)

Open **File → Document style → Journal styles…** to compare the same structure. Switching from ACS 1996 to Nature changes line width from 0.6 to 0.595 pt and atom labels from 10 to 6 pt. Expand **Style details** for sources. These are software presets. Confirm current journal requirements before submission.

| Style | Bond length (pt) | Line width (pt) | Atom labels (pt) | Captions (pt) |
| --- | --- | --- | --- | --- |
| ACS 1996 | 14.4 | 0.6 | 10 | 10 |
| RSC | 12.2 | 0.5 | 7 | 7 |
| Wiley standard | 12.6 | 0.6 | 9 | 9 |
| Wiley-VCH (Angewandte) | 17 | 0.75 | 12 | 12 |
| Nature | 10.8 | 0.595 | 6 | 6.5 |
| Science | 12 | 0.55 | 7 | 7 |
| Elsevier | 13 | 0.6 | 8 | 8 |
| Thieme (Synthesis/Synlett) | 10.12 | 0.567 | 6 | 6 |
| Presentation / poster | 28.8 | 1.2 | 20 | 20 |

<a id="guide-23"></a>

### Save a custom style

![① Bond length　② Save as　③ Save style](figs/en/editor.webp)

**Whole drawing.** Choose **Apply to document**. Structures and arrows scale with bond length. Local styles and manual type sizes are unified. Screen zoom adjusts too, so the apparent size may barely change. A saved style applied to the document also becomes the default for new drawings. The initial preset is ACS 1996.

**Selection.** Select objects and choose a preset via **Selection style → Change style…** at right, then **Apply to selection**. One selected atom affects its entire structure. Selected text and arrows are included. The top bar shows the document style. Inspect local parameters in **Selection style → All settings and sources**. Double-clicking applies immediately, so choose a scope button the first time.

**Custom settings.** Use **File → Document style → Edit style settings…** for the document or **Selection style → Edit settings…** for a selection. Set bond length, line width, bold or wedge width, label margin and hash spacing in pt or cm. Double-bond spacing is a percentage of bond length. Both type sizes use pt. Fonts include Arial, Helvetica, Times New Roman. Enter positive values, fill **Save as** and click **Save style**. To use it now, select it in the journal list and apply. Select the saved style and **Edit settings…** to update or **Delete this style** to remove.

<a id="guide-55"></a>

### Tilt a structure on the page

Open `perspective-before.chemdoc`. Press V and double-click a bond to select the whole molecule. Drag the trapezoid ① at the upper right and watch the ring and angle ② change. Release to keep the view. The round handle rotates in the plane.

![① Perspective handle　② Tilt angle　③ Structure perspective](figs/en/perspective.webp)

You can also choose Structure → Transform and perspective → Structure perspective or press Ctrl+Shift+D and drag inside the selection. Shift locks an axis, Alt makes fine adjustments and Esc cancels. The arrow keys adjust in steps. Use ③ to tilt again. Turn off depth-dependent bond widths or choose Reset to front view.

Compare `perspective-after.chemdoc`. Connectivity and wedge directions stay intact. Save .chemdoc for further adjustments. Ctrl+E exports the visible view as SVG. MOL and SDF use front-view coordinates.

Where two bonds in the same structure cross without sharing an endpoint, the rear line can show a gap if space and angle permit. SVG preserves this transparent gap. The crossing adds no atom and leaves wedge marks intact.

<a id="guide-56"></a>

### Arrange structures in a grid

Open `series.chemdoc`, press Ctrl+A and choose Structure → Layout and style → Arrange structures in a grid. Enter the columns and spacing. Check the preview dimensions. For journal styles with column widths, try the single- or double-column preset.

![① Columns　② Spacing　③ Apply layout](figs/en/grid.webp)

Click ③ to apply. Bond lengths stay fixed. Components of one record move together, along with generated names. Ctrl+Z undoes the layout in one step.

Select at least two complete entries. If the drawing includes arrows, select only the structures. Arrows and independent text stay in place. Adjust spacing or move the annotations if they overlap.

<a id="guide-61"></a>

### Color, groups and scaling

![① Group　② Order　③ Color　④ Brackets　⑤ Scale](figs/en/objmenu.webp)

Select at least two objects. Hold `Ctrl+Shift+Alt` and press L, C or R to align left, center or right, or T, M or B to align top, middle or bottom. With three or more objects, use the same modifiers with H or V to distribute spacing horizontally or vertically.

Select atoms, bonds, text or arrows and pick a color or highlight on the right or in the Object menu. A color set by hand takes precedence over View → Structure display → Color atoms. The crossed circle restores the default.

Ctrl+G groups the selected objects. A click then selects the whole group and Alt+click a single object. Ctrl+Shift+G ungroups. Groups affect selecting and moving only, not the [records](#guide-32). Bring to front and Send to back change the order of text, arrows and graphics.

For crossing bonds in one structure, click a visible segment of a regular bond. In the Object menu, choose Bring to front or Send to back. Reset order restores the default. Wedges and crossings with too little room for a gap are excluded.

Drag the square at the lower right of the selection to scale it together with its text and lines. With Shift, text size and line width stay the same. Object → Scale takes a percentage. For publication figures prefer a [journal style](#guide-22).

<a id="guide-78"></a>

### Manage guides

![① Add guide　② Position　③ Apply](figs/en/guide-guides.webp)

1. Turn on **View → Rulers**. With the selection tool, drag from the top or left ruler. Open **View → Guides → Manage guides**.
2. Click ① and set the direction and position in ②. Try vertical at 3 cm and horizontal at 6.45 cm. Click ③. Drag a structure to snap an edge or its center to a guide. Hold Alt to bypass snapping.
3. Select one or more objects. Use **Add at selection edges** for four edges or **Add at selection center** for the center.
4. Toggle **Show guides** or **Lock guides** in the **Guides** submenu. To remove an unlocked guide, double-click it or drag it back to the ruler. Use **Clear guides** to remove them all. Guides belong to one tab and stay out of saved and exported files.

<a id="guide-90"></a>

### Layout alternatives

![① Layout alternatives　② Branch orientation　③ Apply layout](figs/en/guide-layout.webp)

1. Select one whole molecule and open **Structure → Layout and style → Layout alternatives**. Compare the side chains in ① and ②, then click ③. To move only part of a chain, select it and use **Clean up selection only**.

2. To preserve an NDI core, select it and use **Clean up around selection**. For repeated edits use **Object → Lock and isolate** and choose **Pin atom positions**, **Pin bond angles** or **Pin ring system**. Picking the vertex of an angle pins its neighbours too. Finish with **Unpin all**.

<a id="guide-93"></a>

### Unify artwork style

![① Columns　② Column width　③ Panel labels　④ Apply layout](figs/en/guide-plate.webp)

1. Open `series.chemdoc`. Under **File → Document style → Journal styles…** choose a preset such as Science or Elsevier. Use **Structure → Layout and style → Unify artwork style** to preserve an existing layout.

2. For a new grid choose **Arrange structures in a grid**. Set ① to 3 columns or fit to a column width at ②. Choose a, b, c in ③. Check the preview, click ④ and use Ctrl+E to check final width, type size and line weight.

## Chemical nomenclature

<a id="guide-24"></a>

### Compare both names

Open `rule-20.chemdoc`. Press `Esc` to clear the selection, then `Ctrl+K`. Start with the platinum complex in the first row. See [Materials and complexes](#guide-26) for drawing conventions.

![① Structures to name　② Naming system　③ Search names, formulas or reasons　④ Show on canvas　⑤ Insert　⑥ Insert Chinese name / Insert English name　⑦ Copy table](figs/en/workbench.webp)

1. In ① switch between the selection and the canvas. Choose **Systematic** in ②. Type `01` or part of a name in ③. Click a row to check its preview, Chinese and English names, formula and notes.
2. Use ⑤ to copy or insert a name in the desired language. To edit the structure, ④ **Locate on canvas** closes the workspace and selects it.
3. Clear the search before bulk insertion with ⑥. For a list without canvas text, use ⑦. See [Filter and insert](#guide-25).

<a id="guide-25"></a>

### Filter and insert

#### Check the filter

- **Incomplete** lists structures missing either Chinese or English names. Use **With notes** for flagged entries. Search by name, formula, number or message.
- Notices and TSV headers follow the interface language. Expand **Show original message** for details. Compound names remain Chinese and English.
- Up to 30 rows per page. `↑` and `↓` move by row, `Home` and `End` jump to the first and last filtered rows. Use **Stop** during calculation and **Regenerate names** to run again.

#### Insert · Copy table · Export TSV…

1. **Insert** on the right affects one row. The count buttons below insert or update available names in the chosen language across filtered rows, up to 300 at once. `Ctrl+Z` undoes the batch.
2. **Copy table** is ready to paste into a spreadsheet. **Export TSV…** writes tab-separated text. Both include **all processed rows** matching the filter across pages. Stopping excludes unprocessed rows.
3. Check naming system, rules and reasons. Mass and net charge have separate columns. See [Formula and identifiers](#guide-29) and [Mass and elemental analysis](#guide-30).

#### After editing the structure

Click an automatic name to inspect its system, language and rules. Use **Regenerate** in the stale-name notice or rerun the same command on the structure. Editing the text breaks the link.

**Structure → More naming options → Last naming results…** shows reasons and locates direct results. Check attachment sites, specified H, charges, stereochemistry, **Review import…** and record membership. For unsupported structures keep the drawing and verify names independently.

<a id="guide-26"></a>

### Materials and complexes

Open `rule-20.chemdoc`. Charges and dative bonds identify the ligands. Both N atoms and both Cl⁻ ions point to Pt²⁺. Net charge is 0. The common journal drawing with single Pt–Cl bonds does not meet this naming rule.

![N → Pt²⁺ ← Cl⁻](figs/ptRight.webp)

![Pt–Cl ×](figs/ptWrong.webp)

| Structure | Chinese name | English name |
| --- | --- | --- |
| Pt complex | 二氯·(4,4′-二叔丁基-2,2′-联吡啶-κ²N,N′)合铂(II) | dichlorido(4,4′-di-tert-butyl-2,2′-bipyridine-κ²N,N′)platinum(II) |
| Se-fused system | 4,4-二甲基-4H-二硒吩并[3,2-b:2′,3′-d]硅杂环戊二烯 | 4,4-dimethyl-4H-diselenopheno[3,2-b:2′,3′-d]silole |
| Bisphosphonate | P,P′-(苯-1,4-叉基)二膦酸四甲酯 | tetramethyl P,P′-(1,4-phenylene)bis(phosphonate) |
| Dithiocarbamate | N,N-二乙基二硫代氨基甲酸乙酯 | ethyl N,N-diethylcarbamodithioate |

#### Coverage and checks

Systematic naming also covers common acyclic and cyclic organics. Some names are retained names. English output is not always the preferred IUPAC name.

| Class | Examples | Check |
| --- | --- | --- |
| Optoelectronics | Fused and spiro cores, Se/Te rings, aldehyde, carboxy, cyano and sulfonic acid groups | Fusion direction, bridgeheads, indicated H, oxidation and substitution sites. |
| Organic reagents | Diboronic and bisphosphonic acids, some esters, dithiocarbamates, xanthates, thiurams and selected organometallics | Keep C–metal bonds. Check S/O order. Aggregation and solution species are not inferred. |
| Inorganics and complexes | Oxides, oxoacids, salts, some halido complexes, substituted bipyridines, phenanthroline, phosphines and crown ethers | Donor → metal. Check charge and coordination number. Put counterions in the same record. |

> [!TIP]
> For four examples of the current rule 22, open `rule-22.chemdoc`. See [Complex naming examples](#guide-42) for rule 21 examples with a Ru complex ion and a spiro compound.

<a id="guide-27"></a>

### Sugars, peptides and nucleosides

Open `rule-20-biochemical.chemdoc`, press `Ctrl+K` and choose **Naming system → Biochemical**. Check wedges, residue order and attachment points in each row.

![① Biochemical　② Select　③ Insert](figs/en/bio.webp)

| Structure | Chinese name | English name |
| --- | --- | --- |
| Modified nucleoside | 2′-脱氧-2′-氟-5-碘-5′-O-甲基胞苷 | 2′-deoxy-2′-fluoro-5-iodo-5′-O-methylcytidine |
| Cyclic nucleotide | 腺苷-3′,5′-环磷酸 | adenosine 3′,5′-cyclic phosphate |
| Cyclic tripeptide | 环-(甘氨酰-丙氨酰-亮氨酰-) | cyclo(glycyl-L-alanyl-L-leucyl) |
| Protected amino acid | N-(苄氧羰基)-L-丙氨酸异丙酯 | propan-2-yl N-(benzyloxycarbonyl)-L-alaninate |

> [!NOTE]
> In the first example, 5 belongs to the base and 5′ to the sugar. In the second, the two phosphate ester bonds share one phosphorus atom. A structure can keep both its systematic and biochemical names.

<a id="guide-28"></a>

### When a name is missing

#### One language or no name

Read the row’s message first. Select the whole structure. Check for unassigned R groups, valence, pending import checks, missing stereochemistry and conflicting record declarations.

#### If the drawing looks correct

- Sugars and biochemical names require the right stereochemistry and bonds. For a preview use **Structure → More naming options → View biochemical names…**.
- Check salt components, counterions and stoichiometry. `CCN.Cl` can represent ethylamine hydrochloride. `C.Cl` does not qualify as a hydrochloride.
- Geometry and solvent ratios cannot be inferred from page layout. Verify the source, then declare them in **Data**.

| Family | Examples supported | Checks |
| --- | --- | --- |
| Nucleosides and nucleotides | 22 base forms including selected halo and methyl derivatives. Some deoxy, fluoro, O-methyl and isopropylidene forms, mono- to triphosphates, bisphosphates and 2′,3′ or 3′,5′ cyclic phosphates. | Specify every sugar-ring stereocenter. Polyphosphates must be free acids or fully deprotonated. Use one counterion species in matching amounts (Li⁺, Na⁺, K⁺, Mg²⁺, Ca²⁺). |
| Amino acids and peptides | Ornithine, citrulline, homoserine, homocysteine, selenocysteine, selenomethionine, norvaline, norleucine and some terminal protections. Up to 16 linear or 12 head-to-tail cyclic residues. | Check configuration, peptide bond direction and protection sites. Limits on bonding, branching, combinations and atom count still apply. |

#### Included references

See `docs/naming-144-r22.md` for rule 22. `docs/naming-guide.md` · `docs/naming-144.md` cover usage and eight rule 21 cases in [Complex naming examples](#guide-42). In `docs`, `materials-r19.md`, `coordination-rule19.md`, `nucleosides-r19.md` cover materials, complexes and nucleosides under rule 19. Practice with `structure-and-naming.chemdoc`, `rule-17.chemdoc`.

Before submission check italics for stereodescriptors and element locants in English names. Some are formatted on the canvas. Recheck in the publishing software after plain-text copy or TSV export.

<a id="guide-42"></a>

### Complex naming examples

Open `rule-21.chemdoc` and use `Ctrl+K` → **Entire canvas** → **Systematic**. Click a row to compare the structure and both names at right.

![Ru²⁺ · κ²N,N′ · Se · P=S](figs/d-rule-21.webp)

Both N donors of each ligand point to Ru²⁺, six dative bonds in all. The spiro systems share just one carbon, numbered 3 and 9′. Biuret has two central carbonyls and different terminal aryl groups.

| Chinese name | English name |
| --- | --- |
| 三(4,4′-二苯基-2,2′-联吡啶-κ²N,N′)合钌(II)离子 | tris(4,4′-diphenyl-2,2′-bipyridine-κ²N,N′)ruthenium(II) |
| 螺[2-苯并呋喃-3,9′-硒杂蒽]-1-酮 | spiro[2-benzofuran-3,9′-selenoxanthen]-1-one |
| 1-(4-氟苯基)-5-(4-甲氧基苯基)缩二脲 | 1-(4-fluorophenyl)-5-(4-methoxyphenyl)biuret |
| 2-苯氧基-1,3,2-二氧磷杂环己烷 2-硫化物 | 2-phenoxy-1,3,2-dioxaphosphorinane 2-sulfide |
| 2′-O-乙基腺苷 | 2′-O-ethyladenosine |
| N⁴-苄基-2′-脱氧胞苷-3′,5′-环磷酸 | N⁴-benzyl-2′-deoxycytidine 3′,5′-cyclic phosphate |
| 甘氨酰-4-(三氟甲基)-L-苯丙氨酸 | glycyl-4-(trifluoromethyl)-L-phenylalanine |
| 1,2-二(辛酰基)-sn-甘油-3-磷酰胆碱 | 1,2-dioctanoyl-sn-glycero-3-phosphocholine |

#### Biochemical

Open `rule-21-biochemical.chemdoc` and switch to **Biochemical**. Compare the modified nucleoside, cyclic phosphate and dipeptide above. Select the phosphocholine in the bottom row. Keep the glycerol wedge and charges on phosphate and quaternary N.

> [!TIP]
> `docs/naming-144.md` lists all eight names in Chinese and English.

<a id="guide-77"></a>

### Locants and groups

![① Locants and groups　② Structure　③ Parent](figs/en/guide-locants.webp)

1. Open `aspirin.chemdoc`, press `Ctrl+K`, select the result and click ①.
2. In ②, position 1 carries the carboxyl group. Find position 2 next to it. Hover over acetyloxy in ③ and follow the highlighted bonds to its attachment point.
3. Click a group to pin the highlight. Click again to release it. These annotations appear for mapped results and stay out of the drawing.
4. On the canvas, use Select to point at a generated name or atom. Double-click the name and select a fragment to highlight its atoms. Copy a new name from the status bar.

## Properties, records, and series design

<a id="guide-29"></a>

### Formula and identifiers

![① Chemical info　② Formula　③ HRMS　④ Predicted properties (RDKit)](figs/en/chem.webp)
![Live molecular properties](figs/en/live-props.webp)

Open `aspirin.chemdoc`, press `V` and double-click a bond. In **Chemical info** on the right, check C₉H₈O₄ · Relative molecular mass 180.16 · Exact mass 180.0423 Da (copied as 180.042259 Da) · Unsaturation index 6. Relative molecular mass is dimensionless. Click the icon beside the formula to copy it.

#### Composition

Relative molecular mass uses average atomic weights. Exact mass uses the most abundant natural isotope at each unlabeled site. Without labels this is the monoisotopic mass. Both calculations honor explicitly specified isotopes.

Use the unsaturation index for a single neutral structure. Check high-valent P or S and radicals separately. Undefined groups may leave the composition incomplete. A missing nuclide mass suspends both masses, HRMS and elemental analysis.

#### Identifiers

Select one structure to copy its SMILES, InChIKey or InChI. Click a long InChI to expand it. When the drawing contains several independent structures, choose the one to inspect.

#### Predicted properties (RDKit)

Compare cLogP, topological polar surface area (TPSA, Å²), H-bond donor and acceptor counts and rotatable bonds. Record experimental properties separately.

Choose **Analysis → Live molecular properties**. In `series.chemdoc`, select the first structure, click **Pin as reference** and move to the second with the arrow. Compare molar mass and TPSA. Editing updates the current molecule. The reference keeps its original values until you clear it or switch documents.

> [!TIP]
> Selecting only arrows, text, or shapes shows object details. Select a complete molecule to copy its formula.

<a id="guide-30"></a>

### Mass and elemental analysis

#### Copy an ion report template

1. Select one complete structure. On the right open **Chemical info → HRMS (calculated m/z)**.
2. Choose the observed ion type. Aspirin has exact mass 180.0423 Da. Calculated ion *m/z* values are `[M + H]⁺` 181.0495, `[M − H]⁻` 179.0350. Do not substitute the neutral mass for ion *m/z*.
3. Copy the corresponding row into the report. Check ionization method, adduct and charge. Fill in the measured value in the blank.

Common ESI calculations include electron mass. Na⁺, K⁺ and NH₄⁺ adducts are candidates. For mixtures select the target ion or molecule alone.

**Check the isotope cluster.** With Pt or several Cl or Br atoms, the tallest peak may differ from the monoisotopic peak. Compare spacings and relative intensities, then the matching *m/z*. The base peak is the strongest peak in the whole spectrum and does not by itself identify the target.

#### Elemental analysis (calc.)

Select aspirin and expand **Elemental analysis (calc.)**. Expect C 60.00%, H 4.48% and O 35.52%. Copy the template and enter your measurements. Check the [component ratio](#guide-64) for salts and solvates.

> [!NOTE]
> Structures and record fields are saved separately. After an edit, recheck manually entered elemental analysis, batch and identity fields.

<a id="guide-31"></a>

### Records and fields

![① Data　② Field name　③ Field value　④ Done](figs/en/viewdata.webp)

1. Select one whole molecule. Enable **View → Inspector** if hidden. If only atom or bond properties appear, box-select the entire molecule again.
2. Type `ASA-01` in **Record name** at the top and press `Enter`. It goes on the first MOL/SDF line and in the SMILES name field. A systematic name inserted on the canvas is stored separately.
3. Choose **Data → Add field**. In the field name, use `Alt+↓` or the drop-down arrow to choose `Batch`. Enter `B01`. Add `Source`, `Purity` or your own field. `Enter` adds a line. `Ctrl+Enter` or **Done** finishes.
4. Use **Edit fields** to revise. × clears only the value. Clearing the name or choosing **Delete field** removes the field and can be undone. New fields need names. To check interchange, export SDF, reopen and inspect **Data**.

Limit per drawing is 20,000 records with 500 fields each. Record name, field name and value allow 500, 100 and 100,000 characters respectively. For truncation, limit or omitted-field warnings, check the source and split the work. Blank lines terminate SDF fields and are removed inside values on export.

<a id="guide-32"></a>

### Salts and grouping

![① Molecule info and groups　② Merge records　③ Remove records (keep structures)…](figs/en/record.webp)

Use `Ctrl+I` → `[Na+]` → `Shift+Enter` → `[Cl-]` and import the two lines. Box-select both ions, choose **Structure → Molecule info and groups** → **Merge records**, enter `Salt-01` in **Record name** and add `Batch` = `B01`. The ions share a record with no bond between them.

| Goal | Action and checks |
| --- | --- |
| Find the host and counterions | Select one component and choose **Structure → Molecule info and groups → Select entire record**. Check that every component is selected. |
| Different fields | **Merge records…** keeps identical name-value pairs once. Resolve names manually. For conflicting values choose one or **Keep all in fields labeled by source**. Check field count before **Merge**. |
| Separate connected units | **Split record** usually copies names and ordinary fields to each part. Recheck names. Solvate and cocrystal ratios are removed. Geometry needs one identifiable intact complex. Other unassignable declarations may block splitting. |
| Keep the drawing | **Remove records (keep structures)…** removes names, fields and membership for each entire affected record. Structures and inserted names remain. Undo with `Ctrl+Z`. |

A bond across records can link one structure to several records. If only the primary one would be written, use **Merge…** or **Merge first…** during export. Verify secondary fields.

<a id="guide-33"></a>

### Solvates and declarations

**Crystal solvent.** Draw two identical host units and one separate water molecule in the same record. Select the record, open **Data → Set crystal solvent…**, check **Water**, set **Host units drawn** to 2 and click **Apply ratio**. Check the field below. For a salt, count the simplest balanced formula unit. This records known composition and cannot establish the sample’s crystal phase.

Select 1–3 detected separate solvents and 1–23 host units, at most 24 actual components in total. A manual entry such as `water 1; ethanol 1` also works. Isotopes must match the drawing. Water, Heavy water, (¹⁸O)Water, Methanol, Ethanol, Acetonitrile, Acetone, Tetrahydrofuran, Dimethyl sulfoxide, N,N-Dimethylformamide, Ethyl acetate, Isopropanol, Toluene, Diethyl ether, n-Hexane, Dichloromethane, 1,4-Dioxane.

Use **Data → Add field** for verified whole-record declarations. Copy field names in the app or offline reader. Exchange complete SDF records where possible.

| Field name | Meaning and limits |
| --- | --- |
| `OPENDRAW_SOLVATE` | `water 1/2` — one water for two host units. |
| `OPENDRAW_PT_GEOMETRY` | Square-planar Pt(II) with two NH₃ and two halide ligands, `cis` or `trans`. |
| `OPENDRAW_COORD_GEOMETRY` | `square-cis`, `square-trans`, `oct-cis`, `oct-trans`, `fac`, `mer`. For supported complexes with three identical bidentate ligands, `delta` (Δ), `lambda` (Λ) give overall helicity. δ, λ describe local chelate rings. Use only one geometry field. |
| `OPENDRAW_COCRYSTAL` | Reduced integer ratio, e.g. `1/2`, for 2 or 3 neutral components sorted by generated English systematic name. Each 1–9, total ≤12. |
| `OPENDRAW_AXIAL_STEREO` | One supported biaryl axis, `Ra` or `Sa`. |
| `OPENDRAW_SPIN_MULTIPLICITY` | Known value 1–9. Stored only, no spin-specific name. Unpaired electron count alone is insufficient. |
| `OPENDRAW_OCCUPANCY` | `variable` — uncertain occupancy prevents exact integer naming. |
| `OPENDRAW_MULTICENTRE` | `mu`, `eta`, `mu+eta` for bridging or π coordination. Save coordinating atoms and connections separately. |

Use only one of the last five declarations per record. If a declaration conflicts with the drawing or exceeds naming coverage, keep the evidence and read the naming notes.

<a id="guide-43"></a>

### Substructure search

Open `series.chemdoc` → `Ctrl+Shift+F` or use **Analysis → Substructure search…**.

![① Substructure query　② Search　③ Matched atoms　④ Select all matches](figs/en/lab-search.webp)

1. Set **Entire canvas** and SMARTS. Type `c1ccccc1` in ① and press `Enter` or click ②. All six structures should match.
2. Hover over a thumbnail in ③ for a larger view. Matching atoms and bonds are light blue. Click to select the matching part on the canvas.
3. Click ④ for all matches and check the selection before editing.

| Query | Example |
| --- | --- |
| SMARTS | `[F,Cl,Br,I]` finds halogens in three structures. |
| SMILES | `COC` searches for the explicit C–O–C ether fragment. |
| Presets below the input | Benzene ring, Amide, Ester, Boronate ester, Aromatic N |

Counts are unique matched atoms and bonds per structure. Queries allow up to 512 characters and 128 atoms.

When docked, ③ and ④ highlight temporarily. To select and edit, first restore the floating window as shown in [Zoom and inspect](#guide-21).

<a id="guide-44"></a>

### Compare properties

Open `series.chemdoc`, clear the selection and choose **Analysis → Compare molecular properties…**.

![① Locate structure　② TPSA　③ Export TSV　④ Filters](figs/en/lab-compare.webp)

1. In ④ set both filters (Molar mass 150–180 g/mol, TPSA ≥ 40 Å²). Limits are inclusive and use unrounded values. Rows 3 and 5 remain.
2. Click ② to sort by TPSA, again to reverse. Hover on ① to enlarge, click to locate. Formula matching is case-sensitive.
3. **Select results**, copy and ③ TSV export include all filtered rows. Multicomponent records show only computable properties.
4. After **Stop**, use **Recalculate** to keep the filters. Copy and export are available when done.

| Column | Meaning |
| --- | --- |
| M / Monoisotopic | Molar mass (g/mol) / Monoisotopic mass (Da) |
| cLogP / TPSA | Estimated log₁₀ of the octanol/water partition coefficient / Topological polar surface area (Å²) |
| HBD / HBA | H-bond donors / H-bond acceptors |
| RotB / Rings / Ar rings | Rotatable bonds / Ring count / Aromatic rings |
| Fsp³ | Fraction of all carbons that are sp³ |

<a id="guide-45"></a>

### Scaffolds and R groups

Open `series.chemdoc` and choose **Analysis → Scaffold and cluster analysis…**. In ① select **Common scaffold and R groups**.

![① Analysis mode　② Scope　③ R1　④ Locate structure](figs/en/lab-series.webp)

1. Set ② to **Entire canvas**. The shared scaffold is benzoic acid, highlighted in light blue. R1 marks the substitution site.
2. Hover over `F` / `OMe` in ③. The left preview highlights fluorine or methoxy. The tooltip shows the original SMILES, e.g. `CO[*:1]`. `[*:1]` connects back to scaffold position 1. H denotes no substitution.
3. Click ④ to locate on the canvas. The ΔM reference is shown below. Copy the table, export TSV or save SVG.

#### Use selection as core

In one molecule select a connected subset of heavy atoms, keeping ring systems intact. Reopen the window and choose **Use selection as core** in ②. If no common core is found, narrow the set or adjust the core.

Compare 2–64 complete individual molecules. Scaffold search allows up to 100 connected heavy atoms per molecule. Expand abbreviations first.

<a id="guide-46"></a>

### Similarity and clusters

Keep the six molecules in `series.chemdoc`. In **Analysis → Scaffold and cluster analysis…**, switch to **Similarity and clustering**.

![① Analysis mode　② Clustering threshold　③ Tᵢⱼ　④ T · ΔM](figs/en/lab-cluster.webp)

1. Set ② to 0.50. Borders on the diagonal outline two clusters. Rows and columns follow cluster order and retain their structure numbers.
2. Hover over ③ to preview a pair. Move away to restore the selection. Click or use the arrow keys to select and press Enter to locate. In ④, T is the similarity. It equals 1 on the diagonal.
3. Raise the threshold to 0.60 and compare cluster counts. Use **Export SVG…** for the matrix and **Export TSV…** for the values.

Tanimoto similarity measures overlap between radius-2 Morgan fingerprints. Members are grouped around a center. Two members need not meet the threshold with each other. These fingerprints cannot distinguish all stereoisomers.

<a id="guide-64"></a>

### Calculate a composition at a chosen ratio

![① Copies　② Composition　③ Copy table](figs/en/measure-ratio.webp)

1. Select a single complete structure for its properties. Independent molecules are no longer added together by default. Pin a reference in [live properties](#guide-29) to see differences one molecule at a time.
2. Draw ethanol and water and select both. In **Chemical info**, choose **Calculate by ratio**. Enter 2 and 1 respectively at ①. Use integers from 1 to 99.
3. Check C₄H₁₄O₃, the net charge and 110.0943 Da (copied as 110.094294 Da) at ②. Click ③ to copy. This calculation leaves the drawing unchanged. Verify salt and solvate ratios against the sample record.

<a id="guide-65"></a>

### Build a series from an R-group table

![① Substituent table　② Columns · Preview　③ Insert](figs/en/series-table.webp)

1. Open `series-sites.chemdoc` and choose **Structure → Series and polymer design → Generate structures from R-group table**. In ① enter one compound per row, in the order ID, R1, R2.

```
ID R1 R2
1a H H
1b F H
1c Cl H
1d Br H
1e OMe H
1f CN H
```

2. In ② check OMe for 1e and CN for 1f. Click ③ to insert copies and keep the core. With **Replace substituents**, select terminal groups on single bonds individually. The star in `*OC` marks the attachment.
3. Select the core and run **Clean up around selection**. Right-click a single bond outside a ring and use **Rotate around attachment point** to rotate one side. After moving a duplicate, press Ctrl+D again to repeat its offset.
4. To keep part of a ring or both ends of a linker in place, select those atoms first. Only unselected atoms in the same structure may move. The edit is skipped if it cannot preserve stereochemistry.

<a id="guide-66"></a>

### Align and compare scaffolds

![① Reference　② Preview　③ Apply](figs/en/series-fit.webp)

1. Open `series.chemdoc` and choose **Structure → Series and polymer design → Align and compare scaffolds**. Pick #1 at ①. The highlight at ② shows groups outside the core. In #2, substituting Cl for F adds 16.46 g/mol (on hover 16.455 g/mol).
2. If the series is aligned, ③ is unavailable. Rotate a molecule and try again. The reference stays fixed. Other molecules rotate and scale uniformly. Check stereo labels when several matches are possible.
3. Use **Check duplicates and isomers** to locate pairs for review, then **Compound ID** to number the series. Select **Lock ID** to preserve an existing ID.

<a id="guide-70"></a>

### Track batches and verify HRMS

![① Batches · HRMS　② Ion · Observed m/z　③ Calculated　④ Apply](figs/en/record-hrms.webp)

1. Open `synthetic-record.chemdoc` and choose **Analysis → Compound records**. All data in this example are simulated. In ① check Demo-01 and batch Demo-A. Add a batch for each repeat.
2. At ② choose `[M + H]+` and enter ESI and 153.054927. At ③ the calculated value is 153.0546 (on hover 153.054621), a deviation of +2.0 ppm. Verify the charge and adduct.
3. Click ④ and save the drawing. Check the record link after editing a structure and before using the measurements.

<a id="guide-80"></a>

### Enumerate and filter

![① R2　② Enumerate　③ SDF　④ Insert selected](figs/en/guide-enumerate.webp)

1. Open `pyridine-r.chemdoc` and choose **Structure → Series and polymer design → Enumerate and filter**. Keep `H F Cl Br` for R1 and enter `H F Me OMe` in ①.
2. Click ②. Symmetry makes one pair equivalent, leaving 15 structures from 16 combinations. Filter by SMARTS or properties. Choose **Single-site comparison** to compare single changes.
3. Check rows for SDF export at ③ or insertion at ④. Export the table as TSV or save the duplicates separately. The limit is 4096 combinations per run.

<a id="guide-95"></a>

### Structure differences

![① Reference　② Change　③ All changes　④ Export SVG…](figs/en/guide-changes.webp)

1. Import both bromoanisoles below with Ctrl+I. Open **Structure → Series and polymer design → Structure differences** and choose the reference in ①.

```
COc1ccc(Br)cc1
COc1cc(Br)ccc1
```

2. Click broken and formed bonds in ② to identify the carbon bearing Br. Return to all changes with ③ and export SVG at ④. Symmetry can give several matches. To compare a snapshot choose **Local history → Compare with current version**.

<a id="guide-96"></a>

### Atom data

![① Field name　② Field value　③ Save](figs/en/guide-dat.webp)

1. In `aspirin.chemdoc` select the acetyl carbonyl oxygen. Expand **Atom data** and click **Add atom data**. Enter Site in ① and Acetyl C=O in ②. Click ③.

2. The drawing stores DAT groups. To share one via MOL or SDF, explicitly include atom data and keep the group in one record. Load queries in **Substructure search…**.

3. After exporting CDX or CDXML with Ctrl+E check reagents and maps. Prefer CDXML for radicals and element lists. For multiple steps use RDfile with one RXN per step. Batches, quantities and layout stay in the drawing.

<a id="guide-97"></a>

### Series workspace

![① Scope　② Overview　③ Structure　④ Export figures and tables…](figs/en/guide-desk.webp)

1. Open `ndi-series.chemdoc` and choose **Analysis → Series workspace**. At ① select the core with R1 and R2. Use ② to compare names, properties and HRMS across three derivatives.

2. Tick structures at ③ and export figures and tables at ④. Observed absorption and emission maxima and Φ come from the matching **Compound records**.

![① Structure preview　② R1, R2　③ Preview　④ Add row](figs/en/guide-derivatives.webp)

3. Click **Edit R groups**. Following ① below, enter Me and Et in ②. Verify attachment sites in ③, then add a row with ④. Use unique IDs, click **Insert** and save.

<a id="guide-98"></a>

### Export series figures and tables

![① Columns　② Figures　③ Export figures and tables…](figs/en/guide-figures.webp)

1. Open `ndi-series.chemdoc`. In **Series workspace**, check the structures in **Overview** and open **Figures**. Set the column count at ① and check the IDs and orientation at ②.

2. Click ③ and extract the ZIP to a new folder. Use the SVGs for layout and `Compounds.tsv` to verify the formula for each ID. Review data columns and measurement conditions before sharing.

## Reactions, routes, and stoichiometry

<a id="guide-17"></a>

### Arrows and conditions

![Arrow](figs/en/arrowtools.webp)

![Conditions](figs/en/arrows.webp)
![Edit conditions for multiple steps](figs/en/conditions.webp)

1. Press `A` over empty space. Click for a standard right arrow or drag in 15° steps (`Alt` for a free angle). Drag an end freely after release or hold `Shift` to snap. Set length and angle on the right.
2. Press `V` and select only this arrow. On the right, use **Arrow → Above** → `THF` → `Ctrl+Enter`. Repeat with **Below** → `25 °C, 2 h` → `Ctrl+Enter`.
3. Drag the shaft to move or the end dots to resize and turn. Both lines should recenter. Click the same condition button to edit again. `Esc` cancels the edit.
4. Drag a condition alone to detach it. Deleting only the arrow leaves the text. To remove all, box-select both labels and the arrow and choose **Edit → Delete**.

For one straight reaction arrow, click **Conditions…**. Enter reagents and catalyst above, solvent, temperature, time and yield below. Try `60`, `2`, `85` for 60 °C, 2 h, 85%, or enter `30 min`. Previous text appears in notes.

`Shift`-select straight arrows. Click the same button. [Reuse conditions or a template](#guide-67), or enter THF, 25 and 2. Preview each step and click **Apply**. **Fill empty fields only** is on by default. Blanks leave values intact. Yields and notes stay per step. `Ctrl+Z` undoes the batch. If new conditions overlap a reagent in that step, **Move overlapping reagent structures** appears when there is room. Clear it to keep the reagent in place. Adjust manually if movement is restricted.


| Notes → Arrow | Use |
| --- | --- |
| Reaction arrow, Reversible / equilibrium arrow | One-way, reversible or equilibrium process |
| Resonance arrow, Retrosynthesis arrow | Resonance forms or retrosynthetic steps |
| Curved arrow (electron pair), Fishhook arrow (one electron) | Transfer of two electrons or one |
| No reaction, Dashed arrow | No reaction or another path defined in the legend |
| Equilibrium favoring products, Equilibrium favoring reactants | The longer arrow indicates the favored side |
| Hollow block arrow, Inhibition (⊣), Dipole arrow | Workflow, inhibition or bond polarity |

Change type in the list. **Reverse direction** swaps ends. For curved and fishhook arrows, drag the midpoint or adjust **Curvature**. **Reverse curvature** changes only the bend. Fishhooks have no condition buttons. Add a separate note with `T`.

**Next step.** Select a structure. `Ctrl+→` adds an arrow and a copy to edit on the right. All four directions work. The arrow avoids text. Copies retain pending import checks. See [Multistep routes](#guide-62).

> [!TIP]
> To reuse a label, select one straight reaction arrow and one separate text object together. Choose **Set as condition above** or **Set as condition below**. Select the condition and choose **Unlink from arrow** to make it independent again.

<a id="guide-47"></a>

### Balance and yield

Open `esterification.chemdoc` and select **Analysis → Reaction analysis → Stoichiometry table…**. The order is acetic acid, ethanol, ethyl acetate and water.

![① Auto-balance　② Used / isolated　③ Theoretical mass (mg)　④ Yield (%)](figs/en/lab-stoich.webp)

1. Check that reactants are at the tail and products at the arrowhead. Exclude solvents and catalysts under **Role**. If needed, choose **Reverse reaction**, then click ①. All four coefficients are 1.
2. Choose units first. In ② enter **1 mmol** of acid and **3 mL** of **0.5 mol/L** ethanol solution. This gives 1.5 mmol of ethanol, or 1.5 equivalents. The acid is limiting. Equivalents refer to moles of the first limiting reactant. The factor compares each input with its balanced requirement. Ethanol here is at 1.5×, a 50% excess.
3. In ③ the theoretical ester mass is 88.11 mg. Enter 75 mg isolated at 100% purity for a yield of **85.1%** in ④. Leave the isolated amount for water blank to skip its yield.
4. Quantities stay in this tab. Check the scope, select **Save with drawing**, close the table and save the `.chemdoc`. Each step stores one table. Saving a new scope replaces it. Clear the box to remove this step’s data (undoable), or clear all steps before sharing. Keep the original and the TSV. Older builds cannot read protected drawings with saved tables. Share a [compatible copy](#guide-105).

For mg or g, you can enter purity. For mL, supply molar concentration. Balancing checks elements, isotopes and charge. If there are several independent solutions, enter coefficients manually.

Click a structure at the start of a row to locate it on the canvas. The table [docks](#guide-21) and keeps the entries.

<a id="guide-48"></a>

### Map reaction atoms

In `esterification.chemdoc` choose **Analysis → Reaction analysis → Reaction atom mapping…**. Check each component’s role, then compare atoms with the same number.

![① Mapping　② EtOH　③ EtOAc　④ Copy reaction SMILES　⑤ Atom pairs](figs/en/lab-map.webp)

1. If ① offers several mappings, compare the broken bonds in orange, new bonds in blue and changes below. Connectivity alone may leave an atom’s origin ambiguous.
2. To retain the ethanol oxygen in the ester, click oxygen ② on the left, then oxygen ③ on the right. A dot by the number marks a pin. Oxygen 7 forms a bond with carbon 2.
3. Click the pinned atom on the left again to release the pair or use **Clear pins** to start over. If some products are missing, enable **Allow partial mapping**.
4. Open ⑤ to inspect pairs. Use ↑ and ↓ for rows, Space to pin or release and Enter to locate. Zoom with + and −. Click ④ to copy reaction SMILES.

TSV lists changes and pairs. SVG saves the diagram. Reopen the same scope before editing to reuse pins. Closing the document clears temporary pins. Save [imported mappings](#guide-57) in `.chemdoc`.

Choose **Export RXN…** to write the current roles and atom mapping as RXN V3000. Export before closing the document to keep temporary pairs.

<a id="guide-59"></a>

### Snap objects and lay out a reaction

Open `esterification.chemdoc`. Press `V` and drag a product by a bond. Release when the dashed guide meets the arrow shaft. Hold `Alt` to move freely, press `Shift` during the drag to lock an axis, or press `Esc` to cancel.

![The product lines up with the shaft. Paired marks show equal gaps around the plus sign.](figs/snap-reaction.webp)

View → Smart guides also aligns edges and text baselines. Turn on Rulers and click the corner to switch between cm and pt. Drag the Crosshair intersection to set the origin. Use Snap to grid for regular spacing. Guides stay off exported artwork.

Open `figure-text.chemdoc`. Double-click the arrow to select the step. Press `Ctrl+Shift+X` or choose Structure → Draw reactions → Clean up reaction. Place reagents above the arrow. For schemes of several steps see [74 · Routes of several steps](#guide-62).

![① Spacing　② Arrow length　③ Apply layout](figs/en/rx-arrange.webp)

Adjust ① and leave ② blank to fit the conditions. A reaction wider than the total width is broken into rows. Preview any added plus signs and check the labels below structures. Click ③. Use `Ctrl+Z` to undo the entire layout.

<a id="guide-62"></a>

### Routes of several steps

Open `route.chemdoc`. Its six steps lie on one line, and the status bar reports that they exceed two columns. Click that notice or press `Ctrl+Shift+X`.

![① Total width　② Wrapping　③ Alignment　④ Align matching ring systems　⑤ Apply layout](figs/en/route.webp)

1. In ① choose single-column, double-column or custom width to wrap the route. **One row** keeps all steps on one row.
2. In ② choose where to break the row, for example **Arrow at the start of the next row**. If an imported reaction arrow would sit alone on a row, it connects the rows vertically. **Back and forth (serpentine)** alternates direction. **Keep present rows and columns** retains your breaks.
3. Long conditions wrap preferentially after commas and semicolons. Clear **Wrap long conditions** to keep them on one line.
4. Use ④ for a unique match of rings of the same size and orientation. Neutral all-carbon benzene rings and fused six-membered rings such as naphthalene can align across different Kekulé forms. This shifts structures without changing bond orders. Click ⑤. Conditions and names move with the drawing. `Ctrl+Z` undoes the layout.

To arrange a part, select its structures and arrows first. Branched, converging and cyclic schemes keep their shape. They are aligned but not broken into rows. Select all reaction arrows. In [batch conditions](#guide-67), check **Clean up reaction on apply** when available to preview the full scheme.

To draw a route quickly, press `Ctrl+→` with a structure selected and edit the copy behind the new arrow. Or press `Ctrl+I` and enter `A>agent>B>agent>C` as [reaction SMILES](#guide-57).

<a id="guide-67"></a>

### Check reaction route

![① Stoichiometry table…　② Close](figs/en/route-check.webp)

1. Open `linked-yield.chemdoc` and choose **Analysis → Reaction analysis → Check reaction route**. Open the saved table at ① to check roles and coefficients. Steps without a table start with coefficients of 1. Omitted by-products can cause warnings.
2. Change the recovered ethyl acetate from 75 mg to 70 mg with **Save with drawing** selected. Yield changes from 85.1% to 79.4%. In **Conditions**, check the result and use **Use worksheet yield** to update it. Typing a yield breaks the link.
3. Close with ②. **Reaction templates** offers branched, convergent and parallel examples. Replace the placeholders and preview with Ctrl+Shift+X. Saved templates omit experimental records, tables and yields.

In the [batch editor](#guide-17), choose **Reuse this step’s conditions** before typing to copy the shared fields from the previewed step. Each step keeps its yield and notes. Use **Condition templates** to save reagents, catalyst, solvent, temperature and time locally. Click the preview to zoom in, scroll to inspect it, and click again to fit. If you also clean up the reaction, press `Ctrl+Z` once after applying to undo both text and layout.

> [!NOTE]
> For a route spanning rows, verify reactants and products in **Check reaction route**. Select one arrow, use **Step for selected arrow** in the worksheet, and check the isolated amount and yield.

<a id="guide-81"></a>

### Multistep quantities

![① Target amount　② Step 2　③ Mass metrics　④ TSV　⑤ Save plan](figs/en/guide-plan.webp)

1. Open `stepwise.chemdoc` and choose **Analysis → Reaction analysis → Multistep quantities**. At ①, target 6 mmol of the product of step 2.
2. At ②, check that step 1 supplies the ethanol. Yields of 80% and 75% give 60% overall. Inspect external inputs and quantities by step.
3. Compare AE, RME and PMI at ③. With actual charge ratios and 1.5 g of other inputs in step 2, PMI is 4.90. Use ④ to export TSV and ⑤ to save the plan in the drawing.

<a id="guide-100"></a>

### Branch allocation and route comparison

![① Shortfall　② Allocation　③ Export TSV…　④ Save plan](figs/en/guide-split.webp)

1. Open `allocation.chemdoc`. Click ① under **Analysis → Reaction analysis → Multistep quantities**. In ② two branches require 40 mg and 35 mg from a 70 mg batch. The shortfall is 5 mg. Check sources, batches and actual mass.

2. Use **Compare routes** and **Mass metrics** for overall yield, AE, PMI and E-factor. Export TSV with ③ and save with ④. In **Check reaction route**, review **Reaction center…**, tick the confirmation and use **Export steps as ZIP…**.

3. Press Ctrl+Shift+X. Set the width and enable **Reflow after edits**. Verify arrows and conditions after replacing an intermediate. Adjust conflicting locks first.

## NMR and mass spectrometry

<a id="guide-49"></a>

### Predict NMR shifts

Open `spectra.chemdoc` and choose **Analysis → NMR prediction…**. Start with ethyl acetate, the first molecule.

![① Structure　② Nucleus　③ Overlay　④ Observation frequency　⑤ Site　⑥ Export peak analysis　⑦ Copy shifts](figs/en/nmr.webp)

1. Select C₄H₈O₂ in ① and ¹H in ②. Set the solvent to DMSO-d₆. Use ③ to overlay the CDCl₃ prediction. Blue shows the current solvent, orange the reference. The table gives Δδ as current minus reference.
2. Click ④, enter `600` and press Enter. Frequency converts ppm to Hz. Switch to ¹³C to set its observation frequency separately.
3. Point to a peak of either color to see its site in ⑤ and the structure. In the table use ↑ and ↓ for rows, ← and → for the main and reference traces.
4. Use ⑥ for an SVG report with the structure, current view and full peak table. See [Measure and export](#guide-50) for zoom and measurement.
5. Click ⑦ to copy predicted shifts from the main spectrum in descending δ order. For ¹H, parentheses give the predicted proton count.

¹H and ¹³C support CDCl₃, DMSO-d₆ and **Unspecified**. Exchangeable protons in DMSO-d₆ use a general prediction with no solvent difference. ¹⁹F and ³¹P use general models. Expand **Models and data** to review errors and sources.

<a id="guide-50"></a>

### Measure and export

Keep the ¹H spectrum from [Predict NMR shifts](#guide-49) and turn the overlay off. The upper right shows the pointer position. Near a peak, the matching site lights up on the left.

![① Measure distance　② Peaks in range　③ Δδ · Δν](figs/en/nmr-tools.webp)

1. Click ① and drag from the peak near 1.97 ppm to the one near 1.18 ppm. The difference in ③ uses unrounded shifts. At 600 MHz, 0.7909 ppm is about 474.53 Hz.
2. Click ② and drag from 2.1 to 1.0 ppm. Range statistics count predicted sites and nuclei. This range contains two sites and six protons.
3. In **Settings**, choose sticks or a linewidth and toggle the solvent guide. Set **Splitting** to **First order**. Double-click the ethyl acetate CH₂ row to resolve a quartet. Measure adjacent lines, about 7.1 Hz apart. ¹H also offers **Spin simulation**. Sites without a supported J value show only their centers.

Focus the plot. + and − zoom, ← and → pan, ↑ and ↓ scale 1D peaks, `[` and `]` switch views, Home resets. Click a table heading to sort. Enter focuses the current peak.

| Action | How |
| --- | --- |
| Zoom | Scroll at the pointer, drag a zoom box or click + and −. |
| Pan and height | Drag with Shift or the middle button. Alt-scroll scales 1D peaks. |
| Focus and reset | Double-click a row. Return with Previous view. Double-click the plot or choose Full spectrum to reset. |
| Peak labels | Click the tag icon in the toolbar. |
| Export | Use the table or TSV for data. SVG and the peak report retain marks until you switch back to box zoom. The report adds the structure and full peak table. |

<a id="guide-51"></a>

### 2D correlations

In the NMR window open **2D** at ① and choose the correlation type. The horizontal axis shows ¹H shifts. The vertical axis depends on the type. Both use ppm.

![① 2D　② HSQC　③ δ ¹H · δ ¹³C](figs/en/nmr-2d.webp)

| Type | When a candidate appears |
| --- | --- |
| HSQC | ¹H and ¹³C directly connected by one bond. |
| HMBC | ¹H and ¹³C two or three bonds apart. |
| COSY | Protons on neighboring heavy atoms, three bonds apart. |

For ethyl acetate in DMSO-d₆, choose HSQC. Select the row near 4.12 / 60.4 ppm in ③. The ethoxy CH₂ lights up on the left. Point at ② and compare other points. Drag a box to zoom both axes.

Candidate positions come from connectivity and predicted shifts. Point size carries no cross-peak intensity information.

<a id="guide-52"></a>

### Isotope pattern

In `spectra.chemdoc` choose **Analysis → Isotope pattern prediction…** and select the second molecule, 1,2-dibromobenzene.

![① Ion　② Resolving power　③ Minimum relative intensity　④ m/z](figs/en/ms.webp)

1. Set ① to `[M + H]⁺`, ② to 60000 and ③ to 0.5%. The three main peaks at *m/z* 234.8753, 236.8732, 238.8712 have intensities close to 1∶2∶1.
2. Read *m/z*, relative intensity and merged components in ④. The base peak is 100%. The monoisotopic *m/z* at the bottom can differ from the position of the strongest peak.
3. Increase resolving power and zoom in on nearby peaks to compare fine structure. Lower the threshold for weaker peaks. Restore the full spectrum, try another ion and export the peak report.

A structure with net charge is calculated as drawn. For neutral molecules choose an adduct, deprotonation or multiple charge. The prediction covers isotope distributions. Fragment ions are outside its scope. `[M − H]⁻` removes unlabelled H first, then explicit ¹H if needed. D and T are excluded.

<a id="guide-71"></a>

### Compare spectra and peak tables

![① Import spectra　② Absorption · Emission　③ Normalize · Export peak table](figs/en/measured-data.webp)

1. In **Measured spectra** of `synthetic-record.chemdoc`, select both simulated curves at ②. For your own sample, use ① to import absorption and emission separately. Use two TXT, CSV or TSV columns, wavelength in nm in ascending or descending order and intensity. Continuous JCAMP-DX spectra in nm are also supported. For a difference checkpoint error, compare the flagged line with the last value on the preceding line.
2. Normalization at ③ affects only the plot. Point at a curve to read the original intensity. Click the plot, then use ← → for samples and ↑ ↓ for spectra. Export raw values, peaks or SVG. The ZIP contains one two-column TSV per spectrum and a peak table.
3. Peaks are at 400 and 500 nm. FWHM values at zero baseline are 36 and 56 nm. Check the compound, batch and conditions match, then use **Add conditions from peaks**. The Stokes shift is 100 nm or 5000 cm⁻¹.

<a id="guide-72"></a>

### Check proton integrals and first-order splitting

![① First-order splitting　② δ · Integral · J　③ Simulate](figs/en/j-lines.webp)

1. In **NMR** of `synthetic-record.chemdoc`, check 400 MHz, DMSO-d₆ and the integral count of 8 / 8. Check the original spectrum for exchangeable protons or overlaps.
2. Expand ①. In ② enter shift in ppm, integral and J in Hz for each group. At 400 MHz, `7.91 2 8.8` gives a doublet separated by 0.022 ppm. Omit J for a singlet.

```
7.91 2 8.8
7.01 2 8.8
3.82 3
```

3. Try `7.20 2 8.4×2 1.2` alone. Expect six lines at ③. Export positions and relative areas as TSV. The model uses the supplied spin-½ couplings and omits second-order effects.

<a id="guide-84"></a>

### Spin simulation

![① Settings　② Splitting　③ CH₂　④ Export peak analysis…](figs/en/guide-spin.webp)

1. Open `spectra.chemdoc` and choose **Analysis → NMR prediction…**. For the ¹H spectrum of ethyl acetate, open ① and select **First order** in ②.
2. Double-click the CH₂ row at ③ to zoom into its quartet. Neighboring lines are about 7.1 Hz apart. Switch to **Spin simulation** to explore strong coupling.
3. The solver treats up to 7 protons per local network. Larger networks use a first-order approximation for known couplings. Use ④ to export the peak analysis with solvent and frequency.

<a id="guide-101"></a>

### Compare NMR spectra

![① Reference　② Atom　③ Solvent　④ Match　⑤ Export SVG…](figs/en/guide-signals.webp)

1. Open `series.chemdoc` and **Analysis → Compare NMR spectra**. Select the first structure in ①, C2 in ② and CDCl₃ in ③. Correct atom matches in ④. Both nuclei follow the same site.

2. Stack or overlay, drag to zoom and double-click to reset. Δδ uses unrounded shift centers. The second carbon row gives +0.03 ppm. Export SVG at ⑤ or use TSV to recalculate.

3. In a [single prediction](#guide-49), select a 1D site, enter **Peak assignment** and press Enter. Enable **Include assignments** in settings to include annotations.

## Solution properties and photophysics

<a id="guide-73"></a>

### Fit pKₐ from a titration and estimate log D

![① Fit pKₐ from titration data　② pH and signal　③ Fit pKₐ](figs/en/titration.webp)

1. Open **Analysis → Dissociation and partitioning**. Expand ① and use **Load data…** to load `simulated-titration.tsv`. At ② the first column is pH and the second is a signal linear in species fraction.
2. Check both plateaus and click ③. The simulated fit gives pKₐ 4.65. Choose **Use fitted value**, enter pH 4.65 and log P 2, and check for 50% neutral species and log D about 1.70.
3. The model assumes one equilibrium and only the neutral species enters the organic phase. For a base use the conjugate acid’s pKₐ. The structure estimate is neutral log P. Supply or fit pKₐ separately.

<a id="guide-85"></a>

### Emission and chromaticity

![① Emission and chromaticity　② Emission spectrum　③ Intensity scale　④ Calculate　⑤ SVG](figs/en/guide-emission.webp)

1. Open `synthetic-record.chemdoc` and choose **Analysis → Photophysics analysis…**. Select **Emission and chromaticity** in ① and click **Example**.
2. For your own spectrum, import or paste wavelength (nm) and intensity in two columns at ②. Pick energy or photon counts at ③, check the baseline and range, then click ④. If corrected values are negative, the area includes their sign and the centroid and chromaticity are omitted. Check the minimum and baseline.
3. At 2 nm spacing, the example has a peak at 526 nm, FWHM 86.9 nm, centroid 530.7 nm and integral 97.3. Choose CIE 1931 for a larger plot of (0.267, 0.552).
4. Hover for extra digits. Use ⑤ for SVG or choose TSV to retrieve values. You can add a measurement record from your own data. Built-in examples are for practice.

> [!TIP]
> You can also open **Compound records → Photophysics**. Check acquisition conditions and intensity units before using sample and reference measurements.

<a id="guide-86"></a>

### Lifetime fit

![① Decay curve　② Time unit　③ IRF　④ Calculate　⑤ SVG](figs/en/guide-decay.webp)

1. Choose **Compound records → Photophysics → Lifetime fit**. Paste increasing time and intensity in ①. At ②, select time units and either 1 to 3 components or automatic selection.
2. Set the fit range and background. If available, add an aligned IRF at ③ on the same uniform grid with the same number of points as the decay. Click ④.
3. Inspect residuals and standard errors. The example gives an amplitude-weighted lifetime τA of 2.37 ns and an intensity-weighted lifetime τI of 3.83 ns. Export a plot or data at ⑤. If a fitted Poisson background hits zero, SEs assume it stays fixed there. For a single exponential, the optional ΔD = 3.84 profile range checks sensitivity only. It is not a confidence interval.

<a id="guide-87"></a>

### Relative quantum yield

![① Sample　② Reference　③ n　④ Φref　⑤ Calculate](figs/en/guide-quantumyield.webp)

1. Choose **Compound records → Photophysics → Relative quantum yield**. Enter absorbance at excitation and corrected integrated photon counts for sample ① and reference ②. Match the acquisition conditions.
2. Enter both refractive indices at ③ and the reference yield in percent at ④. Use one point or at least three per set. Fitting an intercept requires at least three per set.
3. Click ⑤. For Φref = 55%, the example gives Φ = 46.59%. SE reflects slope uncertainty. Assess reference calibration and inner-filter effects separately. With a fixed intercept, negative R² means the fit predicts worse than the mean. Check the blank and intercept.

<a id="guide-88"></a>

### Stern–Volmer

![① Concentration and signal　② Concentration unit　③ Dynamic quenching　④ Calculate](figs/en/guide-quenching.webp)

1. Choose Stern–Volmer under **Compound records → Photophysics**. At ① enter quencher concentration and intensity or lifetime at three or more distinct concentrations, including zero.
2. Check the units and signal type in ②, then click ④. The fit uses I₀/I or τ₀/τ and reports KSV in M⁻¹. If R² is negative with a fixed intercept, check the blank and the linear concentration range.
3. For independently established dynamic quenching, enter the unquenched lifetime τ₀ (ns) at ③ and click ④ to obtain kq. Linearity alone cannot identify the mechanism.

<a id="guide-102"></a>

### Predict pKₐ, log S and isotope fine structure

![① From structure　② pH　③ Neutral fraction　④ Export data…](figs/en/guide-estimate.webp)

1. Import `O=C(O)c1ccccc1` with Ctrl+I and open **Analysis → Dissociation and partitioning**. For benzoic acid ① estimates pKₐ 3.7 and log S −1.3 with 90% prediction intervals.

2. Enter pH 3.75 in ② and read the neutral fraction in ③. Hover over pKₐ for the calculation value. Retyping overrides the estimate. Export at ④.

![① Resolving power　② Gaussian　③ Merged components　④ Export peak analysis…](figs/en/guide-profile.webp)

3. Import caffeine `Cn1cnc2c1c(=O)n(C)c(=O)n2C`. Open **Isotope pattern prediction**, select [M + H]⁺, set ① to 30000 and the threshold to 0.01%, and choose **Gaussian** at ②.

4. Double-click *m/z* 196.0901 at ③ to see four contributions. Switch to **Isotopologues** to separate them. Export the peak report at ④.

> [!NOTE]
> Open **Method and scope** to check the inputs and prediction domain. Keep predictions separate from measured data.

<a id="guide-103"></a>

### Assign spectra

![① Spectrum　② Type　③ Linked structure　④ Add to records](figs/en/guide-channels.webp)

1. In `synthetic-record.chemdoc` open **Compound records → Measured spectra**. Use the same new batch ID (e.g. Demo-B) and conditions for both curves. Click **Import spectra…** and select `simulated-abs.tsv` and `simulated-em.tsv` together.

2. Tick ①, check absorption and emission in ② and choose the same structure in ③. After ④ check both traces and use **Add conditions from peaks** for the Stokes shift. Check only emission for CIE 1931. Click **Apply** to save links. Review filenames and experiment fields before sharing. [Spectral units](#guide-118)

<a id="guide-118"></a>

### Check emission intensity units

![① Data and original unit　② Intensity scale](figs/en/guide-q-units.webp)

1. Select emission in Photophysics analysis. For this exercise, replace Intensity in the simulated `simulated-em.tsv` with `Emission (photons/s/nm)`. Paste into ①.

2. Check Photons in ②. W/nm denotes spectral power. For counts or a.u., check instrument settings. A manual choice keeps the original unit visible.

3. For CIE 1931, photon spectra are converted using photon energy. The archive treats 560 mAU and 0.56 AU as equal absorbances. Check original values and units in the TSV export.

## 3D conformers and computational chemistry

<a id="guide-74"></a>

### Inspect and measure 3D conformers

![① 3D coordinates from file　② Conformer · Display](figs/en/conformer.webp)

1. Choose **Analysis → 3D conformers → Open 3D file…** and load `lactic-acid-3d.sdf`. Viewing stored coordinates needs no add-on and leaves the 2D drawing unchanged.
2. Drag in ① to rotate, scroll to zoom and press Home to reset. Pick 2, 3 or 4 atoms in order for a distance, angle or dihedral. Switch conformers or display style at ②.
3. To generate conformers from 2D, place the matching `OpenDraw-3D` folder beside `OpenDraw.exe`. Specify stereochemistry first. ETKDGv3 conformers undergo force-field optimization. Compare ΔE only within the same run. If R/S or E/Z is unspecified, candidates may be different stereoisomers. The 3D window hides force-field ΔE and disables candidate export.

<a id="guide-117"></a>

### Recover original 3D coordinates

![① Original 3D MOL　② Mark as reviewed](figs/en/guide-q-3d.webp)

1. Open `lactic-acid-3d.sdf`. Check wedges, double bonds and stereo groups in Import review under Structure. The canvas shows a 2D projection.

2. When a 3D copy is available, ① exports its original connection table and coordinates with a new header and no SD fields. Keep the source. Canvas edits leave the copy unchanged.

3. ② updates the review status only. The AND group here leaves the absolute configuration ambiguous. You can remove the copy before sharing.

<a id="guide-83"></a>

### Molecular orbitals

![① Gas phase　② HOMO　③ Orbital energies　④ Export…](figs/en/guide-orbital.webp)

1. Use the edition with `OpenDraw-3D` and `OpenDraw-xTB`. Open `dimethyl-ndi.chemdoc` and choose Analysis → Molecular orbitals. Keep ① and click Calculate.
2. This GFN2-xTB single point uses a force-field geometry. Expect HOMO ≈ −11.49 eV, LUMO ≈ −9.59 eV and a gap of 1.90 eV. The colors show the two orbital phases.
3. Choose an orbital at ②. Drag or scroll to rotate or zoom both views. Expand ③ to check occupations. Recalculate after changing the conformer or ALPB medium.
4. Select PNG, TSV, CUBE, XYZ or an input deck at ④. Use Import files… to check orbital energies from one step of a Gaussian or ORCA log.

> [!NOTE]
> Orbital energies depend on geometry, method and environment. A HOMO–LUMO gap alone does not give the optical gap.

[SOMO](#guide-106)　[ESP](#guide-107)　[CUBE / Molden](#guide-108)　[XYZ](#guide-109)　[ALPB](#guide-110)　[ODMO](#guide-112)

<a id="guide-111"></a>

### Single point or geometry optimization

![① Job　② Calculation options　③ Change in gap](figs/en/guide-q-task.webp)

1. Use Ctrl+I to import `O`. In Molecular orbitals, use ① to choose a single point to keep the 3D coordinates fixed or an optimization to let them relax. Both return orbitals for the final geometry.

2. Enable Sample electrostatic potential in ② and optimize in the gas phase. In ③ the gap for water changes from 14.16 to 14.39 eV. Confirm a minimum with a frequency calculation.

![① Orbital replay　② Orbital grid　③ Input file](figs/en/guide-q-formats.webp)

3. Open the list and select ① to redraw later or ② for a CUBE grid of the selected orbital. Choose a format, then click Export. Esc closes the list.

4. ③ writes a gas-phase input file. Run it separately in Gaussian or ORCA.

<a id="guide-104"></a>

### Gaussian and ORCA

![① Computational chemistry　② Import…　③ Structure preview　④ Job　⑤ Export…](figs/en/guide-external.webp)

1. Import `O` with Ctrl+I. In **Analysis → Compound records**, choose ①. Save these coordinates (Å) as `water.xyz`. Import at ② and check ③.

```
3
H2O
O 0 0 0
H 0.964 0 0
H -0.24 0.92 0
```

2. At ④ choose optimization, PBE0, def2-TZVP, q = 0 and multiplicity 1. At ⑤ export Gaussian GJF or ORCA INP. For vertical TD-DFT or TDA, set a gas-phase closed-shell singlet and a state count.
3. Run a separate installation of the selected program. Import the full, normally terminated `.log` or `.out` at ②. Check geometry, charge, total spin and available HOMO / LUMO, SOMO or α / β levels against the cited lines. **Add to records**, **Apply** and save.
4. For ΔE (current − reference), select a reference with the same structure and settings. ΔG also needs converged gas-phase optimizations, all positive vibrational frequencies and matching thermal models, temperature and pressure. Export CSV / TSV at ⑤. [Orbital plots](#guide-83)

> [!WARNING]
> Records save a summary. Keep the log. Coordinates alone carry no energy. Check modes before assigning a minimum. Recalculate after structural changes. Older readers may reject new fields.

<a id="guide-112"></a>

### Redraw orbitals from a record

![① Check ODMO…　② Redraw orbitals](figs/en/guide-q-replay.webp)

1. Run a gas-phase single point on `CCO`. Before closing, [export ODMO](#guide-111), click Add to records and save the drawing.

2. Select the entry in Compound records → Computational chemistry. Use ① to match the `.odmo` file. Click ② to restore the view and orbitals without recalculating. A mismatch leaves the record intact.

3. You can also import the file directly in the orbital window. SHA-256 checks content. Verify the source separately. Review the coordinates and coefficients before sharing.

<a id="guide-106"></a>

### Radicals and spin

![① Spin-polarized single point　② Multiplicity　③ Spin channel　④ Display and export](figs/en/guide-mo-spin.webp)

1. Import `[CH3]` with Ctrl+I. In Analysis → Molecular orbitals choose ① spGFN2-xTB. The methyl radical is a doublet. Check ② 2S + 1 = 2 and calculate.
2. Switch between α and β at ③ to inspect occupations and energies. Expand ④ and choose Spin density on the left to see the difference between the two electron densities.
3. Standard GFN2-xTB uses shared spatial orbitals. The SOMO label requires single occupation. For fractional occupations check the numerical values.

> [!WARNING]
> Spin polarization here is limited to gas-phase single points. Multiple radical sites can couple to different total spins. Check the state. The local 2S + 1 = 1 model pairs electrons and cannot represent an open-shell singlet.

<a id="guide-107"></a>

### Optimization and electrostatic potential

![① Optimization　② Calculation options　③ Sample electrostatic potential　④ Atomic charges and dipole](figs/en/guide-mo-esp.webp)

1. Import `O` with Ctrl+I. Choose ① in Analysis → Molecular orbitals. Keep Gas phase and 2S + 1 = 1. Expand ②, select Sample electrostatic potential and calculate.
2. At ③, xTB samples the van der Waals surface. Red is negative, blue positive. Under Display and export, select Atoms and bonds on the left. Enable Charge labels and Dipole direction.
3. At ④ check coordinates (Å), partial charges (e) and dipole (D). The arrow points from negative to positive. TSV includes both geometries. XYZ saves the optimized one.

> [!NOTE]
> Use a frequency calculation to check for a minimum. Partial charges depend on the method. The dipole of a charged system also depends on the choice of origin.

<a id="guide-108"></a>

### Read CUBE and Molden files

![① Coordinate units　② Data type　③ Isovalue　④ Export PNG](figs/en/guide-mo-file.webp)

1. In the previous example, export the LUMO on the right as CUBE. In Molecular orbitals, use Import files… to open the saved `.cube`.
2. At ① check whether the grid vectors and origin use bohr or Å. Set ② to ψ · MO and adjust ③. Only label a field as density, potential or NTO when the source identifies it as such.
3. Save the image at ④. For a `.molden` file, select an orbital and check spin, energy and occupation. Only a subset of basis representations is supported. When Ene contains occupations or is ambiguous, the raw values appear without an eV label.

> [!NOTE]
> This read-only preview leaves the drawing and records intact. Labels do not convert values. Bonds are inferred from distances. If the surface hits an edge, extend the source grid.

<a id="guide-109"></a>

### Preview a metal complex from coordinates

![① Import files…　② Multiplicity　③ Net charge　④ Calculate](figs/en/guide-mo-metal.webp)

1. Save these illustrative coordinates (Å) as `cucl4.xyz`. Choose Analysis → Molecular orbitals and open the file with ①.

```
5
CuCl4 demo
Cu 0 0 0
Cl 1.3 1.3 1.3
Cl 1.3 -1.3 -1.3
Cl -1.3 1.3 -1.3
Cl -1.3 -1.3 1.3
```

2. Set ② 2S + 1 = 2 and ③ q = −2. Check coordinates, coordination, oxidation state and spin. Tick both boxes and click ④. You can also read 3D MOL or SDF files with all hydrogens.

> [!WARNING]
> Metal previews are gas-phase single points for supported mononuclear systems. This idealized geometry cannot establish a stable structure or the ground-state spin.

<a id="guide-110"></a>

### Compare conformers and media

![① Structure and conformer　② Medium　③ Export table　④ Energy level comparison](figs/en/guide-mo-series.webp)

1. Import `CCO` with Ctrl+I and choose Analysis → Molecular orbitals. In Calculation options choose All media and run a single point.
2. Use ① and ② to check one ethanol geometry in the gas phase and six ALPB solvents. Export TSV at ③ or expand ④ to compare orbital energies (eV). Total energies use Eₕ. The table holds up to 48 rows. The chart shows the last 12. The table keeps α and β together. Canceling skips the entire new batch.
3. Under All conformers, numbers follow the initial force-field energies. For PNG, select one panel and a transparent background under Display and export.

> [!NOTE]
> The window can reuse matching results. Export what you need before closing it. Check method, charge, spin and geometry before comparing values.

<a id="guide-113"></a>

### Level distribution and fragment charges

![① Gaussian width　② Export　③ Adjacent gaps](figs/en/guide-q-levels.webp)

1. Open `dimethyl-ndi.chemdoc` and run a [gas-phase single point](#guide-83). Under Calculation analysis → Level distribution, set ① to σ = 0.15 eV. Weight by orbital count or occupation.

2. Use ② to export TSV or SVG. The HOMO–LUMO gap at ③ is 1.8973 eV. Broadening only affects the curve. The Gaussian integral over the visible range can differ slightly from the trapezoidal sum of exported samples.

3. In Fragment charges, enter `1, 2, 4-6` to sum partial charges for those atoms. Formal charges are listed separately.

<a id="guide-114"></a>

### Compare geometry and bond orders

![① Aligned RMSD　② Atom indices　③ Wiberg bond order](figs/en/guide-q-geometry.webp)

1. After [optimizing water](#guide-111), open Geometry and bond orders. The root mean square displacement in ① excludes rigid translation and rotation.

2. Enter `2, 1, 3` in ②. The H–O–H angle changes from 104.0° to 107.3°. Two indices give a distance and four give a dihedral.

3. The O–H WBO in ③ is 0.920. Unreported pairs are blank. With potential sampling enabled, Electrostatic potential shows quantiles over surface samples.

<a id="guide-115"></a>

### Inspect orbital profiles

![① Colocalization　② Plane　③ Atom pair](figs/en/guide-q-profile.webp)

1. Use the HOMO and LUMO from the [level distribution example](#guide-113). In Orbital profiles, ① is about 0.54. This measures spatial coincidence of orbital densities. It cannot predict transition intensity.

2. In ② choose XY, XZ or YZ and drag the slider. Enter `1, 2` in ③ to sample density between the nuclei. Export data as TSV or the curve as SVG.

3. Adjacent levels within 0.001 eV are treated as a group. Densities are summed for complete groups only. Keep the grid spacing fixed for comparisons.

<a id="guide-116"></a>

### Compare fragment charges across conformers

![① Export TSV　② Fragment indices　③ Charge change](figs/en/guide-q-fragment.webp)

1. Use Ctrl+I to import `CCCCCC`. Under Calculation options, choose All conformers and calculate. Use the first row as reference. Switch from Group by element to Fragment charges.

2. Enter `2, 3` in ②. Conformers with the same source and atom order share indices. For separate records, map atoms in the reference element and isotope order. Blank rows are skipped.

3. Read Δq in ③ and save with ①. Compare only compatible conditions. Total energy differences also require the same molecule.

## Export, Office, and MCP

<a id="guide-34"></a>

### Export artwork

![① Format　② Scope　③ Resolution　④ Background　⑤ Output width　⑥ Export](figs/en/export.webp)

Output width starts at actual size. Choose a column width from the document style or enter 0.1–200 cm including margins. PNG, TIFF, PDF, SVG and EMF scale proportionally. Check the smallest type, including subscripts and superscripts, and the thinnest stroke before export. The drawing stays unchanged. Resolution changes only the bitmap pixel count. Expand **Figure check** to set the journal’s minimum type size and stroke width. Scripts are listed separately. **Locate** returns to the drawing. **Grayscale preview** affects only the preview.

1. Press `Esc` to clear the selection or choose **Entire canvas**. For a partial figure, enclose all wanted atoms, text and arrows, including those in other molecules or records.
2. `Ctrl+E` / **File → Export…** defaults to **Selection only** when selected, otherwise the whole canvas. Check format, scope and preview. Format, resolution, background and SDF grouping are remembered after export.
3. Check cm and column width, final pixels and dpi for PNG/TIFF, record and line counts and loss notices for structures. Click **Export…**, choose the path and name, then check in the receiving app.

| Format | Use | Options and limits |
| --- | --- | --- |
| PNG `.png` | Journals | 150, 300, 600 (default) or 1200 dpi. Transparent or white. Above 12,000 px per side, effective dpi drops. |
| TIFF `.tif` | TIFF required | White only. PNG limits. Lossless LZW with dpi stored. |
| PDF `.pdf` | Print | One page at output size, embedded fonts, selectable text. Missing glyphs become images with a notice. |
| EMF `.emf` | Office | Scalable physical size. For double-click editing in Word or PowerPoint for Windows use `Ctrl+J`, see [Edit in Word or PowerPoint](#guide-37). |
| SVG `.svg` | Layout | Choose a transparent or white background. Use **SVG text** to retain or replace fonts. Leave **Outline text** off to edit type in Illustrator or Inkscape. Outlines preserve glyph shapes but cannot be edited as text. |
| CDXML `.cdxml`, CDX `.cdx` | ChemDraw | Exchange structures, styles, colors, brackets and graphics. CDX is binary. Prefer CDXML for radicals or atom lists. See [Open and inspect ChemDraw files](#guide-58). Check arrows, text and bonds. Double bonds of unspecified geometry in conjugated macrocycles may appear crossed. |

**Example.** Open `figure-text.chemdoc`. Export the entire canvas as white SVG. Check arrows, conditions, yields and superscript ¹³C. For PNG use 600 dpi and verify actual dpi. Unrounded dimensions can differ by 1 px from a calculation using preview cm. Reduce scope or use vectors if limited. The grid is excluded.

`Ctrl+P` prints. The drawing is placed at its real size in the middle of an A4 page and reduced only when it does not fit. Choose paper, orientation and scale in the dialog. Check the preview in **File → Print…** before printing.

<a id="guide-35"></a>

### Exchange structures

![① Format　② Record grouping　③ MOL](figs/en/sdf.webp)

![① SDF　② Record grouping　③ MOL](figs/en/sdfSplit.webp)

**Two ways to export a salt.** Select `Salt-01` from [Salts and grouping](#guide-32). Export both SDF variants and reopen them. **By record** gives 1 entry with Na⁺, Cl⁻, name and batch. **By connected component** gives 2 entries with `Batch` but no salt name or identity fields such as CAS. The original remains unchanged.

| Format | Use | Options and limits |
| --- | --- | --- |
| MOL `.mol` | 2D structures | **MOL version → Auto / V2000 / V3000**. One table for all fragments. A single complete record can supply the first-line name. No custom fields, text or arrows. |
| SDF `.sdf` | Libraries and fields | **MOL version + Record grouping**. Keep grouped salts or mixtures intact or split connected units. No text or arrows. |
| SMILES `.smi` | Batches | One line per record, optional name. No other fields, layout or coordinates. |

**Four checks before exchange**

- Use V3000 for dative bonds, certain stereogroups, out-of-range coordinates or more than 999 atoms or bonds after expanding abbreviations and required H. If V2000 disables export, read the preview. **Auto** chooses per record.
- MOL/SDF reduces bold, parallel-hashed and dashed bonds to plain singles. Wedges and wavy bonds can survive. Include the native drawing to preserve styles.
- For geometry or cocrystal declarations use complete SDF records. Fragment export may lose names and IDs or be blocked. With **Export stereochemistry**, check the original and **Cancel** if unsure.
- Outdated lookup names and tracked identifiers are excluded. For canvas names use **Outdated names → Regenerate** and check, or choose **Exclude outdated names / Include outdated names** once. Select auto names with the whole structure. Arrows include attached conditions.

<a id="guide-36"></a>

### Clipboard

![① Image　② Other formats](figs/en/quick.webp)

Return focus to the canvas. In text and data fields, clipboard commands usually edit that text. Canvas copying uses the selection. Without one, `Ctrl+C` and `Ctrl+J` use the entire drawing.

The arrow beside **Copy image → Image / Editable object** copies immediately and sets the main button’s default. **Other formats** copies text formats. The shortcuts stay fixed. A page-only copy works only there. Retry the system clipboard before pasting elsewhere.

| Goal | Action |
| --- | --- |
| Static Office image | `Ctrl+C` / **Edit → Copy image**. Windows can offer EMF and PNG together. The receiving app chooses. |
| Copy in OpenDraw | `Ctrl+C`, switch pages, point at the destination and press `Ctrl+V`. Internal structure data takes priority, scales to target bond length and lands selected in nearby free space. A whole record gets its own copy. |
| Analog on this page | Select the whole parent and press `Ctrl+D` (**Duplicate selection**). Manual text is copied. Automatic IDs stay with the original. |
| Move | `Ctrl+X`, then `Ctrl+V`. To keep links intact, drag or use the arrow keys. A failed cut or a change to the drawing or selection keeps the original. With no selection `Ctrl+X` only copies the drawing. |
| From another app | Copy a ChemDraw drawing or raw SMILES, InChI, MOL, SDF, RXN, CDXML. Press `Ctrl+V` on the canvas. A bitmap alone cannot restore chemistry. `Ctrl+Shift+V` flips vertically. |
| → ChemDraw | `Ctrl+C` includes an editable ChemDraw format. For text-only targets use **Edit → Copy as → CDXML text (ChemDraw)**. |
| Plain text | Select only text, right-click **Copy text**. For chemistry use **Edit → Copy as → SMILES / MOL text / InChI / InChIKey**. **SVG code** needs atoms in the selection or canvas. |

Copied SMILES joins fragments with dots on one line. Export `.smi` for named lines by record. Dative bonds, relative configurations or groups without definitions may preclude standard identifiers. Use the native drawing or suitable MOL/SDF as prompted.

<a id="guide-37"></a>

### Edit in Word or PowerPoint

![① Enable　② Full diagnostics](figs/en/office.webp)

1. Run OpenDraw for Windows from a permanent folder in your usual account. Open **File → Preferences… → Word / PPT double-click editing…**, click **Enable** and check the path and launch result. **Use this version** also redirects older embedded objects. The first `Ctrl+J` offers **Enable and copy / Copy image only**.
2. Select structures and text, use `Ctrl+J` / **Edit → Copy editable object** and paste with `Ctrl+V` in desktop Word or PowerPoint for Windows. To start blank, look for `OpenDraw 结构式` under Insert → Object in Office.
3. Double-click the object. Check the target document name at the top of OpenDraw. Only that object is editable. Tabs and new/open commands are unavailable. Dropped structure files are added to the object.
4. Make a visible change. **Update document** or `Ctrl+S` writes back immediately. Closing normally or using **Close and update document** also updates Office. To keep a separate `.chemdoc` use **File → Save a copy as a file…** / `Ctrl+Shift+S`.
5. Check the change in Office, save the `.docx` or `.pptx`, reopen it and test double-clicking again before delivery. Recipients also need a working OpenDraw association to edit.

**Discard changes and close** keeps the last write-back, including earlier `Ctrl+S` changes. If source data cannot be read, the link breaks or write-back fails, save a separate copy first. Check the Office document before embedding again.

<a id="guide-38"></a>

### Office diagnostics

| Symptom | First checks |
| --- | --- |
| Office treats it as a picture | Copy again with `Ctrl+J` from the original, avoiding **Copy image only**, then paste. Enabling an association cannot convert a pasted PNG, EMF or SVG. |
| An old version opens | After moving or upgrading, check settings, launch test and **Details** in **File → Preferences… → Word / PPT double-click editing…**. If necessary, close Office, start the intended copy from Explorer and choose **Use this version / Re-enable**. |
| Inferred only, 32-bit Office points elsewhere or launch fails | Note the message. Paste a test structure into a blank Office document and double-click before running full diagnostics. |
| Still opens after disabling | After **Disable**, Windows may fall back to the machine-wide association. Check its scope. **Remove for all users…** needs administrator rights and affects others. |

A standard account usually suffices. When elevated, read the warning first. Enabling may change both user and machine associations. Use `Ctrl+C` for a static picture.

#### Full diagnostics…

> [!WARNING]
> **Save your work and any clipboard content you need.** Diagnostics replace the clipboard with a test structure and register this version instead of the previous one. PowerPoint briefly opens a test window. To inspect only paths and status, stay in **File → Preferences… → Word / PPT double-click editing…**.

1. Open **Help → Word / PPT diagnostics…** in a regular window or **Full diagnostics…** in settings. Read the impact notice, then click **Start diagnostics**.
2. Check paste, insert, double-click, write-back, save and reopen. Use **Continue in background** and return through Help. Closing progress does not stop the test. Use **Stop** and wait for cleanup.
3. Distinguish **Pass / Fail / Unconfirmed / Not run**. **Inferred / Reference** are not measured passes. **Copy results · Open report folder · Run again**. Shared reports exclude temporary Office documents and detailed local logs.

<a id="guide-39"></a>

### Connect an MCP client

Fully extract the Windows x64 MCP package to a permanent folder. OpenDraw can stay closed. From the folder containing `runtime` and `mcp`, run this in PowerShell.

```powershell
.\runtime\node.exe .\mcp\config.mjs
```

This only prints local settings. Merge `opendraw` into the client’s `mcpServers` without removing other services. The command and argument use `runtime\node.exe` → `mcp\server.mjs`. After moving, regenerate both paths. Redact local names and paths before sharing.

Alternatively, with Codex CLI installed, register from the same directory instead of merging manually.

```powershell
codex mcp add opendraw -- (Resolve-Path .\runtime\node.exe).Path (Resolve-Path .\mcp\server.mjs).Path
```

Reload the service and check the nine tools below. Copy names from the app or offline reader. Ask OpenDraw to name CCO and then analyze its formula and mass. Both calls accept `{"format":"smiles","structure":"CCO"}`.

| Tool | Input and result |
| --- | --- |
| `opendraw_name_structure` | One name request. Default `mode` = `systematic`, or `biochemical`. CCO → 乙醇 / ethanol · `ruleVersion` = 22. |
| `opendraw_structure_from_name` | Use `{"name":"(S)-2-羟基丙酸"}` to build a structure offline. The tool returns `mol` for most structures and `sdf` for those requiring an η⁵ or coordination geometry declaration. |
| `opendraw_analyze_structure` | CCO formula, charge, average molar mass and monoisotopic mass — `C2H6O` · 0 · 46.069 g·mol⁻¹ · ≈46.041865 Da. SMILES / InChI / InChIKey. `null` → `warnings`. Ion *m/z* also accounts for charge and electron mass. |
| `opendraw_create_document` | Pass `"output":"chemdoc"`. Save `structuredContent.chemdoc` verbatim as UTF-8 in `.chemdoc`. Open with `Ctrl+O`. |
| `opendraw_name_batch` | 1–16 `records`, mode per item. Returns totals and `rows` in input order. See [Batch naming](#guide-40). |
| `opendraw_structures_from_names` | Pass Chinese or English `names` to obtain structures in the same order. |
| `opendraw_analyze_batch` | Choose `tasks` for a batch of `records`, including properties, HRMS and predicted shifts. |
| `opendraw_spectra_batch` | Supply `emission` and optionally `absorption` to obtain integrals, CIE 1931 coordinates and peaks. |
| `opendraw_reactions_batch` | Check each `rsmi` or `rxn` step and compare mapped atoms. |

<a id="guide-40"></a>

### Batch naming

Send these arguments to `opendraw_name_batch`.

```json
{
  "records": [
    {"format":"smiles","structure":"Cl[Mg]c1ccccc1"},
    {"format":"smiles","structure":"NCC(=O)NCC(=O)O","mode":"biochemical"},
    {"format":"smiles","structure":"C.Cl"}
  ]
}
```

Expect `structuredContent` → `total` 3, `succeeded` 2, `failed` 1. Row 1 is phenylmagnesium chloride, row 2 glycylglycine. Row 3 has `ok` = `false` because no basic nitrogen was identified for salt formation. `index` starts at 1. One language suffices for success. Check `names.zh`, `names.en`, `reasons`, `warnings` individually before citing.

**Input limits and troubleshooting**

- Supply raw text in `structure`. For `smiles` use one line without name, spaces or CXSMILES extensions. For `mol` supply one complete connection table through `M  END`. For `sdf` supply one record through `$$$$`, blank lines between data fields. Split additional records into separate array items.
- Each item allows 256 atoms, 512 bonds and 4,096 SMILES characters. Both one MOL/SDF and all structure text in a batch are limited to 131,072 UTF-16 code units. Parse or naming failures can be per row. Invalid parameters, batch overflow, cancellation and timeout affect the whole call.
- Each service runs up to 2 jobs, 8 including queued jobs, with 15 s per job including the wait. Each UTF-8 JSON request or reply may use up to 2 MiB. Retry later if full. Reduce the batch after a timeout or size error. For missing tools check MCP extraction and both absolute paths.
- The service processes client input in local memory over stdio. It listens on no network port and neither reads the canvas, clipboard or paths nor saves files automatically. With a cloud model, client settings govern transmission and retention of structures, SDF fields and results.

With Python 3.10 or later, run `python -B python/example.py` from the MCP package root. Inspect `ok`, `partial` and any `errors` for each row. Use `app.document_text("CCO")` for native text. If a batch fails, `OpenDrawBatchError.completed` keeps the rows already returned.

<a id="guide-68"></a>

### Export areas and batch export

![① Add selection　② File name　③ Export ZIP　④ Apply](figs/en/batch-pictures.webp)

1. Select one text object or arrow and open **Edit → Format painter**. Choose **Copy formatting**, select targets or use **Select similar objects**, then choose **Apply formatting**.
2. Select a molecule in `series.chemdoc`. In **File → Export areas and batch export**, add it with ①. Name ② `Figure 1` and choose PNG, 4.2 cm and 600 dpi. Use [figure checks](#guide-34) to review font size and line weight at output size.
3. Use ③ for a ZIP of figures and a manifest. To retain the areas, also click ④ and save the `.chemdoc`. Areas follow objects. Redefine an area if you delete its objects.

<a id="guide-69"></a>

### Save, restore and share copies

![① Save snapshot　② Current document only　③ Open as copy](figs/en/snapshot.webp)

1. Open **File → History and recovery → Local history**. Enter `Scheme A` at ① and save a snapshot. Select a row in ② to preview it. Use ③ to open a new tab. Manual snapshots include experimental records and remain until deleted. Automatic snapshots, if enabled, keep the last 10 per document.
2. Keep the full `.chemdoc`. Check the omissions before using **Save compatible copy**. Older builds may not open the original. After a CDX or CDXML import, read the import report and check atom pairs.
3. On Windows, Ctrl+C copies an image and Ctrl+J copies an editable Word / PPT object. Review the included fields. The object excludes experimental records, spectra and local history.

<a id="guide-82"></a>

### Compare after reopening

![① Format　② Compare after reopening　③ Export…](figs/en/guide-readback.webp)

1. Open `aspirin.chemdoc`, press `Ctrl+E` and choose CDXML in ①. The same check is available for CDX, MOL, SDF, RXN and SMILES.
2. Expand ② to compare the original with the structure OpenDraw reads back. Aspirin has 13 heavy atoms and 13 bonds. Review stereochemistry, groups and record fields where listed.
3. If a row differs, review the format and scope before clicking ③. Keep the `.chemdoc` original and check the layout in the receiving application.

**CDX / CDXML** A single condition on either side stays editable with the arrow if explicitly linked, nearby and centered. Multiple or ambiguous labels stay in place. On export, use **Compare after reopening** to check conditions, text styles and crossing order. Keep stoichiometry values and reagent plans in `.chemdoc`.

<a id="guide-105"></a>

### Save compatible copy

![① 1.0.43　② Save a copy](figs/en/guide-compat.webp)

1. Check the build and **Minimum reader** under **Help → About OpenDraw**. Builds can differ within 1.0.44. Check the program launched by double-click in **Word / PPT diagnostics…**.

2. Open `reaction-worksheet.chemdoc` and keep the original. Use **File → Save compatible copy**. Read the omissions, check ① then click ②. The 1.0.43 copy fixes condition labels in place. Stoichiometry and atom maps remain in the original. Reopen the copy with the receiving version. Drawings with a 3D copy, spectral units or extended calculation fields require a compatible build such as 2.0.0 16C. Use 16D for charged element lists or automatic ring alignment after edits.

The compatible copy omits the experimental records. To keep [calculations for an earlier structure](#guide-104), retain the original and open it with OpenDraw 2.0.0 or later.

## Shortcuts and help

<a id="guide-41"></a>

### Help and feedback

![① Find a command　② Illustrated manual　③ Word / PPT diagnostics](figs/en/help.webp)

Choose ① **Find a command…** or press `Ctrl+Shift+P`. Search by command, tool or shortcut. Try `B` for the benzene tool or `Br` for bromine. Use ↑ and ↓ to choose, `Enter` to run or `Esc` to exit.

**Help → Shortcuts and controls** (`F1`) lists gestures and lets you customize atom keys. Check the version and notices in **About OpenDraw → Third-party licenses**. Copy `OpenDraw-Manual.html` to another computer and double-click to read offline.

#### Quick reference

| Task | Shortcut |
| --- | --- |
| Tabs | `Ctrl+N` New · `Ctrl+O` Open… · `Ctrl+S` Save · `Ctrl+Shift+S` Save as… · `Ctrl+W` Close tab · `Ctrl+Shift+L` Find an open file |
| View | `Ctrl+,` Preferences · `Ctrl+Shift+D` Structure perspective · `Ctrl+Shift+P` Find a command |
| Files and search | `Ctrl+I` Import · `Ctrl+Shift+N` Find structure by name… · `Ctrl+Shift+F` Substructure search… · `Ctrl+E` Export… · `Ctrl+P` Print… |
| Edit | `V` Select · `Ctrl+A` Select all · `Ctrl+D` Duplicate selection · `Ctrl+X` Cut · `Ctrl+V` Paste · `Ctrl+Z` Undo · `Ctrl+Y` Redo |
| Office | `Ctrl+C` Copy image · `Ctrl+J` Copy editable object |
| Structure | `Ctrl+K` Naming workspace · `Ctrl+Shift+K` Clean up structure · `Ctrl+Shift+X` Reaction or route |
| Group | `Ctrl+G` Group · `Ctrl+Shift+G` Ungroup · `Ctrl+←/↑/→/↓` Add an arrow and copy the structure |
| View | `Ctrl+0` Fit to window · `Ctrl+1` Actual size (100%) · `Ctrl+2` Zoom to selection · `Ctrl+3` Box zoom · `Ctrl+4` Previous view · Space + drag to pan |
| Text | `T` Text · `Ctrl+Enter` Done · `Esc` Cancel · `Ctrl+H` Find and replace text · `Ctrl+Z` Undo the batch |

#### Report a problem

Reproduce with a bundled example or a minimal drawing. Copy any internal error from **Help → Error log…**. Logs stay local and are never sent automatically. Include version, steps, expected and actual results. For naming, add structure, language, system and message. Before posting to GitHub Issues, remove usernames, paths, unpublished structures, record fields and personal details from reports.
