// CCS 2017 §6.3.3, p.191. Alkoxides and their chalcogen analogues.
// The English reader can put an uncharged metal beside the neutral
// parent for "phenol sodium salt", or read "ethylsulfide" as Et-S-Et.
// Resolve a unique anion explicitly rather than charging a guessed atom.
import {parseSmiles} from './smiles.js';
import {chainStem} from './naming-stems.js';
import {hydrideCations,hydrohalideSites} from './naming-ionic-roots.js';

const metals=[
  ['Li','lithium','锂',1],['Na','sodium','钠',1],['K','potassium','钾',1],
  ['Rb','rubidium','铷',1],['Cs','caesium','铯',1],['Mg','magnesium','镁',2],
  ['Ca','calcium','钙',2],['Sr','strontium','锶',2],['Ba','barium','钡',2]
];
const lookup=new Map();
for(const m of metals){lookup.set(m[1],m);lookup.set(m[2],m);}
lookup.set('cesium',lookup.get('caesium'));
// Zinc and aluminium here require an explicit number of counterions.
// Do not infer metal oxidation states from an unqualified "X salt".
const counted=new Map(lookup);
for(const ion of [['Zn','zinc','锌',2],['Al','aluminium','铝',3]]){
  counted.set(ion[1],ion);
  counted.set(ion[2],ion);
}
counted.set('aluminum',counted.get('aluminium'));
const zhCount=c=>({二:2,双:2,三:3,叁:3})[c];
const charge=g=>g.atoms.reduce((q,a)=>q+a.charge,0);
const chalcogens=new Set(['O','S','Se','Te']);
const oneGraph=s=>!!s&&!/[.*:\s]/.test(s)&&s.length<=2000;

function explicitParents(parent,count){
  const mult=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca'][count];
  if(!mult)return false;
  const complex=count===2?'bis':count===3?'tris':mult+'kis';
  const head=parent.startsWith(complex)?complex:parent.startsWith(mult)?mult:'';
  const body=parent.slice(head.length);
  if(!head)return false;
  if(!/^(?:ammonium|phosphonium)$/.test(body)){
    if(!/^[([{]/.test(body)||!/[)\]}]$/.test(body))return false;
    let depth=0;
    for(const [k,c]of [...body].entries()){
      if('([{'.includes(c))depth++;
      if(')]}'.includes(c))depth--;
      if(depth<=0&&k!==body.length-1)return false;
    }
    if(depth)return false;
  }
  return true;
}

// Last line of defence for salts that do not use the simple metal
// grammar. Inspect the actual fragments, including salts of organic
// cations. Named mixtures and explicit lists of ions have their own
// stoichiometry. A solvate is checked on its salt host before assembly.
// Neutral B.nHX and ionic B(H)n + nX- use different charge
// conventions. Only the former needs a basic-site count here.
// Keep a named co-crystal or a list of explicit components separate.
function supportedHydrohalide(word,smiles,field){
  if(!/(?:hydro(?:chlor|brom|fluor|iod)ide|盐酸|氢[氟溴碘]酸)/i.test(word)||
     /[;；]|\s+and\s+|共晶|\bcocrystal\b/iu.test(word))return true;
  const fragments=smiles.split(' ')[0].split('.');
  const hx=fragments.filter(s=>/^(?:F|Cl|Br|I)$/.test(s));
  if(!hx.length)return true;
  const bases=fragments.filter(s=>!hx.includes(s)&&(!field||s!=='O'));
  if(!bases.length||new Set(hx).size!==1||new Set(bases).size!==1)return false;
  try{
    const {atoms,bonds}=parseSmiles(bases[0]);
    if(charge({atoms}))return false;
    const at=atoms.map(a=>({...a,nb:[]}));
    for(const {a,b,order}of bonds){
      at[a].nb.push({to:b,o:order});
      at[b].nb.push({to:a,o:order});
    }
    // Also read primary, secondary and tertiary organophosphines as
    // neutral HX adducts. Do not turn a phosphine oxide or a high
    // bonding-number phosphorus centre into a phosphonium ion.
    const phosphines=at.filter(a=>a.el==='P'&&!a.charge&&a.nb.length&&
      a.h+a.nb.length===3&&a.nb.every(e=>e.o===1&&at[e.to].el==='C')).length;
    const count=hydrohalideSites(at)+phosphines;
    return hx.length%bases.length===0&&hx.length<=bases.length*count;
  }catch{return false;}
}

// In the ratio notation on p.185, the first number counts the base.
// Only a complete simple name can take this prefix/suffix. Amino-acid
// salts are resolved by the position-specific biochemical reader.
export function chineseHydrohalide(word){
  if(word.length>320||!/(?:盐酸|氢[氟溴碘]酸)/.test(word)||/水合物|水合|[·⋅]/.test(word))return;
  const tail=/^(.+?)([单一二三四五六]?)(盐酸|氢[氟溴碘]酸)盐(?:\(1[/:]([1-6])\))?$/.exec(word);
  const head=/^([单一二三四五六]?)(盐酸|氢[氟溴碘]酸)-?(.+)$/.exec(word);
  if(!tail&&!head)return;
  const [,coeff,acid]=head||['',tail[2],tail[3]];
  const base=tail?.[1]||head[3];
  const count=Number(tail?.[4]||0),given=coeff==='单'?1:'〇一二三四五六'.indexOf(coeff);
  if(count&&given&&count!==given||/(?:盐酸|氢[氟溴碘]酸|[;；·⋅])/.test(base))return null;
  const copies=given||count||1;
  const halogen={盐酸:'Cl',氢氟酸:'F',氢溴酸:'Br',氢碘酸:'I'}[acid];
  if(/氨酸|氨酰胺|胱氨酸|天冬酰胺|门冬酰胺/.test(base)){
    if(acid!=='盐酸')return;
    return {amino:base+(copies===1?'':'〇一二三四五六'[copies])+acid+'盐'};
  }
  return {base,add:('.'+halogen).repeat(copies)};
}

