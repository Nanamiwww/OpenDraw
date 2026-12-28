// Run the actual shipping JS trees, including the compact leaf values and
// interval labels. Input is the locked feature table, held apart by scaffold.
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {evaluateShift} from '../../frontend/dist/js/nmr.js';
import {neighbourhoodBand} from '../../frontend/dist/js/nmr-advanced.js';
const folder=process.argv[2], get=p=>fs.readFileSync(path.join(folder,p));
assert.equal(createHash('sha256').update(get('scaffolds.jsonl')).digest('hex'),
  '873966d63d442f4a859429a3de3434d73e3d83499e147ecf0674d662fa09e438');
const sum=a=>a.reduce((s,v)=>s+v,0),near=(x,y)=>assert.ok(Math.abs(x-y)<.00005,x+' != '+y);
function metrics(label,data,s,r){
  const mae=sum(data)/data.length;
  assert.equal(data.length,s.sites);
  const z=data.sort((a,b)=>a-b);
  const at=p=>{
    const t=p*(z.length-1),i=Math.floor(t);
    return z[i]+(z[Math.ceil(t)]-z[i])*(t-i);
  };
  near(s.mae,mae);near(s.median,at(.5));near(s.p80,at(.8));near(s.p95,at(.95));
  console.log(label,JSON.stringify({sites:data.length,mae,p95:at(.95),coverage90:r!=null?r/data.length:undefined}));
}
function validate(k){
  function load(name){
    const b=fs.readFileSync(new URL('../../frontend/dist/nmr/'+name+'-'+k+'.json.gz',import.meta.url));
    return JSON.parse(gunzipSync(b));
  }
  const env=load('environment'),space=load('spatial');
  const lines=get(k+'.tsv').toString().trimEnd().split('\n');
  const values=get(k+'.bin'),geo=get(k+'-space.bin');
  assert.equal(values.length,lines.length*853);assert.equal(geo.length,lines.length*85);
  const errs=[],common=[],spatial=[],gap={vinyl:[],chiral:[]};
  let good=0,inside=0,total=0;
  const fold=new Map();
  for(const [i,line] of lines.entries()){
    const [part,molecule,scaffold,,,target,coarse,fine,,pair,diff]=line.split('\t');
    for(const id of [molecule,scaffold]){
      if(fold.has(id))assert.equal(fold.get(id),part);
      fold.set(id,part);
    }
    if(part!=='3')continue;
    total++;
    if(!(env.reference[coarse]>=5))continue;
    const x=values.subarray(i*853,(i+1)*853);
    const band=neighbourhoodBand({z:x[0],hyb:x[1],h:x[2],ar:x[335+7]},!!env.familiar[fine]);
    const e=evaluateShift(env,x),d=Math.abs(+target-e);
    errs.push(d);
    good+=Number(d<=env.intervals[band][1]);
    if(diff&&pair&&k==='1H')gap[pair].push(Math.abs(+diff-evaluateShift({width:env.width,trees:env.gapTrees},x)));
    if(geo[i*85]!==1)continue;
    const s=evaluateShift(space,Buffer.concat([x,geo.subarray(i*85,(i+1)*85)]));
    const t=Math.abs(+target-((1-space.mix)*e+space.mix*s));
    common.push(d);spatial.push(t);inside+=Number(t<=space.intervals[band][1]);
  }
  assert.equal(total,env.stats.available);
  metrics(k+' environment',errs,env.stats.covered,good);
  metrics(k+' comparable',common,space.stats.topology);
  metrics(k+' spatial',spatial,space.stats.covered,inside);
  near(good/errs.length,env.stats.coverage90);near(inside/spatial.length,space.stats.coverage90);
  if(k==='1H')for(const [kind,data] of Object.entries(gap))metrics('gap '+kind,data,env.stats.gaps[kind].distance);
}
for(const k of ['1H','13C'])validate(k);
