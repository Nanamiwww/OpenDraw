// Complete, single-carbon families. Retain both element locants whenever
// moving a hydrogen or ester residue would give a constitutional isomer.
// The parent and every pendant arm must account for the original graph once.
const chalcogen = e => e==='S' || e==='O';
const simple = a => !a.charge && !a.rad && !a.iso && !Object.keys(a.hiso || {}).length;
const organic = a => ['C','F','Cl','Br','I'].includes(a.el) && simple(a);

export function nameCarbonothio(G,lang,api) {
  const at=G.at;
  if (G.squarePlanar || G.unknownStereo || G.cipA.size || G.cipB.size ||
      at.some(a=>a.rad || a.iso || Object.keys(a.hiso || {}).length || a.nb.some(b=>b.o===9))) return null;
  const result=(name,anion=false,zhAnionSalt=null)=>({
    name,anion,zhAnionSalt,P:'carbonothio',zv:new Set(['酰卤、酸酐、碳酸衍生物的写法'])
  });
  const centers=[];
  for (const [id,a] of at.entries()) {
    if (a.el!=='C' || a.h || a.charge || a.nb.length!==3) continue;
    const terminal=a.nb.find(b=>b.o===2 && chalcogen(at[b.to].el) && simple(at[b.to]) &&
      !at[b.to].h && at[b.to].nb.length===1);
    const singles=a.nb.filter(b=>b.o===1 && ['N','S','O'].includes(at[b.to].el)).map(b=>b.to);
    if (terminal && singles.length===2) centers.push({id,terminal:terminal.to,oxo:at[terminal.to].el,singles});
  }
  if (!centers.length || centers.length>2) return null;
  const covered=new Set(centers.flatMap(c=>[c.id,c.terminal]));
  // Carbon-bound alkyl and aryl residues may carry halogens or an ether
  // between two carbons. Exclude free OH, acyl O and additional senior
  // functional groups which would need a different parent.
  function arm(root,from) {
    if (at[root].el!=='C' || covered.has(root)) return null;
    let sub;
    try { sub=api.sub(G,root,from); }
    catch (error) { if (api.isRefusal(error)) return null; throw error; }
    const ether=i=>at[i].el==='O' && simple(at[i]) && !at[i].h && at[i].nb.length===2 &&
      at[i].nb.every(b=>b.o===1 && at[b.to].el==='C' && !covered.has(b.to));
    if (!sub.zh || !sub.atoms.every(i=>(organic(at[i]) || ether(i)) && !covered.has(i))) return null;
    for (const i of sub.atoms) covered.add(i);
    return sub;
  }
  function amino(c) {
    const n=c.singles.find(i=>at[i].el==='N');
    if (n==null || covered.has(n)) return null;
    const a=at[n];
    if (!simple(a) || a.h+a.nb.length!==3 || a.nb.some(b=>b.o!==1)) return null;
    covered.add(n);
    const subs=a.nb.filter(b=>b.to!==c.id).map(b=>arm(b.to,n));
    if (subs.some(s=>!s)) return null;
    subs.sort(api.alpha);
    return {subs,other:c.singles.find(i=>i!==n)};
  }
  function label(subs) {
    if (!subs.length) return {en:'',zh:''};
    const equal=subs.length===2 && subs[0].en===subs[1].en;
    if (equal) {
      const pair=api.mono(subs);
      return {en:'N,N-'+pair.en,zh:'N,N-'+pair.zh};
    }
    const piece=(x,l)=>'N-'+(x.compound || x.hasLoc ? api.enclose(x[l]) : x[l]);
    return {en:subs.map(s=>piece(s,'en')).join('-'),zh:subs.map(s=>piece(s,'zh')).join('-')};
  }
  if (centers.length===2) {
    // CCS 2017, printed p. 225. The two nitrogens must have identical
    // substitution; a monosulfide has one shared S, a disulfide a real S–S.
    if (centers.some(c=>c.oxo!=='S')) return null;
    const [a,b]=centers.map(amino);
    if (!a || !b || a.subs.length!==b.subs.length ||
        ![...a.subs,...b.subs].every(s=>s.en===a.subs[0].en && !s.compound && !s.hasLoc && !s.aPrefix)) return null;
    const single=a.other===b.other;
    for (const i of [a.other,b.other]) {
      const x=at[i];
      if (x.el!=='S' || x.h || !simple(x) || x.nb.length!==2 || x.nb.some(t=>t.o!==1)) return null;
      covered.add(i);
    }
    if (!single && !at[a.other].nb.some(t=>t.to===b.other)) return null;
    if (covered.size!==at.length) return null;
    const n=a.subs.length*2, loc=n===4?'N,N,N′,N′-':n===2?'N,N′-':'';
    const pre=n ? api.mono([...a.subs,...b.subs])[lang] : '';
    return result(loc+pre+(lang==='en' ? 'thiuram '+(single?'monosulfide':'disulfide') :
      single?'三硫代氨基甲酸酐':'四硫代氨基甲过酸酐'));
  }

  const [c]=centers;
  if (c.singles.some(i=>at[i].el==='N')) {
    const n=amino(c);
    if (!n) return null;
    const prefix=label(n.subs), x=at[n.other];
    if (!chalcogen(x.el) || covered.has(n.other)) return null;
    covered.add(n.other);
    const count=Number(c.oxo==='S')+Number(x.el==='S');
    const en=['carbam','carbamothio','carbamodithio'][count];
    const zh=prefix.zh+['','硫代','二硫代'][count]+'氨基甲酸';
    if (x.nb.length===1 && !x.h && x.charge===-1 && covered.size===at.length) {
      // A mono-thio anion can be drawn with either resonance contributor.
      return result(lang==='en'?prefix.en+en+'ate':zh,true,zh);
    }
    if (!simple(x) || !count) return null;
    if (x.nb.length===1 && x.h===1 && covered.size===at.length) {
      const qual=count===1?x.el+'-':'';
      return result(lang==='en'?prefix.en+en+'ic '+qual+'acid':(qual?zh.slice(0,-1)+'-'+x.el+'-酸':zh));
    }
    if (x.h || x.nb.length!==2) return null;
    const link=x.nb.find(b=>b.to!==c.id);
    if (link.o!==1) return null;
    const sub=arm(link.to,n.other);
    if (!sub || covered.size!==at.length) return null;
    // Keep the attachment element outside the parentheses of an
    // independently numbered organyl residue (CCS 2017 pp.229–230).
    const simpleWord=api.ester(sub),complex=!simpleWord&&(sub.hasLoc||sub.compound);
    if(!simpleWord&&!complex)return null;
    const loc=count===1?x.el+'-':'';
    const alcohol=complex?api.enclose(sub.en):sub.en;
    return result(lang==='en'?loc+alcohol+' '+prefix.en+en+'ate':
      zh+(loc?'-'+loc:'')+(simpleWord||api.enclose(sub.zh))+'酯');
  }

  // CCS 2017 p.223. With three sulfurs no O/S locant is
  // needed. Do not infer the proton positions of a mixed acid.
  if(c.oxo==='S'&&at.length===4&&c.singles.every(i=>at[i].el==='S'&&
      simple(at[i])&&at[i].nb.length===1&&at[i].h===1))
    return result(lang==='zh'?'三硫代碳酸':'trithiocarbonic acid');

  // A single ester plus an explicit acid hydrogen or one counter-ion site.
  const end=c.singles.find(i=>at[i].nb.length===1);
  const ester=c.singles.find(i=>at[i].nb.length===2);
  if (end==null || ester==null) return null;
  const x=at[end], y=at[ester], ion=x.charge===-1 && !x.h;
  if ((!ion && (x.charge || x.h!==1)) || !simple(y) || y.h || (!ion && x.el!==c.oxo)) return null;
  const link=y.nb.find(b=>b.to!==c.id);
  if (link.o!==1) return null;
  covered.add(end); covered.add(ester);
  const sub=arm(link.to,ester);
  if (!sub || covered.size!==at.length || !api.ester(sub)) return null;
  const n=[x.el,y.el,c.oxo].filter(e=>e==='S').length;
  if (!n && !ion) return null;
  const loc=n ? y.el+'-' : '';
  const h=!ion&&n===1&&y.el==='S';
  const en=loc+sub.en+(h?' hydrogen ':' ')+['carbon','carbonothio','carbonodithio','carbonotrithio'][n]+(ion||h?'ate':'ic acid');
  const zh=loc+sub.zh+['','硫代','二硫代','三硫代'][n]+'碳酸';
  return result(lang==='en'?en:zh,ion,ion?zh:null);
}

