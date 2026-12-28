import {currentOptoelectronic} from './rule22/revisions.mjs';
import {readName} from '../frontend/dist/js/opsin.js';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {createRuntime, permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol, addMolToDoc} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {namingGroups,namingSnapshot,namingInputGroup} from '../frontend/dist/js/namer.js';

const {values}=parseArgs({options:{opsin:{type:'string'},baseline:{type:'string'}}});
const oldFixtures=JSON.parse(readFileSync(new URL('./fixtures/optoelectronic-r19.json',import.meta.url),'utf8'));
const runtime=await createRuntime();
const fixtures=oldFixtures.map(currentOptoelectronic);
let upgraded=0;
const bytes=async name=>readFileSync(new URL('../frontend/dist/lib/opsin/'+name,import.meta.url));
for(const [index,[s,en,zh]] of fixtures.entries()){
  const [,e,z]=oldFixtures[index];
  if(e===en&&z===zh)continue;
  for(const text of new Set([e,z,en,zh])){
    const parsed=await readName(text,bytes);
    assert.ok(parsed.smiles&&!parsed.ambiguous,text);
    assert.equal(runtime.canonical(parsed.smiles),runtime.canonical(s),text);
  }
  upgraded++;
}
assert.equal(upgraded,11);
const baseline=values.baseline && await createRuntime(values.baseline);
assert.equal(new Set(fixtures.map(([s])=>runtime.canonical(s))).size,fixtures.length,'duplicate control graphs');

function document(mol) {
  assert.ok(mol);
  const doc=new Doc();
  addMolToDoc(doc,mol,{});
  return doc;
}
function group(doc) {
  const groups=namingGroups(doc,[...doc.atoms.keys()]);
  assert.equal(groups.length,1);
  return groups[0];
}

// Reverse the single/double bonds around one alternating six-membered ring
// directly in the product payload. Sending a second aromatic SMILES through
// RDKit could normalize both depictions back to exactly the same payload.
function shiftedKekule(input) {
  const adj=input.atoms.map(()=>[]);
  input.bonds.forEach(({a,b,order},edge)=>{
    if (![1,2].includes(order) || ![a,b].every(i=>['C','N'].includes(input.atoms[i].el))) return;
    adj[a].push({to:b,order,edge});
    adj[b].push({to:a,order,edge});
  });
  function cycle(start,ids,edges,lastOrder) {
    const here=ids.at(-1);
    for (const {to,order,edge} of adj[here]) {
      if (order===lastOrder) continue;
      if (ids.length===6) {
        if (to===start && order!==input.bonds[edges[0]].order) return [...edges,edge];
      } else if (to>start && !ids.includes(to)) {
        const found=cycle(start,[...ids,to],[...edges,edge],order);
        if (found) return found;
      }
    }
  }
  for (let i=0;i<adj.length;i++) {
    const ring=cycle(i,[i],[],0);
    if (ring) {
      const alt=structuredClone(input);
      for (const edge of ring) alt.bonds[edge].order=3-alt.bonds[edge].order;
      return alt;
    }
  }
}

let checks=0, shifted=0, oldRefusals=0;
for (const [s,en,zh] of fixtures) {
  const draw=document(smilesToMol(s));
  const native=Doc.fromJSON(namingSnapshot(draw,group(draw)).snapshot);
  const sdf=document(parseMolfile(makeSdf(draw,undefined,{version:'V3000'})));
  for (const [route,doc] of [['drawing',draw],['worker/native',native],['V3000',sdf]]) {
    const r=namingInputGroup(doc,group(doc));
    assert.ok(r.input,en+' '+route+' '+r.reason);
    const inputs=[r.input,permuteInput(r.input,72521)];
    if (route==='drawing') {
      const alt=shiftedKekule(r.input);
      if (alt) { shifted++; inputs.push(permuteInput(alt,3701)); }
      if (baseline) {
        for (const lang of ['en','zh']) {
          const old=baseline.name(s,lang);
          assert.ok(!old.ok && !old.error,'baseline '+lang+' '+en+' '+JSON.stringify(old));
        }
        oldRefusals++;
      }
    }
    for (const input of inputs) for (const [lang,expected] of [['en',en],['zh',zh]]) {
      const result=runtime.nameStructure(input,lang);
      assert.equal(result.name,expected,route+' '+lang+' '+en+' '+result.reason);
      checks++;
    }
  }
}
assert.ok(shifted>50,'too few distinct Kekulé payloads');

