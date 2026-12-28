// CCS 2017 §§2.2.8, 6.3, pp. 40–42, 175, 182, 216.
// A repeated parent must have the same principal group in every copy.
// Number for the principal group, then the multivalent connector, before
// comparing the locants of the remaining substituents. Keep prime marks.
import {findRingSystems} from './naming-rings.js';

const prime=['','′','″','‴'], mult=['','','di','tri','tetra'], zMult=['','','二','三','四'];
const linker={
  O0:['氧叉基','oxy'], S0:['硫叉基','sulfanediyl'], N1:['氨叉基','azanediyl'],
  N0:['氨爪基','nitrilo'], C2:['甲叉基','methylene'], 'C0(1C3,1C3)':['(丙-2,2-叉基)','(propane-2,2-diyl)'],
  'S0(2O0)':['亚磺酰基','sulfinyl'], 'S0(2O0,2O0)':['磺酰基','sulfonyl'],
  'C0(2O0)':['羰基','carbonyl'], 'S0(1S0)':['二硫叉基','disulfanediyl'],
  'N0(2N0)':['乙氮烯叉基','diazenediyl'], 'O0(1C2(1O0))':['(甲叉二氧基)','(methylenedioxy)'],
  'C2(1C2)':['(乙-1,2-叉基)','(ethane-1,2-diyl)'],
  'C2(1C2(1C2))':['(丙-1,3-叉基)','(propane-1,3-diyl)'],
  'N0(1C2(1C2(1N0)))':['[乙叉二(氨爪基)]','[ethylenebis(nitrilo)]'],
  'N0(1C2(1C2(1O0(1C2(1C2(1N0))))))':['[氧叉二(乙叉氨爪基)]','[oxybis(ethylenenitrilo)]'],
};
// A rooted, sorted tree key includes bond orders, H counts and charges. The
// attachment to its parent is always single and verified by the caller.
function key(at,ids,i,prev) {
  const a=at[i], ch=a.nb.filter(b=>b.to!==prev&&ids.has(b.to))
    .map(b=>b.o+key(at,ids,b.to,i)).sort();
  return a.el+a.h+(a.charge>0?'+'+a.charge:a.charge||'')+(ch.length?'('+ch.join(',')+')':'');
}
const carboxy='C0(1O1,2O0)';
const groups={
  [carboxy]:['苯甲酸','benzoic acid'],
  'S0(1O1,2O0,2O0)':['苯磺酸','benzenesulfonic acid'],
  'C0(1N2,2O0)':['苯甲酰胺','benzamide'],
  'S0(1N2,2O0,2O0)':['苯磺酰胺','benzenesulfonamide'],
  'C0(3N0)':['苯腈','benzonitrile'],
  'C1(2O0)':['苯甲醛','benzaldehyde'], O1:['苯酚','phenol'],N2:['苯胺','aniline'],
};
const halo={F0:['氟','fluoro'],Cl0:['氯','chloro'],Br0:['溴','bromo'],I0:['碘','iodo']};
const mod={...halo,'N0+1(1O0-1,2O0)':['硝基','nitro'],C3:['甲基','methyl'],
  'C2(1C3)':['乙基','ethyl'],'O0(1C3)':['甲氧基','methoxy'],'O0(1C2(1C3))':['乙氧基','ethoxy'],
  O1:['羟基','hydroxy'],N2:['氨基','amino'],'C0(3N0)':['氰基','cyano'],
  'C1(2O0)':['甲酰基','formyl']};
