// CCS 2017 §§6.5.1.3, 6.5.2–4. The identity of the single-bonded
// chalcogen and the distinction between H, organic residue and formal
// negative charge are kept even for chemically related pairs.
const lone = a=>!a.iso&&!a.rad&&!Object.keys(a.hiso||{}).length;
const valence=a=>a.nb.reduce((v,e)=>v+e.o,a.h);
const simple=a=>lone(a)&&a.charge===0;
const posAtom=(at,c)=>at[c]?.el==='C'&&simple(at[c])&&valence(at[c])===4;
const out=(lang,en,zh,P,options={})=>({name:lang==='en'?en:zh,anion:false,P,zv:new Set(),...options});


// CCS 2017 §6.5.2, Table 6-9. The *first* site bears H. Only
// double-bonded ligands are interchangeable, e.g. O-O-S and S-O-O
// are different acids. Use infixes for English (IUPAC P-65.3).
const replacements=[
  ['O-S','硫代亚磺-O-酸','inothioic O-acid'],
  ['S-O','硫代亚磺-S-酸','inothioic S-acid'],
  ['S-S','二硫代亚磺酸','inodithioic acid'],
  ['O-N','氨亚基替亚磺酸','inimidic acid'],
  ['O-NN','腙基替亚磺酸','inohydrazonic acid'],
  ['O-NO','羟氨亚基替亚磺酸','inohydroximic acid'],
  ['O-O-S','硫代磺-O-酸','onothioic O-acid'],
  ['S-O-O','硫代磺-S-酸','onothioic S-acid'],
  ['O-S-S','二硫代磺-O-酸','onodithioic O-acid'],
  ['S-O-S','二硫代磺-S-酸','onodithioic S-acid'],
  ['S-S-S','三硫代磺酸','onotrithioic acid'],
  ['O-N-O','氨亚基替磺酸','onimidic acid'],
  ['O-NN-O','腙基替磺酸','onohydrazonic acid'],
  ['O-NO-O','羟氨亚基替磺酸','onohydroximic acid'],
  ['O-N-S','硫代氨亚基替磺-O-酸','onimidothioic O-acid'],
  ['S-N-O','硫代氨亚基替磺-S-酸','onimidothioic S-acid'],
  ['O-N-N','二氨亚基替磺酸','onodiimidic acid'],
];
const centres={S:['磺','sulf'],Se:['硒','selen'],Te:['碲','tellur']};
export const chalcogenEndings=Object.entries(centres).flatMap(([el,[z,e]])=>
  replacements.map(([key,label,suffix])=>({
    key,el,zh:label.replace('磺',z),en:e+suffix,high:key.split('-').length===3
  }))).sort((a,b)=>b.zh.length-a.zh.length);

function replacementSite(at,id){
  const a=at[id];
  if(!Object.hasOwn(centres,a.el)||a.h||a.nb.length<3||a.nb.length>4)return;
  const doubles=[],convert=[],omit=[];
  let c,protic;
  for(const {to:i,o} of a.nb){
    const t=at[i];
    if(o===1&&posAtom(at,i)){
      if(c!=null)return;
      c=i;continue;
    }
    if(['S','O'].includes(t.el)&&t.nb.length===1){
      if(o===1&&t.h===1&&!protic)protic=t.el;
      else if(o===2&&!t.h)doubles.push(t.el);
      else return;
    }else if(t.el==='N'&&o===2&&valence(t)===3){
      const side=t.nb.find(x=>x.to!==id);
      if(!side)doubles.push('N');
      else{
        const u=at[side.to];
        if(side.o!==1||u.nb.length!==1||!(u.el==='N'&&u.h===2||u.el==='O'&&u.h===1))return;
        omit.push(side.to);
        doubles.push('N'+u.el);
      }
    }else return;
    convert.push(i);
  }
  if(c==null||!protic)return;
  const key=[protic,...doubles.sort()].join('-');
  const term=chalcogenEndings.find(x=>x.key===key&&x.el===a.el);
  if(term)return {term,c,id,convert,omit};
}

