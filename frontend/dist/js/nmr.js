// 2D site estimates, not spin simulations. No J values, stereochemical
// assignment. The independently loaded solvent model is applied afterwards.
import { prepareFeatures, features, supportsNMR, validSite, nuclei } from './nmr-features.js';
import { alkeneSiteClasses, nmrSiteGraph } from './nmr-site-classes.js';
import { symbolOf } from './elements.js';

const models=new Map();
export const NMR_NOTICE='Contains information from nmrshiftdb2 (www.nmrshiftdb.org), which is made available here under the nmrshiftdb2 Database License.';
export const NMR_LICENSE='https://svn.code.sf.net/p/nmrshiftdb2/code/trunk/snapshots/nmrshiftdb2datalicense.txt';
export const nucleusLabels={'1H':'¹H','13C':'¹³C','19F':'¹⁹F','31P':'³¹P'};
export async function readModel(key) {
  const variant=/^(environment|spatial)-(1H|13C)$/.exec(key);
  if(!Object.hasOwn(nuclei,key)&&key!=='reference'&&key!=='solvents'&&!variant)throw Error();
  const res=await fetch(new URL('../nmr/'+key+'.json.gz',import.meta.url));
  if(!res.ok) throw Error();
  const bytes=new Uint8Array(await res.arrayBuffer());
  const input=bytes[0]===31 && bytes[1]===139 ?
    new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))) : new Response(bytes);
  const model=await input.json();
  if ((key==='reference'||key==='solvents')&&model.version===1&&model.models)return model;
  if(variant&&model.version===2&&model.key===variant[2]&&model.trees?.length&&model.intervals&&
     (variant[1]==='spatial'?model.width===938&&model.mix>0&&model.mix<=1:
       model.width===853&&model.profiles&&model.reference&&model.familiar&&(model.key==='13C'||model.gapTrees?.length)))return model;
  if (model.key!==key || model.version!==1 || !model.trees?.length || model.width!==335) throw Error();
  return model;
}
export function loadNMR(key) {
  if (!Object.hasOwn(nuclei,key)) throw Error();
  if (!models.has(key)) models.set(key,readModel(key).catch(e=>{models.delete(key);throw e;}));
  return models.get(key);
}
export function evaluateShift(model,values) {
  if(values.length!==model.width)throw Error('Unexpected model input size');
  let total=0;
  for (let n of model.trees) {
    while (Array.isArray(n)) n=values[n[0]]<=n[1]?n[2]:n[3];
    total+=n;
  }
  return total;
}

export function predictSites(g,model) {
  if(!supportsNMR(g))return null;
  prepareFeatures(g);
  g=nmrSiteGraph(g);
  const key=model.key, groups=new Map(),sides=alkeneSiteClasses(g);
  const proton=key==='1H';
  for(const a of g.nodes) {
    if (!validSite(a,key)) continue;
    const {values,coarse,fine}=features(g,a.index);
    const count=model.reference[coarse]||0;
    // Constitutional ranks alone need not imply equivalence. Require an
    // identical descriptor vector too. Never merge just because shifts agree.
    const groupKey=[a.rank??a.index,a.z,a.iso,a.hD,sides[a.index],...values].join('/');
    if (!groups.has(groupKey)) {
      const exchange=proton && a.z!==6;
      const band=exchange?2:model.familiar[fine]?1:0;
      const stats=model.stats.bands[band];
      const supported=count>=5;
      const delta=supported?evaluateShift(model,values):null;
      const h=a.h-a.hD;
      const label=symbolOf(a.z)+(h>0?'H'+(h>1?String(h).replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]):''):'');
      groups.set(groupKey,{label,key,indices:[],ids:[],count,weight:0,delta,band,exchange,
        error:supported && stats && stats.sites>=25?stats.mae:null});
    }
    const row=groups.get(groupKey);
    row.indices.push(a.index);row.ids.push(a.id);
    row.weight+=proton?a.h-a.hD:1;
  }
  return [...groups.values()].sort((a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity)||a.indices[0]-b.indices[0]);
}

// Through-bond guides: these are potential correlations from connectivity,
// without assertions about intensity, transfer efficiency or observability.
export function correlations(g,hRows,cRows,kind) {
  const sites=rows=>{
    const map=new Map();
    for(const r of rows)if(Number.isFinite(r.delta))for(const i of r.indices){
      if(!map.has(i))map.set(i,[]);
      map.get(i).push(r);
    }
    return map;
  };
  const h=sites(hRows), y=kind==='COSY'?h:sites(cRows), pairs=new Map();
  for(const [start,rows] of h)for(const src of rows){
    const seen=new Set([start]);
    let wave=[start];
    for(let d=0;d<=(kind==='HMBC'?2:kind==='COSY'?1:0);d++){
      const next=[];
      for(const i of wave){
        for(const other of y.get(i)||[]){
          const sameAtom=kind==='COSY'&&d===0&&src.part&&other.part;
          if(src!==other&&(kind==='HSQC'?d===0:d>0||sameAtom)){
            const id=src.indices[0]+(src.part||'')+'-'+other.indices[0]+(other.part||'');
            if(!pairs.has(id))pairs.set(id,{x:src.delta,y:other.delta,ids:[...new Set([...src.ids,...other.ids])],bonds:new Set()});
            pairs.get(id).bonds.add(kind==='COSY'?d+2:d+1);
          }
        }
        for(const b of g.nodes[i].nb)if(!seen.has(b.to)){seen.add(b.to);next.push(b.to);}
      }
      wave=next;
    }
  }
  return [...pairs.values()];
}
