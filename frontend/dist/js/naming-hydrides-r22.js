// CCS §§3.2.2, 3.2.3.2, 3.3.2, 3.3.3.4, 6.6.2–4. Discrete
// parent hydrides, including the alternating chains used for siloxanes.
// A chain is maximal, unbranched and bonded by single bonds. The parent
// and the disjoint organic arms have to account for every atom.
import { hydrideLambda } from './smiles.js';
export const hydrides={
  O:['oxidane','氧烷',2],S:['sulfane','硫烷',2],Se:['selane','硒烷',2],Te:['tellane','碲烷',2],
  N:['azane','氮烷',3],P:['phosphane','磷烷',3],As:['arsane','砷烷',3],
  Sb:['stibane','锑烷',3],Bi:['bismuthane','铋烷',3],Si:['silane','硅烷',4],
  Ge:['germane','锗烷',4],Sn:['stannane','锡烷',4],Pb:['plumbane','铅烷',4],B:['borane','硼烷',3]
};
// In alternating rings the senior element (suffix) receives position 1.
export const alternating={
  SiO:['siloxane','硅氧烷'],SiN:['silazane','硅氮烷'],
  GeO:['germoxane','锗氧烷'],GeN:['germazane','锗氮烷'],
  PbO:['plumboxane','铅氧烷'],PbN:['plumbazane','铅氮烷'],
  SnO:['stannoxane','锡氧烷'],SnN:['stannazane','锡氮烷'],
  PO:['phosphoxane','磷氧烷'],PN:['phosphazane','磷氮烷'],
  AsO:['arsoxane','砷氧烷'],AsN:['arsazane','砷氮烷'],
  SO:['thioxane','硫氧烷'],SeO:['selenoxane','硒氧烷'],TeO:['telluroxane','碲氧烷'],
  NO:['azoxane','氮氧烷'],BP:['boraphosphane','硼磷烷']
};
// CCS §6.6.1.2. Linear numbering starts at the repeated element.
for (const [el,root,zh] of [['Si','sil','硅'],['Ge','germ','锗'],['Sn','stann','锡'],['Pb','plumb','铅']]) {
  for (const [x,end,z] of [['S','thiane','硫'],['Se','selenane','硒'],['Te','tellurane','碲']])
    alternating[el+x]=[root+'a'+end,zh+z+'烷'];
}
const halo={F:['fluoro','氟'],Cl:['chloro','氯'],Br:['bromo','溴'],I:['iodo','碘']};
function cmp(a,b) {
  for(let i=0;i<Math.min(a.length,b.length);i++) if(a[i]!==b[i])return a[i]-b[i];
  return a.length-b.length;
}
function poly(G,ids,api,lang) {
  const at=G.at, els=[...new Set(ids.map(i=>at[i].el))];
  if (els.length>2 || ids.length<2 || ids.length>30 || (els.length===1&&els[0]==='B'))return null;
  const allowed=new Set(ids), links=new Map(),taken=new Set(ids),branches=[];
  for (const i of ids) {
    const a=at[i],bonds=a.nb.filter(e=>allowed.has(e.to));
    if(!bonds.length||bonds.length>2||a.h+a.nb.length!==hydrides[a.el][2]||a.nb.some(e=>e.o!==1))return null;
    if(els.length===2&&bonds.some(e=>at[e.to].el===a.el))return null;
    links.set(i,bonds.map(v=>v.to));
  }
  const ends=ids.filter(i=>links.get(i).length===1);
  const cyclic=!ends.length;
  if(!cyclic&&ends.length!==2)return null;
  const todo=[ids[0]],visited=new Set(todo);
  while(todo.length) for(const j of links.get(todo.pop()))if(!visited.has(j)){visited.add(j);todo.push(j);}
  if(visited.size!==ids.length)return null;
  let start='',en,zh;
  if(els.length===1){
    const [el]=els;
    if (ids.length<(['S','Se','Te','Si','Ge','Sn','Pb'].includes(el) ? 2 : 3)||ids.length>20||cyclic&&el==='O') return null;
    en=api.enMult(ids.length)+hydrides[el][0];zh=api.stemZh(ids.length)+hydrides[el][1];
  } else {
    if((cyclic && ids.length<6)||(!cyclic&&ids.length%2!==1)) return null;
    const a=cyclic ? (alternating[els.join('')]?els[0]:els[1]) : at[ends[0]].el;
    const b=els.find(e=>e!==a),base=alternating[a+b],n=(ids.length+(cyclic?0:1))/2;
    if(!base) return null;
    if(cyclic)start=b;
    en=api.enMult(n)+base[0];zh=api.zhMult(n)+base[1];
  }
  if(cyclic){en='cyclo'+en;zh='环'+zh;}
  for(const i of ids)for(const {to} of at[i].nb) {
    if(allowed.has(to))continue;
    const x=at[to], hal=halo[x.el];
    if (hal && x.h===0 && x.nb.length===1) {
      taken.add(to);
      branches.push({id:i,nm:{en:hal[0],zh:hal[1],atoms:[to]}});continue;
    }
    if(x.el!=='C'||taken.has(to)||x.nb.some(e=>e.o===2&&at[e.to].el!=='C'))return null;
    const nm=api.sub(G,to,i);
    if(!nm.en||!nm.zh)return null;
    for(const id of nm.atoms){if(taken.has(id))return null; taken.add(id);}
    branches.push({id:i,nm});
  }
  if(taken.size!==at.length)return null;
  // No unsupported heteroatom or metal substituents are hidden in the arms.
  let best=null;
  for(const first of cyclic?ids:ends) {
    if(start&&at[first].el!==start)continue;
    for(const second of links.get(first)){
      const order=[first,second];
      while(order.length<ids.length) {
        const next=links.get(order.at(-1)).find(j=>j!==order.at(-2));
        if(next==null || order.includes(next))return null;
        order.push(next);
      }
      const items=branches.map(({id,nm})=>({nm,loc:String(order.indexOf(id)+1)}));
      const rank=items.map(v=>+v.loc).sort((a,b)=>a-b).concat(items.slice().sort((a,b)=>api.alpha(a.nm,b.nm)||a.loc-b.loc).map(v=>+v.loc));
      if(!best||cmp(rank,best.rank)<0)best={rank,items,order};
    }
  }
  if(!best)return null;
  // §6.3.6 uses the count (三硒烷) on linear organic R–[Se]n–H / R–[Se]n–R′.
  // The two terminal sites are already fixed by valence. §3.2.2 still
  // supplies the stems of the other homogeneous hydrides.
  const organicChain=els.length===1&&!cyclic&&['S','Se','Te'].includes(els[0])&&branches.length&&branches.every(b=>b.nm.atoms.some(i=>at[i].el==='C'));
  // No residual site choice in fully substituted homogeneous
  // group-14 chains bearing just one kind of substituent.
  const full=els.length===1&&!cyclic&&['Si','Ge','Sn','Pb'].includes(els[0])&&
    ids.every(i=>!at[i].h)&&new Set(branches.map(b=>b.nm.en)).size===1&&branches.length<=20;
  const pre=organicChain||full?api.mono(best.items.map(v=>v.nm))[lang]:api.prefix(best.items,lang);
  if(organicChain)zh=api.zhMult(ids.length)+hydrides[els[0]][1];
  return {name:pre+(lang==='zh'?zh:en),anion:false,zv:new Set(branches.flatMap(b=>b.nm.zv||[])),P:'polyhydride',
    parts:{parent:best.order.map((id,i)=>[id,String(i+1)]),branches:best.items.map(({loc,nm})=>({loc,ids:nm.atoms,en:nm.en,zh:nm.zh}))}};
}
// CCS 2017 §6.6.1.1, p.249. In H3M–CH2–MH2–CH2–MH3
// the three atoms are separate parent hydrides, not a chain M–M–M.
// Number the central site only after verifying each terminal arm.
function methyleneHydrides(at,ids,api,lang){
  const el=at[ids[0]]?.el;
  if(!['Ge','Sn','Pb'].includes(el)||ids.length<2||ids.length>5||
     at.length!==2*ids.length-1||ids.some(i=>at[i].el!==el))return;
  const n=ids.length-1,centre=ids.find(i=>at[i].nb.length===n);
  if(centre===undefined||at[centre].h!==4-n)return;
  const seen=new Set([centre]),branches=[];
  const [en,zh]=hydrides[el],yl=({Ge:'germyl',Sn:'stannyl',Pb:'plumbyl'})[el]+'methyl',sub='甲'+zh+'基甲基';
  for(const {o,to}of at[centre].nb){
    const mid=at[to];
    if(o!==1||mid.el!=='C'||mid.h!==2||mid.nb.length!==2||seen.has(to))return;
    const end=mid.nb.find(x=>x.to!==centre);
    if(end?.o!==1||seen.has(end.to))return;
    const term=at[end.to];
    if(term.el!==el||term.h!==3||term.nb.length!==1)return;
    seen.add(to);seen.add(end.to);
    branches.push({loc:'1',ids:[to,end.to],en:yl,zh:sub});
  }
  if(seen.size!==at.length)return;
  const name=lang==='zh'?api.zhMult(n)+'('+sub+')甲'+zh:(n>1?api.enBis(n):'')+'('+yl+')'+en;
  return {name,anion:false,zv:new Set(),P:'polyhydride',parts:{parent:[[centre,'1']],branches}};
}
export function chainHydrides(G,lang,api) {
  if(G.cipA.size||G.cipB.size||G.squarePlanar||G.unknownStereo||
      G.at.some(a=>a.charge||a.rad||a.iso||Object.keys(a.hiso||{}).length||a.nb.some(e=>e.o>3)))return null;
  const ids=G.at.flatMap((a,i)=>Object.hasOwn(hydrides,a.el)?[i]:[]);
  const bridged=methyleneHydrides(G.at,ids,api,lang);if(bridged)return bridged;
  if(ids.length===1){
    const i=ids[0],a=G.at[i],n=a.h+a.nb.length;
    if(G.at.length===1&&a.el==='Pb'&&n===4)
      return {name:lang==='zh'?'铅烷':'plumbane',anion:false,zv:new Set(),P:'hydride'};
    if(!hydrideLambda(a.el,n)||a.nb.some(b=>b.o!==1||G.at[b.to].el!=='C'))return null;
    const taken=new Set([i]),names=[];
    for(const b of a.nb){
      if(taken.has(b.to))return null;
      const nm=api.sub(G,b.to,i);
      if(!nm.zh||!nm.en)return null;
      for(const id of nm.atoms){if(taken.has(id))return null;taken.add(id);}
      names.push(nm);
    }
    if(taken.size!==G.at.length)return null;
    const pre=names.length?api.mono(names,true)[lang]:'';
    return {name:(pre?pre+'-':'')+'λ'+'⁴⁵⁶'[n-4]+'-'+hydrides[a.el][lang==='en'?0:1],
      anion:false,zv:new Set(names.flatMap(x=>x.zv||[])),P:'lambda',
      parts:{parent:[[i,'1']],branches:names.map(nm=>({loc:'1',ids:nm.atoms,en:nm.en,zh:nm.zh}))}};
  }
  // A heterocycle in an organic side group must not be mistaken for
  // an atom in the inorganic backbone (e.g. pyridyl polyselenides).
  const open=new Set(ids), components=[];
  while(open.size){
    const stack=[open.values().next().value];open.delete(stack[0]);
    for(let j=0;j<stack.length;j++)for(const b of G.at[stack[j]].nb)
      if(open.delete(b.to))stack.push(b.to);
    if(stack.length>1)components.push(stack);
  }
  if(components.length!==1)return null;
  return poly(G,components[0],api,lang);
}