// Two inequivalent acid groups (p. 225). The more extensively
// replaced group becomes a prefix. Check every atom of the disubstituted
// benzene, including Kekulé bond orders, before assigning the locants.
function twoSulfurSites(at,lang,sites){
  const main=sites.find(s=>['O-O-S','S-O-O'].includes(s.term.key));
  const other=sites.find(s=>s.term.key==='S-S-S');
  if(!main||!other||main.term.el!=='S'||other.term.el!=='S'||at.length!==14)return null;
  const dist=new Map([[main.c,0]]);
  for(const [i,d] of dist){
    const ring=at[i].nb.filter(x=>at[x.to].el==='C');
    if(ring.length!==2||ring[0].o+ring[1].o!==3||valence(at[i])!==4)return null;
    for(const x of ring)if(!dist.has(x.to))dist.set(x.to,d+1);
  }
  if(dist.size!==6||!dist.has(other.c))return null;
  const pos=dist.get(other.c)+1;
  return out(lang,pos+'-(trithiosulfo)benzene-1-'+main.term.en,
    pos+'-(三硫代磺酸基)苯-1-'+main.term.zh,'chalcogen-acid');
}

export function chalcogenOxoacid(G,lang,analogue){
  const {at}=G;
  // A possible but unassigned S=N geometry has no descriptor. Never
  // remove an assigned descriptor or an explicit coordination geometry.
  if(G.cipA.size||G.cipB.size||G.squarePlanar||
      at.some(a=>!simple(a)||a.nb.some(e=>e.o>3)))return null;
  const sites=[];
  for(let i=0;i<at.length;i++){
    const site=replacementSite(at,i);
    if(site)sites.push(site);
  }
  if(sites.length!==1)return sites.length===2?twoSulfurSites(at,lang,sites):null;
  // A temporary oxygen analogue supplies the parent and its numbering.
  // Only the terminal ligands identified above may be changed or removed.
  const site=sites[0],t=site.term;
  const base=analogue(site);
  const group=t.high?'sacid':'sfinacid';
  if(base.P!==group||base.ctx?.grp[group].length!==1)return null;
  const end=lang==='zh'?(t.high?'磺酸':'亚磺酸'):(t.high?'sulfonic acid':'sulfinic acid');
  if(!base.name.endsWith(end))return null;
  return {name:base.name.slice(0,-end.length)+t[lang],P:'chalcogen-acid',anion:false,zv:base.zv};
}

function acidEnds(G) {
  const at=G.at,groups=[];
  for (const [id,a] of at.entries()) {
    if (!posAtom(at,id) || a.h>1) continue;
    const ox=a.nb.find(b=>b.o===2&&['O','S','Se','Te','N'].includes(at[b.to].el));
    const free=a.nb.find(b=>b.o===1&&['O','S','Se','Te'].includes(at[b.to].el));
    if (!ox || !free) continue;
    const x=at[ox.to],y=at[free.to],side=a.nb.find(b=>b.to!==ox.to&&b.to!==free.to);
    if (!simple(x) || (x.el!=='N' && (x.nb.length!==1||x.h)) ||
        !lone(y) || y.charge>0 || y.charge< -1 || valence(y)!==2+y.charge ||
        (side && (side.o!==1 || !posAtom(at,side.to)))) continue;
    const r=y.nb.find(b=>b.to!==id);
    if (r && (r.o!==1 || !posAtom(at,r.to))) continue;
    groups.push({id,ox:ox.to,free:free.to,x:x.el,y:y.el,tail:side?.to,r:r?.to,ionic:y.charge===-1});
  }
  return groups;
}

