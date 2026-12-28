// Compare independent Standard InChIKeys from ChEBI release 258 with
// all accepted entry names and exported drawings. No web calls here.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {naturalRecords} from '../frontend/dist/js/natural-records.js';
import {naturalStructure} from '../frontend/dist/js/naming-natural.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {inchiInfo} from '../frontend/dist/js/rdkit.js';
import {namingInputGroup,namingGroups} from '../frontend/dist/js/namer.js';
import {biochemicalName} from '../frontend/dist/js/naming-biochemical.js';
const rt=await createRuntime(),keys=JSON.parse(readFileSync(new URL('./rule22/natural-keys.json',import.meta.url)));
const bytes=async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
function from(m) {const d=new Doc();addMolToDoc(d,m,{});return d;}
const prep=d=>namingInputGroup(d,namingGroups(d,[...d.atoms.keys()])[0],{biochemical:true});
const failures=[],seen=new Set();
let labels=0,both=0,mirrors=0;
for(const [id,zh,en,s,...aliases] of naturalRecords)try{
  const c=rt.canonical(s);
  assert.ok(!seen.has(c),id);seen.add(c);
  const d=from(smilesToMol(s)), orig=prep(d);
  const first=biochemicalName(orig);
  assert.equal((first.common||first).zh,zh);
  assert.equal((first.common||first).en,en);
  if(first.common)both++;
  const saved=JSON.parse(JSON.stringify(d.toJSON()));
  saved.atoms.reverse();saved.bonds.reverse();
  for(const doc of [d,Doc.fromJSON(saved),from(parseMolfile(makeSdf(d).split('$$$$')[0]))]){
    const p=prep(doc);
    assert.equal(rt.canonical(p.smiles),c);
    assert.equal(inchiInfo(p.smiles)?.key,keys[id]);
    assert.deepEqual(biochemicalName(p),first);
  }
  for(const word of new Set([zh,en,first.zh,first.en,...aliases])){
    const r=await readName(word,bytes);
    assert.equal(rt.canonical(r.smiles),c,word);labels++;
  }
  if(s.includes('@')){
    const mirror=rt.canonical(s.replace(/@@?/g,m=>m==='@'?'@@':'@'));
    if(mirror!==c){
      const r=biochemicalName(prep(from(smilesToMol(mirror))));
      assert.notEqual((r.common||r).zh,zh);
      mirrors++;
    }
  }
}catch(e){failures.push([id,zh,e.message]);}
for(const s of ['(r)-香芹酮','(s)-烟碱','(+)-脱落酸钠','(±)-古豆碱','(S)-樟脑酚','未标明构型的乌药碱'])assert.ok(!naturalStructure(s));
assert.equal(naturalRecords.length,Object.keys(keys).length);
console.log({records:naturalRecords.length,labels,both,mirrors,failed:failures.length});
for(const e of failures)console.log(JSON.stringify(e));
assert.equal(failures.length,0);
