// Multiplet inference is independent of the site shift model. Unsupported
// local spin systems remain centres, never assigned an invented singlet.
import {geminalStats} from './nmr-geminal.js';
import {couplingStats} from './nmr-couplings.js';
import {binomial,spinTransitions,mergeLines} from './spin-system.js';
import {symbolOf} from './elements.js';

export const couplingSource='Wang & Zhu, NMRexp, https://doi.org/10.5281/zenodo.17296666 (CC BY 4.0) — |J| estimates';
const populated=a=>a.z===6 && a.h>a.hD;
const known=a=>!a.rad&&!a.q&&!a.iso&&!a.hD;
const ar6=(g,i)=>g.nodes[i].rings.map(k=>g.rings[k]).filter(r=>r.length===6&&r.every(j=>g.nodes[j].ar&&g.nodes[j].z===6));
function distance(r,i,j){
  const d=Math.abs(r.indexOf(i)-r.indexOf(j));
  return Math.min(d,6-d);
}
const multiplicities=['','d','t','q','quint','sext','sept'];
const records=(counts)=>[...counts].map(([hz,n])=>({hz,n})).sort((a,b)=>b.hz-a.hz);
const signature=groups=>groups.map(x=>x.hz+':'+x.n).join('/');
function describe(groups){
  return groups.map(g=>multiplicities[g.n]||'m').join('');
}

function protonPairs(g,sites,byAtom){
  const {nodes,edges}=g;
  const active=nodes.filter(populated),bad=new Set(),pairs=new Map();
  const vic=a=>a.nb.map(e=>nodes[e.to]).filter(populated);
  const tie=(a,b,code)=>{
    const i=a.index,j=b.index;
    if(!couplingStats[code]){bad.add(i);bad.add(j);return;}
    pairs.set(Math.min(i,j)+'-'+Math.max(i,j),[i,j,code]);
  };
  const biased=new Set();
  for(const a of nodes){
    if(a.z===9||a.z===15||a.iso||a.hD||a.q||a.rad){
      biased.add(a.index);
      for(const e of a.nb){
        biased.add(e.to);
        for(const f of nodes[e.to].nb)biased.add(f.to);
      }
    }
  }
  for(const a of active){
    if(!known(a)||biased.has(a.index)||sites[byAtom[a.index]]?.part||!Number.isFinite(sites[byAtom[a.index]]?.delta))bad.add(a.index);
    if(a.ar){
      const rings=ar6(g,a.index).filter(r=>r.every(j=>nodes[j].rings.length===1&&
        !nodes[j].nb.some(e=>[9,15].includes(nodes[e.to].z))));
      if(!rings.length){bad.add(a.index);continue;}
      for(const r of rings)for(const j of r){
        if(j<=a.index||!populated(nodes[j]))continue;
        const d=distance(r,a.index,j);
        if(d===1||d===2)tie(a,nodes[j],d===1?'ortho':'meta');
      }
    }
  }
  for(const e of edges){
    let a=nodes[e.u],b=nodes[e.v];
    if(!populated(a)||!populated(b)||e.o===1.5)continue;
    if(e.o===2&&a.h===1&&b.h===1&&vic(a).length===1&&vic(b).length===1&&
      !a.minRing&&!b.minRing&&['trans','cis'].includes(e.stereo)&&e.stereoAtoms.length===2){
      const flip=e.stereoAtoms.filter(i=>nodes[i]?.z===1).length===1;
      tie(a,b,flip?(e.stereo==='cis'?'trans':'cis'):e.stereo);
      continue;
    }
    if(a.h<b.h)[a,b]=[b,a];
    let code='';
    if(e.o===1&&a.hyb===3&&b.hyb===3&&!a.minRing&&!b.minRing){
      if(a.h===3&&b.h===2&&vic(b).length===1){
        const other=b.nb.find(e=>e.to!==a.index);
        if(other)code='ethyl'+nodes[other.to].z;
      }else if(a.h===3&&b.h===1){
        const ns=vic(b);
        if(ns.length===2&&ns.every(c=>c.h===3))code='isopropyl';
        else if(ns.length===1)code='methylCH';
      }else if(a.h===2&&b.h===2&&vic(a).length===1&&vic(b).length===1)code='methylene';
    }
    tie(a,b,code);
  }
  return {pairs:[...pairs.values()],bad};
}