const formatting=[
  // Former negative controls. Check the exact oxidation state and isotope
  // placement in both languages, a permutation and the OPSIN round trip.
  ['O=[Se]1c2ccccc2C(=O)c2ccccc21','9H-selenoxanthen-9-one 10-oxide','9H-硒杂蒽-9-酮 10-氧化物'],
  ['O=C1c2ccc(B3OC(C)(C)C(C)(C)[18O]3)cc2[Se]c2ccccc21',
    '4,4,5,5-tetramethyl-2-(10-oxo-10H-dibenzo[b,e]selenin-3-yl)(1-¹⁸O)1,3,2-dioxaborolane',
    '4,4,5,5-四甲基-2-(10-氧亚基-10H-二苯并[b,e]硒杂环己熳-3-基)(1-¹⁸O)1,3,2-二氧硼杂环戊烷'],
  ['[Se]1CCNC1','1,3-selenazolidine','1,3-硒氮杂环戊烷'],
  ['[Se]1C=NC=C1C1[Se]CC1','5-(selenetan-2-yl)-1,3-selenazole','5-(硒杂环丁烷-2-基)-1,3-硒唑'],
  ['CC(C)(C)c1ccc(C(C)(C)C)c2n[se]nc12','4,7-di-tert-butyl-2,1,3-benzoselenadiazole','4,7-二叔丁基-2,1,3-苯并硒二唑'],
  ['[13CH3]c1ccc([13CH3])c2n[se]nc12','4,7-di[(¹³C)methyl]-2,1,3-benzoselenadiazole','4,7-二[(¹³C)甲基]-2,1,3-苯并硒二唑'],
  ['Brc1ccc(-c2ccc(Br)[se]2)[se]1','5,5′-dibromo-2,2′-biselenophene','5,5′-二溴-2,2′-联硒吩'],
  ['Oc1cc[se]c1','selenophen-3-ol','硒吩-3-醇'],
  ['Nc1cc[se]c1','selenophen-3-amine','硒吩-3-胺'],
  ['Oc1cc[se]c1O','selenophene-2,3-diol','硒吩-2,3-二醇'],
  ['Oc1cc[se]c1N','2-aminoselenophen-3-ol','2-氨基硒吩-3-醇'],
  ['BrC1=CC=C(O)[Se]1','5-bromoselenophen-2-ol','5-溴硒吩-2-醇'],
  ['Oc1ccc(-c2ccc(Br)[se]2)[se]1','5′-bromo[2,2′-biselenophen]-5-ol','5′-溴[2,2′-联硒吩]-5-醇'],
  ['OC1=CC=CC=2C3=CC=CC=C3C3(C12)C1=CC=CC=C1NC=1C=CC=CC13','10H-spiro[acridine-9,9′-fluoren]-1′-ol','10H-螺[吖啶-9,9′-芴]-1′-酚'],
  ['CC(=O)Oc1cccc2n[se]nc12','2,1,3-benzoselenadiazol-4-yl acetate','乙酸(2,1,3-苯并硒二唑-4-基)酯'],
  ['CCC(=O)Oc1cccc2n[se]nc12','2,1,3-benzoselenadiazol-4-yl propanoate','丙酸(2,1,3-苯并硒二唑-4-基)酯'],
  ['CC(=O)Oc1c(O)ccc2n[se]nc12','5-hydroxy-2,1,3-benzoselenadiazol-4-yl acetate','乙酸(5-羟基-2,1,3-苯并硒二唑-4-基)酯'],
  ['COc1cccc2n[se]nc12','4-methoxy-2,1,3-benzoselenadiazole','4-甲氧基-2,1,3-苯并硒二唑'],
];
for (const [s,en,zh] of formatting) {
  const {input}=runtime.input(s);
  for (const g of [input,permuteInput(input,419)]) for (const [lang,name] of Object.entries({en,zh}))
    assert.equal(runtime.nameStructure(g,lang).name,name,s);
}

assert.equal(runtime.name('C[Se](C)(=O)=O','zh').name,'二甲基硒砜');
assert.equal(runtime.name('C[Se](C)(=O)=O','en').name,'dimethyl selenone');
const negatives=[
  'C[Se](OC)(=O)=O',
  'O=C1c2ccccc2[Se+]([O-])c2ccccc21',
  '[Se+]1(C)CCNC1',
  '[Se]1C=NC=C1[Hg]Cl',
  '[Se]1C=NC=C1C1[Se](=O)CC1',
  '[SeH]1C=NC=C1',
  'O=C1c2ccc(B(F)F)cc2[Se]c2ccccc21',
  'O=C1c2ccc([Sn](C)(CC)CCC)cc2[Se]c2ccccc21',
  'O=C1c2ccc([Si]3(C)CCCC3)cc2[Se]c2ccccc21'
];
for (const s of negatives) for (const lang of ['en','zh']) {
  const result=runtime.name(s,lang);
  assert.ok(!result.ok && !result.error,s+' '+lang+' '+JSON.stringify(result));
}
if (values.opsin) {
  const controls=[...fixtures,...formatting];
  const result=spawnSync('java',['-Dfile.encoding=UTF-8','-jar',values.opsin,'-o','smi'],
    {input:controls.map(([,en])=>en).join('\n')+'\n',encoding:'utf8',windowsHide:true});
  assert.equal(result.status,0,result.stderr);
  const smiles=result.stdout.trimEnd().split(/\r?\n/);
  assert.equal(smiles.length,controls.length);
  controls.forEach(([s,en],i)=>assert.equal(runtime.canonical(smiles[i]),runtime.canonical(s),en));
}
console.log(JSON.stringify({structures:fixtures.length,checks,shiftedKekule:shifted,refusals:negatives.length,
  formatting:formatting.length,...(baseline && {oldRefusals}),...(values.opsin && {opsinRoundTrips:fixtures.length+formatting.length})}));
