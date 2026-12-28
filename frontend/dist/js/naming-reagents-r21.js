// Discrete molecular reagents. There is no implicit charge conversion, ionic
// dissociation, metal valence guessing or labelling of an extended solid.
const centres = {
  Li:['lithium','锂',1],Na:['sodium','钠',1],K:['potassium','钾',1],
  Mg:['magnesium','镁',2],Ca:['calcium','钙',2],Sr:['strontium','锶',2],Ba:['barium','钡',2],
  Zn:['zinc','锌',2],Cd:['cadmium','镉',2],
  Al:['aluminium','铝',3],Ga:['gallium','镓',3],In:['indium','铟',3],
  Ti:['titanium','钛',4],Zr:['zirconium','锆',4],Hf:['hafnium','铪',4],
  Ge:['germane','锗烷',4,true],Sn:['stannane','锡烷',4,true],Pb:['plumbane','铅烷',4,true],
  As:['arsane','胂',3,true],Sb:['stibane','锑烷',3,true],Bi:['bismuthane','铋烷',3,true],
};
const halogen = {
  F:['fluoro','氟','fluoride'],Cl:['chloro','氯','chloride'],
  Br:['bromo','溴','bromide'],I:['iodo','碘','iodide'],
};
// Invert the valence-complete, covalent reagent notation only. Sodium
// carboxylates etc. go to the separate ionic parser. Halides alone do
// not imply a covalent molecule.
const ligandNames=new Map(Object.entries(halogen).map(([el,[,z]])=>[z,el]));
for(const [i,z] of [...'甲乙丙丁戊己庚辛壬癸苯'].entries()){
  const stem=z==='苯'?'c1ccccc1':'C'.repeat(i+1);
  ligandNames.set(z+'基',stem);
  ligandNames.set(z+'氧基','O'+stem);
  ligandNames.set('二'+z+'基氨基','N('+stem+')'+stem);
}
ligandNames.set('叔丁氧基','OC(C)(C)C');
ligandNames.set('异丙氧基','OC(C)C');
ligandNames.set('叔丁基','C(C)(C)C');
ligandNames.set('异丙基','C(C)C');
const keys=[...ligandNames.keys()].sort((a,b)=>b.length-a.length);
function ligandGroup(label){
  if(ligandNames.has(label))return [ligandNames.get(label)];
  const n='一二三四'.indexOf(label[0])+1;
  if(n<2||!ligandNames.has(label.slice(1)))return null;
  return Array(n).fill(ligandNames.get(label.slice(1)));
}
function ligandArms(part,v){
  const groups=[];
  while(part){
    let n='一二三四'.indexOf(part[0])+1;
    if(n>=2&&!keys.some(k=>part.startsWith(k)))part=part.slice(1);
    else n=1;
    let value;
    if(part.startsWith('(')){
      const end=part.indexOf(')');
      if(end<0)return null;
      value=ligandGroup(part.slice(1,end));
      if(!value||n>1&&value.length>1)return null;
      part=part.slice(end+1);
    }else{
      const key=keys.find(k=>part.startsWith(k));
      if(!key)return null;
      value=[ligandNames.get(key)];part=part.slice(key.length);
    }
    for(let i=0;i<n;i++)groups.push(...value);
    if(groups.length>v)return null;
  }
  return groups;
}

// Explicit 1:1 phosphane–borane adduct. OPSIN would return separated
// components; keep the actual P–B bond and a charge-balanced pair.
export function boraneAdduct(s) {
  if(s.length>110)return null;
  const m=/^(?:\(([RS])\)-)?(.+)膦-硼烷\(1\/1\)$/.exec(s);
  if(!m)return null;
  const groups=ligandArms(m[2],3);
  if(!groups || groups.length!==3 || groups.some(g=>!/^(?:C(?!l)|c)/.test(g)))return null;
  if(m[1]&&new Set(groups).size!==3)return null;
  return {adduct:'([BH3-])('+groups[0]+')('+groups[1]+')'+groups[2],configuration:m[1]};
}
export function reagentStructure(s){
  const suffix=/(氧化物|硫化物|硒化物)$/.exec(s);
  const root=suffix?s.slice(0,-3):s;
  const entry=Object.entries(centres).find(([,a])=>root.endsWith(a[1]));
  if(!entry||s.length>110)return null;
  const [el,[,cn,v,hydride]]=entry;
  if(suffix&&!['As','Sb','Bi'].includes(el))return null;
  const groups=ligandArms(root.slice(0,-cn.length),v);
  if(!groups)return null;
  if(!groups.some(g=>/^(?:O|N|C(?!l)|c)/.test(g)))return null;
  const h=v-groups.length;
  if(h&&(!hydride||suffix||groups.some(g=>!/^(C(?!l)|c)/.test(g))))return null;
  const ch=suffix?({氧化物:'(=O)',硫化物:'(=S)',硒化物:'(=[Se])'})[suffix[0]]:'';
  return '['+el+(h>0?'H'+(h===1?'':h):'')+']'+ch+groups.slice(0,-1).map(g=>'('+g+')').join('')+groups.at(-1);
}

