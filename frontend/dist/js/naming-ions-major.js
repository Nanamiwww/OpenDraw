// Ion extensions use a graph already recognized by the caller. This module
// never chooses a common ion name from a formula and never changes atoms.
import { hydrideCations, ionicBridges } from './naming-ionic-roots.js';
const ionRoot = new Map(hydrideCations.map(row=>[row[0],row]));
const ammonium = ['N',4,'ammonium','铵'];
const heavyGroup14 = new Map([['Ge',['germyl','锗']],['Sn',['stannyl','锡']],['Pb',['plumbyl','铅']]]);
const sup = n => String(n).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
const sub = n => String(n).replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[+d]);
const hLabels = a => Object.entries(a.hiso || {}).filter(([,n])=>n>0).sort((a,b)=>+a[0]-b[0]);

// For an internal salt the carboxylate or sulfonate is senior. Name
// a terminal =NH2+ at its drawn atom, without moving a hydrogen or
// changing resonance. Nitro and amine-oxide oxygens do not qualify.
export function hasAnionicAcid(at){
  return at.some(a=>{
    if(a.el!=='O'||a.charge!==-1||a.nb.length!==1||a.nb[0].o!==1)return false;
    const centre=at[a.nb[0].to];
    return ['C','S'].includes(centre.el)&&centre.nb.some(x=>x.o===2&&at[x.to].el==='O');
  });
}

// Protonated amino acids and their esters can retain a second
// positive site (e.g. guanidinium). The aminium suffix still needs
// its own locant and the charged imine stays in the substituent.
export function amidiniumPrefix(at){
  if(hasAnionicAcid(at))return true;
  return at.some(a=>a.el==='N'&&a.charge===1&&a.h===3&&a.nb.length===1&&a.nb[0].o===1&&
    at[a.nb[0].to].el==='C'&&at[a.nb[0].to].nb.some(({o,to})=>{
      const acid=at[to];
      return o===1&&acid.el==='C'&&!acid.charge&&acid.nb.some(b=>b.o===2&&at[b.to].el==='O')&&
        acid.nb.some(b=>b.o===1&&at[b.to].el==='O'&&!at[b.to].charge);
    }));
}

