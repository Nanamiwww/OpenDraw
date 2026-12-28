// Held-out molecules, scored by OpenDraw's actual JS pipeline. Compare
// sorted peak positions, never use a measured reference to drive inference.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
import {moleculeGraph} from '../../frontend/dist/js/research-graph.js';
import {predictSites,evaluateShift} from '../../frontend/dist/js/nmr.js';
import {inSolvent,solventAllowed} from '../../frontend/dist/js/nmr-solvents.js';
const root=process.argv[2];
const models=process.argv[3]||'frontend/dist/nmr';
const load=k=>JSON.parse(gunzipSync(fs.readFileSync(path.join(models,k+'.json.gz'))));
const weights={ref:load('reference'),diff:load('solvents')};
const model={'1H':load('1H'),'13C':load('13C')};
const rd=await createRequire(import.meta.url)('../../frontend/dist/lib/RDKit_minimal.js')();
const lines=file=>fs.readFileSync(path.join(root,file+'.jsonl'),'utf8').trim().split('\n').map(x=>JSON.parse(x));
const avg=vs=>vs.reduce((x,y)=>x+y,0)/vs.length;
for(const [k,spec] of Object.entries(weights.diff.models)){
  for(const [medium,m] of Object.entries(spec)){
    const rows=lines(k+'-'+medium);
    let max=0;
    const errors=rows.map(([x,y,z])=>{
      const pred=evaluateShift(m,x);
      max=Math.max(max,Math.abs(pred-z));
      return Math.abs(pred-y);
    });
    assert(max<.00002);assert(Math.abs(avg(errors)-m.stats.test[2].mae)<.00002);
    assert.equal(errors.length,m.stats.test[2].sites);
  }
}
const groups=new Map(),external=process.argv.includes('--external');
for(const [smiles,id,k,solvent,obs] of lines(external?'external/external':'held')){
  if(!solventAllowed(weights,k,solvent)||(!external&&solvent==='D2O'))continue;
  if(!external)assert.equal(parseInt(createHash('sha256').update(id).digest('hex').slice(0,8),16)%10,9);
  const mol=rd.get_mol(smiles),g=moleculeGraph(mol);
  assert.equal(rd.get_inchikey_for_inchi(mol.get_inchi()).slice(0,14),id);
  mol.delete();
  const base=predictSites(g,model[k]);
  if(!base?.length||base.some(a=>!Number.isFinite(a.delta)))continue;
  const compare=medium=>{
    const out=inSolvent(g,base,weights,k,medium);
    const sorted=out.flatMap(a=>Array(k==='13C'?1:a.weight).fill(a.delta)).sort((a,b)=>a-b);
    if(sorted.length!==obs.length)return null;
    return avg(sorted.map((v,i)=>Math.abs(v-obs[i])));
  };
  const scores=['','CDCl3',solvent].map(compare);
  if(scores.includes(null))continue;
  const key=k+' '+solvent;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push([id,obs.length,...scores]);
}
for(const key of [...groups.keys()].sort()){
  const rows=groups.get(key);
  const score=[2,3,4].map(i=>avg(rows.map(r=>r[i])).toFixed(5));
  const diff=rows.map(r=>r[4]-r[2]),d=avg(diff),se=Math.sqrt(avg(diff.map(v=>(v-d)**2))/(rows.length-1));
  console.log(key,new Set(rows.map(r=>r[0])).size,rows.length,rows.reduce((n,r)=>n+r[1],0),...score,(d-1.96*se).toFixed(4),(d+1.96*se).toFixed(4));
}
