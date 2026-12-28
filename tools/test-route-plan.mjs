import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {readMeasurements} from '../frontend/dist/js/worksheet-data.js';
import {planningSteps,routeDemand,flowOptions,stepMetrics,supplies,saveFlow,restoreFlow} from '../frontend/dist/js/route-plan.js';
import {nativeText,parseDrawingText,legacyDrawing} from '../frontend/dist/js/native-file.js';
import {officeData} from '../frontend/dist/js/office-copy.js';
import {readRoutePlans} from '../frontend/dist/js/route-plan-data.js';
await createRuntime();
function near(value,expected){assert.ok(Math.abs(value-expected)<1e-7,JSON.stringify({value,expected}));}
const d=new Doc(),rows=[];
function add(s,x,y=0){
  return [...addMolToDoc(d,smilesToMol(s),{center:{x,y}}).atoms];
}
const et=add('C=C',-320),h=add('O',-220),al=add('CCO',-50),ac=add('CC(=O)O',80),ester=add('CCOC(C)=O',330),water=add('O',470);
const a=d.addArrow(-180,0,-120,0).id,b=d.addArrow(150,0,230,0).id;
function row(step,ids,role,amount,unit='mmol',strength='',purity='100'){
  return {step,ids,role,coeff:'1',amount:String(amount),purity,unit,strength};
}
rows.push(row(a,et,'in',10),row(a,h,'in',12),row(a,al,'out',8),
  row(b,al,'in',4,'mL','2'),row(b,ac,'in',12),row(b,ester,'out',6),row(b,water,'out',''));
