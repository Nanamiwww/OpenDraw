import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Doc} from '../frontend/dist/js/model.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {atomsBox,separatorCentre,PLUS_CENTRE} from '../frontend/dist/js/arrange.js';
import {reactionSource,planReaction,applyReaction} from '../frontend/dist/js/reaction-arrange.js';
import {sourceRoles} from '../frontend/dist/js/reaction-source.js';
import {roleAt} from '../frontend/dist/js/stoichiometry.js';
import {routeSource} from '../frontend/dist/js/route-source.js';
import {planRoute,applyRoute} from '../frontend/dist/js/route-layout.js';

const example=k=>Doc.fromJSON(JSON.parse(readFileSync(new URL('../examples/'+k+'.chemdoc',import.meta.url))));
const source=(d,s)=>reactionSource(d,buildScene(d),s);
const sel=(atoms=[],texts=[],arrows=[])=>({atoms:new Set(atoms),texts:new Set(texts),arrows:new Set(arrows)});
const eq=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' != '+y);
const make=(d,s=null,o={})=>planReaction(source(d,s),{gap:13,...o});
const snapshot=d=>JSON.stringify(d.toJSON());
const geometry=d=>[...d.bonds.values()].map(b=>{
  const p=d.atoms.get(b.a),q=d.atoms.get(b.b);
  return [b.id,(p.x-q.x).toFixed(5),(p.y-q.y).toFixed(5),b.stereo,b.order,b.dbl];
});
for (const k of ['figure-text','esterification']){
  const d=example(k),s=source(d), orig=snapshot(d),g=geometry(d);
  const plan=make(d,null,{gap:15,length:117});
  assert.equal(snapshot(d),orig);
  assert(!plan.add.length);
  assert.throws(()=>planReaction(s,{gap:0}));
  assert.throws(()=>planReaction(s,{gap:15,length:2}));
  const ar=s.arrow;
  const texts=applyReaction(d,plan);
  assert.equal(texts.size,d.texts.size);
  assert.deepEqual(geometry(d),g);
  eq(ar.x2-ar.x1,117);eq(ar.y1,ar.y2);
  assert.throws(()=>planReaction(s,{gap:13}));
  const scene=buildScene(d);
  for (const f of d.fragments()) {
    const box=atomsBox(d,scene,f);
    eq((box.y1+box.y2)/2,ar.y1);
  }
  for (const t of d.texts.values()) {
    if (t.text==='+') eq(separatorCentre(t,scene),ar.y1);
    if(t.arrowAnchor) assert.equal(t.arrowAnchor.id,ar.id);
  }
  const version=d.version;
  applyReaction(d,make(d,null,{gap:15,length:117}));assert.equal(d.version,version);
  assert.equal(snapshot(Doc.fromJSON(JSON.parse(snapshot(d)))),snapshot(d));
}
const d=example('esterification');
d.texts.delete(26);d.touch();
const s=source(d);assert.equal(s.missing,1);
assert.equal(planReaction(s,{gap:11,fill:false}).add.length,0);
const fill=make(d);assert.equal(fill.add.length,1);applyReaction(d,fill);
assert.equal(d.texts.size,2);assert(d.texts.has(27));
assert.equal(source(d).missing,0);
const v=d.version;applyReaction(d,make(d));assert.equal(d.version,v);
d.addText(22,0,'+');assert.throws(()=>source(d));
const multi=example('esterification'), ids=[...multi.atoms.keys()], aids=[...multi.arrows.keys()];
const other=multi.addArrow(203,420,310,420), elsewhere=multi.addAtom(1,421,{el:'Cl'});
const extra=JSON.stringify([other,elsewhere]);
assert.throws(()=>source(multi));assert.throws(()=>source(multi,sel([],[],aids)));
assert.throws(()=>source(multi,sel(ids.slice(1),[26,27],aids)));
assert.throws(()=>source(multi,sel(ids,[26],aids)));
const one=sel(ids,[26,27],aids);
applyReaction(multi,make(multi,one));
assert.equal(JSON.stringify([other,elsewhere]),extra);
const p=multi.atoms.get(1);multi.addText(p.x-4,p.y-5,'Occupied');
assert.throws(()=>make(multi,one),/重叠/);
const reversed=example('figure-text'), r=reversed.arrows.get(39);
[r.x1,r.x2]=[r.x2,r.x1];
const manual=reversed.texts.get(42), xy=[manual.x,manual.y];
applyReaction(reversed,make(reversed,null,{notes:false}));eq(manual.x,xy[0]);eq(manual.y,xy[1]);
assert(r.x1>r.x2);
r.y1+=48;assert.throws(()=>source(reversed));
r.y1=r.y2;r.kind='curved';assert.throws(()=>source(reversed));

