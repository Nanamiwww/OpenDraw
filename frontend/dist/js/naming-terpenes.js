// Semi-systematic natural product names (CCS 2017 §8.2).
// The editor's preferred systematic name and atom numbering are unchanged.
import {terpeneParents,carbonMappings} from './natural-scaffolds.js';

const multi=['','','di','tri','tetra','penta','hexa'];
const nzh=['','','二','三','四','五','六'];
const suffixes={acid:['酸','oic acid'],al:['醛','al'],one:['酮','one'],ol:['醇','ol']};
const prefix={hydroxy:'羟基',oxo:'氧亚基'};
const pair=(a,b)=>a<b?a*100+b:b*100+a;
const byNumber=(a,b)=>a-b;
const loc=(a,b)=>b===a+1?String(a):a+'('+b+')';
const site=o=>parseInt(o);
const seq=(a,b)=>site(a)-site(b)||(a<b?-1:a>b?1:0);

function show({parent,unsat,groups,stereo}){
  const sup=Object.keys(suffixes).find(k=>groups[k].length);
  const d=unsat.length, un=unsat.map(([i,j])=>loc(i,j)).join(','), post=groups[sup]||[];
  const lead=stereo.length?'('+stereo.join(',')+')-':'';
  let en=lead,zh=lead;
  if(d>6||Object.values(groups).some(x=>x.length>6))return null;
  const mods={hydroxy:sup==='ol'?[]:groups.ol,oxo:!sup||sup==='one'||sup==='ol'?[]:[...(sup==='acid'?groups.al:[]),...groups.one].sort(byNumber)};
  for(const [k,x] of Object.entries(mods))if(x.length){
    if(x.length>6)return null;
    const n=(en===lead?'':'-')+x.join(',')+'-';
    en+=n+multi[x.length]+k;
    zh+=n+nzh[x.length]+prefix[k];
  }
  const numeral=d>1?'a':'';
  const elide=sup&&post.length===1;
  en+=parent.en+(d?numeral+'-'+un+'-'+multi[d]+'en':'an')+(elide?'':'e');
  zh+=parent.zh+(d?'-'+un+'-'+nzh[d]+'烯':'烷');
  if(sup){
    const w='-'+post.join(',')+'-';
    zh+=w+nzh[post.length]+suffixes[sup][0];
    en+=w+multi[post.length]+suffixes[sup][1];
  }
  return {zh,en};
}
const emptyGroups=()=>({acid:[],al:[],one:[],ol:[]});
function choose(a,b){
  for(let k=0;k<a.length;k++)if(a[k]!==b[k])return a[k]-b[k];
  return 0;
}

export function terpeneName(input){
  const {atoms,bonds,cip}=input;
  if(atoms.length<10||atoms.length>62||atoms.some(a=>!['H','C','O'].includes(a.el)||a.charge||a.iso||a.rad))return null;
  const c=[], adj=atoms.map(()=>[]), o=atoms.map(()=>[]), order=new Map();
  const totals=atoms.map(a=>a.h||0), hyd=[...totals];
  for(const {a,b,order:n} of bonds){
    if(n!==1&&n!==2)return null;
    totals[a]+=n;totals[b]+=n;
    for(const [i,j] of [[a,b],[b,a]]){
      const t=atoms[j].el;
      if(t==='H')hyd[i]++;
      else if(atoms[i].el!=='H'){
        if(t==='C')adj[i].push(j);
        else o[i].push(n);
      }
    }
    order.set(pair(a,b),n);
  }
  for(const [i,a] of atoms.entries()){
    if(totals[i]!==({C:4,H:1,O:2})[a.el])return null;
    if(a.el==='H'&&hyd[i])return null;
    if(a.el==='O'&&adj[i].length!==1)return null;
    if(a.el==='C'){
      c.push(i);
      if(o[i].length>1&&o[i].sort().join('')!=='12')return null;
    }
  }
  if(![10,15,20].includes(c.length))return null;
  const deg=c.map(i=>adj[i].length).sort().join('');
  const configurations=new Map(), geometries=new Map();
  for(const [i,tag] of cip?.atoms||[]){
    if(tag==='(?)')continue; // plain parent skeletons imply no configuration
    if(!/^\([RS]\)$/.test(tag)||atoms[i]?.el!=='C')return null;
    configurations.set(i,tag[1]);
  }
  for(const [a,b,tag] of cip?.bonds||[]){
    if(!/^\([ZE]\)$/.test(tag)||atoms[a]?.el!=='C'||atoms[b]?.el!=='C'||order.get(pair(a,b))!==2)return null;
    geometries.set(pair(a,b),tag[1]);
  }
  if(input.stereoUnits!=null&&input.stereoUnits!==(cip?.atoms?.length||0)+geometries.size)return null;
  let best=null,chosen=null;
  for(const parent of terpeneParents){
    if(parent.deg!==deg)continue;
    const ok=carbonMappings(parent,c,adj,map=>{
      if(chosen&&chosen!==parent){best={clash:true};return;}
      chosen=parent;
      const groups=emptyGroups(), stereo=[], unsat=[];
      for(let i=1;i<=parent.n;i++){
        const j=map[i];
        if(configurations.has(j))stereo.push(i+configurations.get(j));
        if(o[j].length===2)groups.acid.push(i);
        else if(o[j][0]===1)groups.ol.push(i);
        else if(o[j][0]===2)(hyd[j]?groups.al:groups.one).push(i);
      }
      const sites=new Set();
      for(const [a,b] of parent.edges){
        const k=pair(map[a],map[b]);
        if(order.get(k)!==2)continue;
        if(sites.has(a)||sites.has(b))return; // cumulenes require different stereo handling
        sites.add(a);sites.add(b);
        unsat.push([a,b]);
        if(geometries.has(k))stereo.push(a+geometries.get(k));
      }
      unsat.sort(([a],[b])=>a-b);stereo.sort(seq);
      const words=show({parent,unsat,groups,stereo});
      if(!words)return;
      // The locants of unsaturation fix the direction of a retained
      // terpene skeleton before suffixes (carvone, CCS 2017 p.338).
      const rank=[...unsat.map(x=>x[0]),...unsat.map(x=>x[1]),...Object.values(groups).flat(),
        ...stereo.map(site),...stereo.map(v=>v.endsWith('R')||v.endsWith('Z')?0:1)];
      if(!best||(best.rank&&choose(rank,best.rank)<0))best={rank,words};
    });
    if(!ok)return null;
  }
  return best?.words||null;
}

