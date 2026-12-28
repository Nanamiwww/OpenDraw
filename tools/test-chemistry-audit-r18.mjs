import {currentExample} from './rule22/revisions.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {applyLabel, addMolToDoc, buildGraph, docToMolfile, smilesToMol} from '../frontend/dist/js/io.js';
import {docToCdxml} from '../frontend/dist/js/cdxml.js';
import {analyze, eaText, hrmsIons, summarize, unsaturation} from '../frontend/dist/js/chem.js';
import {parseLabel} from '../frontend/dist/js/abbrev.js';
import {namingGroups,namingInputGroup} from '../frontend/dist/js/namer.js';
import {parseSmiles} from '../frontend/dist/js/smiles.js';
import {perfect} from '../frontend/dist/js/naming-rings.js';
import {chemicalPattern,matchesPattern} from '../frontend/dist/js/naming-graph-pattern.js';
import {rdkit,setRDKit,smilesToMolblock} from '../frontend/dist/js/rdkit.js';

const runtime=await createRuntime();
const formula=(d,counts,charge=0) => {
  const result=summarize(d);
  assert.deepEqual(result.total.counts,counts);
  assert.equal(result.total.charge,charge);
  return result;
};
for(const [label,counts] of [
  ['PtBu3',{C:12,H:27,P:1}],['NiPr2',{C:6,H:14,N:1}],['SnBu3',{C:12,H:27,Sn:1}],
  ['PtCl2',{Pt:1,Cl:2}],['NiBr2',{Ni:1,Br:2}],
]){
  const d=new Doc(); applyLabel(d,d.addAtom(0,0),label); formula(d,counts);
}
for(const [label,counts,q] of [['SO3-',{S:1,O:3},-1],['CO2-',{C:1,O:2},-1],['NMe3+',{N:1,C:3,H:9},1]]){
  const d=new Doc(); applyLabel(d,d.addAtom(0,0),label); formula(d,counts,q);
}
assert.equal(parseLabel('NH32+').kind,'generic');
assert.equal(parseLabel('Ar').kind,'generic');
assert.equal(parseLabel('[Ar]').el,'Ar');
assert.equal(parseLabel('Ts').kind,'abbr');
assert.equal(parseLabel('[Ts]').el,'Ts');
for(const [attach,order,q] of [[null,0,0],['C',1,1],['C',2,0],['Pd',9,0],['Pd',1,0]]){
  const d=new Doc(),p=d.addAtom(0,0,{label:'PPh3'});
  if(attach) d.addBond(p.id,d.addAtom(-30,0,{el:attach}).id,{order});
  assert.equal(summarize(d).total.charge,q);
  const a=buildGraph(d).atoms.find(x=>x.el==='P');
  assert.equal(a.charge,q);assert.equal(a.h,0);
  const innerP=docToCdxml(d).match(/<n [^>]*Element="15"[^>]*>/)[0];
  assert.equal(innerP.includes('Charge="1"'),q===1);
}
{
  const d=new Doc(),o=d.addAtom(0,0,{label:'OMe',charge:1});
  d.addBond(o.id,d.addAtom(30,0).id);
  formula(d,{C:2,H:7,O:1},1);
  assert.equal(buildGraph(d).atoms.reduce((n,a)=>n+a.h,0),7);
}
for(const [sm,el,nF] of [['C1CCCO1','O',0],['CCOCC','O',3],['CSC','S',0],['CN(C)C','N',0]]){
  const d=new Doc();addMolToDoc(d,smilesToMol(sm));
  const donor=[...d.atoms.values()].find(a=>a.el===el);
  const b=d.addAtom(100,100,{el:'B'}); d.addBond(donor.id,b.id,{order:9});
  for(let i=0;i<nF;i++)d.addBond(b.id,d.addAtom(125,100+i*20,{el:'F'}).id);
  assert.equal(analyze(d).info.get(b.id).h,3-nF);
  assert.deepEqual(summarize(d).errors,[]);
}
for(const e of ['Na','Mg','Al','Og']){
  const d=new Doc();d.addAtom(0,0,{el:e});formula(d,{[e]:1});
}
const sulfuric=new Doc();addMolToDoc(sulfuric,smilesToMol('OS(=O)(=O)O'));
assert.equal(unsaturation(summarize(sulfuric).total),2);
assert.equal(unsaturation({counts:{N:1,H:4},charge:1}),null);
const heavyWater=new Doc();addMolToDoc(heavyWater,smilesToMol('[2H]O[2H]'));
const water=summarize(heavyWater);
assert.match(eaText(water.total,water.ea),/D, 20\.11/);
assert.equal(hrmsIons(water.total).some(i=>i.z===-1),false);
const lightWater=new Doc();addMolToDoc(lightWater,smilesToMol('[1H]O[1H]'));
assert.equal(hrmsIons(summarize(lightWater).total).find(i=>i.z===-1).formula,'¹HO');
assert.throws(()=>parseSmiles('c1cccc1'));

// Observe the input passed to the real RDKit when it locates an unspecified
// double bond beside a specified one. The CX property includes a literal space.
const real=rdkit(),seen=[];
setRDKit(new Proxy(real,{get(target,key){
  return key==='get_mol' ? (input,...args)=>{seen.push(input);return target.get_mol(input,...args);} : target[key];
}}));
try {
  const suffix=' |atomProp:0.note.test value|';
  assert.ok(smilesToMolblock('F/C=C/C=C(F)Cl'+suffix));
  assert.ok(seen.includes('FC=CC=C(F)Cl'+suffix));
} finally {setRDKit(real);}
{
  const fresh=await import('../frontend/dist/js/rdkit.js?first-load-retry');
  const original=globalThis.initRDKitModule;
  let attempts=0;
  try {
    globalThis.initRDKitModule=async()=>{if(++attempts===1)throw Error('test load failure');return real;};
    await assert.rejects(fresh.loadRDKit(),/test load failure/);
    assert.equal(await fresh.loadRDKit(),real);
    assert.equal(fresh.rdkitError(),null);
    assert.equal(attempts,2);
  } finally {
    if (original===undefined) delete globalThis.initRDKitModule;
    else globalThis.initRDKitModule=original;
  }
}

