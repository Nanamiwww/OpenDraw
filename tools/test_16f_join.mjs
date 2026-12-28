// Joining existing drawings must never depend on their spatial or ID order.
// Compare the read-only choice, preview, commit, native file and undo steps.
import assert from 'node:assert/strict';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc,History } from '../frontend/dist/js/model.js';
import { v,DEG,normAngle } from '../frontend/dist/js/util.js';
import { nativeText,parseDrawingText } from '../frontend/dist/js/native-file.js';
import { stamp } from '../frontend/dist/js/template-ink.js';
import { ringAt } from '../frontend/dist/js/layout.js';
import { buildScene } from '../frontend/dist/js/render.js';
import { analyze, analyzeSites } from '../frontend/dist/js/chem.js';
import { identifiers, addMolToDoc, smilesToMol } from '../frontend/dist/js/io.js';
import { joinChoices,joinFragments } from '../frontend/dist/js/fragment-join.js';
await createRuntime();

const angle=(a,b)=>v.angle(v.sub(b,a));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b].join(' / '));
const eqAngle=(a,b)=>near(normAngle(a-b),0);
const pos=(d,ids)=>ids.map(id=>d.atoms.get(id));
const snapshot=d=>JSON.parse(nativeText(d));
const selection=(atoms=[],bonds=[])=>({atoms:new Set(atoms),bonds:new Set(bonds),texts:new Set(),arrows:new Set(),graphics:new Set()});
const edgeId=(d,p,i=0)=>d.bondBetween(p[i],p[(i+1)%p.length]).id;

function piece(d,type,off,rotation=0,scale=1){
  const bl=d.style.bondLength*scale,center={x:off*bl,y:0};
  if(type==='Ph'||Number.isInteger(type)){
    const n=type==='Ph'?6:type;
    const pts=ringAt(center,n,bl).map(p=>v.rotAround(p,center,rotation));
    return stamp(d,{n,pts,kekule:type==='Ph',forced:{}},bl).map;
  }
  const ids=[];
  for(const [i,el] of [...type].entries()){
    const p=v.add(center,v.fromAngle(rotation,i*bl));
    const a=d.addAtom(p.x,p.y,{el});
    if(ids.length)d.addBond(ids.at(-1),a.id);
    ids.push(a.id);
  }
  return ids;
}
function make(t1,t2,mode,{angle=0,scale=1,reverse=false,edge=0,edge2=0}={}){
  const d=new Doc(),p=piece(d,t1,0),q=piece(d,t2,9,angle,scale);
  const first=reverse?q:p,second=reverse?p:q;
  const sel=mode==='fuse'?selection([],[edgeId(d,first,edge),edgeId(d,second,edge2)]):
    selection([first.at(-1),second[0]]);
  if(mode==='fuse')for(const id of sel.bonds){
    const b=d.bonds.get(id);sel.atoms.add(b.a);sel.atoms.add(b.b);
  }
  return {d,sel,mode,p,q,first,second};
}

