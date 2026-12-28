// File and in-memory transfer checks. Uses generated fixtures and the
// distributed perspective example, with no desktop or clipboard calls.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Doc,History} from '../frontend/dist/js/model.js';
import {nativeText,parseDrawingText,clipboardText,recoveryText} from '../frontend/dist/js/native-file.js';
import {officeData,officeWriteText} from '../frontend/dist/js/office-copy.js';
import {fixedPaperCopy} from '../frontend/dist/js/drawing-version.js';
import {viewIndex,depthWeight} from '../frontend/dist/js/perspective.js';
import {imageWithGraph,embeddedGraph} from '../frontend/dist/js/image-graph.js';
import {NUM_RANGE} from '../frontend/dist/js/styles.js';

const read=s=>Doc.fromJSON(parseDrawingText(s));
const save=d=>nativeText(d,Doc.fromJSON);
const scale=(d,b)=>d.styleOf(b).lineWidth*depthWeight(viewIndex(d),b);
const width=d=>scale(d,[...d.bonds.values()][0]);
const fixture=protectedList=>{
  const d=new Doc(),sid=d.ensureStyle({...d.style,id:'stroke',lineWidth:1.143});
  const a=d.addAtom(0,0,protectedList?{label:'[C,N]',cdElements:'6 7',charge:1}:{}),b=d.addAtom(14,0,{el:'F'});
  d.addBond(a.id,b.id);d.addText(4,14,'A');d.addArrow(0,-15,40,-15);
  d.addGraphic('line',{x1:0,y1:-19,x2:40,y2:-19});
  for(const kind of ['atoms','bonds','texts','arrows','graphics'])for(const item of d[kind].values())item.sid=sid;
  return d;
};
for(const protectedList of [false,true]){
  const d=fixture(protectedList),file=save(d);
  assert.equal(!!JSON.parse(file).drawing,protectedList);
  const edit=change=>{const raw=JSON.parse(file);change(raw.drawing||raw);return JSON.stringify(raw);};
  for(const kind of ['atoms','bonds','texts','arrows','graphics']){
    for(const value of ['unknown','constructor',17,true,{},[]])
      assert.throws(()=>read(edit(raw=>raw[kind][0].sid=value)),kind);
    for(const empty of [null,undefined,'',0,false]){
      const copy=read(edit(raw=>raw[kind][0].sid=empty));
      assert.equal([...copy[kind].values()][0].sid,undefined,kind);
    }
  }
  assert.throws(()=>read(edit(raw=>delete raw.styles)));
  for(const [key,[min,max]] of Object.entries(NUM_RANGE)){
    for(const bad of [min-.1,max+.1,'wrong',[],false]){
      assert.throws(()=>read(edit(raw=>raw.styles.stroke[key]=bad)),key);
      assert.throws(()=>read(edit(raw=>raw.style[key]=bad)),key);
    }
  }
  for(const invalid of [null,{},'',NaN]){
    assert.throws(()=>read(edit(raw=>raw.styles.stroke.lineWidth=invalid)));
  }
  if(!protectedList){
    const oldStyle=read(edit(raw=>{raw.styles.stroke={lineWidth:'1.143',headWidth:null};delete raw.style;}));
    assert.equal(width(oldStyle),1.143);
    const without={format:'StructureStudio',version:1,atoms:[{id:1,x:0,y:0,sid:null}],styles:null};
    assert.equal(read(JSON.stringify(without)).atoms.size,1);
  }
  for(const id of ['名称 带空格','a.b','A'.repeat(64),'L'.repeat(80),'constructor','__proto__']){
    const src=read(edit(raw=>raw.styles.stroke.id=id));
    const target=new Doc();target.ensureStyle({...target.style,id,lineWidth:.81});
    const app={doc:target,replaceDoc(doc){this.doc=doc;}},history=new History(app);
    assert(history.run(()=>app.doc.insertFragment(src.toJSON(),0,0)));
    const expected=1.143,inserted=[...app.doc.bonds.values()][0];
    assert.match(inserted.sid,/^[A-Za-z0-9_-]{1,64}$/);
    assert.equal(app.doc.styleOf(inserted).id,id);
    for(const text of [save(app.doc),recoveryText(app.doc.toJSON()),officeWriteText(app.doc)]){
      const copy=read(text);
      assert.equal(width(copy),expected);
      assert.equal([...copy.atoms.values()][0].charge,protectedList?1:0);
    }
    history.undo();assert.equal(app.doc.atoms.size,0);history.redo();
    assert.equal(width(app.doc),expected);assert.equal(width(read(save(app.doc))),expected);
  }
  for(const change of [doc=>doc.styles.stroke.lineWidth=-1,doc=>[...doc.bonds.values()][0].sid='missing']){
    const corrupt=read(file);change(corrupt);
    assert.throws(()=>save(corrupt));assert.equal(officeWriteText(corrupt),null);
  }
}
console.log('Native style guards, 5 reference types, old defaults, custom ID collisions, recovery, history and Office payloads passed.');