// Enumerate every perfect matching of a specified conjugated carbon or
// nitrogen core. Only bond orders change; atom coordinates and IDs persist.
function drawings(smiles,elements) {
  const mol=smilesToMol(smiles);
  const core=new Set(mol.bonds.filter(b=>b.order===2 && [b.a,b.b].every(id=>elements.includes(mol.atoms[id].el))).flatMap(b=>[b.a,b.b]));
  const edges=mol.bonds.flatMap((b,i)=>core.has(b.a)&&core.has(b.b)?[i]:[]);
  const result=[];
  function visit(left, doubles) {
    if(!left.size){
      const copy=structuredClone(mol);
      for(const i of edges)copy.bonds[i].order=doubles.has(i)?2:1;
      result.push(copy); return;
    }
    const [a]=left;
    for(const i of edges){
      const bond=mol.bonds[i];
      if(bond.a!==a && bond.b!==a)continue;
      const b=bond.a===a?bond.b:bond.a;
      if(!left.has(b))continue;
      const next=new Set(left);next.delete(a);next.delete(b);
      visit(next,new Set([...doubles,i]));
    }
  }
  visit(core,new Set());
  return result;
}
function both(d) {
  const group=namingGroups(d,[...d.atoms.keys()])[0];
  const {input}=namingInputGroup(d,group);
  return ['en','zh'].map(lang=>{
    const r=runtime.nameStructure(input,lang);
    assert.equal(r.ok,true,r.reason);
    return r.name;
  });
}
const pdi=JSON.parse(readFileSync(new URL('./fixtures/material-parent-pairs.json',import.meta.url))).map(currentExample).find(r=>r.id==='PDI-1100');
const forms=drawings(pdi.s,['C']);
assert.equal(forms.length,9);
const canonical=runtime.canonical(pdi.s);
for(const mol of forms) {
  const d=new Doc();addMolToDoc(d,mol);
  assert.equal(runtime.canonical(docToMolfile(d).molblock),canonical);
  assert.deepEqual(both(d),[pdi.en,pdi.zh]);
}
for (const [sm,metal,n,atoms,total] of [
  ['n1ccccc1-c2ccccn2','Ru',3,['C','N'],4],
  ['n1cccc2ccc3cccnc3c12','Zn',2,['C','N'],5],
  ['[NH+]1c2ccccc2Sc2ccccc21',null,1,['C'],4],
]) {
  const forms=drawings(sm,atoms);assert.equal(forms.length,total);
  let reference;
  for(const form of forms) {
    const d=new Doc(), m=metal&&d.addAtom(0,0,{el:metal,charge:2});
    for(let k=0;k<n;k++){
      const f=addMolToDoc(d,k===0?form:structuredClone(forms[0]),{record:false,center:{x:k*100,y:0}});
      if(m) for(const id of f.atoms.filter(id=>d.atoms.get(id).el==='N'))d.addBond(id,m.id,{order:9});
    }
    const names=both(d);
    if(reference)assert.deepEqual(names,reference);else reference=names;
  }
}
const pyridine=chemicalPattern('[n:1]1ccccc1');
const asInput=s=>{
  const g=parseSmiles(s);
  return g.atoms.map((a,i)=>({...a,rad:0,nb:a.nbrs.map(j=>({
    to:j,o:g.bonds.find(b=>b.a===i&&b.b===j || b.a===j&&b.b===i).order
  }))}));
};
const reduced=asInput('N1CCCCC1');
assert.equal(matchesPattern(reduced,reduced.map((_,i)=>i),pyridine,new Set([0])),false);
const disturbed=asInput('n1ccccc1'), ids6=disturbed.map((_,i)=>i);
assert.ok(matchesPattern(disturbed,ids6,pyridine,new Set([0])));
// Keep the same ring, elements, H counts and total number of doubles, but
// place two doubles on one vertex. This is not an equivalent Kekulé form.
for (const id of [1,3]) {
  const b=disturbed[id].nb.find(x=>x.o===(id===1?2:1));
  b.o=3-b.o;
  disturbed[b.to].nb.find(x=>x.to===id).o=b.o;
}
assert.equal(matchesPattern(disturbed,ids6,pyridine,new Set([0])),false);

// All 32,768 labelled six-vertex undirected graphs, including odd rings,
// disconnected graphs and blossoms. Compare with independent exhaustive pairing.
function possible(nodes,edges) {
  if(!nodes.length)return true;
  const [a,...rest]=nodes;
  return rest.some(b=>edges.get(a).includes(b)&&possible(rest.filter(i=>i!==b),edges));
}
const ids=[0,1,2,3,4,5],pairs=ids.flatMap(i=>ids.filter(j=>j>i).map(j=>[i,j]));
for(let mask=0;mask<1<<pairs.length;mask++){
  const rnb=new Map(ids.map(i=>[i,[]]));
  for(const [k,[a,b]] of pairs.entries())if(mask&(1<<k)){rnb.get(a).push(b);rnb.get(b).push(a);}
  assert.equal(perfect({rnb},ids),possible(ids,rnb));
}
console.log('Rule 18 chemistry: abbreviations, dative boranes, isotope reporting, graph matching and equivalent drawings verified.');