const pass=[],blocked={};
function verify(caseInfo,expected){
  const {d,sel,mode,first,second}=caseInfo;
  const start=snapshot(d),version=d.version,before=d.clone();
  assert.deepEqual(joinChoices(d,sel),mode==='fuse'?['fuse']:['link','merge']);
  const preview=d.clone(),result=joinFragments(preview,sel,mode);
  assert.ok(result.ok,JSON.stringify({expected,result}));
  assert.equal(d.version,version);assert.deepEqual(snapshot(d),start);
  const app={doc:d,ui:{toast:t=>assert.fail(t)},replaceDoc(t){this.doc=t;},onDocChanged(){}};
  app.history=new History(app);app.history.clear();
  app.history.run(()=>assert.deepEqual(joinFragments(d,sel,mode),result));
  assert.deepEqual(snapshot(d),snapshot(preview));
  const live=snapshot(d);
  assert.equal(app.history.undoStack.length,1);
  assert.deepEqual(new Set(result.fixed),new Set(first));
  assert.deepEqual(new Set(result.moved),new Set(second));
  assert.equal(result.removedAtoms.length,mode==='fuse'?2:mode==='merge'?1:0);
  assert.equal(result.removedBonds.length,mode==='fuse'?1:0);
  const all=new Set([...first,...second].filter(i=>!result.removedAtoms.includes(i)));
  assert.deepEqual(new Set(result.atoms),all);
  assert.deepEqual(new Set(result.bonds),new Set(d.bondsWithin(all).map(b=>b.id)));
  assert.deepEqual(new Set(d.fragmentOf(first[0])),all);
  assert.ok(result.keyAtoms.every(i=>all.has(i)));
  assert.ok(result.keyBonds.every(i=>d.bonds.has(i)));
  assert.deepEqual(pos(d,first),pos(before,first));
  const paired=new Map(result.pairs),mapped=id=>paired.get(id)??id;
  assert.deepEqual(result.removedAtoms,[...paired.keys()]);
  for(const b of before.bonds.values()){
    if(result.removedBonds.includes(b.id))assert.ok(!d.bonds.has(b.id));
    else assert.deepEqual(d.bonds.get(b.id),{...b,a:mapped(b.a),b:mapped(b.b)});
  }
  // A single direct similarity must account for every moved point,
  // including the points identified with the retained fragment.
  if(second.length>1){
    const old=pos(before,second),now=pos(d,second.map(mapped));
    const scale=v.dist(now[0],now[1])/v.dist(old[0],old[1]);
    const rotation=angle(now[0],now[1])-angle(old[0],old[1]);
    assert.ok(scale>=.9-1e-7&&scale<=1.11+1e-7);
    for(let k=0;k<old.length;k++)near(v.dist(now[k],v.add(now[0],v.rot(v.mul(v.sub(old[k],old[0]),scale),rotation))),0);
  }
  for(const id of result.atoms)assert.ok(!analyze(d).info.get(id).err);
  assert.equal(identifiers(d).smiles,expected);
  const read=Doc.fromJSON(parseDrawingText(nativeText(d)));
  assert.equal(identifiers(read).smiles,expected);
  assert.deepEqual(snapshot(read),live);
  app.history.undo();assert.deepEqual(snapshot(app.doc),start);
  app.history.redo();assert.deepEqual(snapshot(app.doc),live);
  pass.push(expected);
  return result;
}

function refuse({d,sel,mode},reason){
  // Also cover extra live fields that a native writer might normalise.
  const prior=structuredClone({...d,_adj:null});
  assert.deepEqual(joinFragments(d,sel,mode),{ok:false,mode,reason});
  assert.deepEqual(structuredClone({...d,_adj:null}),prior);
  blocked[reason]=(blocked[reason]||0)+1;
}
for(const reverse of [true,false]){
  const s=make('CC','CC','link',{reverse,angle:23*DEG,scale:1.05});
  verify(s,'CCCC');
  const [a,b,c,z]=pos(s.d,[...s.first,...s.second]);
  near(Math.abs(normAngle(angle(a,b)-angle(b,c))),60*DEG);
  eqAngle(angle(a,b),angle(c,z));
  verify(make('CC','CC','merge',{reverse}),'CCC');
  verify(make(6,6,'link',{reverse}),'C1CCC(C2CCCCC2)CC1');
  verify(make(6,6,'merge',{reverse,angle:67*DEG}),'C1CCC2(CC1)CCCCC2');
  verify(make(5,6,'merge',{reverse,angle:26*DEG}),'C1CCC2(CC1)CCCC2');
  verify(make(6,6,'fuse',{reverse,angle:37*DEG,scale:1.06}),'C1CCC2CCCCC2C1');
}
for(const edge of [0,1,2,3,4,5]){
  const s=make(5,6,'fuse',{angle:18*DEG,edge:edge%5,edge2:edge});
  // With or without explicit endpoint selection, preserve the first edge.
  if(edge%2)s.sel.atoms.clear();
  const r=verify(s,'C1CCC2CCCC2C1');
  assert.deepEqual(r.keyBonds,[[...s.sel.bonds][0]]);
}
verify(make('Ph',6,'fuse',{edge:1}),'c1ccc2c(c1)CCCC2');
verify(make('Ph','Ph','link'),'c1ccc(-c2ccccc2)cc1');
verify(make('Ph','O','link'),'Oc1ccccc1');
verify(make('CC','N','link'),'CCN');
verify(make('CO','CC','link'),'CCOC');
verify(make('CO','OC','merge'),'COC');
verify(make('CN',5,'link'),'CNC1CCCC1');
for(const reverse of [false,true]){
  const s=make('CC','CC','merge',{reverse});
  s.d.bonds.get(edgeId(s.d,s.q)).order=3;s.d.touch();
  const r=verify(s,'C#CC');
  const id=r.keyAtoms[0],center=s.d.atoms.get(id),[a,b]=s.d.neighbors(id);
  near(Math.abs(normAngle(angle(center,a.atom)-angle(center,b.atom))),Math.PI);
}