// 13C{1H} coupled to one group of equivalent fluorines. All listed
// couplings are determined by the local carbon graph, not the shift rank.
function carbonGroups(g){
  const {nodes}=g,groups=new Map();
  const fs=nodes.filter(a=>a.z===9);
  if(!fs.length||fs.length>3||nodes.some(a=>a.z===15||!known(a))||
    fs.some(f=>f.nb.length!==1||f.nb[0].to!==fs[0].nb[0].to))return groups;
  const c=nodes[fs[0].nb[0].to];
  if(c.z!==6)return groups;
  const add=(i,key)=>{
    if(couplingStats[key])groups.set(i,[{hz:couplingStats[key].hz,n:fs.length}]);
  };
  if(c.ar){
    add(c.index,'arylF');
    const r=ar6(g,c.index).find(r=>r.every(j=>nodes[j].rings.length===1));
    if(r)for(const i of r)if(i!==c.index)add(i,['','orthoCF','metaCF','paraCF'][distance(r,c.index,i)]);
  }else if(c.hyb===3){
    const other=c.nb.map(e=>nodes[e.to]).filter(n=>n.z!==9);
    const env=other.map(n=>n.z!==6?symbolOf(n.z):n.ar?'Ar':n.hyb===3?'C':'pi').sort().join('');
    add(c.index,'CF'+fs.length+'_'+c.h+env);
    if(fs.length===3&&other.length===1&&other[0].z===6)add(other[0].index,'nearCF3_'+env);
  }
  return groups;
}

function infer(g,sites,key){
  const byAtom=[];
  sites.forEach((s,i)=>s.indices.forEach(k=>byAtom[k]=i));
  const {nodes}=g;
  const around=nodes.map(()=>[]),groups=[];
  let bad=new Set(),carbon=new Map();
  if(key==='1H'){
    const protons=protonPairs(g,sites,byAtom);
    bad=protons.bad;
    for(const [i,j,code] of protons.pairs){
      const hz=couplingStats[code].hz;
      around[i].push({j,hz});around[j].push({j:i,hz});
    }
  }else if(key==='13C')carbon=carbonGroups(g);
  const component=[],visited=new Set();
  for(const start of nodes){
    if(!around[start.index].length||visited.has(start.index))continue;
    const ids=[start.index];
    visited.add(start.index);
    for(const i of ids)for(const {j} of around[i]){
      if(!visited.has(j)){visited.add(j);ids.push(j);}
    }
    if(ids.some(i=>bad.has(i)||byAtom[i]==null)){
      ids.forEach(i=>bad.add(i));
      continue;
    }
    component.push(ids);
  }
  function at(i){
    if(key==='13C')return carbon.get(i)||[];
    if(bad.has(i))return [];
    const counts=new Map();
    for(const {j,hz} of around[i]){
      if(byAtom[i]===byAtom[j])continue;
      counts.set(hz,(counts.get(hz)||0)+nodes[j].h);
    }
    return records(counts);
  }
  sites.forEach((s,i)=>{
    const all=s.indices.map(at);
    groups[i]=all.length&&all.every(v=>signature(v)===signature(all[0]))?all[0]:[];
  });
  return {component,groups,byAtom,around};
}

function firstOrder(sites,mhz,field){
  const out=[];
  sites.forEach((s,i)=>{
    if(!Number.isFinite(s[field]))return;
    let lines=[{x:s[field],y:s.weight}];
    for(const {hz,n} of s.couplings)lines=binomial(lines,hz,n,mhz);
    for(const line of mergeLines(lines,1e-9))out.push({...line,index:i});
  });
  return out;
}