export function intactSalt(word,smiles,field){
  if(!supportedHydrohalide(word,smiles,field))return false;
  // Dative ring closures can connect different dot-delimited segments.
  // The coordination reader validates the complete complex instead.
  if(!smiles?.includes('.')||!/[+-]\d*\]/.test(smiles)||/(?:\||<-|->)/.test(smiles))return true;
  if(/[;；]|\s+and\s+|共晶|\bcocrystal\b/iu.test(word))return true;
  const ions=[];
  try{
    for(const s of smiles.split('.')){
      const g=parseSmiles(s);
      ions.push({q:charge(g),key:g.atoms.filter(a=>a.el!=='H').map(a=>a.el).sort().join('/'),s});
    }
  }catch{return false;}
  const pos=ions.filter(a=>a.q>0),neg=ions.filter(a=>a.q<0);
  if(!pos.length&&!neg.length)return true;
  if(!pos.length||!neg.length){
    // Free ions may be named on their own, but a disconnected neutral
    // organic fragment cannot satisfy a cation's charge in a salt.
    return !/(?:ate|ite|ide|salt|ium)(?:\s*\([\d\s:/]+\))?$|酸[一二三四五六]?(?:钠|钾|镁|钙|铁|铜|铵)(?:\([^)]+\))?$/iu.test(word.trim());
  }
  if(ions.reduce((s,p)=>s+p.q,0)!==0)return false;
  if(field)return true;
  const same=(arr,k)=>arr.every(x=>x[k]===arr[0][k]);
  // Reject an unnamed neutral acid alongside its conjugate base
  // or an added hydrogen on only some copies of a repeated anion.
  if(same(neg,'key')&&ions.some(x=>x.q===0&&x.key===neg[0].key))return false;
  if(!same(pos,'s')||!same(neg,'key'))return true;
  if(!same(neg,'q')&&!/\bhydrogen\b|酸[一二三]?氢/iu.test(word))return false;
  if(pos.length>1&&neg.length>1&&same(neg,'q')){
    let a=pos.length,b=neg.length;
    while(b)[a,b]=[b,a%b];
    // Repetition of both components can conceal a spurious di-/tri-
    // suffix. Do not reduce explicitly named mixtures or solvates.
    if(a>1&&!explicitParents(word.trim().split(/\s+/)[0].toLowerCase(),pos.length)&&
       !/\bsolvate\b|溶剂合物|(?:[\d)]+\s*[:/]\s*\d+\))|[·⋅]/iu.test(word))return false;
  }
  return true;
}

// An explicitly named salt must have separate ions with opposite
// charges. This also catches e.g. ammonium + unreacted neutral phenol.
export function balancedSalt(smiles){
  if(!smiles?.includes('.'))return false;
  try{
    const charges=smiles.split('.').map(x=>charge(parseSmiles(x)));
    return charges.some(n=>n>0)&&charges.reduce((s,n)=>s+n,0)===0;
  }catch{return false;}
}

function unit(anion,m,fromSalt=false){
  if(!oneGraph(anion))return;
  const [el,,,n]=m;
  try{
    const graph=parseSmiles(anion);
    // A pre-parsed ion may have the charge on B, P or another
    // centre. A site we infer by removing a proton must be X−.
    if(charge(graph)!==-1||(!fromSalt&&!graph.atoms.some(a=>a.charge===-1&&chalcogens.has(a.el))))return;
    const list=Array(n).fill(anion);
    list.push('['+el+'+'+(n===1?'':n)+']');
    const smiles=list.join('.');
    if(charge(parseSmiles(smiles))===0)return smiles;
  }catch{return;}
}
function removeProton(smiles) {
  if(!oneGraph(smiles))return;
  let graph;
  try{graph=parseSmiles(smiles);}catch{return;}
  if(charge(graph))return;
  const sites=graph.atoms.filter(a=>chalcogens.has(a.el)&&a.h>0);
  if(sites.length!==1)return;
  const a=sites[0];
  if(a.charge||a.h!==1||a.nbrs.length!==1||a.aromatic)return;
  const c=graph.atoms[a.nbrs[0]];
  if(c.el!=='C'||c.charge)return;
  // Preserve the order of all neighbours, isotopes, wedge tags and
  // double-bond directions. Change only the terminal [XH] or X token.
  const tokens=[...smiles.matchAll(/\[[^\]]+\]|Br|Cl|[BCNOPSFIbcnops]/g)];
  const token=tokens[a.idx];
  if(tokens.length!==graph.atoms.length||!token)return;
  if(token[0]!==a.el&&token[0]!=='['+(a.iso||'')+a.el+'H]')return;
  const newAtom='['+(a.iso||'')+a.el+'-]';
  const next=smiles.slice(0,token.index)+newAtom+smiles.slice(token.index+token[0].length);
  try{
    const g=parseSmiles(next);
    if(g.atoms.length===graph.atoms.length&&g.bonds.length===graph.bonds.length&&
      g.atoms.every((b,i)=>{
        const p=graph.atoms[i],lost=i===a.idx?1:0;
        return b.el===p.el&&b.iso===p.iso&&b.charge===p.charge-lost&&b.h===p.h-lost;
      }))return next;
  }catch{return;}
}
async function fromParent(parent,m,parse){
  const r=await parse(parent);
  if(!r.smiles||r.ambiguous||r.polymer||r.geometry||r.axis||r.formulaField)return;
  return unit(removeProton(r.smiles),m);
}
// CCS 2017 §6.5.4 pp.230–231. For partial esters keep the alcohol
// (and an explicit S/O attachment, if present) on the anion. Resolve
// one entire singly charged unit before applying any coefficient.
async function fromSodium(word,m,parse){
  const salt=await parse(word);
  if(!salt.smiles||salt.ambiguous||salt.geometry||salt.eta5||salt.axis||salt.formulaField)return;
  const parts=salt.smiles.split('.');
  if(parts.length===2&&parts.includes('[Na+]'))return unit(parts.find(p=>p!=='[Na+]'),m,true);
}
const pairs={'(':')','[':']','{':'}'};
function inner(text){
  if(!Object.hasOwn(pairs,text[0]))return;
  const stack=[];
  const chars=[...text];
  for(const [i,c]of chars.entries()){
    if(Object.hasOwn(pairs,c))stack.push(pairs[c]);
    else if(')]}'.includes(c)){
      if(stack.pop()!==c)return;
      if(!stack.length&&i!==chars.length-1)return;
    }
  }
  if(!stack.length)return text.slice(1,-1).trim();
}
const refused=word=>({smiles:'',code:'salt',rest:word,chinese:/\p{Script=Han}/u.test(word)});
const found=(word,smiles)=>smiles?{smiles,source:'salt',ambiguous:false,chinese:/\p{Script=Han}/u.test(word)}:refused(word);

