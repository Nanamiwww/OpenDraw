import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {spinTransitions} from '../frontend/dist/js/spin-system.js';
import {simulateSignals,couplingLabel} from '../frontend/dist/js/nmr-pattern.js';
import {predictSites} from '../frontend/dist/js/nmr.js';
import {moleculeGraph} from '../frontend/dist/js/research-graph.js';
import {couplingStats} from '../frontend/dist/js/nmr-couplings.js';
const rd=await createRequire(import.meta.url)('../frontend/dist/lib/RDKit_minimal.js')();
const models=Object.fromEntries(['1H','13C'].map(k=>[k,JSON.parse(gunzipSync(readFileSync('frontend/dist/nmr/'+k+'.json.gz')))]));
const sum=items=>items.reduce((s,p)=>s+p.y,0);
const close=(x,y,tol=1e-8)=>assert(Math.abs(x-y)<tol,JSON.stringify([x,y]));
const graph=s=>{
  const mol=rd.get_mol(s,JSON.stringify({removeHs:false}));
  try{return moleculeGraph(mol);}finally{mol.delete();}
};
for(const {hz,fit,test,mae,median,p90} of Object.values(couplingStats)){
  assert(fit>=80&&test>=20&&hz>0&&mae>=0&&median<=p90);
}
assert.throws(()=>spinTransitions(Array(8).fill(1),[]));
assert.throws(()=>spinTransitions([1,3],[[0,0,2]]));
assert.throws(()=>spinTransitions([1,3],[[0,1,2],[1,0,2]]));
assert.throws(()=>spinTransitions([1,NaN],[]));
for(const hz of [-53.6,0,100,991.9]){
  const lines=spinTransitions([hz,hz],[[0,1,7.98]]);
  assert.equal(lines.length,1);close(lines[0].y,2);close(lines[0].x,hz);
}
for(const j of [1.5,7.6,12.5])for(const diff of [.01,1,11,200,1900]){
  const a=spinTransitions([-diff/2,diff/2],[[0,1,j]]);
  const d=Math.hypot(diff,j);
  assert.equal(a.length,4);
  for(const [i,line] of a.entries()){
    const outer=i===0||i===3;
    close(line.x,(i<2?-1:1)*(d+(outer?j:-j))/2);
    close(line.y,(1+(outer?-j:j)/d)/2);
  }
}
for(let n=2;n<=7;n++){
  const offsets=Array.from({length:n},(_,i)=>-10+5*i+Math.sin(i*2));
  const links=offsets.slice(1).map((_,i)=>[i,i+1,i+1.2]);
  const a=spinTransitions(offsets,links),b=spinTransitions(offsets.slice().reverse(),links.map(([i,j,v])=>[n-1-i,n-1-j,v]));
  close(sum(a),n);
  close(a.reduce((s,p)=>s+p.x*p.y,0),offsets.reduce((s,v)=>s+v,0));
  assert.equal(a.length,b.length);a.forEach((p,i)=>{close(p.x,b[i].x);close(p.y,b[i].y);});
}
function predict(smiles,key='1H',mode='first',mhz=400,fixture=false){
  const g=graph(smiles);
  const base=predictSites(g,models[key]);
  const rows=base.map((p,i)=>({...p,delta:fixture?8-.2*i:p.delta,reference:fixture?7-.4*i:p.delta==null?null:p.delta+i*.01}));
  const before=JSON.stringify(rows);
  const result=simulateSignals(g,rows,key,mhz,mode,true);
  assert.equal(JSON.stringify(rows),before);
  for(const lines of [result.primary,result.secondary]){
    if(!lines.length)continue;
    close(sum(lines),rows.reduce((s,p)=>s+(p.delta==null?0:p.weight),0));
    assert(lines.every(l=>Number.isFinite(l.x)&&l.y>0&&result.sites[l.index]));
  }
  return result;
}
const ester=predict('CC(=O)OCC');
assert.deepEqual(ester.sites.map(p=>p.pattern),['q','','t']);
assert.equal(ester.primary.length,8);
for(const mhz of [60,400,800]){
  const lines=predict('CC(=O)OCC','1H','first',mhz).primary;
  const q=lines.filter(a=>a.index===0),t=lines.filter(a=>a.index===2);
  assert.deepEqual(q.map(a=>a.y),[.25,.75,.75,.25]);assert.deepEqual(t.map(a=>a.y),[.75,1.5,.75]);
  close((q[1].x-q[0].x)*mhz,7.1);
}
for(const [s,hz] of [['CCc1ccccc1',7.5],['CCN',7.2],['CCS',7.4],['CC(C)O',6.8],
  ['CC(O)C#N',6.9],['NCCO',7],['Cl/C=C/Br',15.9],['Cl/C=C\\Br',12.2],['[H]/C(Cl)=C/Br',12.2]]){
  const r=predict(s,'1H','first',400,true);
  assert(r.sites.some(p=>p.couplings.some(g=>g.hz===hz)),s);
}
for(const s of ['CCO','CC(=O)OCC','CCOC(=O)OCC','CC(C)O','Oc1ccc(Br)cc1','Nc1ccc(C)cc1Cl']){
  const r=predict(s,'1H','spin',110,true);
  assert(r.exact>=2,s);
  assert.notDeepEqual(r.primary,r.secondary);
}
for(const s of ['C=CCl','ClC=CBr','C1CCCCC1','Fc1ccccc1','O','C','CC#N','CCCCC','c1ccccc1','[2H]C([2H])([2H])CCl']){
  assert.equal(predict(s,'1H','spin',400,true).split,0,s);
}
for(const [s,label,m] of [['Fc1ccccc1','246.7','d'],['FC(F)(F)c1ccccc1','272.0','q'],['FC(F)c1ccccc1','238.5','t']]){
  const r=predict(s,'13C','first',101,true);
  assert(r.sites.some(p=>p.pattern===m&&couplingLabel(p)===label),s);
  if(s[1]==='c')assert.deepEqual(r.sites.map(p=>p.couplings[0].hz).sort((x,y)=>x-y),[3,7.1,21.4,246.7]);
}
assert.equal(predict('Fc1ccc(F)cc1','13C','first',100,true).split,0);
console.log('AB analytical intensities, invariance, 2–7 spins, area, 1H, 13C{1H}, 2 traces & negative cases OK');
