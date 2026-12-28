// Additive nomenclature (IUPAC Red Book IR-9). Anionic halogen complexes
// use the explicit single-bond Lewis graph, including the centre's charge.
// Each pair is [number of halide ligands, formal oxidation state].
// Neither the number of bonds alone nor an uncharged metal proves a match.
const metals = new Map([
  ['Cu','cuprate','铜',2,1,4,2], ['Ag','argentate','银',2,1],
  ['Au','aurate','金',2,1,4,3], ['Zn','zincate','锌',4,2],
  ['Cd','cadmate','镉',4,2], ['Hg','mercurate','汞',4,2],
  ['Al','aluminate','铝',4,3,6,3], ['Ga','gallate','镓',4,3,6,3],
  ['In','indate','铟',4,3,6,3], ['Ni','nickelate','镍',4,2],
  ['Pd','palladate','钯',4,2,6,4], ['Pt','platinate','铂',4,2,6,4],
  ['Fe','ferrate','铁',4,2,4,3,6,3], ['Co','cobaltate','钴',4,2,6,3],
  ['Rh','rhodate','铑',6,3], ['Ir','iridate','铱',6,3,6,4],
  ['Cr','chromate','铬',6,3], ['Mn','manganate','锰',4,2],
  ['Ru','ruthenate','钌',6,3,6,4], ['Os','osmate','锇',6,4],
  ['Ti','titanate','钛',6,4], ['Zr','zirconate','锆',6,4],
  ['Hf','hafnate','铪',6,4], ['Sn','stannate','锡',6,4],
  ['Pb','plumbate','铅',4,2,6,4], ['Bi','bismuthate','铋',6,3],
].map(([metal,en,zh,...pairs])=>[metal,{en,zh,sites:Array.from({length:pairs.length/2},
  (_,i)=>({count:pairs[2*i],oxidation:pairs[2*i+1]}))}]));
const roman=['','I','II','III','IV'];
const halides = new Map([['F', ['fluorido', '氟']], ['Cl', ['chlorido', '氯']],
  ['Br', ['bromido', '溴']], ['I', ['iodido', '碘']]]);

export function halometalateElements(atoms) {
  if (![3,5,7].includes(atoms.length)) return false;
  const centres = atoms.filter(a => metals.has(a.el));
  if (centres.length !== 1 || !metals.get(centres[0].el).sites.some(x=>x.count===atoms.length-1)) return false;
  return atoms.every(a => a === centres[0] || halides.has(a.el));
}

export function halometalate(graph, refuse) {
  const { at } = graph;
  if (!halometalateElements(at)) return null;
  const i = at.findIndex(a => metals.has(a.el)), centre = at[i], spec = metals.get(centre.el);
  const n=at.length-1, charge=centre.charge, oxidation=charge+n;
  if (centre.nb.length!==n || !spec.sites.some(x=>x.count===n && x.oxidation===oxidation)) return null;
  if (!centre.nb.every(({ to, o }) => {
    const atom = at[to];
    return o === 1 && atom.charge === 0 && atom.nb.length === 1 && atom.nb[0].to === i;
  })) return null;
  if (graph.units || graph.unknownStereo || graph.squarePlanar || graph.cipA?.size || graph.cipB?.size ||
      at.some(a=>a.h || a.iso || a.rad || Object.keys(a.hiso||{}).length))
    refuse('暂不支持标注构型、核素或带氢的卤合金属酸根');
  const counts = new Map();
  for (const {to} of centre.nb) {
    const el = at[to].el;
    counts.set(el, (counts.get(el) || 0) + 1);
  }
  // Br, Cl, F, I sort identically by their element symbols (Chinese
  // ligand order) and by their English additive ligand names.
  const ordered = [...counts].sort(([a], [b]) => a.localeCompare(b, 'en'));
  const english = ordered.map(([el, k]) => ['', '', 'di', 'tri', 'tetra','penta','hexa'][k] + halides.get(el)[0]).join('');
  const chinese = ordered.map(([el, k]) => ['', '', '二', '三', '四','五','六'][k] + halides.get(el)[1]).join('·');
  return {
    en: english + spec.en + '(' + roman[oxidation] + ')',
    zh: chinese + '合' + spec.zh + '(' + roman[oxidation] + ')酸',
    style: 'ate', charge, inorganic: true, halometalate: true,
  };
}

