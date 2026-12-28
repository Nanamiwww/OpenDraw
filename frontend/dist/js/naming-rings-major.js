import {fusionTemplate,interiorLocants} from './naming-fusion.js';
// CCS2017 3.5.5.2(3), printed87-88: composite bridges are enclosed
// substituent names and do not carry the simple-bridge suffix 桥.
export const compositeBridges={OC:['epoxymethano','氧甲叉基'],OCC:['epoxyethano','氧乙叉基'],COC:['methanooxymethano','甲氧甲叉基'],SC:['sulfanomethano','硫甲叉基'],SCC:['sulfanoethano','硫乙叉基'],CSC:['methanosulfanomethano','甲硫甲叉基'],NC:['azanomethano','亚氨甲叉基'],NCC:['azanoethano','亚氨乙叉基'],CNC:['methanoazanomethano','甲亚氨甲叉基']};
// Bounded ring compositions, generated from graph blocks and existing
// numbered parents; never a table of complete compound names.
// IUPAC2013 P-24.5 / P-25.4; CCS2017 3.7.2.2 / 3.5.5.
import {bk,cmpArr,heteroVec,locStr,FUSED,matchTemplate,unmatchedCount,capable} from './naming-rings.js';
const cycleName=['','','','prop','but','pent','hex','hept','oct','non','dec'];
const zhCycle=['','','','丙','丁','戊','己','庚','辛','壬','癸'];
const ringGraph=(sys,ctx)=>new Map(sys.atoms.map(a=>[a,ctx.at[a].nb.filter(x=>sys.set.has(x.to)&&ctx.ringBond.has(bk(a,x.to))).map(x=>x.to)]));
const allSingle=(rs,ctx)=>rs.atoms.every(a=>rs.rnb.get(a).every(b=>ctx.ord(a,b)===1));
const subSystem=(atoms,rnb)=>{const set=new Set(atoms),edges=atoms.reduce((n,a)=>n+rnb.get(a).filter(b=>set.has(b)).length,0)/2;return {atoms,set,nRings:edges-atoms.length+1};};
function component(rs,ctx){
 if(rs.kind==='fused')return {rs,en:rs.base.en,zh:rs.base.zh,mancude:true};
 if(rs.nRings===1&&rs.k>=3&&rs.k<=10){
  if(!allSingle(rs,ctx)){
   if(rs.atoms.some(a=>rs.rnb.get(a).some(b=>ctx.ord(a,b)>2)))return null;
   if(rs.hetero)return rs.hw?.m?{rs,en:rs.hw.m.en,zh:rs.hw.m.zh,mancude:true}:null;
   return {rs,en:'cyclo'+cycleName[rs.k],zh:'环'+zhCycle[rs.k],alkene:true,mancude:false};
  }
  if(!rs.hetero)return {rs,en:'cyclo'+cycleName[rs.k]+'ane',zh:'环'+zhCycle[rs.k]+'烷',mancude:false};
  if(rs.hw?.s){return {rs,en:rs.hw.s.en,zh:rs.hw.s.zh,mancude:false};}
 }
 if(['vb','adamantane'].includes(rs.kind)&&allSingle(rs,ctx)){
  if(rs.kind==='adamantane')return {rs,en:rs.base.en,zh:rs.base.zh,mancude:false};
  const stems={6:['hex','己'],7:['hept','庚'],8:['oct','辛'],9:['non','壬'],10:['dec','癸']};
  const p=stems[rs.k];if(p&&!rs.hetero)return {rs,en:rs.stem.en+p[0]+'ane',zh:rs.stem.zh+p[1]+'烷',mancude:false};
 }
 return null;
}
function ownNumberings(C,sp,ctx){
 let nums=C.rs.numberings;
 if(C.rs.kind==='mono'&&!C.rs.hetero)nums=nums.filter(n=>n.key.get(sp)===1);
 if(C.rs.kind==='mono'&&C.rs.hetero)nums=nums.filter(n=>heteroVec(ctx.el,n.order,n.key).key===C.rs.hkey);
 const min=Math.min(...nums.map(n=>n.key.get(sp)));return nums.filter(n=>n.key.get(sp)===min);
}
export function compositeSpiro(sys,ctx,resolve){
 const rnb=ringGraph(sys,ctx),splits=[];
 for(const sp of sys.atoms){
  if(rnb.get(sp).length!==4)continue;
  const unseen=new Set(sys.atoms.filter(a=>a!==sp)),blocks=[];
  while(unseen.size){const first=unseen.values().next().value,q=[first];unseen.delete(first);for(let i=0;i<q.length;i++)for(const b of rnb.get(q[i]))if(unseen.delete(b))q.push(b);blocks.push(q);}
  if(blocks.length===2)splits.push({sp,blocks});
 }
 if(splits.length!==1)return null;
 if(sys.atoms.some(a=>ctx.at[a].charge||!['C','N','O','S'].includes(ctx.el(a))))return {refuse:'复合螺环暂只支持由 C、N、O、S 组成的中性组分'};
 const {sp,blocks}=splits[0];
 if(ctx.el(sp)!=='C')return {refuse:'此类复合螺环仅支持一个碳螺原子'};
 const systems=blocks.map(b=>subSystem([...b,sp],rnb));
 const oneSimple=systems.filter(s=>s.nRings===1&&s.atoms.length>=3&&s.atoms.length<=10).length===1;
 if(!oneSimple && systems.some(s=>![2,3,4].includes(s.nRings)))return null;
 const Cs=systems.map(s=>component(resolve(s,ctx),ctx));if(Cs.some(c=>!c||!c.zh))return {refuse:'该复合螺环的组分或氢化状态暂不支持'};
 // Allow a pair only when each side has its own complete numbered
 // ring graph and both agree on one neutral, tetrahedral carbon.
 if(ctx.at[sp].h||ctx.at[sp].nb.length!==4||ctx.at[sp].nb.some(e=>e.o!==1))return null;
 if(!oneSimple&&Cs.some(c=>!['fused','vb','adamantane'].includes(c.rs.kind)))return null;
 if(sys.atoms.some(a=>ctx.el(a)==='S'&&(ctx.at[a].h||ctx.at[a].nb.length!==2||ctx.at[a].nb.some(x=>x.o!==1))))return {refuse:'该复合螺环的硫氧化态暂不支持'};
 for(const c of Cs)if(c.alkene){
   // CCS 2017 pp.108-109. A monocyclic alkene in spiro[...] retains
   // its own unsaturation locants. Its junction is fixed at position 1.
   const sites=n=>n.order.slice(1).flatMap((a,i)=>ctx.ord(n.order[i],a)===2?[i+1]:[]);
   const list=ownNumberings(c,sp,ctx);
   list.sort((a,b)=>cmpArr(sites(a),sites(b)));
   if(!list.length)return null;
   const pos=sites(list[0]);
   if(!pos.length||pos.length>4)return null;
   c.options=list.filter(n=>!cmpArr(sites(n),pos));
   c.sites=pos.join(',');
   c.en+=(pos.length>1?'a':'')+'-'+c.sites+'-'+['','ene','diene','triene','tetraene'][pos.length];
   c.zh+='-'+c.sites+'-'+['','烯','二烯','三烯','四烯'][pos.length];
 }
 // P-24.3.2, CCS 2017 p.106: for a spirobi pair at different
 // sites prime only the higher-numbered site. Do not swap the
 // component numberings unless the spiro locants coincide.
 const clean=name=>name.replace(/[^a-z]/gi,'');
 Cs.sort((a,b)=>clean(a.en).localeCompare(clean(b.en),'en')||a.en.localeCompare(b.en,'en',{numeric:true})||
   (ownNumberings(a,sp,ctx)[0]?.key.get(sp)??0)-(ownNumberings(b,sp,ctx)[0]?.key.get(sp)??0));
 if(Cs[1].alkene){
  for(const key of ['zh','en'])Cs[1][key]=Cs[1][key].replace('-'+Cs[1].sites+'-','['+Cs[1].sites+']');
 }
 const [A,B]=Cs,NA=A.options||ownNumberings(A,sp,ctx),NB=B.options||ownNumberings(B,sp,ctx);
 if(!NA.length||!NB.length)return null;
 const sa=NA[0].key.get(sp),sb=NB[0].key.get(sp),numberings=[];
 const same = A.en === B.en;
 for(const [first,second] of same&&sa===sb ? [[NA,NB],[NB,NA]] : [[NA,NB]]) {
  for(const a of first)for(const b of second){
   const key=new Map(a.key);
   for(const [i,l] of b.key)if(i!==sp)key.set(i,(Math.round(l*100000)+100)/100000);
   numberings.push({key,order:[...key.keys()].sort((x,y)=>key.get(x)-key.get(y))});
  }
 }
 // Priming adds one thousandth. Keep any interior superscript digits.
 const prime=locStr((Math.round(sb*100000)+100)/100000);
 const bracket=n=>/^\d/.test(n)?'['+n+']':n;
 // P-16.5.2.2 and the 2019 P-26.2.2.1 correction: component structural
 // locants are enclosed themselves, including in the first component.
 // CCS2017 3.7.2.2 brackets structural locants of the second Chinese
 // component too, while retaining its first component's original form.
 const componentLocants=(n,second=false)=>/^\d+(?:,\d+)*-/.test(n)?n.replace(/^(\d+(?:,\d+)*)-/,'[$1]'):second?bracket(n):n;
 const base = same
  ? {en:`${locStr(sa)},${prime}-spirobi[${componentLocants(A.en)}]`, zh:`${locStr(sa)},${prime}-螺二[${A.zh}]`}
  : {en:`spiro[${componentLocants(A.en)}-${locStr(sa)},${prime}-${componentLocants(B.en,true)}]`, zh:`螺[${A.zh}-${locStr(sa)},${prime}-${componentLocants(B.zh,true)}]`};
 const mancudeAtoms=new Set(Cs.filter(c=>c.mancude).flatMap(c=>c.rs.atoms).filter(a=>a!==sp));
 const namedDouble=new Set();
 for(const c of Cs)if(c.alkene)for(const a of c.rs.atoms){
  const multiple=c.rs.rnb.get(a).filter(b=>ctx.ord(a,b)===2);
  if(multiple.length>1)return {refuse:'环中含累积双键'};
  if(multiple.length)namedDouble.add(bk(a,multiple[0]));
 }
 const saturatedAtoms=new Set(Cs.filter(c=>!c.mancude).flatMap(c=>c.rs.atoms));
 // Preserve the graph-to-component plan through suffix, isotope and
 // stereochemical rendering. Every ring atom occurs once (spiro twice in
 // components, once in the combined numbering); ring bonds stay in place.
 if(numberings.some(n=>n.key.size!==sys.atoms.length)||new Set(Cs.flatMap(c=>c.rs.atoms)).size!==sys.atoms.length)return {refuse:'螺环组件的原子映射不完整'};
 const componentPlan=Cs.map((c,i)=>({parent:c.en,zh:c.zh,atoms:[...c.rs.atoms],spiro:sp,prime:i,numberings:c.rs.numberings}));
 return {...sys,k:sys.atoms.length,rnb,kind:'spiroComposite',style:mancudeAtoms.size?'mancude':'fixed',hetero:sys.atoms.some(a=>ctx.el(a)!=='C'),numberings,base,mancudeAtoms,saturatedAtoms,spiro:sp,componentPlan,namedDouble,twoFused:!oneSimple};
}

