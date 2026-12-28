// Reverse complete, explicitly described formula units. A dot between
// arbitrary names does not imply a salt, a solvate or a cocrystal.
import {SOLVENTS,SOLVATE_FIELD,crystalRatio,MAX_SOLVATE_COMPONENTS} from './solvate.js';
import {chainStem,zhNum} from './naming-stems.js';
const co='OPENDRAW_COCRYSTAL';
const gcd=(a,b)=>b?gcd(b,a%b):a;
const ratio=(n,d)=>{const g=gcd(n,d);return String(n/g)+(g===d?'':'/'+d/g);};
const solvent={
  water:'O',methanol:'CO',ethanol:'CCO',acetonitrile:'CC#N',acetone:'CC(=O)C',
  tetrahydrofuran:'C1CCOC1',dimethylsulfoxide:'CS(C)=O',dimethylformamide:'CN(C)C=O',
  ethylacetate:'CCOC(=O)C',isopropanol:'CC(C)O',toluene:'Cc1ccccc1',diethylether:'CCOCC',
  hexane:'CCCCCC',dichloromethane:'ClCCl',dioxane:'O1CCOCC1',d2o:'[2H]O[2H]',h218o:'[18OH2]'
};
const saltEnd=/([二三四五六七八九]?)([锂钠钾铷铯镁钙锶钡铝铵])([二三四五六七八九]?)([锂钠钾铷铯镁钙锶钡铝铵])$/;
const positive={锂:'[Li+]',钠:'[Na+]',钾:'[K+]',铷:'[Rb+]',铯:'[Cs+]',镁:'[Mg+2]',钙:'[Ca+2]',
  锶:'[Sr+2]',钡:'[Ba+2]',铝:'[Al+3]',铵:'[NH4+]'};
