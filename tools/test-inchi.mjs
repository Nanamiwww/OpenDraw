// Exercise the local decoder and the same full drawing check used before insertion.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { TEMPLATE_GROUPS } from '../frontend/dist/js/templates.js';
import * as RDK from '../frontend/dist/js/rdkit.js';
import { readInchi } from '../frontend/dist/js/inchi-reader.js';
import { verifyInchi, hasInchi, prepareInchi } from '../frontend/dist/js/inchi-input.js';

await createRuntime();
const asset = readFileSync(new URL('../frontend/dist/lib/inchi/inchi-js.min.js',import.meta.url));
assert.equal(createHash('sha256').update(asset).digest('hex'),'db0388c6fa51fb5068ffaa480465ba962448562cf3c35bd975a159de8389eff3');
const probes = [
  'CCO', 'CC(=O)Oc1ccccc1C(=O)O', 'F[C@H](Cl)Br', 'C/C=C/C', 'C/C=C\\C',
  '[Na+].[Cl-]', '[13CH3][CH2]O', '[2H]O[2H]', '[NH4+].[Cl-]', 'C1=CC=CC=C1',
  'C/C=C/C=C/C', '[O-][N+](=O)c1ccccc1', '[NH3+]CC(=O)[O-]', 'C[C@H](Br)[C@@H](Cl)F',
  'F[C@@](Cl)(Br)I', 'N[C@@H]([C@H](O)C)C(=O)O', 'O=C(O)C/C=C/C(=O)O',
  'Cl/C(Br)=C(F)\\I', 'C[C@H]1CCCC[C@@H]1O',
];
const simpleID = 'InChI=1S/H2O/h1H2', waterKey = 'XLYOFNOQVPJJNP-UHFFFAOYSA-N';
assert(hasInchi('# Note\r\n  '+waterKey+'\n'+waterKey));
assert(hasInchi('[Na+]\n'+simpleID));
assert(!hasInchi('\n'.repeat(200000)+'C1CCCCC1'));
await assert.rejects(prepareInchi('# Note\r\n\r'+simpleID+'\r\n'+waterKey),/第 4 行是 InChIKey/);
await assert.rejects(prepareInchi('\n'.repeat(200000)+'invalid'),/第 200001 行/);
await assert.rejects(prepareInchi((simpleID+'\r').repeat(65)),/64 个 InChI/);
await assert.rejects(prepareInchi('InChI=1S/'+'C'.repeat(32768)),/32,768/);
const templates = TEMPLATE_GROUPS.flatMap(g => g.items.map(t => t.smiles));
const identify = smi => RDK.inchiInfo(RDK.smilesToMolblock(smi))?.inchi;
for (const smi of [...probes, ...templates]) {
  const id = identify(smi);
  assert(id && hasInchi(id), smi);
  assert.equal(identify(verifyInchi(id, await readInchi(id), 1)),id,smi);
}
assert.throws(() => verifyInchi(identify('C/C=C/C'), 'C/C=C\\C', 42),/42/);
assert.throws(() => verifyInchi(identify('[13CH3]O'), 'CO', 11),/11/);
assert.throws(() => verifyInchi(identify('F[C@H](Cl)Br'), 'F[C@@H](Cl)Br', 17),/17/);
assert(!hasInchi(identify('CCO')+'\n'+RDK.smilesToMolblock('CCO')));
assert(!hasInchi('$RXN\nInChI=1S/H2O/h1H2\n'));
for (const text of ['InChI=1S/','InChI=1/C2H6O','InChI=1S/C2H6O\nC','InChI=1S/'+'C'.repeat(32768)]) {
  await assert.rejects(readInchi(text));
}
console.log('Offline standard InChI verified with', templates.length, 'templates and', probes.length,'additional inputs. Wrong stereo and isotope rejected.');
