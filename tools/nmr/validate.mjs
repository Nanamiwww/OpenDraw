// Independently recompute held-out metrics with the real JavaScript scorer.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {evaluateShift} from '../../frontend/dist/js/nmr.js';
const src=process.argv[2];
if(!src)throw Error('Pass the directory produced by features.mjs');
for (const k of ['1H','13C','19F','31P']) {
  const model=JSON.parse(gunzipSync(fs.readFileSync('frontend/dist/nmr/'+k+'.json.gz')));
  const data=fs.readFileSync(path.join(src,k+'.bin'));
  const labels=fs.readFileSync(path.join(src,k+'.tsv'),'utf8').trim().split('\n');
  assert.equal(labels.length*model.width,data.length);
  const scores=fs.readFileSync(path.join(src,k+'-pred.npy'));
  const offset=scores.length-labels.length*8;
  assert(offset>=0 && offset<4096);
  let max=0;
  const ids=new Set(),errors=[],trained=new Set();
  for(const [i,row] of labels.entries()){
    const [fold,id,y,env]=row.split('\t');
    if (fold!=='9'){trained.add(id);continue;}
    const pred=evaluateShift(model,data.subarray(i*model.width,(i+1)*model.width));
    max=Math.max(max,Math.abs(pred-scores.readDoubleLE(offset+i*8)));
    if(!model.reference[env])continue;
    errors.push(Math.abs(y-pred));ids.add(id);
  }
  const mae=errors.reduce((a,b)=>a+b,0)/errors.length;
  const held=model.stats.covered;
  assert(![...ids].some(id=>trained.has(id)));
  console.log({k,mae,n:errors.length,groups:ids.size,max});
  assert(max<0.00002);
  assert.equal(held.sites,errors.length);assert.equal(model.stats.testGroups,ids.size);
  assert(Math.abs(held.mae-mae)<0.00002);
}