const valence = a=>a.nb.reduce((v,b)=>v+b.o,a.h);
const bare = a=>a.nb.length===1 && !a.h;
const other = (a,id)=>a.nb.filter(b=>b.to!==id);
const acid = {
  S:['sulfen','次磺','sulfin','亚磺','sulfon','磺'],
  Se:['selenen','次硒','selenin','亚硒','selenon','硒'],
  Te:['telluren','次碲','tellurin','亚碲','telluron','碲']
};

// Explicit boundaries. A bridging oxygen, a chelate, a ring returning to the
// parent and a second unmentioned component all fail this accounting.
function partition(G,api,ids) {
  const covered=new Set(ids), groups=[];
  if (covered.size!==ids.length) return null;
  const take=id=>{
    if (covered.has(id)) return false;
    covered.add(id);
    return true;
  };
  const sub=(id,from)=>{
    if (covered.has(id) || G.at[id].el!=='C') return null;
    let nm;
    try { nm=api.sub(G,id,from); }
    catch (error) { if (api.isRefusal(error)) return null; throw error; }
    if (!nm.atoms.every(take) || !nm.en || !nm.zh) return null;
    groups.push(nm);
    return nm;
  };
  const finish=(name,P='molecularReagent')=>{
    if (covered.size!==G.at.length || !name) return null;
    const labels=new Set(groups.flatMap(s=>[...(s.st||[])]));
    if (G.cipB.size) {
      // The one specified double bond can only belong to the parent C=N.
      const [key,d]=[...G.cipB][0], a=Math.floor(key/4096), b=key%4096;
      if (!['amidoxime','cyanourea'].includes(P) || !ids.includes(a) || !ids.includes(b) ||
          [G.at[a].el,G.at[b].el].sort().join('')!=='CN' || G.units!==1) return null;
      labels.add('b'+key); name='('+d+')-'+name;
    }
    api.validate(G,labels);
    return {name,P,zv:new Set(groups.flatMap(s=>s.zv||[])),anion:false};
  };
  return {take,sub,finish};
}

function metal(G,id,lang,api) {
  const a=G.at[id], [en,zh,n,hydride]=centres[a.el], p=partition(G,api,[id]);
  if (a.h && !hydride) return null;
  const ligands=[];
  let chalcogen=null, count=0;
  for (const {to,o} of a.nb) {
    const l=G.at[to], h=halogen[l.el];
    if (o===2 && ['As','Sb','Bi'].includes(a.el) && ['O','S','Se'].includes(l.el) && bare(l) && !chalcogen) {
      chalcogen=l.el;
      p.take(to);
      continue;
    }
    if (o!==1) return null;
    if (h && bare(l)) {
      ligands.push({en:h[0],zh:h[1]}); p.take(to);
    } else if (l.el==='C') {
      const sub=p.sub(to,id);
      if (!sub) return null;
      ligands.push(sub); count++;
    } else if (l.el==='O' && !l.h && l.nb.length===2 && p.take(to)) {
      const next=other(l,id)[0];
      if (next.o!==1) return null;
      const sub=p.sub(next.to,to);
      if (!sub) return null;
      ligands.push(api.alkoxy(sub)); count++;
    } else if (l.el==='N' && valence(l)===3 && l.nb.every(b=>b.o===1) && p.take(to)) {
      const alk=other(l,id).map(b=>p.sub(b.to,to));
      if (!alk.length || alk.some(v=>!v)) return null;
      const nm=api.mono(alk,true);
      ligands.push({en:nm.en+'amino',zh:nm.zh+'氨基',compound:true}); count++;
    } else return null;
  }
  if (!count || a.h+ligands.length!==n || chalcogen && a.h) return null;
  const g=api.mono(ligands,true);
  const end=chalcogen ? {O:[' oxide','氧化物'],S:[' sulfide','硫化物'],Se:[' selenide','硒化物']}[chalcogen] : ['',''];
  return p.finish(lang==='en'?g.en+en+end[0]:g.zh+zh+end[1]);
}

