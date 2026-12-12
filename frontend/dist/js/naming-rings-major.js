// Bounded ring compositions, generated from graph blocks and existing
// numbered parents; never a table of complete compound names.
// IUPAC2013 P-24.5 / P-25.4; CCS2017 3.7.2.2 / 3.5.5.
import {bk,cmpArr,heteroVec,locStr,LOC,FUSED,matchTemplate} from './naming-rings.js';
const cycleName=['','','','prop','but','pent','hex','hept'];
const zhCycle=['','','','丙','丁','戊','己','庚'];
const ringGraph=(sys,ctx)=>new Map(sys.atoms.map(a=>[a,ctx.at[a].nb.filter(x=>sys.set.has(x.to)&&ctx.ringBond.has(bk(a,x.to))).map(x=>x.to)]));
const allSingle=(rs,ctx)=>rs.atoms.every(a=>rs.rnb.get(a).every(b=>ctx.ord(a,b)===1));
const subSystem=(atoms,rnb)=>{const set=new Set(atoms),edges=atoms.reduce((n,a)=>n+rnb.get(a).filter(b=>set.has(b)).length,0)/2;return {atoms,set,nRings:edges-atoms.length+1};};
function component(rs,ctx){
 if(rs.kind==='fused')return {rs,en:rs.base.en,zh:rs.base.zh,mancude:true};
 if(rs.nRings===1&&rs.k>=3&&rs.k<=7&&allSingle(rs,ctx)){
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
 const oneSimple=systems.filter(s=>s.nRings===1&&s.atoms.length>=3&&s.atoms.length<=7).length===1;
 if(!oneSimple && systems.some(s=>![2,3].includes(s.nRings)))return null;
 const Cs=systems.map(s=>component(resolve(s,ctx),ctx));if(Cs.some(c=>!c||!c.zh))return {refuse:'该复合螺环的组分或氢化状态暂不支持'};
 if(!oneSimple){
  // First two-fused-component family: graph-recognized numbered parents,
  // not a fluorescein/Rhodamine molecule lookup. Unknown combinations
  // remain outside the scope even when each component has a known name.
  const parents=Cs.map(c=>c.en).sort();
  const pairs=new Map([
   ['2-benzofuran|xanthene',{'2-benzofuran':1,xanthene:9}],
   ['1-benzofuran|xanthene',{'1-benzofuran':2,xanthene:9}],
   ['2-benzothiophene|xanthene',{'2-benzothiophene':1,xanthene:9}],
   ['2-benzofuran|thioxanthene',{'2-benzofuran':1,thioxanthene:9}],
   ['isoindole|xanthene',{isoindole:1,xanthene:9}],
   ['indole|xanthene',{indole:3,xanthene:9}],
  ]);
  // A neutral fluorene, xanthene or thioxanthene can share its 9-carbon
  // with any of these three parents. The two component orientations are
  // equivalent until a substituent, suffix or isotope selects one below.
  const atNine = parents.every(p => ['fluorene','xanthene','thioxanthene'].includes(p));
  const plan = atNine ? Object.fromEntries(parents.map(p => [p,9])) : pairs.get(parents.join('|'));
  if(!plan||Cs.some(c=>c.rs.kind!=='fused'))return {refuse:'该双稠环螺合组件组合暂不支持'};
  // The numbered spiro connection belongs to the approved pair. Do not
  // infer an arbitrary connection merely because the two parents exist.
  if(Cs.some(c=>!ownNumberings(c,sp,ctx).some(n=>n.key.get(sp)===plan[c.en])))return {refuse:'该双稠环螺合连接位次暂不支持'};
  if(sys.atoms.some(a=>ctx.el(a)==='S'&&(ctx.at[a].h||ctx.at[a].nb.length!==2||ctx.at[a].nb.some(x=>x.o!==1))))return {refuse:'该复合螺环的硫氧化态暂不支持'};
  if(sys.atoms.some(a=>ctx.el(a)==='N'&&(
   !((ctx.at[a].h===1&&ctx.at[a].nb.length===2)||(ctx.at[a].h===0&&ctx.at[a].nb.length===3))||
   ctx.at[a].nb.some(x=>x.o!==1||!sys.set.has(x.to)&&ctx.el(x.to)!=='C')||
   !ctx.at[a].nb.some(x=>ctx.el(x.to)==='C'&&ctx.at[x.to].nb.some(y=>y.o===2&&['O','S'].includes(ctx.el(y.to))&&!sys.set.has(y.to)))
  )))return {refuse:'该复合螺环的氮暂支持中性内酰胺、硫代内酰胺及N-碳取代物'};
 }
 if(Cs.some(c=>c.rs.kind==='mono'&&!allSingle(c.rs,ctx)))return {refuse:'复合螺环的单环组分须为饱和的 3–7 元环'};
 Cs.sort((a,b)=>a.en.replace(/[^a-z]/gi,'').localeCompare(b.en.replace(/[^a-z]/gi,'')));
 const [A,B]=Cs,NA=ownNumberings(A,sp,ctx),NB=ownNumberings(B,sp,ctx);
 if(!NA.length||!NB.length)return null;
 const sa=NA[0].key.get(sp),sb=NB[0].key.get(sp),numberings=[];
 const same = A.en === B.en;
 for(const [first,second] of same ? [[NA,NB],[NB,NA]] : [[NA,NB]]) {
  for(const a of first)for(const b of second){
   const key=new Map(a.key);
   for(const [i,l] of b.key)if(i!==sp)key.set(i,LOC(Math.floor(l),Math.round((l%1)*100),1));
   numberings.push({key,order:[...key.keys()].sort((x,y)=>key.get(x)-key.get(y))});
  }
 }
 const prime=locStr(LOC(Math.floor(sb),Math.round((sb%1)*100),1));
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
 const saturatedAtoms=new Set(Cs.filter(c=>!c.mancude).flatMap(c=>c.rs.atoms));
 // Preserve the graph-to-component plan through suffix, isotope and
 // stereochemical rendering. Every ring atom occurs once (spiro twice in
 // components, once in the combined numbering); ring bonds stay in place.
 if(numberings.some(n=>n.key.size!==sys.atoms.length)||new Set(Cs.flatMap(c=>c.rs.atoms)).size!==sys.atoms.length)return {refuse:'螺环组件的原子映射不完整'};
 const componentPlan=Cs.map((c,i)=>({parent:c.en,zh:c.zh,atoms:[...c.rs.atoms],spiro:sp,prime:i,numberings:c.rs.numberings}));
 return {...sys,k:sys.atoms.length,rnb,kind:'spiroComposite',style:mancudeAtoms.size?'mancude':'fixed',hetero:sys.atoms.some(a=>ctx.el(a)!=='C'),numberings,base,mancudeAtoms,saturatedAtoms,spiro:sp,componentPlan,twoFused:!oneSimple};
}

export function shortBridgedFused(sys,ctx){
 const rnb=ringGraph(sys,ctx);
 if(sys.atoms.some(a=>!['C','N','O','S'].includes(ctx.el(a))||ctx.at[a].charge)||sys.nRings<3||sys.nRings>4)return null;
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
  for(const T of FUSED.filter(t=>!t.sat&&t.atoms.every(a=>a.el==='C'))){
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
 const rank=c=>[c.T.bonds.length-c.T.atoms.length+1,c.T.atoms.length];candidates.sort((a,b)=>cmpArr(rank(b),rank(a))||cmpArr(a.endSet,b.endSet)||cmpArr(a.ends,b.ends));
 const best=candidates[0],same=candidates.filter(c=>c.T.en===best.T.en&&cmpArr(c.ends,best.ends)===0),n=best.bridge.length;
 const bridgeKey=c=>c.bridge.slice().sort((a,b)=>a-b).join(',');
 if(new Set(same.map(bridgeKey)).size!==1)return {refuse:'该短桥稠环有多个同级桥分解，编号组合暂不支持'};
 // A heteroatom introduced by a bridge prefix is not part of the fused
 // parent. The parent isotope renderer cannot scope its descriptor here.
 if(best.bridge.some(a=>ctx.el(a)!=='C'&&ctx.at[a].iso)){
  if(!ctx.legacyIsotopeProof)return {refuse:'该短桥的杂原子带有同位素标记，暂不能确定其桥前缀的同位素写法'};
  ctx.legacyIsotopeProof.affected=true;
 }
 const pattern=best.bridgeOrder.map(ctx.el).join(''),hetero=/[NOS]/.test(pattern);
 // CCS2017 3.5.5.2(3), printed87-88: composite bridges are enclosed
 // substituent names and do not carry the simple-bridge suffix 桥.
 const composite={OC:['epoxymethano','氧甲叉基'],OCC:['epoxyethano','氧乙叉基'],COC:['methanooxymethano','甲氧甲叉基'],SC:['sulfanomethano','硫甲叉基'],SCC:['sulfanoethano','硫乙叉基'],CSC:['methanosulfanomethano','甲硫甲叉基'],NC:['azanomethano','亚氨甲叉基'],NCC:['azanoethano','亚氨乙叉基'],CNC:['methanoazanomethano','甲亚氨甲叉基']};
 const bridgeName=!hetero?[['','methano','ethano','propano'][n],['','甲桥','乙桥','丙桥'][n]]:n===1?{O:['epoxy','氧桥'],S:['epithio','硫桥'],N:['epimino','亚氨桥']}[pattern]:composite[pattern]?.map(x=>'('+x+')');
 if(!bridgeName)return {refuse:'该复合短桥的组成暂不支持'};
 const base={en:best.ends.map(locStr).join(',')+'-'+bridgeName[0]+best.T.en,zh:best.ends.map(locStr).join(',')+'-'+bridgeName[1]+best.T.zh};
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
