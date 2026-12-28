// Native reader checks at the desktop file boundary. In-memory, deterministic.
import assert from 'node:assert/strict';
import {Doc} from '../frontend/dist/js/model.js';
import {checkedText,nativeText,parseDrawingText,recoveryText} from '../frontend/dist/js/native-file.js';
const open=o=>Doc.fromJSON(parseDrawingText(JSON.stringify(o)));
let state=230116;
function next(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state;}
let good=0,bad=0;
for(let i=0;i<512;i++){
  const d=new Doc(),n=2+next()%30;
  for(let j=0;j<n;j++)d.addAtom(21*j,next()%8,{el:['C','O','N','S'][next()%4]});
  for(let j=1;j<n;j++)d.addBond(j,j+1,{order:j===1?2:1});
  const record=d.addRecord('样品'+i,[['Batch','B'+i],['Batch','A'+i]]);
  for(const atom of d.atoms.values())atom.rec=record.id;
  d.addText(0,52,'Test 🧪 '+i);
  const s=nativeText(d,Doc.fromJSON);
  assert.deepEqual(JSON.parse(nativeText(open(JSON.parse(s)),Doc.fromJSON)),JSON.parse(s));good++;
  for(const fn of [
    v=>v.bonds[next()%(n-1)].order=4,v=>v.bonds[0].b=9999,
    v=>v.atoms[1].id=v.atoms[0].id,v=>v.atoms[next()%n].x=null,
    v=>v.bonds[0].stereo='unknown',v=>v.atoms[next()%n].rec=99999,
    v=>v.bonds.push({...v.bonds[0],id:201,order:1}),v=>v.records[0].name='A'.repeat(501)
  ]){
    const v=JSON.parse(s);fn(v);assert.throws(()=>open(v));bad++;
  }
}
for(const wrapped of [false,true]){
  const d=new Doc(),a=d.addAtom(0,0,{el:'N'}),b=d.addAtom(36,0,{el:'O'});
  if(wrapped)a.valenceH=a.hc=3;
  a.rec=d.addRecord('样品',[['来源','1'],['来源','2']]).id;
  a.chk=d.addCheck('input.sdf',[{kind:'3d',text:'verify'}],[a.id]).id;
  b.rec=d.addRecord('对照',[['批号','7']]).id;
  b.chk=d.addCheck('input.sdf',[{kind:'3d',text:'review'}],[b.id]).id;
  const valid=JSON.parse(nativeText(d,Doc.fromJSON));
  assert.equal(valid.format==='OpenDraw.Document',wrapped);
  assert.deepEqual(JSON.parse(nativeText(open(valid),Doc.fromJSON)),valid);
  for(const keys of [['rec'],['chk'],['rec','chk']]){
    const v=structuredClone(valid);
    for(const key of keys)delete (v.drawing||v).atoms[0][key];
    assert.throws(()=>open(v));
    assert.throws(()=>checkedText(v,Doc.fromJSON));
    if(!wrapped)assert.throws(()=>open(JSON.parse(recoveryText(v))));
  }
}
const d=new Doc();d.addText(0,0,'A'.repeat(100000));
const v=JSON.parse(nativeText(d,Doc.fromJSON));assert.equal(open(v).texts.get(1).text.length,100000);
v.texts[0].text+='B';assert.throws(()=>open(v));assert.throws(()=>recoveryText(v));
assert.equal(open({atoms:[{x:0,y:0,el:'C'}]}).atoms.size,1);
console.log({seed:230116,good,bad,textBoundary:true,legacyDefault:true,orphanRefusals:6});
