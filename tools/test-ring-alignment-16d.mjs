// Common drawn rings provide a visual baseline only. No new correspondence
// records, stereochemical operations or coordinates relative to a ring.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {sharedRingAxes} from '../frontend/dist/js/route-rings.js';
import {routeSource} from '../frontend/dist/js/route-source.js';
import {planRoute,applyRoute} from '../frontend/dist/js/route-layout.js';
import {reactionSource,planReaction,applyReaction} from '../frontend/dist/js/reaction-arrange.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {rememberLayout} from '../frontend/dist/js/live-route.js';
await createRuntime();
const fixture=({count=2,turn=0,mirror=false,reverse=false,plain=false,ambiguous=false,hetero=false,n=6}={})=>{
  const d=new Doc(),bl=d.style.bondLength,R=bl/(2*Math.sin(Math.PI/n)),groups=[];
  const add=(x,y,j)=>{
    const ring=[];
    for(let i=0;i<n;i++){
      const q=i*2*Math.PI/n-Math.PI/2+(j===1?turn:0);
      ring.push(d.addAtom(x+R*Math.cos(q)*(mirror&&j===1?-1:1),y+R*Math.sin(q),hetero&&i===1&&j===1?{el:'N'}:{}));
    }
    for(let i=0;i<n-(plain?1:0);i++)d.addBond(ring[i].id,ring[(i+1)%n].id);
    const top=ring[0],sub=d.addAtom(top.x,top.y-bl,{el:j===0?'O':'F'});
    d.addBond(top.id,sub.id);
    groups.push(ring);
  };
  for(let j=0;j<count;j++){
    add(j*135,j%2?-6:5,j);
    if(j){const x=j*135-66;d.addArrow(x+(reverse?25:-25),0,x+(reverse?-25:25),0,{kind:'arrow'});}
  }
  if(ambiguous)add(-85,0,0);
  return {d,groups};
};
const sources=(d,route)=>(route?routeSource:reactionSource)(d,buildScene(d));
const positions=(d,groups)=>groups.map(g=>g.map(a=>d.atoms.get(a.id)));
const middle=g=>(Math.min(...g.map(u=>u.y))+Math.max(...g.map(u=>u.y)))/2;
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
const simulate=(d,route,ringAxis)=>{
  const args={gap:9,ringAxis,length:null,width:Infinity,wrap:'start',align:'left',fill:true,fold:true,parallel:'stack',compact:false},s=sources(d,route),p=route?planRoute(s,args):planReaction(s,args);
  (route?applyRoute:applyReaction)(d,p);return {only:s.only,opts:args};
};
let runs=0;
for(const route of [false,true]){
  for(const n of [4,5,6,7,8])for(const reverse of [false,true])for(const mirror of [true,false]){
    const {d,groups}=fixture({n,reverse,mirror});
    const before=d.clone(),bonds=[...d.bonds.values()].map(b=>({...b}));
    assert.equal(sharedRingAxes(sources(d,route)).size,2);
    simulate(d,route,true);
    const [r]=d.arrows.values();
    for(const g of positions(d,groups))close(middle(g),r.y1);
    for(const frag of d.fragments()){
      const old=before.atoms.get(frag[0]),now=d.atoms.get(frag[0]);
      for(const id of frag)for(const k of ['x','y'])close(before.atoms.get(id)[k]-old[k],d.atoms.get(id)[k]-now[k]);
    }
    assert.deepEqual([...d.bonds.values()],bonds);
    const once=d.clone();simulate(d,route,true);
    for(const a of d.atoms.values())for(const k of ['x','y'])close(a[k],once.atoms.get(a.id)[k]);
    ++runs;
  }
  for(const opt of [{hetero:true},{turn:.21},{plain:true},{ambiguous:true}]){
    const {d}=fixture(opt),other=d.clone();
    assert.equal(sharedRingAxes(sources(d,route)).size,0);
    simulate(d,route,true);simulate(other,route,false);
    assert.deepEqual(d.toJSON(),other.toJSON());
    ++runs;
  }
}
const {d,groups}=fixture({count:4});
assert.equal(sharedRingAxes(sources(d,true)).size,4);
const p=simulate(d,true,true);
for(const r of d.arrows.values())for(const g of groups)close(middle(g),r.y1);
assert.ok(!JSON.parse(nativeText(d,Doc.fromJSON)).requires?.includes('ringAlignment'));
rememberLayout(d,p.only,p.opts);
const v=d.version,retained=d.editRules;
rememberLayout(d,p.only,{...p.opts});
assert.equal(d.version,v);
assert.equal(d.editRules,retained);
const text=nativeText(d,Doc.fromJSON),stored=JSON.parse(text);
assert.ok(stored.requires.includes('ringAlignment'));
assert.equal(Doc.fromJSON(parseDrawingText(text)).editRules.route.ringAxis,true);
const bad=structuredClone(stored);
bad.requires=bad.requires.filter(k=>k!=='ringAlignment');
assert.throws(()=>parseDrawingText(JSON.stringify(bad)));
assert.throws(()=>parseDrawingText(JSON.stringify(stored.drawing)));
rememberLayout(d,p.only,null);
assert.notEqual(d.version,v);
const cleared=d.version;
rememberLayout(d,p.only,null);
assert.equal(d.version,cleared);
assert.ok(!JSON.parse(nativeText(d,Doc.fromJSON)).requires?.includes('ringAlignment'));
console.log(runs+' visual ring alignment and fallback cases, 4 participants, native feature guard and rollback');
