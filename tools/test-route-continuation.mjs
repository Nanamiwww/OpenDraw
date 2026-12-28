// A change in page width alone must not change an imported reaction.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {routeSource} from '../frontend/dist/js/route-source.js';
import {planRoute,applyRoute} from '../frontend/dist/js/route-layout.js';
import {reactionDrawing} from '../frontend/dist/js/reaction-input.js';
import {routeReview} from '../frontend/dist/js/route-review.js';
import {analysisGroups,reactionDefaults} from '../frontend/dist/js/stoichiometry.js';
import {stepParticipants} from '../frontend/dist/js/reaction-steps.js';
import {readMeasurements,documentMeasurements} from '../frontend/dist/js/worksheet-data.js';
import {savedYield,yieldAlerts} from '../frontend/dist/js/yield-status.js';
import {makeCdx,makeCdxml} from '../frontend/dist/js/exporter.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {writeNumbers,recordStates} from '../frontend/dist/js/compound-records.js';
import {captionCommands} from '../frontend/dist/js/conditions.js';
await createRuntime();
const review=d=>routeReview(d,buildScene(d),{details:true}).steps;
const record=d=>review(d).map(s=>({
  id:s.id,equation:s.equation,
  rows:stepParticipants(d,s).rows.map(r=>[r.atoms,r.role]),
  numbers:[...stepParticipants(d,s).numbers],
}));
const arrange=(d,wrap,width)=>{
  const p=planRoute(routeSource(d,buildScene(d)),{width,gap:8,wrap});
  applyRoute(d,p);return p;
};
let checked=0,wrapped=0;
for(const [s,widths] of [
 ['CCO>>CC=O>>CC(=O)O>>CC(=O)OC',[162,190,235]],
 ['[CH3:1][OH:2]>>[CH2:1]=[O:2]>>[CH:1](=[O:2])O',[110,143]],
 ['CCO>>CC=O>>CC(=O)O>>CC(=O)OC>>CO>>CCO>>CC=O',[200,260,340]],
 ['C>>CC>>CCC>>CCCC>>CCCCC>>CCCCCC>>CCCCCCC>>CCCCCCCC',[250,364]],
]){
 const d=reactionDrawing([s]).doc;
 const baseline=record(d);
 assert.equal(d.arrows.size,s.split('>>').length-1);
 assert.equal(d.fragments().length,d.arrows.size+1);
 for(const width of widths)for(const wrap of ['start','end','snake']){
   const q=Doc.fromJSON(d.toJSON());
   const p=arrange(q,wrap,width);
   const reread=Doc.fromJSON(q.toJSON());
   const tag=[s,width,wrap,p.rows].join(' ');
   assert(review(reread).every(r=>r.work&&!r.guessed),tag);
   assert.deepEqual(record(reread),baseline,tag);
   wrapped+=review(reread).filter(s=>s.wrapped).length;
   checked++;
 }
}
assert(wrapped>=10);
{
 const d=reactionDrawing(['CCO>>CC=O>>CC(=O)O>>CC(=O)OC']).doc;
 arrange(d,'start',162);
 const s=review(d).find(s=>s.wrapped),a=d.arrows.get(s.id);
 const rows=analysisGroups(d),roles=()=>reactionDefaults(d,a,rows);
 const before=rows.map(roles().role);
 [a.x1,a.x2]=[a.x2,a.x1];[a.y1,a.y2]=[a.y2,a.y1];
 assert.deepEqual(rows.map(roles().role),before.map(x=>({in:'out',out:'in',omit:'omit'})[x]));
 assert(!reactionDefaults(d,a,rows.filter((r,i)=>before[i]!=='in')).source);
 a.rxn[0][0][0]=987654;
 const invalid=roles();
 assert(invalid.ambiguous&&!invalid.source&&rows.every(r=>invalid.role(r)==='omit'));
}
// Plus signs at a line break belong to a sum. Neither a line break nor
// an omitted agent is a reason to invent or move an atom mapping.
let continued=0;
for(const lines of [
 ['CCO.O>>CC=O.O>>CC(=O)O.CO>>CC(=O)OC.O'],
 ['CCO>O>CC=O','CC=O.O>CC>CC(O)O'],
 ['CCC>>CCO','CCO.O>CC>CC(=O)O.O'],
 ['C>>CC>>CCC>>CCCC>>CCCCC>>CCCCCC>>CCCCCCC'],
 ['CCO.O>O>CC=O.O','CCO.O>C>CO.C'],
 ['CC(=O)O.O>O>CC(O)(O)O.C>>CC(=O)OC.O'],
 ['[CH3:1][OH:2]>O>[CH2:1]=[O:2]>CO>[CH:1](=[O:2])O']
]){
 const original=reactionDrawing(lines).doc;
 const assignments=d=>[...d.arrows.values()].map(a=>{
   const groups=analysisGroups(d),basis=reactionDefaults(d,a,groups);
   const expected=new Map(a.rxn.flatMap((side,i)=>side.map(([id])=>[id,['in','agent','out'][i]])));
   assert(basis.source);
   for(const g of groups)for(const id of g.atoms)assert.equal(basis.role(g),expected.get(id)??'omit');
   [a.x1,a.x2]=[a.x2,a.x1];[a.y1,a.y2]=[a.y2,a.y1];
   const back=reactionDefaults(d,a,groups);
   assert(back.source);
   for(const g of groups)assert.equal(back.role(g),({in:'out',out:'in',agent:'agent',omit:'omit'})[basis.role(g)]);
   [a.x1,a.x2]=[a.x2,a.x1];[a.y1,a.y2]=[a.y2,a.y1];
   return [a.id,a.rxn];
 });
 const before=assignments(original);
 for(const width of [125,160,215,290])for(const wrap of ['start','end','snake']){
   const d=Doc.fromJSON(original.toJSON());
   arrange(d,wrap,width);
   const q=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
   assert.deepEqual(assignments(q),before);
   for(const step of review(q))assert(step.work&&!step.guessed);
   continued++;
 }
}
{
 const d=reactionDrawing(['CCO.O>>CC=O.O>>CC(=O)O.CO>>CC(=O)OC.O']).doc;
 arrange(d,'start',125);
 for(const [id,t] of d.texts)if(t.text==='+')d.texts.delete(id);
 d.touch();
 assert(review(d).some(s=>s.reason&&!s.work));
}
console.log(continued,'additional layouts with split sums, agents, atom maps and reversal passed.');
// Upon reopening a narrow drawing, a reagent on the preceding line
// may project directly onto the shaft. A + beside the remaining reagent
// must belong to their node, not be kept as text beside one molecule.
{
  const reopen=d=>Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
  const plusIDs=d=>[...d.texts.values()].filter(t=>t.text==='+').map(t=>t.id).sort((a,b)=>a-b);
  let checked=0;
  for(const [rxn,cm,gap] of [
    ['CCCCCCCCCCCC=C.O>>CCCCCCCCCCCCCO',6.5,9],
    ['CCCCCCCCCCCCCCCCCCCC.O>>CCCCCCCCCCO.CCCCCCCCCC',8.5,9],
    ['CCCCCCCCCCC=CCCCC.O>Cl.N>CCO.O',10,100]
  ])for(const wrap of ['start','end'])for(const align of ['left','center','justify']){
    let d=reactionDrawing([rxn]).doc;
    const ids=plusIDs(d);
    for(const width of [cm*72/2.54,Infinity]){
      const plan=planRoute(routeSource(d,buildScene(d)),{width,wrap,align,gap,fill:true});
      applyRoute(d,plan);d=reopen(d);
      const source=routeSource(d,buildScene(d));
      const nodes=source.nodes.concat(source.edges.flatMap(e=>[...e.above,...e.below].flatMap(c=>c.agents?[c.agents]:[])));
      const bound=nodes.flatMap(n=>n.parts.flatMap(p=>p.sign?[p.sign.id]:[]));
      assert.deepEqual(bound.sort((a,b)=>a-b),ids,rxn+' '+width+' '+wrap+' '+align);
      assert.deepEqual(plusIDs(d),ids);
      assert.equal(source.missing,0);
      checked++;
    }
  }
  console.log(checked,'reopens kept long substrates and widely spaced agents joined by their own separators.');
}

