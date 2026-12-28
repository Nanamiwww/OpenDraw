// Independent structures, identities and document references. UI actions,
// fault injection and the read-only 16D comparison live in the companion CJS.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText} from '../frontend/dist/js/native-file.js';
import {addMolToDoc,smilesToMol,identifiers,parseChemText,docToMolfile} from '../frontend/dist/js/io.js';
import {summarize} from '../frontend/dist/js/chem.js';
import {makeSvg} from '../frontend/dist/js/exporter.js';
import {docToCdxml} from '../frontend/dist/js/cdxml.js';
import {rdkit,setRDKit} from '../frontend/dist/js/rdkit.js';
import {nameSrc,makeSrc,recordStale} from '../frontend/dist/js/identity.js';
import {sameGroup,groupDefinition} from '../frontend/dist/js/nicknames.js';
import {readMeasurements} from '../frontend/dist/js/worksheet-data.js';
import {contractionPreview,terminalAbbreviations,guardExpansion} from '../frontend/dist/js/abbr-contract.js';
import {canExtend} from '../frontend/dist/js/bond-placement.js';
import {orientationPlan,rotateDrawing} from '../frontend/dist/js/drawing-orientation.js';

await createRuntime();
const draw=smiles=>{
  const doc=new Doc();
  addMolToDoc(doc,smilesToMol(smiles));
  return doc;
};
const save=doc=>nativeText(doc,raw=>Doc.fromJSON(raw));
const roundtrip=doc=>Doc.fromJSON(JSON.parse(save(doc)));
const id=doc=>{
  const {smiles,inchi,key,rdkitOk}=identifiers(doc), {total,masses}=summarize(doc);
  assert.ok(rdkitOk && smiles);
  return {smiles,inchi,key,formula:total.counts,charge:total.charge,mass:masses.exact.toFixed(7)};
};
const choices=(doc,i,j)=>terminalAbbreviations(doc,doc.bondBetween(i,j));
const samples=[
  ['NC(=O)OC(C)(C)C',1,2,'Boc'],
  ['NC(=O)OCc1ccccc1',1,2,'Cbz'],
  ['NC(=O)OCC1c2ccccc2-c2ccccc12',1,2,'Fmoc'],
  ['CCO[Si](C)(C)C(C)(C)C',3,4,'TBS'],
  ['CCO[Si](C)(C)C(C)(C)C',2,3,'OTBS'],
  ['CCO[Si](C(C)C)(C(C)C)C(C)C',2,3,'OTIPS'],
  ['CC(=O)O[C@@H](F)Cl',4,5,'OAc'],
  ['CC(=O)O[C@H](F)Cl',4,5,'OAc'],
  ['Cc1ccc(S(=O)(=O)OCC)cc1',9,10,'OTs'],
  ['F/C=C/OC(C)=O',3,4,'OAc'],['F/C=C\\OC(C)=O',3,4,'OAc'],
  ['CC(C)c1ccccc1',2,4,'iPr','Pr'],
  ['CCCc1ccccc1',3,4,'Pr','iPr'],
  ['N#CSCc1ccccc1',3,4,'SCN','NCS'],
  ['N#COCc1ccccc1',3,4,'OCN','NCO'],
  ['N#Cc1ccc(OC)cc1',2,3,'PMP'],
  ['O=[N+]([O-])c1ccccc1',2,4,'NO2'],
  ['CC(c1ccccc1)C',2,3,'Ph'],
  ['C[C@@H](O)C(=O)O',2,4,'COOH'],
];
for(const [smiles,i,j,text,forbidden] of samples){
  const d=draw(smiles),original=save(d),before=id(d);
  const all=choices(d,i,j),chosen=all.find(c=>c.text===text);
  assert.ok(chosen,smiles+' wanted '+text+', got '+all.map(c=>c.text));
  if(forbidden)assert.ok(!all.some(c=>c.text===forbidden));
  assert.equal(save(d),original,'a preview must not edit the canvas');
  assert.deepEqual(id(chosen.preview),before,smiles);
  const loaded=roundtrip(chosen.preview);
  assert.deepEqual(id(loaded),before,smiles);
  assert.equal(canExtend(loaded,chosen.group.attach),false,'cannot auto-grow on an occupied label');
  assert.equal(makeSvg(loaded),makeSvg(chosen.preview));
  assert.match(docToCdxml(loaded),/NodeType="Fragment"/);
  for (const version of ['V2000','V3000']) {
    const read=new Doc();
    const mol=docToMolfile(loaded,null,{version}).molblock;
    addMolToDoc(read,parseChemText(mol).mols[0]);
    assert.deepEqual(id(read),before,text+' '+version);
  }
  const axis=loaded.bondBetween(i,j);
  const sel={atoms:new Set(),bonds:new Set([axis.id]),arrows:new Set(),graphics:new Set(),texts:new Set()};
  rotateDrawing(loaded,orientationPlan(loaded,sel),'axis',37.5);
  assert.deepEqual(id(roundtrip(loaded)),before,'orientation of '+text);
}
// Directed stereo lives at the narrow end. A wedge from the parent must
// survive exactly, including its orientation, style, and molecular handedness.
for(const stereo of ['wedge','hashw','wavy','bold','dash']){
  const d=draw('CC(=O)OC(F)Cl'),bond=d.bondBetween(4,5);
  Object.assign(bond,{a:5,b:4,stereo});d.touch();
  const before=id(d),{preview}=choices(d,4,5).find(c=>c.text==='OAc');
  assert.deepEqual(preview.bonds.get(bond.id),bond);
  assert.deepEqual(id(roundtrip(preview)),before);
  if(stereo==='wedge'||stereo==='hashw')assert.match(before.smiles,/@/);
}
const target=()=>draw('CC(=O)OC(F)Cl');
const group={ids:new Set([1,2,3,4]),parent:5,attach:4,inside:true};
const blocked=[
  ['ring decoration',d=>d.addGraphic('link',{a:[2],b:[6],style:'dash'})],
  ['atom data',d=>d.dataGroups.push({name:'Observation',value:'5.0 ppm',atoms:[3]})],
  ['panel',d=>d.addText(12,28,'A',{panelFor:1})],
  ['highlights',d=>d.atoms.get(2).hl='#ffe39a'],
  ['group',d=>d.atoms.get(2).grp=1],
  ['lone pair',d=>d.atoms.get(3).lp=1],
  ['import decoration',d=>d.bondBetween(2,3).dbl='left'],
  ['bond style',d=>d.bondBetween(1,2).stereo='bold'],
  ['unknown stereo',d=>d.bondBetween(1,2).stereo='wavy'],
  ['stereo at the attachment',d=>d.bondBetween(4,5).stereo='wedge'],
  ['mixed records',d=>d.atoms.get(2).rec=d.addRecord('Other',[]).id],
  ['fixed atoms',d=>d.editRules={pins:[1]}],
  ['locked bonds',d=>d.editRules={locks:{bonds:[d.bondBetween(2,3).id]}}],
  ['generated name',d=>d.addText(32,58,'Synthetic',{gen:{lang:'en',ver:18,atoms:[...d.atoms.keys()],src:nameSrc(d,d.atoms.keys())}})],
  ['listed atom',d=>d.atoms.get(3).iso=18],
  ['radical',d=>d.atoms.get(1).rad=1],
  ['counted hydrogen',d=>d.atoms.get(1).hc=3],
  ['unknown anchor',d=>d.atoms.get(6).label='R1'],
  ['worksheet',d=>d.measurements=readMeasurements(d,[{step:0,ids:[...d.atoms.keys()],role:'in',amount:'1.20',unit:'mg',coeff:'1',strength:'',purity:'100'}])],
];
for(const [why,change] of blocked){
  const d=target();change(d);d.touch();const before=save(d);
  assert.throws(()=>contractionPreview(d,group,'OAc'),undefined,why);
  assert.throws(()=>choices(d,4,5),undefined,why);
  assert.equal(save(d),before,why);
}
{
  const d=target(),rec=d.addRecord('Test',[['FORMULA','C3H4ClFO2'],['Notes','untouched']]);
  for(const atom of d.atoms.values())atom.rec=rec.id;
  d.touch();rec.src=makeSrc(d,d.atoms.keys(),{fields:['FORMULA'],nameAuto:true,recId:rec.id});
  d.addText(4,48,'Free note');d.addText(35,38,'B',{panelFor:5});
  d.dataGroups.push({name:'Observation',value:'0.40 ppm',atoms:[6]});
  const before=d.toJSON(),out=roundtrip(contractionPreview(d,group,'OAc')),after=out.toJSON();
  assert.equal(recordStale(out,out.records.get(rec.id)),false);
  for(const k of ['records','texts','dataGroups'])assert.deepEqual(after[k],before[k]);
}
{
  // Custom definitions can carry an explicitly wedged centre. Its original
  // wedge on the cut bond has to migrate into the definition, never disappear.
  const d=draw('OCC[C@H](F)Cl'),link=d.bondBetween(3,4);
  for(const bond of d.bonds.values())bond.stereo='';
  Object.assign(link,{a:4,b:3,stereo:'wedge'});d.touch();
  const g={ids:new Set([4,5,6]),parent:3,attach:4,inside:true},def=groupDefinition(d,g);
  const newDoc=roundtrip(contractionPreview(d,g,'Chfc',def));
  assert.equal(newDoc.bondBetween(3,4).stereo,'');
  assert.equal(newDoc.atoms.get(4).nick.bonds.filter(b=>b[3]).length,1);
  assert.deepEqual(id(newDoc),id(d));
  d.atoms.get(4).mdlRelative=-4;d.touch();assert.throws(()=>groupDefinition(d,g),/混合/);
}
{
  const d=target(),saved=rdkit(),def=groupDefinition(d,group),before=save(d);
  try{
    setRDKit(null);assert.equal(sameGroup(d,group,'OAc'),null);
    for(const fn of [()=>groupDefinition(d,group),()=>contractionPreview(d,group,'OAc'),()=>contractionPreview(d,group,'TestX',def),()=>choices(d,4,5)])
      assert.throws(fn,/化学引擎/);
    assert.equal(save(d),before);
  }finally{setRDKit(saved);}
}
{
  const d=draw('C1CCCCC1');assert.throws(()=>choices(d,1,2),/没有匹配/);
  const alkene=draw('CC=CC');assert.throws(()=>choices(alkene,2,3),/单键/);
  const isolated=new Doc(),r=isolated.addAtom(0,0,{label:'R'}),n=isolated.addAtom(14,0,{el:'N'}),c=isolated.addAtom(21,12);
  isolated.addBond(r.id,n.id);isolated.addBond(n.id,c.id);
  assert.equal(groupDefinition(isolated,{ids:new Set([n.id,c.id]),attach:n.id,parent:r.id,inside:false}).atoms[0][0],'N');
  const d2=target(),normal=guardExpansion(d2,new Map());
  assert.doesNotThrow(()=>normal(new Map()));
}
console.log('Verified '+samples.length+' terminal assignments with native/MOL V2000/V3000 identities, CDXML fragment tags and SVG. Checked '+blocked.length+' loss guards, directed wedges, custom stereo, R template, and unavailable engine.');