// Every ordinary Kekulé pairing retains *the selected double bond* and
// five drawn doubles in total. Test both endpoint orders and both rings.
for(const edge of [0,2,4])for(const edge2 of [0,2,4])for(const invert of [false,true]){
  const s=make('Ph','Ph','fuse',{angle:21*DEG,edge,edge2,reverse:invert});
  const {d,sel}=s;
  if(invert){
    const b=d.bonds.get([...sel.bonds][1]);[b.a,b.b]=[b.b,b.a];d.touch();
  }
  const r=verify(s,'c1ccc2ccccc2c1'),shared=[...sel.bonds][0];
  assert.deepEqual(r.keyBonds,[shared]);assert.equal(d.bonds.get(shared).order,2);
  assert.equal(d.atoms.size,10);assert.equal(d.bonds.size,11);
  const scene=buildScene(d),rings=analyze(d).rings;
  const doubles=[...d.bonds.values()].filter(b=>b.order===2);
  assert.equal(doubles.length,5);
  for(const b of doubles){
    const [a,z]=pos(d,[b.a,b.b]),axis=v.sub(z,a);
    const lines=scene.bondGeom.get(b.id).items;
    assert.equal(lines.length,2);
    const [main,short]=lines;
    assert.equal(main.t,'line');assert.equal(short.t,'line');
    near(v.dist(a,{x:main.x1,y:main.y1}),0);
    near(v.dist(z,{x:main.x2,y:main.y2}),0);
    const offset=v.cross(axis,{x:short.x1-a.x,y:short.y1-a.y});
    const member=rings.byBond.get(b.id);
    assert.equal(member.length,b.id===shared?2:1);
    assert.ok(member.some(i=>{
      const side=v.cross(axis,v.sub(rings.list[i].center,a));
      return side*offset>0&&Math.abs(offset)<Math.abs(side);
    }));
    const end=v.cross(axis,{x:short.x2-a.x,y:short.y2-a.y});near(end,offset);
  }
}

// Never toggle bond orders in order to force a join. An alkene, a
// non-alternating ring, a substituted junction, a ring with explicit
// alignment or one with a distorted skeleton does not qualify.
refuse(make('Ph','Ph','fuse',{edge:1,edge2:1}),'chemistry');
refuse(make('Ph','Ph','fuse',{edge:0,edge2:1}),'selection');
refuse(make('Ph','Ph','merge'),'chemistry');
for(const kind of ['alkene','oneDouble','heterocycle','fixedSide','geometry','occupied']){
  const s=make('Ph','Ph','fuse'),{d,p,q}=s;
  if(kind==='alkene'){
    d.removeBond(edgeId(d,p,3));d.removeBond(edgeId(d,q,3));
  }
  if(kind==='oneDouble')d.bonds.get(edgeId(d,p,2)).order=1;
  if(kind==='heterocycle')d.atoms.get(p[2]).el='N';
  if(kind==='fixedSide')d.bonds.get(edgeId(d,q,4)).dbl='left';
  if(kind==='geometry')d.atoms.get(p[4]).y+=d.style.bondLength*.4;
  if(kind==='occupied')d.addBond(p[0],d.addAtom(0,-2*d.style.bondLength).id);
  d.touch();refuse(s,'chemistry');
}

