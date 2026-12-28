import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {namingGroups,namingInputGroup} from '../frontend/dist/js/namer.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {researchGraph} from '../frontend/dist/js/research-graph.js';
import {shiftEstimate} from '../frontend/dist/js/nmr-advanced.js';
import {predictSites} from '../frontend/dist/js/nmr.js';
import {coefficient} from '../frontend/dist/js/stoichiometry.js';
import {readMeasurements} from '../frontend/dist/js/worksheet-data.js';
import {planningSteps,flowOptions,routeDemand} from '../frontend/dist/js/route-plan.js';

const rt=await createRuntime(),read=async file=>new Uint8Array(readFileSync('frontend/dist/lib/opsin/'+file));
const reopened=d=>Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
let cases=0;
for(const core of ['C1CC1','C1CCC1','C1CCCC1','C1CCCCC1','C1CCCCCC1','C1CCCCCCC1','C1CCC(CC1)C','C1CCOCC1',
  'C1CCNCC1','c1ccccc1','c1cccnc1','c1cc2ccccc2cc1','CC','CCC','OCC'])
  for(const group of ['C(=O)','S(=O)(=O)'])for(const x of ['F','Cl','Br','I'])for(const lang of ['zh','en']){
    const s=x+group+core,name=rt.name(s,lang);assert(name.ok,s);
    const row=await readName(name.name,read);
    assert(row.smiles&&!row.ambiguous,name.name);
    assert.equal(rt.canonical(row.smiles),rt.canonical(s),name.name);cases++;
  }
for(const word of ['甲基环己烷甲酰氯','甲基环戊烷磺酰氟','氮杂环己烷甲酰氯']){
  const row=await readName(word,read);assert(!row.smiles||row.ambiguous,word);
}
for(const word of ['五水硫酸铜','五水合硫酸铜','硫酸铜五水合物','copper(II) sulfate pentahydrate']){
  const result=await readName(word,read);assert.deepEqual(result.formulaField,['OPENDRAW_SOLVATE','water 5']);
  const d=new Doc(),m=smilesToMol(result.smiles);
  m.name=word;m.props=[result.formulaField];addMolToDoc(d,m);
  for(const doc of [d,reopened(d)]){
    const groups=namingGroups(doc,[...doc.atoms.keys()]);assert.equal(groups.length,1,word);
    const query=namingInputGroup(doc,groups[0]);
    assert.equal(rt.nameStructure(query.input,'zh').name,'硫酸铜(II)五水合物');
  }
}
const load=k=>JSON.parse(gunzipSync(readFileSync('frontend/dist/nmr/'+k+'.json.gz')));
const data={ref:load('reference'),diff:load('solvents')},models={'1H':load('environment-1H'),'13C':load('environment-13C'),'19F':load('19F')};
function graph(s){
  const doc=new Doc();
  addMolToDoc(doc,smilesToMol(s));
  return researchGraph(doc,[...doc.atoms.keys()]);
}
for(const [s,k,expected] of [['CC(C)=CC','1H',[1,3,3,3]],['CC=C(C)C','1H',[1,3,3,3]],['CC(C)=CC','13C',[1,1,1,1,1]],
  ['CC(C)=C','1H',[2,6]],['CC(C)=C','13C',[1,1,2]],['FC(F)=CC','19F',[1,1]],['CC=C(F)F','19F',[1,1]],
  ['FC(F)=C(F)F','19F',[4]],['FC(F)C','19F',[2]]]){
  const g=graph(s);
  for(const reflection of [1,-1]){
    g.plane.forEach(p=>p[0]*=reflection);
    const rows=k==='19F'?predictSites(g,models[k]):shiftEstimate(g,models[k],data,'CDCl3',{pairs:true});
    assert.deepEqual(rows.map(r=>r.weight).sort(),expected,s);
    for(const row of rows)assert.deepEqual(row.ids,row.indices.map(i=>g.nodes[i].id));
    if(s==='CC(C)=CC'||s==='FC(F)=CC')assert.equal(...[0,2].map(i=>rows.find(r=>r.indices.includes(i)).delta));
  }
}
for(const bad of ['1,000','1.000','2,3,0','1,000.0','3.2','0','-1','1000000'])assert.equal(coefficient(bad),null);
for(const coeff of ['1','1.0','1,0']){
  const d=new Doc();
  const add=(s,x)=>[...addMolToDoc(d,smilesToMol(s),{center:{x,y:0}}).atoms];
  const e=add('C=C',-300),w=add('O',-180),p=add('CCO',50),step=d.addArrow(-130,0,-50,0).id;
  d.measurements=readMeasurements(d,[e,w,p].map((ids,i)=>({ids,step,coeff,role:i===2?'out':'in',amount:'1',unit:'mmol',strength:'',purity:'100'})));
  for(const doc of [d,reopened(d)]){
    const {steps}=planningSteps(doc),o=flowOptions(steps);o.amount='1';o.unit='mmol';
    assert.equal(steps[0].result.state,'ok');
    const result=routeDemand(steps,o);
    assert.deepEqual(result.external.map(e=>e.mmol),[1,1]);
    assert.equal(result.details.get(step).metrics.ae,100);
  }
}
console.log(cases+' name round trips, declarations, separate NMR assignments and route coefficients passed.');