// CCS 2017 pp. 223–224. A ring can carry both an ordinary carboxyl
// and a chalcogen analogue. Only the latter is a prefix. The element
// with H and the doubly bonded element must keep their separate roles.
export function markChalcogenBranches(G,ringNb,roles){
  if(!G.at.some(a=>a.el==='Se'||a.el==='Te'))return;
  const ends=acidEnds(G).filter(g=>g.tail!=null && ringNb[g.tail]?.length &&
    !g.ionic && g.r==null && g.x!=='N' && G.at[g.free].h===1);
  if(!ends.some(g=>g.x==='O'&&g.y==='O'))return;
  for(const g of ends){
    if(![g.x,g.y].some(el=>el==='Se'||el==='Te'))continue;
    roles.set(g.id,'chalcogenBranch');
    roles.set(g.ox,'chalcogenEnd');
    roles.set(g.free,'chalcogenEnd');
  }
}
export function chalcogenBranch(at,c){
  const ox=at[c].nb.find(e=>e.o===2).to;
  const free=at[c].nb.find(e=>e.o===1&&at[e.to].el!=='C').to;
  const [en,zh]=({O:['hydroxy','羟基'],S:['sulfanyl','巯基'],
    Se:['selanyl','氢硒基'],Te:['tellanyl','氢碲基']})[at[free].el];
  if(at[ox].el==='O')return [en+'carbonyl',zh+'羰基'];
  const [a,b]=({S:['thio','硫'],Se:['seleno','硒'],Te:['telluro','碲']})[at[ox].el];
  return [en+'('+a+'carbonyl)',zh+'('+b+'代羰基)'];
}

// A single alcohol residue can be cited without its ester locant only
// when swapping the two acid ends cannot select a different isomer.
// Verify this explicitly for HOOC-(CH2)n-COOH and phthalic acid isomers.
function symmetricDiacid(G,a,b,api) {
  const at=G.at,seen=new Set([a.id,b.id,a.ox,b.ox,a.free,b.free]);
  if (seen.size!==6 || a.tail==null || b.tail==null) return null;
  const arm=a.r==null?null:api.sub(G,a.r,a.free);
  if (arm && (!arm.zh||!api.ester(arm))) return null;
  for (const i of arm?.atoms||[]) {
    if (seen.has(i)) return null;
    seen.add(i);
  }
  const rest=at.flatMap((_,i)=>seen.has(i)?[]:[i]);
  if (rest.some(i=>!posAtom(at,i))) return null;
  let name;
  if (!rest.length || rest.every(i=>at[i].h===2&&at[i].nb.length===2)) {
    let i=a.id,j=a.tail;
    while (j!==b.id) {
      if (seen.has(j)) return null;
      seen.add(j);
      const next=at[j].nb.find(e=>e.to!==i)?.to;
      if (next==null) return null;
      i=j; j=next;
    }
    if (i!==b.tail || seen.size!==at.length) return null;
    const n=rest.length+2;
    if (n>60) return null;
    name=[n===2?'oxalate':api.stem(n)+'anedioate',api.chain(n)+'二酸'];
  } else if (rest.length===6 && rest.includes(a.tail)&&rest.includes(b.tail)&&a.tail!==b.tail) {
    const ring=new Set(rest);
    for (const i of rest) {
      const edges=at[i].nb.filter(e=>ring.has(e.to));
      if (edges.length!==2 || edges[0].o+edges[1].o!==3) return null;
    }
    let k=a.tail,prev=-1,loc=0;
    const around=new Set();
    for (let d=0;d<6;d++) {
      if (around.has(k)) return null;
      around.add(k);
      if (k===b.tail) loc=Math.min(d,6-d)+1;
      const next=at[k].nb.find(e=>ring.has(e.to)&&e.to!==prev).to;
      prev=k;k=next;
    }
    if (k!==a.tail || loc<2) return null;
    name=['benzene-1,'+loc+'-dicarboxylate','苯-1,'+loc+'-二甲酸'];
  }
  return name && {name,arm};
}

