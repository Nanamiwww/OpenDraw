// A functional-class name may assign different acids to different
// hydroxyl groups. Translate to a monoester with explicitly located
// acyloxy groups. Do not infer sites from the order of the acid names.
import {ensureStereo,hasNumberedName} from './stereo-build.js';

// CCS 2017 pp. 230–231, P-65.6.3.3.5 and P-65.6.3.3.7.1.
// A parser may silently choose one end of a diacid, or attach an
// organyl group to O when the same name also permits S, Se or Te.
// Check the parsed graph as well as the spelling. A thioate anion
// has no such alkyl attachment and must remain usable as a salt.
export async function needsEsterSites(name,smiles){
  const word=name.trim().replace(/\s+/g,' ');
  const thio=/yl(?:\)|\])? /i.test(word)&&/(?:thio|seleno|telluro)(?:acetate|benzoate|ate)\b/i.test(word)&&
    !/(?:^|[\s(])(?:O|S|Se|Te)(?:,(?:O|S|Se|Te))*-/i.test(word);
  const mixed=/^(?:\S+yl|hydrogen) (?:\S+yl|hydrogen) \S*(?:dioate|dicarboxylate|oxalate|succinate|glutarate|adipate|phthalate|tartrate|malate|fumarate|maleate)\b/i.test(word)&&
    !/^(?:\d+-|\S+ \d+-)/.test(word);
  if(!thio&&!mixed)return false;
  if(!await ensureStereo())return true;
  const {withMol}=await import('./rdkit.js');
  const base=smiles.split(' ')[0];
  const json=withMol(base,m=>JSON.parse(m.get_json()));
  const mol=json?.molecules?.[0];
  if(!mol)return true;
  const {atoms,bonds}=mol,nb=atoms.map(()=>[]);
  for(const e of bonds){
    const [a,b]=e.atoms;
    nb[a].push([b,e]);nb[b].push([a,e]);
  }
  const element=i=>atoms[i].z||6;
  const ends=[];
  for(const [i,list]of nb.entries()){
    if(element(i)!==6)continue;
    const pi=list.find(([j,e])=>e.bo===2&&[8,16,34,52].includes(element(j)));
    if(!pi)continue;
    const singles=list.filter(([j,e])=>(e.bo||1)===1&&[8,16,34,52].includes(element(j)));
    if(singles.length!==1)continue;
    const [j,edge]=singles[0];
    if(thio&&element(j)!==element(pi[0])&&nb[j].some(([u])=>u!==i&&element(u)===6))return true;
    if(mixed&&element(j)===8&&element(pi[0])===8&&!atoms[j].chg)ends.push({i,j,edge});
  }
  if(ends.length!==2||ends[0].j===ends[1].j)return false;
  // Exchanging the two O groups must leave the same stereochemical
  // graph. Only the carbonyl-to-oxygen bonds of this scratch copy
  // change. Do not alter neighbour order at the chiral carbons.
  const key=data=>withMol(JSON.stringify(data),m=>m.get_smiles());
  const before=key(json);
  for(const [k,{i,edge}]of ends.entries())edge.atoms[edge.atoms.indexOf(i)]=ends[1-k].i;
  return !before||key(json)!==before;
}

const mult=['','','di','tri','tetra'];
function monoester(word){
  const [base,...parts]=word.split(' ');
  const m=/^(\((?:\d+[a-z]?[RSrsEZ],?)+\)-)?(.+)-(\d+[a-z]?(?:,\d+[a-z]?){1,3})-(di|tri|tetra)yl$/.exec(base);
  if(!m||parts.length<2||parts.length>4)return null;
  const [,stereo,parent,locants,n]=m,sites=locants.split(',');
  const free=new Set(sites),acids=[];
  if(free.size!==sites.length||n!==mult[sites.length])return null;
  for(const part of parts){
    const item=/^(\d+[a-z]?(?:,\d+[a-z]?){0,3})-(.+)$/.exec(part);
    if(!item)return null;
    const group=item[1].split(',');
    for(const site of group)if(!free.delete(site))return null;
    let acid=item[2];
    if(group.length>1){
      const count=mult[group.length];
      if(!acid.startsWith(count))return null;
      acid=acid.slice(count.length);
    }
    acid=acid.replace(/^\[(.+)\]$/,'$1').replace(/^\((.+)\)$/,'$1');
    if(!/^(?:[a-z\d,()EZ-]+(?:oate|carboxylate)|acetate|formate)$/.test(acid))return null;
    for(const site of group)acids.push({site,acid});
  }
  if(free.size)return null;
  const anchor=acids.find(a=>a.site===sites[0]),prefix=[];
  for(const item of acids){
    if(item===anchor)continue;
    const acyl=item.acid.replace(/carboxylate$/,'carbonyl').replace(/ate$/,'yl');
    prefix.push(item.site+'-{['+acyl+']oxy}');
  }
  const stem=parent.replace(/e$/,'');
  if(!stem||!prefix.length)return null;
  return (stereo||'')+prefix.join('-')+'-'+stem+'-'+anchor.site+'-yl '+anchor.acid;
}

// Inositol brings six dependent ring descriptors. The ordinary acyclic
// CIP reader cannot assign these in isolation. Assemble only this one
// phosphate ester bond between two fully specified, verified fragments.
async function inositolEster(word,parse){
  const parts=word.split(' ');
  if(parts.length!==3||parts[2]!=='phosphate')return null;
  const unbox=s=>s.replace(/^\((\(.+\).+)\)$/,'$1');
  const propyl=unbox(parts[0]),cyclitol=unbox(parts[1]);
  if(!propyl.endsWith('propyl')||!cyclitol.endsWith('pentahydroxycyclohexyl'))return null;
  const {readCyclitol}=await import('./name-cyclitols.js');
  const phosphate=await readCyclitol(cyclitol+' dihydrogen phosphate');
  const prefix='O=P(O)(O)';
  if(!phosphate?.smiles?.startsWith(prefix+'O[C@'))return null;
  const methyl=parse(propyl+' methyl phosphate');
  if(methyl?.status!=='SUCCESS'||!/^P\(=O\)\(O[^0-9.]*\)\(OC\)\[O-\]$/.test(methyl.smiles))return null;
  const group=phosphate.smiles.slice(prefix.length);
  return methyl.smiles.replace(/\(OC\)\[O-\]$/,'('+group+')[O-]');
}

export async function readAssignedEster(word,expected,parse){
  if(!await ensureStereo())return null;
  let restored;
  if(/(?:di|tri|tetra)yl /.test(word))restored=monoester(word);
  if(!restored&&/phosph(?:ono|oro)(?:di|tri)?thioate$/.test(word))
    restored=word.replace(/(^| )([OS]-)(\d\S+)/g,'$1$2($3)');
  let smiles;
  if(restored&&restored!==word){
    const p=parse(restored);
    if(p?.status==='SUCCESS')smiles=p.smiles;
  }else if(word.endsWith(' phosphate'))smiles=await inositolEster(word,parse);
  return smiles&&await hasNumberedName(smiles,expected)?smiles:null;
}
