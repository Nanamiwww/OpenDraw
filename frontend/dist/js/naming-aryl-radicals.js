// Aryl arms are six-carbon alternating rings. The radical attachment defines
// locant 1; number both directions and account for every substituent and atom.
const substituents = {
  F:['fluoro','氟'],Cl:['chloro','氯'],Br:['bromo','溴'],I:['iodo','碘'],C:['methyl','甲基'],
};
const countEn=['','','di','tri','tetra','penta'], countZh=['','','二','三','四','五'];
function arylArm(at, ipso, centre) {
  const rings=[];
  function visit(path) {
    const last=path.at(-1);
    if(path.length===6) {
      if(at[last].nb.some(e=>e.to===ipso)) rings.push(path);
      return;
    }
    for(const e of at[last].nb) if(e.to!==centre && at[e.to].el==='C' && [1,2].includes(e.o) && !path.includes(e.to))
      visit([...path,e.to]);
  }
  visit([ipso]);
  if(rings.length!==2) return null;
  const options=[];
  for(const ring of rings) {
    const atoms=new Set(ring), groups=new Map(), locants=[];
    let valid=true;
    for(let i=0;i<6;i++) {
      const id=ring[i],a=at[id],prev=ring[(i+5)%6],next=ring[(i+1)%6];
      const prevOrder=a.nb.find(e=>e.to===prev)?.o, nextOrder=a.nb.find(e=>e.to===next)?.o;
      if(![1,2].includes(prevOrder)||![1,2].includes(nextOrder)||prevOrder+nextOrder!==3||a.el!=='C'||a.charge||a.rad){valid=false;break;}
      const ex=a.nb.filter(e=>e.to!==prev && e.to!==next);
      if(i===0) { if(a.h || ex.length!==1 || ex[0].to!==centre || ex[0].o!==1) valid=false; continue; }
      if(!ex.length && a.h===1) continue;
      if(ex.length!==1 || a.h || ex[0].o!==1) {valid=false;break;}
      const j=ex[0].to, b=at[j], desc=substituents[b.el];
      if(!desc||b.h!==(b.el==='C'?3:0)||b.charge||b.rad||b.nb.length!==1||atoms.has(j)){valid=false;break;}
      atoms.add(j);
      if(!groups.has(desc[0])) groups.set(desc[0],{desc,loc:[]});
      groups.get(desc[0]).loc.push(i+1);locants.push(i+1);
    }
    if(valid) {
      const rows=[...groups.values()].sort((a,b)=>a.desc[0].localeCompare(b.desc[0],'en'));
      const en=[],zh=[];
      for(const {desc,loc} of rows) {
        en.push(loc.join(',')+'-'+countEn[loc.length]+desc[0]);
        zh.push(loc.join(',')+'-'+countZh[loc.length]+desc[1]);
      }
      options.push({atoms,en:en.join('-'),zh:zh.join('-'),rank:locants.join('')+'|'+rows.map(r=>r.loc.join('')).join('|')});
    }
  }
  return options.sort((a,b)=>a.rank.localeCompare(b.rank))[0];
}

export function arylArms(at, centre, ids) {
  const seen=new Set([centre]), arms=[];
  for(const i of ids) {
    const arm=arylArm(at,i,centre);
    if(!arm || [...arm.atoms].some(j=>seen.has(j))) return null;
    for(const j of arm.atoms) seen.add(j);
    arms.push(arm);
  }
  return {seen,arms};
}

export function arylCentreName(at, centre, lang) {
  const a=at[centre];
  const oxygen=a.el==='O', sulphur=a.el==='S';
  if(a.charge || a.nb.some(e=>e.o!==1 || at[e.to].el!=='C')) return null;
  if(a.el==='C' ? a.h+a.nb.length!==3 || !a.nb.length : !(oxygen||sulphur) || a.h || a.nb.length!==1) return null;
  const group=arylArms(at,centre,a.nb.map(e=>e.to));
  if(!group || group.seen.size!==at.length) return null;
  const {arms}=group, prefix=arms[0][lang];
  if(oxygen || sulphur) return prefix+(lang==='en'?(oxygen?'phenoxyl':'phenylsulfanyl radical'):(oxygen?'苯氧自由基':'苯硫基自由基'));
  if(arms.length===1) return prefix+(lang==='en'?'benzyl radical':'苄基自由基');
  const grouped=new Map();
  for(const arm of arms) grouped.set(arm.en,{arm,n:(grouped.get(arm.en)?.n||0)+1});
  const names=[];
  for(const {arm,n} of [...grouped.values()].sort((x,y)=>x.arm.en.localeCompare(y.arm.en,'en'))) {
    const s=arm[lang]+(lang==='en'?'phenyl':'苯基');
    if(!arm.en) names.push((lang==='en'?countEn:countZh)[n]+s);
    else names.push((lang==='en'?['','','bis','tris'][n]:countZh[n])+'('+s+')');
  }
  return names.join('')+(lang==='en'?'methyl radical':'甲基自由基');
}
