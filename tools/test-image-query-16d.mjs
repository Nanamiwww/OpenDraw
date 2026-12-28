// The public image must not change the query on the way back to the canvas.
// Simulate the previous reader's exact-format gate; real prior versions are
// covered separately in cross-version QA, with no build-tree dependency here.
import assert from 'node:assert/strict';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {embeddedGraph,imageWithGraph} from '../frontend/dist/js/image-graph.js';
import {parseMolfile,writeMolfile} from '../frontend/dist/js/molfile.js';
import {addMolToDoc} from '../frontend/dist/js/io.js';
import {crc32} from '../frontend/dist/js/util.js';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const original='<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0L1 1"/></svg>';
const doc=new Doc(),atom=doc.addAtom(0,0),other=doc.addAtom(17,0,{el:'F'});
const b=doc.addBond(atom.id,other.id);
b.sid=doc.ensureStyle({...doc.style,id:'private-stroke',name:'private-name',lineWidth:1.143});
doc.addText(70,90,'private-caption');
const arrow=doc.addArrow(40,0,60,0,'arrow');
const omitted=doc.addAtom(95,0,{el:'N'}),only={atoms:new Set([atom.id,other.id])};
Object.assign(omitted,{label:'[N,O]',cdElements:'7 8',charge:1});
doc.editRules={route:{scope:{atoms:[atom.id,other.id,omitted.id],arrows:[arrow.id]},gap:8,length:null,width:null,
  wrap:'start',align:'left',fill:true,fold:true,parallel:'stack',compact:false,ringAxis:true}};
const list=[0,1,-2,8,-8];
let cases=0;
for(const charge of list)for(const negative of [false,true]){
  const prefix=negative?'NOT ':'';
  Object.assign(atom,{label:prefix+'[C,N]',cdElements:prefix+'6 7',charge});doc.touch();
  const snapshot=nativeText(doc,Doc.fromJSON);
  assert(JSON.parse(snapshot).requires.includes('ringAlignment'));
  const svg=imageWithGraph('svg',original,doc,only);
  const tag=svg.match(/<metadata id="OpenDraw-Structure">([A-Za-z0-9+/=]+)<\/metadata>/);
  assert(tag);assert.equal(svg.replace(tag[0],''),original);
  const json=Buffer.from(tag[1],'base64').toString('utf8'),wire=JSON.parse(json);
  // A charged site outside the selection must not upgrade a neutral image.
  assert.equal(wire.format,charge?'OpenDraw-Structure.2':'OpenDraw-Structure');
  assert(!/private-|ringAxis|editRules|7 8/.test(json));
  const bytes=Buffer.from(imageWithGraph('png',png,doc,only));
  const pos=bytes.indexOf('odGR');
  assert(pos>4);
  const length=bytes.readUInt32BE(pos-4);
  const part=JSON.parse(bytes.subarray(pos+4,pos+4+length).toString('utf8'));
  assert.equal(part.format,wire.format);
  assert.deepEqual(part.value,wire.value);
  assert.deepEqual(Buffer.concat([bytes.subarray(0,pos-4),bytes.subarray(pos+8+length)]),png);
  for(const image of [Buffer.from(svg),bytes]){
    const opened=embeddedGraph(image);
    for(const d of [opened,Doc.fromJSON(parseDrawingText(nativeText(opened,Doc.fromJSON)))]){
      const site=d.atoms.get(atom.id);
      assert.deepEqual([site.label,site.cdElements,site.charge],[atom.label,atom.cdElements,charge]);
      assert.equal(d.atoms.size,2);assert.equal(d.bonds.size,1);
      assert.equal(d.styleOf(d.bonds.get(b.id)).lineWidth,1.143);
      assert(!d.editRules&&!d.texts.size&&!d.arrows.size);
    }
    cases++;
  }
  const alter=fn=>{
    const changed=structuredClone(wire);fn(changed);
    return embeddedGraph(Buffer.from(svg.replace(tag[1],Buffer.from(JSON.stringify(changed)).toString('base64'))));
  };
  assert.throws(()=>alter(w=>w.format='OpenDraw-Structure.999'));
  assert.throws(()=>alter(w=>w.format=charge?'OpenDraw-Structure':'OpenDraw-Structure.2'));
  for(const bad of [null,-9,9,.5,'1'])assert.throws(()=>alter(w=>w.value.atoms[0].charge=bad));
  assert.throws(()=>alter(w=>w.value.atoms[0].label='[C,O]'));
  assert.throws(()=>alter(w=>w.value.atoms[0].cdElements='6 7 7'));
  assert.equal(nativeText(doc,Doc.fromJSON),snapshot);
}
console.log(cases+' SVG/PNG list-query round trips passed. Untouched image bytes, old neutral wire format, explicit unsupported format for charged lists, scope and damaged payload rejection verified.');