d.measurements=readMeasurements(d,rows);
assert.equal(d.measurements.size,7);
const {steps:[s,t]}=planningSteps(d),steps=[s,t],flow=flowOptions(steps);
assert.deepEqual(steps.map(x=>[x.id,x.ready,x.result.state]),[[a,true,'ok'],[b,true,'ok']]);
assert.equal(flow.goal,b);
assert.equal(flow.options.get(b).feeds.get(t.inputs[0].key),a);
flow.amount='6';flow.unit='mmol';
flow.options.get(a).yield='80';flow.options.get(b).yield='75';
let p=routeDemand(steps,flow);
near(p.cumulative,60);assert.equal(p.external.length,3);
near(p.details.get(a).mmol,8);
near(p.details.get(a).feeds[1].mmol,10);
near(p.details.get(b).feeds[0].ml,4);near(p.details.get(b).feeds[1].mmol,8);
near(p.details.get(b).shortage,0);
const m=t.outputs[0].mass,alM=t.inputs[0].mass,acM=t.inputs[1].mass;
const ratios=p.details.get(b).metrics;
near(ratios.ae,100*m/(alM+acM));near(ratios.rme,100*6*m/(8*alM+12*acM));
near(ratios.yield,75);assert.equal(ratios.pmi,undefined);
flow.ratios=true;flow.options.get(b).extra='1,5';p=routeDemand(steps,flow);
near(p.details.get(a).feeds[1].mmol,12);near(p.details.get(b).feeds[1].mmol,12);
near(p.details.get(b).metrics.pmi,(8*alM+12*acM+1500)/(6*m));
flow.unit='mg';flow.amount=String(10*m);p=routeDemand(steps,flow);
near(p.details.get(b).shortage,4);near(p.details.get(a).shortage,10/0.75-8);
flow.unit='mmol';flow.amount='6';
const snapshot=d.toJSON();
d.routePlans=saveFlow(d,steps,flow);
assert.equal(snapshot.routePlans,undefined);
const raw=nativeText(d,Doc.fromJSON),round=Doc.fromJSON(parseDrawingText(raw));
assert.ok(JSON.parse(raw).requires.includes('plan'));
assert.deepEqual(round.routePlans,d.routePlans);
const back=planningSteps(round).steps,restored=restoreFlow(round,back);
near(routeDemand(back,restored).details.get(b).metrics.pmi,(8*alM+12*acM+1500)/(6*m));
assert.equal(legacyDrawing(d.toJSON()).routePlans,undefined);
for(const table of [true,false]){
  const data=officeData(d,{graphics:[],...d.toJSON()},{table});
  assert.ok(!data.doc.includes('routePlans')&&!data.fragment.includes('routePlans'));
}
for(const bad of [p=>p[0].yield='0',p=>p[0].extra='-1',p=>p[0].feeds.splice(0,1),p=>p[0].feeds[0].source=b,
  p=>p[1].feeds[0].source=0,p=>p[0].extra='1e99',p=>p[0].feeds[0].f='extra',p=>p[0].target='1']){
  const corrupted=JSON.parse(raw);bad(corrupted.drawing.routePlans);
  assert.deepEqual(readRoutePlans(corrupted.drawing.routePlans,rows),[]);
  assert.throws(()=>Doc.fromJSON(corrupted));
}
round.atoms.get(al[0]).iso=13;round.touch();
assert.equal(round.toJSON().routePlans,undefined);
const alt=Doc.fromJSON(d.toJSON());alt.measurements.clear();
assert.throws(()=>saveFlow(alt,steps,flow));
const cfg=flow.options.get(b);
for(const f of ['0','-1','101','-Infinity','1..5','1%','NaN']){cfg.yield=f;assert.throws(()=>routeDemand(steps,flow));}
cfg.yield='75';
for(const f of ['','0','-10','Infinity','1e99']){flow.amount=f;assert.throws(()=>routeDemand(steps,flow));}
flow.amount='6';
cfg.feeds.set(t.inputs[1].key,a);
assert.throws(()=>routeDemand(steps,flow));cfg.feeds.set(t.inputs[1].key,0);
// Gross mass charged vs active mass and a zero product.
rows[0]=row(a,et,'in',10*s.inputs[0].mass/0.8,'mg','','80');
d.measurements=readMeasurements(d,rows);
const ms=planningSteps(d).steps[0];
const mm=stepMetrics(ms,ms.outputs[0],'0');
near(mm.pmi,(10*s.inputs[0].mass/0.8+12*s.inputs[1].mass)/(8*alM));
near(mm.rme,100*8*alM/(10*s.inputs[0].mass+12*s.inputs[1].mass));
near(routeDemand([ms],{...flowOptions([ms]),amount:'10',unit:'mmol'}).details.get(a).feeds[0].weigh,10*s.inputs[0].mass/0.8);
for(const amount of ['0','12','']){
  rows[2].amount=amount;d.measurements=readMeasurements(d,rows);
  const step=planningSteps(d).steps[0],out=stepMetrics(step,step.outputs[0],'0');
  assert.equal(out.pmi,undefined);assert.equal(out.yield,amount==='0'?0:undefined);
}
// Synthetic diamond, a single intermediate shared by two consumers.
const port=(key,identity)=>({key,identity,mass:1,coeff:'1'});
const node=(id,input,output)=>({id,no:id,ready:true,inputs:input.map(k=>port(k)),outputs:[port(output)],result:{state:'amount',byRow:new Map()}});
const diamond=[node(1,['Q'],'A'),node(2,['A'],'B'),node(3,['A'],'C'),node(4,['B','C'],'D')];
const multi=flowOptions(diamond);multi.unit='mmol';
for(const [i,value] of ['80','50','25','100'].entries())multi.options.get(i+1).yield=value;
const out=routeDemand(diamond,multi);
assert.equal(out.cumulative,null);assert.equal(out.order.length,4);assert.equal(out.external.length,1);
near(out.details.get(1).mmol,6);near(out.external[0].mmol,7.5);
assert.deepEqual(out.details.get(1).consumers.map(r=>r.mmol).sort(),[2,4]);
const loop=[node(1,['B'],'A'),node(2,['A'],'B')];assert.throws(()=>routeDemand(loop,flowOptions(loop)));
multi.ratios=true;assert.throws(()=>routeDemand(diamond,multi));
// Same formula and different connectivity/stereo must never merge.
for(const pair of [['CCO','COC'],['F/C=C/F','F/C=C\\F'],['F[C@](Cl)(Br)I','F[C@@](Cl)(Br)I'],
  ['F[C@](Cl)(Br)I','FC(Cl)(Br)I'],['F/C=C/F','FC=CF'],['CCO','CCO'],['FC(Cl)(Br)I','FC(Cl)(Br)I']]){
  const labels=pair.map((s,i)=>add(s,150*i,100+d.atoms.size*10));
  d.measurements=readMeasurements(d,[row(a,labels[1],'in',1),row(a,labels[0],'out',1),row(b,labels[1],'in',1),row(b,labels[0],'out',1)]);
  const two=planningSteps(d).steps;
  assert.ok(two.every(s=>s.ready));
  const possible=supplies(two,flowOptions(two),two[1],two[1].inputs[0]);
  assert.equal(possible.length,+(pair[0]==='CCO'&&pair[1]==='CCO'),pair.join(' / '));
}
console.log('Route planning OK: balanced worksheets, shared intermediate, purity, excess, yield, AE/RME/PMI, stereo, private native readback');
