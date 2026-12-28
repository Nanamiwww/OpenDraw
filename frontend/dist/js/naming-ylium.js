// IUPAC P-73.3.2, table 7.5. CCS 2017 §§2.1, 6.7.2
// and pp. 25, 31, 62, 136, 265–266, 462–463. For Chinese we explicitly
// name removal of hydride from the corresponding lambda-4 parent.
// No drawing or aromatic flag can replace an explicit formal charge.
import { chemicalPattern, matchesPattern } from './naming-graph-pattern.js';
import { repeatedIons } from './naming-ionic-roots.js';
const hetero=[
  ['O','','','呫吨'],['S','thio','硫代','噻吨'],
  ['Se','seleno','硒代','硒杂蒽'],['Te','telluro','碲代','碲杂蒽']
];
export const yliumParents=[];
for(const [el,en,zh,xanthene] of hetero){
  // Perimeter, then fusion edges. Each skeletal site participates in
  // exactly one double bond, independently of the chosen Kekulé form.
  function add(name,word,site,perimeter,extra=[]){
    const keys=perimeter.split(' ');
    const atoms=keys.map(v=>v===String(site)?el+'/0/1/'+v+'/1':
      'C/'+(v.endsWith('a')?'0':'1')+'/0/'+v+'/1');
    const join=(a,b)=>keys.indexOf(a)+'~'+keys.indexOf(b);
    const bonds=keys.map((k,i)=>join(k,keys[(i+1)%keys.length])).concat(extra.map(([a,b])=>join(a,b)));
    const chinese=site+'λ⁴-'+word+'-'+site+'-基正离子';
    yliumParents.push([name,chinese,'optoelectronic',atoms.join(' '),bonds.join(' ')]);
  }
  add(en+'pyrylium',zh+'吡喃',1,'1 2 3 4 5 6');
  for(const i of [1,2])add(i+'λ⁴-benzo'+en+'pyran-'+i+'-ylium','苯并'+zh+'吡喃',i,
    '1 2 3 4 4a 5 6 7 8 8a',[['4a','8a']]);
  add(en+'xanthylium',xanthene,10,'1 2 3 4 4a 10 10a 5 6 7 8 8a 9 9a',[['4a','9a'],['8a','10a']]);
}

// CCS 2017 §6.7.4. Require explicit negative sites and complete
// independent branches. Opening a lactone is never inferred here.
const acidArms=[];
for(const [tail,en,zh] of [['C(=O)[O-]','benzoate','苯甲酸'],['S(=O)(=O)[O-]','benzenesulfonate','苯磺酸']]){
  for(let site=2;site<=4;site++){
    const graph='[c:1]1'+'c'.repeat(site-1)+'('+tail+')'+'c'.repeat(6-site)+'1';
    acidArms.push({site,en,zh,pattern:chemicalPattern(graph)});
  }
}
export function yliumAnion(G,root,ids){
  const a=G.at[root];
  if(ids.length===1&&a.el==='O'&&a.charge===-1&&!a.h&&!a.iso&&!a.rad&&a.nb.length===1)
    return {en:'olate',zh:'氧负离子',atoms:ids,anion:true};
  if(ids.some(i=>Object.keys(G.at[i].hiso||{}).length))return null;
  for(const x of acidArms)if(matchesPattern(G.at,ids,x.pattern,new Set([root])))
    return {en:x.en,zh:x.zh,atoms:ids,site:x.site,anion:true};
  return null;
}
// An olate at C-3 of a chromene is outside its benzene ring. Junction
// pi bonds may be assigned on either side in equivalent Kekulé drawings.
export const phenolicSite=(cycles,loc)=>loc>=1&&loc<=8&&(cycles===3||cycles===2&&loc>=5);
export function yliumEnd(t,ions,lang,api){
  if(ions.some(i=>i.nm.site)){
    if(ions.length!==1)return null;
    const {loc,nm}=ions[0];
    return {wrap:word=>nm.site+'-'+api.enclose(word+'-'+loc+(lang==='en'?'-yl':'-基'))+nm[lang]};
  }
  const n=ions.length,locs=ions.map(i=>+i.loc).sort((a,b)=>a-b);
  if(n>3)return null;
  const end=lang==='en'?(n===1?'olate':api.enBis(n)+'(olate)'):
    (n===1?'':repeatedIons[n])+(locs.every(x=>phenolicSite(t.cycles,x))?'酚':'醇');
  return {wrap:word=>word+'-'+locs.join(',')+'-'+end};
}
