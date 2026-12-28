// Inverting a fully specified isotope descriptor (CCS 2017 §9.2).
// The same element can occur in a parent, several suffixes and a branch.
// For a bounded group of placements, require an exact name in the input
// language *and* a unique isomeric structure after rewriting the CTfile.
// Never use an unspecified isotope-enrichment mixture as a unique graph.
import {ensureStereo} from './stereo-build.js';
import {parseSmiles} from './smiles.js';
import {mappedDepictionIdentity} from './rdkit.js';
import {Doc} from './model.js';
import {namingGroups,namingInputGroup} from './namer.js';
import {nameStructure} from './naming.js';
import {addMolToDoc,docToMolfile,smilesToMol} from './io.js';
const sup='⁰¹²³⁴⁵⁶⁷⁸⁹',sub='₀₁₂₃₄₅₆₇₈₉';
const flat=s=>s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,x=>sup.indexOf(x)).replace(/[₀-₉]/g,x=>sub.indexOf(x))
  .replace(/[′’]/g,"'").replace(/[‐‑‒–−]/g,'-').replace(/（/g,'(').replace(/）/g,')');
const keys=['di','tri','tetra','penta','hexa','hepta','octa','nona','deca'];
const complexKeys=['bis','tris','tetrakis','pentakis','hexakis','heptakis','octakis','nonakis','decakis'];
const zhKeys=[...'二三四五六七八九','十'];
const labels=new Set(['H','C','N','O','S','F','Cl','Br','I','Se','P','B','Si']);
const isotope=/^(\d{1,3})([A-Z][a-z]?)(\d{0,2})$/;
const field=/^(?:[A-Z]|\d+[a-z]?'*|羰基|羟基|carbonyl|hydroxy|\d{1,3}O)$/;
function terms(body){
  const items=[];
  let pending=[];
  const units=body.split(',');
  for(const [i,part] of units.entries()){
    // In (¹³C₂,¹⁸O,2,2-²H₃,¹⁸O) the first oxygen is a letter locant
    // for deuterium. The actual oxygen label follows the H descriptor.
    if(/^\d{2}O$/.test(part)&&units.lastIndexOf(part)>i&&
      /^(?:\d+,)*\d+-[23]H\d*/.test(units.slice(i+1).join(','))){pending.push(part);continue;}
    const pair=part.split('-');
    if(pair.length>2)return;
    if(pair.length===2)pending.push(pair[0]);
    const last=pair.at(-1),m=isotope.exec(last);
    if(m&&labels.has(m[2])){
      if(!+m[1]||+m[1]>299||m[2]==='H'&&![2,3].includes(+m[1])||m[3]&&+m[3]===0||!pending.every(p=>field.test(p)))return;
      items.push({el:m[2],mass:+m[1],count:+(m[3]||1),explicit:!!m[3],loc:pending});pending=[];
    }else if(pair.length===1&&field.test(part))pending.push(part);
    else return;
  }
  return !pending.length&&items.length?items:null;
}
// CCS §9.3.1. Square brackets specify labelled material. Draw the
// marked component and retain its role in the chemical record. Counts,
// elements and sites must all be determinate. Never turn a depleted,
// selective or nonspecific sample into one guessed isotopologue.
export async function specifiedLabel(name,parse){
  if(name.length>1024)return;
  const reject=()=>({smiles:'',code:'label',rest:name});
  const labels=[];
  let variable=false;
  const ordinary=name.replace(/\[([^\[\]]{1,132})\]/gu,(whole,body,offset)=>{
    const part=flat(body);
    // Indicated H in a spiro component such as …-1,3′-[3H]indol]
    // is a ring locant, not tritium. Raised ³H remains isotopic.
    if(/^[23]H$/.test(body)&&/\[[^[\]]*-\d+['′]*,\d+['′]*-$/.test(name.slice(0,offset))&&
       /^[\p{L}-]+\]/u.test(name.slice(offset+whole.length)))return whole;
    if(/^(?:def|[<>≈~])\d+[A-Z]|^\d+[A-Z][a-z]?\d*(?:\.\d+|:)/i.test(part)){
      variable=true;return whole;
    }
    if(!/(?:^|[,\-])(?:\d{2,3}[A-Z]|[23]H(?:\d|,|$))/.test(part))return whole;
    const items=terms(part);
    if(!items){
      if(/^(?:[0-9,;O-]+)(?:[23]H|\d\d[A-Z])[\d,;\-OH]*$/.test(part))variable=true;
      return whole;
    }
    for(const item of items){
      const repeated=item.loc.length>1;
      if(repeated&&item.loc.length!==item.count)variable=true;
      labels.push({...item,offset,suffix:name.slice(offset+whole.length)});
    }
    return '('+body+')';
  });
  if(variable)return reject();
  if(!labels.length)return;
  if(labels.length>12||!ordinary||ordinary===name)return reject();
  // The English alternative in Table 9-6 uses ethan[²H]-ol.
  const hit=await parse(ordinary.replace(/^(.+)ethan(\([²³23]H\))-ol$/i,'$1ethan-1-$2ol'));
  if(!hit?.smiles||hit.ambiguous||hit.smiles.includes('.')||hit.formulaField||
     hit.geometry||hit.axis||hit.eta5||hit.polymer)return reject();
  let atoms;
  try{atoms=parseSmiles(hit.smiles).atoms;}catch{return reject();}
  const remaining=new Map();
  for(const a of atoms)if(a.iso){
    const key=a.iso+a.el;
    remaining.set(key,(remaining.get(key)||0)+1);
  }
  let prepared;
  for(const {el,mass,count,explicit,loc,offset,suffix}of labels){
    // §9.3.1 requires a subscript even for 1 if multiple labelling
    // is possible. Equivalent sites (e.g. ethane) are still distinct.
    if(!explicit&&!loc.length&&!offset&&el!=='H'&&atoms.filter(a=>a.el===el).length>1)return reject();
    if(!explicit&&el==='H'){
      if(!await ensureStereo())return reject();
      prepared??=prepare(hit.smiles)?.input;
      if(!prepared)return reject();
      const scoped=loc.length||/^-?(?:醇|ol)$/.test(suffix);
      if(!scoped&&prepared.atoms.reduce((n,a)=>n+(a.el==='H'?1:a.h),0)>1)return reject();
      for(const [h,a]of prepared.atoms.entries()){
        if(a.el!=='H'||a.iso!==mass)continue;
        const b=prepared.bonds.find(v=>v.a===h||v.b===h);
        if(!b||prepared.atoms[b.a===h?b.b:b.a].h>0)return reject();
      }
    }
    const key=mass+el;
    remaining.set(key,(remaining.get(key)||0)-count);
  }
  if([...remaining.values()].some(n=>n!==0))return reject();
  return {...hit,source:'specified-isotope',formulaField:['OPENDRAW_ISOTOPE_LABEL','specific']};
}

function descriptor(s){
  const groups=[];
  const plain=s.replace(/\(([^()]{1,132})\)/g,(original,inside,offset)=>{
    // The 2H in e.g. 1,3(2H,4H)-dione is a locant for indicated H.
    if(!/[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(inside)){
      if(/\d/.test(s[offset-1]||'')&&/^\d+[a-z]?[′']*H(?:,\d+[a-z]?[′']*H)*$/.test(inside))return original;
      if(!/(?:^|[,\-])(?:\d{2,3}[A-Z]|[23]H(?:\d|,|$))/.test(inside))return original;
    }
    const items=terms(flat(inside));
    if(!items)return original;
    const before=s.slice(0,offset),after=s.slice(offset+original.length);
    let times=1;
    for(const [i,k] of keys.entries())if(before.endsWith(k+'[')||before.endsWith(zhKeys[i]+'[')||before.endsWith(complexKeys[i]+'['))times=i+2;
    for(const item of items)groups.push({...item,count:item.count*times,after});
    return before.endsWith('[')?'\u0001':'';
  }).replace(/\[\u0001([a-zA-Z\u4e00-\u9fa5 ]+)\]/g,(whole,body,i,word)=>
    complexKeys.some(k=>word.slice(0,i).endsWith(k))||/^[甲乙丙丁戊己庚辛壬癸][硅锗锡铅]基$/.test(body)?'('+body+')':body).replaceAll('\u0001','')
    .replace(/(tetr|pent|hex|hept|oct|non|dec)a(one|ol|amine)$/,'$1$2').replace(/--/g,'-').replace(/^-/,'');
  return {groups,plain};
}
function prepare(s){
  const m=smilesToMol(s);
  if(!m||m.atoms.length>88)return;
  const doc=new Doc();addMolToDoc(doc,m);
  const parts=namingGroups(doc,[...doc.atoms.keys()]);
  if(parts.length!==1)return;
  const {input}=namingInputGroup(doc,parts[0]);
  if(!input?.atoms||input.unknownStereo||input.atoms.some(a=>a.rad))return;
  return {doc,input};
}
function slots(g,group){
  const positions=[];
  for(const [i,a] of g.atoms.entries()){
    const {el,after,loc}=group;
    if(el==='H'?!a.h:a.el!==el||a.iso)continue;
    if(el==='C'&&/^(?:甲基|methyl)/i.test(after)&&a.h!==3)continue;
    if(el==='O'&&loc.length===1){
      const double=g.bonds.some(b=>(b.a===i||b.b===i)&&b.order===2);
      if(/^(羰基|carbonyl)$/.test(loc[0])&&!double||/^(羟基|hydroxy)$/.test(loc[0])&&!a.h)continue;
    }
    positions.push(i);
  }
  return positions;
}
function labelledMol(doc,atoms,chosen){
  const copy=doc.clone(),attached=new Map();
  for(const [i,el,iso] of chosen){
    const a=copy.atoms.get(atoms[i].origin.docId);
    if(el!=='H'){a.iso=iso;continue;}
    const k=attached.get(i)||0,theta=.404+2.09*k,r=copy.style.bondLength;
    const h=copy.addAtom(a.x+r*Math.cos(theta),a.y+r*Math.sin(theta),{el:'H',iso});
    copy.addBond(a.id,h.id);attached.set(i,k+1);
  }
  const m=docToMolfile(copy);
  const answer=m.molblock&&mappedDepictionIdentity(m.molblock);
  return answer&&JSON.parse(answer).smiles;
}
const compare=s=>flat(s).replace(/([2-9])\^/g,'$1').replace(/\s+/g,' ').trim();
// P-82.6.3.2. A functional locant in parentheses designates an
// existing atom of the retained name. OPSIN may instead attach a new
// carboxyl or cyano group. Only one atom of the specified kind can qualify.
async function functionalSite(text,parse){
  const match=/^(.*?)\((carboxyl|羧基|cyano|氰基|carbonyl|羰基)-(\d{2})(C|N)\)(.+)$/i.exec(flat(text));
  if(!match)return;
  const [,prefix,term,digits,el,suffix]=match;
  const mass=Number(digits),cyano=/^(?:cyano|氰基)$/i.test(term),acid=/^(?:carboxyl|羧基)$/i.test(term);
  if(el==='N'?(!cyano||![14,15].includes(mass)):el!=='C'||![11,12,13,14].includes(mass))return;
  if(/^\d|^-/.test(suffix)||/^.*(?:carboxyl|羧基|cyano|氰基|carbonyl|羰基)-\d{2}[CN]\)/i.test(prefix+suffix))return;
  const s=await parse(prefix+suffix);
  if(!s?.smiles||s.ambiguous||s.geometry||s.axis||s.eta5||/[.|]/.test(s.smiles)||!await ensureStereo())return;
  const base=prepare(s.smiles);
  if(!base||base.input.atoms.some(a=>a.iso||a.charge))return;
  const {doc,input:{atoms,bonds}}=base;
  const sites=[];
  for(const [i,a] of atoms.entries()){
    if(a.el!=='C')continue;
    const nb=bonds.filter(b=>b.a===i||b.b===i).map(b=>({j:b.a===i?b.b:b.a,o:b.order}));
    const hetero=nb.find(({j,o})=>cyano?atoms[j].el==='N'&&o===3:atoms[j].el==='O'&&o===2);
    if(!hetero||acid&&!nb.some(({j,o})=>atoms[j].el==='O'&&atoms[j].h===1&&o===1))continue;
    sites.push(el==='C'?i:hetero.j);
  }
  if(sites.length!==1)return;
  const smiles=labelledMol(doc,atoms,[[sites[0],el,mass]]);
  if(!smiles)return;
  const actual=prepare(smiles);
  if(!actual||actual.input.atoms.length!==atoms.length||actual.input.bonds.length!==bonds.length)return;
  const index=actual.input.atoms.findIndex(a=>a.iso===mass&&a.el===el);
  if(index<0||actual.input.atoms.filter(a=>a.iso).length!==1)return;
  const restored=labelledMol(actual.doc,actual.input.atoms,[[index,el,0]]);
  if(!restored||restored!==labelledMol(doc,atoms,[]))return;
  return {smiles,ambiguous:false,source:'isotope'};
}
async function resolve(text,parse){
  const {groups,plain}=descriptor(text);
  if(!groups.length||groups.length>12||groups.reduce((s,t)=>s+t.count,0)>42||plain.length<1)return;
  let s=await parse(plain);
  if((!s?.smiles||s.ambiguous)&&/^氨基乙酸$/.test(plain))s=await parse('2-氨基乙酸');
  if(!s?.smiles||s.ambiguous||s.geometry||s.axis||s.eta5||/[.|]/.test(s.smiles)||!await ensureStereo())return;
  const base=prepare(s.smiles);
  if(!base||base.input.atoms.some(a=>a.iso))return;
  const {doc,input}=base;
  const target=compare(text),lang=/\p{Script=Han}/u.test(text)?'zh':'en';
  for(const g of groups)g.pos=slots(input,g);
  groups.sort((a,b)=>a.pos.length-b.pos.length);
  const chosen=[],used=input.atoms.map(()=>0),occupied=new Set(),found=new Set(),seen=new Set();
  let nodes=0,attempts=0,overflow=false;
  function tryGraph(){
    const signature=chosen.map(a=>a.join(':')).sort().join(';');
    if(seen.has(signature))return;
    seen.add(signature);
    if(++attempts>150){overflow=true;return;}
    const g={...input,atoms:input.atoms.map(a=>({...a})),bonds:[...input.bonds]};
    for(const [i,el,iso]of chosen){
      if(el!=='H'){g.atoms[i].iso=iso;continue;}
      g.atoms[i].h--;
      g.bonds.push({a:i,b:g.atoms.length,order:1});
      g.atoms.push({el:'H',h:0,iso,charge:0,rad:0});
    }
    if(compare(nameStructure(g,lang).name||'')!==target)return;
    const smiles=labelledMol(doc,input.atoms,chosen);
    if(!smiles)return;
    const actual=prepare(smiles);
    if(actual&&compare(nameStructure(actual.input,lang).name||'')===target)found.add(smiles);
  }
  function select(k,start,n){
    if(++nodes>4600){overflow=true;return;}
    if(k===groups.length){tryGraph();return;}
    const {el,mass,pos}=groups[k],hydrogen=el==='H';
    if(!n){select(k+1,0,groups[k+1]?.count||0);return;}
    for(let j=start;j<pos.length;j++){
      if(found.size>1||overflow)return;
      if(!hydrogen&&pos.length-j<n)break;
      const i=pos[j];
      if(hydrogen?used[i]>=input.atoms[i].h:occupied.has(i))continue;
      if(hydrogen)used[i]++;else occupied.add(i);
      chosen.push([i,el,mass]);
      select(k,hydrogen?j:j+1,n-1);
      chosen.pop();
      if(hydrogen)used[i]--;else occupied.delete(i);
    }
  }
  select(0,0,groups[0].count);
  if(found.size===1&&!overflow)return {smiles:[...found][0],ambiguous:false,source:'isotope'};
}
export async function readNuclides(name,parse){
  try{
    if(/(?:羧基|羰基|氰基|carboxyl|carbonyl|cyano)[‐‑‒–−-][⁰¹²³⁴⁵⁶⁷⁸⁹\d]{2}[CN]/i.test(name))
      return await functionalSite(name.trim(),parse);
    return await resolve(name.trim(),parse);
  }catch{return;}
}
