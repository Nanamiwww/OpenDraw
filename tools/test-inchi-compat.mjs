// Compare the two *bundled* engines on identical MOL bytes. No engine or
// fixture downloads. A changed conclusion must be reviewed before migration.
// The historical pairs below are regression snapshots, not an assertion
// that Standard InChI preserves every drawing feature.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {TEMPLATE_GROUPS} from '../frontend/dist/js/templates.js';
import * as RD from '../frontend/dist/js/rdkit.js';
import * as IC from '../frontend/dist/lib/inchi/inchi-js.min.js';
import {inchiEngines,standardInchi,standardKey} from '../frontend/dist/js/inchi-identity.js';
import {readInchiIdentity} from '../frontend/dist/js/inchi-reader.js';
import {verifyInchi} from '../frontend/dist/js/inchi-input.js';
import {identifiers,smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {Doc} from '../frontend/dist/js/model.js';

await createRuntime();
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const asset=file=>readFileSync(new URL('../frontend/dist/lib/'+file,import.meta.url));
const licenses=readFileSync(new URL('../THIRD_PARTY_LICENSES.txt',import.meta.url),'utf8');
assert.equal(IC.INCHI_C_VERSION,inchiEngines.readerInchi);
assert.equal(RD.rdkit().version(),inchiEngines.rdkit);
assert.ok(licenses.includes('InChI library '+inchiEngines.writerInchi+' — part of RDKit.js'));
assert.ok(licenses.includes(inchiEngines.reader+' (InChI '+inchiEngines.readerInchi+', WebAssembly)'));
assert.equal(hash(asset('inchi/inchi-js.min.js')),'db0388c6fa51fb5068ffaa480465ba962448562cf3c35bd975a159de8389eff3');
assert.equal(hash(asset('RDKit_minimal.wasm')),'64836395649f16aa1247341f0ec6b2fabb023fd86f2e6a70744559c472e38dfb');
assert.equal(hash(asset('RDKit_minimal.js')),'e6ba26be4e7c14935fade921d7576cb9a4f81741ad7575cc3e69435bf9330ed8');
const golden=new Map([
 ['O',['InChI=1S/H2O/h1H2','XLYOFNOQVPJJNP-UHFFFAOYSA-N']],
 ['[2H]O[2H]',['InChI=1S/H2O/h1H2/i/hD2','XLYOFNOQVPJJNP-ZSJDYOACSA-N']],
 ['[13CH3]CO',['InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3/i1+1','LFQSCWFLJHTTHZ-OUBTZVSYSA-N']],
 ['F[C@H](Cl)Br',['InChI=1S/CHBrClF/c2-1(3)4/h1H/t1-/m0/s1','YNKZSBSRKWVMEZ-SFOWXEAESA-N']],
 ['F[C@@H](Cl)Br',['InChI=1S/CHBrClF/c2-1(3)4/h1H/t1-/m1/s1','YNKZSBSRKWVMEZ-PVQJCKRUSA-N']],
 ['C/C=C/C',['InChI=1S/C4H8/c1-3-4-2/h3-4H,1-2H3/b4-3+','IAQRGUVFOMOMEM-ONEGZZNKSA-N']],
 ['C/C=C\\C',['InChI=1S/C4H8/c1-3-4-2/h3-4H,1-2H3/b4-3-','IAQRGUVFOMOMEM-ARJAWSKDSA-N']],
 ['c1ccccc1',['InChI=1S/C6H6/c1-2-4-6-5-3-1/h1-6H','UHOVQNZJYSORNB-UHFFFAOYSA-N']],
 ['[Na+].[Cl-]',['InChI=1S/ClH.Na/h1H;/q;+1/p-1','FAPWRFPIFSIZLT-UHFFFAOYSA-M']],
 ['C[Mg]Cl',['InChI=1S/CH3.ClH.Mg/h1H3;1H;/q;;+1/p-1','RQNMYNYHBQQZSP-UHFFFAOYSA-M']],
 ['N->[Cu+2]<-N',['InChI=1S/Cu.2H3N/h;2*1H3/q+2;;','ATUAEKLEUALEBS-UHFFFAOYSA-N']],
]);
const probes=['O','CO','CCO','[2H]O[2H]','[13CH3]CO','[18OH2]','F[C@H](Cl)Br','F[C@@H](Cl)Br','C/C=C/C','C/C=C\\C',
 '[Na+].[Cl-]','C[N+](C)(C)C.[Cl-]','[NH3+]CC(=O)[O-]','c1ccccc1','c1ccc2ccccc2c1','c1ncc[nH]1','c1cc[nH]c1',
 'C[Mg]Cl','[Na]Cl','[Zn+2].[Cl-].[Cl-]','N->[Cu+2]<-N','[O][O]','[CH3]','[Fe+2]','[Cu+2]','[H]',
 '[O-][N+](=O)c1ccccc1','O=C(O)C/C=C/C(=O)O','C1CCCCC1','CC(=O)Oc1ccccc1C(=O)O','CC(=O)O.[Na+]',
 '[H+].[Cl-]','[H-].[Na+]','[Li]C','[Pt](Cl)(Cl)(N)N'];
const templates=TEMPLATE_GROUPS.flatMap(g=>g.items.map(t=>t.smiles));
const blocked=new Set(['C[Mg]Cl','[Na]Cl','N->[Cu+2]<-N','[O][O]','[CH3]','[Li]C','[Pt](Cl)(Cl)(N)N']);
const report={...inchiEngines,templateCount:templates.length,probes:probes.length,agreement:0,
  writerDifferences:[],omitted:[],normalized:[],roundTrips:0,invalid:0};
const rows=[];
for(const smi of [...probes,...templates]){
  const mol=RD.smilesToMolblock(smi);
  assert.ok(mol,smi);
  const one=RD.inchiInfo(mol),other=await IC.inchiFromMolfile(mol);
  assert.ok([0,1].includes(other.returnCode)&&standardInchi(other.inchi),smi);
  const key=await IC.inchikeyFromInchi(other.inchi);
  assert.ok(key.returnCode===0&&standardKey(key.inchikey),smi);
  if(golden.has(smi))assert.deepEqual([other.inchi,key.inchikey],golden.get(smi),smi);
  if(smi==='N->[Cu+2]<-N'){
    // The second writer converts type 9 to a single bond before metal
    // disconnection. The drawing has real coordination bonds. No fallback.
    assert.match(mol,/V3000/);assert.match(mol,/M  V30 1 9 1 2/);
    assert.equal(one,null);assert.equal(other.returnCode,1);
    assert.match(other.message,/COORDINATIVE BOND/);assert.match(other.message,/Metal was disconnected/);
    report.writerDifferences.push({smi,rdkit:null,other:other.inchi,warning:other.message});
  }else{
    assert.equal(one?.inchi,other.inchi,smi+' full InChI');
    assert.equal(one?.key,key.inchikey,smi+' InChIKey');
    report.agreement++;
  }
  const d=new Doc();addMolToDoc(d,smilesToMol(smi));
  const actual=identifiers(d);
  const entry = [smi,one?.inchi??null,one?.key??null,other.inchi,key.inchikey,actual.inchi,actual.key];
  rows.push(entry);
  if(blocked.has(smi)){
    assert.ok(actual.inchiReason,smi);
    assert.equal(actual.inchi,null,smi);assert.equal(actual.key,null,smi);
    report.omitted.push(smi);
    continue;
  }
  assert.deepEqual([actual.inchi,actual.key],[one.inchi,one.key],smi+' app identity');
  const input=await readInchiIdentity(one.inchi);
  const restored=verifyInchi(one.inchi,input.smiles,7,input.key);
  const back=RD.inchiInfo(RD.smilesToMolblock(restored));
  assert.deepEqual(back,one,smi+' redraw');
  const second=await IC.inchiFromMolfile(RD.smilesToMolblock(restored));
  assert.equal(second.inchi,one.inchi,smi+' normalized writer');
  if(RD.canonicalSmiles(mol)!==restored)report.normalized.push(smi);
  report.roundTrips++;
}
for(const bad of ['InChI=1S/','InChI=1S/xyz','InChI=1/H2O/h1H2','InChI=1S/C2H6O\nC','XLYOFNOQVPJJNP-UHFFFAOYSA-N']){
  await assert.rejects(readInchiIdentity(bad));report.invalid++;
}
// A successful status or apparently well-shaped key alone does not imply
// valid chemistry. The decoder and full drawing round trip are both required.
const badMol=await IC.inchiFromMolfile('bad molfile');
assert.ok(!standardInchi(badMol.inchi));assert.equal(RD.inchiInfo('bad molfile'),null);
assert.ok(standardKey((await IC.inchikeyFromInchi('InChI=1S/xyz')).inchikey));
assert.ok(report.normalized.includes('[NH3+]CC(=O)[O-]'));
assert.ok(report.normalized.includes('[H+].[Cl-]'));
// Existing SDF attributes are source data, not a writable cache. In a file
// whose drawing changed after an old identifier was recorded, reopening and
// computing the current identity must preserve the historical values.
const original=new Doc(),edited=smilesToMol('CCO');
const attributes=[['InChI',golden.get('O')[0]],['InChIKey',golden.get('O')[1]],['InChI library','historical']];
edited.props=structuredClone(attributes);
addMolToDoc(original,edited);
const reopened=Doc.fromJSON(JSON.parse(JSON.stringify(original.toJSON())));
assert.deepEqual(reopened.toJSON().records[0].props,attributes);
assert.equal(identifiers(reopened).key,'LFQSCWFLJHTTHZ-UHFFFAOYSA-N');
assert.deepEqual(reopened.toJSON().records[0].props,attributes);
// Full string equality still rejects changed stereo even if the caller
// mistakenly supplies the *new* structure's key. A Key alone proves nothing.
const [id,k]=golden.get('F[C@H](Cl)Br'),other=golden.get('F[C@@H](Cl)Br')[1];
assert.throws(()=>verifyInchi(id,'F[C@@H](Cl)Br',15,other),/15/);
assert.throws(()=>verifyInchi(id,'F[C@H](Cl)Br',16,other),/16/);
assert.equal(verifyInchi(id,'F[C@H](Cl)Br',17,k),'F[C@H](Cl)Br');
assert.equal(report.writerDifferences.length,1);
assert.equal(report.omitted.length,blocked.size);
assert.equal(report.agreement+1,probes.length+templates.length);
assert.equal(report.roundTrips+report.omitted.length,probes.length+templates.length);
report.fingerprint=hash(JSON.stringify(rows));
console.log(JSON.stringify(report));
if(process.argv.includes('--details'))console.log(JSON.stringify(rows));
assert.equal(report.fingerprint,'a6c9093ccb27c380cdf5d66fa4ee6829099fe5893acd84d4406ba36ba0be8eac',
  'Review identifier history and normalization changes with --details before accepting an engine update');
