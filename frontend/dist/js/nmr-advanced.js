import {alkeneSiteClasses,nmrSiteGraph} from './nmr-site-classes.js';
import {symbolOf} from './elements.js';
import {readModel,evaluateShift,predictSites} from './nmr.js';
import {prepareEnvironment,environment} from './nmr-environment.js';
import {spatialFeatures} from './nmr-spatial.js';
import {supportsNMR,validSite} from './nmr-features.js';
import {inSolvent,compareSites} from './nmr-solvents.js';

const cache=new Map();
export function loadEstimate(key,method){
  if(!['1H','13C'].includes(key)||!['environment','spatial'].includes(method))throw Error();
  const file=method+'-'+key;
  if(!cache.has(file))cache.set(file,readModel(file).catch(e=>{cache.delete(file);throw e;}));
  return cache.get(file);
}
export const siteKey=r=>r.indices[0]+(r.part||'');
const order=(a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity)||a.indices[0]-b.indices[0];
export function neighbourhoodBand(n,near){
  const cat=n.z!==6?0:n.ar?1:n.hyb===1?2:n.hyb===2?3:n.h===3?4:n.h===2?5:n.h===1?6:7;
  return cat*2+Number(near);
}
const average=a=>a.reduce((s,v)=>s+v,0)/a.length;
function assign(model,n,x,spatial){
  const {key}=model,proton=key==='1H',count=model.reference[x.coarse]||0;
  const band=neighbourhoodBand(n,!!model.familiar[x.fine]);
  const h=n.h-n.hD;
  const label=symbolOf(n.z)+(h>0?'H'+(h>1?String(h).replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]):''):'');
  const profile=model.profiles.fine[x.fine]||model.profiles.coarse[x.coarse]||null;
  const [samples,radius,error]=(spatial?.model||model).intervals[band];
  const result={label,key,indices:[],ids:[],weight:0,count,band,exchange:proton&&n.z!==6,delta:null,
    error:count>=5?error:null,profile,near:!!model.profiles.fine[x.fine],samples,radius};
  if(count>=5){
    result.delta=evaluateShift(model,x.values);
    if(proton&&x.stereo&&h===2){
      const gap=evaluateShift({width:model.width,trees:model.gapTrees},x.values);
      if(gap>0&&gap<3){result.gap=gap;result.geminal=x.stereo;}
    }
  }
  return result;
}

export function advancedSites(g,model,spatial=null){
  if(!supportsNMR(g)||!['1H','13C'].includes(model.key))return null;
  prepareEnvironment(g);
  g=nmrSiteGraph(g);
  const groups=new Map(),key=model.key,sides=alkeneSiteClasses(g);
  if(spatial&&(!spatial.map||!spatial.model?.mix||spatial.model.key!==key))return null;
  for(const a of g.nodes){
    if(!validSite(a,key))continue;
    const x=environment(g,a.index);
    const id=[a.rank??a.index,a.iso,a.hD,sides[a.index],...x.values].join('/');
    if(!groups.has(id))groups.set(id,assign(model,a,x,spatial));
    const r=groups.get(id);
    r.indices.push(a.index);r.ids.push(a.id);r.weight+=key==='1H'?a.h-a.hD:1;
    if(spatial&&Number.isFinite(r.delta)){
      const {map,model:extra}=spatial;
      const value=v=>{
        const extension=spatialFeatures(g,a.index,key,map,x.distances,v);
        const z=new Uint8Array(x.values.length+extension.length);
        z.set(x.values);z.set(extension,x.values.length);
        return (1-extra.mix)*r.delta+extra.mix*evaluateShift(extra,z);
      };
      r.estimates??=Array.from({length:map.views.length+1},()=>[]);
      r.estimates.forEach((arr,j)=>arr.push(value(j-1)));
    }
  }
  for(const r of groups.values())if(r.estimates){
    const means=r.estimates.map(average);
    r.topological=r.delta;r.delta=means[0];r.conformers=means.slice(1);
    r.weights=spatial.map.views.map(v=>v.weight);delete r.estimates;
  }
  for(const r of groups.values())r.unsolvated=r.delta;
  return [...groups.values()].sort(order);
}

// Part a is at higher δ. Do not infer pro-R/pro-S, or cis/trans from peak rank.
export function separatePairs(rows){
  return rows.flatMap(r=>{
    if(!r.geminal||!r.gap||!Number.isFinite(r.delta)||r.indices.length!==1||r.weight!==2)return [r];
    return ['a','b'].map((part,i)=>({...r,weight:1,part,centre:r.delta,
      label:r.label+(i?'ᵇ':'ᵃ'),delta:r.delta+(i?-1:1)*r.gap/2}));
  }).sort(order);
}

export function shiftEstimate(g,model,solventData,medium='',options={}){
  const base=options.base||(model.version===2?advancedSites(g,model,options.spatial):predictSites(g,model));
  if(!base)return null;
  const series=k=>{
    const adjusted=inSolvent(g,base,solventData,model.key,k);
    return options.pairs&&model.key==='1H'?separatePairs(adjusted):adjusted;
  };
  const primary=series(medium);
  return options.compare?compareSites(primary,series(options.compare)):primary;
}

// Detect connected sets of positions closer than one entered FWHM. For a
// stick spectrum use a separate readout threshold of 0.5 Hz.
export function peakOverlaps(rows,curves,mhz,width){
  if(!Number.isFinite(mhz)||mhz<=0||!Number.isFinite(width)||width<0)return [];
  const all=curves?.primary||rows.map((r,index)=>({x:r.delta,index,y:r.weight}));
  const points=all.filter(p=>Number.isFinite(p.x)&&p.y>0).sort((a,b)=>b.x-a.x);
  const limit=(width||.5)/mhz,groups=[];
  for(let i=0;i<points.length;){
    let j=i+1;
    while(j<points.length&&points[j-1].x-points[j].x<=limit+1e-10)j++;
    const subset=points.slice(i,j),indices=[...new Set(subset.map(t=>t.index))];
    if(indices.length>1)groups.push({indices,high:subset[0].x,low:subset.at(-1).x,count:subset.length});
    i=j;
  }
  return groups;
}