const negative=new Map(Object.entries({
  氟化:'[F-]',氯化:'[Cl-]',溴化:'[Br-]',碘化:'[I-]',硝酸:'[O-][N+](=O)[O-]',硫酸:'[O-]S(=O)(=O)[O-]',
  硫酸氢:'OS(=O)(=O)[O-]',磷酸:'[O-]P(=O)([O-])[O-]',磷酸氢:'[O-]P(=O)(O)[O-]',
  磷酸二氢:'OP(=O)(O)[O-]',碳酸:'O=C([O-])[O-]',碳酸氢:'OC(=O)[O-]',四氟硼酸:'F[B-](F)(F)F',
  甲酸:'O=C[O-]',乙酸:'CC(=O)[O-]'
}));
function count(s){return s?'〇一二三四五六七八九'.indexOf(s):1;}
function ionList(label){
  const result=[];
  while(label&&result.length<10){
    const n=/^[二三四五六七八九]/.test(label)?count(label[0]):1;
    if(n>1)label=label.slice(1);
    const word=[...negative.keys()].filter(x=>label.startsWith(x)).sort((a,b)=>b.length-a.length)[0];
    if(!word)return;
    label=label.slice(word.length);
    result.push(...Array(n).fill(negative.get(word)));
  }
  return label?null:result;
}
async function doubleSalt(s,parse){
  const end=saltEnd.exec(s);
  if(!end||end[2]===end[4])return;
  const head=s.slice(0,end.index);
  const groups=[...Array(count(end[1])).fill(positive[end[2]]),...Array(count(end[3])).fill(positive[end[4]])];
  if(s==='硫酸铝钾')return groups.concat(negative.get('硫酸'),negative.get('硫酸')).join('.');
  const list=ionList(head);
  if(list?.length)return groups.concat(list).join('.');
  // Recover one organic di- or trianion using its fully neutralised
  // sodium salt. Only replace free Na+ ions and verify the complete name.
  const n=groups.reduce((sum,v)=>sum+Number(v.at(-2)==='+'?1:v.at(-2)),0);
  if(n>4||!head.endsWith('酸'))return;
  const salt=await parse(head+zhNum(n)+'钠');
  if(!salt?.smiles||salt.ambiguous)return;
  const [base,cx]=salt.smiles.split(' ');
  const pieces=base.split('.'),anion=pieces.filter(x=>x!=='[Na+]');
  if(anion.length!==1||pieces.length!==n+1)return;
  const result=groups.concat(anion).join('.');
  if(!cx)return result;
  // Every replaced ion is a single atom. Preserve the organic ion's
  // local atom indexes when changing the number or order of cations.
  if(!/^\|[&o]\d+:\d+(?:,\d+)*(?:,[&o]\d+:\d+(?:,\d+)*)*\|$/.test(cx))return;
  const start=pieces.indexOf(anion[0]),offset=groups.length-start;
  const tags=[];
  for(const part of cx.slice(1,-1).split(/,(?=[&o])/)){
    const [label,body]=part.split(':'),ids=body.split(',').map(Number);
    if(ids.some(i=>i<start))return;
    tags.push(label+':'+ids.map(i=>i+offset).join(','));
  }
  return result+' |'+tags.join(',')+'|';
}
// Read through the real editor's record path. Prevent misordered chemical
// components, unbalanced charges and host/solvent collisions from becoming
// a valid declaration. The worker is local, including its RDKit module.
async function confirm(smiles,field,expected,hostInfo=null){
  if(smiles.length>4800||smiles.split('.').length>MAX_SOLVATE_COMPONENTS)return;
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return;
  const [{Doc},{addMolToDoc,smilesToMol},{namingInputGroup,namingGroups},{namePreparedStructure}]=await Promise.all([
    import('./model.js'),import('./io.js'),import('./namer.js'),import('./naming.js')]);
  const doc=new Doc(),mol=smilesToMol(smiles);
  if(!mol||mol.atoms.length>500)return;
  mol.props=field?[field]:[];
  mol.name='formula';
  addMolToDoc(doc,mol);
  const groups=namingGroups(doc,[...doc.atoms.keys()]);
  if(groups.length!==1)return;
  const input=namingInputGroup(doc,groups[0]);
  if(!input.input)return;
  const result=namePreparedStructure(input,/\p{Script=Han}/u.test(expected)?'zh':'en');
  const compact=s=>s.toLowerCase().replace(/\s+/g,' ').replace(/[’′]/g,"'");
  if(!result.ok)return;
  if(compact(result.name)!==compact(expected)){
    // An alias may give a different systematic name. Re-read the
    // generated host and require the same charged graph, configuration,
    // and reduced ratio for every solvent, irrespective of list order.
    if(!hostInfo)return;
    const fresh=solvate(result.name);
    const ratios=({entries,counts})=>entries.map((key,i)=>key+' '+ratio(counts[i+1],counts[0])).sort().join(';');
    if(!fresh||ratios(fresh)!==ratios(hostInfo))return;
    const host=fresh.parts[0];
    if(!host||/(?:水合物|hydrate|共晶|cocrystal|溶剂合物|solvate)/i.test(host))return;
    const alt=await hostInfo.parse(host);
    if(!alt?.smiles||alt.ambiguous||alt.geometry||alt.eta5||alt.axis||alt.formulaField)return;
    const {rdkit}=await import('./rdkit.js');
    const canonical=s=>{
      const m=rdkit().get_mol(s);
      try{return m?.get_smiles();}finally{m?.delete();}
    };
    const id=canonical(hostInfo.smiles);
    if(!id||id!==canonical(alt.smiles))return;
  }
  return {smiles,ambiguous:false,source:'formula',...(field?{formulaField:field}:{})};
}
const hydrates=new Map([['半水合物',[2,1]],[' hemihydrate',[2,1]],[' sesquihydrate',[2,3]]]);
for(let n=1;n<24;n++){
  const prefix=[null,'mono','di','tri','tetra','penta','hexa','hepta','octa','nona','deca'][n]||chainStem(n)+'a';
  hydrates.set(zhNum(n)+'水合物',[1,n]);
  hydrates.set(' '+prefix+'hydrate',[1,n]);
}
export function waterDot(name){
  const m=/^([^·⋅;]+?)[·⋅]\s*([1-9]\d?)?\s*(?:water|水|H[₂2]O)$/i.exec(name);
  if(!m||/(?:水合物|hydrate|solvate|溶剂合物)$/i.test(m[1].trimEnd()))return name;
  const zh=/\p{Script=Han}/u.test(m[1]),n=Number(m[2]||1);
  // Preserve the dedicated formula parser for inorganic chloride and
  // sulfate hydrates, including their count limits.
  if(zh)return m[1].trimEnd()+'·'+(m[2]||'')+'H2O';
  for(const [suffix,[den,num]]of hydrates)
    if(den===1&&n===num&&suffix.startsWith(' '))return m[1].trimEnd()+suffix;
  return name;
}
function solvate(name){
  const lower=name.toLowerCase();
  for(const suffix of [...hydrates.keys()].sort((a,b)=>b.length-a.length)){
    if(lower.endsWith(suffix))return {parts:[name.slice(0,-suffix.length)],entries:['water'],counts:hydrates.get(suffix)};
  }
  const match=/^(.+?)(?:溶剂合物| solvate)?\s*\((\d{1,2}(?:\/\d{1,2}){1,3})\)$/i.exec(name);
  if(!match)return;
  const counts=match[2].split('/').map(Number);
  if(counts.some(x=>!x)||counts.reduce((a,b)=>a+b)>24||counts.reduce(gcd)!==1)return;
  const zh=/\p{Script=Han}/u.test(name);
  let body=match[1];
  const entries=[];
  for(let i=1;i<counts.length;i++){
    const separator=zh?'·':counts.length===2?' ':'—';
    const slot=[...SOLVENTS].find(([k,t])=>body.toLowerCase().endsWith(separator+(zh?t.zh:t.en||k).toLowerCase()));
    if(!slot||entries.includes(slot[0]))return;
    entries.unshift(slot[0]);
    body=body.slice(0,-(zh?slot[1].zh:slot[1].en||slot[0]).length-1);
  }
  return {parts:[body],entries,counts};
}
// CX atom numbers include every atom of the preceding host, including
// the metal and the ungrouped ions. Two copies in a hemihydrate keep
// independent AND/OR groups. Never count letters of a SMILES as atoms.
async function solvateGroups(host,group,copies){
  if(copies===1)return group;
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return;
  const {withMol}=await import('./rdkit.js');
  const size=withMol(host,m=>JSON.parse(m.get_json()).molecules[0].atoms.length,{removeHs:false});
  if(!size)return;
  const sets=group.slice(2,-1).split(/,(?=[&o])/).map(g=>({kind:g[0],ids:g.split(':')[1].split(',').map(Number)}));
  const mapped=[];
  for(let i=0;i<copies;i++)for(const {kind,ids} of sets){
    if(ids.some(j=>!Number.isSafeInteger(j)||j<0||j>=size))return;
    mapped.push(kind+(mapped.length+1)+':'+ids.map(j=>i*size+j).join(','));
  }
  return ' |'+mapped.join(',')+'|';
}