// Separators can be on either end of a continuation, or on a line by
// themselves. Reusing their IDs also preserves drawing-specific formatting.
{
  const reopen=d=>Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
  const signs=d=>[...d.texts.values()].filter(t=>t.text==='+'&&!t.arrowAnchor);
  const signature=d=>signs(d).map(({id,bold,size})=>[id,bold,size]);
  const examples=[
    ['CC(=O)OCC.CCCCCCCCCCO>>CCO.CC(=O)OCCCCCCCCCC',5.5,9],
    ['CCCCCCCCCCOC(=O)CCCCCCCCC.O>>CCCCCCCCCCO.CCCCCCCCCC(=O)O',9,9],
    ['CCCCCCCCCC.CCCCCCCCCC>>C',2.5,8],
    ['CCCCCCC>O.N>CCCCCCCCCC.O.O',6,8],
    ['C.CC.CCC.CCCC.CCCCC.CCCCCC.CCCCCCC>>O.OO.OOO.OOOO.OOOOO.OOOOOO.OOOOOOO',2.75,8],
    ['C.C>>N.N',18,120]
  ];
  let count=0;
  for(const [s,cm,gap] of examples)for(const wrap of ['start','end'])for(const align of ['left','center','justify']){
    let d=reactionDrawing([s]).doc;
    signs(d)[0].bold=true;d.touch();
    const initial=signature(d),maps=[...d.arrows.values()].map(a=>a.rxn);
    for(const width of [cm*72/2.54,Infinity,cm*72/2.54,Infinity]){
      const src=routeSource(d,buildScene(d));
      assert.equal(src.missing,0,s);
      for(const [id] of initial)assert(src.only.texts.has(id),s);
      const plan=planRoute(src,{width,gap,wrap,align,fill:true});
      assert.equal(plan.add.length,0,s);
      applyRoute(d,plan);d=reopen(d);
      assert.deepEqual(signature(d),initial,s);
      assert.deepEqual([...d.arrows.values()].map(a=>a.rxn),maps,s);
      assert.equal((makeCdxml(d).match(/>\+<\/s>/g)||[]).length,initial.length,s);
      count++;
    }
  }
  // An unselected sign, an anchored caption and a distant annotation
  // cannot fill a missing separator. Opting out must not synthesize one.
  const d=reactionDrawing(['CC.O>>CCO']).doc,[arrow]=d.arrows.values();
  const [original]=signs(d);
  const far=d.addText(-2000,-1500,'+',{chem:false,align:'center'});
  const cap=d.addText(0,0,'+',{arrowAnchor:{id:arrow.id,side:'below'},align:'center'});
  const sel=Object.fromEntries(['atoms','bonds','arrows','texts','graphics'].map(k=>[k,new Set(d[k].keys())]));
  sel.texts.delete(original.id);
  const src=routeSource(d,buildScene(d),sel);
  assert(!src.only.texts.has(original.id)&&!src.only.texts.has(far.id)&&src.only.texts.has(cap.id));
  assert.equal(src.missing,1);
  assert.equal(planRoute(src,{gap:9,fill:false}).add.length,0);
  d.texts.delete(original.id);d.touch();
  const plan=planRoute(routeSource(d,buildScene(d)),{gap:9,fill:true});
  assert.equal(plan.add.length,1);
  applyRoute(d,plan);
  const saved=reopen(d);
  assert.equal(routeSource(saved,buildScene(saved)).missing,0);
  assert.deepEqual([far.x,far.y],[-2000,-1500]);
  console.log(count,'separator reflows kept IDs, style and counts. Selection, captions and optional fill passed.');
}
// Do not accept the new co-product case for a whole product side
// displaced onto the shaft, or a molecule touching the shaft itself.
for(const [input,offset] of [['CCO>>O',1],['CCO>>CC.O',0]]){
  const d=reactionDrawing([input]).doc,[r]=d.arrows.values();
  const oxy=d.atoms.get(r.rxn[2].at(-1)[0]);
  oxy.x=(r.x1+r.x2)/2;oxy.y=(r.y1+r.y2)/2-offset*d.style.bondLength;
  d.touchGeometry();
  for(const turn of [false,true]){
    if(turn){[r.x1,r.x2]=[r.x2,r.x1];[r.y1,r.y2]=[r.y2,r.y1];d.touchGeometry();}
    assert(!reactionDefaults(d,r,analysisGroups(d)).source);
    for(const make of [makeCdxml,makeCdx])assert.throws(()=>make(d),/无法确认反应方向/);
  }
}
// Keep a participant with the shaft if it fits. At smaller widths,
// a step between two rows needs either a connected step or explicit review.
{
 const narrow=[
   'O.OCCO>>N.COC(=O)N',
   'C.CCCCCCCCCC>>C>>CO',
   'CO.CN>N>C1=CC=NC=C1.O=C(O)C>>OCCCCCO.CC(O)O>Cl>C1CCCCC1.COC(=O)N>O>COC(=O)N.O=C(O)C',
   'OCCCCCO.CCCCCCCCCC>>CCCCCCCCCC.COC(=O)N>>C1CCCCC1.CCO>>O',
   'CCO.C1CCCCC1>>CC(O)O.CCCCCCCCCC>>CCO.CN.COC(=O)N>O>CC(O)O.CC(O)O>>O.N'
 ];
 for(const s of narrow)for(const wrap of ['start','end']){
   const d=reactionDrawing([s]).doc,initial=record(d);
   const plan=arrange(d,wrap,104);
   const q=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
   assert.deepEqual(record(q),initial,[s,wrap].join(' '));
   if(s===narrow[0]){
     const [a]=q.arrows.values();
     assert(analysisGroups(q).some(r=>Math.abs(r.y-a.y1)<q.style.bondLength));
     assert(plan.rows>=2);
   }
   for(const a of q.arrows.values()){
     const rows=analysisGroups(q),old=reactionDefaults(q,a,rows);
     [a.x1,a.x2]=[a.x2,a.x1];[a.y1,a.y2]=[a.y2,a.y1];q.touchGeometry();
     const back=reactionDefaults(q,a,rows);
     assert(old.source&&back.source);
     for(const row of rows)assert.equal(back.role(row),({in:'out',out:'in',agent:'agent',omit:'omit'})[old.role(row)]);
     [a.x1,a.x2]=[a.x2,a.x1];[a.y1,a.y2]=[a.y2,a.y1];q.touchGeometry();
   }
 }
 console.log('10 narrow layouts kept participants, split sums, mapped sides and connected neighbours.');
}
// Preserve the actual direction of every step, including an unedited
// neighbour of a reversed arrow. Going back to one row is a new layout.
{
 const fromFile=d=>Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
 const flip=a=>{[a.x1,a.x2]=[a.x2,a.x1];[a.y1,a.y2]=[a.y2,a.y1];};
 const cases=[
   ['CCC>>C>>O',2.75,'end','center',9],
   ['[CH3:1]CCC>>[CH4:1]>>O',2.75,'end','center',9],
   ['CCO.O=C(O)c1ccccc1>>C>CO>CC(=O)O',3.75,'end','center',9,50],
   ['CCO>>CC=O>>CC(=O)O',2.5,'start','left',8],
   ['[CH3:1][CH2:2][OH:3]>>[CH3:1][CH:2]=[O:3]>>[CH3:1][C:2](=[O:3])O',3,'start','left',8],
   ['C>>CC>>CCC>>CCCC>>CCCCC>>CCCCCC>>CCCCCCC',3.7,'start','left',8],
   ['CCCCCCCCCC>>OCCCCCO.c1ccccc1',4.4,'end','left',8],
   ['CCO>O>CC=O',2.5,'start','left',8],
   ['CN.OCCO>>CCCCCCCCCC',3.7,'start','left',8],
   ['CO>>CC.O>Cl>CCC.N>>CC',4,'snake','left',9]
 ];
 let count=0,vertical=0;
 for(const [s,cm,wrap,align,gap,length=null] of cases){
   const d=reactionDrawing([s]).doc;
   const expected=new Map([...d.arrows].map(([id,r])=>[id,structuredClone(r.rxn)]));
   const check=(q,reversed)=>{
     const rows=analysisGroups(q);
     for(const [id,rxn] of expected){
       const a=q.arrows.get(id),roles=reactionDefaults(q,a,rows).source;
       assert.deepEqual(a.rxn,rxn);
       assert(roles,[s,id,reversed].join(' '));
       const order=id===reversed?['out','agent','in']:['in','agent','out'];
       for(const [k,part] of rxn.entries())for(const [atom,label] of part){
         assert.equal(roles.roles.get(rows.find(r=>r.atoms.includes(atom))),order[k]);
         assert.equal(roles.numbers.get(atom)||0,label);
       }
     }
   };
   const before=JSON.stringify(d.toJSON());
   const plan=planRoute(routeSource(d,buildScene(d)),{width:cm*72/2.54,gap,wrap,align,length});
   assert.equal(JSON.stringify(d.toJSON()),before);
   applyRoute(d,plan);check(d,null);
   if([...d.arrows.values()].some(a=>a.x1===a.x2))vertical++;
   for(const id of [null,...expected.keys()]){
     const q=fromFile(d);
     if(id!=null){flip(q.arrows.get(id));q.touchGeometry();}
     const saved=fromFile(q);check(saved,id);
     arrange(saved,wrap,Infinity);
     check(fromFile(saved),id);count++;
   }
 }
 assert(vertical>=3);
 console.log(count,'reflows preserved mapped sides, neighbouring steps and agents after reopening.');
}
// An isolated horizontal arrow between stacked molecules has no
// trustworthy direction. Do not emit an old mapping as a live scheme.
{
 const d=reactionDrawing(['[CH3:1][OH:2]>>[CH2:1]=[O:2]']).doc,[a]=d.arrows.values();
 const initial=structuredClone(d.toJSON()),bl=d.style.bondLength,original=JSON.stringify(a.rxn);
 assert.match(makeCdxml(d),/ReactionStepAtomMap/);
 const caption=d.addText(0,0,'sample',{arrowAnchor:{id:a.id,side:'above'},align:'center'});
 const partial={atoms:new Set(),bonds:new Set(),arrows:new Set([a.id]),texts:new Set([caption.id]),graphics:new Set()};
 for(const [index,side] of a.rxn.entries()){
   if(index===1)continue;
   const box=d.atomBox(side.map(([id])=>id));
   for(const [id] of side){
     const at=d.atoms.get(id);
     at.x+=(a.x1+a.x2-box.x1-box.x2)/2;at.y+=a.y1+(index-1)*3*bl-(box.y1+box.y2)/2;
   }
 }
 d.touchGeometry();
 for(const reverse of [false,true]){
   if(reverse){[a.x1,a.x2]=[a.x2,a.x1];[a.y1,a.y2]=[a.y2,a.y1];d.touchGeometry();}
   for(const q of [d,Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)))]){
     const before=JSON.stringify(q.toJSON());
     assert(!review(q)[0].work);
     for(const make of [makeCdxml,makeCdx])assert.throws(()=>make(q),/无法确认反应方向/);
     assert.throws(()=>arrange(q,'start',Infinity),/无法确认反应方向/);
     const captions=makeCdxml(q,partial);
     assert.match(captions,/ReactionStepObjectsAboveArrow/);
     assert.doesNotMatch(captions,/ReactionStepReactants|ReactionStepAtomMap/);
     // Successful binary reads use the real browser DOM in test-reaction-exchange.cjs.
     const molecule={...partial,arrows:new Set(),texts:new Set(),atoms:new Set(a.rxn[0].map(([id])=>id))};
     assert.doesNotMatch(makeCdxml(q,molecule),/ReactionStep/);
     assert.equal(JSON.stringify(q.toJSON()),before);
     assert.equal(JSON.stringify(q.arrows.get(a.id).rxn),original);
   }
 }
 assert.match(makeCdxml(Doc.fromJSON(initial)),/ReactionStepAtomMap/);
 console.log('Unconfirmed direction stopped complete CDXML and CDX only; captions, molecule and native map preserved.');
}
// A balanced equation also balances in reverse. That does not make the
// measured product of the original reaction a product of the new one.
{
 const d=reactionDrawing(['CC(O)O>>CC=O.O']).doc;
 const [step]=review(d),a=d.arrows.get(step.id);
 d.measurements=readMeasurements(d,step.work.map(r=>({step:a.id,ids:r.atoms,role:r.role,
   amount:r.role==='in'?'1':r.atoms.length>1?'0.75':'',unit:'mmol',coeff:'1',purity:'100',strength:''})));
 const saved=documentMeasurements(d),sy=savedYield(d,a);
 assert.equal(sy.value,'75.0%');
 const t=d.addText(0,0,sy.value,{arrowAnchor:{id:a.id,side:'below'},parts:[0,0,0,sy.value.length,0],align:'center'});
 d.yieldLinks=[{id:t.id,step:a.id,value:sy.value,ids:sy.ids}];d.touchGeometry();
 const forward=makeCdxml(d).match(/<step [^>]+/)[0];
 assert.match(forward,/ReactionStepReactants/);
 assert(review(d)[0].balanced);
 const reverse=()=>{[a.x1,a.x2]=[a.x2,a.x1];[a.y1,a.y2]=[a.y2,a.y1];d.touchGeometry();};
 reverse();
 for(const q of [d,Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)))]){
   const arrow=q.arrows.get(a.id),[s]=review(q);
   assert.deepEqual(documentMeasurements(q),saved);
   assert.equal(q.texts.get(t.id).text,sy.value);
   assert(!s.balanced&&!s.work&&s.reason);
   assert.throws(()=>stepParticipants(q,step));
   assert.equal(savedYield(q,arrow),null);
   const alerts=yieldAlerts(q);
   assert.equal(alerts.length,1);
   assert.deepEqual(alerts[0].refs,['r'+a.id,'t'+t.id]);
   for(const make of [makeCdxml,makeCdx])assert.throws(()=>make(q),{message:alerts[0].label});
   const only={atoms:new Set(sy.ids),bonds:new Set(),arrows:new Set(),texts:new Set(),graphics:new Set()};
   assert.doesNotMatch(makeCdxml(q,only),/75\.0%|ReactionStep/);
   if(q!==d){
     q.yieldLinks=[];
     const back=makeCdxml(q).match(/<step [^>]+/)[0];
     assert.equal(back.match(/Reactants="([^"]+)"/)[1],forward.match(/Products="([^"]+)"/)[1]);
     assert.equal(back.match(/Products="([^"]+)"/)[1],forward.match(/Reactants="([^"]+)"/)[1]);
   }
 }
 reverse();
 assert.equal(review(d)[0].balanced,true);
 assert.deepEqual(savedYield(d,a),sy);
 assert.deepEqual(yieldAlerts(d),[]);
 assert.deepEqual(documentMeasurements(d),saved);
}
{
 const d=reactionDrawing(['CCO>O>CC=O']).doc;
 const [s]=review(d),a=d.arrows.get(s.id);
 assert.equal(s.agentIds.length,1);
 assert(s.refs.includes('a'+a.rxn[1][0][0]));
 const all=analysisGroups(d,s.refs.filter(k=>k[0]==='a').map(k=>Number(k.slice(1))));
 assert.deepEqual(all.map(reactionDefaults(d,a,all).role).sort(),['agent','in','out']);
 assert.equal(stepParticipants(d,s).rows.filter(r=>r.role==='agent').length,1);
 assert(!reactionDefaults(d,a,all.filter(r=>!r.atoms.includes(s.agentIds[0]))).source);
}
{
 const d=reactionDrawing(['CCO>>CC=O']).doc,[a]=d.arrows.values(),[row]=recordStates(d);
 writeNumbers(d,[{row,code:'A01',locked:true}],true);
 const rec=d.notebook[0],id=rec.caption,t=d.texts.get(id);
 const sel={texts:new Set([id]),arrows:new Set([a.id]),atoms:new Set(),bonds:new Set(),graphics:new Set()};
 const ui={doc:d,ed:{sel,requestRender(){}},app:{history:{run:f=>f()}},refresh(){}};
 assert.deepEqual(captionCommands(ui),[]);
 delete rec.caption;
 const [offer]=captionCommands(ui);assert(offer);
 rec.caption=id;offer.run();assert(!t.arrowAnchor);
 t.arrowAnchor={id:a.id,side:'below'};d.arrowCaptions.add(id);
 const [detach]=captionCommands(ui);detach.run();
 assert(!t.arrowAnchor&&!d.arrowCaptions.has(id));
 assert.equal(rec.caption,id);assert(rec.locked&&t.text==='A01');
}
// A fully reversed hand-drawn, in-line reaction is a conflict too.
// Keep deliberate, off-axis roles for branched or cross-row drawings.
{
 const d=new Doc(),l=d.addAtom(-75,0,{el:'O'}),r=d.addAtom(85,0,{el:'O'});
 const a=d.addArrow(-32,0,32,0);
 d.measurements=readMeasurements(d,[l,r].map((v,i)=>({step:a.id,role:i?'out':'in',ids:[v.id],
   amount:i?'0.8':'1',unit:'mmol',coeff:'1',purity:'100',strength:''})));
 assert.equal(savedYield(d,a).value,'80.0%');assert(review(d)[0].balanced);
 [a.x1,a.x2]=[a.x2,a.x1];d.touchGeometry();
 assert.equal(savedYield(d,a),null);assert(!review(d)[0].work);
 assert.throws(()=>makeCdxml(d));
 const q=Doc.fromJSON(d.toJSON());
 assert.equal(q.measurements.size,2);assert(!review(q)[0].work);
 r.y=145;d.touchGeometry();
 assert.equal(savedYield(d,a).value,'80.0%');
}
console.log('Saved yields, reversed reaction roles, agent scope and compound captions passed.');
console.log(checked,'layouts,',wrapped,'wrapped steps, repeated compounds, reverse, map retention and invalid selection passed.');