// Inverse of the bounded grammar above. Require every numeral, multiplicative
// prefix, site and suffix to agree with the reconstructed fields.
const norm=s=>s.trim().replace(/[‐‑–−]/g,'-').replace(/，/g,',').replace(/（/g,'(').replace(/）/g,')');
const same=(a,b,zh)=>zh?a===b:a.toLowerCase()===b.toLowerCase();
export function parseTerpene(raw){
  const name=norm(raw);
  if(!name||name.length>320)return null;
  const zh=/\p{Script=Han}/u.test(name);
  const head=/^\((\d+[RSEZ](?:,\d+[RSEZ])*)\)-/.exec(name);
  const stereo=head?head[1].split(','):[];
  if(stereo.length>20||new Set(stereo.map(site)).size!==stereo.length)return null;
  const full=name.slice(head?.[0].length||0);
  const parents=terpeneParents.filter(p=>zh?full.includes(p.zh):full.toLowerCase().includes(p.en))
    .sort((a,b)=>b.en.length-a.en.length);
  for(const parent of parents){
    const root=zh?parent.zh:parent.en;
    const mid=zh?full.lastIndexOf(root):full.toLowerCase().lastIndexOf(root);
    const modifiers=full.slice(0,mid), tail=full.slice(mid+root.length);
    const groups=emptyGroups(), unsat=[];
    for(const m of modifiers.matchAll(/(\d+(?:,\d+)*)-(?:[二三四五六]|di|tri|tetra|penta|hexa)?(羟基|氧亚基|hydroxy|oxo)/gi)){
      for(const x of m[1].split(',').map(Number)){
        if(!parent.ns[x])return null;
        const kind=/羟基|hydroxy/i.test(m[2])?'ol':parent.ns[x].length===1?'al':'one';
        groups[kind].push(x);
      }
    }
    const numbers=[...tail.matchAll(/\d+(?:\(\d+\))?(?:,\d+(?:\(\d+\))?)*/g)].map(m=>m[0].split(','));
    const suffix=Object.entries(suffixes).find(([,labels])=>tail.toLowerCase().endsWith(labels[zh?0:1]));
    if(suffix){
      const locants=numbers.pop();
      if(!locants)continue;
      groups[suffix[0]].push(...locants.map(Number));
    }
    if(numbers.length>1)continue;
    for(const token of numbers[0]||[]){
      const a=site(token),b=token.includes('(')?site(token.split('(')[1]):a+1;
      unsat.push([a,b]);
    }
    const data={parent,groups,stereo,unsat};
    const words=show(data);
    if(!words||!same(zh?words.zh:words.en,name,zh))continue;
    if(stereo.some(t=>!parent.ns[site(t)]))return null;
    const edges=new Map(parent.edges.map(([a,b])=>[pair(a,b),{a:a-1,b:b-1,order:1}]));
    const involved=new Set();
    for(const [a,b] of unsat){
      const edge=edges.get(pair(a,b));
      if(!edge||a>=b||b>parent.n||involved.has(a)||involved.has(b))return null;
      edge.order=2;involved.add(a);involved.add(b);
    }
    const atoms=parent.ns.slice(1).map(()=>({el:'C',h:4})),bonds=[...edges.values()];
    const at=new Set();
    for(const [kind,sites] of Object.entries(groups))for(const i of sites){
      if(!parent.ns[i]||at.has(i))return null;
      if(kind==='al'&&parent.ns[i].length!==1||kind==='one'&&parent.ns[i].length!==2)return null;
      if(kind==='acid'&&parent.ns[i].length!==1)return null;
      at.add(i);
      for(const n of kind==='acid'?[2,1]:[kind==='ol'?1:2]){
        bonds.push({a:i-1,b:atoms.length,order:n});atoms.push({el:'O',h:2});
      }
    }
    for(const b of bonds){atoms[b.a].h-=b.order;atoms[b.b].h-=b.order;}
    if(atoms.some(a=>a.h<0))return null;
    const wanted=stereo.map(x=>[site(x)-1,x.slice(-1)]);
    return {atoms,bonds,wanted};
  }
  return null;
}