function solve(g,sites,ids,{byAtom,around},mhz,field){
  const shifts=[],links=[],starts=[];
  const rows=[...new Set(ids.map(i=>byAtom[i]))];
  if(rows.length<2||rows.some(i=>!Number.isFinite(sites[i][field])))return null;
  for(const i of ids){
    starts[i]=shifts.length;
    for(let h=0;h<g.nodes[i].h;h++)shifts.push(sites[byAtom[i]][field]*mhz);
  }
  if(shifts.length>7)return null;
  for(const i of ids)for(const {j,hz} of around[i])if(j>i){
    for(let p=0;p<g.nodes[i].h;p++)for(let q=0;q<g.nodes[j].h;q++){
      links.push([starts[i]+p,starts[j]+q,hz]);
    }
  }
  // Suppress extremely weak transitions so numerical satellites never
  // determine the displayed spectral window. Preserve total intensity.
  const peaks=spinTransitions(shifts,links).filter(p=>p.y>=.0001);
  const norm=shifts.length/peaks.reduce((a,p)=>a+p.y,0);
  return peaks.map(p=>{
    const x=p.x/mhz;
    // Nearest chemical shift is a navigation aid only. A transition of
    // a mixed system has no unique site assignment.
    const index=rows.reduce((a,i)=>Math.abs(x-sites[a][field])<=Math.abs(x-sites[i][field])?a:i);
    return {x,y:p.y*norm,index,mixed:rows};
  });
}

// A non-equivalent CH2 contributes two one-proton rows at one atom.
// Do not let the ordinary group model count both hydrogens again.
function separated(g,sites){
  const components=[];
  const vic=a=>a.nb.map(e=>g.nodes[e.to]).filter(populated);
  const allowed=a=>known(a)&&!a.nb.some(e=>[9,15].includes(g.nodes[e.to].z));
  for(const [i,one] of sites.entries()){
    if(one.part!=='a'||!Number.isFinite(one.delta))continue;
    const n=g.nodes[one.indices[0]],other=vic(n);
    if(!allowed(n)||other.length>1)continue;
    const j=sites.findIndex(b=>b.part==='b'&&b.indices[0]===n.index);
    if(j<0||!Number.isFinite(sites[j].delta))continue;
    const list=[i,j],vinyl=one.geminal==='vinyl';
    let code=vinyl?'vinyl':'chiral';
    if(other.length){
      const x=other[0];
      if(x.h!==1||!allowed(x)||vic(x).length!==1||(!vinyl&&!x.cip))continue;
      const k=sites.findIndex(t=>t.indices.length===1&&t.indices[0]===x.index&&t.weight===1);
      if(k<0||!Number.isFinite(sites[k].delta))continue;
      list.push(k);
    }else{
      if(vinyl)continue;
      code='isolated';
    }
    const links=[[0,1,(vinyl?1:-1)*geminalStats[code+'2'].hz]];
    if(list.length===3)links.push([0,2,geminalStats[code+'3a'].hz],[1,2,geminalStats[code+'3b'].hz]);
    for(const [n,t] of list.entries()){
      const couplings=links.filter(([a,b])=>n===a||n===b).map(([,,j])=>({hz:Math.abs(j),n:1})).sort((a,b)=>b.hz-a.hz);
      Object.assign(sites[t],{couplings,pattern:describe(couplings),spinClass:list.length===2?'AB':'ABX'});
    }
    components.push({list,links});
  }
  return components;
}
function pairSpectrum({list,links},sites,mhz,field){
  if(!list.every(i=>Number.isFinite(sites[i][field])))return;
  const shifts=list.map(i=>sites[i][field]*mhz);
  const lines=spinTransitions(shifts,links).filter(p=>p.y>=.0001);
  const scale=list.length/lines.reduce((n,p)=>n+p.y,0);
  return lines.map(p=>{
    const x=p.x/mhz,index=list.reduce((a,b)=>Math.abs(x-sites[a][field])<=Math.abs(x-sites[b][field])?a:b);
    return {x,y:p.y*scale,index,mixed:list};
  });
}

