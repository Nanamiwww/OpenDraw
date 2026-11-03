// Timing observation of the retained synchronous read-only legacy-name
// check. This is not a latency guarantee, desktop DPI test or new chemistry
// naming oracle. The large record is synthetic, never a user's structure.
import fs from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import * as io from '../frontend/dist/js/io.js';
import {makeSrc,nameStale} from '../frontend/dist/js/identity.js';
await createRuntime();
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/actual125-native-salt-names.chemdoc',import.meta.url)));
const rows=[];
for(let repeat=0;repeat<3;repeat++){
 const d=Doc.fromJSON(fixture),first=[],warm=[];
 for(const t of d.texts.values()){
  const t0=performance.now(),status=nameStale(d,t);first.push({id:t.id,status,ms:performance.now()-t0});
  const t1=performance.now();for(let k=0;k<100;k++)nameStale(d,t);warm.push({id:t.id,perCallMs:(performance.now()-t1)/100});
 }
 rows.push({id:'real-old-125-'+repeat,automaticNames:d.texts.size,first,warm,maxFirstMs:Math.max(...first.map(x=>x.ms)),totalFirstMs:first.reduce((n,x)=>n+x.ms,0),maxCachedPerCallMs:Math.max(...warm.map(x=>x.perCallMs))});
}
const s='C[N+](C)(C)'+'[C@H](O)'.repeat(70)+'C.[13C-]#N',d=new Doc();io.addMolToDoc(d,io.smilesToMol(s),{});
const ids=[...d.atoms.keys()],source=makeSrc(d,ids,{via:'name',withSmiles:false});
const t=d.addText(0,0,'unrelated old automatic annotation',{gen:{lang:'en',atoms:ids,src:source,ver:5,eng:'OpenDraw 1.0.25'}});
const t0=performance.now(),status=nameStale(d,t),firstMs=performance.now()-t0,t1=performance.now();for(let i=0;i<100;i++)nameStale(d,t);
rows.push({id:'synthetic-near-limit-stereo-salt',heavyAtoms:ids.filter(id=>d.atoms.get(id).el!=='H').length,components:d.fragments().length,firstMs,status,cachedPerCallMs:(performance.now()-t1)/100});
const report={scope:'Offline Node timing only; synchronous legacy check remains non-interruptible during an individual call. Naming operations use Worker preparation instead.',rows};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));console.log(JSON.stringify(rows.map(r=>({id:r.id,maxFirstMs:r.maxFirstMs,totalFirstMs:r.totalFirstMs,firstMs:r.firstMs,cachedPerCallMs:r.cachedPerCallMs,heavyAtoms:r.heavyAtoms,status:r.status}))));
