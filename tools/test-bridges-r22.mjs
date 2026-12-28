// Formulas and checked words are independent of the application catalogue.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {namingGroups,namingInputGroup} from '../frontend/dist/js/namer.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {coordinationStructure} from '../frontend/dist/js/naming-coordination.js';
import {chelateLayout} from '../frontend/dist/js/junction-layout.js';
import {inkQuality} from '../frontend/dist/js/depiction-ink.js';
import {callTool} from '../mcp/chemistry.mjs';
import {makeSdf} from '../frontend/dist/js/exporter.js';
const rt=await createRuntime();
const cases=[
 [
  "pd",
  "[Pd+2]1234.[Pd+2]5678.[Cl-]->1->5.[Cl-]->2->6.[Cl-]->3.[NH3]->4.[Cl-]->7.[NH3]->8",
  "二-μ-氯-二[氯·氨合钯(II)]",
  "di-μ-chlorido-bis[amminechloridopalladium(II)]"
 ],
 [
  "cu",
  "[Cu+2]12345.[Cu+2]6789%10.CC(=O->1)[O-]->6.CC(=O->2)[O-]->7.CC(=O->3)[O-]->8.CC(=O->4)[O-]->9.[OH2]->5.[OH2]->%10",
  "四(μ-乙酸根-κO:κO′)二[水合铜(II)]",
  "tetrakis(μ-acetato-κO:κO′)bis[aquacopper(II)]"
 ],
 [
  "fe",
  "[Fe+3]123456.[Fe+3]789%10%11%12.[O-2]->1->7.[NH3]->2.[NH3]->3.[NH3]->4.[NH3]->5.[NH3]->6.[NH3]->8.[NH3]->9.[NH3]->%10.[NH3]->%11.[NH3]->%12",
  "μ-氧-二[五氨合铁(III)]离子",
  "μ-oxido-bis[pentaammineiron(III)]"
 ],
 [
  "pt",
  "[Pt+2]%61%63%65%66.[Pt+2]%62%64%67%68.[Cl-]->%61->%62.[Cl-]->%63->%64.[Cl-]->%65.c1ccccc1P->%66(c1ccccc1)c1ccccc1.[Cl-]->%67.c1ccccc1P->%68(c1ccccc1)c1ccccc1",
  "二-μ-氯-二[氯·三苯基膦合铂(II)]",
  "di-μ-chlorido-bis[chlorido(triphenylphosphane)platinum(II)]"
 ],
 [
  "ir",
  "[Ir+3]123456.[Ir+3]789%10%11%12.[Cl-]->1->7.[Cl-]->2->8.[c-]->3%40ccccc%40-c%40ccccn->4%40.[c-]->5%40ccccc%40-c%40ccccn->6%40.[c-]->9%40ccccc%40-c%40ccccn->%10%40.[c-]->%11%40ccccc%40-c%40ccccn->%12%40",
  "二-μ-氯-二[二[2-(吡啶-2-基)苯基-κ²C¹,N]合铱(III)]",
  "di-μ-chlorido-bis[bis[2-(pyridin-2-yl)phenyl-κ²C¹,N]iridium(III)]"
 ],
 [
  "tri",
  "[Fe+3]%61%64%66%68%70%76.[Fe+3]%62%65%67%72%74%77.[Fe+3]%63%69%71%73%75%78.[O-2]->%61->%62->%63.CC(=O->%64)[O-]->%65.CC(=O->%66)[O-]->%67.CC(=O->%68)[O-]->%69.CC(=O->%70)[O-]->%71.CC(=O->%72)[O-]->%73.CC(=O->%74)[O-]->%75.[OH2]->%76.[OH2]->%77.[OH2]->%78",
  "六(μ-乙酸根-κO:κO′)-μ₃-氧-三[水合铁(III)]离子",
  "hexakis(μ-acetato-κO:κO′)-μ₃-oxido-tris[aquairon(III)]"
 ],
 [
  "zn",
  "[Zn+2]%61%65%67%69.[Zn+2]%62%66%71%73.[Zn+2]%63%68%72%75.[Zn+2]%64%70%74%76.[O-2]->%61->%62->%63->%64.CC(=O->%65)[O-]->%66.CC(=O->%67)[O-]->%68.CC(=O->%69)[O-]->%70.CC(=O->%71)[O-]->%72.CC(=O->%73)[O-]->%74.CC(=O->%75)[O-]->%76",
  "六(μ-乙酸根-κO:κO′)-μ₄-氧合四锌(II)",
  "hexakis(μ-acetato-κO:κO′)-μ₄-oxidotetrazinc(II)"
 ],
 [
  "pz",
  "[Fe+2]%61%63%64%65%66%67.[Fe+2]%62%68%69%70%71%72.n->%611ccn->%62cc1.[NH3]->%63.[NH3]->%64.[NH3]->%65.[NH3]->%66.[NH3]->%67.[NH3]->%68.[NH3]->%69.[NH3]->%70.[NH3]->%71.[NH3]->%72",
  "μ-吡嗪-κN:κN′-二[五氨合铁(II)]离子",
  "μ-pyrazine-κN:κN′-bis[pentaammineiron(II)]"
 ],
 [
  "pd0",
  "[Pd]1234.c5ccccc5P->1(c5ccccc5)c5ccccc5.c5ccccc5P->2(c5ccccc5)c5ccccc5.c5ccccc5P->3(c5ccccc5)c5ccccc5.c5ccccc5P->4(c5ccccc5)c5ccccc5",
  "四(三苯基膦)合钯(0)",
  "tetrakis(triphenylphosphane)palladium(0)"
 ],
 [
  "ni0",
  "[Ni]1234.[O+]#[C-]->1.[O+]#[C-]->2.[O+]#[C-]->3.[O+]#[C-]->4",
  "四羰基合镍(0)",
  "tetracarbonylnickel(0)"
 ],
 [
  "rh",
  "[Rh+]1234.[Cl-]->1.c5ccccc5P->2(c5ccccc5)c5ccccc5.c5ccccc5P->3(c5ccccc5)c5ccccc5.c5ccccc5P->4(c5ccccc5)c5ccccc5",
  "氯·三(三苯基膦)合铑(I)",
  "chloridotris(triphenylphosphane)rhodium(I)"
 ]
];
const read=async f=>new Uint8Array(fs.readFileSync('frontend/dist/lib/opsin/'+f));
const model=(mol,claim=false)=>{
  const d=new Doc();if(claim)mol.props=[['OPENDRAW_MULTICENTRE','mu']];
  addMolToDoc(d,mol);return d;
};
const prep=d=>namingInputGroup(d,namingGroups(d,[...d.atoms.keys()])[0]);
const names=p=>Object.fromEntries(['zh','en'].map(l=>{
  const r=namePreparedStructure(p,l);assert.ok(r.ok,r.reason||p.reason);return [l,r.name];
}));
const keys=new Set(),labels=new Set();
function checkInk(d,id){
  const {short,hidden,collisions}=inkQuality(d,d.style.bondLength);
  assert.deepEqual([short,hidden,collisions],[0,0,0],id);
}
async function round(s,expected){
  const p=rt.input(s);assert.ok(p.input,p.reason);
  const pair=names(p);
  if(expected)assert.deepEqual(pair,expected);
  const k=rt.canonical(s);assert.ok(k);keys.add(k);labels.add(pair.zh);labels.add(pair.en);
  for(const seed of [73,379])assert.deepEqual(names({input:permuteInput(p.input,seed)}),pair);
  for(const text of Object.values(pair)){
    const q=await readName(text,read);assert.ok(q.smiles,text);
    assert.equal(q.source,'coordination',text);
    assert.equal(rt.canonical(q.smiles),k,text);
  }
}
let layouts=0,exchange=0;
for(const [id,s,zh,en] of cases){
  const pair={zh,en};
  await round(s,pair);
  const mol=smilesToMol(s),d=model(structuredClone(mol),zh.includes('μ'));
  const p=prep(d);
  if(zh.includes('μ'))assert.equal(p.input?.declaration?.value,'mu',id);
  assert.deepEqual(names(p),pair);
  checkInk(d,id);layouts++;
  if(zh.includes('μ'))for(const seed of [51,367,991]){
    const sample=permuteInput(mol,seed),arranged=chelateLayout(sample);
    assert.ok(arranged,id);
    assert.deepEqual(arranged.bonds,sample.bonds);
    const other=model(arranged);checkInk(other,id+seed);layouts++;
    assert.deepEqual(names(prep(other)),pair);
  }
  const saved=Doc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
  assert.deepEqual(names(prep(saved)),pair);
  const sdf=makeSdf(saved);assert.ok(sdf.includes('V3000'));
  const check=await callTool('opendraw_name_structure',{format:'sdf',structure:sdf});
  assert.deepEqual(check.structuredContent?.names,pair,JSON.stringify(check.content).slice(0,250));exchange++;
  for(const name of [zh,en]){
    const inverse=await callTool('opendraw_structure_from_name',{name});
    const mol=inverse.structuredContent?.mol;assert.ok(mol?.includes('V3000'),name+JSON.stringify(inverse.content).slice(0,180));
    const result=await callTool('opendraw_name_structure',{format:'mol',structure:mol});
    assert.deepEqual(result.structuredContent?.names,pair,id);exchange++;
  }
}
const sm=(m,d,bridges,term=[],hub='')=>{let label=60;const labels=Array(d).fill(''),parts=[];function attach(raw,ends){let k=0;const split=raw.split('@').length===3&&ends.length===2;parts.push(raw.replaceAll('@',()=>(split?[ends[k++]]:ends).map(i=>{const t='%'+(++label);labels[i]+=t;return '->'+t}).join('')))}if(hub)attach(hub,labels.map((_,i)=>i));for(let i=0;i<d;i++)for(let j=i+1;j<d;j++)for(const b of bridges)attach(b,[i,j]);for(let i=0;i<d;i++)for(const t of term)attach(t,[i]);return [...labels.map(l=>'['+m+']'+l),...parts].join('.') };
const co='[C-]@#[O+]';
for(const [metal,degree] of [['Ni',4],['Fe',5],['Mo',6],['W',6],['Cr',6],['Ru',5],['Os',5],['Pd',4],['Pt',4]]){
  for(let k=0;k<=2;k++)await round(sm(metal,1,[],Array(degree-k).fill(co).concat(Array(k).fill('CP@(C)C'))));
}
for(const sub of ['C','F','Cl','OC','C(F)(F)F'])for(let n=0;n<3;n++){
  const r='c1'+'c'.repeat(n+1)+'('+sub+')'+'c'.repeat(4-n)+'1',p='P@('+r+')('+r+')'+r;
  for(const m of ['Pd','Pt','Ni'])await round(sm(m,1,[],[p,p]));
}
for(const metal of ['Pt+2','Pd+2','Ni+2','Cu+2','Zn+2'])for(const b of [
  '[Br-]@','[Cl-]@','[OH-]@','[I-]@','[F-]@','C[O-]@','CC[O-]@','[S-2]@','[O-2]@',
  'c1ccccc1[O-]@','C[S-]@','[NH2-]@','CC(=O@)[O-]@','[O-]@C(=O)[O-]@','[N-]@=[N+]=[N-]@'
])await round(sm(metal,2,[b,b],['[NH3]@','[Cl-]@']));
for(const b of ['C','CC','CCC','CC(C)','CC(C)(C)','FC(F)(F)','ClC','c1ccccc1','Fc1ccc(cc1)','Brc1ccc(cc1)']){
  const a=b+'C(=O@)[O-]@';
  await round(sm('Cu+2',2,[a,a,a,a],['n@1ccccc1']));
  await round(sm('Fe+3',3,[a,a],['O@'],'[O-2]@'));
}
for(const b of ['n@1ccn@cc1','n@1ccc(-c2ccn@cc2)cc1','[NH2]@CC[NH2]@','N@12CCN@(CC1)CC2',
  'c1ccccc1P@(c1ccccc1)CP@(c1ccccc1)c1ccccc1','[O-]@S(=O)(=O)[O-]@'])
  await round(sm('Ru+2',2,[b],Array(5).fill('[NH3]@')));
