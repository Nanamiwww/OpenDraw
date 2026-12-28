// Data and derived records are under the nmrshiftdb2 Database License.
// See frontend/dist/nmr/DATABASE-LICENSE.txt. Uses OpenDraw's pinned RDKit.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { moleculeGraph } from '../../frontend/dist/js/research-graph.js';
import { nuclei,supportsNMR,prepareFeatures,features,validSite } from '../../frontend/dist/js/nmr-features.js';
import { tooLarge } from '../../frontend/dist/js/rdkit.js';

const [source,out]=process.argv.slice(2);
if (!source || !out)throw Error('Usage: node tools/nmr/features.mjs nmrshiftdb2withsignals.sd OUT');
const data=fs.readFileSync(source);
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
if (digest(data)!=='0e86688360e23c88ccf0eb82a1251315fa57ec6f5b376dc8886f3311793a0afe')
  throw Error('Expected the pinned 2026-03-15 export');
fs.mkdirSync(out,{recursive:true});
const rd=await createRequire(import.meta.url)('../../frontend/dist/lib/RDKit_minimal.js')();
const stats={records:0,used:0,ignored:0,sites:{}},handles={};
for(const k of Object.keys(nuclei)) {
  stats.sites[k]=0;
  handles[k]=[fs.createWriteStream(path.join(out,k+'.bin')),fs.createWriteStream(path.join(out,k+'.tsv')),
    fs.createWriteStream(path.join(out,k+'-solvents.tsv'))];
}
const ranges={'13C':[-30,260],'1H':[-2,19],'19F':[-320,180],'31P':[-270,420]};
const median=v=>{v.sort((a,b)=>a-b);return (v[Math.floor(v.length/2)]+v[Math.floor((v.length-1)/2)])/2;};
for(const record of data.toString('latin1').replaceAll('\r','').split('$$$$\n')){
  if(!record.includes('V2000'))continue;
  stats.records++;
  if (stats.records%5000===0)console.log(JSON.stringify(stats));
  const connectivity=record.match(/<INChI key>\n([A-Z]{14})-/)?.[1];
  if (!connectivity)continue;
  const entries=record.match(/<Solvent>\n([^\n]+)/)?.[1]||'';
  const solvents=new Map(Array.from(entries.matchAll(/(\d+):(.+?)(?=\s\d+:|$)/g),m=>[m[1],m[2].trim()]));
  const spectra=Array.from(record.matchAll(/>\s*<Spectrum (1H|13C|19F|31P) (\d+)>\n([^\n]+)/g));
  if(!spectra.length)continue;
  const block=record.slice(0,record.indexOf('M  END')+6)+'\n';
  if (!block.includes('M  END') || block.length>32768 || tooLarge(block))continue;
  let mol;
  try{
    mol=rd.get_mol(block,JSON.stringify({removeHs:false}));
    if(!mol?.is_valid())continue;
    const g=moleculeGraph(mol);
    if(!supportsNMR(g))continue;
    prepareFeatures(g);
    // In this export most 1H assignments refer to a heavy atom. Explicit
    // hydrogen references are folded onto their owner. Resolve a group of
    // diastereotopic 1H shifts to one site median rather than labelling two
    // independent targets with an identical input.
    const sites=new Map();
    for(const [,k,serial,text] of spectra)for(const signal of text.split('|')){
      const fields=signal.split(';');
      if(!fields[0] || !/^\d+$/.test(fields[2]))continue;
      const value=Number(fields[0]);
      if (!Number.isFinite(value)||value<ranges[k][0]||value>ranges[k][1])continue;
      let index=Number(fields[2]);
      const atom=g.nodes[index];
      if(k==='1H' && atom?.z===1 && atom.iso<=1 && atom.nb.length===1)index=atom.nb[0].to;
      if(!validSite(g.nodes[index],k))continue;
      const name=k+':'+index;
      if(!sites.has(name))sites.set(name,{index,k,y:[],bySolvent:new Map()});
      const site=sites.get(name);
      site.y.push(value);
      const solvent=solvents.get(serial);
      if(solvent && !/^(Unknown|Unreported)$/.test(solvent)) {
        if(!site.bySolvent.has(solvent))site.bySolvent.set(solvent,[]);
        site.bySolvent.get(solvent).push(value);
      }
    }
    if (!sites.size)continue;
    stats.used++;
    const split=parseInt(digest(connectivity).slice(0,8),16)%10;
    for(const {index,k,y,bySolvent} of sites.values()){
      const {values,coarse,fine}=features(g,index);
      stats.width=values.length;
      handles[k][0].write(values);
      handles[k][1].write([split,connectivity,median(y),coarse,fine].join('\t')+'\n');
      for(const [solvent,values] of bySolvent)
        handles[k][2].write([stats.sites[k],solvent.replaceAll('\t',' '),median(values)].join('\t')+'\n');
      stats.sites[k]++;
    }
    if(stats.records%500===0)await new Promise(done=>setImmediate(done));
  } catch(e){stats.ignored++;if(stats.ignored<=3)console.error(String(e).slice(0,130));}
  finally{mol?.delete();}
}
for(const streams of Object.values(handles))for(const stream of streams)stream.end();
console.log(JSON.stringify(stats));
fs.writeFileSync(path.join(out,'features.json'),JSON.stringify(stats)+'\n');
