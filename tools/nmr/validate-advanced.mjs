// Run against the same pinned, deduplicated NMRexp panel used by
// validate-solvents.mjs. This is a comparative regression, not a blind
// sample. Site assignments do not follow from sorted peak positions.
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
import {moleculeGraph} from '../../frontend/dist/js/research-graph.js';
import {predictSites} from '../../frontend/dist/js/nmr.js';
import {advancedSites,separatePairs} from '../../frontend/dist/js/nmr-advanced.js';
import {inSolvent,solventAllowed} from '../../frontend/dist/js/nmr-solvents.js';
const [source,folder='frontend/dist/nmr']=process.argv.slice(2);
const read=k=>JSON.parse(gunzipSync(fs.readFileSync(path.join(folder,k+'.json.gz'))));
const data={ref:read('reference'),diff:read('solvents')},models={},newModels={};
for(const k of ['1H','13C']){models[k]=read(k);newModels[k]=read('environment-'+k);}
const rd=await createRequire(import.meta.url)('../../frontend/dist/lib/RDKit_minimal.js')();
const score={},average=a=>a.reduce((s,x)=>s+x,0)/a.length;
for(const line of fs.readFileSync(source,'utf8').trimEnd().split('\n')){
  const [s,id,k,medium,observed]=JSON.parse(line);
  if(!solventAllowed(data,k,medium))continue;
  const m=rd.get_mol(s),g=moleculeGraph(m);
  if(rd.get_inchikey_for_inchi(m.get_inchi()).slice(0,14)!==id)throw Error('Mapping');
  m.delete();
  const group=k+'/'+medium;
  const stats=score[group]??={count:0,base:0,next:0,matched:0,legacy:0,estimate:0,pairs:0,plain:0};
  stats.count++;
  const compare=(sites,code,split)=>{
    if(!sites?.length||sites.some(r=>!Number.isFinite(r.delta)))return null;
    const rows=inSolvent(g,sites,data,k,code);
    const v=(split?separatePairs(rows):rows).flatMap(a=>Array(k==='13C'?1:a.weight).fill(a.delta)).sort((a,b)=>a-b);
    if(v.length!==observed.length)return null;
    return average(v.map((x,i)=>Math.abs(x-observed[i])));
  };
  const a=predictSites(g,models[k]),b=advancedSites(g,newModels[k]);
  const old=compare(a,medium,false),next=compare(b,medium,false);
  if(old!=null)stats.base++;
  if(next!=null)stats.next++;
  if(old==null||next==null)continue;
  stats.matched++;stats.legacy+=old;stats.estimate+=next;
  stats.pairs+=compare(b,medium,true);stats.plain+=compare(b,'',true);
}
for(const [key,o] of Object.entries(score)){
  for(const k of ['legacy','estimate','pairs','plain'])o[k]=+(o[k]/o.matched).toFixed(6);
  console.log(key,JSON.stringify(o));
}
