// Focus on decisions that can change the chemistry. The companion
// interface test draws the examples, saves, reopens and exports them.
import assert from 'node:assert/strict';
import {Doc} from '../frontend/dist/js/model.js';
import {Editor} from '../frontend/dist/js/editor.js';
import {analyze} from '../frontend/dist/js/chem.js';
import {canExtend,automaticBond} from '../frontend/dist/js/bond-placement.js';
import {planChain,chainNumber} from '../frontend/dist/js/chain-path.js';
import {stamp} from '../frontend/dist/js/template-ink.js';
import {newBondAngles} from '../frontend/dist/js/layout.js';
import {DEG,v,normAngle} from '../frontend/dist/js/util.js';

const canvas=()=>{
  const doc=new Doc(), history={};
  const ed=Object.assign(Object.create(Editor.prototype),{app:{doc,history},zoom:2});
  const add=(x,y,data)=>doc.addAtom(x*ed.bl,y*ed.bl,data);
  return {ed,doc,add};
};
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' ≠ '+y);
const ket=(key,args={})=>({type:'keydown',key,...args});
{
  const d={kind:'chain'};
  for(const args of [{type:'keyup'},{ctrlKey:true},{metaKey:true},{altKey:true},{isComposing:true},{keyCode:229}])
    assert.equal(chainNumber(d,ket('7',args)),false);
  assert.equal(chainNumber({kind:'chain',snake:true},ket('7')),false);
  assert.equal(chainNumber({kind:'bondDraw'},ket('7')),false);
  assert.equal(d.digits,undefined);
  for(const key of ['1','2'])assert.ok(chainNumber(d,ket(key)));
  chainNumber(d,ket('2',{repeat:true}));
  assert.equal(d.digits,'12');
  chainNumber(d,ket('Backspace'));chainNumber(d,ket('Backspace'));
  assert.equal(d.digits,'');
  chainNumber(d,ket('!',{code:'Digit1',shiftKey:true}));
  assert.equal(d.digits,'1');
}

// Four single bonds already fill a carbon. Neither a click nor automatic
// chain growth may change its substituents or directed stereo information.
{
  const {doc,ed,add}=canvas(),c=add(0,0);
  for(const [i,el] of ['F','Cl','Br','I'].entries()) {
    const angle=i*Math.PI/2;
    const x=add(Math.cos(angle),Math.sin(angle),{el});
    doc.addBond(c.id,x.id,{stereo:i===1?'wedge':i===2?'hashw':''});
  }
  const before=JSON.stringify(doc.toJSON());
  assert.equal(automaticBond(ed,c.id),null);
  assert.equal(canExtend(doc,c.id),false);
  const end={x:3*ed.bl,y:3*ed.bl};
  assert.equal(planChain(ed,{from:c.id,moved:true},end,{}).blocked,'site');
  assert.equal(planChain(ed,{start:end,from:null,moved:true},c,{}).blocked,'site');
  ed.tool={kind:'ring',size:6};
  assert.ok(ed.computePlacement(c,{type:'atom',id:c.id},{sprout:true}).blocked);
  assert.equal(JSON.stringify(doc.toJSON()),before);
}
{
  const {doc,add}=canvas();
  // Preserve legitimate additions to a phosphorus and dative donors.
  const p=add(0,0,{el:'P'});
  for(let i=0;i<3;i++)doc.addBond(p.id,add(i-1,1,{el:'Cl'}).id);
  assert.equal(canExtend(doc,p.id,2),true);
  const oxygen=add(5,5,{el:'O',hc:2});
  assert.equal(canExtend(doc,oxygen.id),false);
  assert.equal(canExtend(doc,oxygen.id,9),true);
  const fluorine=add(3,2,{el:'F'});
  assert.equal(canExtend(doc,fluorine.id,2),false);
  assert.equal(canExtend(doc,fluorine.id),true);
}

