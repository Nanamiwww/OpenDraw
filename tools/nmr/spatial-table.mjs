// Extra conformer descriptors from the pinned local engine. Raw training
// records remain covered by the nmrshiftdb2 Database License.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {moleculeGraph} from '../../frontend/dist/js/research-graph.js';
import {prepareEnvironment,environment} from '../../frontend/dist/js/nmr-environment.js';
import {prepareSpatial,spatialFeatures,spatialWidth} from '../../frontend/dist/js/nmr-spatial.js';
const [folder,parts='6']=process.argv.slice(2);
const read=name=>fs.readFileSync(path.join(folder,name),'utf8').trimEnd().split('\n');
const rd=await createRequire(import.meta.url)('../../frontend/dist/lib/RDKit_minimal.js')();
const sources=new Map(read('scaffolds.jsonl').map(l=>JSON.parse(l)).map(r=>[r.index,r]));
const buffer={},needed=new Map(),seen=new Set(),counts={};
for(const k of ['1H','13C']){
  const lines=read(k+'.tsv');
  buffer[k]=Buffer.alloc(lines.length*spatialWidth);
  counts[k]=[0,0,0,0];
  for(const [line,t] of lines.entries()){
    const s=t.split('\t');
    const i=+s[3];
    if(!needed.has(i))needed.set(i,[]);
    needed.get(i).push({k,id:+s[4],line});
  }
}
for(let i=0;i<Number(parts);i++){
  for(const line of read('conformers-'+parts+'-'+i+'.jsonl')){
    const r=JSON.parse(line),s=sources.get(r.index);
    if(seen.has(r.index)||!s?.geometry)throw Error('Duplicate or extra entry');
    seen.add(r.index);
    if(r.error||!needed.has(r.index))continue;
    if(s.smiles!==r.smiles||r.unassigned||r.engine!=='2026.09.3')throw Error('Wrong compound or library');
    const m=rd.get_mol(r.smiles,JSON.stringify({removeHs:false}));
    if(!m?.is_valid()){m?.delete();continue;}
    try{
      const g=prepareEnvironment(moleculeGraph(m));
      const order=g.nodes.map(a=>a.index);
      const geometry=prepareSpatial(g,r,order);
      if(!geometry)continue;
      if(order.length!==s.atoms.length)throw Error('Atom count mismatch');
      for(const {k,id,line} of needed.get(r.index)){
        const j=s.atoms.indexOf(id);
        if(j<0||k==='1H'&&!g.nodes[j].h||k==='13C'&&g.nodes[j].z!==6)continue;
        const info=environment(g,j),x=spatialFeatures(g,j,k,geometry,info.distances);
        buffer[k].set(x,line*spatialWidth);
        counts[k][s.split]++;
      }
    }finally{m.delete();}
  }
  console.log('part',i,seen.size);
}
if(seen.size!==[...sources.values()].filter(s=>s.geometry).length)throw Error('Incomplete geometry set');
for(const k of ['1H','13C'])fs.writeFileSync(path.join(folder,k+'-space.bin'),buffer[k]);
console.log('spatial',spatialWidth,JSON.stringify(counts));
