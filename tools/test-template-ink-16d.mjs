// All 100 templates joined to five distinct host bonds. A short
// primary stroke between two visible labels can be lost in print even
// when the molecular graph still round-trips, e.g. B− and F in BODIPY.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {TEMPLATE_GROUPS as g} from '../frontend/dist/js/templates.js';
import {Doc} from '../frontend/dist/js/model.js';
import {Editor} from '../frontend/dist/js/editor.js';
import {stamp} from '../frontend/dist/js/template-ink.js';
import {docToMolfile,addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {canonicalSmiles} from '../frontend/dist/js/rdkit.js';
import {analyze} from '../frontend/dist/js/chem.js';
import {PRESETS} from '../frontend/dist/js/styles.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {inkQuality} from '../frontend/dist/js/depiction-ink.js';
await createRuntime();
const make=s=>{const d=new Doc();addMolToDoc(d,smilesToMol(s));return d;};
const results=[];
for(const host of ['CC','C=C','c1ccccc1','C1CCCCC1'])for(const t of g.flatMap(x=>x.items))for(const i of host==='c1ccccc1'?[0,1]:[0]){
  const doc=make(host),ed=Object.assign(Object.create(Editor.prototype),{app:{doc},tool:{kind:'tpl',tpl:t}});
  const b=[...doc.bonds.values()][i],hit={type:'bond',id:b.id},A=doc.atoms.get(b.a),B=doc.atoms.get(b.b);
  const pl=ed.computePlacement({x:(A.x+B.x)/2,y:(A.y+B.y)/2},hit),order=b.order;
  const row={host,name:t.name,index:i,order,fused:!!pl?.fused,mirror:!!pl?.mirror,issues:[]};
  results.push(row);
  if(!pl||pl.blocked){row.issues.push('blocked');continue;}
  try{
    stamp(doc,pl,...ed.placementStyle(pl,hit));
  }catch(e){row.issues.push(e.name+': '+e.message);continue;}
  const mol=docToMolfile(doc).molblock;
  row.actual=canonicalSmiles(mol);
  row.wedges=[...doc.bonds.values()].filter(x=>x.stereo).map(x=>x.stereo);
  if(!row.actual)row.issues.push('failed sanitization');
  if([...analyze(doc).info.values()].some(v=>v.err))row.issues.push('bad valence');
  if(row.wedges.length!==t.bonds.filter(x=>x.stereo).length)row.issues.push('wedge count');
  if(doc.fragments().length!==1)row.issues.push('components');
  if(host==='CC'&&pl.fused)row.reference=canonicalSmiles(t.smiles);
  if(row.reference&&row.reference!==row.actual)row.issues.push('identity');
  const {short,hidden,collisions}=inkQuality(doc,doc.style.bondLength);
  row.ink={short,hidden,collisions};
  if(short||hidden||collisions)row.issues.push('ink');
  if(short){
    const scene=buildScene(doc);
    row.shortStrokes=[];
    for(const b of doc.bonds.values()){
      const line=scene.bondGeom.get(b.id)?.main;
      if(!line)continue;
      const ratio=Math.hypot(line.p.x-line.q.x,line.p.y-line.q.y)/doc.style.bondLength;
      if(ratio<.22)row.shortStrokes.push({a:doc.atoms.get(b.a).el,b:doc.atoms.get(b.b).el,ratio});
    }
  }
}
// Automatic layout must not count tightened margins as full clearance.
// The cyclic example is also checked across the full optical series by
// test-borabenzo-r22. Include terminal and non-cyclic pairs here.
for(const s of ['c1cc2c3c(c1)-c1ccccc1[Se]B3[Se]c1ccccc1-2','Cl[Si](Cl)(Cl)Cl','ClSSc1ccccc1']){
  const d=make(s),q=inkQuality(d,d.style.bondLength);
  assert.deepEqual([q.short,q.cramped,q.hidden,q.collisions],[0,0,0,0],s);
  const scene=buildScene(d);
  for(const bond of d.bonds.values()){
    const m=scene.bondGeom.get(bond.id).main;
    const available=m.fullMarginLength??Math.hypot(m.q.x-m.p.x,m.q.y-m.p.y);
    assert.ok(available>=.22*d.style.bondLength,s+' needs room for its labels');
  }
}
// Both strokes of the carbonyl in anthraquinone must meet the sloping
// ring bonds, even on a very large print or in a rotated projection.
let carbonyls=0;
for(const style of PRESETS)for(const angle of [97,114,120,135,145,156,160])for(const spin of [0,31,90,173,248,270])for(const reverse of [false,true]){
  const d=new Doc();
  d.style={...style};
  const at=(degrees,el='C')=>{
    const t=Math.PI*(degrees+spin)/180;
    return d.addAtom(Math.cos(t)*style.bondLength,Math.sin(t)*style.bondLength,{el});
  };
  const c=d.addAtom(0,0),o=at(0,'O'),sides=[at(angle),at(-angle)];
  const id=d.addBond(...(reverse?[o.id,c.id]:[c.id,o.id]),{order:2}).id;
  sides.forEach(a=>d.addBond(c.id,a.id));
  const before=JSON.stringify(d.toJSON());
  const pair=only=>buildScene(d,{only}).bondGeom.get(id).items.map(l=>reverse?[l.x2,l.y2,l.x1,l.y1]:[l.x1,l.y1,l.x2,l.y2]);
  const strokes=pair(null),loose=pair({atoms:new Set([c.id,o.id]),bonds:new Set([id]),texts:new Set(),arrows:new Set()});
  assert.equal(strokes.length,2);
  assert.equal(loose.length,2);
  const hits=new Set();
  for(const [k,[x,y,endX,endY]] of strokes.entries()){
    const [u,v,X,Y]=loose[k];
    assert.ok(Math.abs(X-endX)+Math.abs(Y-endY)<1e-8,'oxygen clearance changed');
    assert.ok(Math.abs(u*o.x+v*o.y)<1e-7,'line overhang in partial export');
    assert.ok(x*o.x+y*o.y<0);
    const i=sides.findIndex(a=>Math.abs(x*a.y-y*a.x)<1e-7&&x*a.x+y*a.y>0);
    assert.ok(i>=0,JSON.stringify([style.id,angle,spin,reverse,k,x,y]));
    hits.add(i);
  }
  assert.equal(hits.size,2);
  assert.equal(JSON.stringify(d.toJSON()),before);
  ++carbonyls;
}
// Near-collinear and very short adjacent bonds cannot safely be
// extrapolated. A wedge must never be treated as a plain C–C segment.
for(const [angle,scale,stereo] of [[179,1,''],[120,.13,''],[120,1,'wedge'],[120,1,'hashw']]){
  const d=new Doc(),l=d.style.bondLength,theta=angle*Math.PI/180;
  const c=d.addAtom(0,0),o=d.addAtom(l,0,{el:'O'});
  const id=d.addBond(c.id,o.id,{order:2}).id;
  for(const side of [-1,1]){
    const a=d.addAtom(scale*l*Math.cos(theta),side*scale*l*Math.sin(theta));
    d.addBond(c.id,a.id,{stereo});
  }
  const pair=buildScene(d).bondGeom.get(id).items;
  assert.equal(pair.length,2);
  for(const line of pair)assert.equal(line.x1,0);
}
console.log(carbonyls+' carbonyl intersections with both bond directions, rotation and partial export');
assert.ok(results.length>=500);
assert.deepEqual(results.filter(r=>r.issues.length),[]);
console.log(results.length+' template and host combinations with visible strokes, no label collisions, valence and wedge checks');
