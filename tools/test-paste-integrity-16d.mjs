// Strict checks at file and external clipboard boundaries, including
// headerless legacy drawings. No system clipboard or real documents.
import assert from 'node:assert/strict';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,clipboardText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {officeData} from '../frontend/dist/js/office-copy.js';
const file=s=>Doc.fromJSON(parseDrawingText(s));
const paste=s=>Doc.fromJSON(parseDrawingText(s,{clipboard:true}),{checkTransfer:true});
const d=new Doc();
const r=d.addRecord('First',[['Field','alpha'],['Field','beta']]),s=d.addRecord('Second',[['Salt','Na']]);
const a=d.addAtom(0,0,{rec:r.id}),b=d.addAtom(14,0,{el:'O',rec:r.id,iso:18});
const c=d.addAtom(80,0,{el:'Na',charge:1,rec:s.id});
d.addBond(a.id,b.id,{order:2});
const extract=()=>d.extract({atoms:[c.id,b.id,a.id]});
const fragment=extract(),source=nativeText(d,Doc.fromJSON);
const stored=doc=>JSON.parse(nativeText(doc,Doc.fromJSON));
const facts=doc=>{
  const raw=stored(doc),body=raw.drawing||raw;
  return {atoms:body.atoms,bonds:body.bonds,records:body.records};
};
const original=facts(Doc.fromJSON(fragment));
for(const text of [JSON.stringify(fragment),clipboardText(fragment,Doc.fromJSON),
  clipboardText(fragment,Doc.fromJSON,true),officeData(d,fragment,{records:true}).fragment]){
  const copy=paste(text);
  assert.deepEqual(facts(copy),original);
  assert.deepEqual(facts(file(nativeText(copy,Doc.fromJSON))),original);
}
assert.deepEqual(facts(paste(source)),facts(d));
const broken=[
  v=>v.bonds[0].order=4,v=>v.bonds[0].stereo='unspecified',v=>v.bonds[0].b=400,
  v=>v.bonds[0].a=v.bonds[0].b,v=>v.bonds[0].order=null,v=>v.bonds[0].dbl='broken',
  v=>v.bonds.push({...v.bonds[0],id:11}),v=>v.atoms[0].x=null,v=>delete v.atoms[1].y,
  v=>v.atoms[0].charge=null,v=>v.atoms[0].el=9,v=>v.atoms[0].el='',
  v=>v.atoms[0].iso=-1,v=>v.atoms[0].rec=1000,v=>delete v.atoms[0].rec,
  v=>v.atoms[1].sid='missing',v=>v.atoms[0].id=v.atoms[1].id,
  v=>v.atoms[0].cdElements='1 2',v=>v.bonds[0].cdBond='unsupported',
  v=>v.atoms[1].nick={atoms:[],bonds:[]},v=>v.atoms[1].tilt={x:0,y:4,k:2},
  v=>v.atoms[1].cdAutoH=3,v=>v.atoms[0].mdlRelative='1'
];
let rejected=0;
for(const [format,version] of [['StructureStudio',2],['StructureStudio',1],['StructureStudio',0],
  ['StructureStudio',undefined],[undefined,2],[undefined,undefined],
  ['StructureStudio.Fragment',1],['StructureStudio.Fragment',2],['StructureStudio.Fragment',undefined]]){
  const base={...fragment,format,version};
  assert.deepEqual(facts(paste(JSON.stringify(base))),original);
  for(const fn of broken){
    const raw=structuredClone(base);fn(raw);
    assert.throws(()=>paste(JSON.stringify(raw)),String(fn));rejected++;
    if(format!=='StructureStudio.Fragment'){
      assert.throws(()=>file(JSON.stringify(raw)),String(fn));rejected++;
    }
  }
}
// Actual old defaults. There is no way to distinguish an omitted carbon
// symbol or single order from the same absent property in a damaged file.
for(const doc of [file,paste]){
  const old=doc('{"atoms":[{"id":1,"x":1,"y":0},{"id":2,"x":2,"y":0,"el":"O"}],"bonds":[{"a":1,"b":2}]}');
  assert.equal(old.atoms.get(1).el,'C');assert.equal([...old.bonds.values()][0].order,1);
  assert.equal(doc('{"texts":[{"x":0,"y":0,"text":"legacy"}]}').texts.size,1);
}
for(const rubbish of ['null','{','[]','{}','{"atoms":[]}','{"atoms":[{}]}','{"format":"future","texts":[]}',
  '{"atoms":[{"x":1,"y":1}],"requires":["future"]}'])assert.throws(()=>paste(rubbish));
assert.equal(parseDrawingText('{"other":"generic text"}',{clipboard:true,optional:true}),null);
assert.throws(()=>file(JSON.stringify(fragment)));
// A complete charged element list is transferred in its declared envelope.
Object.assign(a,{label:'[C,N]',charge:1,cdElements:'6 7'});
d.touch();
const charged=clipboardText(extract(),Doc.fromJSON),parsed=JSON.parse(charged);
assert(parsed.requires.includes('chargedElementList'));
assert.equal(paste(charged).atoms.get(a.id).charge,1);
assert.throws(()=>paste(JSON.stringify(parsed.drawing)));
console.log('Clipboard and file integrity:',rejected,'damaged payloads refused. Legacy defaults, current copies, cuts, charged lists, Office fragments and multiple records passed.');