// Explicitly protected metadata or an ambiguous chemical context must
// leave the live graph, ID cursor, coordinate and chemistry versions intact.
const protections=[
  (d,a)=>a.rec=d.addRecord('Reference',[['sample','compound A']]).id,
  (d,a)=>a.chk=2,(d,a)=>a.label='Et',(d,a)=>a.nick={links:[]},
  (d,a)=>a.grp=2,(d,a)=>a.tilt={x:1,y:-1},(d,a)=>a.hc=0,
  (d,a)=>a.iso=13,(d,a)=>a.rad=1,(d,a)=>a.charge=1,
  (d,a)=>a.cdElements={els:['C','O']},(d,a)=>a.mdlChiral=true,
  (d,a)=>a.mdlRelative=3,(d,a)=>a.map=7,
  (d,a,b)=>b.stereo='wedge',(d,a,b)=>b.stereo='hashw',(d,a,b)=>b.cdBond={},
  (d,a,b)=>b.ends=[[a.id,1,2]],(d,a,b)=>b.crossingOrder=2,
  (d,a)=>d.editRules={pins:[a.id]},(d,a)=>d.editRules={locks:{atoms:[a.id]}},
  (d,a,b)=>d.editRules={locks:{bonds:[b.id]}},
  (d,a)=>d.editRules={route:{scope:{atoms:[a.id]}}},
  (d,a)=>d.dataGroups.push({atoms:[a.id]}),(d,a)=>d.repeatUnits.push({atoms:[a.id]}),
  (d,a)=>d.regions.push({atoms:[a.id]}),(d,a)=>d.measurements.set('x',{ids:[a.id]}),
  (d,a)=>d.notebook.push({ids:[a.id]}),(d,a)=>d.notebook.push({ids:[99],design:{ids:[a.id]}}),
  (d,a)=>d.notebook.push({ids:[99],assignments:{rows:[{ids:[a.id]}]}}),
  (d,a)=>d.yieldLinks.push({ids:[a.id]}),(d,a)=>d.checks.set(1,{focus:[a.id]}),
  (d,a)=>d.addText(80,100,'1').panelFor=a.id,(d,a)=>d.addText(80,100,'M').gen={atoms:[a.id]},
  (d,a)=>d.addArrow(0,80,100,80).rxn=[[[a.id,0]],[],[]],
  (d,a)=>d.graphics.set(99,{id:99,kind:'ring',atoms:[a.id]})
];
for(const setup of protections)for(const reverse of [false,true]){
  const s=make(6,6,'fuse'),{d}=s;
  const part=reverse?s.q:s.p;
  setup(d,d.atoms.get(part[3]),d.bonds.get(edgeId(d,part,2)));
  refuse(s,'protected');
}
{
  const s=make(6,6,'fuse');s.d.bonds.get(edgeId(s.d,s.q)).color='#0000ff';refuse(s,'protected');
}
{
  const s=make(6,6,'merge');s.d.atoms.get(s.q[0]).color='#0000ff';refuse(s,'protected');
}
{
  const s=make('CC','CC','link');s.d.bonds.get(edgeId(s.d,s.q)).order=2;s.d.touch();
  refuse(s,'chemistry');
}
refuse(make('CN','OC','merge'),'chemistry');
refuse(make('C','CC','merge'),'chemistry');
refuse(make('CC','CC','fuse'),'chemistry');
refuse(make(6,6,'fuse',{scale:1.3}),'length');
refuse(make('C'.repeat(239),'CC','link'),'size');