export function inorganicIsotopeInfo(G, base, refuse) {
  const labelled = G.at.some(a=>a.iso || hLabels(a).length);
  if (!labelled) return { en:base.en, zh:base.zh, isotopeKey:null, isotope:false };
  // At this point the full accepted graph (including H/charge/bond order)
  // has matched. Only its explicitly supported resonance forms may share
  // isotope-site orbits; formal charge/double-bond placement is not a locant.
  const role = a => JSON.stringify([a.el,a.h,a.nb.length,a.nb.map(x=>{
    const b=G.at[x.to];return [b.el,b.h,b.nb.length];
  }).sort()]);
  const elements = new Set(G.at.map(a=>a.el));
  for(const el of elements) {
    const atoms=G.at.filter(a=>a.el===el);
    if(!atoms.some(a=>a.iso)) continue;
    const sameEverywhere=atoms.every(a=>a.iso===atoms[0].iso) && !!atoms[0].iso;
    if(!sameEverywhere && new Set(atoms.map(role)).size>1)
      refuse('该无机组分的核素位置需要明确位次，暂不支持');
  }
  const nuc = new Map();
  const add = (el,mass,count,hydrogenNeedsCount=false) => {
    const k=el+':'+mass;
    if(!nuc.has(k))nuc.set(k,{el,mass,count:0,hydrogenNeedsCount:false});
    const n=nuc.get(k);n.count+=count;n.hydrogenNeedsCount ||= hydrogenNeedsCount;
  };
  for(const a of G.at) {
    if(a.iso)add(a.el,a.iso,1);
    for(const [mass,count]of hLabels(a))add('H',+mass,count,a.h>1);
  }
  const list=[...nuc.values()].sort((a,b)=>a.el<b.el?-1:a.el>b.el?1:a.mass-b.mass);
  const descriptor=xs=>xs.length?'('+xs.map(n=>sup(n.mass)+n.el+(n.count>1||n.hydrogenNeedsCount?sub(n.count):'')).join(',')+')':'';
  const hydrogenSalt=/^((?:di)?hydrogen) (.+)$/.exec(base.en);
  let en,zh;
  if(hydrogenSalt) {
    const hd=descriptor(list.filter(n=>n.el==='H')),heavy=descriptor(list.filter(n=>n.el!=='H'));
    en=hd+hydrogenSalt[1]+' '+heavy+hydrogenSalt[2];
    // CCS 2017 6.5.4.1 puts remaining hydrogen after the acid name;
    // 9.2.2 puts its isotope descriptor before that affected part.
    const zhH=/(二?氢)$/.exec(base.zh);
    if(!zhH)refuse('该无机组分的核素名称暂不支持');
    zh=heavy+base.zh.slice(0,-zhH[1].length)+hd+zhH[1];
  }else en=descriptor(list)+base.en,zh=descriptor(list)+base.zh;
  const sites=G.at.map(a=>[role(a),a.iso||0,hLabels(a)]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return {en,zh,isotope:true,isotopeKey:JSON.stringify([base.key,sites])};
}

// Every branch below starts with a valence/charge/H pattern in the actual
// input. Neutral capped graphs are naming intermediates only; they neither
// change the input nor move a proton between its atoms.
const labelled = a => !!a.iso || hLabels(a).length > 0;
const valence = a => a.h + a.nb.reduce((n,x)=>n+x.o,0);
const keyB = (a,b) => Math.min(a,b)*4096+Math.max(a,b);
const copyGraph = G => ({...G,at:G.at.map(a=>({...a,hiso:{...a.hiso},nb:a.nb.map(x=>({...x}))})),cipA:new Map(G.cipA),cipB:new Map(G.cipB)});
const alphaKey = s => s.replace(/\([^()]*[⁰¹²³⁴⁵⁶⁷⁸⁹][A-Z][^()]*\)/g,'').replace(/^\([^)]*\)-/,'').replace(/[^a-z]/gi,'').toLowerCase();
const compare = (a,b) => alphaKey(a.en)<alphaKey(b.en)?-1:alphaKey(a.en)>alphaKey(b.en)?1:a.en<b.en?-1:a.en>b.en?1:0;
const permutations = a => a.length<2?[a]:a.flatMap((x,i)=>permutations(a.filter((_,j)=>j!==i)).map(p=>[x,...p]));

// A charged centre can carry a neutral main-group substituent. Only
// route specialised nitrogen branches here. Keep ordinary alkylamines,
// imines, ring nitrogens and hydrazines in their existing parent rules.
function isCyclicAmine(at,a){
  if(a.charge||a.h||a.nb.length!==3||a.nb.some(b=>b.o!==1))return false;
  const sides=a.nb.filter(x=>at[x.to].el==='C');
  if(sides.length!==2)return false;
  const seen=new Set([sides[0].to]);
  for(const i of seen)for(const x of at[i].nb)if(at[x.to]!==a)seen.add(x.to);
  return seen.has(sides[1].to);
}

function oniumParent(at,a){
  if(a.charge!==1||!a.nb.length||a.nb.some(x=>x.o!==1))return null;
  if(a.el!=='N')return ionRoot.get(a.el);
  return a.nb.some(({to})=>{
    const b=at[to];
    if(b.el==='C')return b.nb.some(x=>x.o===2&&['O','S'].includes(at[x.to].el)||
      b.h===2&&x.o===1&&heavyGroup14.has(at[x.to].el));
    if(b.el==='N')return b.nb.some(x=>x.o===2&&at[x.to].el==='N'&&at[x.to].charge===1)||
      isCyclicAmine(at,b);
    return b.el!=='Si'&&!b.charge;
  })?ammonium:null;
}

export function hasSubstitutedOnium(at){
  if(!at.some(a=>oniumParent(at,a)))return false;
  const charge=at.reduce((s,a)=>s+a.charge,0);
  return charge===1||charge===2&&at.filter(a=>a.charge===1&&ionRoot.has(a.el)).length===2;
}