const original=readFileSync(new URL('../examples/perspective-after.chemdoc',import.meta.url),'utf8');
const d=read(original),ids=[...d.atoms.keys()],untouched=save(d);
const check=(doc,copy)=>{
  for(const [id,b] of copy.bonds){
    const ref=doc.bonds.get(id);
    assert.equal(scale(copy,b),scale(doc,ref),String(id));
    assert.deepEqual([b.a,b.b,b.order,b.stereo],[ref.a,ref.b,ref.order,ref.stereo]);
  }
  for(const [id,a] of copy.atoms){
    const ref=doc.atoms.get(id);assert.deepEqual([a.x,a.y,a.el,a.charge],[ref.x,ref.y,ref.el,ref.charge]);
  }
};
for(let mask=1;mask<(1<<ids.length);mask++){
  const atoms=ids.filter((_,i)=>mask&(1<<i));
  const f=d.extract({atoms}),payload=officeData(d,f,{});
  const copies=[Doc.fromJSON(JSON.parse(clipboardText(f,Doc.fromJSON,true))),read(payload.doc),
    Doc.fromJSON(JSON.parse(payload.fragment)),read(officeWriteText(read(payload.doc)))];
  for(const copy of copies){
    check(d,copy);
    assert.equal([...copy.atoms.values()].filter(a=>a.tilt).length,atoms.length===ids.length?ids.length:0);
  }
}
assert.equal(save(d),untouched);
{
  const mixed=read(original),other=mixed.insertFragment(mixed.extract({atoms:ids}),90,0);
  const selected=mixed.extract({atoms:[2,3,...other.atoms]});
  const copy=Doc.fromJSON(selected);
  assert(!copy.atoms.get(2).tilt&&copy.atoms.get(other.atoms[0]).tilt);
  check(mixed,copy);
  const fixed=fixedPaperCopy(selected,mixed);
  assert.equal(fixed.version,1);check(mixed,Doc.fromJSON(fixed));
}
{
  const inherited=read(original);
  for(const atom of inherited.atoms.values())if(atom.id!==1)delete atom.tilt;
  inherited.touch();
  check(inherited,Doc.fromJSON(inherited.extract({atoms:[2,3]})));
  inherited.style.lineWidth=20;
  const unchanged=save(inherited);
  assert.throws(()=>inherited.extract({atoms:[2,3]}));
  assert.equal(save(inherited),unchanged);
}
console.log('All 255 nonempty selections, split and intact views, mixed selections, protected overflows and compatibility copies passed.');

{
  const doc=read(original),only={atoms:new Set(ids)};
  doc.style.name='private-global-name';
  const sid=doc.ensureStyle({...doc.style,id:'private-id',name:'private-style',labelFont:'PrivateFont',lineWidth:.95});
  doc.bonds.get(8).sid=sid;doc.addText(17,26,'private-caption');
  const other=doc.addAtom(250,250,{label:'private-other'});
  other.sid=doc.ensureStyle({...doc.style,id:'private-excluded',lineWidth:1.4});
  const svg=imageWithGraph('svg','<svg></svg>',doc,only),payload=svg.match(/<metadata[^>]*>([^<]+)</)[1];
  const json=Buffer.from(payload,'base64').toString('utf8'),data=JSON.parse(json);
  assert(!/private/i.test(json));assert.deepEqual(data.value.styles,{});
  assert.equal(data.value.bondWidths.length,doc.bonds.size);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  for(const image of [Buffer.from(svg),imageWithGraph('png',png,doc,only)]){
    const reopened=embeddedGraph(image);assert.equal(reopened.atoms.size,8);
    check(doc,reopened);check(doc,read(save(reopened)));
  }
  const readPayload=change=>{
    const altered=structuredClone(data);change(altered.value);
    return embeddedGraph(Buffer.from(svg.replace(payload,Buffer.from(JSON.stringify(altered)).toString('base64'))));
  };
  for(const val of [null,0,-1,21,{},'0.7'])assert.throws(()=>readPayload(v=>v.bondWidths[0]=val));
  assert.throws(()=>readPayload(v=>v.bondWidths.pop()));
  const legacy=readPayload(v=>delete v.bondWidths);
  assert.equal(legacy.atoms.size,8);
  const sanitized=readPayload(v=>{v.bonds[0].sid='unsafe';v.styles.unsafe={name:'private-foreign',lineWidth:1.7};});
  check(doc,sanitized);assert(!/private/i.test(save(sanitized)));
}
console.log('Editable SVG and PNG retain bounded numeric widths, preserve viewpoint once and exclude private names, fonts and unrelated objects.');