// No global ban for an unrelated locked fragment, its tags and text.
{
  const s=make('CC','CC','link'),{d}=s,p=piece(d,'CC',-15);
  d.editRules={pins:[p[0]],locks:{bonds:[edgeId(d,p)]}};
  const record=d.addRecord('Reference',[['sample','third molecule']]);
  for(const atom of pos(d,p))atom.rec=record.id;
  const note=d.addText(0,-160,'reference');
  const old=structuredClone([pos(d,p),record,note,d.editRules]);
  verify(s,'CC.CCCC');
  assert.deepEqual([pos(d,p),record,note,d.editRules],old);
}

// Candidate checks include non-target atoms, bonds, labels, reaction
// arrows and free graphics. A blocked opening may use the other regular
// continuation of an ethyl group. Overlay must not consume any obstacle.
for(const mode of ['link','merge','fuse'])for(const obstacle of ['atom','bond','text','arrow','graphic']){
  const s=make(6,6,mode),{d,sel,q}=s;
  const probe=d.clone();assert.ok(joinFragments(probe,sel,mode).ok);
  const {x,y}=probe.atoms.get(q[3]),bl=d.style.bondLength;
  if(obstacle==='atom')d.addAtom(x,y,{el:'O'});
  if(obstacle==='bond')d.addBond(d.addAtom(x-4*bl,y).id,d.addAtom(x+4*bl,y).id);
  if(obstacle==='text')d.addText(x,y,'Pd/C',{align:'center'});
  if(obstacle==='arrow')d.addArrow(x-2*bl,y,x+2*bl,y);
  if(obstacle==='graphic')assert.ok(d.addGraphic('rect',{x,y,w:2*bl,h:bl}));
  refuse(s,'overlap');
}
{
  const s=make('CC','CC','link'),{d,sel,q}=s;
  const probe=d.clone();assert.ok(joinFragments(probe,sel,'link').ok);
  const last=probe.atoms.get(q[1]);
  const obstacle=d.addAtom(last.x,last.y,{el:'O'});
  const prior={...obstacle};
  verify(s,'CCCC.O');
  assert.deepEqual(prior,obstacle);
  assert.ok(v.dist(d.atoms.get(q[1]),last)>d.style.bondLength);
}
for(const shape of ['same','extraAtom','text','arrow','graphic','none','one','missing','third','extraBond']){
  const s=make(6,6,shape==='extraAtom'||shape==='same'?'fuse':'link');
  if(shape==='same')s.sel=selection([],[edgeId(s.d,s.p),edgeId(s.d,s.p,3)]);
  if(shape==='extraAtom')s.sel.atoms.add(s.p[3]);
  if(['text','arrow','graphic'].includes(shape))s.sel[shape+'s'].add(99);
  if(shape==='none')s.sel=selection();
  if(shape==='one')s.sel=selection([s.p[0]]);
  if(shape==='missing')s.sel=selection([s.p[0],99999]);
  if(shape==='third')s.sel.atoms.add(s.p[1]);
  if(shape==='extraBond')s.sel.bonds.add(edgeId(s.d,s.q));
  assert.deepEqual(joinChoices(s.d,s.sel),[]);refuse(s,'selection');
}
{
  const s=make('CC','CC','link');s.sel=selection([s.p[0],s.p[1]]);
  refuse(s,'selection');
}
// Two separate SMILES insertions have no common source record. A single
// multi-component import does: do not repurpose it as a different species.
for(const [a,b,ia,ib,expected] of [
  ['CC','CC',0,1,'CCCC'],['c1ccncc1','CC',0,1,'CCc1ccncc1'],
  ['CCO','c1ccccc1',2,5,'CCOc1ccccc1'],['CC=O','N',1,0,'CC(N)=O'],
  ['C#N','C',0,0,'CC#N'],['Cl','c1ccccc1',0,2,'Clc1ccccc1']
]){
  const d=new Doc(),first=addMolToDoc(d,smilesToMol(a)).atoms;
  const second=addMolToDoc(d,smilesToMol(b),{center:{x:144,y:0}}).atoms;
  const sel=selection([first[ia],second[ib]]);
  verify({d,sel,first,second,mode:'link'},expected);
}
{
  const d=new Doc();
  addMolToDoc(d,smilesToMol('CC.CC'));
  const [a,b]=d.fragments();
  assert.equal(d.usedRecords().length,1);
  refuse({d,sel:selection([a[1],b[0]]),mode:'link'},'protected');
}
{
  const d=new Doc(),first=addMolToDoc(d,smilesToMol('F/C=C/F')).atoms;
  const second=addMolToDoc(d,smilesToMol('CC'),{center:{x:144,y:0}}).atoms;
  refuse({d,sel:selection([first[1],second[0]]),mode:'link'},'chemistry');
}
// Fusing phenol to benzene at its two available double bonds must give
// the two distinct naphthol regioisomers without changing the OH site.
{
  const base=new Doc(),first=addMolToDoc(base,smilesToMol('Oc1ccccc1')).atoms;
  const second=addMolToDoc(base,smilesToMol('c1ccccc1'),{center:{x:155,y:0}}).atoms;
  const available=part=>base.bondsWithin(new Set(part)).filter(b=>b.order===2&&base.degree(b.a)===2&&base.degree(b.b)===2);
  const target=available(second)[0],sources=available(first);
  assert.equal(sources.length,2);
  const made=[];
  for(const b of sources){
    const d=base.clone(),sel=selection([],[b.id,target.id]);
    const result=joinFragments(d,sel,'fuse');
    assert.ok(result.ok);
    made.push(identifiers(d).smiles);
    assert.deepEqual(pos(d,first),pos(base,first));
  }
  assert.deepEqual(made.sort(),['Oc1ccc2ccccc2c1','Oc1cccc2ccccc12'].sort());
}

