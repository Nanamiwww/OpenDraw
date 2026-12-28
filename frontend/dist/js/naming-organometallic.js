// Only discrete, neutral, explicitly covalent molecules. Mixed organyl
// groups must be independently nameable and partition the entire graph.
const metal = {
  Li:['lithium','锂',1], Na:['sodium','钠',1], K:['potassium','钾',1],
  Be:['beryllium','铍',2],Mg:['magnesium','镁',2], Hg:['mercury','汞',2], Zn:['zinc','锌',2], Cd:['cadmium','镉',2],
  Al:['aluminium','铝',3], Ga:['gallium','镓',3], In:['indium','铟',3],
  Ge:['germane','锗烷',4], Sn:['stannane','锡烷',4],
};
const halide = {
  F:['fluoride','氟化','fluoro'], Cl:['chloride','氯化','chloro'],
  Br:['bromide','溴化','bromo'], I:['iodide','碘化','iodo'],
};
const chalcogen = {
  Se:['selenide','硒醚','selenoxide','硒亚砜','selenone','硒砜'],
  Te:['telluride','碲醚','telluroxide','碲亚砜','tellurone','碲砜'],
};

export function nameCovalentReagent(G, lang, api) {
  const atoms = G.at;
  const centres = atoms.flatMap((a,i)=>Object.hasOwn(metal,a.el) || Object.hasOwn(chalcogen,a.el) ? [i] : []);
  if (centres.length===1 && Object.hasOwn(metal,atoms[centres[0]].el)) {
    const centre = atoms[centres[0]];
    if (!centre.charge && centre.nb.some(b => b.o===1 && atoms[b.to].el==='C') &&
        atoms.some(a=>a.charge) && !atoms.some(a=>a.nb.some(b=>b.o===9)))
      api.refuse('配体含形式电荷，暂不支持该共价有机金属试剂的命名');
  }
  if (!centres.length || centres.length>2 || G.squarePlanar || G.unknownStereo ||
      G.cipA.size || G.cipB.size || atoms.some(a=>a.charge || a.rad || a.iso ||
        Object.keys(a.hiso || {}).length || a.nb.some(b=>b.o===9))) return null;
  const first = atoms[centres[0]], el = first.el, ch = chalcogen[el];
  const pair = centres.length===2;
  if (centres.some(i=>atoms[i].el!==el || atoms[i].h) ||
      (pair && (!ch || !first.nb.some(b=>b.to===centres[1] && b.o===1)))) return null;
  const covered = new Set(centres), arms = [], halogens = [];
  let oxo = 0;
  for (const centre of centres) {
    let n = 0;
    for (const {to,o} of atoms[centre].nb) {
      const end = atoms[to];
      if (o===2 && ch && !pair && end.el==='O' && end.nb.length===1 && !end.h) {
        if (++oxo>2) return null;
        covered.add(to);
        continue;
      }
      if (o!==1) return null;
      n++;
      if (centres.includes(to)) continue;
      if (!ch && Object.hasOwn(halide,end.el) && end.nb.length===1 && !end.h) {
        halogens.push(halide[end.el]);
        covered.add(to);
      } else if (end.el==='C') arms.push({root:to,centre});
      else return null;
    }
    if (n!==(ch ? 2 : metal[el][2])) return null;
  }
  if (!arms.length || new Set(halogens).size>1) return null;
  // Two attachment points in the same organic fragment imply a ring.
  // Keep it with ring nomenclature instead of treating it as two ligands.
  const seen=new Set(centres);
  for (const {root} of arms) {
    if (seen.has(root)) return null;
    const todo=[root]; seen.add(root);
    while (todo.length) for (const {to} of atoms[todo.pop()].nb) {
      if (!seen.has(to)) { seen.add(to); todo.push(to); }
    }
  }
  // R–Se–C≡N and R–Te–C≡N have their own functional-class name.
  if (ch && arms.some(({root})=>atoms[root].nb.some(b=>b.o===3 && atoms[b.to].el==='N'))) return null;
  const subs = [];
  for (const {root,centre} of arms) {
    const sub = api.sub(G,root,centre);
    if (sub.atoms.some(i=>covered.has(i))) return null;
    for (const i of sub.atoms) covered.add(i);
    subs.push(sub);
  }
  if (covered.size!==atoms.length) return null;
  // §6.6.1.1. In the Ge and Sn hydrides, a repeated locanted
  // ring is a complex substituent: bis(4,5-dihydrothiophen-2-yl).
  const full=['Ge','Sn'].includes(el)&&!halogens.length&&subs.some(x=>x.hasLoc);
  const formatted=full?subs.map(x=>x.hasLoc?{...x,compound:true}:x):subs;
  const prefix = api.mono(formatted,true)[lang];
  if (!prefix) return null;
  let name;
  if (ch) {
    const kind = ch[2*oxo+(lang==='zh'?1:0)];
    const mixed = subs[0].en!==subs[1].en;
    const groups = mixed ? [...subs].sort(api.alpha).map(s=>api.mono([s])[lang]).join(lang==='en'?' ':'') : prefix;
    name = groups+(lang==='en' ? (pair?' di':' ') : pair?'二':'')+kind;
  } else {
    const [en,zh] = metal[el], h = halogens[0];
    // CCS §§6.6.4.1, 6.6.4.3. Negative ligands precede the organic
    // groups in Chinese. Tin and germanium use parent hydride names.
    if (lang==='zh') {
      if (h && ['Ge','Sn'].includes(el))
        name=api.mono([...subs,...halogens.map(x=>({en:x[2],zh:x[1][0]}))],true).zh+zh;
      else if(full)name=prefix.replace(/\)\(([二三四](?:[甲乙丙丁]基|苯基))\)$/u,')$1')+'甲'+zh;
      else name = (h ? api.zhMult(halogens.length)+h[1] : '')+prefix+zh;
    }
    else if (h && !['Mg','Hg'].includes(el)) {
      const ligands = halogens.map(x=>({en:x[2],zh:x[1][0]}));
      name = api.mono([...subs,...ligands],true).en+en;
    } else name = prefix+en+(h?' '+h[0]:'');
  }
  return {name,P:'covalentReagent',anion:false,zv:new Set(subs.flatMap(s=>[...(s.zv||[])]))};
}
