// Compare each contracted drawing against an independently specified structure.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc, buildGraph, docToMolfile, identifiers, parseChemText, smilesToMol} from '../frontend/dist/js/io.js';
import {summarize, hrmsIons, siFormulaText, unsaturation} from '../frontend/dist/js/chem.js';
import {docToCdxml} from '../frontend/dist/js/cdxml.js';
import {makeSdf, makeSmiles, makeSvg} from '../frontend/dist/js/exporter.js';
import {makeSrc, nameSrc, nameStale, recordStale, exportRecord} from '../frontend/dist/js/identity.js';
import {namingGroups, namingInputGroup} from '../frontend/dist/js/namer.js';

const runtime = await createRuntime();
function drawing(label, props, attached) {
  const doc = new Doc(), root = doc.addAtom(0,0,{label,...props});
  if (attached) doc.addBond(root.id,doc.addAtom(30,0).id);
  return doc;
}
function explicit(smiles) {
  const doc = new Doc();
  addMolToDoc(doc,smilesToMol(smiles),{record:false});
  return doc;
}
function prepared(doc) {
  return namingInputGroup(doc,namingGroups(doc,doc.atoms.keys())[0]);
}
function verify(doc,truth,label) {
  const got=summarize(doc), expected=summarize(truth);
  assert.deepEqual(got.total.counts,expected.total.counts,label);
  assert.equal(got.total.charge,expected.total.charge,label);
  assert.deepEqual(got.total.isoMass,expected.total.isoMass,label);
  assert.equal(siFormulaText(got.total.counts,got.total.isoMass),siFormulaText(expected.total.counts,expected.total.isoMass),label);
  assert.ok(Math.abs(got.masses.exact-expected.masses.exact)<1e-8,label);
  assert.ok(Math.abs(got.masses.mw-expected.masses.mw)<1e-8,label);
  assert.deepEqual(hrmsIons(got.total).map(i=>i.formula),hrmsIons(expected.total).map(i=>i.formula),label);
  const id=identifiers(doc), ref=identifiers(truth);
  assert.equal(id.smiles,ref.smiles,label);
  assert.equal(id.key,ref.key,label);
  for(const lang of ['en','zh']){
    const a=prepared(doc),b=prepared(truth);
    assert.equal(!!a.input,!!b.input,label);
    if (!a.input) continue;
    const an=runtime.nameStructure(a.input,lang), bn=runtime.nameStructure(b.input,lang);
    assert.equal(an.ok,bn.ok,label);
    if (an.ok) assert.equal(an.name,bn.name,label);
  }
}
for(const [label,props,attached,smiles] of [
  ['OMe',{iso:18},true,'C[18O]C'], ['MeO',{iso:18},true,'C[18O]C'],
  ['Et',{iso:13},true,'C[13CH2]C'], ['Et',{iso:13},false,'C[13CH3]'],
  ['Ph',{rad:1},false,'[c]1ccccc1'], ['Et',{hc:1,rad:1},true,'C[CH]C'],
  ['OMe',{iso:18,charge:1,hc:1},true,'C[18OH+]C'],
  ['Me',{hc:2,rad:2},false,'[CH2]'], ['OMe',{},true,'COC'],
]) {
  const doc=drawing(label,props,attached), truth=explicit(smiles);
  verify(Doc.fromJSON(doc.toJSON()),truth,label);
  const graph=buildGraph(doc),root=graph.atoms[0];
  for(const field of ['iso','charge','rad']) assert.equal(root[field],props[field] || 0,label);
  assert.equal(unsaturation(summarize(doc).total),props.rad ? null : unsaturation(summarize(truth).total),label);
  const cdxml=docToCdxml(doc),inner=cdxml.match(/NodeType="Fragment"[^>]*><fragment[^>]*>(<n [^>]+>)/)[1];
  if(props.iso) {
    assert.ok(inner.includes('Isotope="'+props.iso+'"'),label);
    const drawnSegments = [...makeSvg(doc).matchAll(/<(text|tspan)\b[^>]*>([^<>]+)<\/\1>/g)];
    assert.ok(drawnSegments.some(([, , value]) => value === props.iso + root.el), label);
  }
  if(props.rad) assert.ok(inner.includes('Radical="'+(props.rad===1?'Doublet':'Triplet')+'"'),label);
  if(props.charge) assert.ok(inner.includes('Charge="'+props.charge+'"'),label);
  assert.ok(inner.includes('NumHydrogens="'+root.h+'"'),label);
  for(const version of ['V2000','V3000']) {
    for(const text of [docToMolfile(doc,null,{version}).molblock,makeSdf(doc,null,{version})]) {
      const read=new Doc();addMolToDoc(read,parseChemText(text).mols[0],{record:false});
      verify(read,truth,label+' '+version);
    }
  }
}
for(const label of ['C3H7O2','R1']) {
  const doc=drawing(label,{iso:18},true);
  assert.equal(summarize(doc).total.unknown.length,1);
  assert.ok(Number.isNaN(summarize(doc).masses.exact));
  assert.equal(identifiers(doc).smiles,null);
  assert.match(prepared(doc).reason,/定位/);
  for(const write of [docToMolfile,makeSdf,makeSmiles,docToCdxml]) assert.throws(()=>write(doc),/定位/);
}
const missing=drawing('OMe',{iso:500},true);
assert.ok(Number.isNaN(summarize(missing).masses.exact));
assert.deepEqual(summarize(missing).total.isoMissing,['500O']);
const bad=drawing('OMe',{hc:4},true);
assert.match(prepared(bad).reason,/价态/);

