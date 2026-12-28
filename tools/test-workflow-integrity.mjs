// End-to-end regression cases for stale evidence, transferable fragments
// and numerical inputs. All sources are constructed here or public samples.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {Editor} from '../frontend/dist/js/editor.js';
import {mappedDepictionIdentity} from '../frontend/dist/js/rdkit.js';
import {writeMolfile} from '../frontend/dist/js/molfile.js';
import {addMolToDoc,applyLabel,smilesToMol,buildGraph} from '../frontend/dist/js/io.js';
import {analysisGroups} from '../frontend/dist/js/stoichiometry.js';
import {documentMeasurements,readMeasurements,worksheetCell} from '../frontend/dist/js/worksheet-data.js';
import {readYieldLinks,savedYield,yieldAlerts} from '../frontend/dist/js/yield-status.js';
import {checkedText,nativeText,legacyDrawing,minimumReader} from '../frontend/dist/js/native-file.js';
import {officeData,officeOptions,officeWriteText,sameOfficeContent} from '../frontend/dist/js/office-copy.js';
import {templateDrawing} from '../frontend/dist/js/reaction-templates.js';
import {imageWithGraph,embeddedGraph} from '../frontend/dist/js/image-graph.js';
import {trackRecords,makeSrc,recordStale} from '../frontend/dist/js/identity.js';
import {catalog,libraryMolecule} from '../frontend/dist/js/library-data.js';
import {chemicalIndex,relation} from '../frontend/dist/js/series-compare.js';
import {replaceSites,replacementSites,substituent,seriesProducts} from '../frontend/dist/js/substituents.js';
import {seriesGrid} from '../frontend/dist/js/series-design.js';
import {attachSeries,recordStates,writeNumbers,newRecord} from '../frontend/dist/js/compound-records.js';
import {inkQuality} from '../frontend/dist/js/depiction-ink.js';
import {exportRegions,regionReport} from '../frontend/dist/js/publication.js';
import {safeBase} from '../frontend/dist/js/publication-data.js';
import {curveArchive,curveTable} from '../frontend/dist/js/notebook-spectra.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {multiplets,coincidentLines,readXY} from '../frontend/dist/js/research-values.js';
await createRuntime();
const example=name=>Doc.fromJSON(JSON.parse(readFileSync(new URL('../examples/'+name+'.chemdoc',import.meta.url))));
const reopen=d=>Doc.fromJSON(JSON.parse(nativeText(d,Doc.fromJSON)));
const all=d=>d.extract(Object.fromEntries(['atoms','texts','arrows','graphics'].map(k=>[k,[...d[k].keys()]])));
const fresh=s=>{
  const doc=new Doc();addMolToDoc(doc,{...smilesToMol(s),name:'sample'});return doc;
};
const index=d=>chemicalIndex(d,analysisGroups(d)[0]);
const transfer=(d,f=all(d),options={})=>Doc.fromJSON(JSON.parse(officeData(d,f,options).doc));
const svg=d=>imageWithGraph('svg','<svg></svg>',d,{atoms:new Set(d.atoms.keys())});
const unpack=s=>embeddedGraph(new TextEncoder().encode(s));

