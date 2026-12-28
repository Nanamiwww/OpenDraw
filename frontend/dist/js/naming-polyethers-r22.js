// Skeletal replacement in acyclic oligoethers, thioethers and their
// analogues. CCS 2017 §§3.2.3.1, 5.3, 5.4, 6.3.4.3. A candidate must
// account for every site, including the termini and pendant branches.
const elements={
  O:['oxa','氧杂',2], S:['thia','硫杂',2], Se:['selena','硒杂',2],
  Te:['tellura','碲杂',2], N:['aza','氮杂',3], Si:['sila','硅杂',4]
};
const halogens={Cl:['chloro','氯'],F:['fluoro','氟'],Br:['bromo','溴'],I:['iodo','碘']};
const compare=(a,b)=>{
  for(let i=0;i<Math.min(a.length,b.length);i++) if(a[i]!==b[i])return a[i]-b[i];
  return a.length-b.length;
};

export function polyether(G,lang,api) {
  const at=G.at;
  if(at.length<5||G.cipA.size||G.cipB.size||G.squarePlanar||G.unknownStereo)return null;
  const groups=[],core=new Set();
  let bonds=0, hetero=0, rare=0;
  for(const [id,a] of at.entries()) {
    if(a.charge||a.rad||a.iso||Object.keys(a.hiso||{}).length||a.nb.some(x=>x.o!==1))return null;
    const el=a.el, e=elements[el], h=halogens[el];
    const valence=el==='C'?4:h?1:e?.[2];
    if(a.h+a.nb.length!==valence)return null;
    bonds+=a.nb.length;
    if(h||el==='O'&&a.h===1||el==='N'&&a.h===2) {
      const anchor=a.nb[0]?.to;
      if(at[anchor]?.el!=='C') return null;
      groups.push({id,anchor,el});
    } else {
      if(el!=='C'){
        if(a.nb.length<2)return null;
        hetero++;
        if(el!=='O')rare++;
      }
      core.add(id);
    }
  }
  if(bonds!==2*(at.length-1)||hetero<(rare?2:4)||
      ![...core].some(i=>['O','S','Se','Te'].includes(at[i].el)))return null;
  // Keep the skeletal family disjoint from alternating hydrides, aminals
  // carrying N–N bonds, and peroxides with functional O–O links.
  if([...core].some(i=>at[i].el!=='C' && at[i].nb.some(b=>at[b.to].el!=='C')))return null;
  const ends=[...core].filter(i=>at[i].el==='C'&&at[i].nb.filter(b=>core.has(b.to)).length===1);
  if(ends.length<2||ends.length>32)return null;
  const suffix=groups.some(g=>g.el==='O')?'O':groups.some(g=>g.el==='N')?'N':null;
  const candidates=[];
  for(const first of ends) {
    const prev=new Map([[first,null]]), stack=[first];
    while(stack.length){
      const i=stack.pop();
      for(const b of at[i].nb) if(core.has(b.to)&&!prev.has(b.to)){prev.set(b.to,i);stack.push(b.to);}
    }
    if(prev.size!==core.size)return null;
    for(const last of ends) {
      if(first===last)continue;
      const order=[];
      for(let k=last;k!=null;k=prev.get(k))order.push(k);
      const pos=new Map(order.map((id,i)=>[id,i+1]));
      const het=order.filter(i=>at[i].el!=='C');
      const count=groups.filter(g=>g.el===suffix&&pos.has(g.anchor)).length;
      const rank=[-count,-het.length,-order.length];
      candidates.push({order,pos,het,rank});
    }
  }
  candidates.sort((a,b)=>compare(a.rank,b.rank));
  const bestRank=candidates[0].rank;
  if(-bestRank[1]<(rare?2:4)||-bestRank[2]>99)return null;
  let chosen=null;
  for(const {order,pos,het,rank} of candidates){
    if(compare(rank,bestRank))break;
    if(groups.some(g=>!pos.has(g.anchor)))continue;
    const index=i=>pos.get(i);
    const locs=groups.filter(g=>g.el===suffix).map(g=>index(g.anchor)).sort((a,b)=>a-b);
    const items=groups.filter(g=>g.el!==suffix).map(({el,id,anchor})=>{
      const [en,zh]=halogens[el]||['amino','氨基'];
      return {nm:{en,zh,atoms:[id]},loc:String(index(anchor))};
    });
    const taken=new Set(order.concat(groups.map(g=>g.id)));
    let ok=true;
    for(const i of order)for(const {to} of at[i].nb){
      if(taken.has(to))continue;
      let nm;
      if(at[to].el==='C')nm=api.sub(G,to,i);
      else if(at[to].el==='O'&&at[i].el==='C'){
        const r=api.sub(G,at[to].nb.find(x=>x.to!==i).to,to);
        nm={...api.alkoxy(r),atoms:[to,...r.atoms]};
      } else {ok=false;break;}
      if(!nm.en||!nm.zh||nm.atoms.some(id=>taken.has(id)||id!==to&&at[id].el!=='C')){ok=false;break;}
      nm.atoms.forEach(id=>taken.add(id));
      items.push({loc:String(index(i)),nm});
    }
    if(!ok||taken.size!==at.length)continue;
    const repl=[],sorted=[];
    for(const [el,[en,zh]] of Object.entries(elements)){
      const ls=het.filter(i=>at[i].el===el).map(index);
      if(!ls.length)continue;
      sorted.push(...ls);
      repl.push(ls.join(',')+'-'+(lang==='en'?api.enMult(ls.length)+en:api.zhMult(ls.length)+zh));
    }
    const parts={parent:order.map(id=>[id,String(index(id))]),
      branches:items.map(x=>({loc:x.loc,ids:x.nm.atoms,zh:x.nm.zh,en:x.nm.en})),
      groups:groups.filter(g=>g.el===suffix).map(g=>({loc:String(index(g.anchor)),ids:[g.id]}))};
    const key=[...locs,...het.map(index),...sorted,-items.length,
      ...items.map(x=>+x.loc).sort((x,y)=>x-y),
      ...items.slice().sort((a,b)=>api.alpha(a.nm,b.nm)||a.loc-b.loc).map(x=>+x.loc)];
    if(chosen&&compare(key,chosen.key)>0)continue;
    const n=order.length, c=locs.length;
    const base=lang==='en'?api.stem(n)+(c===1?'an':'ane'):api.stemZh(n)+(c&&n<=10?'':'烷');
    const end=c?'-'+locs.join(',')+'-'+(lang==='en'?api.enMult(c)+(suffix==='O'?'ol':'amine'):api.zhMult(c)+(suffix==='O'?'醇':'胺')):'';
    const name=(items.length?api.prefix(items,lang)+'-':'')+repl.join('-')+base+end;
    if(!chosen||compare(key,chosen.key)<0||name<chosen.name)chosen={name,parts,key};
  }
  if(!chosen)return null;
  return {name:chosen.name,parts:chosen.parts,anion:false,zv:new Set(),P:'skeletalReplacement'};
}
