import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {PLUS_CENTRE} from '../frontend/dist/js/arrange.js';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {readMeasurements} from '../frontend/dist/js/worksheet-data.js';
import {planningSteps,flowOptions,restoreFlow,saveFlow,portfolio,routeDemand} from '../frontend/dist/js/route-plan.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {officeData} from '../frontend/dist/js/office-copy.js';
await createRuntime();
const d=new Doc(),rows=[],near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' / '+b);
function step(y,entries){
  const id=d.addArrow(-27,y,27,y).id;
  for(const [i,[smiles,amount,unit='mg']] of entries.entries()){
    const center={x:[-160,-75,95,180][i],y};
    const ids=[...addMolToDoc(d,smilesToMol(smiles),{center}).atoms];
    rows.push({step:id,ids,role:i>1?'out':'in',unit,amount:String(amount),purity:'100',strength:'',coeff:'1'});
  }
  for(const x of [-118,...(entries.length===4?[148]:[])])d.addText(x,y-14*PLUS_CENTRE,'+',{align:'center',size:14,chem:false});
  return id;
}
const a=step(-90,[['C=C',2,'mmol'],['O',2,'mmol'],['CCO',70]]);
const b=step(0,[['CCO',40],['CC(=O)O',60],['CCOC(=O)C',65],['O','']]);
const c=step(90,[['CCO',35],['CCC(=O)O',70],['CCOC(=O)CC',68],['O','']]);
d.measurements=readMeasurements(d,rows);d.touch();
const {steps}=planningSteps(d),flow=flowOptions(steps);
assert.deepEqual(steps.map(s=>s.ready),[true,true,true]);
for(const s of steps){
  const o=flow.options.get(s.id);
  if(s.id!==a){
    assert.equal(o.feeds.get(s.inputs[0].key),0);
    o.feeds.set(s.inputs[0].key,a);
  }
  o.extra=s.id===a?'0':'0.4';o.yield=s.id===a?'75':'85';
}
flow.amount='50';flow.unit='mg';
d.routePlans=saveFlow(d,steps,flow);
const file=new URL('../examples/allocation.chemdoc',import.meta.url);
const raw=nativeText(d,Doc.fromJSON);
if(process.argv.includes('--write'))fs.writeFileSync(file,raw+'\n');
const saved=parseDrawingText(fs.readFileSync(file,'utf8'));
assert.deepEqual(saved,JSON.parse(raw));
const back=Doc.fromJSON(saved),list=planningSteps(back).steps;
const f=restoreFlow(back,list);
assert.equal(back.routePlans.filter(p=>p.branch).length,1);
assert.equal(officeData(back,back.toJSON(),{table:false}).doc.includes('routePlans'),false);
assert.equal(routeDemand(list,f).order.length,2);
const {balances,routes}=portfolio(list,f);
assert.equal(routes.length,2);
near(balances[0].available,70);near(balances[0].known,75);near(balances[0].shortage,5);
near(routes[0].cumulative,63.75);near(routes[1].cumulative,63.75);
const waterEthane=steps[0].outputs[0].mass;
near(routes[0].pmi,(2*waterEthane*40/70+60+400)/65);
near(routes[1].ef,(2*waterEthane*35/70+70+400)/68-1);
f.goal=b;near(portfolio(list,f).balances[0].shortage,5);
f.options.get(b).extra='';assert.equal(portfolio(list,f).routes[0].ef,undefined);
f.options.get(b).feeds.set(list[1].inputs[0].key,0);
near(portfolio(list,f).balances[0].left,35);
for(const [amount,purity,expected] of [['','100',undefined],['0.035','80',2],['0.03','100',0]]){
  rows[7].amount=amount;rows[7].unit='g';rows[7].purity=purity;
  d.measurements=readMeasurements(d,rows);
  const v=portfolio(planningSteps(d).steps,flow).balances[0];
  if(expected==null){assert.equal(v.shortage,undefined);assert.equal(v.left,undefined);}
  else near(v.left,expected);
}
console.log('Three real worksheets, two independent termini, 70 − 40 − 35 mg, purities, missing data, scaled PMI/E, native roundtrip, Office omission OK');