// MDL type 4 is a legal aromatic bond in a connection table. Both supported
// MOL dialects resolve that encoding before creating an editable image.
const benzene={
  atoms:Array.from({length:6},(_,i)=>({x:1.5*Math.cos(i*Math.PI/3),y:1.5*Math.sin(i*Math.PI/3),el:'C'})),
  bonds:Array.from({length:6},(_,i)=>({a:i,b:(i+1)%6,order:1,aromatic:true,stereo:''}))
};
for(const version of ['V2000','V3000']){
  const text=writeMolfile(benzene,{version});
  const entries=version==='V2000'?text.split('\n').slice(10,16).map(l=>Number(l.slice(6,9))):
    text.split('M  V30 BEGIN BOND')[1].split('M  V30 END BOND')[0].trim().split('\n').map(l=>Number(l.trim().split(/\s+/)[3]));
  assert.deepEqual(entries,Array(6).fill(4));
  const d=new Doc();addMolToDoc(d,parseMolfile(text));
  const expected=[1,1,1,2,2,2],orders=v=>[...v.bonds.values()].map(b=>b.order).sort();
  assert.deepEqual(orders(d),expected);
  for(const [fmt,source] of [['svg',original],['png',png]]){
    const bytes=Buffer.from(imageWithGraph(fmt,source,d,{atoms:new Set(d.atoms.keys())}));
    assert.deepEqual(orders(embeddedGraph(bytes)),expected);
  }
}

// A ChemDraw special order is represented separately from the ordinary
// line used to draw it. Preserve that data, including the string "4".
const q=new Doc(),left=q.addAtom(0,0),right=q.addAtom(17,0),line=q.addBond(left.id,right.id);
line.cdBond={order:'4',base:1,line:''};q.touch();
const scope={atoms:new Set(q.atoms.keys())};
const saved=embeddedGraph(Buffer.from(imageWithGraph('svg',original,q,scope)));
assert.deepEqual(saved.bonds.get(line.id).cdBond,line.cdBond);
delete line.cdBond;line.order=2;q.touch();
let damaged=0;
for(const [fmt,source] of [['svg',original],['png',png]]){
  const bytes=Buffer.from(imageWithGraph(fmt,source,q,scope));
  const tag=fmt==='svg'?bytes.toString().match(/<metadata[^>]*>([^<]+)</)[1]:null;
  const pos=fmt==='png'?bytes.indexOf('odGR'):-1;
  const end=fmt==='png'?pos+4+bytes.readUInt32BE(pos-4):0;
  const originalWire=JSON.parse(tag?Buffer.from(tag,'base64').toString():bytes.subarray(pos+4,end).toString());
  const changed=fn=>{
    const obj=structuredClone(originalWire);fn(obj.value);
    const body=Buffer.from(JSON.stringify(obj));
    if(tag)return Buffer.from(bytes.toString().replace(tag,body.toString('base64')));
    // Preserve a valid chunk length AND CRC, so a failed read actually
    // tests the chemistry validator rather than transport corruption.
    const chunk=Buffer.alloc(body.length+12);
    chunk.writeUInt32BE(body.length);chunk.write('odGR',4);body.copy(chunk,8);
    chunk.writeUInt32BE(crc32(chunk,4,chunk.length-4),chunk.length-4);
    return Buffer.concat([bytes.subarray(0,pos-4),chunk,bytes.subarray(end+4)]);
  };
  for(const fn of [
    v=>v.bonds[0].order=4,v=>v.bonds[0].order=null,v=>v.bonds[0].order='2',v=>v.bonds[0].a=9999,
    v=>v.bonds[0].stereo='invalid',v=>v.atoms[0].charge=null,v=>v.atoms[0].el=23,v=>v.atoms[0].el=null,
    v=>v.atoms[0].charge=9,v=>v.atoms[0].iso=-1,v=>v.atoms[0].id=v.atoms[1].id,
    v=>v.atoms[0].mdlRelative='1',v=>v.atoms[0].tilt={x:42,y:'bad'},v=>v.atoms[0].x=null
  ]){
    assert.throws(()=>embeddedGraph(changed(fn)),String(fn));damaged++;
  }
  const legacy=embeddedGraph(changed(v=>{
    delete v.style;delete v.version;delete v.atoms[0].el;delete v.bonds[0].order;
  }));
  assert.equal(legacy.atoms.get(left.id).el,'C');assert.equal(legacy.bonds.get(line.id).order,1);
}
console.log('MOL V2000/V3000 aromatic type 4 imports, special CDX order 4 and old defaults preserved. '+damaged+' damaged structures refused in valid image containers.');