const rank=Object.keys(groups);
const acidZh=['','','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const acidEn=['','','acetic','propanoic','butanoic','pentanoic','hexanoic','heptanoic','octanoic','nonanoic','decanoic'];
function components(at,boundary) {
  const seen=new Set(boundary), parts=[];
  for(let i=0;i<at.length;i++)if(!seen.has(i)){
    const ids=new Set([i]),pins=[];
    for(const j of ids){
      seen.add(j);
      for(const b of at[j].nb){
        if(boundary.has(b.to)){
          if(b.o!==1)return;
          pins.push({inside:j,out:b.to});
        }else ids.add(b.to);
      }
    }
    if(!pins.length)return;
    const type=key(at,ids,pins[0].inside);
    if(pins.some(p=>type!==key(at,ids,p.inside)))return;
    parts.push({ids,pins,type});
  }
  return parts;
}
const compare=(a,b)=>{
  for(let k=0;k<Math.min(a.length,b.length);k++)if(a[k]!==b[k])return a[k]-b[k];
  return a.length-b.length;
};
function score(c,alpha) {
  const byName=[...c.mods].sort((a,b)=>alpha(a.nm,b.nm)||a.loc-b.loc);
  return [c.loc,...c.mods.map(x=>x.loc).sort((a,b)=>a-b),...byName.map(x=>x.loc)];
}
function decorate(p,loc){
  const [zh,en]=mod[p.type];
  return {ids:[...p.ids],loc,nm:{zh,en}};
}
function enTail(e,n,word){
  // Bracket a connector whose atoms could themselves be numbered. "tri"
  // adjacent to "decanoic" would otherwise be read as one C13 chain.
  const group=['disulfanediyl','diazenediyl'].includes(e)?'('+e+')':e;
  return group+(n===3&&word==='decanoic acid'?'tris('+word+')':mult[n]+word);
}
function combine(G,lang,api,link,copies,pair,linear=false){
  const n=copies.length, [zh,en]=linker[link.type]||[];
  if(!zh || n!==link.pins.length || n!==(link.type==='N0'?3:link.type.startsWith('N0(1C2')?4:2))return;
  if(n===4&&copies.some(c=>c.mods.length))return; // primed positions must identify each pair of arms
  let stereo='';
  if(G.cipB.size){
    if(G.cipB.size!==1||en!=='diazenediyl')return;
    const [[k,d]]=[...G.cipB];
    if(!link.ids.has(Math.floor(k/4096))||!link.ids.has(k%4096)||!['E','Z'].includes(d))return;
    stereo='('+d+')-';
  }
  // At equal connector locants compare full substitution patterns, including
  // which copy receives the first locant of each alphabetic prefix.
  const names=[...new Map(copies.flatMap(c=>c.mods.map(x=>[x.nm.en,x.nm]))).values()].sort(api.alpha);
  const scores=copies.map(c=>[c.loc,...Array.from({length:10},(_,i)=>-c.mods.filter(x=>x.loc===i+1).length),
    ...names.flatMap(nm=>Array.from({length:10},(_,i)=>-c.mods.filter(x=>x.nm.en===nm.en&&x.loc===i+1).length))]);
  const order=copies.map((_,i)=>i).sort((i,j)=>compare(scores[i],scores[j]));
  const parts={parent:[],branches:[]},mods=[],locs=[];
  for(const [i,k] of order.entries()){
    const c=copies[k], pr=prime[i];
    locs.push(c.loc+pr);
    c.path.forEach((j,r)=>parts.parent.push([j,r+1+pr]));
    if(c.group.length)parts.branches.push({kind:'group',loc:'1'+pr,ids:c.group});
    for(const x of c.mods){
      const loc=x.loc+pr;
      mods.push({nm:x.nm,loc});
      parts.branches.push({loc,ids:x.ids,...x.nm});
    }
  }
  parts.branches.push({loc:locs.join(','),ids:[...link.ids],zh,en});
  const pref=api.prefix(mods,lang);
  const implicit=linear&&copies[0].loc===2;
  const tail=lang==='zh'?zh+zMult[n]+pair[0]:enTail(en,n,pair[1]);
  const edta=en==='[ethylenebis(nitrilo)]'&&implicit;
  const name=edta?(lang==='zh'?'乙二胺四乙酸':'ethylenediaminetetraacetic acid'):stereo+pref+(implicit?'':(pref?'-':'')+locs.join(',')+'-')+tail;
  return {name,parts,P:'multiplicative',zv:new Set(),anion:false};
}
function aryl(G,lang,api,{systems,ringNb,sysOf}){
  const {at}=G,n=systems.length;
  if(n<2||n>3||systems.some(c=>c.nRings!==1||c.atoms.length!==6||c.atoms.some(i=>{
    const a=at[i],edges=a.nb.filter(b=>c.set.has(b.to));
    return a.el!=='C'||a.h+a.nb.length!==3||a.charge||edges.length!==2||
      !edges.some(b=>b.o===1)||!edges.some(b=>b.o===2);
  })))return;
  if(systems.length!==at.reduce((s,a)=>s+a.nb.length,0)/2+1-at.length)return;
  const pieces=components(at,new Set(systems.flatMap(c=>c.atoms)));
  if(!pieces)return;
  const links=pieces.filter(p=>p.pins.length>1);
  if(links.length!==1||!linker[links[0].type])return;
  const link=links[0];
  if(new Set(link.pins.map(p=>sysOf[p.out])).size!==n)return;
  const ends=pieces.filter(p=>p!==link),type=rank.find(t=>ends.some(p=>p.type===t));
  if(!type || (link.type==='C0(2O0)'&&['O1','N2'].includes(type)))return;
  const copies=[];
  for(const [idx,r] of systems.entries()){
    const here=ends.filter(p=>r.set.has(p.pins[0].out));
    const main=here.filter(p=>p.type===type),rest=here.filter(p=>p.type!==type);
    if(main.length!==1||rest.some(p=>!mod[p.type]))return;
    const start=main[0].pins[0].out,target=link.pins.find(p=>sysOf[p.out]===idx).out;
    const choices=ringNb[start].map(next=>{
      const path=[start,next];
      while(path.length<6)path.push(ringNb[path.at(-1)].find(x=>x!==path.at(-2)));
      return {loc:path.indexOf(target)+1,path,group:[...main[0].ids],
        mods:rest.map(p=>decorate(p,path.indexOf(p.pins[0].out)+1))};
    });
    copies.push(choices.sort((a,b)=>compare(score(a,api.alpha),score(b,api.alpha)))[0]);
  }
  return combine(G,lang,api,link,copies,groups[type]);
}
// Straight carboxylic arms. Walk in from each carboxyl carbon, never through
// a heteroatom. All atoms left after removal must make a single symmetric link.
function aliphatic(G,lang,api){
  const {at}=G,roots=[];
  for(const [i,a] of at.entries()){
    if(a.el!=='C'||a.h||a.nb.length!==3)continue;
    const g=new Set([i,...a.nb.filter(x=>at[x.to].el==='O').map(x=>x.to)]);
    if(g.size===3&&key(at,g,i)===carboxy&&[...g].slice(1).every(j=>at[j].nb.length===1))roots.push([i,g]);
  }
  if(roots.length<2||roots.length>4)return;
  const copies=[],boundary=new Set();
  for(const [i,g] of roots){
    const c={path:[i],group:[...g].slice(1),mods:[]};
    const next=at[i].nb.find(x=>!g.has(x.to));
    if(next.o!==1||at[next.to].el!=='C')return;
    let k=next.to;
    for(;;){
      if(boundary.has(k)||c.path.includes(k)||c.path.length>=10)return;
      const a=at[k];
      if(a.charge||a.nb.length+a.h!==4||a.nb.some(e=>e.o!==1))return;
      const onward=a.nb.filter(b=>b.to!==c.path.at(-1));
      c.path.push(k);g.add(k);
      for(const {to} of onward){
        const x=at[to];
        if(x.nb.length===1&&halo[x.el+x.h]&&!x.charge){
          c.mods.push(decorate({ids:[to],type:x.el+x.h},c.path.length));g.add(to);
        }
      }
      const ends=onward.filter(b=>!g.has(b.to));
      if(ends.length!==1)return;
      k=ends[0].to;
      if(at[k].el!=='C')break;
    }
    c.loc=c.path.length;
    if(copies.length&&c.loc!==copies[0].loc)return;
    copies.push(c);
    for(const j of g)boundary.add(j);
  }
  const links=components(at,boundary),n=copies[0].loc;
  if(links?.length!==1||!links[0].pins.every(p=>copies.some(c=>c.path.at(-1)===p.out)))return;
  return combine(G,lang,api,links[0],copies,[acidZh[n]+'酸',acidEn[n]+' acid'],true);
}
export function multiplicative(G,lang,api){
  if(G.at.length<9||G.cipA.size||G.at.some(a=>a.iso||a.rad||Object.keys(a.hiso||{}).length||
    a.nb.some(b=>b.o===9)))return;
  const cycles=G.at.reduce((s,a)=>s+a.nb.length,0)/2+1-G.at.length;
  if(cycles===0){
    if(G.at.filter(a=>a.el==='O').length<4)return;
    const connected=new Set([0]);
    for(const i of connected)for(const b of G.at[i].nb)connected.add(b.to);
    if(connected.size===G.at.length)return aliphatic(G,lang,api);
  }else if((cycles===2||cycles===3)&&G.at.length>=7*cycles+1){
    return aryl(G,lang,api,findRingSystems(G.at));
  }
}

const matchLink=Object.values(linker).sort((a,b)=>b[0].length-a[0].length);
const ends=[...Object.values(groups), ...acidZh.map((s,i)=>s?[s+'酸',acidEn[i]+' acid']:null).filter(Boolean)];
export function translateMultiplicative(s,branches){
  if(s==='乙二胺四乙酸')return 'ethylenediaminetetraacetic acid';
  for(const [zh,en] of ends)if(s.endsWith(zh)){
    const n=zMult.indexOf(s.at(-zh.length-1));
    if(n<2)continue;
    const body=s.slice(0,-zh.length-1);
    for(const [z,e] of matchLink)if(body.endsWith(z)){
      if(n!==(e==='nitrilo'?3:e.startsWith('[')?4:2))continue;
      const prefix=body.slice(0,-z.length);
      const m=/(?:^|-)(\d+,\d+'(?:,\d+''(?:,\d+''')?)?)-$/.exec(prefix);
      if(m?m[1].split(',').length!==n:zh!=='乙酸')continue;
      const before=m?prefix.slice(0,-m[1].length-1):prefix;
      return branches(before)+(m?m[1]+'-':'')+enTail(e,n,en);
    }
  }
}