// V-tool atom overlap and the explicit Join command use different code.
// Check preview/commit parity, including no partial writes on a refusal.
const dragTotals={allowed:0,blocked:0};
function overlap(attrs,edges){
  const d=new Doc();
  for(const [i,p] of attrs.entries())d.addAtom(12*i,i%2*8,p||{});
  for(const [a,b,order=1,stereo='',style] of edges)d.addBond(a,b,{order,stereo,...style});
  return d;
}
function checkOverlap(d,src,dst,allowed){
  const snap=()=>structuredClone({...d,_adj:null}),before=snap();
  const preview=d.checkMergeAtom(src,dst);
  assert.equal(preview.ok,allowed,preview.reason||('unexpectedly allowed '+src+' -> '+dst));
  assert.deepEqual(snap(),before);
  const result=d.mergeAtom(src,dst);
  assert.deepEqual(result,preview);
  if(!allowed){
    assert.ok(result.reason);assert.deepEqual(snap(),before);dragTotals.blocked++;
  }else{
    assert.ok(d.atoms.has(dst)&&!d.atoms.has(src));
    for(const b of d.bonds.values())assert.ok(d.atoms.has(b.a)&&d.atoms.has(b.b)&&b.a!==b.b);
    assert.equal(d.version,before.version+1);dragTotals.allowed++;
  }
}
const ethylAt=(atom,n,order=1)=>overlap([atom,...Array(n+2)],
  [...Array.from({length:n},(_,i)=>[1,2+i]),[n+2,n+3,order]]);
