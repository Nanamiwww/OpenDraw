// CCS 2017 pp.257–258. η⁵ is recorded by the author (or by a name
// that explicitly denotes a metallocene). It is never inferred from the
// disconnected components of an arbitrary ionic drawing.
export const metallocenes = new Map([
  ['Fe',['ferrocene','二茂铁']],['Ru',['ruthenocene','二茂钌']],['Os',['osmocene','二茂锇']],
  ['Ni',['nickelocene','二茂镍']],['Cr',['chromocene','二茂铬']],['Co',['cobaltocene','二茂钴']],
  ['V',['vanadocene','二茂钒']],
]);
export const etaField='OPENDRAW_MULTICENTRE';
export const etaValue='eta5';
export const isEta5=claim=>claim?.field===etaField&&claim.value===etaValue;
export function namedMetallocene(name) {
  const m=/(?:ferro|rutheno|osmo|nickelo|chromo|cobalto|vanado)cene(?:-1,1['′]-di)?(?:carboxylic acid)?$/i;
  return m.test(name.trim());
}

// A Kekulé cyclopentadienide has a single -1 carbon and a four-carbon
// alternating path between its two neighbours. Test both directions;
// reject more than one possible five-membered circuit at that centre.
export function cpCycle(at,start) {
  const solutions=new Map(),path=[start];
  function extend(){
    const i=path.at(-1),a=at[i];
    if(a.el!=='C'||a.rad||a.charge!==(i===start?-1:0)||a.nb.length>3||a.nb.length<2)return;
    if(a.h!=null && (a.h>1 || a.h+a.nb.reduce((t,b)=>t+b.o,0)!==(i===start?3:4)))return;
    if(path.length===5){
      if(a.nb.some(x=>x.to===start&&x.o===1)){
        if(path.some(j=>at[j].nb.filter(x=>path.includes(x.to)).length!==2))return;
        solutions.set([...path].sort((x,y)=>x-y).join(','),path.slice());
      }
      return;
    }
    const order=path.length%2?1:2;
    for(const b of a.nb)if(b.o===order&&!path.includes(b.to)){
      path.push(b.to);extend();path.pop();
    }
  }
  extend();
  return solutions.size===1?[...solutions.values()][0]:null;
}
function orientations(cycle) {
  const list=[];
  for(const order of [cycle,[...cycle].reverse()])for(let n=0;n<5;n++)list.push(order.slice(n).concat(order.slice(0,n)));
  return list;
}
const compare=(a,b)=>{
  for(let i=0;i<Math.min(a.length,b.length);i++)if(a[i]!==b[i])return a[i]-b[i];
  return a.length-b.length;
};
function sides(G,cycle,group) {
  const seen=new Set(cycle),subs=new Map();
  for(const p of cycle)for(const b of G.at[p].nb)if(!cycle.includes(b.to)) {
    if(b.o!==1||subs.has(p))return;
    const arm=new Set([b.to]);
    for(const j of arm) {
      if(seen.has(j))return;
      seen.add(j);
      for(const x of G.at[j].nb)if(j!==b.to||x.to!==p)arm.add(x.to);
    }
    const nm=group(G,b.to,p,arm);
    if(!nm?.zh||!nm.en)return;
    subs.set(p,{nm,ids:[...arm]});
  }
  if(seen.size!==G.at.length)return;
  return {G,subs,orders:orientations(cycle)};
}
function bridge(G,cycles) {
  const core=new Set(cycles.flat());
  if(core.size!==10)return;
  const links=cycles.map(c=>c.flatMap(id=>G.at[id].nb.filter(b=>!core.has(b.to))));
  if(links.some(a=>a.length!==1||a[0].o!==1))return;
  const chain=new Set([links[0][0].to]);
  for(const id of chain){
    const a=G.at[id];
    if(a.el!=='C'||a.h!==2||a.charge||a.nb.length!==2||a.nb.some(x=>x.o!==1))return;
    for(const {to} of a.nb)if(!core.has(to))chain.add(to);
  }
  return chain.has(links[1][0].to)&&chain.size+10===G.at.length?chain.size:0;
}
export function metalloceneName(input,lang,read,group,api) {
  const parts=input.components;
  if(!Array.isArray(parts)||![2,3].includes(parts.length)||parts.some(p=>p.squarePlanar||p.relativeConfiguration||
     p.components||p.declaration||p.solvate||p.unknownStereo))return;
  const graphs=parts.map(p=>read(p));
  const metal=graphs.find(g=>g.at.length===1&&metallocenes.has(g.at[0].el));
  if(!metal||metal.at[0].h||metal.at[0].charge!==2)return;
  if(graphs.some(g=>g.cipA.size||g.cipB.size||g.at.some(a=>a.iso||a.rad||Object.keys(a.hiso||{}).length||a.nb.some(b=>b.o===9))))return;
  const [en,zh]=metallocenes.get(metal.at[0].el),stem=lang==='en'?en:zh;
  const ligands=[];
  for(const G of graphs)if(G!==metal) {
    if(G.at.some(a=>a.charge&&!(a.el==='C'&&a.charge===-1)))return;
    const rings=G.at.flatMap((a,i)=>a.charge===-1?[cpCycle(G.at,i)]:[]);
    if(rings.length!==4-parts.length||rings.some(x=>!x))return;
    if(rings.length===2) {
      const n=bridge(G,rings);
      if(!n||n>8)return;
      return '1,1′-'+(lang==='en'?api.stem(n)+'ano':api.stemZh(n)+'桥')+stem;
    }
    const side=sides(G,rings[0],group);
    if(!side)return;
    ligands.push(side);
  }
  if(ligands.length!==2)return;
  if(ligands.every(x=>!x.subs.size))return stem;
  let best;
  for(const [a,b] of [ligands,ligands.slice().reverse()]) for(const ax of a.orders)for(const bx of b.orders){
    const items=[];
    for(const [order,side,prime] of [[ax,a,0],[bx,b,1]])order.forEach((j,k)=>{
      if(side.subs.has(j))items.push({...side.subs.get(j),loc:String(k+1)+(prime?'′':''),rank:(k+1)*2+prime});
    });
    const locs=xs=>xs.map(x=>x.rank).sort((x,y)=>x-y);
    const acids=items.filter(x=>x.nm.en==='carboxy');
    const rank=[...locs(acids),...locs(items),...items.slice().sort((x,y)=>api.alpha(x.nm,y.nm)||x.rank-y.rank).map(x=>x.rank)];
    if(best&&compare(rank,best.rank)>=0)continue;
    best={rank,items,acids};
  }
  if(best.acids.length===1&&best.items.length===1)return stem+(lang==='en'?'carboxylic acid':'甲酸');
  if(best.acids.length===2&&best.items.length===2)return stem+'-'+best.acids.map(x=>x.loc).join(',')+
    (lang==='en'?'-dicarboxylic acid':'-二甲酸');
  return api.prefix(best.items,lang)+stem;
}
