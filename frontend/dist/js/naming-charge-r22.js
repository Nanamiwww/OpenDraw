// CCS 2017 §§6.7.2–6.7.4. Every detached substituent must have
// exactly one boundary. No hydrogen transfers or implicit counterions.
import { repeatedIons } from './naming-ionic-roots.js';

const valence=a=>a.h+a.nb.reduce((n,b)=>n+b.o,0);
const bare=(G,i)=>{
  const a=G.at[i];
  return !a.iso&&!a.rad&&!Object.keys(a.hiso||{}).length&&!G.cipA.has(i);
};
const result=(lang,en,zh,P)=>({name:lang==='zh'?zh:en,anion:false,P,zv:new Set()});
const cmp=(a,b)=>{
  for(let k=0;k<Math.min(a.length,b.length);k++)if(a[k]!==b[k])return a[k]-b[k];
  return a.length-b.length;
};

// Saturated 1-azoniabicyclo skeleton. All three paths from N must
// independently terminate at the same CH. No path may leave the ring.
function bridge(G,lang,api,n){
  const at=G.at,a=at[n];
  if(a.el!=='N'||a.charge!==1||valence(a)!==4||a.nb.length<3||
     !bare(G,n)||a.nb.some(b=>b.o!==1))return;
  const paths=[];
  for(const start of a.nb){
    let prev=n,i=start.to;const path=[];
    while(i!==n&&path.length<at.length) {
      const atom=at[i];
      if(atom.el!=='C'||atom.charge||valence(atom)!==4||atom.nb.some(b=>b.o!==1)||!bare(G,i))break;
      if(atom.nb.length===3){paths.push({path,end:i,start:start.to});break;}
      if(atom.nb.length!==2)break;
      path.push(i);
      const next=atom.nb.find(b=>b.to!==prev).to;
      prev=i;i=next;
    }
  }
  const counts=new Map();
  for(const p of paths)counts.set(p.end,(counts.get(p.end)||0)+1);
  const end=paths.find(p=>counts.get(p.end)===3)?.end;
  if(end==null)return;
  const actual=paths.filter(p=>p.end===end);
  const ring=new Set([n,end,...actual.flatMap(p=>p.path)]);
  const lengths=actual.map(p=>p.path.length).sort((a,b)=>b-a);
  if(lengths[1]===0||ring.size!==2+lengths.reduce((a,b)=>a+b)||ring.size>30)return;
  const ext=a.nb.filter(b=>!ring.has(b.to));
  if(ext.length+a.h!==1)return;
  const arm=ext.length?api.sub(G,ext[0].to,n):null;
  if(ring.size+(arm?.atoms.length||0)!==at.length||arm?.atoms.some(i=>ring.has(i)))return;
  api.validate(G,arm?.st||new Set());
  const pre=l=>arm?api.prefix([{nm:arm,loc:1}],l)+'-':'';
  const index='['+lengths.join('.')+']';
  return result(lang,pre('en')+'1-azoniabicyclo'+index+api.stem(ring.size)+'ane',
    lang==='zh'?pre('zh')+'1-氮正离子杂双环'+index+api.stemZh(ring.size)+'烷':null,'azoniabicyclo');
}

// A diazene dication, a diazane dication, an inner diazaniumide or
// a diazaniumsulfonate. The latter two have distinct charge locants.
function pairedNitrogen(G,lang,api,charges){
  const at=G.at;
  let [x,y]=charges;
  if(at[x].charge<0)[x,y]=[y,x];
  const a=at[x],b=at[y];
  if(a.el!=='N'||a.charge!==1||valence(a)!==4)return;
  let other=y,core=[x,y],kind;
  if(b.el==='N'){
    const order=a.nb.find(p=>p.to===y)?.o;
    if(!order||![1,2].includes(order))return;
    if(b.charge===1&&valence(b)===4)kind=order===2?'ene':'ane';
    else if(b.charge===-1&&order===1&&valence(b)===2)kind='ide';
    else return;
  }else if(b.el==='O'&&b.charge===-1&&b.nb.length===1&&valence(b)===1){
    const s=b.nb[0].to,S=at[s];
    if(S.el!=='S'||S.nb.length!==4||S.h)return;
    const ox=S.nb.filter(e=>e.o===2&&at[e.to].el==='O'&&at[e.to].nb.length===1&&!at[e.to].h);
    other=S.nb.find(e=>e.o===1&&at[e.to].el==='N')?.to;
    if(other==null||other===x||ox.length!==2||valence(at[other])!==3||!a.nb.some(e=>e.to===other&&e.o===1))return;
    core.push(other,s,...ox.map(e=>e.to));
    kind='sulfonate';
  }else return;
  if(core.some(i=>!bare(G,i)))return;
  const items=[],used=new Set(core),st=new Set();
  for(const i of [x,other])for(const {o,to} of at[i].nb){
    if(core.includes(to))continue;
    if(o!==1||at[to].el!=='C')return;
    const nm=api.sub(G,to,i);
    if(nm.atoms.some(j=>used.has(j)))return;
    nm.atoms.forEach(j=>used.add(j));nm.st?.forEach(k=>st.add(k));
    items.push({nm,at:i});
  }
  if(used.size!==at.length||!items.length)return;
  api.validate(G,st);
  const asFirst=i=>items.map(u=>({...u,loc:u.at===i?1:2}));
  const rank=parts=>parts.map(p=>p.loc).sort().concat([...parts].sort((a,b)=>api.alpha(a.nm,b.nm)||a.loc-b.loc).map(p=>p.loc));
  const first=asFirst(x),second=asFirst(other);
  const substituents=kind==='ide'?second:kind==='sulfonate'?first:cmp(rank(first),rank(second))<=0?first:second;
  const full=kind==='ene'&&items.length===4&&items.every(p=>p.nm.en===items[0].nm.en);
  const prefix=full?api.mono(items.map(t=>t.nm))[lang]:api.prefix(substituents,lang);
  if(!prefix)return;
  const words={
    ide:['diazan-2-ium-1-ide','二氮烷-2-正离子-1-负离子'],
    sulfonate:['diazan-1-ium-2-sulfonate','二氮烷-1-正离子-2-磺酸根离子'],
    ene:['diazene-1,2-diium','二氮烯-1,2-双正离子'],
    ane:['diazane-1,2-diium','二氮烷-1,2-双正离子']
  }[kind];
  return result(lang,prefix+words[0],prefix+words[1],'chargedDiazane');
}