for(const [site,degree,allowed] of [
  [{},4,false],[{el:'O'},2,false],[{el:'N'},3,false],[{el:'F'},1,false],
  [{el:'O',charge:-1},1,false],[{iso:13,hc:2},2,false],[{rad:1},3,false],
  [{label:'OMe'},1,false],[{label:'Me'},1,false],
  [{},3,true],[{el:'N',charge:1},3,true],[{el:'O',charge:1},2,true],
  [{el:'P'},4,true],[{el:'S'},5,true],[{el:'Se'},5,true],[{el:'Pt'},5,true]
]){
  for(const reverse of [false,true]){
    const d=ethylAt(site,degree);
    const [src,dst]=reverse?[1,degree+2]:[degree+2,1];
    checkOverlap(d,src,dst,allowed);
    if(allowed){
      assert.equal(d.degree(dst),degree+1);
      assert.equal(analyze(d).info.get(dst).err,false);
      assert.equal(d.atoms.get(dst).el,site.el||'C');
    }
  }
}
for(const [a,b,c,style] of [
  [1,'wedge','hashw'],[1,'wedge',''],[1,'','hashw'],[1,'wedge','wedge'],
  [1,'wavy',''],[2,'either',''],[9,'',''],[1,'','',{crossingOrder:1}],
  [1,'','',{ends:[[1,0,2]]}],[1,'','',{cdBond:{base:1,line:'',order:'any'}}]
]){
  const d=overlap([{}, {}, {}, {}],[[1,2],[1,3,a,b,style],[1,4,a,c]]);
  checkOverlap(d,3,4,false);
}
for(const orders of [[1,2],[2,1],[1,9],[3,1]]){
  const d=overlap([{}, {}, {}],[[1,2,orders[0]],[1,3,orders[1]]]);
  checkOverlap(d,2,3,false);
}
for(const order of [1,2]){
  const d=overlap([{}, {}, {}],[[1,2,order,'',{color:'#118833'}],[3,1,order]]);
  const id=d.bondBetween(1,3).id;
  checkOverlap(d,2,3,true);
  assert.equal(d.bonds.size,1);assert.equal(d.bonds.get(id).order,order);
  assert.equal(d.bonds.get(id).color,'#118833');
}
{
  const d=overlap([{}, {}, {}],[[1,2,2,'',{dbl:'left'}],[3,1,2,'',{dbl:'left'}]]);
  checkOverlap(d,2,3,false);
  d.bondBetween(3,1).dbl='right';
  checkOverlap(d,2,3,true);
}
{
  // Closing an ordinary chain and redirecting an intact wedge.
  const d=overlap(Array(6),[[1,2],[2,3],[3,4],[4,5],[5,6]]);
  checkOverlap(d,1,6,true);assert.equal(identifiers(d).smiles,'C1CCCC1');
  const m=overlap([{},{},{},{el:'Cl'}],[[1,2,1,'wedge'],[3,4]]);
  const b=m.bondBetween(1,2);
  checkOverlap(m,2,3,true);
  assert.deepEqual([b.a,b.b,b.stereo],[1,3,'wedge']);
  const q=Doc.fromJSON(JSON.parse(nativeText(m)));
  assert.deepEqual(q.bondBetween(1,3),b);
}
{
  const d=overlap([{mdlRelative:1},{el:'F'},{el:'Cl'},{el:'Br'}],
    [[1,2,1,'hashw'],[1,3],[1,4]]);
  checkOverlap(d,2,1,true);
  assert.equal(d.atoms.get(1).mdlRelative,undefined);assert.equal(identifiers(d).smiles,'ClCBr');
}
{
  // A Lewis-base donor does not consume a fourth ordinary N valence.
  const d=overlap([{el:'B'},{},{},{},{el:'N'},{},{},{},{}],
    [[1,2],[1,3],[1,4],[5,6],[5,7],[5,8],[5,9,9]]);
  checkOverlap(d,9,1,true);
  assert.equal(analyze(d).info.get(1).err,false);assert.equal(analyze(d).info.get(5).err,false);
  assert.equal(d.bondBetween(1,5).a,5);
}
{
  // A pre-existing problem must not contaminate unrelated edits. A stale
  // positive preview may not force insertion once the site is saturated.
  const d=ethylAt({},3),p=d.addAtom(90,0);
  assert.ok(d.checkMergeAtom(5,1).ok);
  d.addBond(1,p.id);checkOverlap(d,5,1,false);
  const bad=ethylAt({el:'O'},3),free=bad.addAtom(-10,0);
  checkOverlap(bad,free.id,1,true);checkOverlap(bad,5,1,false);
  const unrelated=bad.addAtom(50,10);checkOverlap(bad,unrelated.id,5,true);
}
for(const guard of [
  d=>d.editRules={pins:[3]}, d=>d.editRules={locks:{atoms:[4]}},
  d=>d.editRules={locks:{bonds:[d.bondBetween(4,3).id]}},
  d=>d.notebook=[{ids:[3,4],caption:0}], d=>d.yieldLinks=[{ids:[3]}],
  d=>d.measurements.set(1,{ids:[3,4]}), d=>d.regions.push({atoms:[3]}),
  d=>d.atoms.get(1).rec=1+(d.atoms.get(3).rec=1),
  d=>d.atoms.get(1).chk=1+(d.atoms.get(3).chk=1),
  d=>{d.atoms.get(1).iso=13;d.atoms.get(3).iso=14;},
  d=>{d.atoms.get(1).label='R';Object.assign(d.atoms.get(3),{label:'R',nick:{atoms:[['N',0,0,0,0]],bonds:[]}});}
]){
  const d=ethylAt({},1);guard(d);checkOverlap(d,3,1,false);
}
{
  const d=ethylAt({},1),off=d.addAtom(90,60);
  d.editRules={locks:{atoms:[off.id]}};
  checkOverlap(d,3,1,true);assert.equal(identifiers(d).smiles,'C.CCC');
}