// One existing atom at each end. Only the typed number of *new carbons*
// may be inserted, with even and odd zigzag phases both supported.
for(const n of [3,4]) {
  const {ed,doc,add}=canvas(),origin=add(0,0,{el:'N'}),end=add(n*Math.sqrt(3)/2,-.5*(n%2),{el:'O'});
  const gesture={from:origin.id,moved:true,digits:String(n-1)};
  const probe={x:end.x+.08*ed.bl,y:end.y-.05*ed.bl};
  const plan=planChain(ed,gesture,probe,{});
  assert.equal(plan.blocked,undefined);
  assert.equal(plan.added,n-1);
  assert.equal(plan.targets.at(-1),end.id);
  near(v.dist(plan.pts.at(-1),end),0);
  let prev=origin;
  for(const pt of plan.pts){near(v.dist(prev,pt),ed.bl);prev=pt;}
  assert.equal(doc.atoms.size,2);
  assert.equal(doc.bonds.size,0);
  assert.equal(planChain(ed,{...gesture,digits:'12'},end,{}).blocked,'end');
  ed.history.hidden={atoms:[end.id]};
  assert.equal(planChain(ed,gesture,end,{}).targets.length,0);
}

// A two-bond bridge in reverse can also have a unique valid zigzag.
// From the alkyne the Shift alternative is a deliberate invalid kink.
{
  const {doc,ed,add}=canvas(),A=add(-1,0),T=add(0,0),N=add(1.5,Math.sqrt(3)/2,{el:'N'});
  doc.addBond(A.id,T.id,{order:3});
  for(const [a,b]of [[T,N],[N,T]]){
    const gesture={from:a.id,moved:true,digits:'1'};
    const plan=planChain(ed,gesture,b,{});
    assert.equal(plan.blocked,undefined);
    assert.equal(plan.added,1);
    near(plan.pts[0].x,ed.bl);near(plan.pts[0].y,0);
    const flipped=planChain(ed,gesture,b,{shiftKey:true});
    assert.equal(flipped.blocked,a===T?'end':undefined);
  }
}
// The end of a spectator bond and a new bond interior must remain
// separate, in both directions. A normal mid-bond crossing is valid.
for(const kind of ['atom','bond','crossing']){
  const {doc,ed,add}=canvas(),A=add(-1,0),T=add(0,0);
  doc.addBond(A.id,T.id,{order:3});
  const x=kind==='bond'?1:.5;
  const p=add(x,kind==='atom'?0:-.5),q=add(x,kind==='atom'?1:.5);
  doc.addBond(p.id,q.id);
  const gesture={from:T.id,digits:'1',moved:true};
  const plan=planChain(ed,gesture,{x:ed.bl,y:0},{});
  assert.equal(plan.blocked,kind==='atom'?'overlap':kind==='bond'?'occupied':undefined);
  assert.equal(!!automaticBond(ed,T.id),kind==='crossing');
  ed.tool={kind:'ring',size:6};
  const hit={type:'atom',id:T.id};
  for(const guide of [null,{sprout:true}]){
    const placement=ed.computePlacement(T,hit,guide);
    assert.equal(!!placement.blocked,kind!=='crossing');
  }
  ed.tool={kind:'template',tpl:{atoms:[{x:0,y:0,el:'C'},{x:1,y:0,el:'N'}],
    bonds:[{a:0,b:1,order:1}],attach:0}};
  assert.equal(!!ed.computePlacement(T,hit,{sprout:true}).blocked,kind!=='crossing');
  assert.deepEqual([doc.atoms.size,doc.bonds.size],[4,2]);
}