// Only convert roots whose point of attachment is unambiguous.
const roots=new Map([
  ['methyl','methane','甲'],['ethyl','ethane','乙'],['propyl','propane','丙'],
  ['butyl','butane','丁'],['pentyl','pentane','戊'],['hexyl','hexane','己'],
  ['heptyl','heptane','庚'],['octyl','octane','辛'],['nonyl','nonane','壬'],
  ['decyl','decane','癸'],['phenyl','benzene','苯'],['cyclopentyl','cyclopentane','环戊'],
  ['cyclohexyl','cyclohexane','环己'],['cyclopropyl','cyclopropane','环丙'],
  ['cyclobutyl','cyclobutane','环丁'],['trifluoromethyl','trifluoromethane','三氟甲']
].map(([key,en,zh])=>[key,{en,zh}]));
function stem(nm) {
  const base=roots.get(nm.en);
  if (base) return base;
  if (/^[2-4]-(?:fluoro|chloro|bromo|iodo|methyl|methoxy|nitro)phenyl$/.test(nm.en) && nm.zh.endsWith('苯基'))
    return {en:nm.en.slice(0,-6)+'benzene',zh:nm.zh.slice(0,-1)};
  return null;
}
function chalcogen(G,id,lang,api) {
  const a=G.at[id], el=a.el, p=partition(G,api,[id]), en=lang==='en';
  const ox=a.nb.filter(b=>b.o===2), links=a.nb.filter(b=>b.o===1);
  if (ox.length>2 || links.length+a.h!==2 || ox.length+links.length!==a.nb.length ||
      !ox.every(b=>G.at[b.to].el==='O' && bare(G.at[b.to]) && p.take(b.to))) return null;
  const groups=[],alkoxy=[],amino=[], halides=[];
  let hydroxyl=false,cyanide=false;
  for (const {to} of links) {
    const l=G.at[to], h=halogen[l.el], tail=other(l,id);
    if (h && bare(l) && p.take(to)) halides.push(h);
    else if (l.el==='O' && p.take(to)) {
      if (!tail.length && l.h===1) hydroxyl=true;
      else if (!l.h && tail.length===1 && tail[0].o===1) alkoxy.push(p.sub(tail[0].to,to));
      else return null;
    } else if (l.el==='C') {
      if (tail.length===1 && !l.h && tail[0].o===3 && G.at[tail[0].to].el==='N' && bare(G.at[tail[0].to])) {
        if (!p.take(to) || !p.take(tail[0].to)) return null;
        cyanide=true;
      } else groups.push(p.sub(to,id));
    } else if (l.el==='N' && p.take(to) && valence(l)===3 && tail.every(b=>b.o===1)) {
      amino.push(tail.map(b=>p.sub(b.to,to)));
    } else return null;
  }
  if ([...groups,...alkoxy,...amino.flat()].some(x=>!x)) return null;
  const o=ox.length, hal=halides[0], g=groups[0], r=alkoxy[0];
  if (groups.length===1 && !alkoxy.length && !amino.length) {
    const prefix=api.mono([g]), s=stem(g);
    if (!o && cyanide && el!=='S') {
      const t=api.ester(g);
      return t && p.finish(en?prefix.en+(el==='Se'?' selenocyanate':' tellurocyanate'):(el==='Se'?'硒氰酸':'碲氰酸')+t+'酯');
    }
    if (!o && hal) return p.finish(en?prefix.en+acid[el][0]+'yl '+hal[2]:prefix.zh+acid[el][1]+'酰'+hal[1]);
    if (!s) return null;
    if (!o && a.h && el!=='S') {
      const tail=el==='Se'?['selenol','硒醇']:['tellurol','碲醇'];
      const loc=/^(?:pro|but|pent|hex|hept|oct|non|dec)/.test(s.en)?'-1-':'';
      return p.finish(en?s.en+loc+tail[0]:s.zh+loc+tail[1]);
    }
    if (o && hal) return p.finish(en?s.en+acid[el][2*o]+'yl '+hal[2]:s.zh+acid[el][2*o+1]+'酰'+hal[1]);
    if (hydroxyl && (o || el!=='S')) return p.finish(en?s.en+acid[el][2*o]+'ic acid':s.zh+acid[el][2*o+1]+'酸');
  }
  if (el!=='S' || !o || g) return null;
  if (hal && r) {
    const t=api.ester(r);
    return t && p.finish(en?api.mono([r]).en+' '+hal[0]+(o===1?'sulfite':'sulfate'):
      hal[1]+(o===1?'代亚硫酸':'磺酸')+t+'酯');
  }
  if (o===1 && alkoxy.length===2) return esterPair(alkoxy,'sulfite','亚硫酸',p,lang,api);
  if (hal && amino.length===1 && o===2) {
    const x=api.prefix(amino[0].map(nm=>({nm,loc:'N'})),lang);
    return p.finish(x+(en?'sulfamoyl '+hal[2]:'氨磺酰'+hal[1]));
  }
  if (amino.length===2) {
    const items=numberEnds(amino,[],['N','N′'],api);
    return p.finish(api.prefix(items,lang)+(en?(o===1?'sulfurous diamide':'sulfamide'):(o===1?'亚硫酰二胺':'磺酰二胺')));
  }
  return null;
}
function esterPair(arms,en,zh,p,lang,api) {
  if (arms.some(x=>!x || !api.ester(x))) return null;
  const [a,b]=arms.sort(api.alpha), same=a.en===b.en;
  const prefix=same ? api.mono(arms,true).en : arms.map(x=>api.mono([x]).en).join(' ');
  return p.finish(lang==='en'?prefix+' '+en:zh+(same?'二'+api.ester(a):api.enclose(a.zh)+api.enclose(b.zh))+'酯');
}
function dicarbonate(G,i,lang,api) {
  const a=G.at[i],p=partition(G,api,[i]), arms=[];
  for (const b of a.nb) {
    const c=G.at[b.to];
    if (b.o!==1 || c.el!=='C' || c.nb.length!==3 || c.h || !p.take(b.to)) return null;
    const carbonyl=c.nb.find(k=>k.o===2 && G.at[k.to].el==='O' && bare(G.at[k.to]));
    const ether=c.nb.find(k=>k.o===1 && k.to!==i && G.at[k.to].el==='O');
    if (!carbonyl || !ether || !p.take(carbonyl.to) || !p.take(ether.to)) return null;
    const e=G.at[ether.to], end=other(e,b.to);
    if (e.h || end.length!==1 || end[0].o!==1) return null;
    arms.push(p.sub(end[0].to,ether.to));
  }
  return esterPair(arms,'dicarbonate','二碳酸',p,lang,api);
}