// The shared oxygen is capped with H once on each isolated component.
// Both products must be independently nameable sulfonic acids. This does
// not modify the original drawing, and a cyclic anhydride cannot match.
export function sulfonicAnhydride(G,lang,acid) {
  const at=G.at;
  if (G.squarePlanar || G.unknownStereo || G.cipA.size || G.cipB.size || at.some(a=>!simple(a))) return null;
  if (at.filter(a=>a.el==='S').length!==2 || at.filter(a=>a.el==='O').length!==5) return null;
  if (at.some(a=>!organic(a) && !chalcogen(a.el))) return null;
  const bridge=at.findIndex(a=>a.el==='O' && !a.h && a.nb.length===2 && a.nb.every(b=>b.o===1 && at[b.to].el==='S'));
  if (bridge<0) return null;
  const used=new Set([bridge]), names=[];
  for (const {to} of at[bridge].nb) {
    const a=at[to];
    if (used.has(to) || a.nb.length!==4 || a.h || !a.nb.some(b=>b.o===1 && at[b.to].el==='C') ||
        a.nb.filter(b=>b.o===2 && at[b.to].el==='O' && at[b.to].nb.length===1).length!==2) return null;
    const todo=[to], ids=new Set([to,bridge]);
    while (todo.length) for (const {to:i} of at[todo.pop()].nb) if (!ids.has(i)) { ids.add(i); todo.push(i); }
    for (const i of ids) if (i!==bridge) {
      if (used.has(i)) return null;
      used.add(i);
    }
    const r=acid(ids,bridge);
    if (!r || !r.en.endsWith('sulfonic acid') || !r.zh.endsWith('磺酸')) return null;
    names.push(r);
  }
  if (used.size!==at.length) return null;
  const key=name=>name.toLowerCase().replace(/[^a-z]/g,'');
  names.sort((a,b)=>key(a.en)<key(b.en)?-1:key(a.en)>key(b.en)?1:a.en<b.en?-1:a.en>b.en?1:0);
  if (names[0].en===names[1].en) names.pop();
  const en=names.map(x=>x.en.slice(0,-5)).join(' ')+' anhydride';
  const zh=names.map(x=>x.zh).join('')+'酐';
  return {name:lang==='zh'?zh:en,anion:false,P:'sulfonicAnhydride',zv:new Set(['含硫基团的写法'])};
}