// OPSIN can reattach excess alkyl groups to carbon when the input
// overfills the ammonium N, e.g. (trimethyl)(triethyl)ammonium.
// Count outer groups only. A nested (2-hydroxyethyl) counts as one.
const multiplier={di:2,tri:3,tetra:4,penta:5,hexa:6,hepta:7,octa:8,nona:9,deca:10,bis:2,tris:3,tetrakis:4,pentakis:5,hexakis:6};
const singleGroup=new Set([
  'benzyl','phenyl','phenethyl','tolyl','mesityl','naphthyl','pyridyl','furyl','thienyl',
  'cetyl','stearyl','lauryl','amyl','allyl','vinyl','propargyl','prenyl','geranyl','trityl'
]);
const chains=new Set(['eicos',...Array.from({length:99},(_,i)=>chainStem(i+1))]);
// Use a complete chain stem first. Hexadecyl is one C16 group,
// whereas hexa(decyl) explicitly multiplies a C10 group.
// Match on group boundaries. The first "yl" of "allyldimethyl"
// ends a group, whereas the internal hyphens in "pent-4-enyl" do not.
function simpleLength(text){
  const token=/^(?:(?:tert|sec|n|s|t|i|o|m|p)[ -])?[a-z]+?(?:-\d{1,2}-(?:en|yn))?(?:yl|oxy)/i.exec(text)?.[0];
  if(!token)return;
  const group=token.toLowerCase().replace(/^(?:(?:tert|sec|n|s|t|i|o|m|p)[ -]|(?:iso|neo|cyclo|tert|sec))/,'');
  if(singleGroup.has(group))return token.length;
  const root=group.replace(/(?:-\d{1,2}-)?(?:en|yn)?yl$|oxy$/,'');
  if(chains.has(root))return token.length;
}
function plainGroup(text){
  const length=simpleLength(text);
  if(length)return {length,n:1};
  for(const [prefix,n]of Object.entries(multiplier)){
    if(!text.startsWith(prefix))continue;
    const size=simpleLength(text.slice(prefix.length));
    if(size)return {length:size+prefix.length,n};
  }
}
// Count only complete groups attached to this nitrogen. A locanted
// substituent such as (2,2-dimethylpropyl) still contributes one bond.
// Extra brackets around a list of groups do not reset the count.
const groupSeparator=/^[\s\p{Dash_Punctuation}−]+/u;
function attachedCount(sub,depth=0){
  if(depth>32)return Infinity;
  if(!sub)return;
  // A composite branch such as (methoxymethyl), (diphenylmethyl)
  // or (cyclopropylmethyl) is attached through its terminal carbon.
  // In (diphenyl) both groups attach to the parent instead.
  if(depth){
    // In ethyl(trifluoro)ammonium the three F atoms are all
    // attached to N. A trailing methyl in (trifluoromethyl)
    // changes the attachment atom, so match only the whole group.
    const direct=/^(di|tri|tetra|penta|hexa)(?:fluoro|chloro|bromo|iodo|hydroxy|amino|sulfanyl|azido)$/.exec(sub);
    if(direct)return multiplier[direct[1]];
    const first=plainGroup(sub);
    if(first){
      const prefix=sub.slice(0,first.length),rest=sub.slice(first.length);
      // The terminal ethynyl in (phenylethynyl) and the linker
      // in (phenylethynylmethyl) stay within this branch. Multiple
      // independent groups such as (diethyltrimethyl) remain separate.
      if(first.n===1&&rest.startsWith('ethynyl')){
        const tail=rest.slice('ethynyl'.length);
        if(!tail||simpleLength(tail)===tail.length)return 1;
      }
      if(/oxy$/.test(prefix)&&simpleLength(rest)===rest.length)return 1;
      if(rest==='methyl'&&/^(?:(?:di|tri)?(?:phenyl|tolyl|cyclo[a-z]+yl)|vinyl|ethenyl|ethynyl|isopropenyl)$/.test(prefix))return 1;
    }
  }
  let count=0,onlyModifiers=true;
  while(sub){
    if(count)sub=sub.replace(groupSeparator,'');
    sub=sub.replace(/^n(?:,n)*-/,'');
    if(!sub)break;
    // Isotopic and stereochemical descriptors do not take up a bond.
    const descriptor=/^\((?:(?:(?:\d+[a-z]?|[nosip])(?:,\d+[a-z]?)*-)?\d{1,3}(?:h|c|n|o|s|cl|br|f|p|i|as|se|te|si|sb|bi)\d*|\d*[rs])(?:,\d*[rs])*\)-?/i.exec(sub);
    if(descriptor){
      sub=sub.slice(descriptor[0].length);
      continue;
    }
    const simple=plainGroup(sub);
    if(simple){
      // A single leading modifier may be unwrapped, as in
      // [cyclohexyl(fluoro)methyl]. It still needs an explicit
      // terminal group before it can be counted as a single branch.
      const followedByModifier=depth&&!count&&Object.hasOwn(pairs,sub[simple.length]);
      if(simple.n!==1||!followedByModifier&&!sub.slice(0,simple.length).endsWith('oxy'))onlyModifiers=false;
      count+=simple.n;
      sub=sub.slice(simple.length);
      continue;
    }
    // A separated multiplier (tri-ethyl) must not turn tridecyl
    // into three chains. First try the complete stem above.
    const repeat=/^(bis|tris|tetrakis|pentakis|hexakis|di|tri|tetra|penta|hexa|hepta|octa|nona|deca)(?=[\s\p{Dash_Punctuation}−([{])/iu.exec(sub);
    const factor=repeat?multiplier[repeat[1].toLowerCase()]:1;
    if(repeat){
      sub=sub.slice(repeat[0].length).replace(groupSeparator,'');
      const single=plainGroup(sub);
      if(single){
        onlyModifiers=false;
        count+=factor*single.n;
        sub=sub.slice(single.length);
        continue;
      }
    }
    if(!Object.hasOwn(pairs,sub[0]))return;
    const stack=[];
    let end=0;
    for(let i=0;i<sub.length;i++){
      if(Object.hasOwn(pairs,sub[i]))stack.push(pairs[sub[i]]);
      else if(')]}'.includes(sub[i])){
        if(stack.pop()!==sub[i])return;
        if(!stack.length){end=i;break;}
      }
    }
    if(!end)return;
    const body=sub.slice(1,end).trim();
    if(!body)return;
    const nested=attachedCount(body,depth+1);
    sub=sub.slice(end+1);
    // A parenthesized alkyl may itself have several modifiers, e.g.
    // [(piperidin-4-ylidene)(fluoro)methyl]. Only the terminal
    // carbon attaches to the parent. A list of complete groups, by
    // contrast, must still be counted separately inside parentheses.
    // In [bis(4-fluorophenyl)methyl] both aryl rings substitute
    // the same methyl. In bis(4-fluorophenyl)trimethylammonium
    // there is no terminal methyl within the enclosing branch.
    const modifier=factor===1||repeat[1]==='bis'||repeat[1]==='tris';
    if(!modifier||nested>1)onlyModifiers=false;
    if(depth&&onlyModifiers&&count+factor<=3&&simpleLength(sub)===sub.length&&sub.endsWith('yl'))return 1;
    count+=factor*(nested??1);
  }
  return count;
}
// Find the scope containing the substituted atom. In e.g.
// bis[(trimethyl)ammonium] sulfate the outer bis counts whole
// ions, while tri counts substituents on each individual nitrogen.
function attachedGroups(word,index){
  const stack=[];
  for(let i=0;i<index;i++){
    const ch=word[i];
    if(Object.hasOwn(pairs,ch))stack.push(i);
    else if(')]}'.includes(ch)&&pairs[word[stack.pop()]]!==ch)return;
  }
  // In diethyl(trimethylammonium) there are five groups on the
  // same nitrogen despite the inner parentheses. Only complete
  // groups in an enclosing scope count, never a bare "bis".
  let count=0,end=index;
  for(let i=stack.length;i>=0;i--){
    const start=i?stack[i-1]+1:0;
    const prefix=word.slice(start,end).trim();
    const n=attachedCount(prefix);
    if(n)count+=n;
    else if(i===stack.length&&prefix)return;
    end=start-1;
  }
  return count;
}
// CCS 2017 §6.7.2, Table 6-13. Use the same parent and coordination
// number for both directions. In particular, do not silently turn a
// substituted SH3+ into SH5+ to make an oversized name fit.
const positiveRoots=new Map();
for(const [el,limit,systematic,,traditional]of [['N',4,'azanium','氮','ammonium'],...hydrideCations]){
  for(const name of [systematic,traditional])positiveRoots.set(name,{el,limit});
}
positiveRoots.set('sulphonium',positiveRoots.get('sulfonium'));
// Keep the optional word "ion" local to known cation names. A
// blanket -anium rule would silently make "titanium ion" neutral.
const ionSuffix=new RegExp('(?:'+[...positiveRoots.keys(),'aminium','nitronium'].join('|')+')$','i');
export function withoutCationSuffix(word){
  const base=word.replace(/\s+(?:cat)?ion$/i,'');
  return ionSuffix.test(base)?base:word;
}

// CCS 2017 pp. 265–267. English class names describe a charged
// derivative of the indicated radical. They are not arbitrary salt
// suffixes. Keep the specified locants, then verify the actual charge
// and graph of the systematic reading.
export async function classIon(word,parse){
  const lower=word.trim().toLowerCase();
  if(lower==='amide'||lower==='imide')return parse(lower+' ion');
  const m=/^([a-z0-9,()-]+(?:yl|ylene))[\s-]*(di|tri)?(cation|anion)$/.exec(lower);
  if(!m)return;
  const [,base,mult,kind]=m;
  const sign=kind==='cation'?1:-1,n=mult==='di'?2:mult==='tri'?3:1;
  const reject=()=>({smiles:'',code:'locants',rest:word});
  let parent;
  if(n>1){
    const poly=/^(.+)-(\d+(?:,\d+)+)-(di|tri)yl$/.exec(base);
    if(poly){
      const sites=poly[2].split(',');
      if(poly[3]!==mult||sites.length!==n||sites.includes('0')||new Set(sites).size!==n)return reject();
      parent=poly[1]+'-'+poly[2]+'-'+(sign>0?(n===2?'bis':'tris')+'(ylium)':mult+'ide');
    }else if(n===2&&sign<0&&base.endsWith('methylene')){
      parent=base.slice(0,-9)+'methanediide';
    }else return reject();
  }else if(/(?:diyl|triyl|ylene)$/.test(base))return reject();
  else if(/(?:acetyl|propionyl|butyryl|formyl|oyl|carbonyl|sulfonyl|sulphonyl)$/.test(base)){
    if(sign<0)return;
    parent=base+'ium';
  }else{
    const explicit=/^(.+)-(\d+[a-z]?)-yl$/.exec(base);
    const suffix=sign>0?'ylium':'ide';
    if(explicit)parent=explicit[1]+'-'+explicit[2]+'-'+suffix;
    else{
      const retained={benzyl:'phenylmethan',phenyl:'benzen',vinyl:'ethen',ethynyl:'ethyn',
        isopropyl:'propan-2','tert-butyl':'2-methylpropan-2'};
      const root=retained[base];
      if(root)parent=root+(/\d$/.test(root)?'-':'-1-')+suffix;
      else{
        const tail=/^(?:\d+-(?:methyl|ethyl))?(?:cyclo)?(?:meth|eth|prop|but|pent|hex|hept|oct|non|dec|undec|dodec)yl$/.exec(base);
        if(!tail)return;
        parent=base.slice(0,-2)+'an-1-'+suffix;
      }
    }
  }
  const result=await parse(parent);
  if(!oneGraph(result.smiles)||result.ambiguous)return reject();
  try{
    const graph=parseSmiles(result.smiles);
    if(charge(graph)!==n*sign||graph.atoms.some(a=>a.charge*sign<0))return reject();
  }catch{return reject();}
  return result;
}

const neutralRoots=['amine','phosphane','arsane','stibane','bismuthane'];
const headPattern=new RegExp('(?:'+[...positiveRoots.keys(),...neutralRoots].join('|')+')(?![a-z])','g');
// A declared number of simple counterions must not be repaired by
// duplicating a cation (or by leaving a net charge). Count separate
// anions. A connected triiodide or tribromide is ONE polyhalide.
export function counterionsAgree(text,smiles){
  const word=text.toLowerCase().trim();
  if(!smiles?.includes('.')||smiles.includes('|'))return true;
  const plain=/\s+(mono|di|tri|tetra|penta|hexa|hepta|octa|nona|deca)?(chloride|bromide|iodide|fluoride|hydroxide|nitrate|nitrite|acetate|formate|benzoate|cyanide|thiocyanate|perchlorate|chlorate|triflate|tetrafluoroborate|hexafluorophosphate|trifluoroacetate|methanesulfonate|ethanoate|propanoate|propionate|butyrate|butanoate)$/.exec(word);
  // Parentheses multiply the entire anion. Do not split unbracketed
  // disulfate or diphosphate: each of those is one condensed anion.
  const grouped=!plain&&/\s+(bis|tris|tetrakis|pentakis|hexakis)[ -]*([([{].+[)\]}])$/.exec(word);
  const suffix=plain||grouped;
  if(!suffix)return true;
  if(grouped){
    const anion=inner(grouped[2]);
    if(!anion||!/(?:ate|ite|ide)$/.test(anion))return true;
  }
  const prefixes=grouped?['','','bis','tris','tetrakis','pentakis','hexakis']:
    ['','mono','di','tri','tetra','penta','hexa','hepta','octa','nona','deca'];
  const n=suffix[1]?prefixes.indexOf(suffix[1]):1;
  try{
    const ions=smiles.split('.').map(s=>{
      const graph=parseSmiles(s);
      return {s,q:charge(graph),atoms:graph.atoms};
    });
    const positive=ions.filter(x=>x.q>0),negative=ions.filter(x=>x.q<0);
    if(!positive.length||!negative.length)return true;
    if(ions.reduce((s,x)=>s+x.q,0)!==0)return false;
    const simple=({chloride:'[Cl-]',bromide:'[Br-]',iodide:'[I-]',fluoride:'[F-]',hydroxide:'[OH-]'})[suffix[2]];
    const nitrates=suffix[2]==='nitrate'&&negative.every(x=>x.q===-1&&x.atoms.length===4&&
      x.atoms.some(a=>a.el==='N'&&a.nbrs.length===3&&a.nbrs.every(i=>x.atoms[i].el==='O')));
    // Triiodide can be a single I3− chain. Count free counterions
    // only when the specified halide is a separate monatomic ion.
    if(nitrates||simple&&negative.every(x=>x.s===simple)||!simple&&suffix[1]){
      const metal=positive.length===1&&positive[0].atoms.length===1&&
        !positive[0].atoms[0].h&&!['N','P','As','Sb','Bi','O','S','Se','Te','F','Cl','Br','I'].includes(positive[0].atoms[0].el);
      if(negative.length!==n&&(suffix[1]||!metal&&!nitrates))return false;
      // OPSIN can double both components of an explicitly unbalanced
      // salt. Preserve intentional repeated parent names and mixed salts.
      if(n>1&&positive.length>1&&positive.every(x=>x.s===positive[0].s)){
        // bis(pyridinium) repeats the cation; bis(methyl)ammonium
        // only repeats an attached methyl group.
        if(!explicitParents(word.slice(0,suffix.index),positive.length))return false;
      }
    }
  }catch{return false;}
  return true;
}
export function attachmentsAgree(word,smiles){
  if(word.length>2048)return false;
  const normalized=word.toLowerCase().replace(/[\p{Dash_Punctuation}−]/gu,'-')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹₀-₉]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉'.indexOf(c)%10);
  const heads=[...normalized.matchAll(headPattern)];
  const counts=heads.map(m=>attachedGroups(normalized,m.index));
  if(counts.some((n,i)=>n>(positiveRoots.get(heads[i][0])?.limit??3)))return false;
  if(counts.length!==1||!counts[0]||!smiles||smiles.includes('|'))return true;
  const root=positiveRoots.get(heads[0][0]);
  if(!root)return true;
  try{
    for(const part of smiles.split('.')){
      const ion=parseSmiles(part);
      if(charge(ion)!==1)continue;
      const centres=ion.atoms.filter(a=>a.el===root.el&&a.charge===1&&a.nbrs.length+a.h===root.limit);
      if(centres.length===1){
        const heavy=centres[0].nbrs.filter(i=>ion.atoms[i].el!=='H');
        if(heavy.length!==counts[0])return false;
      }
    }
  }catch{return false;}
  return true;
}

// A stoichiometric prefix outside a whole component applies after
// the internal connections have been assigned. Never give "bis(ethyl
// malonate)" to a parser that can reinterpret the ester as an alkyl
// substituent and then create a second, unrequested Ca ion.
export async function repeatedIon(text,parse){
  if(text.length>512)return;
  const word=text.trim().replace(/\s+/g,' ').replace(/[\p{Dash_Punctuation}−]/gu,'-');
  if(/(?:水合物|hydrate|solvate|共晶|cocrystal)/i.test(word))return;
  if(/(?:铵|正离子|水合氢)[)\]}）]$/.test(word)){
    const counted=/^(.+?)([二双三叁四肆])([([{].+[)\]}])$/.exec(word.replace(/\s/g,'').replace(/（/g,'(').replace(/）/g,')'));
    if(counted){
      const {counterAnion}=await import('./name-zh-salts.js');
      const anion=counterAnion(counted[1]);
      if(anion){
        const n=zhCount(counted[2])||4;
        const body=inner(counted[3]);
        if(!body||n!==anion.n)return refused(text);
        const cation=await parse(body);
        if(!oneGraph(cation.smiles)||cation.ambiguous||!attachmentsAgree(cation.translation||body,cation.smiles))return refused(text);
        const smiles=[anion.smiles,...Array(n).fill(cation.smiles)].join('.');
        return found(text,balancedSalt(smiles)?smiles:null);
      }
    }
  }
  if(/酯/.test(word)){
    const zh=word.replace(/\s/g,'');
    if(/[锂钠钾铷铯镁钙锶钡].*酯$/.test(zh)){
      const result=await partialEster(zh,parse);
      if(result)return found(text,result);
    }
    if(/^[双二叁三][([{].*酯根[)\]}][锂钠钾铷铯镁钙锶钡铝锌]$/.test(zh)){
      const m=counted.get(zh.slice(-1)),part=inner(zh.slice(1,-1));
      if(!part||m[3]!==zhCount(zh[0]))return refused(text);
      const ester=/^(.+酸氢?)(.+酯)根$/.exec(part);
      if(ester){
        const result=await partialEster(ester[1]+'钠'+ester[2],parse,m);
        if(result)return found(text,result);
      }
    }
    return;
  }
  const normalized=word.replace(/\s+-\s*|\s*-\s+/g,'-');
  const suffix=/^(.+?)[ -]+([a-z]+(?:\s*\((?:i{1,4}|[1-4]\+)\))?)$/i.exec(normalized);
  const ordered=suffix&&counted.has(suffix[2].split(/[\s(]/)[0].toLowerCase())
    ?suffix[2]+' '+suffix[1]:normalized;
  const p=/^([a-z]+?)(?:\s*\((i{1,4}|[1-4]\+)\))?(?:[ -]+|(?=[([{]|(?:bis|tris|tetrakis|di|tri)[ -]*[([{]))(.+)$/i.exec(ordered);
  if(!p)return;
  const m=counted.get(p[1].toLowerCase());
  const repeat=/^(bis|tris|tetrakis|di|tri)[ -]*([([{].*)$/i.exec(p[3]);
  let body=repeat?repeat[2]:p[3];
  let layers=0;
  for(let part;(part=inner(body))!==undefined;){
    body=part;
    layers++;
  }
  // Only a pair of brackets enclosing the whole ion can multiply it.
  // A prefix in bis(hydroxymethyl)benzoate belongs to the substituent.
  const separated=/yl[)\]}]*\s+\S/i.test(body);
  if(repeat&&!layers){
    if(separated&&/(?:ate|ite)\s*[)\]}]/i.test(body))return refused(text);
    return;
  }
  if(!/(?:ate|ite|ide)$/i.test(body))return;
  if(!m){
    if(repeat&&separated)return refused(text);
    return;
  }
  const ester=separated&&/(?:dioate|oxalate|malonate|succinate|adipate|glutarate|pimelate|suberate|azelate|sebacate|phthalate|fumarate|maleate|sul(?:f|ph)ate|hydrogen (?:phosphate|citrate|phosphonate))$/i.test(body);
  if(!repeat&&!ester)return;
  if(repeat&&/^(?:di|tri)$/i.test(repeat[1])&&!ester)return;
  const n=repeat?{bis:2,tris:3,di:2,tri:3,tetrakis:4}[repeat[1].toLowerCase()]:m[3];
  if(m[3]!==n||p[2]!=null&&!['I'.repeat(n),n+'+'].includes(p[2].toUpperCase()))return refused(text);
  const one=body.replace(/sulphate$/i,'sulfate');
  const result=await fromSodium('sodium '+one,m,parse);
  if(ester&&result&&!hasEsterBridge(result.split('.')[0]))return refused(text);
  return found(text,result);
}

// A space in "ethyl malonate" separates the alcohol and acid. A
// carbon-bound ethyl group in "ethylmalonate" has no such bridge.
function hasEsterBridge(smiles){
  const {atoms,bonds}=parseSmiles(smiles);
  const oxo=new Set();
  for(const {a,b,order}of bonds)if(order===2){
    if(chalcogens.has(atoms[a].el))oxo.add(b);
    if(chalcogens.has(atoms[b].el))oxo.add(a);
  }
  return atoms.some(a=>chalcogens.has(a.el)&&!a.charge&&a.nbrs.length===2&&
    a.nbrs.some((j,k)=>oxo.has(j)&&['C','P','S'].includes(atoms[j].el)&&atoms[a.nbrs[1-k]].el==='C'));
}
const stems=['meth','eth','prop','but','pent','hex','hept','oct','non','dec'];
const stem=c=>stems['甲乙丙丁戊己庚辛壬癸'.indexOf(c)];

// CCS 2017 §6.5.4, p.231. In a functional-class ester name the
// parent acid retains its carboxyl group. Acylate the one free
// alcoholic or phenolic O, never an arbitrary acid oxygen.
const acyl=new Map();
for(const [i,root]of stems.entries()){
  const tail='C'.repeat(i);
  acyl.set(root+'anoate',tail);
  acyl.set('甲乙丙丁戊己庚辛壬癸'[i]+'酸酯',tail);
  const common=['formate','acetate','propionate','butyrate','valerate','caproate'][i];
  if(common)acyl.set(common,tail);
}
for(const [tail,en,zh]of [
  ['c%99ccccc%99','benzoate','苯甲酸酯'],['Cc%99ccccc%99','phenylacetate','苯乙酸酯'],
  ['C(F)(F)F','trifluoroacetate','三氟乙酸酯'],['C(Cl)(Cl)Cl','trichloroacetate','三氯乙酸酯'],
  ['CCl','chloroacetate','氯乙酸酯'],['CBr','bromoacetate','溴乙酸酯'],
  ['C(C)O','lactate','乳酸酯'],['CO','glycolate','乙醇酸酯'],
  ['C=C','acrylate','丙烯酸酯'],['C(C)=C','methacrylate','甲基丙烯酸酯'],
  ['C(C)C','isobutyrate','异丁酸酯'],['C(C)(C)C','pivalate','新戊酸酯']
]){acyl.set(en,tail);acyl.set(zh,tail);}
function monoEster(smiles,tail){
  if(!oneGraph(smiles)||smiles.includes('%99'))return;
  try{
    const {atoms,bonds}=parseSmiles(smiles);
    // A basic N could form an acetate salt. Admit nitro groups
    // (including the charge-separated representation), not amines.
    if(charge({atoms}))return;
    const nitro=new Set(atoms.filter(a=>a.el==='N'&&a.charge===1&&a.nbrs.length===3&&
      a.nbrs.filter(i=>atoms[i].el==='O'&&atoms[i].nbrs.length===1).length===2).map(a=>a.idx));
    if(atoms.some(a=>a.el==='N'?!nitro.has(a.idx):!['C','O','Br','Cl','F','I'].includes(a.el)||
      a.charge&&!(a.el==='O'&&a.charge===-1&&nitro.has(a.nbrs[0]))))return;
    const carbonyl=new Set();
    for(const {a,b,order}of bonds)if(order===2){
      if(atoms[a].el==='O')carbonyl.add(b);
      if(atoms[b].el==='O')carbonyl.add(a);
    }
    const hydroxy=atoms.filter(a=>a.el==='O'&&a.h===1&&a.nbrs.length===1);
    if(!hydroxy.some(a=>carbonyl.has(a.nbrs[0])))return;
    const free=hydroxy.filter(a=>atoms[a.nbrs[0]].el==='C'&&!carbonyl.has(a.nbrs[0]));
    if(free.length!==1)return;
    const tokens=[...smiles.matchAll(/\[[^\]]+\]|Br|Cl|[CONFIco]/g)];
    const oxygen=tokens[free[0].idx];
    if(tokens.length!==atoms.length||oxygen?.[0]!=='O')return;
    // Keep the atom order at the stereocentres of the parent. Use
    // a separate ring number when the acyl part contains phenyl.
    const i=oxygen.index+1;
    const product=smiles.slice(0,i)+'(C(=O)'+tail+')'+smiles.slice(i);
    const size=parseSmiles('C(=O)'+tail).atoms.length;
    if(parseSmiles(product).atoms.length===atoms.length+size&&hasEsterBridge(product))return product;
  }catch{return;}
}
export async function functionalEster(text,parse){
  if(text.length>512)return;
  const word=text.trim().replace(/\s+/g,' ').replace(/[\p{Dash_Punctuation}−]/gu,'-');
  if(/(?:水合物|hydrate|solvate|共晶|cocrystal)/i.test(word))return;
  const zh=/\p{Script=Han}/u.test(word);
  const pair=zh?/^(.+酸)([\p{Script=Han}]{1,10}酸酯)$/u.exec(word.replace(/\s/g,''))
    :/^(.+? acid)(?:,? |,|-)([a-z]+ate)$/i.exec(word);
  // Recognize the free alcohol/phenol on the resolved parent
  // structure even if its retained name does not contain "hydroxy".
  if(pair&&(!zh||acyl.has(pair[2]))){
    const tail=acyl.get(pair[2].toLowerCase());
    const result=tail!==undefined?await parse(pair[1]):null;
    if(result?.smiles&&!result.ambiguous&&!result.axis&&!result.formulaField){
      const smiles=monoEster(result.smiles,tail);
      if(smiles)return {smiles,source:'ester',ambiguous:false,chinese:zh};
    }
    return {smiles:'',code:'locants',rest:text,chinese:zh};
  }
  if(!zh){
    // An explicit mixture ratio cannot be inferred as esterification.
    if(/\bacid\b[, -]+[a-z]+ate\b/i.test(word)&&!/(?:hydrate|solvate|cocrystal)$/i.test(word)&&
       !/\b(?:solvate|cocrystal) *\(/i.test(word))return {smiles:'',code:'locants',rest:text};
    return;
  }
  const halide=/^([氯溴碘])化(.+)三([甲乙丙丁])基?铵$/.exec(word);
  const amine=/^(.+)三([甲乙丙丁])基?[胺铵]([氯溴碘])盐$/.exec(word);
  if(!halide&&!amine)return;
  const [,hal,arm,r]=halide||[null,amine[3],amine[1],amine[2]];
  const sub=inner(arm);
  const chain=sub&&/^(\d+)-\(([甲乙丙丁])氧羰基\)([乙丙丁戊己])基$/.exec(sub);
  if(!chain)return;
  const suffix={氯:'chloride',溴:'bromide',碘:'iodide'}[hal];
  const name='['+chain[1]+'-('+stem(chain[2])+'oxycarbonyl)'+stem(chain[3])+'yl]tri'+stem(r)+'ylammonium '+suffix;
  const answer=await parse(name);
  if(answer.smiles&&!answer.ambiguous&&balancedSalt(answer.smiles))return {...answer,chinese:true};
  return refused(text);
}

async function partialEster(word,parse,explicit){
  const simple=word.replace(/(?:基|\(基\))酯$/,'酯');
  const p=/^(.+酸(?:氢)?)([锂钠钾铷铯镁钙锶钡])(?:-(S|O|5)-)?(异丙|异丁|叔丁|仲丁|苄|苯|[甲乙丙丁戊己庚辛壬癸])酯$/.exec(simple);
  const t=/^([乙丙丁戊己庚辛壬癸])二\(硫代酸\)([锂钠钾铷铯镁钙锶钡])-(S|O)-([甲乙丙丁戊己庚辛壬癸])酯$/.exec(simple);
  if(!p&&!t)return;
  const [,head,ion,loc,alkyl]=t||p,m=explicit||lookup.get(ion);
  const group=({异丙:'isopropyl',异丁:'isobutyl',叔丁:'tert-butyl',仲丁:'sec-butyl',苄:'benzyl',苯:'phenyl'})[alkyl]||stem(alkyl)+'yl';
  if(t)return fromSodium('sodium '+loc+'-'+group+' '+stem(head)+'anebis(thioate)',m,parse);
  if(head==='柠檬酸氢'&&loc==='5')return fromSodium('sodium 5-'+group+' hydrogen citrate',m,parse);
  if(loc)return;
  if(head==='磷酸氢')return fromSodium('sodium '+group+' hydrogen phosphate',m,parse);
  const acid=({草酸:'oxalate',琥珀酸:'succinate',硫酸:'sulfate',马来酸:'maleate',富马酸:'fumarate',
    邻苯二甲酸:'phthalate',间苯二甲酸:'isophthalate',对苯二甲酸:'terephthalate'})[head]||
    (/^[乙丙丁戊己庚辛壬癸]二酸$/.test(head)?stem(head[0])+'anedioate':'');
  if(acid)return fromSodium('sodium '+group+' '+acid,m,parse);
}
async function chinese(text,parse){
  const word=text.replace(/\s/g,'').replace(/盐$/,'');
  if(word.endsWith('酯'))return partialEster(word,parse);
  const m=counted.get(word.slice(-1));
  if(!m)return;
  let parent=word.slice(0,-1);
  if(text.trim().endsWith('盐')&&parent.endsWith('酸')){
    const hit=await parse(word);
    if(!hit.ambiguous&&balancedSalt(hit.smiles))return hit.smiles;
    return;
  }
  let repeated=false;
  if(m[3]>1&&m[3]===zhCount(parent[0])){
    // Strip a coefficient only outside a complete group, or before a
    // simple ion. In 二氯乙酸 the 二 belongs to the chloro substituent.
    const pair=inner(parent.slice(1));
    const simple=/^[二三](?:(?:正|异|叔|仲|环)?[甲乙丙丁戊己庚辛壬癸]|苯|苄|环己)(?:烷?[硫硒碲]?[醇酚]|(?:基|\(基\))?[氧硫硒碲](?:化|\(化\))?|(?:甲|磺|二?硫代甲?)?酸)$/.test(parent);
    if(pair||simple||/^[二三](?:硫氢化|碳酸氢|硫酸氢|磷酸二氢|[乙丙丁戊己庚辛壬癸]二酸氢|乙[炔烯]醇)$/.test(parent)){
      parent=pair||parent.slice(1);
      repeated=true;
    }
  }
  // A four-carbon boranuide ion is distinct from a boronic
  // acid salt. Never make up B–H bonds to fill missing groups.
  if(/(?:基|苯|[)\]}])硼酸$/.test(parent)){
    const hit=await parse(parent.slice(0,-1)+'负离子');
    if(!hit?.ambiguous&&oneGraph(hit?.smiles)){
      const {atoms}=parseSmiles(hit.smiles);
      const centre=atoms.filter(a=>a.el==='B'&&a.charge===-1&&a.h===0&&
        a.nbrs.length===4&&a.nbrs.every(i=>atoms[i].el==='C'));
      if(centre.length===1)return unit(hit.smiles,m,true);
    }
    return;
  }
  if(!repeated&&!lookup.has(m[2]))return;
  if(parent==='硫氢化')return unit('[SH-]',m);
  if(repeated&&/酸二?氢$/.test(parent))return fromSodium(parent+'钠',m,parse);
  if(/^乙[烯炔]醇$/.test(parent))return fromSodium('sodium '+(parent[1]==='烯'?'ethenolate':'ethynolate'),m,parse);
  const alkoxy=/^((?:(?:正|异|叔|仲)?[甲乙丙丁戊己庚辛壬癸]|苯|苄|环己))(?:基|\(基\))?([氧硫硒碲])(?:化|\(化\))?$/.exec(parent);
  if(alkoxy)parent=alkoxy[1]+(alkoxy[2]==='氧'?'':alkoxy[2])+(alkoxy[1]==='苯'?'酚':'醇');
  if(!/[醇酚]$/.test(parent)&&!(repeated&&parent.endsWith('酸')))return;
  // Parsing the monovalent ion first preserves explicit deprotonation
  // locants such as 2-羟基乙-1-醇. Never duplicate a dianion.
  const ion=await fromSodium(parent+'钠',m,parse);
  if(ion)return ion;
  if(!parent.endsWith('酸'))return fromParent(parent,m,parse);
}
async function english(name,parse){
  const word=name.trim().replace(/\s+/g,' ');
  const suffix=/^(.+) ([a-z]+) salt$/i.exec(word),prefix=/^([a-z]+) salt of (.+)$/i.exec(word);
  if(suffix||prefix){
    const metal=(suffix?suffix[2]:prefix[1]).toLowerCase(),m=lookup.get(metal);
    if(!m)return;
    const base=suffix?suffix[1]:prefix[2];
    // Retain the acid reader's rules for multiple acid groups.
    if(prefix&&/ acid$/i.test(base)){
      const hit=await parse(base+' '+metal+' salt');
      if(hit.smiles&&!hit.ambiguous&&hit.smiles.split('.').includes('['+m[0]+'+'+(m[3]===2?'2':'')+']')){
        if(balancedSalt(hit.smiles))return hit.smiles;
      }
      return;
    }
    if(!/(?:ol|mercaptan|sul(?:f|ph)ane|selane|tellane|oxidane)$/i.test(base))return;
    return fromParent(base,m,parse);
  }
  const hydrogen=/^([a-z]+) (di)?hydrogen ?sul(?:f|ph)ide$/i.exec(word);
  if(hydrogen){
    const m=lookup.get(hydrogen[1].toLowerCase());
    if(m&&(!hydrogen[2]||m[3]===2))return unit('[SH-]',m);
    return;
  }
  const alkyl=/^([a-z]+) (di)?([a-z0-9(),-]+yl) ?(sulfide|sulphide|selenide|telluride|mercaptide)$/i.exec(word);
  if(!alkyl)return;
  const m=lookup.get(alkyl[1].toLowerCase());
  if(!m||alkyl[2]&&m[3]!==2)return;
  const hydride={mercaptide:'sulfane',sulfide:'sulfane',sulphide:'sulfane',selenide:'selane',telluride:'tellane'}[alkyl[4].toLowerCase()];
  return fromParent(alkyl[3]+hydride,m,parse);
}

export async function readMetalSalt(name,parse){
  const zh=/\p{Script=Han}/u.test(name);
  const smiles=await (zh?chinese:english)(name,parse);
  if(smiles)return {smiles,source:'salt',ambiguous:false,chinese:zh};
}
