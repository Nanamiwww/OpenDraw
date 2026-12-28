import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,legacyDrawing} from '../frontend/dist/js/native-file.js';
import {officeData,officeWriteText} from '../frontend/dist/js/office-copy.js';
import {smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {researchGraph} from '../frontend/dist/js/research-graph.js';
import {correlations,NMR_NOTICE} from '../frontend/dist/js/nmr.js';
import {prepareEnvironment,environment} from '../frontend/dist/js/nmr-environment.js';
import {advancedSites,shiftEstimate,peakOverlaps} from '../frontend/dist/js/nmr-advanced.js';
import {simulateSignals} from '../frontend/dist/js/nmr-pattern.js';
import {assignmentIndex} from '../frontend/dist/js/nmr-assignment.js';
import {geminalStats} from '../frontend/dist/js/nmr-geminal.js';
import {readNotebook} from '../frontend/dist/js/notebook-data.js';
import {matchGeometry} from '../frontend/dist/js/nmr-spatial.js';
import {chemicalIndex} from '../frontend/dist/js/series-compare.js';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
await createRuntime();
const checks={
 'environment-1H':'757eaead38a372e2e1e4b594db5fddf875fc08d0875dd5323e4d27b6b020f86b',
 'environment-13C':'6d46ef3b2b55283a2c2d0f8619aae85d3a8041bdc48d36f01e3cfe38c1e5d55f',
 'spatial-1H':'82b4bedd3a2bf08bc19445fc93b4f7a515865681a5c1301b80d0e32e63cad06b',
 'spatial-13C':'bcb56eab9256bc8ea70c63eb36b8b7d529565a29614d4fadd3376340865937c7'};
function read(k){
  const b=readFileSync('frontend/dist/nmr/'+k+'.json.gz');
  if(checks[k])assert.equal(createHash('sha256').update(b).digest('hex'),checks[k]);
  return JSON.parse(gunzipSync(b));
}
const data={ref:read('reference'),diff:read('solvents')};
const models={},space={},keys=['1H','13C'];
for(const k of keys){
  models[k]=read('environment-'+k);space[k]=read('spatial-'+k);
  for(const model of [models[k],space[k]]){
    assert.equal(model.version,2);assert.equal(model.key,k);assert.ok(model.notice.startsWith(NMR_NOTICE));
    const {covered,coverage90,baseline,scaffolds}=model.stats;
    assert.ok(covered.mae<baseline.mae&&coverage90>=.86&&coverage90<=.94);
    assert.equal(scaffolds.length,4);assert.ok(scaffolds.every(n=>n>300));
  }
  assert.ok(space[k].stats.covered.mae<space[k].stats.topology.mae);
}
for(const {hz,fit,test,median,p90} of Object.values(geminalStats))
  assert.ok(fit>2000&&test>500&&hz>0&&p90>=median);
const close=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
const sample=s=>{
  const d=new Doc();addMolToDoc(d,smilesToMol(s));
  const atoms=[...d.atoms.keys()],g=researchGraph(d,atoms);
  return {d,g,atoms};
};
const pred=(g,k='1H',medium='CDCl3',compare='')=>shiftEstimate(g,models[k],data,medium,{compare,pairs:true});
for(const [l,r] of [['OCC','CCO'],['[H]OCC','OCC'],['C1=CC=CC=C1','c1ccccc1'],
    ['C[C@@H](O)CO','C[C@H](O)CO'],['C=Cc1ccccc1','c1ccccc1C=C'],
    ['C/C=C/Cl','Cl/C=C/C'],['C[C@H](N)CO','OC[C@@H](N)C']]){
  const g=sample(l).g,other=sample(r).g;
  for(const k of keys){
    const values=x=>pred(x,k).map(a=>[a.delta,a.weight,a.profile,a.radius]);
    assert.deepEqual(values(g),values(other),k+' '+l);
  }
}
for(const s of ['C=C','CCO','C=C(C)C','CC(O)CO','OC1CCCCC1','[2H]C([2H])([2H])C']){
  const {g}=sample(s);
  assert(!pred(g).some(x=>x.part),'false split '+s);
}
for(const [s,spin,cnt] of [['C=Cc1ccccc1','ABX',3],['O=C(O)[C@@H](N)Cc1ccccc1','ABX',3],['OC[C@](N)(C)C(O)=O','AB',2],['Clc1ccc(Br)cc1','AA′BB′',2],['ClCCBr','A₂B₂',2]]){
  const {g}=sample(s),h=pred(g,'1H','CDCl3','DMSO-d6'),c=pred(g,'13C');
  for(const x of [...h,...c]){
    assert.ok(x.profile?.[0]>=5&&x.samples>=80&&x.radius>0);
    assert.equal(environment(g,x.indices[0]).values.length,853);
  }
  const pair=h.filter(r=>r.part);
  if(['AB','ABX'].includes(spin)){
    assert.equal(pair.length,2);const [a,b]=pair;
    assert.ok(a.delta>b.delta&&a.reference>b.reference);
    close(a.delta-b.delta,a.gap);close(a.reference-b.reference,b.gap);
    assert.ok(a.weight===1&&b.weight===1);
    const cross=correlations(g,h,c,'HSQC').map(p=>p.x);
    assert.ok(cross.includes(a.delta)&&cross.includes(b.delta));
    assert.ok(correlations(g,h,[],'COSY').some(p=>p.x===a.delta&&p.y===b.delta&&p.bonds.has(2)));
  }
  for(const mode of ['first','spin'])for(const MHz of [60,400,800]){
    const sim=simulateSignals(g,h,'1H',MHz,mode,true);
    for(const [field,signals] of [['delta',sim.primary],['reference',sim.secondary]]){
      close(signals.reduce((s,p)=>s+p.y,0),h.reduce((s,p)=>s+(Number.isFinite(p[field])?p.weight:0),0));
      assert.ok(signals.every(p=>Number.isFinite(p.x)&&p.y>0));
    }
    assert.equal(sim.sites.filter(a=>a.spinClass===spin).length,cnt);
    if(!pair.length){assert.deepEqual(h.map(a=>a.weight),[2,2]);assert.equal(sim.exact,mode==='spin'?2:0);}
  }
}
assert.deepEqual(peakOverlaps([{delta:1,weight:1},{delta:1.002,weight:2}],null,400,1)[0].indices,[1,0]);
assert.equal(peakOverlaps([{delta:1,weight:1},{delta:1.002,weight:2}],null,600,1).length,0);

{
  const {d,g,atoms}=sample('C=Cc1ccccc1'),[a,b]=pred(g).filter(r=>r.part);
  d.notebook=assignmentIndex(d,atoms).update(a,'private-Ha');d.touch();
  let restored=Doc.fromJSON(JSON.parse(nativeText(d)));
  assert.equal(assignmentIndex(restored,atoms).label(a),'private-Ha');
  assert.equal(assignmentIndex(restored,atoms).label(b),'');
  assert.ok(!JSON.stringify(legacyDrawing(d.toJSON())).includes('private-Ha'));
  assert.ok(!JSON.stringify(officeData(d,d.extract({atoms}),{})).includes('private-Ha'));
  assert.equal(officeWriteText(d),null);
  assert.throws(()=>readNotebook([{...d.notebook[0],assignments:{stamp:'abc',rows:[{part:'a',key:'13C',ids:[1],text:'x'}]}}]));
  assert.throws(()=>assignmentIndex(d,atoms).update(a,'A'.repeat(65)));
  d.atoms.get(atoms[1]).iso=13;d.touch();
  assert.equal(assignmentIndex(d,atoms).label(a),'');
  assert.equal(assignmentIndex(d,atoms).update(a,'changed'),null);
}
console.log('4 hashes, scaffold metrics, E/Z and ordering, CH2 equivalents, AB, ABX, A2B2, AA′BB′, 2D site links, two solvents, overlaps and private assignments passed.');
const runtime=process.env.OPENDRAW_TEST_3D;
if(runtime){
  for(const s of ['O=C(O)[C@@H](N)Cc1ccccc1','CCOC(C)=O','COc1cccc(C)c1C','CC(C)OCc1ccc(Br)cc1','N[C@@H](C)CO']){
    const {d,atoms,g}=sample(s);
    const {smiles}=chemicalIndex(d,{atoms});
    const payload=JSON.parse(execFileSync(join(runtime,'python.exe'),['-B','internal/conformer/engine.py'],
      {input:JSON.stringify({smiles,count:3}),timeout:40000,windowsHide:true,encoding:'utf8'}));
    const map=matchGeometry(g,payload);
    assert.ok(map,s);
    const swapped={...payload,unassigned:1};assert(!matchGeometry(g,swapped));
    for(const k of keys){
      const out=advancedSites(g,models[k],{model:space[k],map});
      assert.ok(out.every(p=>p.weights.length===payload.conformers.length));
      assert.ok(out.some(p=>p.topological!==p.delta));
      for(const p of out)close(p.weights.reduce((s,x)=>s+x,0),1);
    }
    prepareEnvironment(g);
    const xs=advancedSites(g,models['1H'],{model:space['1H'],map}).map(a=>a.delta);
    const rotated=structuredClone(payload);
    for(const c of rotated.conformers)c.xyz=c.xyz.map(([x,y,z])=>[-z+22,x-73,-y]);
    const after=advancedSites(g,models['1H'],{model:space['1H'],map:matchGeometry(g,rotated)});
    assert.deepEqual(xs,after.map(a=>a.delta));
  }
  console.log('Five real ETKDGv3 conformer jobs and rigid rotation/translation passed.');
}else console.log('Optional native geometry check requires OPENDRAW_TEST_3D.');
