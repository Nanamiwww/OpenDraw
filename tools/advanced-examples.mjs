// Rebuild these public exercises with --write. Default mode verifies the
// checked-in documents, their protected payload and the planning results.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {PLUS_CENTRE} from '../frontend/dist/js/arrange.js';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol,applyLabel} from '../frontend/dist/js/io.js';
import {readMeasurements} from '../frontend/dist/js/worksheet-data.js';
import {planningSteps,routeDemand,flowOptions,saveFlow,restoreFlow} from '../frontend/dist/js/route-plan.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {defineUnit} from '../frontend/dist/js/polymer.js';
await createRuntime();
const save=(name,d)=>{
  const file=new URL('../examples/'+name+'.chemdoc',import.meta.url);
  const data=nativeText(d,Doc.fromJSON);
  if(process.argv.includes('--write'))fs.writeFileSync(file,data+'\n');
  const text=fs.readFileSync(file,'utf8').trim();
  assert.deepEqual(JSON.parse(text),JSON.parse(data),name);
  return Doc.fromJSON(parseDrawingText(text));
};
function add(d,s,x=0,y=0){return [...addMolToDoc(d,smilesToMol(s),{center:{x,y}}).atoms];}
{
  const d=new Doc();
  // Synthetic quantities, for the arithmetic of a shared intermediate.
  const ethene=add(d,'C=C',-221),water=add(d,'O',-155),ethanol=add(d,'CCO',-30),
    acid=add(d,'CC(=O)O',53),ester=add(d,'CCOC(C)=O',207),outWater=add(d,'O',286);
  const a=d.addArrow(-119,0,-65,0).id,b=d.addArrow(98,0,152,0).id;
  for(const x of [-190,11,255])d.addText(x,-14*PLUS_CENTRE,'+',{size:14,align:'center',chem:false});
  const row=(step,ids,amount,role='in')=>({step,ids,role,coeff:'1',unit:'mmol',amount:String(amount),purity:'100',strength:''});
  d.measurements=readMeasurements(d,[row(a,ethene,10),row(a,water,12),row(a,ethanol,8,'out'),
    row(b,ethanol,8),row(b,acid,12),row(b,ester,6,'out'),row(b,outWater,'','out')]);
  d.touch();
  const {steps}=planningSteps(d),flow=flowOptions(steps);
  assert.deepEqual(steps.map(s=>s.ready),[true,true]);
  flow.unit='mmol';flow.amount='6';flow.ratios=true;
  flow.options.get(a).yield='80';flow.options.get(b).yield='75';
  flow.options.get(a).extra='0';flow.options.get(b).extra='1.5';
  d.routePlans=saveFlow(d,steps,flow);
  const back=save('stepwise',d),again=planningSteps(back).steps;
  const p=routeDemand(again,restoreFlow(back,again));
  assert(Math.abs(p.cumulative-60)<1e-10);assert.equal(p.external.length,3);
  assert.equal(p.details.get(a).mmol,8);
}
{
  const d=new Doc();
  add(d,'Fc1cncc(Cl)c1');
  for(const atom of d.atoms.values())if(['F','Cl'].includes(atom.el))applyLabel(d,atom,atom.el==='F'?'R1':'R2');
  d.touch();save('pyridine-r',d);
}
{
  const d=new Doc(),ids=add(d,'CCCOC');
  d.repeatUnits=[defineUnit(d,ids.slice(1,-1),'n','HT')];d.touch();
  assert.equal(save('repeat-unit',d).repeatUnits.length,1);
}
{
  const d=new Doc();
  add(d,'CN1C(=O)c2ccc3c4c(ccc(c24)C1=O)C(=O)N(C)C3=O');
  save('dimethyl-ndi',d);
}
console.log('Four synthetic exercises passed native readback and reaction accounting.');