function organicIon(G,lang,api,charges,cap){
  const at=G.at;
  const sign=Math.sign(at[charges[0]].charge);
  if(charges.some(i=>at[i].el!=='C'||Math.sign(at[i].charge)!==sign||
    valence(at[i])+Math.abs(at[i].charge)!==4||!bare(G,i)))return;
  const roots=charges.flatMap(i=>Array(Math.abs(at[i].charge)).fill(i));
  if(roots.length>3||at.some(a=>!['C','F','Cl','Br','I','O','S','N'].includes(a.el)))return;
  const {en,zh,part,acyl}=cap(G,roots,lang)||{};
  if(!en||!zh)return;
  if(roots.length===1){
    if(acyl)return en.endsWith('yl')&&/酰基?$/.test(zh)?result(lang,en+'ium',zh.replace(/基?$/,'基正离子'),'acylium'):null;
    if(!en.endsWith('yl')||!zh.endsWith('基'))return;
    let name;
    if(part?.type==='chain' && part.size>=3 && !part.v.ene.length && !part.v.yne.length && part.v.suffix[0]===1 &&
      en.endsWith(api.stem(part.size)+'yl'))name=en.slice(0,-2)+'an-1-'+(sign>0?'ylium':'ide');
    else if(sign>0)name=en.replace(/benzyl$/,'phenylmethyl')+'ium';
    else if(en.endsWith('benzyl'))name=en.slice(0,-6)+'phenylmethanide';
    else if(en.endsWith('phenyl'))name=en.slice(0,-6)+'benzenide';
    else if(en.endsWith('-yl'))name=en.slice(0,-2)+'ide';
    else if(part && (part.type==='chain'||part.rs?.kind==='mono') && !part.v.ene.length&&!part.v.yne.length)
      name=en.slice(0,-2)+'anide';
    else return;
    return result(lang,name,zh+(sign>0?'正离子':'负离子'),'carbonIon');
  }
  const n=roots.length,loc=part.v.suffix.join(','),same=charges.length===1;
  if(!loc||part.info.pg!==n||part.v.suffix.length!==n)return;
  const suffix=sign>0?['','','bis','tris'][n]+'(ylium)':api.enMult(n)+'ide';
  const kind=n===2?(same?'亚基':'叉基'):'爪基';
  const end=repeatedIons[n]+(sign>0?'正离子':'负离子');
  return result(lang,en+suffix,zh+kind+end,'multipleCarbonIon');
}

export function chargeName(G,lang,api,cap,sulfonyl,saltComponent){
  const charges=G.at.flatMap((a,i)=>a.charge?[i]:[]);
  if(!charges.length||G.squarePlanar||G.at.some(a=>a.rad||a.nb.some(b=>b.o===9)))return;
  if(charges.length===1 && G.at[charges[0]].el==='S')return sulfonyl(G,charges[0],lang);
  if(charges.length===1 && G.at[charges[0]].el==='N')return bridge(G,lang,api,charges[0]);
  if(charges.length===2 && charges.some(i=>G.at[i].el==='N'))return pairedNitrogen(G,lang,api,charges);
  // A separated organometallic pair is not evidence for a C–metal bond.
  if(!saltComponent)return organicIon(G,lang,api,charges,cap);
}