function partial(G,lang,api,groups) {
  if (groups.length!==2||groups.some(g=>g.x!=='O'||g.y!=='O')) return null;
  const esters=groups.filter(g=>g.r!=null).length;
  const ions=groups.filter(g=>g.ionic).length;
  if (esters>1||ions>1||(!esters&&!ions)) return null;
  const [a,b]=groups[0].r!=null ? groups : [groups[1],groups[0]];
  const d=symmetricDiacid(G,a,b,api);
  if (!d) return null;
  const {name:[en,zh],arm}=d;
  const h=esters+ions===1,acid=zh+(h?'氢':'');
  const end=arm?api.ester(arm)+'酯':'';
  const full=(arm?arm.en+' ':'')+(h?'hydrogen ':'')+en;
  return out(lang,full,acid+end,'diacid',{anion:!!ions,zhSalt:ions&&end?{prefix:acid,suffix:end}:undefined});
}

// Convert the carbonyl end to its ordinary oxygen analogue on an isolated
// copy. The acyl engine selects the chain or ring and supplies all locants.
// Every suffix is checked against the resulting parent, including C1/C2.
function acidRoot(G,g,api) {
  const at=G.at.map((a,i)=>i===g.ox?{...a,el:'O',h:0,nb:[{to:g.id,o:2}]}:a);
  const nm=api.sub({...G,at},g.id,g.free,1,'acid','acyl');
  if (!nm.en || !nm.zh || !nm.zh.endsWith('酸')) return null;
  let en,zh,ring=false;
  if (nm.en==='formic acid') { en='methan'; zh='甲'; }
  else if (nm.en==='acetic acid') { en='ethan'; zh='乙'; }
  else if (nm.en.endsWith('benzoic acid')) { en=nm.en.slice(0,-12)+'benzenecarb'; zh=nm.zh.slice(0,-2);ring=true; }
  else if (nm.en.endsWith('carboxylic acid')) {en=nm.en.slice(0,-15)+'carb';zh=nm.zh.slice(0,-2);ring=true;}
  else if (nm.en.endsWith('oic acid')) {en=nm.en.slice(0,-8);zh=nm.zh.slice(0,-1);}
  else return null;
  return {en,zh,ring,atoms:nm.atoms};
}
function substitutedAcid(G,g,api,lang) {
  const at=G.at;
  if (g.ionic) return null;
  const arm=g.r!=null?api.sub(G,g.r,g.free):null;
  const root=acidRoot(G,g,api);
  if (!root || (arm&&(!arm.zh||!api.ester(arm)))) return null;
  const included=[...root.atoms,g.free,...(arm?.atoms||[])];
  if (g.x==='N') {
    if (arm || g.y!=='O'||valence(at[g.ox])!==3) return null;
    const attached=at[g.ox].nb.find(e=>e.to!==g.id);
    let key='N';
    if (attached) {
      const t=at[attached.to];
      if (attached.o!==1||!simple(t)||t.nb.length!==1||!(t.el==='N'&&t.h===2||t.el==='O'&&t.h===1)) return null;
      key=t.el==='N'?'NN':'NO';
      included.push(attached.to);
    } else if (at[g.ox].h!==1) return null;
    if (included.length!==at.length || new Set(included).size!==at.length) return null;
    const [suffix,z]={N:['imidic','亚氨'],NO:['ohydroximic','羟亚氨'],NN:['ohydrazonic','腙']}[key];
    return out(lang,root.en+suffix+' acid',root.zh+z+(root.ring?'甲酸':'酸'),'imidic');
  }
  if (included.length!==at.length || new Set(included).size!==at.length) return null;
  const [first,second]=[g.x,g.y].sort((a,b)=>['Te','Se','S','O'].indexOf(a)-['Te','Se','S','O'].indexOf(b));
  const chalcogen={O:['',''],S:['thio','硫'],Se:['seleno','硒'],Te:['telluro','碲']};
  const same=first===second;
  const word=same?'di'+chalcogen[first][0]:chalcogen[first][0]+chalcogen[second][0];
  const prefix=same?'二'+chalcogen[first][1]:chalcogen[first][1]+chalcogen[second][1];
  const base=root.en+(root.ring?'o':'e')+word;
  const zh=root.zh+prefix+'代'+(root.ring?'甲':'');
  const loc=same?'':g.y+'-';
  return arm
    ? out(lang,loc+arm.en+' '+base+'ate',zh+'酸'+(loc?'-'+loc:'')+api.ester(arm)+'酯','chalcogen-ester')
    : out(lang,base+'ic '+loc+'acid',zh+(loc?'-'+loc:'')+'酸','chalcogen-acid');
}