export function shortBridgedFused(sys,ctx,extended=false){
 const rnb=ringGraph(sys,ctx);
 if(sys.atoms.some(a=>!['C','N','O','S'].includes(ctx.el(a))||ctx.at[a].charge)||sys.nRings<3||sys.nRings>(extended?6:4))return null;
 const candidates=[],seen=new Set();
 for(const start of sys.atoms){
  if(rnb.get(start).length!==2)continue;
  const walk=(next)=>{const path=[],used=new Set([start]);let prev=start,cur=next;while(rnb.get(cur).length===2){if(used.has(cur))return null;used.add(cur);path.push(cur);const nx=rnb.get(cur).find(b=>b!==prev);prev=cur;cur=nx;}return {path,end:cur};};
  const [l,r]=rnb.get(start).map(walk);if(!l||!r||l.end===r.end)continue;
  const bridge=[...l.path].reverse().concat(start,r.path),key=bridge.slice().sort((a,b)=>a-b).join(',');if(seen.has(key))continue;seen.add(key);
  if(bridge.length>3)continue;
  const bridgeHet=bridge.filter(a=>ctx.el(a)!=='C');
  if(bridgeHet.length>1)continue;
  const drop=new Set(bridge),atoms=sys.atoms.filter(a=>!drop.has(a)),set=new Set(atoms),nb=new Map(atoms.map(a=>[a,rnb.get(a).filter(b=>set.has(b))]));
  if(bridge.some(a=>rnb.get(a).some(b=>ctx.ord(a,b)!==1)))continue;
  let templates;
  if(extended){
   // The former bridge search did not number fused parents with a
   // four-connected peripheral carbon. Use that search only to prove
   // the complete earlier name of an unchanged drawing.
   if(atoms.length>32||atoms.some(a=>nb.get(a).length<2||
       ctx.formerBridge&&nb.get(a).length>3))continue;
   const raw=fusionTemplate(atoms,nb,ctx.el);
   if(!raw||raw.refuse)continue;
   const t=interiorLocants(raw);
   if(!t?.zh||t.refuse)continue;
   templates=[t];
  }else templates=FUSED.filter(t=>!t.sat&&t.atoms.every(a=>a.el==='C'));
  for(const T of templates){
   for(const map of matchTemplate(T,atoms,nb,ctx.el)){
    let bridgeOrder=bridge,ends=[map.get(l.end),map.get(r.end)];
    // P-25.4.3.2.2: an asymmetric composite bridge cites the endpoints
    // in the order of its components. It is not a sorted numeric pair.
    if(bridgeHet.length&&bridge.length>1&&ctx.el(bridge.at(-1))!=='C'){
     bridgeOrder=[...bridge].reverse();ends.reverse();
    }else if((bridge.length===1||!bridgeHet.length||ctx.el(bridge[0])==='C')&&ends[0]>ends[1]){
     bridgeOrder=[...bridge].reverse();ends.reverse();
    }
    const chain=map.get(l.end)>map.get(r.end)?bridge:[...bridge].reverse();
    const keyMap=new Map(map),first=1+Math.max(...[...map.values()].map(x=>Math.floor(x)));
    chain.forEach((a,i)=>keyMap.set(a,first+i));
    candidates.push({T,ends,endSet:[...ends].sort((a,b)=>a-b),key:keyMap,parent:atoms,bridge,bridgeOrder});
   }
  }
 }
 if(!candidates.length)return null;
 // CCS 2017 pp.83–85. Prefer the most rings, then the largest
 // fused skeleton, fewer heteroatoms, lower heteroatom locants,
 // and the largest possible number of noncumulative double bonds.
 for(const c of candidates){
  const het=c.parent.filter(a=>ctx.el(a)!=='C').map(a=>c.key.get(a)).sort((a,b)=>a-b);
  const graph={atoms:c.parent,rnb},cap=capable(graph,ctx);
  const double=(cap.length-unmatchedCount(graph,cap))/2;
  c.rank=[c.T.atoms.length-c.T.bonds.length,-c.parent.length,het.length,...het,extended?-double:0,
    extended&&c.bridge.length>1&&c.bridge.some(a=>ctx.el(a)!=='C')?1:0,...c.endSet,...c.ends];
 }
 candidates.sort((a,b)=>cmpArr(a.rank,b.rank));
 const best=candidates[0],same=candidates.filter(c=>cmpArr(c.rank,best.rank)===0),n=best.bridge.length;
 if(same.some(c=>c.T.en!==best.T.en))return {refuse:'该短桥稠环有多个同级桥分解，编号组合暂不支持'};
 const bridgeKey=c=>c.bridge.slice().sort((a,b)=>a-b).join(',');
 if(new Set(same.map(bridgeKey)).size!==1)return {refuse:'该短桥稠环有多个同级桥分解，编号组合暂不支持'};
 // A heteroatom introduced by a bridge prefix is not part of the fused
 // parent. The parent isotope renderer cannot scope its descriptor here.
 if(best.bridge.some(a=>ctx.el(a)!=='C'&&ctx.at[a].iso)){
  if(!ctx.legacyIsotopeProof)return {refuse:'该短桥的杂原子带有同位素标记，暂不能确定其桥前缀的同位素写法'};
  ctx.legacyIsotopeProof.affected=true;
 }
 const pattern=best.bridgeOrder.map(ctx.el).join(''),hetero=/[NOS]/.test(pattern);
 const bridgeName=!hetero?[['','methano','ethano','propano'][n],['','甲桥','乙桥','丙桥'][n]]:n===1?{O:['epoxy','氧桥'],S:['epithio','硫桥'],N:['epimino','亚氨桥']}[pattern]:compositeBridges[pattern]?.map(x=>'('+x+')');
 if(!bridgeName)return {refuse:'该复合短桥的组成暂不支持'};
 // A benzoheterocycle following the bridge prefix needs a separate
 // locant group. CCS 2017 p.84, 1,7-ethano[4,1,2]benzoxadiazine.
 const joined=s=>s.replace(/^(\d+[a-z]?(?:,\d+[a-z]?)*?)-(?=benz|苯并)/,'[$1]');
 const lead=best.ends.map(locStr).join(',')+'-';
 const base={en:lead+bridgeName[0]+joined(best.T.en),zh:lead+bridgeName[1]+joined(best.T.zh)};
 // P-25.4.3.4.1: after inserting the bridge, maximize noncumulative
 // double bonds in the parent graph. A degree-three bridge endpoint can
 // still take a double bond; a drawn saturated endpoint therefore needs
 // an explicit hydro prefix. Excluding it silently loses two hydrogens.
 const mancudeAtoms=new Set(best.parent);
 const saturatedAtoms=new Set(sys.atoms.filter(a=>!mancudeAtoms.has(a)));
 return {...sys,k:sys.atoms.length,rnb,hetero,kind:'bridgedFused',style:'mancude',base,T:best.T,mancudeAtoms,saturatedAtoms,numberings:same.map(c=>({key:c.key,order:[...c.key.keys()].sort((a,b)=>c.key.get(a)-c.key.get(b))}))};
}