for(const [field,max] of [['coeff',6],['amount',18],['purity',18],['strength',18]]){
  assert.equal(worksheetCell(field,'\r\n70\t'),'70');
  assert.equal(worksheetCell(field,'9'.repeat(max)).length,max);
  for(const bad of ['9'.repeat(max+1),'1\t2','1\n2','1\0',7,null])assert.equal(worksheetCell(field,bad),null);
  const src=JSON.parse(nativeText(example('linked-yield')));
  src.drawing.measurements[2][field]='70\t';
  assert.equal(reopen(Doc.fromJSON(src)).toJSON().measurements[2][field],'70');
  src.drawing.measurements[2][field]='7\t0';
  assert.throws(()=>checkedText(src,Doc.fromJSON));
}
// A caption copied alone must stay visible, without retaining its parent.
for(const name of ['linked-yield','reaction-worksheet']){
  const d=example(name);
  for(const t of d.texts.values())if(t.parts){
    const caption=transfer(d,d.extract({texts:[t.id]})).texts.get(t.id);
    assert.equal(caption.text,t.text);assert.equal(caption.x,t.x);assert.equal(caption.y,t.y);
    assert(!caption.arrowAnchor&&!caption.parts);
    assert.deepEqual(transfer(d,d.extract({arrows:[t.arrowAnchor.id]})).texts.get(t.id).parts,t.parts);
  }
}
{
  const d=example('linked-yield'),sid=d.ensureStyle({...d.style,name:'UNSELECTED-STYLE',id:'custom-a',lineWidth:1.3});
  const ring=[[0,0],[12,0],[6,11]].map(([x,y])=>d.addAtom(x,y+120,{sid}).id);
  const styled=d.addBond(ring[0],ring[1]);d.addBond(ring[1],ring[2]);d.addBond(ring[2],ring[0]);
  d.addGraphic('ring',{atoms:ring,fill:'#aaaaaa'});
  assert(!JSON.stringify(d.extract({atoms:[1]})).includes('UNSELECTED-STYLE'));
  assert.equal(transfer(d).graphics.size,1);
  assert.equal(transfer(d).styles[sid].name,'UNSELECTED-STYLE');
  d.removeBond(styled.id);
  assert.equal(transfer(d).graphics.size,0);
  assert(officeOptions(d,all(d)).table);
  d.atoms.get(1).iso=13;d.touch();
  assert(![...transfer(d,all(d),{table:true}).arrows.values()][0].rxn);
}
{
  const d=fresh('CCO'),r=[...d.records.values()][0];
  r.props=[['PUBCHEM_SUBSTANCE_COMMENT','REMOVED-FIELD'],['PUBCHEM_IUPAC_NAME','EDITED-FIELD'],['PUBCHEM_COMPOUND_CID','700'],['Batch','Sample']];
  trackRecords(d);
  const before=nativeText(d);assert.match(before,/REMOVED-FIELD/);
  r.props.splice(0,1);r.props[0][1]='NEW-FIELD';d.touch();
  const sourceBefore=JSON.stringify(r.src);
  for(const s of [nativeText(d),nativeText(reopen(d)),JSON.stringify(legacyDrawing(d.toJSON())),
    JSON.stringify(all(d)),officeWriteText(d),JSON.stringify(officeData(d,all(d),{records:true}))]){
    assert.doesNotMatch(s,/REMOVED-FIELD|EDITED-FIELD|SUBSTANCE_COMMENT/);
    assert.match(s,/NEW-FIELD/);
  }
  assert.equal(JSON.stringify(r.src),sourceBefore);
  assert.match(nativeText(Doc.fromJSON(JSON.parse(before))),/REMOVED-FIELD/);
  const after=[...reopen(d).records.values()][0];
  assert.deepEqual(after.src.fields,['PUBCHEM_COMPOUND_CID']);
  assert.deepEqual(after.src.vals,{PUBCHEM_COMPOUND_CID:'700'});
}
for(const [key,value] of [['SOLVATE','water 1'],['OCCUPANCY','variable'],['PT_GEOMETRY','cis'],
  ['COORD_GEOMETRY','mer'],['SPIN_MULTIPLICITY','2'],['AXIAL_STEREO','Ra'],['MULTICENTRE','mu'],['COCRYSTAL','1/2']]){
  const d=fresh('CC'),r=[...d.records.values()][0],k='OPENDRAW_'+key;
  d.addArrow(20,0,85,0);
  r.props=[['Notes','NOT-SHARED'],[k,value]];d.touch();
  for(const reduced of [transfer(d),unpack(svg(d)),Doc.fromJSON(templateDrawing(all(d)))]){
    assert.doesNotMatch(nativeText(reduced),/NOT-SHARED/);
    assert.deepEqual([...reduced.records.values()][0].props,[[k,value]]);
  }
  for(const props of [[[k,'NOT-SHARED']],[[k,value],[k,value]]]){
    r.props=props;d.touch();
    assert.doesNotThrow(()=>reopen(d)); // native keeps the data available for correction
    for(const run of [()=>officeData(d,all(d),{}),()=>svg(d),()=>templateDrawing(all(d))])assert.throws(run,/OPENDRAW_/);
    assert.equal(officeWriteText(d),null);
  }
}
// Reader order may differ from graph traversal when a user creates a
// group. Serialize a stable identity without relabeling the live drawing.
for(const sign of [-1,1]){
  const d=new Doc(),centers=[],mid=d.addAtom(0,0);
  for(const dir of [-1,1]){
    const carbon=d.addAtom(dir*22,-12),f=d.addAtom(dir*23,-34,{el:'F'}),cl=d.addAtom(dir*42,0,{el:'Cl'});
    d.addBond(mid.id,carbon.id);d.addBond(carbon.id,f.id,{stereo:dir<0?'wedge':'hashw'});d.addBond(carbon.id,cl.id);
    centers.push(carbon.id);
  }
  const [a,b]=centers;
  const groups=m=>centers.map(i=>m.atoms.get(i).mdlRelative);
  const check=expected=>{
    const original=groups(d),written=officeWriteText(d);
    assert(written);
    const saved=Doc.fromJSON(JSON.parse(written));
    assert.deepEqual(groups(d),original);
    assert.deepEqual(groups(saved),expected);
    assert.equal(officeWriteText(reopen(d)),written);
    assert.equal(officeWriteText(saved),written);
  };
  assert(d.setStereoGroup(centers,sign));check([sign*a,sign*a]);
  assert(d.setStereoGroup([a],sign));check([sign*a,sign*b]);
  assert(d.setStereoGroup([a],-sign));check([-sign*a,sign*b]);
  assert(d.setStereoGroup([a],sign,d.atoms.get(b).mdlRelative));check([sign*a,sign*a]);
  assert(d.setStereoGroup([a],0));check([undefined,sign*b]);
}
{
  // Only an automatic identity upgrade may compare equal. User-authored
  // names, fields and nested values with similar keys still count.
  const before={texts:[{text:'name',gen:{src:{topo:'tag'}}}],
    records:[{name:'entry',props:[['smi','data'],['rd','value']],src:{vals:{smi:'data',rd:'value'}}}]};
  const warm=structuredClone(before),changed=(fn)=>{
    const other=structuredClone(warm);fn(other);
    assert(!sameOfficeContent(JSON.stringify(before),JSON.stringify(other)));
  };
  for(const src of [warm.records[0].src,warm.texts[0].gen.src])Object.assign(src,{smi:'CCO',rd:'version'});
  assert(sameOfficeContent(JSON.stringify(before),JSON.stringify(warm)));
  changed(o=>o.records[0].src.vals.smi='x');changed(o=>o.records[0].src.vals.rd='x');
  changed(o=>o.records[0].props.reverse());changed(o=>o.records[0].name='new');
  changed(o=>o.texts[0].text='new');changed(o=>o.texts[0].gen.src.topo='new');
}
// Only the two in-range inequalities emitted by percentage() can be
// linked. Manual text remains visible but never acquires a source.
for(const [amount,label] of [['0','0.0%'],['0.0002','<0.1%'],['0.0006','0.1%'],
  ['0.42','42.0%'],['0.9994','99.9%'],['0.9998','>99.9%'],['1','100.0%']]){
  const d=new Doc(),add=(s,x)=>addMolToDoc(d,smilesToMol(s),{center:{x,y:0}}).atoms;
  const a=add('C=CO',-120),b=add('CC=O',120),r=d.addArrow(-38,0,38,0),step=r.id;
  d.measurements=readMeasurements(d,[a,b].map((ids,i)=>({step,ids,role:i?'out':'in',
    amount:i?amount:'1',coeff:'1',unit:'mmol',purity:'100',strength:''})));
  const sy=savedYield(d,r);assert.equal(sy.value,label);
  const t=d.addText(0,28,label,{arrowAnchor:{id:step,side:'below'},parts:[0,0,0,label.length,0]});
  assert.equal(reopen(d).yieldLinks.length,0);
  d.yieldLinks=[{id:t.id,step,value:sy.value,ids:sy.ids}];d.touchGeometry();
  const bounded=/^[<>]/.test(label),raw=JSON.parse(nativeText(d,Doc.fromJSON));
  assert.equal(raw.requires.includes('boundedYields'),bounded);
  assert.equal(minimumReader(d.toJSON()).Version,bounded?'2.0.0':'1.0.44');
  if(bounded){
    assert.equal(raw.minimumReader,'2.0.0.2301');
    for(const tag of [undefined,'1.0.44.2201'])assert.throws(()=>Doc.fromJSON({...raw,minimumReader:tag}));
    const noTag=structuredClone(raw);delete noTag.minimumReader;assert.throws(()=>Doc.fromJSON(noTag));
    assert.throws(()=>Doc.fromJSON({...raw,requires:raw.requires.filter(k=>k!=='boundedYields')}));
  }
  for(const m of [d,reopen(reopen(d)),transfer(d,all(d),{table:true})]){
    assert.equal(m.yieldLinks.length,1);assert.equal(m.yieldLinks[0].value,label);
    assert.equal(yieldAlerts(m).length,0);
    const product=[...m.measurements.values()].find(row=>row.role==='out');
    product.amount='0.58';m.touchGeometry();
    const warnings=yieldAlerts(m);assert.equal(warnings.length,1);
    assert(warnings[0].label.includes(label)&&warnings[0].label.includes('58.0%'));
    assert.equal(m.texts.get(t.id).text,label);
  }
  assert.equal(transfer(d,all(d),{}).yieldLinks.length,0);
  const flat=legacyDrawing(d.toJSON());assert(!flat.yieldLinks);
  assert.equal(flat.texts.find(p=>p.id===t.id).text,label);
  for(const fake of ['>100.0%','<0.0%','>99.8%','<0.01%','>99.9% ','42.00%']){
    t.text=fake;t.parts=[0,0,0,fake.length,0];
    assert.deepEqual(readYieldLinks(d,[{...d.yieldLinks[0],value:fake}]),[]);
  }
}
console.log('Yield boundary labels: seven values, native and Office readback, compatibility and stale alerts passed.');
// The stereochemical part of a measurement follows the drawing, not
// screen positions. Confirm both rigidity and a genuine E to Z change.
{
  const d=new Doc();
  const molecule=(x,s)=>addMolToDoc(d,smilesToMol(s),{center:{x,y:0}}).atoms;
  const a=molecule(-120,'C/C=C\\C'),b=molecule(120,'C/C=C/C'),step=d.addArrow(-38,0,38,0).id;
  const t=d.addText(0,28,'75.0%',{arrowAnchor:{id:step,side:'below'},parts:[0,0,0,5,0]});
  d.measurements=readMeasurements(d,[a,b].map((ids,i)=>({step,ids,role:i?'out':'in',coeff:'1',
    amount:i?'0.75':'1',unit:'mmol',purity:'100',strength:''})));
  d.yieldLinks=readYieldLinks(d,[{id:t.id,step,value:'75.0%',ids:b}]);
  const result=m=>savedYield(m,m.arrows.get(step))?.value;
  assert.equal(result(d),'75.0%');
  for(const id of b){const atom=d.atoms.get(id);[atom.x,atom.y]=[120-1.5*atom.y,1.5*(atom.x-120)+10];}
  d.touchGeometry();assert.equal(result(d),'75.0%');
  const before=nativeText(d),[,p,q,r]=b.map(i=>d.atoms.get(i));
  const x=q.x-p.x,y=q.y-p.y,u=((r.x-p.x)*x+(r.y-p.y)*y)/(x*x+y*y);
  r.x=2*(p.x+u*x)-r.x;r.y=2*(p.y+u*y)-r.y;d.touchGeometry();
  for(const doc of [d,reopen(d)]){
    assert.equal(documentMeasurements(doc).length,1);assert.equal(result(doc),undefined);
    assert.equal(yieldAlerts(doc).length,1);assert.equal(doc.texts.get(t.id).text,'75.0%');
  }
  assert.equal(result(Doc.fromJSON(JSON.parse(before))),'75.0%');
}
// The editor's Flip command swaps the wedges as well as reflecting
// positions. Preserve every saved value and the notebook association.
// Editing a wedge by itself is a different operation.
for(const s of ['C[C@H](O)C(=O)O','F[C@](Cl)(Br)I','F[C@H](Cl)[C@@H](Br)C','C[C@H](O)/C=C/F','C/C=C/C','CCO']){
  for(const direction of ['h','v']){
    const d=fresh(s),ids=[...d.atoms.keys()],old=index(d).smiles;
    d.notebook=[newRecord(d,ids,'M1')];
    const values={step:0,ids,role:'in',coeff:'1',amount:'20',unit:'mg',purity:'98',strength:''};
    d.measurements=readMeasurements(d,[values]);
    const ed=Object.assign(Object.create(Editor.prototype),{app:{doc:d},
      sel:{atoms:new Set(ids),texts:new Set(),bonds:new Set(),arrows:new Set(),graphics:new Set()},
      begin(){},commit(){},currentScene(){return buildScene(d);}});
    const expectIntact=m=>{
      assert.equal(index(m).smiles,old);
      assert.deepEqual(documentMeasurements(m),[values]);
      assert.equal(recordStates(m)[0].stale,false);
    };
    ed.flipSelection(direction);
    for(const m of [d,reopen(d),transfer(d,all(d),{table:true})]){
      assert.deepEqual(documentMeasurements(m),[values],s+' / '+direction);
      assert.equal(index(m).smiles,old);
    }
    expectIntact(d);expectIntact(reopen(d));
    const bond=[...d.bonds.values()].find(b=>b.stereo==='wedge'||b.stereo==='hashw');
    if(!bond)continue;
    bond.stereo=bond.stereo==='wedge'?'hashw':'wedge';d.touch();
    assert.notEqual(index(d).smiles,old);
    assert.equal(documentMeasurements(d).length,0);
    assert.equal(reopen(d).measurements.size,0);
    assert.equal(recordStates(d)[0].stale,true);
  }
}
// A reflection with the same wedge describes the other enantiomer.
// A translation and a rotation of the same molecule keep the entry.
for(const s of ['C[C@H](O)C(=O)O','F[C@](Cl)(Br)I']){
  const d=fresh(s),ids=[...d.atoms.keys()];
  const measured=()=>readMeasurements(d,[{step:0,ids,role:'in',coeff:'1',amount:'20',unit:'mg',purity:'98',strength:''}]);
  d.measurements=measured();assert.equal(documentMeasurements(d).length,1);
  const mirror=()=>{for(const a of d.atoms.values())a.x=-a.x;d.touchGeometry();};
  for(const a of d.atoms.values())[a.x,a.y]=[100-a.y,200+a.x];
  d.touchGeometry();assert.equal(documentMeasurements(d).length,1);
  const old=index(d).smiles;
  mirror();assert.notEqual(index(d).smiles,old);
  assert.equal(documentMeasurements(d).length,0);assert.equal(reopen(d).measurements.size,0);
  mirror();assert.equal(documentMeasurements(d).length,1);
  const r=[...d.records.values()][0];
  r.props.push(['OPENDRAW_SPIN_MULTIPLICITY','1']);d.touch();
  assert.equal(documentMeasurements(d).length,0);
  d.measurements=measured();r.props[0][1]='3';d.touch();
  assert.equal(documentMeasurements(d).length,0);
}
for(const [s,t,want] of [
  ['[H]C=C[2H]','[2H]C=C','duplicate'],['[H]C=C[3H]','[3H]C=C','duplicate'],
  ['[H]C=C(Cl)[2H]','[2H]C(Cl)=C','duplicate'],['[3H]C(F)=C[H]','C=C(F)[3H]','duplicate'],
  ['[H]C=CCC','C=CCC','duplicate'],['[H]C=C/C=C/C','C=C/C=C/C','duplicate'],
  ['[2H]C=CCC','[2H]/C=C/CC','unresolved'],['[H]C([2H])=CCC','[2H]C=CCC','unresolved'],
  ['[H]/C=C/CC','C=CCC','duplicate'],['[H]/C=C\\CC','C=CCC','duplicate'],
  ['[H]/C=C(\\C)C','C=C(C)C','duplicate'],['[H]/C(Cl)=C/CC','Cl/C=C\\CC','duplicate'],
  ['[H]/C(Cl)=C/CC','Cl/C=C/CC','stereo'],['[H]/C=C/C=C/C','C=C/C=C/C','duplicate'],
  ['[H]/C=C/C=C/C','C=C/C=C\\C','stereo'],['[H]/C=C/CC','[2H]/C=C/CC','isotope'],
  ['[2H]/C=C/CC','[3H]/C=C/CC','isotope'],['[2H]/C=C/CC','[2H]/C=C\\CC','stereo'],
  ['[H]/C=C/[C@H](Cl)[2H]','C=C[C@@H](Cl)[2H]','stereo'],
  ['[H]OC','CO','duplicate'],['[H]OC','[1H]OC','isotope'],['[H]OC','[2H]OC','isotope'],
  ['[2H]OC','[3H]OC','isotope'],['[2H]OC','[2H]CO','isotope'],['[13CH3]CO','C[13CH2]O','isotope'],
  ['[2H][C@](Cl)(C)O','[2H][C@@](Cl)(C)O','stereo'],['[H][C@](Cl)(C)O','C[C@H](Cl)O','duplicate'],
  ['[Na+].[Cl-]','[Na+].[Br-]','component'],['[K+].[Cl-]','[Na+].[Cl-]','component']
]){
  const x=index(fresh(s)),y=index(fresh(t));
  assert.equal(relation(x,y),want,s);assert.equal(relation(y,x),want,t);
}
// Coordinates may assign a spurious direction on CH2, or a real but
// unspecified E/Z on CHD. Preserve the input atom indices and CIP in
// both MOL formats, also after a native save, and keep explicit H drawn.
for(const [s,unknown] of [
  ['[H]C=C[2H]',false],['[H]C=C[3H]',false],['[H]C=C(Cl)[2H]',false],
  ['[2H]C=C[H]',false],['[H]C=C([3H])[2H]',false],['[2H]C=C[3H]',true],
  ['[H]C=CCC',false],['[H]C=C/C=C/C',false],['[H]/C=C/[C@H](Cl)[2H]',false],
  ['[2H]C=CCC',true],['[3H]C=CCC',true],['[2H]C([3H])=CCC',true],
  ['[2H]C=C/C=C/C',true],['[2H]C=C/C=C\\C',true],['ClC=C[2H]',true],
  ['[2H]/C=C/CC',false],['[2H]/C=C\\CC',false],['[2H]C=C(C)C',false],
]){
  const d=fresh(s),ref=mappedDepictionIdentity(s);
  assert(ref);
  for(const t of [d,reopen(d)]){
    assert.equal(index(t).uncertain,unknown,s);
    assert.equal([...t.atoms.values()].filter(a=>a.el==='H').length,s.match(/\[\d*H\]/g).length);
    for(const version of ['auto','V3000']){
      const mb=writeMolfile(buildGraph(t,null,{expand:false}),{version,bondLength:t.style.bondLength});
      assert.equal(mappedDepictionIdentity(mb),ref,s);
    }
  }
}
for(const s of ['CO','[H]OC','[2H]OC','[3H]OC','[H-].[Na+]','[H][H]','[H]/C(Cl)=C/CO','[H]/C=C/CC','[2H]/C=C/CC','[3H]/C=C/CC']){
  const doc=fresh(s),{rows}=await catalog('test',doc);
  assert.equal(rows.length,1,s);
  assert.equal(index(libraryMolecule(rows[0])).smiles,index(doc).smiles);
}
{
  const d=fresh('CCO'),ids=[...d.atoms.keys()],r=[...d.records.values()][0];
  r.name='ethanol';r.src=makeSrc(d,ids,{nameAuto:true,recId:r.id});
  replaceSites(d,replacementSites(d,analysisGroups(d),'OH'),substituent('Cl'));
  assert(recordStale(d,r));
  for(const sample of [d,reopen(d)]){
    const {rows}=await catalog('from-drawing',sample);
    assert.equal(rows[0].name,'');assert.equal(rows[0].smiles,'CCCl');
    assert(!nativeText(libraryMolecule(rows[0])).includes('ethanol'));
  }
}
{
  const d=new Doc();
  for(const label of ['C6H12O6','C12H22O11','C6H6','C60'])applyLabel(d,d.addAtom(d.atoms.size*80,0),label);
  d.touch();assert(analysisGroups(d).every(g=>chemicalIndex(d,g)===null));
  assert.deepEqual(await catalog('test',d),{rows:[],skipped:4});
}
assert.equal(index(libraryMolecule({name:'legacy',smiles:'[H]/C=C/CC'})).smiles,'C=CCC');
for(const seed of ['F/C=C/CC','F/C=C\\CC','F/C=C/C=C/C','Fc1ccccc1','Fc1ccc([2H])cc1','Fc1ccc([3H])cc1','Fc1cc([13CH3])ccc1']){
  const d=fresh(seed);
  applyLabel(d,[...d.atoms.values()].find(a=>a.el==='F'),'R1');d.touch();
  const old=nativeText(d),rows=seriesProducts(d,[...d.atoms.keys()],
    'ID R1\nA H\nB *[H]\nC *C[H]\nD Me\nE OH\nF *O[H]\nG *C([H])([H])[H]\nH Et');
  assert.deepEqual(rows.map(r=>r.duplicate),[undefined,'A',undefined,'C',undefined,'E','C',undefined]);
  assert.equal(nativeText(d),old);
  for(const [i,j] of [[0,1],[2,3],[4,5],[2,6]]){
    assert.equal(index(rows[i].doc).smiles,index(rows[j].doc).smiles);
    assert.notEqual(rows[i].atoms.length,rows[j].atoms.length);
  }
  for(const r of rows)assert.equal(index(r.doc).labels,index(rows[0].doc).labels);
}
for(const label of ['X','R0','R100','R′','*','C6H12O6']){
  const d=fresh('Fc1ccc(Cl)cc1');
  for(const a of d.atoms.values())if(['F','Cl'].includes(a.el)){a.label=a.el==='F'?'R1':label;a.el='C';}
  d.touch();const before=nativeText(d);
  assert.throws(()=>seriesProducts(d,[...d.atoms.keys()],'ID R1\n1 F'),undefined,label);
  assert.equal(nativeText(d),before);
}
for(const name of ['图 1','🧪','Figure 1 · NDI-02','Ä','1a'])assert(safeBase(name));
for(const name of ['a/b','a\\b','CON .svg','nul.txt','A\u202eB','A\u2028B','A\ud800B'])assert(!safeBase(name));
const figure=(name,atoms,texts,arrows=[])=>({name,atoms,texts,arrows,graphics:[],width:4,dpi:600,format:'svg',white:false});
{
  const d=example('linked-yield');
  const r=figure('Scheme',[...d.atoms.keys()],[...d.texts.keys()],[...d.arrows.keys()]);
  assert(!regionReport(d,r).warnings.some(w=>w[0]==='yield'));
  const data=d.toJSON().measurements;
  data[2].amount='70';d.measurements=readMeasurements(d,data);d.touch();
  assert(regionReport(d,r).warnings.some(w=>w[0]==='yield'));
  await assert.rejects(exportRegions(d,[r]),/79.4%/);
}
{
  const d=fresh('Fc1ccccc1Br');
  for(const a of d.atoms.values())if(['F','Br'].includes(a.el))applyLabel(d,a,a.el==='F'?'R1':'R2');
  d.touch();
  const products=seriesProducts(d,[...d.atoms.keys()],'ID R1 R2\nA01 NPh2 NPh2\nA02 OEt nPr\nA03 CF3 CF3\nA04 SO2Me SO2Me');
  for(const p of products){
    assert.equal(p.crowded,false);
    const q=inkQuality(p.doc,p.doc.style.bondLength);
    assert(!(q.collisions||q.hidden||q.short));
    for(const a of d.atoms.values())if(!a.label)for(const k of ['x','y'])assert.equal(p.doc.atoms.get(a.id)[k],a[k]);
  }
  const {assembled:grid,labels}=seriesGrid(products,2);
  attachSeries(grid,products,{atoms:[...grid.atoms.keys()],texts:[...grid.texts.keys()]});
  const relative=labels.map(({ids,caption})=>{
    const t=grid.texts.get(caption),core=grid.atoms.get(ids[1]);
    return [core.x-t.x,core.y-t.y].map(n=>n.toFixed(5));
  });
  assert(relative.every(v=>String(v)===String(relative[0])));
  grid.regions=labels.map(n=>figure(n.code,n.ids,[n.caption]));
  grid.regions.push(figure('Manually named',labels[0].ids,[labels[0].caption]));
  const rows=recordStates(grid),wanted=['A02','A01','B03','B04'];
  writeNumbers(grid,rows.map((row,i)=>({row,code:wanted[i],locked:false})),true);
  assert.deepEqual(reopen(grid).regions.map(r=>r.name),[...wanted,'Manually named']);
  const r=grid.regions[0];grid.atoms.get(r.atoms[1]).iso=13;grid.touch();
  assert(regionReport(grid,r).warnings.some(w=>w[0]==='record'));
  await assert.rejects(exportRegions(grid,[r]),/A02/);
  const codes=products.map((p,i)=>({...p,code:'W'.repeat(30)+i}));
  const long=seriesGrid(codes,4).assembled,scene=buildScene(long);
  const edges=[...long.texts.values()].map(t=>scene.textGeom.get(t.id).box);
  assert(edges.every((box,i)=>!i||box.x1>edges[i-1].x2));
}
const sample='\n400,0\n500,2\n600,0';
for(const axis of ['Wavelength (cm−1)','Wavelength (cm⁻¹)','Wavelength (1/cm)','λ (毫米)','λ (µm)','λ (μm)',
  'E (eV)','Wavelength (m)','Freq (1/cm)','频率 (赫兹)','Mass (Da)','Wavenumber','m/z','λ(Å)'])
  assert.throws(()=>readXY(axis+',I'+sample),axis);