// Both ends matter. A three-bond zigzag between fixed sites has two
// orientations. Only one fits a terminal alkyne and neither fits a 90° tip.
for(const phi of [Math.PI/6-Math.atan2(.5,3*Math.sqrt(3)/2),Math.PI/2]){
  const {doc,ed,add}=canvas(),N=add(0,0,{el:'N'}),T=add(Math.sqrt(7),0);
  const C=add(Math.sqrt(7)+Math.cos(phi),Math.sin(phi));
  doc.addBond(T.id,C.id,{order:3});
  for(const [a,b]of [[N,T],[T,N]]){
    const d={from:a.id,moved:true,digits:'2'};
    const q=planChain(ed,d,b,{});
    if(phi===Math.PI/2){
      assert.equal(q.blocked,'end');
      assert.equal(planChain(ed,d,b,{altKey:true}).blocked,undefined);
    }else{
      assert.equal(q.blocked,undefined);assert.equal(q.added,2);
      const nearT=a===T?q.pts[0]:q.pts.at(-2);
      near(Math.abs(normAngle(v.angle(v.sub(nearT,T))-phi)),Math.PI);
    }
  }
}
for(const error of [0,2*DEG,Math.PI/2]){
  const {doc,ed,add}=canvas(),N=add(0,0,{el:'N'}),T=add(1,0),C=add(1+Math.cos(error),Math.sin(error));
  doc.addBond(T.id,C.id,{order:3});
  const want=error===0?undefined:'end';
  for(const [a,b]of [[N,T],[T,N]]){
    const q=planChain(ed,{from:a.id,snake:true,moved:true},b,{});
    assert.equal(q.blocked,want);
  }
  // Only the position of the final contact counts, also for a ring closure.
  const j=add(0,2);doc.addBond(N.id,j.id);doc.addBond(j.id,C.id);
  assert.equal(automaticBond(ed,N.id,1,0)?.target?.id,error===0?T.id:undefined);
}
// A closing gesture with a pen that misses the original position by
// one preview sample must not bend a terminal alkyne to reach a target.
{
  const {doc,ed,add}=canvas(),first=add(-1,0),end=add(0,0);
  doc.addBond(first.id,end.id,{order:3});
  const t=add(0,-1,{el:'O'}),d={moved:true,from:end.id};
  assert.equal(planChain(ed,d,t,{}).blocked,'end');
  const p=planChain(ed,d,{x:ed.bl*4,y:1},{});
  near(p.pts[0].y,end.y);near(p.pts[0].x,ed.bl);
}
{
  const {doc,ed,add}=canvas(),theta=8*DEG;
  const source=add(-Math.cos(theta),-Math.sin(theta)),end=add(0,0);
  doc.addBond(source.id,end.id);
  const dir=theta+31*DEG,p={x:5*ed.bl*Math.cos(dir),y:5*ed.bl*Math.sin(dir)};
  const a=planChain(ed,{from:end.id,moved:true},p,{}),b=planChain(ed,{from:end.id,moved:true},p,{altKey:true});
  near(normAngle(v.angle(a.pts[0])-theta),60*DEG);
  near(normAngle(v.angle(b.pts[0])-theta),61*DEG);
}
{
  // Number entered without a drag on an already rotated chain.
  const {doc,ed,add}=canvas(),theta=151*DEG;
  const a=add(-Math.cos(theta),-Math.sin(theta)),b=add(0,0);
  const c=add(a.x/ed.bl-Math.cos(theta+60*DEG),a.y/ed.bl-Math.sin(theta+60*DEG));
  doc.addBond(c.id,a.id);doc.addBond(a.id,b.id);
  const next=planChain(ed,{from:b.id,digits:'5',moved:false},b,{});
  assert.equal(next.blocked,undefined);
  assert.equal(next.added,5);
  near(normAngle(v.angle(v.sub(next.pts[1],next.pts[0]))-theta),0);
}

// The first conventional side of a terminal wedge is occupied. Keep the
// untouched spectator separate and let the second 120° orientation win.
{
  const {ed,doc,add}=canvas(),a=add(-1,0),c=add(0,0);
  const w=doc.addBond(a.id,c.id,{stereo:'wedge'}),before=structuredClone(w);
  const [one,two]=newBondAngles(doc,c.id);
  const obstacle=add(Math.cos(one),Math.sin(one),{el:'O'});
  ed.tool={kind:'ring',size:4};
  const hit={type:'atom',id:c.id};
  const plan=ed.computePlacement(c,hit,{sprout:true});
  assert.equal(plan.linkFrom,c.id);
  near(normAngle(v.angle(plan.pts[0])-two),0);
  const result=stamp(doc,plan,...ed.placementStyle(plan,hit));
  assert.equal(result.created.length,4);
  assert.equal(doc.degree(obstacle.id),0);
  assert.deepEqual(doc.bonds.get(w.id),before);
  assert.equal(doc.fragments().length,2);
  assert.equal([...analyze(doc).info.values()].some(x=>x.err),false);
}
console.log('Sketch decisions passed: gesture ownership, valence and stereo, controlled endpoints, rotated chains and occupied ring attachment.');
