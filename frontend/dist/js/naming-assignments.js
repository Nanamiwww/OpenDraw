// Optional, read-only link between the rule engine and the naming workbench.
// Use the successful numbering, never a second match against the final text.
// Graph indices are heavy-atom indices, not file or document atom numbers.
import { locStr } from './naming-rings.js';

const natural=new Intl.Collator('en',{numeric:true});
const label=x=>x==null?'':locStr(x);
function ordinary(G,part) {
  const {v,info}=part;
  const parent=[...v.pos].map(([id,k])=>[id,label(k)]);
  const branches=[];
  for (const [edges,entries] of [[info.br,part.prefixes],[info.nbr,part.nprefixes]]) {
    if(edges.length!==entries.length)return;
    for (let i=0;i<edges.length;i++) {
      const {u,v:root}=edges[i], {name,loc}=entries[i];
      const ids=new Set([root]);
      for(const id of ids)for(const {to} of G.at[id].nb) {
        if(id===root&&to===u)continue;
        if(info.inU.has(to)||info.owned.has(to))return;
        ids.add(to);
      }
      branches.push({ids:[...ids],loc:label(loc),en:name.en,zh:name.zh});
    }
  }
  for(const {site,g} of info.on) {
    const ids=[...g.owned].filter(id=>!info.inU.has(id));
    if(ids.length)branches.push({kind:'group',ids,loc:label(v.pos.get(site)),
      shared:g.c===site&&info.inU.has(site)?site:null});
  }
  return {parent,branches};
}
export function atomAssignments(input,G,result) {
  const part=result.ctx?.assignmentPart||result.ctx?.esterPart;
  const raw=result.parts || (part&&ordinary(G,part));
  if(!raw?.parent?.length || !G.inputMap)return;
  const source=new Map(),seen=new Set();
  for(const [i,j] of G.inputMap) {
    const id=input.atoms[i]?.origin?.docId;
    if(id==null || seen.has(id))return; // e.g. an atom expanded from a nickname
    seen.add(id);source.set(j,id);
  }
  const used=new Set();
  const take=i=>{
    if(!source.has(i)||used.has(i))return null;
    used.add(i);
    return source.get(i);
  };
  const parent=raw.parent.map(([i,loc])=>[take(i),label(loc)]);
  const branches=[...raw.branches,...(raw.groups||[]).map(g=>({...g,kind:'group'}))].map(b=>({
    kind:b.kind==='group'?'group':'sub',ids:[...(b.ids||[])].map(take),
    ...(b.shared!=null&&source.has(b.shared)?{shared:source.get(b.shared)}:{}),
    loc:label(b.loc),zh:b.zh||'',en:b.en||'',
  }));
  if(parent.some(([id,loc])=>id==null||loc==='NaN')||
    branches.some(b=>!b.ids.length||b.ids.includes(null)||b.loc==='NaN'))return;
  let suffix;
  if(raw.ending&&raw.ending.name===result.name){
    const {indices,locs,word,name}=raw.ending;
    const sites=indices.map(i=>branches[i]);
    if(sites.length&&sites.every(b=>b?.loc&&b.ids.length)&&name.endsWith('-'+locs+'-'+word)){
      suffix={locs,word,name,positions:sites.map(b=>b.loc),ids:sites.flatMap(b=>b.ids)};
      for(const b of sites)b.ending=true;
    }
  }
  parent.sort((a,b)=>natural.compare(a[1],b[1]));
  branches.sort((a,b)=>natural.compare(a.loc,b.loc));
  const ester=result.ctx?.esterLink;
  if(ester){
    if(ester.name!==result.name)return;
    const arms=ester.arms.map(g=>({...g,ids:g.ids.map(take)}));
    if(arms.every(g=>g.ids.length&&!g.ids.includes(null))&&used.size===source.size)
      return {parent,branches,ester:{...ester,arms}};
    return;
  }
  return {parent,branches,...(suffix?{suffix}:{})};
}