for(const header of ['波长 nm,吸光度','Wavelength (nm),Counts/s','λ [nm],Emission (counts/s)','Wellenlänge (nm),Signal',
  'Longueur d’onde (nm),I','длина волны (нм),I','파장,I','波長（nm）,I','Wavelength_nm,Intensity'])
  assert.deepEqual(readXY(header+sample),[400,0,500,2,600,0],header);
for(const header of ['Wavelength (nm) Intensity','Wavelength (nm) Intensity (counts/s)','λ / nm I','波长（nm） 信号',
  '# Detector: 2\tSampling frequency (Hz)\nWavelength (nm),I','# Sample at 300 nm\tE (eV)\nWavelength (nm),I',
  '# Wavelength_nm\tIntensity','# Wavelength [nm]','# Detector: 2\n# Wavelength(nm),Emission (counts/s)',
  '# Sample emission at 300 nm\nWavelength (nm),Intensity','# Sample fd\nx y','# Time: 10:20:07\nWavelength (nm) Counts/s']){
  assert.deepEqual(readXY(header+sample),[400,0,500,2,600,0],header);
}
for(const header of ['# Wavelength (cm−1),I','# Wavenumber (cm-1) Intensity','# λ(µm) I','# 波数,信号',
  '# Raman Shift (cm^-1)\tIntensity','# ν (cm⁻¹)\tIntensity','# E (eV)\tIntensity','# ν̃ (cm−1)\tIntensity',
  '# Shift [1/cm]\tCounts','# Wavenumber (cm^{-1})\tCounts/s','# "Raman shift [cm⁻¹]","Counts"',
  '# E/eV Signal','# Raman_Shift cm⁻¹ I','# 拉曼位移 (cm⁻¹) 强度','# Photon energy (eV)  Intensity',
  '# cm⁻¹,counts','# 1/cm Intensity','# x-axis (eV),counts','Wavelength (µm) Intensity (counts/s)','Wavelength (µm)','Wavelength μm Intensity',
  '# λ(cm-1)\nWavelength_nm,I','λ (Å) Signal','X [µm] Y','x cm⁻¹ I']){
  assert.throws(()=>readXY(header+sample),header);
}
{
  const s={kind:'abs',batch:'B1',medium:'test',name:'example.tsv',xy:[500.25,0,489.125,-0.1,410,2.5e-10],digest:'a'.repeat(64)};
  assert.deepEqual(readXY(curveTable(s)),s.xy);
  const entry={s,owner:{code:'M-1'},stats:{max:.1}};
  assert.throws(()=>curveArchive([]));
  assert.throws(()=>curveArchive(Array(257).fill(entry)));
  assert.throws(()=>curveArchive([{...entry,owner:{code:'bad name'}}]));
  const zip=curveArchive(Array(256).fill(entry));
  assert.equal(new DataView(zip.buffer,zip.byteOffset).getUint16(zip.length-12,true),257);
  assert.throws(()=>readXY(curveTable(s)+curveTable(s)));
}
for(const freq of [60,400,600,800]){
  const triplet=multiplets('7.2 4 8 8',freq);
  assert.deepEqual(triplet.map(p=>p.y),[1,2,1]);
  const other=multiplets('7.2 4 8x2',freq);
  assert(triplet.every((p,i)=>Math.abs(p.x-other[i].x)<1e-12));
  assert.equal(multiplets('7.2 4 8 8.00001',freq).length,4);
  const both=multiplets('7.2 4 8 8\n7.2 3',freq);
  assert.equal(both.length,4);assert.deepEqual(coincidentLines(both).map(p=>p.y),[1,5,1]);
  assert.equal(both.reduce((s,p)=>s+p.y,0),7);
}
console.log('Transfer privacy, protected readback, chemical identity, library, wavelength and peak guards passed.');
