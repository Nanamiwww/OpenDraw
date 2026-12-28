// Nitrogen-rich functional parents, CCS 2017 §§6.4.6.4 and table 6-5.
// The order of bonds determines 1 and 5 in a formazan even when the
// individual termini are chemically similar. No tautomer rearrangement.
const val=a=>a.nb.reduce((v,b)=>v+b.o,a.h);
const edge=(a,at,o,el,except)=>a.nb.find(b=>b.to!==except&&b.o===o&&at[b.to].el===el)?.to;
function candidate(G,lang,api,ids,base,sides) {
  const covered=new Set(ids), items=[];
  if (ids.some(i=>!Number.isInteger(i))||covered.size!==ids.length)return null;
  for (const [id,loc,order=1] of sides) {
    for(const b of G.at[id].nb) {
      if(ids.includes(b.to)) continue;
      const arm=G.at[b.to];
      if(arm.el!=='C' || b.o!==order || covered.has(b.to))return null;
      const acyl=order===1&&arm.nb.some(n=>n.o===2&&G.at[n.to].el==='O');
      const nm=order===2?api.sub(G,b.to,id,2,'ylidene'):acyl?api.sub(G,b.to,id,1,'acyl','acyl'):api.sub(G,b.to,id);
      if(!nm.zh||!nm.en||nm.atoms.some(i=>covered.has(i)))return null;
      nm.atoms.forEach(i=>covered.add(i));
      items.push({nm,loc});
    }
  }
  if(covered.size!==G.at.length)return null;
  const name=api.prefix(items,lang)+base[lang==='zh'?1:0];
  return {name,P:'polyaza',zv:new Set(items.flatMap(x=>x.nm.zv||[])),anion:false};
}
function formazan(G,lang,api,c) {
  const at=G.at,b=at[c];
  const n2=edge(b,at,1,'N'),n4=edge(b,at,2,'N');
  if(n2==null||n4==null)return null;
  const n1=edge(at[n2],at,2,'N',c),n5=edge(at[n4],at,1,'N',c);
  if(n1==null||n5==null)return null;
  const ids=[n1,n2,c,n4,n5];
  if(new Set(ids).size!==5||ids.some((id,j)=>id!==c&&val(at[id])!==3 ||
      at[id].nb.filter(e=>ids.includes(e.to)).length!==(j===0||j===4?1:2)))return null;
  return candidate(G,lang,api,ids,['formazan','甲臜'],[[n1,'1'],[c,'3'],[n5,'5']]);
}
function ureido(G,lang,api,c) {
  const at=G.at,b=at[c];
  const im=edge(b,at,2,'N');
  if(im!=null) {
    const n=edge(b,at,1,'N'),z=b.nb.find(e=>e.o===1&&['O','S'].includes(at[e.to].el))?.to;
    if(n==null||z==null||val(at[n])!==3||val(at[im])!==3||at[z].h!==1||at[z].nb.length!==1)return null;
    if(at[n].nb.some(e=>e.to===im))return null;
    return candidate(G,lang,api,[c,im,n,z],at[z].el==='O'?['isourea','异脲']:['isothiourea','异硫脲'],[[n,'N'],[im,'N′']]);
  }
  const x=b.nb.find(e=>e.o===2&&['O','S','Se'].includes(at[e.to].el))?.to;
  const ns=b.nb.filter(e=>e.o===1&&at[e.to].el==='N').map(e=>e.to);
  if(x==null||at[x].h||at[x].nb.length!==1||ns.length!==2||ns.some(i=>val(at[i])!==3||at[i].nb.some(e=>e.o!==1)))return null;
  const core=ns.find(i=>at[i].nb.some(e=>at[e.to].el==='N'));
  if(core==null) {
    if(at[x].el!=='Se')return null;
    const choices=[ns,ns.slice().reverse()].map(([a,d])=>candidate(G,lang,api,[c,x,a,d],['selenourea','硒脲'],[[a,'N'],[d,'N′']]));
    if(choices.some(v=>!v))return null;
    return choices.sort((a,b)=>(a.name.match(/′/g)||[]).length-(b.name.match(/′/g)||[]).length||
      (a.name<b.name?-1:a.name>b.name?1:0))[0];
  }
  const tip=edge(at[core],at,1,'N'),tail=ns.find(i=>i!==core);
  if(tip===tail||val(at[tip])!==3||at[tip].nb.some(e=>e.to===tail||e.to===c)||
    at[core].nb.some(e=>e.to===tail))return null;
  const yl=at[tip].nb.some(e=>e.o===2);
  const base={O:['semicarbazide','氨基脲'],S:['thiosemicarbazide','硫代氨基脲'],Se:['selenosemicarbazide','硒代氨基脲']}[at[x].el];
  return candidate(G,lang,api,[tip,core,c,x,tail],base,[[tip,'1',yl?2:1],[core,'2'],[tail,'4']]);
}
export function polyaza(G,lang,api){
  if(G.squarePlanar||G.cipA.size||G.cipB.size||G.at.some(a=>a.charge||a.rad||a.iso||
      Object.keys(a.hiso||{}).length||a.nb.some(e=>e.o>3)))return null;
  const at=G.at;
  if(at.filter(a=>a.el==='N').length<2)return null;
  const ok=[];
  for(const [c,b] of at.entries()) {
    if(b.el!=='C'||val(b)!==4||!b.nb.some(e=>e.o===1&&at[e.to].el==='N'))continue;
    try{
      const nm=formazan(G,lang,api,c)||ureido(G,lang,api,c);
      if(nm)ok.push(nm);
    }catch(error){if(!api.isRefusal(error))throw error;}
  }
  if(!ok.length || ok.some(n=>n.name!==ok[0].name))return null;
  return ok[0];
}
