// Regression fixtures for file, exchange and compound library boundaries.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {runTool} from '../mcp/chemistry.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,parseDrawingText,openEnvelope} from '../frontend/dist/js/native-file.js';
import {smilesToMol,parseChemText,addMolToDoc,checkSdfFields,fileFormatChoice} from '../frontend/dist/js/io.js';
import {makeMol,makeSdf,makeSmilesFile,openStereoGroupChecks} from '../frontend/dist/js/exporter.js';
import {officeData,officeWriteText} from '../frontend/dist/js/office-copy.js';
import {decodeExchange} from '../frontend/dist/js/exchange.js';
import {catalogFile,libraryMolecule} from '../frontend/dist/js/library-data.js';
import {containsReaction,smilesFileLine} from '../frontend/dist/js/smiles-record.js';

await createRuntime();
const file=(content,ext='smi')=>catalogFile(new File([content],'sample.'+ext));
const draw=s=>{const d=new Doc();addMolToDoc(d,smilesToMol(s));return d;};
for(const n of ['|^1:2| ethanol','   |a:0| test','\t|x|','\u0001|^1:2|'])
  assert.throws(()=>smilesFileLine('CCO',n),/CXSMILES/);
const names=['V2000-001','V3000','M  END','乙醇 > 样品','sample | 2'];
const list=names.map(n=>smilesFileLine('CCO',n)).join('\n');
assert.equal(parseChemText(list).kind,'smiles');
assert.deepEqual((await file(list)).rows.map(r=>r.name),names);
assert.equal(decodeExchange({ext:'smi',data:list}).doc.atoms.size,15);
for(const sep of ['\r','\n','\r\n','\u2028','\u2029']){
  const data='\uFEFF# list'+sep+'CCO A'+sep+'CCN B\r\nCCO |^1:2| C\n';
  const batch=await file(data);
  assert.equal(batch.skipped,0);
  assert.deepEqual(batch.rows.map(r=>[r.name,r.smiles]),[['A','CCO'],['B','CCN'],['C','CC[O]']]);
  const {doc}=decodeExchange({ext:'smi',data});
  assert.equal(doc.atoms.size,9);
  assert.deepEqual([...doc.records.values()].map(r=>r.name),['A','B','C']);
  assert.equal(fileFormatChoice(data,'mismatch.mol')?.source,'verified.smi');
  assert.equal(fileFormatChoice('CCO A'+sep+'CCN>>CCO','mixed.sdf'),null);
}
assert.equal(fileFormatChoice('CCO\r'.repeat(2048),'too-many.mol'),null);
assert.equal((await file('CCO |^1:2| ethoxy')).rows[0].smiles,'CC[O]');
assert.equal(containsReaction(['[NH3]->[Cu+2] coord']),false);
assert.equal(containsReaction(['CCO>>CC=O']),true);
assert.equal((await file('CCO>>CC=O')).rows.length,0);
for(const s of ['[NH3]->[Cu+2]','[Cu+2]<-[NH3]']){
  const x=(await file(s+' coord')).rows[0];
  const d=libraryMolecule(x);
  assert.equal([...d.bonds.values()][0].order,9);
  assert.equal((await file(makeSmilesFile(d))).rows[0].smiles,x.smiles);
}
const seed=draw('CCO'),mol=makeMol(seed);
assert.throws(()=>parseChemText('CCO broken',{source:'damaged.mol'}));
assert.throws(()=>parseChemText(mol.replace('V2000','V1000')));
const record=(props)=>mol+props+'\n$$$$\n';
for(const field of ['A\tB\t','A\tB\n\t\nC\tD','A \nB  ','\t\t','   ','A\n    \nB','  A\n  ']){
  for(const text of [record('> <X>\n'+field+'\n'),mol+'> <X>\n'+field]){
    const parsed=parseChemText(text.replaceAll('\n','\r\n')).mols[0],d=new Doc();
    assert.deepEqual(parsed.props,[['X',field]]);
    addMolToDoc(d,parsed);
    assert.deepEqual(parseChemText(makeSdf(d)).mols[0].props,parsed.props);
  }
}
assert.throws(()=>parseChemText(record('> <X>\nA\n\nB\n')),/第 \d+ 行/);
assert.deepEqual(parseChemText(record('> <A>\n0\n  \n> <B>\n1\n')).mols[0].props,[['A','0'],['B','1']]);
const valid=record('> <X>\nhello\n');
for(const n of [499,500,501]){
  const input=record('> <X>\nv\n\n'.repeat(n-1)+'> <OPENDRAW_OCCUPANCY>\nvariable\n');
  if(n===501)assert.throws(()=>checkSdfFields(parseChemText(input).mols));
  const batch=await file(valid+input+valid,'sdf');
  assert.equal(batch.rows.length,2);assert.deepEqual(batch.missed,[2]);assert.equal(batch.skipped,1);
}
for(const [key,value] of [['OPENDRAW_SPIN_MULTIPLICITY','1'],['OPENDRAW_SOLVATE','water 5'],['OPENDRAW_OCCUPANCY','variable']]){
  for(const n of [499,500,501]){
    const structure=record('> <tag>\nv\n\n'.repeat(n-1)+'> <'+key+'>\n'+value+'\n');
    const parsed=parseChemText(valid+structure+valid,{numbered:true});
    assert.deepEqual(parsed.numbers,n===501?[1,3]:[1,2,3]);
    const doc=new Doc(),entry=parseChemText(structure).mols[0];
    const place=()=>addMolToDoc(doc,entry);
    if(n===501){
      assert.deepEqual(parsed.skipped.map(x=>x.n),[2]);assert.throws(place,/化学声明/);assert.equal(doc.atoms.size,0);
      assert.throws(()=>decodeExchange({data:structure,ext:'sdf'}),/化学声明/);
    }else{
      const id=place().record;assert.deepEqual(doc.records.get(id).props.at(-1),[key,value]);
      assert.deepEqual([...decodeExchange({data:structure,ext:'sdf'}).doc.records.values()][0].props.at(-1),[key,value]);
    }
    const {reusable,result}=await runTool('opendraw_analyze_structure',{format:'sdf',structure});
    assert.equal(reusable,true);
    if(n===501)assert.match(result.structuredContent.error,/字段超出/);
    else assert(!/字段超出/.test(result.structuredContent.error));
  }
}
for(const protect of [false,true]){
  const doc=draw('C[C@H](O)C(=O)O |&1:1|');
  if(protect)doc.editRules={pins:[1]};
  const raw=JSON.parse(nativeText(doc,Doc.fromJSON)),atom=openEnvelope(raw).atoms.find(a=>a.mdlRelative);
  const read=()=>Doc.fromJSON(parseDrawingText(JSON.stringify(raw)));
  atom.mdlRelative=173;assert.match(makeMol(read()),/STERAC/);
  atom.mdlRelative=-42;assert.match(makeMol(read()),/STEREL/);
  for(const k of ['2',0,0.5,null,false]){atom.mdlRelative=k;assert.throws(read);}
  delete atom.mdlRelative;
  assert.throws(read,/无法读取的数据/);
  const contradiction=doc.clone();delete contradiction.atoms.get(atom.id).mdlRelative;
  assert.throws(()=>nativeText(contradiction,Doc.fromJSON),/无法读取的数据/);
  const unfocused=structuredClone(raw);
  openEnvelope(unfocused).checks[0].focus=[];
  const uncertain=Doc.fromJSON(parseDrawingText(JSON.stringify(unfocused)));
  assert.equal(openStereoGroupChecks(uncertain,null),1);
  // A mixed review can also focus a wedge for an unrelated reason.
  // Keep the drawing available but require a fresh export decision.
  const c=openEnvelope(raw).checks[0];c.items.push({kind:'sgroups',text:'MUL'});c.done=true;
  const reviewed=read();
  assert.equal(reviewed.usedChecks()[0].done,false);
  assert.equal(openStereoGroupChecks(reviewed,null,{includeChecked:true}),1);
  assert.equal(openStereoGroupChecks(Doc.fromJSON(parseDrawingText(nativeText(reviewed,Doc.fromJSON))),null),1);
  assert.throws(()=>makeSmilesFile(doc));
  assert(doc.setStereoGroup([atom.id],0));
  assert.equal(doc.usedChecks().length,0);
  assert.match(makeSmilesFile(Doc.fromJSON(parseDrawingText(nativeText(doc,Doc.fromJSON)))),/@/);
  for(const change of [
    d=>d.atoms[2].el=null,d=>d.atoms[2].el='',d=>d.atoms[2].el=7,
    d=>d.atoms[2].label=42,d=>d.atoms[2].charge=null,d=>d.atoms[2].iso=null,d=>d.atoms[2].rad=null,
    d=>d.bonds.find(b=>b.order===2).order=null,d=>d.bonds.find(b=>b.stereo).stereo=null,
    d=>d.atoms[2].tilt={x:18,y:0,k:'5'},
  ]){
    const corrupted=JSON.parse(nativeText(doc,Doc.fromJSON));
    change(openEnvelope(corrupted));
    assert.throws(()=>Doc.fromJSON(parseDrawingText(JSON.stringify(corrupted))));
  }
}
{
  const d=draw('F[C@H](Cl)[C@@H](Br)I |o1:1,3|');
  const [first,second]=d.stereoCenters(d.atoms.keys());
  const partial=JSON.parse(nativeText(d,Doc.fromJSON));
  delete partial.atoms.find(a=>a.id===first).mdlRelative;
  partial.checks[0].done=true;
  const uncertain=Doc.fromJSON(parseDrawingText(JSON.stringify(partial)));
  assert.deepEqual([...uncertain.stereoGroupLabels().keys()],[second]);
  assert.deepEqual(uncertain.usedChecks()[0].focus,[first]);
  assert.equal(openStereoGroupChecks(uncertain,null),1);
  assert(d.setStereoGroup([first],0));
  assert.deepEqual(d.usedChecks()[0].focus,[second]);
  const selected=[first,...d.neighbors(first).map(n=>n.atom.id).filter(id=>id!==second)];
  const copy=d.extract({atoms:selected});
  assert.equal(copy.checks.length,0);
  assert.equal(copy.atoms.some(a=>a.chk!=null),false);
  const saved=Doc.fromJSON(parseDrawingText(officeData(d,copy,{}).doc));
  assert.equal(saved.atoms.size,selected.length);assert(officeWriteText(saved));
  const full=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
  assert.deepEqual([...full.stereoGroupLabels().keys()],[second]);
  // A partial legacy copy may have removed the wedge but kept its warning.
  const legacy=JSON.parse(nativeText(full,Doc.fromJSON));
  const center=legacy.atoms.find(a=>a.id===second);delete center.mdlRelative;
  const wedge=legacy.bonds.find(b=>b.a===second&&b.stereo);
  wedge.stereo='';
  const cut=Doc.fromJSON(parseDrawingText(JSON.stringify(legacy)));
  assert.equal(cut.atoms.size,6);
  cut.bonds.get(wedge.id).stereo='wedge';cut.touch();
  const redrawn=Doc.fromJSON(parseDrawingText(nativeText(cut,Doc.fromJSON)));
  assert.equal(openStereoGroupChecks(redrawn,null),1);
  full.removeAtom(second);
  assert.equal(full.usedChecks().length,0);
}
// Missing defaults in a legacy file remain legal.
assert.equal(makeSmilesFile(Doc.fromJSON(parseDrawingText(JSON.stringify({format:'StructureStudio',version:1,
  atoms:[{x:0,y:0,id:1},{x:16,y:0,id:2,el:'O'}],bonds:[{id:3,a:1,b:2}]})))),'CO');
console.log('Structure identity: names, CX, dative bonds, SD fields, library and native stereo passed.');
