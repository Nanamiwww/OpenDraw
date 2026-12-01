import assert from 'node:assert/strict';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol,addMolToDoc,parseChemText,identifiers} from '../frontend/dist/js/io.js';
import {makeMol,makeSdf,makeSmiles,makeCdxml} from '../frontend/dist/js/exporter.js';
import {namingInputGroup,namingGroups,namingSnapshot} from '../frontend/dist/js/namer.js';
import {nameSrc,nameStale} from '../frontend/dist/js/identity.js';
const rt=await createRuntime();
const axial='OPENDRAW_AXIAL_STEREO',co='OPENDRAW_COCRYSTAL',binol='Oc1ccc2ccccc2c1-c1c(O)ccc2ccccc12';
function from(m){const d=new Doc();addMolToDoc(d,m);return d;}
function sample(smiles,fields){
 const mol=smilesToMol(smiles);mol.props=fields;return from(mol);
}
const group=d=>namingGroups(d,[...d.atoms.keys()])[0];
function check(d,en,zh){
 const ids=[...d.atoms.keys()],g=group(d),snap=namingSnapshot(d,g);
 const sdf=makeSdf(d);const copies=[d,d.clone(),from(parseChemText(sdf).mols[0])];
 if(snap.snapshot)copies.push(Doc.fromJSON(snap.snapshot));
 const paste=new Doc();paste.insertFragment(d.extract({atoms:ids}));copies.push(paste);
 for(const copy of copies){
   const prep=namingInputGroup(copy,group(copy));
   for(const input of prep.input?[prep.input,permuteInput(prep.input,8791)]:[null]){
     for(const [lang,n] of [['en',en],['zh',zh]]){
       const r=input?rt.nameStructure(input,lang):prep;
       if(n)assert.equal(r.name,n,r.reason);
       else assert.ok(!r.ok&&!r.error&&r.reason);
     }
   }
 }
 for(const fn of [makeMol,makeSmiles,makeCdxml])assert.throws(()=>fn(d),/声明|构型/);
 assert.equal(identifiers(d,ids).smiles,null);
 assert.throws(()=>d.extract({atoms:ids.slice(1)}),/声明|记录/);
}
for(const val of ['Ra','Sa']){
 const d=sample(binol,[[axial,val]]),s=val==='Ra'?'(Rₐ)-':'(Sₐ)-';
 check(d,s+'[1,1′-binaphthalene]-2,2′-diol',s+'1,1′-联萘-2,2′-二酚');
 const ids=[...d.atoms.keys()],label=d.addText(0,0,s+'1,1′-联萘-2,2′-二酚',{gen:{lang:'zh',atoms:ids,src:nameSrc(d,ids),ver:17}});
 assert.equal(nameStale(d,label),null);
 d.records.values().next().value.props[0][1]=val==='Ra'?'Sa':'Ra';d.touch();assert.equal(nameStale(d,label),'changed');
}
check(sample('c1ccccc1-c1ccccc1',[[axial,'Ra']]));
check(sample(binol,[[axial,'?']]));
check(sample('CC(=O)O.O=C(O)c1ccccc1.O=C(O)c1ccccc1',[[co,'1/2']]),'acetic acid—benzoic acid cocrystal (1/2)','乙酸·苯甲酸共晶(1/2)');
check(sample('CC(=O)O.O=C(O)c1ccccc1.O=C(O)c1ccccc1',[[co,'2/1']]));
check(sample('CC(=O)O.CC(=O)O',[[co,'1/1']]));
check(sample('NCC(=O)O.O=C(O)c1ccccc1',[[co,'1/1'],['OPENDRAW_SOLVATE','water 1']]));
check(sample('[CH2]c1ccccc1',[['OPENDRAW_SPIN_MULTIPLICITY','2']]));
check(sample('CCO.O',[['OPENDRAW_OCCUPANCY','variable']]));
check(sample('c1ccccc1',[['OPENDRAW_MULTICENTRE','eta']]));
console.log('Explicit crystal, axial, spin and multicentre fields passed native, SDF, clipboard, identity and lossy-export controls.');