// CCS §§6.6.1–4 and P-44.1.2. A single senior parent atom can carry
// branches centred on a different main-group atom. Keep this separate
// from poly(), whose repeating units all belong to one backbone.
// No replacement of a heteroatom by carbon is used for these branches.
const senior=['P','As','Sb','Bi','Si','Ge','Sn','Pb','B'];
const stems={
  Si:['silyl','硅基'],Ge:['germyl','锗基'],Sn:['stannyl','锡基'],Pb:['plumbyl','铅基'],
  B:['boranyl','硼烷基'],P:['phosphanyl','亚膦基'],As:['arsanyl','砷烷基'],
  S:['sulfanyl','硫烷基'],Se:['selanyl','硒烷基'],Te:['tellanyl','碲烷基']
};
const tetravalent=new Set(['Si','Ge','Sn','Pb']);
const chalcogen=new Set(['S','Se','Te']);
function ordinary(a) {
  return a.nb.every(b=>b.o===1)&&a.h+a.nb.length===hydrides[a.el]?.[2];
}
function endGroup(G,i,from,api){
  const at=G.at,a=at[i],words=stems[a.el];
  if(!words||!ordinary(a))return null;
  const arms=[],used=new Set([i,from]);
  for(const {to}of a.nb){
    if(to===from)continue;
    const b=at[to],hal=halo[b.el];
    let part;
    if(hal&&!b.h&&b.nb.length===1)part={en:hal[0],zh:hal[1],atoms:[to]};
    else if(b.el==='C')part=api.sub(G,to,i);
    if(!part?.zh||!part.en)return null;
    for(const id of part.atoms){
      if(used.has(id)||at[id].el!=='C'&&!halo[at[id].el])return null;
      used.add(id);
    }
    arms.push(part);
  }
  used.delete(from);
  const pre=api.mono(arms,true);
  if(pre.zh==null)return null;
  const bare=!arms.length&&tetravalent.has(a.el);
  const zh=arms.length===1&&chalcogen.has(a.el)&&a.el==='S'&&pre.zh.endsWith('基')?
    pre.zh.slice(0,-1)+'硫基':pre.zh+(bare?'甲':'')+words[1];
  return {en:pre.en+words[0],zh,compound:!!arms.length,atoms:[...used]};
}