// Assign the lower set of locants, with citation order breaking ties.
function numberEnds(arms,middle,locs,api) {
  let [a,b]=arms;
  const first=arm=>arm.slice().sort(api.alpha);
  const cmp=(x,y)=>{
    for (let i=0;i<x.length;i++) {
      const d=api.alpha(x[i],y[i]);
      if (d) return d;
    }
    return 0;
  };
  if (b.length>a.length || a.length===b.length && cmp(first(b),first(a))<0) [a,b]=[b,a];
  return [...a.map(nm=>({nm,loc:locs[0]})),...b.map(nm=>({nm,loc:locs[1]})),...middle];
}

function amideUnit(at,i) {
  const a=at[i];
  if (a.el!=='C' || a.h || a.nb.length!==3) return null;
  const x=a.nb.find(b=>b.o===2)?.to;
  const n=a.nb.filter(b=>b.o===1 && at[b.to].el==='N').map(b=>b.to);
  if (n.length!==2 || x==null || !['O','S','N'].includes(at[x].el)) return null;
  if (at[x].el!=='N' ? !bare(at[x]) : valence(at[x])!==3) return null;
  if (!n.every(id=>valence(at[id])===3 && at[id].nb.every(b=>b.o===1))) return null;
  return {c:i,x,n,type:at[x].el};
}
function sideGroups(G,p,id,except,cyano=false) {
  const groups=[];
  for (const {to,o} of G.at[id].nb) {
    if (except.has(to)) continue;
    const l=G.at[to],tail=other(l,id);
    if (o!==1 || l.el!=='C') return null;
    if (cyano && !l.h && tail.length===1 && tail[0].o===3 && G.at[tail[0].to].el==='N' && bare(G.at[tail[0].to])) {
      if (!p.take(to) || !p.take(tail[0].to)) return null;
      groups.push({en:'cyano',zh:'氰基'});
    } else {
      const nm=p.sub(to,id);
      if (!nm) return null;
      groups.push(nm);
    }
  }
  return groups;
}
function extendedUrea(G,units,lang,api) {
  const en=lang==='en', {at}=G, n=units.length;
  if (n<1 || n>4) return null;
  const core=new Set(units.flatMap(u=>[u.c,u.x,...u.n]));
  const linkCounts=new Map();
  for(const u of units) for(const id of u.n) linkCounts.set(id,(linkCounts.get(id)||0)+1);
  // An N cannot be both the imine atom and an amide N.
  if (core.size!==n*2+linkCounts.size) return null;
  const terminals=[...linkCounts.keys()].filter(i=>linkCounts.get(i)===1);
  const internal=[...linkCounts.keys()].filter(i=>linkCounts.get(i)===2);
  const p=partition(G,api,[...core]);
  const groups=(i,cyano=false)=>sideGroups(G,p,i,new Set(units.filter(u=>u.n.includes(i)||u.x===i).map(u=>u.c)),cyano);
  if (n===1) {
    const {type,x}=units[0], guan=type==='N';
    const arms=terminals.map(i=>groups(i,true)), mid=guan?groups(x,true):[];
    if (arms.some(arm=>!arm) || !mid || ![...arms.flat(),...mid].some(a=>a.en==='cyano')) return null;
    const items=numberEnds(arms,mid.map(nm=>({nm,loc:'2'})),guan?['1','3']:['N','N′'],api);
    const end={O:['urea','脲'],S:['thiourea','硫脲'],N:['guanidine','胍']}[type];
    return p.finish(api.prefix(items,lang)+end[en?0:1],'cyanourea');
  }
  if (units.some(u=>u.type==='N' && at[u.x].h!==1)) return null;
  const type=units[0].type;
  if (n===2 && terminals.length===4 && type!=='N' && units[1].type===type) {
    const pair=terminals.filter(i=>at[i].nb.some(b=>terminals.includes(b.to)));
    if (pair.length!==2 || pair.some(i=>at[i].h!==1) || units.some(u=>u.n.every(i=>pair.includes(i)))) return null;
    const arms=terminals.filter(i=>!pair.includes(i)).map(i=>groups(i));
    if (arms.some(a=>!a)) return null;
    const x=api.prefix(numberEnds(arms,[],['N','N′'],api),lang);
    const end=type==='O'?['hydrazine-1,2-dicarboxamide','肼-1,2-二甲酰胺']:['hydrazine-1,2-dicarbothioamide','肼-1,2-二硫代甲酰胺'];
    return p.finish(x+end[en?0:1],'hydrazide');
  }
  if (terminals.length!==2 || internal.length!==n-1 || linkCounts.size!==n+1) return null;
  // CCS 2017 table 6-5. The numbers below refer to the terminal N
  // atoms of a linear chain, never to a cycle, branch or disconnected pair.
  if (n>=3) {
    if (internal.some(i=>at[i].h!==1)) return null;
    const chain=new Set([terminals[0]]);
    for (let k=0;k<n;k++) for (const u of units) if (u.n.some(i=>chain.has(i)))
      u.n.forEach(i=>chain.add(i));
    if (chain.size!==n+1) return null;
  }
  const arms=terminals.map(i=>groups(i));
  if (arms.some(a=>!a)) return null;
  if (units.some(u=>u.type!==type)) {
    const imine=units.find(u=>u.type==='N');
    if (!imine || n!==2 || units.some(u=>u.type==='S') || at[internal[0]].h!==1) return null;
    const k=terminals.findIndex(i=>imine.n.includes(i));
    if (k<0) return null;
    const a=api.mono(arms[k],true);
    const nm={en:a.en+'carbamimidoyl',zh:a.zh+'氨基亚氨基甲基',compound:!!a.en};
    const items=[{nm,loc:'N'},...arms[1-k].map(nm=>({nm,loc:'N′'}))];
    return p.finish(api.prefix(items,lang)+(en?'urea':'脲'),'guanylurea');
  }
  const mid=n===2?groups(internal[0]):[];
  if (!mid) return null;
  const items=numberEnds(arms,mid.map(nm=>({nm,loc:'3'})),['1',String(2*n+1)],api);
  const x=api.prefix(items,lang);
  const base=n===2?{N:['biguanide','双胍'],O:['biuret','缩二脲'],S:['2,4-dithiobiuret','2,4-二硫代缩二脲']}:
    n===3?{N:['triguanide','缩三胍'],O:['triuret','缩三脲'],S:['2,4,6-trithiotriuret','2,4,6-三硫代缩三脲']}:
    {N:['tetraguanide','缩四胍'],O:['tetrauret','缩四脲'],S:['2,4,6,8-tetrathiotetrauret','2,4,6,8-四硫代缩四脲']};
  return p.finish(x+(x && type==='S'?'-':'')+base[type][en?0:1],'ureaChain');
}
function amidoxime(G,i,lang,api) {
  const a=G.at[i];
  const im=a.nb.find(b=>b.o===2 && G.at[b.to].el==='N')?.to;
  const am=a.nb.find(b=>b.o===1 && G.at[b.to].el==='N')?.to;
  if (im==null || am==null || valence(a)!==4) return null;
  const x=G.at[im], n=G.at[am], ox=other(x,i);
  if (x.h || ox.length!==1 || ox[0].o!==1 || G.at[ox[0].to].el!=='O' || valence(n)!==3) return null;
  const o=ox[0].to,oxy=G.at[o],p=partition(G,api,[i,im,am,o]);
  if (valence(oxy)!==2) return null;
  const amino=sideGroups(G,p,am,new Set([i]));
  if (!amino) return null;
  const tail=other(oxy,im), r=tail.length?p.sub(tail[0].to,o):null;
  if (tail.length && !r) return null;
  const items=[...amino.map(nm=>({nm,loc:'N'})),{nm:r?api.alkoxy(r):{en:'hydroxy',zh:'羟基'},loc:'N′'}];
  let base=['methanimidamide','甲脒'];
  if (!a.h) {
    const root=a.nb.find(b=>b.to!==im && b.to!==am);
    if (!root || root.o!==1) return null;
    const sub=p.sub(root.to,i);
    if (!sub) return null;
    const j=['methyl','ethyl','propyl','butyl','pentyl','hexyl','heptyl','octyl','nonyl'].indexOf(sub.en);
    if (j>=0) base=[['ethan','propan','butan','pentan','hexan','heptan','octan','nonan','decan'][j]+'imidamide','乙丙丁戊己庚辛壬癸'[j]+'脒'];
    else if (/^cyclo(?:propyl|butyl|pentyl|hexyl)$/.test(sub.en)) base=[stem(sub).en+'carboximidamide',stem(sub).zh+'甲脒'];
    else if (sub.en==='phenyl') base=['benzimidamide','苯甲脒'];
    else if (sub.en==='trifluoromethyl') base=['2,2,2-trifluoroethanimidamide','2,2,2-三氟乙脒'];
    else return null;
  }
  return p.finish(api.prefix(items,lang)+(/^\d/.test(base[0])?'-':'')+base[lang==='en'?0:1],'amidoxime');
}