// The local view uses exactly the public atom analysis, including the
// second attachment site of a named linker. It must not edit the original
// endpoint records during a preview.
for(const reverse of [false,true]){
  const nick={atoms:[['C',0,0,1,0],['C',0,0,1.5,.866],['O',0,0,2.5,.866]],
    bonds:[[0,1,1],[1,2,1]],links:[0,2]};
  const d=overlap([{},{label:'CH2CH2O',nick},{},{}],[[1,2],[3,4]]);
  const [src,dst]=reverse?[2,3]:[3,2];
  const label=d.atoms.get(2);
  assert.ok(analyze(d).info.get(2).err);
  assert.deepEqual(analyzeSites(d,[label]),new Map([[2,analyze(d).info.get(2)]]));
  checkOverlap(d,src,dst,true);
  assert.deepEqual(d.bondBetween(4,dst).ends,[[dst,2,0]]);
  assert.deepEqual(analyzeSites(d),analyze(d).info);
  assert.equal(identifiers(d).smiles,'CCCOC');
}
{
  // The old automatic H flag no longer belongs to the visible atom.
  const d=overlap([{cdAutoH:1,valenceH:1},{hc:1}],[]);
  checkOverlap(d,2,1,true);
  assert.equal(d.atoms.get(1).hc,1);
  assert.equal(d.atoms.get(1).cdAutoH,undefined);assert.equal(d.atoms.get(1).valenceH,undefined);
}
{
  const d=ethylAt({},1);
  d.repeatUnits=[{atoms:[1,2,3],label:'n'},{atoms:[1,2],label:'m'}];
  checkOverlap(d,3,1,false);
}
{
  const d=ethylAt({},1);
  d.arrows.set(20,{id:20,rxn:[[[1,1]],[],[[4,1]]]});
  checkOverlap(d,3,1,false);checkOverlap(d,1,3,false);
}
{
  const d=overlap([{el:'N'},{el:'Pt'}],[[1,2,9]]);
  checkOverlap(d,1,2,false);
}

console.log(JSON.stringify({accepted:pass.length,refused:blocked,naphthols:2,dragTotals,
  kekulePairs:18,checks:['identity','rigid orientation','common edge','surrounding ink','native','undo/redo']}));
