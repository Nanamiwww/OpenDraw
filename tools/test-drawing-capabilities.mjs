// Surface chemistry and drawing fields through independent persistence routes.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,minimumReader,openEnvelope,protectedDrawing,legacyDrawing,verifyReadback,clipboardDrawing,clipboardText} from '../frontend/dist/js/native-file.js';
import {fixedPaperCopy} from '../frontend/dist/js/drawing-version.js';
import {reverseBend} from '../frontend/dist/js/arrow-intent.js';
import {lockChanged} from '../frontend/dist/js/edit-rules.js';
import {officeData,officeOptions,officeWriteText,sameOfficeContent} from '../frontend/dist/js/office-copy.js';
import {projectPlane,setPaperPositions} from '../frontend/dist/js/perspective.js';
import {docToMolfile} from '../frontend/dist/js/io.js';
// Sparse legacy group ids survive duplicate, cut preflight and native readback.
for(const high of [8,Number.MAX_SAFE_INTEGER-1,Number.MAX_SAFE_INTEGER]){
  const graphics=[high,high,1,1,3,3].map((grp,i)=>({id:i+1,kind:i%2?'ellipse':'rect',x:i*10,y:2,w:5,h:7,grp}));
  const d=Doc.fromJSON({format:'StructureStudio',version:2,atoms:[],bonds:[],arrows:[],texts:[],graphics});
  const fragment=d.extract({graphics:graphics.map(g=>g.id)});
  const free=d.newGroup();
  d.insertFragment(fragment,3,7);
  const ids=doc=>[...doc.graphics.values()].map(g=>g.grp),copied=ids(d);
  assert.equal(copied[6],free);
  assert.equal(new Set(copied).size,6);
  assert.ok(copied.every((v,i)=>Number.isSafeInteger(v)&&v>0&&v===copied[i^1]));
  const text=nativeText(d,Doc.fromJSON);
  assert.deepEqual(ids(Doc.fromJSON(JSON.parse(text))),copied);
  const lost=raw=>{const x=Doc.fromJSON(raw);delete x.graphics.get(1).grp;return x;};
  assert.throws(()=>nativeText(d,lost));
  assert.throws(()=>clipboardText(fragment,lost,true));
}
const readers=[];
for(const env of ['OPENDRAW_TEST_READER_OLD','OPENDRAW_TEST_READER_RC46','OPENDRAW_TEST_QC_PREVIOUS']){
 const root=process.env[env];if(!root)continue;
 const {Doc:Old}=await import(pathToFileURL(join(root,'frontend/dist/js/model.js')));
 readers.push({env,Old});
}
const encode=d=>JSON.parse(nativeText(d,Doc.fromJSON));
const again=d=>Doc.fromJSON(encode(d));
const copy=d=>d.extract({atoms:[...d.atoms.keys()],arrows:[...d.arrows.keys()],texts:[],graphics:[]});
for(const [el,hc] of [['S',4],['P',5]]){
 const d=new Doc();d.addAtom(0,0,{el,hc,valenceH:hc});
 const raw=encode(d),f=copy(d),clip=clipboardDrawing(f),office=officeData(d,f,{});
 assert.deepEqual(raw.requires,['explicitValence']);
 assert.deepEqual(minimumReader(d.toJSON()),{Version:'2.0.0',Build:2301});
 assert.equal(f.version,2);assert.equal(raw.drawing.version,2);
 assert.equal(officeOptions(d,f,false).minimum,0);
 assert.throws(()=>legacyDrawing(d.toJSON()));assert.throws(()=>officeData(d,f,{legacy:true}));
 const chemistry=x=>docToMolfile(x,null,{version:'V3000'}).molblock.split('\n').slice(3).join('\n');
 const ref=chemistry(d);assert.match(ref,new RegExp('VAL='+hc+'\\b'));
 for(const payload of [raw,clip,JSON.parse(officeWriteText(d)),JSON.parse(office.doc),JSON.parse(office.fragment)]){
  const read=again(Doc.fromJSON(payload));
  assert.equal(read.toJSON().atoms[0].valenceH,hc);assert.equal(chemistry(read),ref);
  assert.equal(openEnvelope(payload).atoms.length,1);
  for(const {Old} of readers)assert.throws(()=>Old.fromJSON(structuredClone(payload)));
 }
 for(const {Old,env} of readers){
  const earlier=Old.fromJSON(structuredClone(d.toJSON())).toJSON().atoms[0].valenceH;
  assert.equal(earlier,env==='OPENDRAW_TEST_READER_OLD'?undefined:hc,env);
 }
 const bad=structuredClone(raw);bad.drawing.atoms[0].hc=3;assert.throws(()=>Doc.fromJSON(bad));
 d.editRules={pins:[1]};
 const old=encode(d);old.requires=old.requires.filter(v=>v!=='explicitValence');old.minimumReader='1.0.44.2201';
 assert.equal(again(Doc.fromJSON(old)).toJSON().atoms[0].valenceH,hc);
}
for(const v of [{kind:'arrow',color:'#334455'},{kind:'fishhook',flatHeadRight:true}]){
 const d=new Doc();d.addArrow(0,0,30,0,v);
 const raw=encode(d);assert.equal(raw.version,1);assert.equal(copy(d).version,1);
 assert.equal(clipboardDrawing(copy(d)).format,'StructureStudio.Fragment');
 for(const C of [Doc,...readers.map(r=>r.Old)]){
  const loaded=C.fromJSON(structuredClone(raw)).toJSON();
  for(const [k,value] of Object.entries(v))assert.equal(loaded.arrows[0][k],value);
 }
}
for(const curv of [0,.4,-.4]){
  const sketch=new Doc(),atom=sketch.addAtom(30,20);
  sketch.editRules={pins:[atom.id]};
  const r=sketch.addArrow(0,0,50,0,{kind:'fishhook',curv});
  for(let i=0;i<4;i++){
    if(i)reverseBend(r);
    sketch.touch();
    const expected=!curv&&!!(i%2),env=JSON.parse(nativeText(sketch,Doc.fromJSON));
    assert.equal(!!Doc.fromJSON(env).arrows.get(r.id).flatHeadRight,expected);
    assert(officeWriteText(sketch));
    const old=structuredClone(env);
    if(!expected)old.drawing.arrows[0].flatHeadRight=false;
    assert.doesNotThrow(()=>Doc.fromJSON(old));
    const damaged=structuredClone(env.drawing);
    damaged.arrows[0].flatHeadRight=!expected;
    assert.throws(()=>verifyReadback(env,{toJSON:()=>damaged}));
  }
}
// Changing the visible representation invalidates only its own import hint.
// A file, a cut and a Word copy must agree both before and after the edit.
for(const [list,key,make,edit] of [
 ['atoms','cdElements',(d,a)=>Object.assign(a,{label:'[C,N]',cdElements:'6 7'}),a=>a.iso=13],
 ['atoms','cdElements',(d,a)=>Object.assign(a,{label:'[C,N]',cdElements:'6 7'}),a=>a.rad=1],
 ['atoms','cdAutoH',(d,a)=>Object.assign(a,{hc:1,cdAutoH:1}),a=>a.hc=2],
 ['atoms','valenceH',(d,a)=>Object.assign(a,{hc:1,valenceH:1}),a=>a.hc=2],
 ['bonds','cdBond',(d,a,b)=>d.addBond(a.id,b.id,{stereo:'wedge',cdBond:{base:1,line:'wedge',topology:'Ring'}}),b=>b.stereo='hash'],
 ...[t=>t.text='R2',t=>t.rotation=90].map(edit=>['texts','cdLabel',d=>d.addText(12,15,'R1',{cdLabel:{label:'R1',kind:'GenericNickname'}}),edit]),
 ...['ionic','threecenter'].flatMap(cdLink=>['solid','hbond','arrow'].map(style=>
  ['graphics','cdLink',(d,a,b)=>d.addGraphic('link',{a:[a.id],b:[b.id],style:'dash',cdLink}),g=>g.style=style]))
]){
 const d=new Doc(),item=make(d,d.addAtom(0,0),d.addAtom(20,0));
 const sel=Object.fromEntries(['atoms','texts','graphics','arrows'].map(k=>[k,[...d[k].keys()]]));
 const initial=structuredClone(encode(d)),hint=structuredClone(item[key]);
 assert.deepEqual(again(d)[list].get(item.id)[key],hint);
 for(const changed of [false,true]){
  if(changed){edit(item);d.touch();}
  const f=d.extract(sel),raw=d.toJSON(),office=officeData(d,f,{}),expected=changed?undefined:hint;
  assert.equal(raw.version,f.version);assert.equal(raw.version,d.formatVersion());
  for(const payload of [encode(d),JSON.parse(clipboardText(f,Doc.fromJSON,true)),JSON.parse(office.doc),JSON.parse(office.fragment)]){
   const next=Doc.fromJSON(payload);
   assert.deepEqual(next[list].get(item.id)[key],expected,key);
   assert.equal(next.toJSON().version,raw.version);
  }
  assert(officeWriteText(d));assert(sameOfficeContent(officeWriteText(d),officeWriteText(again(d))));
  assert.deepEqual(item[key],hint,'saving cannot mutate history');
  const locks={[list]:[item.id]},snapshot=JSON.parse(JSON.stringify(raw));
  assert(!lockChanged(d,snapshot,locks),'stale import attributes cannot obstruct unrelated edits');
  d[list].delete(item.id);
  assert(lockChanged(d,snapshot,locks),'missing locked items must still be detected');
  d[list].set(item.id,item);
 }
 if(initial.drawing){
  // Invalid import data in an existing protected payload still fails closed.
  edit(initial.drawing[list].find(x=>x.id===item.id));
  assert.throws(()=>Doc.fromJSON(initial));
 }
}
for(const key of ['safe1','constructor','toString','__proto__'])for(const own of [false,true]){
 const d=new Doc(),atoms=[0,15,30].map(x=>d.addAtom(x,0));
 d.addBond(atoms[0].id,atoms[1].id);d.addBond(atoms[1].id,atoms[2].id);
 setPaperPositions(d,projectPlane(atoms,40,0));
 const raw=structuredClone(d.toJSON());raw.bonds[0].sid=key;
 if(own)Object.defineProperty(raw.styles,key,{value:{...raw.style,lineWidth:1.25},enumerable:true});
 const parsed=Doc.fromJSON(raw),projected=fixedPaperCopy(raw,parsed),clean=fixedPaperCopy(parsed.toJSON(),parsed);
 assert(clean&&projected);
 const width=p=>p.styles[p.bonds[0].sid]?.lineWidth;
 assert(Number.isFinite(width(clean))&&width(clean)>0);assert.equal(width(clean),width(projected));
}
const d=new Doc(),a=d.addAtom(0,0),b=d.addAtom(16,2),c=d.addAtom(24,10);
d.addBond(a.id,b.id);d.addBond(b.id,c.id);
d.editRules={pins:[a.id,b.id],locks:{atoms:[b.id],bonds:[4]}};
const file=encode(d);
{
  const r=Doc.fromJSON(file),record=r.addRecord('assay',[['k','3'],['k','4']]);
  const check=r.addCheck('example.sdf',[{kind:'3d',text:'verify geometry'}],[a.id,b.id]);
  Object.assign(r.atoms.get(a.id),{rec:record.id,chk:check.id});
  const saved=JSON.parse(nativeText(r,Doc.fromJSON));
  for(const change of [
    v=>v.records[0].name='other',v=>v.records[0].props.reverse(),v=>v.records[0].props.pop(),
    v=>v.records[0].props[1][1]='5',v=>v.checks[0].done=true,v=>v.checks[0].focus=[],
    v=>v.checks[0].items[0].text='changed',v=>delete v.atoms[0].chk,
  ]){
    const raw=structuredClone(saved.drawing);
    change(raw);assert.throws(()=>verifyReadback(saved,{toJSON:()=>raw}));
  }
  const long=structuredClone(saved);long.drawing.records[0].props[0][1]='x'.repeat(100001);
  assert.throws(()=>Doc.fromJSON(long));
  const frag=copy(r);assert.doesNotThrow(()=>clipboardText(frag,Doc.fromJSON,true));
  frag.records[0].props[0][1]='x'.repeat(100001);
  assert.throws(()=>clipboardText(frag,Doc.fromJSON,true));
}
{
  const raw=structuredClone(file);
  raw.drawing.atoms.forEach((v,i)=>{v.mdlRelative=i===2?-30:20;});
  const restored=Doc.fromJSON(raw);
  verifyReadback(raw,restored);
  for(const ids of [[5,5,-6],[5,6,-7],[5,5,6],[5,5,5],[5,undefined,-7]]){
    const z=structuredClone(restored.toJSON());
    z.atoms.forEach((a,i)=>{a.mdlRelative=ids[i];});
    if(ids[1]===5&&ids[2]===-6)verifyReadback(raw,{toJSON:()=>z});
    else assert.throws(()=>verifyReadback(raw,{toJSON:()=>z}));
  }
  const pairs=structuredClone(file);pairs.drawing.atoms.forEach((v,i)=>{v.mdlRelative=i===2?30:20;});
  const joined=structuredClone(pairs.drawing);joined.atoms.forEach(v=>{v.mdlRelative=1;});
  assert.throws(()=>verifyReadback(pairs,{toJSON:()=>joined}));
}
for(const change of [r=>r.pins=[a.id,c.id],r=>delete r.pins,r=>r.locks.atoms=[a.id]]){
 const x=Doc.fromJSON(file);change(x.editRules);assert.throws(()=>verifyReadback(file,x));
}
for(const change of [r=>r.pins=[a.id,a.id],r=>r.pins=[1000],r=>r.unknown=true]){
 const x=structuredClone(file);change(x.drawing.editRules);assert.throws(()=>Doc.fromJSON(x));
}
const x=Doc.fromJSON(file);x.editRules={locks:x.editRules.locks,pins:x.editRules.pins};verifyReadback(file,x);
x.editRules.pins.reverse();verifyReadback(file,x);
for(const mutate of [v=>v.style.futureRule=true,v=>v.atoms[0].futureOptical=true,v=>v.bonds[0].order=6]){
 const damaged=structuredClone(file);mutate(damaged.drawing);assert.throws(()=>Doc.fromJSON(damaged));
}
for(const mutate of [v=>v.atoms.get(1).charge=1,v=>v.bonds.get(4).order=2,v=>v.style.lineWidth+=.2]){
 const other=Doc.fromJSON(file);mutate(other);assert.throws(()=>verifyReadback(file,other));
}
console.log('Valence/MOL, clipboard, Office, prior headers, ink, fishhooks, style IDs and edit constraints passed. Optional readers:',readers.map(x=>x.env).join(', '));
