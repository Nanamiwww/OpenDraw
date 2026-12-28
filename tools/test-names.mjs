// The bundled OPSIN (frontend/dist/lib/opsin, built by tools/opsin) reads the
// names of the acceptance sets as the original program does: the stored answers
// come from the OPSIN service of the EBI.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { loadOpsin, readName, racemicGroup } from '../frontend/dist/js/opsin.js';

const root = new URL('../', import.meta.url);
const read = async (name) => new Uint8Array(readFileSync(new URL(`frontend/dist/lib/opsin/${name}`, root)));
await createRuntime(fileURLToPath(root));
const { rdkit } = await import('../frontend/dist/js/rdkit.js');
const canonical = (s) => { const m = rdkit().get_mol(s); try { return m?.get_smiles() ?? null; } finally { m?.delete(); } };
const flat = (s) => s.replace(/\[(\w+)@+(H?)\]/g, (_, el, h) => (/^(?:[BCNOPSFI]|Cl|Br)$/.test(el) ? el : `[${el}${h}]`));

const stored = {};
for (const file of ['opsin-expected.json', 'opsin-engine.json']) Object.assign(stored, JSON.parse(readFileSync(new URL(`tools/naming-acceptance/${file}`, root), 'utf8')));
const parser = await loadOpsin(read);
let same = 0, racemic = 0, exceptions = 0;
for (const [name, smiles] of Object.entries(stored)) {
  if (typeof smiles !== 'string' || !smiles) continue;
  // Check the bundled parser against *every* frozen service answer.
  // The higher-level drawing API must not blindly insert ambiguous guesses.
  const original=parser.structure(name);
  const [base,groups]=racemicGroup(original.smiles).split(' ');
  assert(base, `${name}: ${original.message}`);
  const got=await readName(name,read);
  if(name==='4-methyl(carboxyl-13C)benzoic acid') {
    // P-82.6.3.2 carboxyl identifies the existing group. The historic
    // service's warning result would add an entire second CO2H.
    assert.equal(original.status,'WARNING');
    assert.equal(got.ambiguous,false);
    assert.equal(canonical(got.smiles),canonical('Cc1ccc([13C](=O)O)cc1'));
    assert.notEqual(canonical(got.smiles),canonical(base));
    exceptions++;
  }else if(name==='(2H9)caffeine'||name==='phenyl(15N2)hydrazin-1-ium chloride'){
    assert.equal(original.status,'WARNING');
    assert.deepEqual([got.smiles,got.ambiguous,got.code],['',true,'ambiguous']);
    exceptions++;
  }else{
    assert(got.smiles,name);
    assert.equal(canonical(got.smiles.split(' ')[0]),canonical(base),name);
    if(/^(cis|trans)-/.test(name)&&base.includes('@')&&!groups){
      // Relative orientation alone does not establish absolute configuration.
      const atoms=base.match(/\[[^\]]+\]|Br|Cl|[BCNOSPFIbcnops]/g);
      const centres=atoms.flatMap((s,i)=>s.includes('@')?[i]:[]);
      assert.equal(centres.length,2,name);
      assert.equal(got.smiles.split(' ')[1],'|o1:'+centres.join(',')+'|',name);
    }else assert.equal(got.smiles.split(' ')[1],groups,name);
  }
  if (canonical(base) === canonical(smiles)) { same++; continue; }
  // a racemate: the service leaves the centre open, here it is drawn and marked
  assert.match(groups || '', /^\|&1:[\d,]+\|$/, name);
  assert.equal(canonical(flat(base)), canonical(smiles), name);
  racemic++;
}
assert.deepEqual([same, racemic, exceptions], [3366, 13, 3]);

assert.equal(racemicGroup('Br[C@H](C)CC |r|'), 'Br[C@H](C)CC |&1:1|');
assert.equal(racemicGroup('Cl[C@@H]1[C@H](Br)CC[NH2+]1 |r|'), 'Cl[C@@H]1[C@H](Br)CC[NH2+]1 |&1:1,2|');
assert.equal(racemicGroup('CC |o1:1|'), 'CC |o1:1|');
// what could not be read is named
assert.equal((await readName('3-(4-chlorophenyll)propanoic acid', read)).rest, 'l)propanoic acid');
assert.equal((await readName('Aspro', read)).rest, 'Aspro');
for(const [label,ref] of [['aspirin','acetylsalicylic acid'],['Acetaminophen','paracetamol']]){
  const got=await readName(label,read);
  assert(got.smiles&&!got.ambiguous);
  assert.equal(got.smiles,(await readName(ref,read)).smiles);
}
assert.deepEqual([(await readName('2-methylpropan-9-ol', read)).rest, (await readName('2-methylpropan-9-ol', read)).message], ['', 'Could not find the atom with locant 9.']);
assert.equal((await readName('(-methylpropyl)cyclopentane', read)).ambiguous, true);
console.log(`Names: ${same} stored answers of OPSIN reproduced, ${racemic} racemates marked. Drawing API resolves one carboxyl label and withholds two ambiguous assignments.`);