// The only extra charged atoms allowed in this rule are matched pairs
// in an intact, neutral azido or isocyano group. The fragment parser
// must still recognise every atom and its attachment to the parent.
function hasSeparateCharge(at,centre){
  const left=new Set(at.flatMap((a,i)=>a.charge&&i!==centre?[i]:[]));
  for(const i of left){
    const a=at[i];
    if(a.el!=='N'||a.charge!==1||a.h||a.nb.length!==2)continue;
    const end=a.nb.find(x=>left.has(x.to)&&at[x.to].charge===-1);
    if(!end)continue;
    const b=at[end.to],other=a.nb.find(x=>x!==end);
    if(b.h||b.nb.length!==1||at[other.to].charge!==0)continue;
    if((b.el==='C'&&end.o===3&&other.o===1)||
       (b.el==='N'&&end.o===2&&other.o===2&&at[other.to].el==='N')){
      left.delete(i);left.delete(end.to);
    }
  }
  return left.size>0;
}

export function nameOrganicIonMajor(G, lang, api) {
  const {sub:fragment,directSub,mono,neutral,refuse,enMult,enBis,zhMult,enclose}=api;
  const at=G.at, q=at.reduce((n,a)=>n+a.charge,0);
  const reject = reason => refuse(reason);
  const noCoreStereo = core => {
    if(core.some(i=>G.cipA.has(i))||[...G.cipB.keys()].some(k=>core.includes(Math.floor(k/4096))&&core.includes(k%4096)))reject('该离子中心的指定构型暂不支持');
  };
  const noCoreLabels = core => {
    if(core.some(i=>labelled(at[i])))reject('该离子中心的核素位次暂不支持');
    noCoreStereo(core);
  };
  const coreIsotope = (core,locOf,cite=false) => {
    const d=api.iso(G,core,locOf,cite);
    if(d?.fail||core.some(i=>labelled(at[i])&&!d?.atoms.includes(i)))reject('该离子中心的核素位次暂不支持');
    return d?.text||'';
  };
  const cover = (core,parts,extra=[]) => {
    const covered=new Set([...core,...extra]),st=new Set();
    for(const part of parts){
      if(!Array.isArray(part.atoms)||part.atoms.some(i=>covered.has(i)))reject('离子取代基不能无损分开');
      for(const i of part.atoms)covered.add(i);
      for(const k of part.st||[])st.add(k);
    }
    if(covered.size!==at.length)reject('离子名称未覆盖全部连接结构');
    return st;
  };
  const checkInformation = (st,core,extra=[]) => {
    const handled=new Set([...core,...extra]);
    for(let i=0;i<at.length;i++)if(labelled(at[i])&&!handled.has(i)&&!st.has('i'+i))reject('离子取代基的核素信息无法完整写出');
    for(const i of G.cipA.keys())if(!handled.has(i)&&!st.has('a'+i))reject('离子取代基的指定构型无法完整写出');
    for(const k of G.cipB.keys())if(!(handled.has(Math.floor(k/4096))&&handled.has(k%4096))&&!st.has('b'+k))reject('离子连接处的双键构型暂不支持');
  };
  // CCS 2017 §6.6.1.1. A single Ge/Sn/Pb site may be attached
  // directly or through a methylene. Verify its monovalent boundary
  // and retain every organic arm independently of the central element.
  const heavyBranch=(i,from)=>{
    const spacer=at[i].el==='C';
    if(spacer&&(at[i].h!==2||at[i].charge||at[i].nb.length!==2||at[i].nb.some(x=>x.o!==1)))return null;
    const id=spacer?at[i].nb.find(x=>x.to!==from)?.to:i;
    const a=at[id],words=heavyGroup14.get(a?.el);
    if(!words)return null;
    const skip=spacer?i:from,arms=a.nb.filter(x=>x.to!==skip);
    if(a.charge||a.rad||valence(a)!==4||a.nb.some(x=>x.o!==1)||arms.some(x=>at[x.to].el!=='C'))
      reject('该主族取代基的价态或连接方式尚未覆盖');
    const core=spacer?[i,id]:[id];
    noCoreLabels(core);
    const subs=arms.map(x=>fragment(G,x.to,id)),m=mono(subs);
    const atoms=core.concat(subs.flatMap(x=>x.atoms));
    if(new Set(atoms).size!==atoms.length)reject('该主族取代基不能无损分开');
    const en=m.en+words[0],zh=m.zh==null?null:m.zh+(subs.length?'':'甲')+words[1]+'基';
    const wrap=x=>subs.length?enclose(x):x;
    return {en:spacer?wrap(en)+'methyl':en,zh:spacer&&zh?wrap(zh)+'甲基':zh,zhWhy:m.zhWhy,
      compound:spacer||!!subs.length,hasLoc:m.hasLoc,
      atoms,st:new Set(subs.flatMap(x=>[...x.st]))};
  };
  const branch = (i,from) => {
    const main=heavyBranch(i,from);
    if(main)return main;
    const site=at[i],carbon=site.el==='C';
    const acyl=carbon&&site.nb.some(x=>x.o===2&&['O','S'].includes(at[x.to].el));
    // Carbonates and carbamates have a second heteroatom at C=O.
    // Preserve it when naming an alkoxycarbonyl or carbamoyl branch.
    const bonded=!carbon&&!(site.el==='N'&&isCyclicAmine(at,site))||acyl&&site.nb.some(x=>x.o===1&&x.to!==from&&['O','N'].includes(at[x.to].el));
    return fragment(G,i,from,1,null,bonded?'bonded':acyl?'acyl':'sub');
  };
  const result=(name,P,options={})=>({name,P,anion:false,zv:new Set(),...options});
  const getZh = m => {if(m.zh==null)reject(m.zhWhy||'该离子取代基的中文名称暂不支持');return m.zh;};
  // A mere pair of positive charges is not proof of two identical
  // units. Follow the whole unsubstituted chain, check all other
  // branches and require the same parent and substituents at both ends.
  if(q===2&&!G.cipA.size&&!G.cipB.size&&!at.some(labelled)){
    const centres=at.flatMap((a,i)=>a.charge?[i]:[]),[u,v]=centres,root=ionRoot.get(at[u]?.el);
    if(centres.length===2&&root&&centres.every(i=>oniumParent(at,at[i])===root&&
       at[i].nb.length===root[1]&&at[i].nb.every(x=>at[x.to].el==='C'))){
      const paths=[];
      for(const edge of at[u].nb){
        let last=u,id=edge.to;
        const path=[];
        while(at[id].el==='C'&&at[id].h===2&&at[id].nb.length===2&&path.length<ionicBridges.length){
          path.push(id);
          const next=at[id].nb.find(x=>x.to!==last&&x.o===1);
          if(!next)break;
          last=id;id=next.to;
        }
        if(id===v&&path.length)paths.push(path);
      }
      if(paths.length===1){
        const path=paths[0],core=[u,v,...path],arms=i=>at[i].nb.filter(x=>!core.includes(x.to)).map(x=>branch(x.to,i));
        const a=arms(u),b=arms(v),all=[...a,...b];
        if(a.length===root[1]-1&&b.length===a.length&&all.every(p=>p.en===a[0].en&&!p.compound&&!p.hasLoc)){
          const st=cover(core,all);checkInformation(st,core);
          const m=mono(a),[z,e]=ionicBridges[path.length-1];
          const name=lang==='en'?e+'bis'+enclose(m.en+root[2]):z+'二'+enclose(getZh(m)+root[3]+'正离子');
          return result(name,'majorOnium');
        }
      }
    }
  }
  const carbonCations=at.map((a,i)=>({a,i})).filter(({a})=>a.el==='C'&&a.charge===1);
  if(carbonCations.length){
    const {a,i}=carbonCations[0];
    if(carbonCations.length!==1||q!==1||at.some((x,j)=>x.charge&&j!==i)||a.h||a.nb.length!==3||a.nb.some(x=>x.o!==1)||valence(a)!==3)
      reject('该碳正离子的电荷、氢或连接形态暂不支持');
    noCoreStereo([i]);
    const H=copyGraph(G);H.at[i].charge=0;H.at[i].h=1;
    return api.carbonCation(H,i,lang);
  }
  // Single, positively charged hydride parent (CCS 2017 Table 6-13).
  // Neutral ylides, borane adducts and multiple charge centres must not
  // pass. Ring closures fail the one-boundary fragment/coverage checks.
  const os=q===1 ? at.map((a,i)=>({a,i,root:oniumParent(at,a)})).filter(({a,root})=>root&&valence(a)===root[1]) : [];
  if(os.length){
    if(os.length!==1||hasSeparateCharge(at,os[0].i))reject('多个离子中心的该类组合暂不支持');
    const {a,i}=os[0];
    if(a.nb.some(x=>!['C','Si','Ge','Sn','Pb','F','Cl','Br','I','N','O','P','S','Se','Te'].includes(at[x.to].el)))reject('当前规则尚未覆盖该正离子中心的连接类型');
    const isotope=coreIsotope([i],()=>null),stereo=G.cipA.has(i)?'('+G.cipA.get(i)+')-':'';
    const parts=a.nb.map(x=>branch(x.to,i)),st=cover([i],parts);checkInformation(st,[i]);
    const m=mono(parts), [,,en,zh]=os[0].root;
    return result(stereo+(lang==='en'?m.en+isotope+en:getZh(m)+isotope+zh+(a.el==='N'?'':'正离子')),'majorOnium');
  }
  // Two N atoms joined by one single bond. Charge location fixes N-1;
  // unlike an amidinium resonance form it is never moved to the other N.
  const hyd=at.map((a,i)=>({a,i})).filter(({a})=>a.el==='N'&&a.charge===1&&valence(a)===4&&a.nb.every(x=>x.o===1)&&a.nb.filter(x=>at[x.to].el==='N').length===1);
  if(hyd.length){
    if(hyd.length!==1||q!==1)reject('多个肼正离子中心的组合暂不支持');
    const n1=hyd[0].i,n2=at[n1].nb.find(x=>at[x.to].el==='N').to,A=at[n2];
    if(A.charge||valence(A)!==3||A.nb.some(x=>x.o!==1||x.to!==n1&&!['C','Si'].includes(at[x.to].el))||at.some((a,i)=>a.charge&&i!==n1))reject('该肼正离子的氢或连接暂不支持');
    if(G.cipA.has(n1)||G.cipA.has(n2))reject('该肼正离子中心的指定构型暂不支持');
    const isotope=coreIsotope([n1,n2],i=>({s:i===n1?'1':'2',k:i===n1?1:2}),true);
    const parts=[];
    for(const [i,L]of[[n1,'1'],[n2,'2']])for(const x of at[i].nb)if(x.to!==n1&&x.to!==n2){if(!['C','Si'].includes(at[x.to].el))reject('该肼取代基暂不支持');parts.push({...branch(x.to,i),loc:L});}
    const st=cover([n1,n2],parts);checkInformation(st,[n1,n2]);
    const p=locatedPrefixes(parts,lang,{enMult,enBis,zhMult,enclose,getZh});
    return result(p+isotope+(lang==='en'?'hydrazin-1-ium':'肼-1-正离子'),'majorHydrazinium');
  }
  // Acyclic amidinium / guanidinium: each N has two substituent/H slots
  // outside the common C. Resonance moves only the C=N bond and charge;
  // H, isotopes and substituent attachment stay on their actual atoms.
  const amid=at.map((a,i)=>({a,i})).filter(({a})=>a.el==='C'&&!a.charge&&valence(a)===4&&a.nb.filter(x=>at[x.to].el==='N').length>=2&&a.nb.some(x=>x.o===2&&at[x.to].el==='N'&&at[x.to].charge===1));
  if(amid.length){
    if(amid.every(({i:c,a})=>{
      const ns=a.nb.filter(x=>at[x.to].el==='N').map(x=>x.to);
      return ns.some(n=>fragmentAtoms(G,n,c).some(i=>i!==n&&ns.includes(i)));
    }))return null;
    if(amidiniumPrefix(at)&&amid.every(({a})=>a.nb.some(x=>x.o===2&&at[x.to].el==='N'&&at[x.to].charge===1&&at[x.to].h===2)))return null;
    if(amid.length!==1||q!==1)reject('多个脒、胍离子中心的组合暂不支持');
    const c=amid[0].i,ns=at[c].nb.filter(x=>at[x.to].el==='N').map(x=>x.to),P=ns.length===3?'guanidine':'amidine';
    if(ns.length>3||at[c].nb.some(x=>!ns.includes(x.to)&&at[x.to].el!=='C')||at[c].nb.filter(x=>x.o===2).length!==1)reject('该脒、胍正离子的连接暂不支持');
    for(const n of ns){const A=at[n],bond=A.nb.find(x=>x.to===c);if(A.charge!==(bond.o===2?1:0)||A.h+A.nb.filter(x=>x.to!==c).length!==2||A.nb.some(x=>x.to!==c&&(x.o!==1||!['C','Si'].includes(at[x.to].el))))reject('该脒、胍正离子的氢、电荷或连接暂不支持');}
    if(at.some((a,i)=>a.charge&&!ns.includes(i)))reject('该脒、胍正离子含其他电荷中心');
    noCoreLabels([c]);noCoreStereo([c,...ns]);
    // Only heavy N nuclides are added here. The neutral capped graph is
    // a parent-name intermediate, never an isotope/proton assignment.
    // Labelled N-H atoms need their own retained-position plan.
    if(ns.some(i=>hLabels(at[i]).length))reject('该脒、胍正离子中心的氢核素位次暂不支持');
    const parts=[];for(const n of ns)for(const x of at[n].nb)if(x.to!==c)parts.push({...branch(x.to,n),on:n});
    const drop=new Set(parts.flatMap(p=>p.atoms)),keep=[...at.keys()].filter(i=>!drop.has(i)),map=new Map(keep.map((i,k)=>[i,k]));
    if(ns.some(n=>!map.has(n))||!map.has(c))reject('环内脒、胍正离子暂不使用环外构名');
    const H=subsetGraph(G,keep,map);for(let k=0;k<ns.length;k++){const n=map.get(ns[k]);H.at[n].charge=0;H.at[n].h=k===0?1:2;H.at[n].hiso={};H.at[n].iso=0;const order=k===0?2:1;H.at[n].nb.find(x=>x.to===map.get(c)).o=order;H.at[map.get(c)].nb.find(x=>x.to===n).o=order;}
    const base=neutral(H,lang,{P,keep:g=>P==='guanidine'?g===map.get(c)||g.c===map.get(c):g.c===map.get(c)||g===map.get(c)}).name;
    let parent = base + '正离子';
    if (lang === 'en') {
      if (P === 'guanidine') parent = base.replace(/guanidine$/, 'guanidinium');
      else if (api.legacyAmidinium) parent = base.replace(/amide$/, 'amidium');
      // RC-82.1: the general amidinium/carboxamidinium suffixes designate
      // protonated amidines. The -imidamidium spelling is read as an
      // amino-N-protonated amide with a different hydrogen distribution.
      else parent = base === 'ethanimidamide' ? 'acetamidinium' : base.replace(/imidamide$/, 'amidinium');
    }
    if(lang==='en'&&parent===base)reject('该脒、胍母体暂不能生成离子名');
    const isotopeRank=order=>{
      const labelledN=ns.filter(i=>at[i].iso),locs=xs=>xs.map(i=>order.indexOf(i)).sort((a,b)=>a-b);
      const masses=[...new Set(labelledN.map(i=>at[i].iso))].sort((a,b)=>b-a);
      // P-82.5: nuclides are the last numbering criterion, after the
      // complete substituent locant set/first cited prefix. At that tie,
      // give the combined nuclide set then higher mass the lower locants.
      return locs(labelledN).concat(masses.flatMap(m=>locs(labelledN.filter(i=>at[i].iso===m))));
    };
    const choices=permutations(ns).map(order=>{const pp=parts.map(p=>({...p,loc:['N','N′','N″'][order.indexOf(p.on)]}));return {order,parts:pp,key:prefixRank(pp).concat(isotopeRank(order))};}).sort((a,b)=>compareArrays(a.key,b.key));
    const st=cover([c,...ns],parts,keep.filter(i=>i!==c&&!ns.includes(i)));checkInformation(st,[c,...ns],keep.filter(i=>i!==c&&!ns.includes(i)));
    const prefix=locatedPrefixes(choices[0].parts,lang,{enMult,enBis,zhMult,enclose,getZh});
    const isotope=coreIsotope(ns,i=>{const k=choices[0].order.indexOf(i);return {s:['N','N′','N″'][k],k,letter:true};});
    return result(prefix+isotope+parent,'majorAmidinium');
  }
  // N− attached to at least one acyl/sulfonyl group: azanide parent,
  // whose two H slots are replaced by the actual branches.
  const an=at.map((a,i)=>({a,i})).filter(({a})=>a.el==='N'&&a.charge===-1&&valence(a)===2&&a.nb.every(x=>x.o===1)&&a.nb.some(x=>['C','S'].includes(at[x.to].el)&&at[x.to].nb.some(y=>y.o===2&&['O','S'].includes(at[y.to].el))));
  if(an.length){
    if(an.length!==1||q!==-1||at.some((a,i)=>a.charge&&i!==an[0].i))reject('多个酰胺负离子中心的组合暂不支持');
    const n=an[0].i;if(at[n].nb.some(x=>!['C','S','Si'].includes(at[x.to].el)))reject('该酰胺负离子的连接暂不支持');noCoreStereo([n]);
    if(hLabels(at[n]).length)reject('该酰胺负离子中心的氢核素位次暂不支持');
    const isotope=coreIsotope([n],()=>null);
    const H=copyGraph(G);H.at[n].charge=0;H.at[n].h++;
    const parts=at[n].nb.map(x=>{const p=directSub(H,x.to,n,1),atoms=fragmentAtoms(G,x.to,n);return {...p,atoms};});
    const st=cover([n],parts);checkInformation(st,[n]);const m=mono(parts);
    const zh=parts.length===1&&!parts[0].hasLoc&&!/[\dA-Z⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(parts[0].zh||'')?getZh(parts[0]):getZh(m);
    return result(lang==='en'?m.en+isotope+'azanide':zh+isotope+'胺负离子','majorAzanide',{zhSaltUnsupported:true});
  }
  // Thiocarboxylates: only the two explicitly checked electronic forms,
  // with no H on either terminal chalcogen, are equivalent.
  const th=at.map((a,i)=>({a,i})).filter(({a})=>a.el==='C'&&!a.charge&&valence(a)===4&&a.nb.filter(x=>['O','S'].includes(at[x.to].el)&&at[x.to].nb.length===1).length===2&&a.nb.some(x=>at[x.to].el==='S')&&a.nb.some(x=>x.o===1&&at[x.to].charge===-1));
  if(th.length){
    if(th.length!==1||q!==-1)reject('多个硫代酸根的该类组合暂不支持');
    const c=th[0].i,xs=at[c].nb.filter(x=>['O','S'].includes(at[x.to].el)&&at[x.to].nb.length===1),negative=xs.find(x=>x.o===1&&at[x.to].charge===-1),double=xs.find(x=>x.o===2&&at[x.to].charge===0);
    if(!negative||!double||xs.some(x=>at[x.to].h)||at.some((a,i)=>a.charge&&i!==negative.to)||at[c].nb.some(x=>!xs.includes(x)&&at[x.to].el!=='C'))reject('该硫代酸根的键、电荷或氢暂不支持');
    // The existing neutral-acid isotope planner consumes the very same
    // terminal O/S atoms. Preserve their masses when making the capped
    // parent; an unsupported partial-dithio plan still refuses there.
    noCoreStereo(xs.map(x=>x.to));
    const H=copyGraph(G),s=xs.find(x=>at[x.to].el==='S').to,d=xs.find(x=>x.to!==s).to;
    for(const [i,o,ch,h]of[[s,1,0,1],[d,2,0,0]]){H.at[i].charge=ch;H.at[i].h=h;H.at[i].nb[0].o=o;H.at[c].nb.find(x=>x.to===i).o=o;}
    const P=at[d].el==='S'?'dithioacid':'thioSacid',base=neutral(H,lang,{P,keep:i=>i===c}).name;
    const name=lang==='en'?base.replace(/thioic S-acid$/,'thioate').replace(/dithioic acid$/,'dithioate'):base.replace(/-S-酸$/,'酸');
    if(name===base&&lang==='en')reject('该硫代酸根母体暂不支持');
    return result(name,'majorThiocarboxylate',{anion:true});
  }
  // CCS 2017 p.176. Transfer only the attachment locant of a supported
  // hydrocarbon parent; the salt suffix differs from the free ion.
  const dz=at.map((a,i)=>({a,i})).filter(({a})=>a.el==='N'&&a.charge===1&&a.h===0&&a.nb.length===2&&a.nb.some(x=>x.o===3&&at[x.to].el==='N'));
  if(dz.length){
    if(dz.length!==1||q!==1)reject('多个重氮正离子中心暂不支持');
    const n=dz[0].i,t=at[n].nb.find(x=>x.o===3).to,r=at[n].nb.find(x=>x.o===1)?.to;
    if(r==null||at[r].el!=='C'||at[t].charge||at[t].h||at[t].nb.length!==1||at.some((a,i)=>a.charge&&i!==n))reject('该重氮正离子的连接暂不支持');noCoreLabels([n,t]);
    const p=fragment(G,r,n,1),st=cover([n,t],[p]);checkInformation(st,[n,t]);
    let en,zh;
    if(/phenyl$/.test(p.en)&&!/biphenyl$/.test(p.en)) {
      en=p.en.replace(/phenyl$/,'benzenediazonium');zh=p.zh?.replace(/苯基$/,'苯');
    } else if(/^(?:meth|eth|prop|but|pent|hex|hept|oct|non|dec)yl$/.test(p.en)) {
      en=p.en.replace(/yl$/,'anediazonium');zh=p.zh?.replace(/基$/,'烷');
    } else if(/naphthalen-[12]-yl$/.test(p.en)&&/萘-[12]-基$/.test(p.zh||'')) {
      en=p.en.replace(/naphthalen-([12])-yl$/,'naphthalene-$1-diazonium');zh=p.zh.slice(0,-1);
    } else reject('该重氮正离子的芳环母体暂不支持');
    if(lang==='zh'&&!zh)getZh(p);
    const name=lang==='en'?en:zh+'重氮正离子';
    return result(name,'majorDiazonium',{zhCationSalt:lang==='zh'?name.replace(/正离子$/,'盐'):null});
  }
  return null;
}

function fragmentAtoms(G,root,from){const seen=new Set([root]),stack=[root];while(stack.length){for(const x of G.at[stack.pop()].nb)if(x.to!==from&&!seen.has(x.to)){seen.add(x.to);stack.push(x.to);}}return [...seen];}
function subsetGraph(G,keep,map){const at=keep.map(i=>({...G.at[i],hiso:{...G.at[i].hiso},nb:G.at[i].nb.filter(x=>map.has(x.to)).map(x=>({...x,to:map.get(x.to)}))}));return {at,cipA:new Map([...G.cipA].filter(([i])=>map.has(i)).map(([i,d])=>[map.get(i),d])),cipB:new Map([...G.cipB].filter(([k])=>map.has(Math.floor(k/4096))&&map.has(k%4096)).map(([k,d])=>[keyB(map.get(Math.floor(k/4096)),map.get(k%4096)),d])),units:G.units};}
const locRank=l=>l==='N'?0:l==='N′'?1:l==='N″'?2:+l;
function grouped(parts){const groups=new Map();for(const p of parts){if(!groups.has(p.en))groups.set(p.en,{...p,locs:[]});groups.get(p.en).locs.push(p.loc);}return [...groups.values()].sort(compare).map(p=>({...p,locs:p.locs.sort((a,b)=>locRank(a)-locRank(b))}));}
function prefixRank(parts){const first=grouped(parts).flatMap(p=>p.locs.map(locRank));return [...first].sort((a,b)=>a-b).concat(first);}
function compareArrays(a,b){for(let i=0;i<Math.min(a.length,b.length);i++)if(a[i]!==b[i])return a[i]-b[i];return a.length-b.length;}
function locatedPrefixes(parts,lang,api){
  return grouped(parts).map(p=>{
    const n=p.locs.length,complex=p.compound||p.hasLoc;
    const name=lang==='en'?p.en:api.getZh(p);
    const mult=n===1?'':lang==='zh'?api.zhMult(n):complex?api.enBis(n):api.enMult(n);
    const group=complex||n>1&&(/^[\[(][⁰¹²³⁴⁵⁶⁷⁸⁹0-9]/.test(name)||/^(?:[一二三四五六七八九十]|[甲乙丙丁][硅锗锡铅]基)/.test(name));
    return p.locs.join(',')+'-'+mult+(group?api.enclose(name):name);
  }).join('-');
}