const mapped=new Doc();
const pair=mapped.addRecord('salt',[]), na=mapped.addAtom(-110,3,{el:'Na',charge:1,rec:pair.id}),
 cl=mapped.addAtom(-100,4,{el:'Cl',charge:-1,rec:pair.id}), agent=mapped.addAtom(0,-60,{el:'S'}),
 rhs=mapped.addAtom(85,15,{el:'Na',charge:1}), prod=mapped.addAtom(140,15,{el:'Cl',charge:-1});
const rxn=[[[na.id,1],[cl.id,2]],[[agent.id,0]],[[rhs.id,1],[prod.id,2]]];
const shaft=mapped.addArrow(-30,0,30,0,{kind:'equil',rxn});
const cap=mapped.addText(0,0,'Reagent, 40 °C\nadditional conditions',{align:'center',arrowAnchor:{id:shaft.id,side:'above'}});
const old=JSON.stringify(rxn);
const roles=()=>{
  const rows=mapped.recordGroups().map(g=>{
    const atoms=g.frags.flat(),b=mapped.atomBox(atoms);
    return {atoms,x:(b.x1+b.x2)/2,y:(b.y1+b.y2)/2};
  });
  return [...sourceRoles(mapped,shaft,rows,roleAt).roles.values()];
};
const before=roles();
assert.throws(()=>source(mapped,sel([na.id,agent.id,rhs.id,prod.id],[],[shaft.id])));
const m=make(mapped);
assert(m.automatic>60);assert.equal(m.add.length,1);
applyReaction(mapped,m);
assert.equal(JSON.stringify(shaft.rxn),old);
assert.deepEqual(roles(),before);assert.equal(cap.arrowAnchor.id,shaft.id);
eq(cl.x-na.x,10);eq(cl.y-na.y,1);
assert(agent.y<cap.y);
const sign=[...mapped.texts.values()].find(t=>t.text==='+');
eq(sign.y+sign.size*PLUS_CENTRE,0);
const clone=mapped.clone(),rr=clone.arrows.get(shaft.id);
[rr.x1,rr.x2]=[rr.x2,rr.x1];applyReaction(clone,make(clone));
assert(rr.x1>rr.x2);
rhs.x=-120;
assert.throws(()=>source(mapped));
// What moves as one is left to the route layout, which keeps it together.
for (const join of ['bracket','group','link','label','push']) {
  const d=new Doc(),pair=(x,y)=>{const p=d.addAtom(x,y),q=d.addAtom(x+14.4,y,{el:'O'});d.addBond(p.id,q.id);return [p,q];};
  const a=pair(0,6),b=pair(50,-5),c=pair(170,3),r=d.addArrow(85,2,150,-1);
  assert.equal(source(d).arrow.id,r.id);
  const held=[b[0]];
  if (join==='bracket') held.push(d.addGraphic('bracket',{x:32,y:0,w:90,h:50,sup:'‡'}));
  if (join==='link') d.addGraphic('link',{a:[a[1].id],b:[b[0].id],style:'hbond'});
  if (join==='group') { const g=d.newGroup(); for (const p of [...a,...b]) p.grp=g; }
  if (join==='label') { const g=d.newGroup(); held[0]=d.addText(7,20,'1a',{grp:g}); for (const p of a) p.grp=g; }
  if (join==='push') d.addArrow(50,-8,10,-2,{kind:'curved',curv:.4});
  d.touch();
  const rel=()=>held.map(o=>[o.x-a[0].x,o.y-a[0].y].map(v=>v.toFixed(6)).join()).join(' '), was=rel();
  assert.throws(()=>source(d),undefined,join);
  applyRoute(d,planRoute(routeSource(d,buildScene(d)),{gap:9}));
  assert.equal(rel(),was,join); eq(r.y1,r.y2);
}
console.log('Reaction layout: single and multiple steps, non-destructive preview, missing +, arrow direction, grouped salts, agents, multiline conditions, map labels, obstacles and idempotence passed.');