// A SUP display label may cover several real atoms. Their original
// positions remain authoritative, including an isotope away from its root.
for (const smiles of ['C[18O]C','CO[13CH3]','C[OH+]C']) {
  const truth=explicit(smiles), raw=docToMolfile(truth,null,{version:'V3000'}).molblock;
  const file=raw.replace('M  V30 COUNTS 3 2 0','M  V30 COUNTS 3 2 1').replace('M  V30 END CTAB',[
    'M  V30 BEGIN SGROUP','M  V30 1 SUP 0 ATOMS=(2 2 3) XBONDS=(1 1) LABEL=OMe','M  V30 END SGROUP','M  V30 END CTAB'
  ].join('\n'));
  const doc=new Doc();addMolToDoc(doc,parseChemText(file).mols[0],{record:false});
  assert.equal(doc.atoms.size,3);
  verify(doc,truth,'decorated SUP '+smiles);
}

// These are the signatures and canonical identities saved by the old code.
for(const [label,props,attached,key,topo,smi,changed] of [
  ['OMe',{iso:18},1,'a8559870c71ed4b3','807ff294ef455e7c','COC',true],
  ['Et',{iso:13},1,'32aaab0787b608db','803bda4cb3c1980c','CCC',true],
  ['Ph',{rad:1},0,'947b07e9d7457de7','caac5a4e778b96c4','c1ccccc1',true],
  ['Et',{hc:1},1,'6776c9dff4167cfb','e81a690da7844961','CCC',true],
  ['SnBu3',{},0,'b9d08d33555b9302','e6c674fcccc3889b','CCCC[SnH](CCCC)CCCC',true],
  ['OMe',{},1,'c3d83880cee7d648','181bb7d107c3ae84','COC',false]
]) {
  const doc=drawing(label,props,attached),ids=[...doc.atoms.keys()];
  const rec=doc.addRecord('old name',[['FORMULA','old'],['NOTE','handwritten value']]);
  for(const a of doc.atoms.values()) a.rec=rec.id;
  doc.touch();
  const src={key,topo,geo:'488bdcb81aee8d83',smi,rd:'id2/2023.09.2'};
  rec.src={...src,via:'lookup',fields:['FORMULA'],nameAuto:true};
  const t=doc.addText(0,50,'old name',{gen:{atoms:ids,src:{...src},ver:17,eng:'OpenDraw 1.0.41',lang:'en'}});
  assert.equal(nameStale(doc,t),changed?'changed':null,label);
  assert.equal(recordStale(doc,rec),changed,label);
  assert.ok(exportRecord(doc,rec).props.some(([k,v])=>k==='NOTE' && v==='handwritten value'),label);
  assert.equal(nameStale(doc,doc.addText(0,80,'handwritten caption')),null,label);
  t.gen.src=nameSrc(doc,ids); t.gen.ver=18;
  rec.src=makeSrc(doc,ids,{fields:['FORMULA'],nameAuto:true});
  doc.touch();
  assert.equal(recordStale(doc,rec),false,label);
  assert.equal(nameStale(doc,t),null,label);
}
console.log('Abbreviation anchors: reference structures, masses, naming, identifiers, file formats and saved identities passed.');