// A six-coordinate [Bi-3] with six ordinary bonds exceeds the
// valence accepted by RDKit. Also recognize Bi(III) with six halide
// donors. Only the temporary naming graph uses a single-bond form.
export function bismuthHalide(graph,refuse){
  const {at}=graph;
  const centre=at.findIndex(a=>a.el==='Bi');
  if(centre<0||at.length!==7||at[centre].charge!==3||at[centre].h||at[centre].nb.length!==6)return;
  if(!at.every((a,i)=>i===centre?a.nb.every(b=>b.o===9&&!b.donates):
    halides.has(a.el)&&a.charge===-1&&!a.h&&a.nb.length===1&&a.nb[0].o===9&&a.nb[0].donates&&a.nb[0].to===centre))return;
  const atoms=at.map((a,i)=>({...a,charge:i===centre?-3:0,nb:a.nb.map(b=>({...b,o:1}))}));
  const label=halometalate({...graph,at:atoms},refuse);
  if(label)return {...label,dativeComplex:true};
}

// Inverse of the single-bond representation above. The dative
// coordination reader gets first choice for a free complex. For salts,
// match the entire shell and balance one kind of counterion. A formula
// or a terminal "(III)" on its own is never a coordination pattern.
const counterions=[
  ['Li','lithium','锂',1],['Na','sodium','钠',1],['K','potassium','钾',1],
  ['Rb','rubidium','铷',1],['Cs','caesium','铯',1],['Ag','silver','银',1],
  ['Mg','magnesium','镁',2],['Ca','calcium','钙',2],['Sr','strontium','锶',2],
  ['Ba','barium','钡',2],['Zn','zinc','锌',2],['Al','aluminium','铝',3],['NH4','ammonium','铵',1]
];
const halideTokens=[new Map(),new Map()];
for(const [el,words] of halides){
  for(let lang=0;lang<2;lang++){
    const digits=lang?['','','二','三','四','五','六']:['','','di','tri','tetra','penta','hexa'];
    for(let n=1;n<=6;n++)halideTokens[lang].set(digits[n]+words[lang],{el,n});
  }
}
function ligandsOf(word,zh){
  const found=[],seen=new Set();
  const tokens=halideTokens[zh?1:0];
  while(word&&found.length<6){
    let match;
    for(const [term,item]of tokens)if(word.startsWith(term)){match=[term,item];break;}
    if(!match)return;
    const [term,{el,n}]=match;
    if(seen.has(el)||found.length+n>6)return;
    seen.add(el);
    found.push(...Array(n).fill(el));
    word=word.slice(term.length);
    if(zh&&word){
      if(!/^[·⋅]./.test(word))return;
      word=word.slice(1);
    }
  }
  if(!word)return found;
}
export function readHalometalate(text){
  if(text.length>512)return;
  const zh=text.includes('合');
  let body=text.trim().replace(/\s+/g,' '),cation=null,nPrefix=1,mPrefix=1;
  if(zh){
    if(body.endsWith('酸根离子'))body=body.slice(0,-4);
    else{
      cation=counterions.find(x=>body.endsWith('酸'+x[2]));
      if(!cation)return;
      body=body.slice(0,-1-cation[2].length);
    }
  }else{
    body=body.toLowerCase().replace(/^aluminum /,'aluminium ').replace(/^cesium /,'caesium ');
    const head=/^([a-z]+) (.+)$/.exec(body);
    if(head){
      const c=/^(di|tri)?([a-z]+)$/.exec(head[1]);
      cation=counterions.find(x=>x[1]===c[2]);
      if(!cation)return;
      nPrefix=c[1]?c[1]==='di'?2:3:1;
      body=head[2];
      const mult=/^(bis|tris) *([([{])(.+)([)\]}])$/.exec(body);
      if(mult){
        if('([{'.indexOf(mult[2])!==')]}'.indexOf(mult[4]))return;
        mPrefix=mult[1]==='bis'?2:3;
        body=mult[3].trim();
      }
    }
  }
  const state=/\((I|II|III|IV)\)$/i.exec(body);
  if(!state)return;
  const oxidation=roman.indexOf(state[1].toUpperCase());
  body=body.slice(0,state.index);
  for(const [symbol,spec]of metals){
    const tail=zh?'合'+spec.zh:spec.en;
    if(!body.endsWith(tail))continue;
    const ligands=ligandsOf(body.slice(0,-tail.length),zh);
    if(!ligands||!spec.sites.some(x=>x.count===ligands.length&&x.oxidation===oxidation))continue;
    const q=ligands.length-oxidation;
    if(q<1)return;
    const anion=symbol==='Bi'?'[Bi+3]'+ligands.map(a=>'(<-['+a+'-])').join('')
      :'['+symbol+'-'+(q===1?'':q)+']'+ligands.slice(1).map(a=>'('+a+')').join('')+ligands[0];
    if(!cation)return anion;
    const div=q===cation[3]?q:1; // charges in this table are 1, 2 or 3
    const n=q/div,m=cation[3]/div;
    if(!zh&&(nPrefix!==n||mPrefix!==m))return;
    const ion='['+cation[0]+'+'+(cation[3]===1?'':cation[3])+']';
    return [...Array(n).fill(ion),...Array(m).fill(anion)].join('.');
  }
}