export function molecularReagent(G,lang,api) {
  const {at}=G;
  if (G.squarePlanar || G.cipA.size || G.cipB.size>1 ||
    at.some(a=>a.iso || a.rad || a.charge || Object.keys(a.hiso||{}).length || a.nb.some(b=>b.o===9))) return null;
  const main=at.flatMap((a,i)=>Object.hasOwn(centres,a.el)?[i]:[]);
  if ((G.unknownStereo || G.cipB.size) && !at.some(a=>a.el==='C' && a.nb.some(b=>b.o===2 && at[b.to].el==='N'))) return null;
  if (main.length) return main.length===1 ? metal(G,main[0],lang,api) : null;
  const units=at.map((a,i)=>amideUnit(at,i)).filter(Boolean);
  const u=extendedUrea(G,units,lang,api);
  if (u) return u;
  for (const [id,a] of at.entries()) {
    let result=null;
    if (acid[a.el]) result=chalcogen(G,id,lang,api);
    else if (a.el==='O' && !a.h && a.nb.length===2 && a.nb.every(b=>at[b.to].el==='C')) result=dicarbonate(G,id,lang,api);
    else if (a.el==='C' && a.nb.length>=2 && a.nb.some(b=>b.o===2 && at[b.to].el==='N')) result=amidoxime(G,id,lang,api);
    if (result) return result;
  }
  return null;
}