// Generic benzo-fusion descriptor ranking for two-ring N/O parents.
// P-44.2.2.2.3(c,d,e): implicit fusion descriptors count even when a
// retained parent omits them. Derive the b/c/d letter from the actual
// heteromonocycle numbering, then its heteroatom locants. No pair table.
export function benzoFusionRank(rs) {
 if(rs.kind!=='fused'||rs.nRings!==2||rs.T.atoms.some(a=>!['C','N','O'].includes(a.el)))return [];
 const T=rs.T,n=T.atoms.length,cycles=[],seen=new Set();
 for(let s=0;s<n;s++){
  const walk=p=>{const a=p.at(-1);if(p.length>=5&&T.nb[a].includes(s)){const key=p.slice().sort((a,b)=>a-b).join(',');if(!seen.has(key)){seen.add(key);cycles.push(p);}}if(p.length===6)return;for(const b of T.nb[a])if(b>s&&!p.includes(b))walk([...p,b]);};walk([s]);
 }
 const benz=cycles.find(c=>c.length===6&&c.every(a=>T.atoms[a].el==='C'));
 const hc=cycles.find(c=>c.some(a=>T.atoms[a].el!=='C')&&c.filter(a=>benz?.includes(a)).length===2);
 if(!benz||!hc)return [];
 const join=hc.filter(a=>benz.includes(a)),options=[];
 for(let s=0;s<hc.length;s++)for(const d of[1,-1]){
  const order=hc.map((_,j)=>hc[(s+d*j+hc.length*2)%hc.length]),key=new Map(order.map((a,i)=>[a,i+1]));
  const hv=heteroVec(a=>T.atoms[a].el,order,key),p=join.map(a=>key.get(a)).sort((a,b)=>a-b),letter=p[0]===1&&p[1]===hc.length?hc.length:p[0];
  options.push({hv,letter});
 }
 options.sort((a,b)=>cmpArr(a.hv.first,b.hv.first)||cmpArr(a.hv.all,b.hv.all)||cmpArr(a.hv.ord,b.hv.ord)||a.letter-b.letter);
 const best=options[0];return [-best.letter,...best.hv.all.map(x=>-x),...best.hv.ord.map(x=>-x)];
}