export function mixedHydride(G,lang,api) {
  const at=G.at;
  if(at.length<2||at.length>120||!at.some(a=>a.el==='C')||G.cipA.size||G.cipB.size||
     G.squarePlanar||G.unknownStereo||
     at.some(a=>a.rad||a.charge||a.iso||Object.keys(a.hiso||{}).length||a.nb.some(e=>e.o>3)))return;
  let root;
  for(const el of senior){
    const ids=at.flatMap((a,i)=>a.el===el?[i]:[]);
    if(!ids.length)continue;
    if(ids.length!==1)return;
    root=ids[0];break;
  }
  // In an alkoxy or alkylsulfanyl group on a terminal EH, §6.6.3.2
  // permits use of the hydrogen-bearing chalcogen as the parent.
  if(root==null){
    const ends=at.flatMap((a,i)=>chalcogen.has(a.el)&&a.h===1&&a.nb.length===1&&ordinary(a)?[i]:[]);
    if(ends.length!==1)return;
    root=ends[0];
    const other=at[at[root].nb[0].to];
    if(!['O','S','Se','Te'].includes(other.el)||other.h||!ordinary(other)||
       at.some(a=>a!==other&&a!==at[root]&&a.el!=='C'&&!halo[a.el]))return;
  }
  const a=at[root],oxygen=a.nb.find(e=>e.o===2&&at[e.to].el==='O');
  const oxide=a.el==='P'&&oxygen&&a.nb.length+a.h===4&&
    !at[oxygen.to].h&&at[oxygen.to].nb.length===1&&a.nb.every(x=>x===oxygen||x.o===1);
  if(!ordinary(a)&&!oxide)return;
  const used=new Set([root]),groups=[];
  let distinct=false;
  if(oxide)used.add(oxygen.to);
  for(const e of a.nb){
    if(e===oxygen)continue;
    const i=e.to,b=at[i],other=b.nb.filter(y=>y.to!==root);
    let nm;
    if(b.el==='C'){
      const thio=other.some(y=>y.o===2&&at[y.to].el==='S');
      nm=api.sub(G,i,root,1,null,thio?'acyl':'sub');
      if(nm.atoms.some(j=>at[j].el!=='C'&&!halo[at[j].el]&&
          !(thio&&at[j].el==='S'&&at[j].nb.length===1&&at[j].nb[0].to===i)))return;
      distinct||=thio;
    }else if(halo[b.el]&&!b.h&&b.nb.length===1){
      nm={en:halo[b.el][0],zh:halo[b.el][1],atoms:[i]};
    }else if(b.el==='O'&&chalcogen.has(a.el)&&ordinary(b)&&!b.h&&at[other[0].to].el==='C'){
      nm=api.sub(G,i,root,1,null,'bonded');distinct=true;
    }else if(b.el==='O'&&a.el==='P'&&ordinary(b)&&!b.h&&at[other[0].to].el==='Si'){
      const alk=endGroup(G,other[0].to,i,api);
      if(!alk)return;
      nm={en:api.enclose(alk.en)+'oxy',zh:alk.zh.slice(0,-1)+'氧基',compound:true,atoms:[i,...alk.atoms],ester:alk};
      distinct=true;
    }else if(b.el==='S'&&b.nb.filter(x=>x.o===2).length&&b.nb.some(x=>x.to!==root&&at[x.to].el==='C')){
      if(b.h||other.length>3||other.filter(x=>at[x.to].el==='C'&&x.o===1).length!==1||
        other.some(x=>!(at[x.to].el==='C'&&x.o===1||at[x.to].el==='O'&&x.o===2&&at[x.to].nb.length===1)))return;
      nm=api.sub(G,i,root,1,null,'bonded');
      if(nm.atoms.some(j=>j!==i&&!['C','O'].includes(at[j].el)))return;
      distinct=true;
    }else{
      nm=endGroup(G,i,root,api);distinct=true;
    }
    if(!nm?.en||!nm.zh)return;
    for(const id of nm.atoms){if(used.has(id))return;used.add(id);}
    groups.push(nm);
  }
  if(!distinct||used.size!==at.length)return;
  const details={parent:[[root,'1']],branches:groups.map(n=>({loc:'1',ids:n.atoms,en:n.en,zh:n.zh}))};
  const result=name=>({name,P:'hydride',parts:details,anion:false,zv:new Set()});
  const ester=groups.find(n=>n.ester);
  if(oxide&&ester){
    const cb=groups.filter(n=>at[n.atoms[0]].el==='C');
    if(cb.length!==2)return;
    const pre=api.mono(cb,true)[lang];
    return result(lang==='zh'?pre+'次膦酸'+api.enclose(ester.ester.zh)+'酯':
      ester.ester.en+' '+pre+'phosphinate');
  }
  const pre=api.mono(groups,true)[lang];
  const base=oxide?(lang==='zh'?'-λ⁵-磷烷酮':'-λ⁵-phosphanone'):hydrides[a.el][lang==='en'?0:1];
  return result(pre+base);
}

