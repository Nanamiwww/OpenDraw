// A functional arm hangs from one numbered ring carbon through one single
// bond. Sites are proved by the matcher, not inferred from a name string.
// A lower-ranked arm is cited as a prefix when a senior suffix is present.
const principal = [
  ['acid', 'carboxylic acid', '甲酸'],
  ['sulfonic', 'sulfonic acid', '磺酸'],
  ['ester', 'carboxylate', '甲酸'],
  ['acidHalide', 'carbonyl', '甲酰'],
  ['amide', 'carboxamide', '甲酰胺'],
  ['nitrile', 'carbonitrile', '甲腈'],
  ['aldehyde', 'carbaldehyde', '甲醛'],
  ['ol', 'ol', '醇'],
  ['thiol', 'thiol', '硫醇'],
  ['amine', 'amine', '胺'],
];
const halides = {F:['fluor','氟'],Cl:['chlor','氯'],Br:['brom','溴'],I:['iod','碘']};
const plain = a => !a.iso && !a.rad && !Object.keys(a.hiso||{}).length;
const terminal = (a,el,h=0,q=0) => a.el===el && a.nb.length===1 && a.h===h && a.charge===q && plain(a);

export function functionalArm(G,root,owner,ids,api) {
  const at = G.at, a = at[root];
  if (at[owner].el!=='C' || !plain(a)) return null;
  const rest = a.nb.filter(e=>e.to!==owner);
  const count = (order,el,h=0,q=0)=>rest.filter(e=>e.o===order && terminal(at[e.to],el,h,q)).length;
  const item = (en,zh,suffix='',extra={})=>({en,zh,suffix,atoms:ids,st:new Set(),zv:[],functional:true,...extra});
  if (a.el==='N' && a.charge===1 && !a.h && ids.length===3 && count(2,'O')===1 && count(1,'O',0,-1)===1)
    return item('nitro','硝基');
  if (a.charge) return null;
  if (a.el==='S') {
    if (ids.length===1 && a.h===1) return item('sulfanyl','巯基','thiol');
    if (!a.h && ids.length===4 && count(2,'O')===2 && count(1,'O',1)===1)
      return item('sulfo','磺基','sulfonic');
    const n = count(2,'O'), edge = rest.find(e=>e.o===1 && at[e.to].el==='C');
    if (!a.h && edge && n<=2 && rest.length===n+1) {
      const r = api.sub(G,edge.to,root);
      if (!r.zh || r.atoms.length+n+1!==ids.length) return null;
      const pref = api.mono([r]);
      return item(pref.en+['sulfanyl','sulfinyl','sulfonyl'][n],pref.zh+['硫基','亚磺酰基','磺酰基'][n],
        '',{compound:true,st:r.st,zv:r.zv,functional:false});
    }
  }
  if (a.el==='N' && !a.h && ids.length===3 && rest.length===1 && rest[0].o===2) {
    const c=at[rest[0].to], edge=c.nb.find(e=>e.to!==root);
    if (c.el==='C' && !c.h && !c.charge && plain(c) && edge?.o===2) {
      if (terminal(at[edge.to],'O')) return item('isocyanato','异氰氧基');
      if (terminal(at[edge.to],'S')) return item('isothiocyanato','异氰硫基');
    }
  }
  if (a.el!=='C') return null;
  if (!a.h && ids.length===2 && count(3,'N')===1) return item('cyano','氰基','nitrile');
  if (count(2,'O')!==1) return null;
  if (a.h===1 && ids.length===2) return item('formyl','甲酰基','aldehyde');
  if (a.h || rest.length!==2) return null;
  const next = rest.find(e=>e.o===1);
  if (!next) return null;
  const x=at[next.to];
  if (!plain(x) || x.charge) return null;
  if (terminal(x,'O',1)) return item('carboxy','羧基','acid');
  if (terminal(x,'N',2)) return item('carbamoyl','氨基羰基','amide');
  if (Object.hasOwn(halides,x.el) && terminal(x,x.el)) {
    const [en,zh]=halides[x.el];
    return item(en+'ocarbonyl',zh+'羰基','acidHalide',{halogen:[en+'ide',zh]});
  }
  if (x.el==='O' && !x.h && x.nb.length===2) {
    const link = x.nb.find(e=>e.to!==root);
    if (link?.o!==1 || at[link.to].el!=='C') return null;
    const r = api.sub(G,link.to,next.to);
    if (!r.zh || r.atoms.length+3!==ids.length || !api.ester(r)) return null;
    const alkoxy = api.alkoxy(r);
    return item(alkoxy.en+'carbonyl',alkoxy.zh+'羰基','ester',
      {alcohol:r,compound:!!alkoxy.compound,st:r.st,zv:r.zv});
  }
  return null;
}

// Return null for incompatible combinations. In particular, never elide
// different alcohol residues or different halides under a common suffix.
export function materialSuffix(items,base,lang,api,byLoc) {
  const choice = principal.find(([key])=>items.some(i=>i.suffix===key));
  if (!choice) return null;
  const [key,en,zh] = choice;
  const main = items.filter(i=>i.suffix===key);
  const n=main.length, locs=main.map(i=>i.loc).sort(byLoc).join(',');
  let end=lang==='en' ? api.enMult(n)+en : api.zhMult(n)+(key==='ol' && main.every(i=>i.phenolic) ? '酚' : zh);
  if (lang==='en' && n===1 && /^[aeiou]/.test(en)) base=base.replace(base.startsWith('[')?/e(?=\]$)|e$/:/e$/,'');
  if (key==='acidHalide') {
    const x=main[0].nm.halogen;
    if (main.some(i=>i.nm.halogen[0]!==x[0])) return null;
    end += lang==='en' ? ' '+api.enMult(n)+x[0] : x[1];
  }
  let before='', after='';
  if (key==='ester') {
    const r=main[0].nm.alcohol;
    if (main.some(i=>i.nm.alcohol.en!==r.en)) return null;
    if (lang==='en') before=api.mono(main.map(i=>i.nm.alcohol)).en+' ';
    else after=api.zhMult(n)+api.ester(r)+'酯';
  }
  return {base:base+'-'+locs+'-'+end,main,before,after,locs,end};
}
