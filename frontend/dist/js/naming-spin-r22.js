import {zhNum} from './naming-stems.js';
// Single-electron centres. Nothing is neutralized except a single
// explicitly charged radical centre whose valence after electron transfer
// gives the same hydrogen inventory. No spin state is inferred.
// Only an explicitly bracketed atom with one missing valence may
// carry the single electron. Closed-shell aliases and biradicals fail.
export function hasSingleOpenValence({atoms,bonds}){
  const valence=atoms.map(a=>a.h);
  for(const b of bonds){valence[b.a]+=b.order;valence[b.b]+=b.order;}
  let count=0;
  for(const [i,a]of atoms.entries()){
    if(!a.bracket||a.charge||a.aromatic)continue;
    const usual=({C:4,Si:4,Ge:4,Sn:4,Pb:4,N:3,O:2,S:2,Se:2,Te:2})[a.el];
    if(usual&&valence[i]<usual){
      if(usual-valence[i]!==1)return false;
      count++;
    }
  }
  return count===1;
}
function partitions(G,centres,edges,api){
  const seen=new Set(centres),groups=[];
  for(const [end,from] of edges){
    if(seen.has(end))return null;
    const name=api.sub(G,end,from);
    if(!name.en||!name.zh||!name.atoms.length)return null;
    for(const i of name.atoms){
      if(seen.has(i))return null;
      seen.add(i);
    }
    groups.push(name);
  }
  return seen.size===G.at.length?groups:null;
}
const carbonBranch=(at,b)=>b.o===1&&at[b.to].el==='C'&&!at[b.to].charge;
const occupied=a=>a.nb.reduce((s,e)=>s+e.o,a.h);
// CCS 2017 §6.7.1.1, pp.258–259. Number the radical as a
// substituent. A capped parent is used only to determine that name.
const simpleRadicals={
  C:['methyl','甲基'],Si:['silyl','甲硅烷基'],Ge:['germyl','甲锗烷基'],
  Sn:['stannyl','甲锡烷基'],Pb:['plumbyl','甲铅烷基'],
  N:['aminyl','氨基'],O:['hydroxyl','羟基'],S:['sulfanyl','硫烷基'],
  Se:['selanyl','硒烷基'],Te:['tellanyl','碲烷基']
};
// In the locanted radical example on p.259 the silicon chain
// uses a numerical prefix (三硅烷-2-基). Start at the nearer end.
function group14Radical(at,r,api){
  const a=at[r],sz=at.length;
  if(sz<2||sz>20||!['Si','Ge','Sn','Pb'].includes(a.el)||
     at.some((x,i)=>x.el!==a.el||occupied(x)!==(i===r?3:4)||
       x.nb.length>2||x.nb.some(t=>t.o!==1)))return;
  const end=at.findIndex(x=>x.nb.length===1);
  if(end<0)return;
  const path=[end];
  for(let i=0;i<path.length;i++){
    const next=at[path[i]].nb.find(x=>x.to!==path[i-1]);
    if(next)path.push(next.to);
  }
  if(path.length!==sz)return;
  const loc=Math.min(path.indexOf(r)+1,sz-path.indexOf(r));
  const [e,z]=({Si:['silan','硅'],Ge:['german','锗'],Sn:['stannan','锡'],Pb:['plumban','铅']})[a.el];
  return [api.enMult(sz)+e+'-'+loc+'-yl radical',zhNum(sz)+z+'烷-'+loc+'-基自由基'];
}
export function spinCentre(G,lang,api,parent){
  const at=G.at,roots=at.flatMap((a,i)=>a.rad?[i]:[]);
  // Bridgeheads may be stereogenic but unspecified in the drawing.
  // Never omit an assigned centre, wavy bond or unaccounted stereo unit.
  const unspecified=G.units&&G.metalCandidates?.length===G.units&&
    G.metalCandidates.every(i=>at[i]?.el==='C')&&at[roots[0]]?.el==='C';
  if(roots.length!==1||G.unknownStereo||G.units&&!unspecified||G.cipA.size||G.cipB.size||
    at.some(a=>a.iso||Object.keys(a.hiso||{}).length||a.nb.some(e=>e.o===9)))return null;
  const r=roots[0],a=at[r];
  if(a.rad!==1||a.nb.some(b=>b.o!==1))return null;
  const otherCharge=at.some((x,i)=>x.charge&&i!==r);
  // A tertiary nitrogen with exactly one formal positive charge and a
  // single electron can be referred to its neutral amine, including donors
  // in cyclic systems. Exclude iminium, ammonium and metal complexes.
  if(a.el==='N'&&a.charge===1&&!otherCharge&&occupied(a)===3&&
      a.nb.length>=2&&a.nb.every(b=>carbonBranch(at,b))){
    const neutral={...G,at:at.map((x,i)=>i===r?{...x,charge:0,rad:0}:x)};
    const p=parent(neutral,lang);
    if(p?.name)return {name:p.name+(lang==='zh'?'正离子自由基':' radical cation'),zv:p.zv};
  }
  if(a.charge||at.reduce((n,t)=>n+t.charge,0))return null;
  const out=(en,zh,arms)=>({name:lang==='zh'?zh:en,zv:new Set(arms.flatMap(g=>g.zv||[]))});
  const wrap=x=>api.enclose(x);
  if(a.el==='N'&&!a.h&&a.nb.length===2){
    const nn=a.nb.find(b=>at[b.to].el==='N'),aryl=a.nb.find(b=>carbonBranch(at,b));
    if(nn&&aryl){
      const n=at[nn.to],tail=n.nb.filter(b=>b.to!==r);
      if(n.h||n.charge||tail.length!==2||!tail.every(b=>carbonBranch(at,b)))return null;
      const arms=partitions(G,[r,nn.to],[[aryl.to,r],...tail.map(b=>[b.to,nn.to])],api);
      if(!arms)return null;
      const names=api.prefix(arms.map((nm,i)=>({loc:i?'2':'1',nm})),lang);
      return out(names+'hydrazin-1-yl',names+'肼-1-基自由基',arms);
    }
  }
  // Carbon-centred methyl derivatives and diarylaminyl radicals. The
  // complete pendant organics use the same locants as ordinary substituents.
  const onRing=a.el==='C'&&a.nb.some(edge=>{
    const reached=new Set([edge.to]);
    for(const i of reached)for(const x of at[i].nb)if(x.to!==r)reached.add(x.to);
    return a.nb.some(x=>x!==edge&&reached.has(x.to));
  });
  if((a.el==='C'&&!onRing&&occupied(a)===3&&a.nb.length>=2||a.el==='N'&&occupied(a)===2&&a.nb.length===2)&&
     a.nb.every(b=>carbonBranch(at,b))&&a.nb.some(b=>at[b.to].nb.some(t=>t.o===2&&at[t.to].el==='C'))){
    const arms=partitions(G,[r],a.nb.map(b=>[b.to,r]),api);
    if(!arms)return null;
    const p=api.mono(arms);
    if(!p.zh||!p.en)return null;
    return a.el==='C'?out(p.en+'methyl radical',p.zh+'甲基自由基',arms):out(p.en+'aminyl',p.zh+'氨基自由基',arms);
  }
  if(!otherCharge){
    const element=simpleRadicals[a.el];
    if(element&&at.length===1&&a.h===(a.el==='N'?2:['O','S','Se','Te'].includes(a.el)?1:3))
      return out(element[0]+' radical',element[1]+'自由基',[]);
    if(a.el==='O'&&at.length===2&&!a.h&&a.nb.length===1&&at[a.nb[0].to].el==='O'&&at[a.nb[0].to].h===1)
      return out('hydroperoxyl radical','氢过氧基自由基',[]);
    const pure=group14Radical(at,r,api);if(pure)return out(...pure,[]);
    if(['C','Si'].includes(a.el)&&occupied(a)===3){
      const group=api.sub(G,r,-1,1,null,'spin');
      if(group?.zh&&group.en&&group.atoms.length===at.length)
        return out(group.en+' radical',group.zh.replace(/^二环\[/,'双环[')+'自由基',[group]);
    }
  }
  if(a.h||a.nb.length!==1||!['O','S'].includes(a.el))return null;
  const root=a.nb[0].to,n=at[root];
  if(n.charge)return null;
  // Nitroxides, including decorated TEMPO and PROXYL congeners outside
  // the short retained-name tables. The ring N is the cut atom.
  if(a.el==='O'&&n.el==='N'&&!n.h&&n.nb.length===3&&n.nb.every(b=>b.to===r||carbonBranch(at,b))){
    const arms=partitions(G,[r],[[root,r]],api);
    if(arms)return out(wrap(arms[0].en)+'oxidanyl',wrap(arms[0].zh)+'氧基自由基',arms);
  }
  if(n.el==='C'&&occupied(n)===4&&n.nb.some(b=>b.o===2&&at[b.to].el==='C')){
    const arms=partitions(G,[r],[[root,r]],api);
    if(!arms)return null;
    const group=arms[0];
    if(a.el==='S')return out(wrap(group.en)+'sulfanyl radical',wrap(group.zh)+'硫烷基自由基',arms);
    const oxy=api.alkoxy(group);
    return out(oxy.en+'l',oxy.zh+'自由基',arms);
  }
  return null;
}