async function interpret(name,parse){
  const c=/^(.+?)(?:共晶| cocrystal)\s*\(([\d./:： ]+)\)$/i.exec(name);
  const ratioText=c&&crystalRatio(c[2]);
  if(c&&!ratioText)return;
  const terms=c?{parts:c[1].split(/[·—]/),entries:[],counts:ratioText.split('/').map(Number)}:solvate(name);
  if(!terms){
    const s=await doubleSalt(name,parse);
    if(!s)return;
    const [base,group]=s.split(' ');
    if(!group)return confirm(base,null,name);
    // Check the counterion order and the representative hand before
    // restoring the group copied from the verified sodium salt.
    const representative=name.replace(/^(?:rac|rel)-/i,'')
      .replace(/([RS])(?:\*|[RS])(?=[,)])/g,'$1');
    const checked=await confirm(base,null,representative);
    if(checked)checked.smiles=s;
    return checked;
  }
  const {parts,entries,counts}=terms;
  if(parts.length+entries.length!==counts.length||parts.some(x=>!x)||counts.reduce((a,b)=>a+b)>(c?12:24))return;
  const all=[];
  let hostInfo=null,stereo='';
  for(const [i,key] of parts.entries()){
    let s=saltEnd.test(key)?{smiles:await doubleSalt(key,parse)}:await parse(key);
    // Verify the representative structure and every solvent ratio
    // before restoring the host's independently indexed groups.
    const singleHost=!c&&parts.length===1&&entries.length>0;
    if(singleHost&&s?.smiles&&!s.formulaField){
      const group=/ \|[&o][1-9]\d*:\d+(?:,\d+)*(?:,[&o][1-9]\d*:\d+(?:,\d+)*)*\|$/.exec(s.smiles);
      if(group){
        s={...s,smiles:s.smiles.slice(0,group.index)};
        stereo=await solvateGroups(s.smiles,group[0],counts[0]);
        if(!stereo)return;
      }
    }
    if(!s?.smiles||s.ambiguous||s.geometry||s.eta5||s.axis||s.smiles.includes('|')||c&&s.smiles.includes('.'))return;
    if(singleHost&&!s.formulaField)hostInfo={entries,counts,smiles:s.smiles,parse};
    all.push(...Array(counts[i]).fill(s.smiles));
  }
  for(const [i,key] of entries.entries())all.push(...Array(counts[i+1]).fill(solvent[key]));
  const field=c?[co,ratioText]:[SOLVATE_FIELD,entries.map((k,i)=>k+' '+ratio(counts[i+1],counts[0])).join('; ')];
  const result=await confirm(all.join('.'),field,c?name.replace('('+c[2]+')','('+ratioText+')'):name,hostInfo);
  if(result&&stereo)result.smiles+=stereo;
  return result;
}
export async function readCrystal(name,parse){
  try{return await interpret(name.trim(),parse);}catch{return;}
}
