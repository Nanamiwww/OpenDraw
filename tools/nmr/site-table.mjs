// Derived training inputs under the nmrshiftdb2 Database License.
// The output uses the same RDKit WASM and descriptor code as the app.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {moleculeGraph} from '../../frontend/dist/js/research-graph.js';
import {supportsNMR,validSite} from '../../frontend/dist/js/nmr-features.js';
import {prepareEnvironment,environment} from '../../frontend/dist/js/nmr-environment.js';
import {tooLarge} from '../../frontend/dist/js/rdkit.js';

const [source,folder]=process.argv.slice(2),get=f=>path.join(folder,f);
const data=fs.readFileSync(source),groups=fs.readFileSync(get('scaffolds.jsonl'));
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
if(digest(data)!=='0e86688360e23c88ccf0eb82a1251315fa57ec6f5b376dc8886f3311793a0afe'||
   digest(groups)!=='873966d63d442f4a859429a3de3434d73e3d83499e147ecf0674d662fa09e438')
  throw Error('Unexpected source or partition');
const rows=groups.toString().trimEnd().split('\n').map(s=>JSON.parse(s));
const records=data.toString('latin1').replaceAll('\r','').split('$$$$\n');
const rd=await createRequire(import.meta.url)('../../frontend/dist/lib/RDKit_minimal.js')();
const median=v=>{v.sort((a,b)=>a-b);return (v[Math.floor(v.length/2)]+v[Math.floor((v.length-1)/2)])/2;};
const limits={'1H':[-2,19],'13C':[-30,260]};
const counts={width:0,records:0,ignored:0,sites:{'1H':[0,0,0,0],'13C':[0,0,0,0]},pairs:{}};
const streams=Object.fromEntries(Object.keys(limits).map(k=>[k,['.bin','.tsv'].map(ext=>fs.createWriteStream(get(k+ext)))]));
for(const r of rows){
  const record=records[r.index];
  if(!record.includes('<INChI key>\n'+r.key+'-'))throw Error('Record number mismatch');
  const block=record.slice(0,record.indexOf('M  END')+6)+'\n';
  if(tooLarge(block))continue;
  let m;
  try{
    m=rd.get_mol(block,JSON.stringify({removeHs:false}));
    if(!m?.is_valid())continue;
    const g=moleculeGraph(m);
    if(!supportsNMR(g))continue;
    prepareEnvironment(g);
    const sites=new Map(),solvents=record.match(/<Solvent>\n([^\n]+)/)?.[1]||'';
    const codes=new Map([...solvents.matchAll(/(\d+):(.+?)(?=\s\d+:|$)/g)].map(p=>[p[1],p[2].trim()]));
    for(const [,k,serial,text] of record.matchAll(/>\s*<Spectrum (1H|13C) (\d+)>\n([^\n]+)/g)){
      const local=new Map();
      for(const signal of text.split('|')){
        const [delta,,id]=signal.split(';'),v=Number(delta);
        if(!delta||!/^\d+$/.test(id)||!Number.isFinite(v)||v<limits[k][0]||v>limits[k][1])continue;
        let j=+id,n=g.nodes[j];
        if(k==='1H'&&n?.z===1&&n.iso<=1&&n.nb.length===1)j=n.nb[0].to;
        if(!validSite(g.nodes[j],k))continue;
        if(!local.has(j))local.set(j,new Set());
        local.get(j).add(v);
      }
      for(const [j,items] of local){
        const id=k+':'+j,vs=Array.from(items);
        if(!sites.has(id))sites.set(id,{k,j,values:[],gaps:[],cd:[],dmso:[]});
        const t=sites.get(id);
        t.values.push(...vs);
        const solvent=codes.get(serial)||'';
        if(/CDCl3/i.test(solvent))t.cd.push(...vs);
        if(/DMSO-d6|dimethylsulphoxide-d6/i.test(solvent))t.dmso.push(...vs);
        // Two shifts must be reported for the very same atom in one
        // spectrum. Do not pair shifts across solvents or temperatures.
        if(k==='1H'&&vs.length===2){
          const diff=Math.abs(vs[1]-vs[0]);
          if(diff>=.01&&diff<=3)t.gaps.push(diff);
        }
      }
    }
    for(const {k,j,values,gaps,cd,dmso} of sites.values()){
      const x=environment(g,j),{coarse,fine,local,stereo}=x;
      if(counts.width&&counts.width!==x.values.length)throw Error('size mismatch');
      counts.width=x.values.length;
      streams[k][0].write(x.values);
      const ctx=digest(local).slice(0,16);
      streams[k][1].write([r.split,r.key,r.group.slice(0,20),r.index,j,median(values),coarse,fine,ctx,
        stereo,gaps.length&&stereo?median(gaps):'',cd.length?median(cd):'',dmso.length?median(dmso):''].join('\t')+'\n');
      counts.sites[k][r.split]++;
      if(k==='1H'&&stereo&&gaps.length){
        counts.pairs[stereo]??=[0,0,0,0];counts.pairs[stereo][r.split]++;
      }
    }
    counts.records++;
    if(counts.records%500===0)await new Promise(done=>setImmediate(done));
    if(counts.records%5000===0)console.log(counts.records,counts.width);
  }finally{m?.delete();}
}
for(const arr of Object.values(streams))for(const s of arr)s.end();
fs.writeFileSync(get('features.json'),JSON.stringify(counts)+'\n');
console.log(JSON.stringify(counts));