assert.equal(labels.size,2*keys.size);
let denied=0;
function reject(input){
  for(const lang of ['en','zh']){
    const result=rt.nameStructure(input,lang);
    assert.ok(!result.ok&&!result.error,'rejection '+denied+' '+JSON.stringify(result).slice(0,180));
  }
  denied++;
}
for(const mutate of [
  g=>{const b=g.bonds.find(e=>e.order===9);[b.a,b.b]=[b.b,b.a];},
  g=>{g.bonds.pop();},g=>{g.atoms.find(a=>a.el==='Pd').el='Pt';},
  g=>{g.atoms.find(a=>a.el==='N').iso=15;},g=>{g.atoms.find(a=>a.el==='N').rad=1;},
  g=>{g.squarePlanar='square-cis';},g=>{g.unknownStereo=true;},
  g=>{g.cip.atoms.push([0,'(R)']);},g=>{g.cip.atoms.push([0,'(?)']);},
  g=>{g.bonds.find(b=>b.order===9).order=1;},
  g=>{g.declaration={field:'OPENDRAW_MULTICENTRE',value:'mu+eta'};}
]){
  const g=rt.input(cases[0][1]).input;mutate(g);reject(g);
}
for(const s of [cases[8][1],cases[9][1],'c1ccccc1']){
  const g=rt.input(s).input;g.declaration={field:'OPENDRAW_MULTICENTRE',value:'mu'};reject(g);
}
for(const text of [cases[0][2].replace('二-','三-'),cases[1][2].replace('κO:','κN:'),cases[5][2].replace('μ₃','μ₄'),
  cases[4][3].replace('chlorido','bad'),cases[9][2].replace('四','五'),'四氨合钯(0)离子','四氨合钯(0)','tetraamminepalladium(0)','pentacarbonylnickel(0)']){
  assert.equal(coordinationStructure(text),null,text);
  assert.ok(!(await readName(text,read)).smiles,text);denied++;
}
console.log({structures:keys.size,uniqueNames:labels.size,layouts,exchange,denied});
