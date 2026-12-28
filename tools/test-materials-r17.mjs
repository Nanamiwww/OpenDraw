import {currentExample} from './rule22/revisions.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {readName} from '../frontend/dist/js/opsin.js';
import {createRuntime, permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol, addMolToDoc} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {namingGroups,namingSnapshot,namingInputGroup} from '../frontend/dist/js/namer.js';

const cases=JSON.parse(readFileSync(new URL('./fixtures/material-parent-pairs.json',import.meta.url),'utf8')).map(currentExample);
const rt=await createRuntime();
function documentOf(mol) {
  assert.ok(mol); const doc=new Doc(); addMolToDoc(doc,mol,{}); return doc;
}
const group=doc=>namingGroups(doc,[...doc.atoms.keys()])[0];
const errors=[];
let checks=0;
for (const row of cases) {
  const doc=documentOf(smilesToMol(row.s));
  for (const [route,d] of [['drawing',doc],['worker/native',Doc.fromJSON(namingSnapshot(doc,group(doc)).snapshot)],
      ['V3000 SDF',documentOf(parseMolfile(makeSdf(doc,undefined,{version:'V3000'}))) ]]) {
    const r=namingInputGroup(d,group(d));
    if (!r.input) {errors.push([row.id,route,r.reason]);continue;}
    for (const input of [r.input,permuteInput(r.input,547)]) for (const lang of ['en','zh']) {
      const got=rt.nameStructure(input,lang); checks++;
      if (got.name!==row[lang] || !got.ok) errors.push([row.id,route,lang,got.name||got.reason]);
    }
  }
}
assert.deepEqual(errors,[]);

// Explicit directional N→B or P→B as actually drawn in the native model.
// A reversed arrow must not be reinterpreted as this donor–acceptor bond.
for (const [id,donorEl] of [['MIDA-phenyl','N'],['phosphane-borane','P']]) {
  const row=cases.find(x=>x.id===id), doc=documentOf(smilesToMol(row.s));
  const b=[...doc.atoms.values()].find(a=>a.el==='B');
  const d=[...doc.atoms.values()].find(a=>a.el===donorEl);
  const bond=[...doc.bonds.values()].find(x=>new Set([x.a,x.b]).has(b.id)&&new Set([x.a,x.b]).has(d.id));
  bond.a=d.id;bond.b=b.id;bond.order=9;b.charge=0;d.charge=0;
  b.hc=id==='phosphane-borane'?3:0; d.hc=0; doc.touch();
  for (const draw of [doc,Doc.fromJSON(doc.toJSON()), documentOf(parseMolfile(makeSdf(doc,undefined,{version:'V3000'})))]) {
    const r=namingInputGroup(draw,group(draw));
    assert.ok(r.input,id+' '+r.reason);
    for (const lang of ['en','zh']) assert.equal(rt.nameStructure(r.input,lang).name,row[lang],id+' '+lang);
  }
  [bond.a,bond.b]=[bond.b,bond.a];doc.touch();
  const reverse=namingInputGroup(doc,group(doc)); assert.ok(!reverse.input || !rt.nameStructure(reverse.input,'en').ok,id);
}
assert.equal(rt.name('C[Se](C)(=O)=O','en').name,'dimethyl selenone');
assert.equal(rt.name('C[Se](C)(=O)=O','zh').name,'二甲基硒砜');
// Simple tellurols were a refusal in rule 17.
assert.equal(rt.name('C[TeH]','en').name,'methanetellurol');
assert.equal(rt.name('C[TeH]','zh').name,'甲碲醇');
const refusals=[
  'C1CCCCCS(=N)(=O)1', 'CS(=N)(=O)CCS(=N)(=O)CCS(C)(=N)=O',
  'CS(=N)(=O)CCC(C)CS(C)(=N)=O','C[Se](C)(=O)=[18O]',
  'N=P(c1ccccc1)(c1ccccc1)c1ccccc1','C=P1(c2ccccc2)CCCCC1',
];
for (const s of refusals) for (const lang of ['en','zh']) {
  const a=rt.name(s,lang);assert.ok(!a.ok && !a.error,s+' '+lang+' '+a.name);
}
const byId=new Map(cases.map(row=>[row.id,row]));
const read=async file=>readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url));
for(const row of cases){
  const rev=await readName(row.zh,read);
  assert.ok(rev.smiles&&!rev.ambiguous,row.id+' Chinese name');
  const expected=row.equiv?byId.get(row.equiv).s:row.s;
  assert.equal(rt.canonical(rev.smiles),rt.canonical(expected),row.id+' Chinese graph');
}
const opposite=await readName('(S)-乙基(甲基)(苯基)膦–硼烷(1/1)',read);
assert.equal(rt.canonical(opposite.smiles),rt.canonical('C[P@@+]([BH3-])(CC)c1ccccc1'));
for(const word of ['(R)-三甲基膦–硼烷(1/1)','三甲基膦–硼烷(2/1)','四乙基膦–硼烷(1/1)',
  '2,2-联噻吩','1,2-丙桥萘-99-酮','1,4-二氢(33-¹³C)-1,4-甲桥萘']){
  assert.equal((await readName(word,read)).smiles,'',word);
}
// OPSIN reads a phosphane–borane adduct name as separate fragments. The
// explicit P–B bond is instead verified through the native/SDF paths above.
if (process.argv[2]) {
  const parseable=cases.filter(row=>!row.noOpsin);
  const result=spawnSync('java',['-Dfile.encoding=UTF-8','-jar',process.argv[2],'-o','smi'],
    {input:parseable.map(r=>r.en).join('\n')+'\n',encoding:'utf8',windowsHide:true});
  assert.equal(result.status,0,result.stderr);
  const smiles=result.stdout.trimEnd().split(/\r?\n/);
  assert.equal(smiles.length,parseable.length);
  parseable.forEach((row,i)=>{
    const drawing=row.equiv?byId.get(row.equiv).s:row.s;
    assert.equal(rt.canonical(smiles[i]),rt.canonical(drawing),row.id);
  });
  console.log('OPSIN graph round trips:',parseable.length);
}
console.log(JSON.stringify({bilingualFixtures:cases.length,checks,refusalFixtures:refusals.length,dativePairs:2}));
