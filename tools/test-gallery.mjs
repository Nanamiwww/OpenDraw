import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Doc } from '../frontend/dist/js/model.js';
import { namingGroups, namingInputGroup } from '../frontend/dist/js/namer.js';
import { namePreparedStructure } from '../frontend/dist/js/naming.js';
import { biochemicalName } from '../frontend/dist/js/naming-biochemical.js';
import { callTool } from '../mcp/chemistry.mjs';

const sections = ['materials', 'isotopes', 'reagents', 'coord', 'nucleotide', 'peptide'];
const perSection = 4;
const read = file => readFileSync(new URL('../examples/naming/' + file, import.meta.url), 'utf8');

// Only numbered rows contain reference names. Other tables and headings may be bilingual.
function readNames(markdown) {
  const rows = [];
  for (const [index, line] of markdown.split(/\r?\n/).entries()) {
    if (!/^\s*\|\s*\d+\s*\|/.test(line)) continue;
    const where = `examples/naming/README.md:${index + 1}`;
    const cells = line.trim().split('|').map(cell => cell.trim());
    assert.ok(cells.length === 5 && cells.at(-1) === '' && cells[2] && cells[3],
      `${where}: expected | number | Chinese name | English name |`);
    const [, number, zh, en] = cells;
    const expected = rows.length % perSection + 1;
    assert.equal(number, String(expected), `${where}: expected row ${expected}, got ${number}`);
    rows.push({ zh, en, where });
  }
  assert.equal(rows.length, sections.length * perSection,
    `README.md: expected ${sections.length} groups of ${perSection} numbered rows, found ${rows.length} rows`);
  return rows;
}

function checkDocument(key, references, biochemical = false) {
  const file = key + '.chemdoc';
  const doc = Doc.fromJSON(JSON.parse(read(file)));
  const groups = namingGroups(doc, [...doc.atoms.keys()]);
  assert.equal(groups.length, references.length,
    `${file}: expected ${references.length} naming groups, found ${groups.length}`);
  for (const [i, group] of groups.entries()) {
    const ref = references[i];
    const label = `${file} #${i + 1}` + (ref.where ? ` (${ref.where})` : '');
    const input = namingInputGroup(doc, group, { biochemical });
    const bio = biochemical ? biochemicalName(input) : null;
    for (const lang of ['zh', 'en']) {
      const result = biochemical ? bio : namePreparedStructure(input, lang);
      const actual = biochemical ? result?.[lang] : result?.name;
      assert.ok(actual && (biochemical || result.ok),
        `${label} [${lang}]: ${result?.reason || 'no name generated'}`);
      assert.equal(actual, ref[lang],
        `${label} [${lang}]\nExpected: ${ref[lang]}\nGenerated: ${actual}`);
    }
  }
}

// Initialize the bundled RDKit runtime through the same entry point as the MCP tests.
await callTool('opendraw_name_structure', { format: 'smiles', structure: 'CCO' });
const rows = readNames(read('README.md'));
for (const [i, key] of sections.entries()) {
  const start = i * perSection;
  checkDocument(key, rows.slice(start, start + perSection), key === 'nucleotide' || key === 'peptide');
}

// The showcase uses systematic names for all three structures, including ATP.
const showcase = [
  {
    zh: '10-苯基-2,7-二(4,4,5,5-四甲基-1,3,2-二氧杂硼杂环戊烷-2-基)-10H-螺[吖啶-9,9′-芴]',
    en: '10-phenyl-2,7-bis(4,4,5,5-tetramethyl-1,3,2-dioxaborolan-2-yl)-10H-spiro[acridine-9,9′-fluorene]',
  },
  {
    zh: '氯化二(2,2′:6′,2″-三联吡啶-κ³N,N′,N″)合铁(II)',
    en: 'bis(2,2′:6′,2″-terpyridine-κ³N,N′,N″)iron(II) dichloride',
  },
  {
    zh: '三磷酸四氢-O⁵-{[(2R,3S,4R,5R)-5-(6-氨基-9H-嘌呤-9-基)-3,4-二羟基氧杂环戊-2-基]甲基}酯',
    en: 'O⁵-[(2R,3S,4R,5R)-5-(6-amino-9H-purin-9-yl)-3,4-dihydroxyoxolan-2-yl]methyl tetrahydrogen triphosphate',
  },
];
checkDocument('showcase', showcase);
console.log(`Verified bilingual names for ${rows.length} gallery and ${showcase.length} showcase structures.`);