function pnictogen(G,lang,api,i) {
  const at=G.at,a=at[i];
  if (a.h>2 || a.charge || valence(a)!==5 || a.nb.length+a.h!==4) return null;
  const arms=[],hydroxyl=[],charged=[],alkoxy=[],seen=new Set([i]);
  let ox=false;
  for (const e of a.nb) {
    let j=e.to,t=at[j];
    if (t.el==='O') {
      seen.add(j);
      if (e.o===2&&t.nb.length===1&&!t.h&&simple(t)) {ox=true;continue;}
      if (e.o!==1 || valence(t)!==2+t.charge) return null;
      if (t.h===1&&t.nb.length===1&&simple(t)) {hydroxyl.push(j);continue;}
      if (t.charge===-1&&t.nb.length===1&&!t.h) {charged.push(j);continue;}
      const next=t.nb.find(x=>x.to!==i);
      if (t.charge||t.h||next?.o!==1||t.nb.length!==2||!posAtom(at,next.to)) return null;
      const group=api.sub(G,next.to,j);
      if (!group.zh || !api.ester(group)) return null;
      alkoxy.push(group);
    } else if (e.o===1&&posAtom(at,j)) arms.push(api.sub(G,j,i));
    else return null;
  }
  if (!ox || arms.length+a.h<1||arms.length+a.h>2 || (charged.length&&alkoxy.length)) return null;
  for (const g of [...arms,...alkoxy]) for (const id of g.atoms) {
    if (seen.has(id)) return null;
    seen.add(id);
  }
  if (seen.size!==at.length || alkoxy.length>1&&alkoxy.some(g=>g.en!==alkoxy[0].en)) return null;
  const group=arms.length?api.mono(arms):{en:'',zh:''};
  if (!group.en && arms.length || !group.zh && arms.length) return null;
  const second=arms.length+a.h===2;
  const prefix=group.en+(second?'arsin':'arson');
  const hz=hydroxyl.length&&(charged.length||alkoxy.length);
  const zh=group.zh+(second?'次胂酸':'胂酸')+(hz?'氢':'');
  const en=(hz?'hydrogen ':'')+prefix+(charged.length||alkoxy.length?'ate':'ic acid');
  if (!alkoxy.length) return out(lang,en,zh,'arsenic-acid',{anion:!!charged.length});
  return out(lang,api.mono(alkoxy).en+' '+en,zh+api.zhMult(alkoxy.length)+api.ester(alkoxy[0])+'酯','arsenic-ester');
}

export function replacementAcids(G,lang,api) {
  const at=G.at;
  if (G.cipA.size||G.cipB.size||G.squarePlanar||at.some(a=>!lone(a)||a.nb.some(b=>b.o>3))) return null;
  if (at.some(a=>a.charge && !(a.el==='O'&&a.charge===-1))) return null;
  const arsenic=at.findIndex(a=>a.el==='As');
  if (arsenic>=0) return pnictogen(G,lang,api,arsenic);
  if (at.filter(a=>['O','S','Se','Te'].includes(a.el)).length<1) return null;
  const groups=acidEnds(G);
  if (groups.length===2 && !G.unknownStereo) return partial(G,lang,api,groups);
  if (groups.length!==1||at.some(a=>a.charge)) return null;
  const g=groups[0];
  if (g.x==='N'||[g.x,g.y].some(el=>el==='Se'||el==='Te')) return substitutedAcid(G,g,api,lang);
  return null;
}
