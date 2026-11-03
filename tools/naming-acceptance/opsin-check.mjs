// The expected names of a frozen set against the stored OPSIN parses
// (opsin-expected.json / opsin-engine.json: name → SMILES as OPSIN parsed it,
// null when OPSIN could not parse the name). Same structure as in
// classify.mjs: the same RDKit canonical isomeric SMILES, or only for
// resonance forms of a charged structure the same InChI with the same
// hydrogens on the same skeleton atoms (never a tautomer).
//
//   node tools/naming-acceptance/opsin-check.mjs [--set=set-v1.json] [--split=dev|holdout] [--counts]
//   (--counts: the numbers only, without the entries – for the holdout)
//
// (The OPSIN parses were collected during development through the public
// OPSIN services – the EBI OPSIN web service and the NCI/CADD Chemical
// Identifier Resolver with resolver=name_by_opsin; the program itself never
// calls them.)
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { makeSame, norm } from './classify.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
const same = makeSame(RD);
const arg = process.argv.find((x) => x.startsWith('--set='));
const read = (f) => JSON.parse(fs.readFileSync(path.isAbsolute(f) ? f : path.join(here, f), 'utf8'));
const split = (process.argv.find((x) => x.startsWith('--split=')) || '').slice(8);
const set = read(arg ? arg.slice(6) : 'set-v1.json').filter((e) => !split || e.split === split);
const op = { ...read('opsin-expected.json'), ...read('opsin-engine.json') };
const c = { same: 0, other: 0, unparsed: 0, unchecked: 0 };
const list = [];
const names = (e) => [e.en, ...(e.en_alt == null ? [] : typeof e.en_alt === 'string' ? [e.en_alt] : e.en_alt.map((a) => (typeof a === 'string' ? a : a.name)))].filter(Boolean);
for (const e of set) {
  for (const raw of names(e)) {
    const n = norm(raw);
    if (!(n in op)) { c.unchecked++; list.push(['未查', e.id, n]); continue; }
    const v = op[n];
    if (v == null) { c.unparsed++; list.push(['OPSIN 未能解析', e.id, n]); continue; }
    if (same(v, e.smiles)) { c.same++; continue; }
    c.other++; list.push(['另一结构', e.id, n, v, e.smiles]);
  }
}
console.log(JSON.stringify(c));
if (!process.argv.includes('--counts')) for (const x of list) console.log(x.join(' | '));