export function simulateSignals(g,rows,key,mhz,mode,overlay=false){
  if(!['1H','13C'].includes(key)||!['first','spin'].includes(mode)||!(mhz>=1&&mhz<=2000))return null;
  const input=infer(g,rows,key);
  const sites=rows.map((s,i)=>{
    const couplings=Number.isFinite(s.delta)?input.groups[i]:[];
    return {...s,couplings,pattern:describe(couplings)};
  });
  const pairs=key==='1H'?separated(g,sites):[];
  if(key==='1H')for(const atoms of input.component){
    const group=[...new Set(atoms.map(i=>input.byAtom[i]))];
    if(group.length!==2||group.some(i=>sites[i].weight!==2||!sites[i].couplings.length||
      sites[i].indices.some(id=>!atoms.includes(id))))continue;
    // Distinguish chemically equivalent pairs from magnetic equivalence:
    // all four cross couplings have to be equal in the A2B2 approximation.
    const [a,b]=group.map(i=>sites[i].indices),links=new Set();
    for(const i of a)for(const j of b)links.add(input.around[i].find(cell=>cell.j===j)?.hz??0);
    for(const i of group)sites[i].spinClass=links.size===1?'A₂B₂':'AA′BB′';
  }
  const first=firstOrder(sites,mhz,'delta');
  const reference=overlay?firstOrder(sites,mhz,'reference'):[];
  const covered=new Set(),exact=[],second=[];
  if(mode==='spin'&&key==='1H'){
    for(const component of pairs){
      const a=pairSpectrum(component,sites,mhz,'delta');
      const b=overlay?pairSpectrum(component,sites,mhz,'reference'):[];
      if(!a||!b||exact.length+a.length>1000||second.length+b.length>1000)continue;
      component.list.forEach(i=>{covered.add(i);sites[i].mixed=true;sites[i].pattern='m';});
      exact.push(...a);second.push(...b);
    }
    const seen=new Set();
    for(const ids of input.component){
      // Equivalent sites can span separate, symmetry-related spin systems.
      // Solve all of those together or leave their entire site first-order.
      if(seen.has(ids))continue;
      const batch=[ids],indices=new Set(ids.map(i=>input.byAtom[i]));
      seen.add(ids);
      for(let n=0;n<batch.length;n++)for(const other of input.component){
        if(!seen.has(other)&&other.some(j=>indices.has(input.byAtom[j]))){
          other.forEach(j=>indices.add(input.byAtom[j]));seen.add(other);batch.push(other);
        }
      }
      if([...indices].some(i=>!sites[i].couplings.length||
        sites[i].indices.some(k=>!batch.some(b=>b.includes(k)))))continue;
      if([...indices].reduce((sum,i)=>sum+sites[i].weight,0)>128)continue;
      const main=[],ref=[];
      let ok=true;
      for(const b of batch){
        try{
          const a=solve(g,sites,b,input,mhz,'delta');
          const r=overlay?solve(g,sites,b,input,mhz,'reference'):[];
          if(!a||!r){ok=false;break;}
          main.push(...a);ref.push(...r);
        }catch{ok=false;break;}
      }
      if(!ok||exact.length+main.length>1000||second.length+ref.length>1000)continue;
      for(const i of indices){
        const counts=new Map();
        for(const {j,hz} of input.around[sites[i].indices[0]])counts.set(hz,(counts.get(hz)||0)+g.nodes[j].h);
        covered.add(i);sites[i].mixed=true;sites[i].pattern='m';sites[i].couplings=records(counts);
      }
      exact.push(...main);second.push(...ref);
    }
  }
  const kept=p=>!covered.has(p.index);
  return {sites,primary:first.filter(kept).concat(exact),secondary:reference.filter(kept).concat(second),
    split:sites.filter(s=>s.couplings.length).length,exact:covered.size};
}

export function couplingLabel(site){
  return site.couplings?.map(({hz})=>hz.toFixed(1)).join(', ')||'';
}
