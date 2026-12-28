// Retained and common names, primarily CCS 2017 chapter 8. Compare the
// complete canonical isomeric graph. A query hit, formula or unspecified
// stereocentre cannot stand in for a particular natural stereoisomer.
import {naturalRecords} from './natural-records.js';
import {canonicalSmiles} from './rdkit.js';

const norm=s=>s.trim().replace(/（/g,'(').replace(/）/g,')').replace(/，/g,',').replace(/[‐‑–−]/g,'-')
  .replace(/\balpha-/gi,'α-').replace(/\bbeta-/gi,'β-')
  .replace(/\s+/g,' ').toLowerCase();
const words=new Map(),skeletons=new Map(),resolved=new Map();
for(const [id,zh,en,s,...aliases] of naturalRecords){
  for(const name of [zh,en,...aliases]){
    const key=norm(name);
    words.set(key,!words.has(key)||words.get(key)===s?s:null);
  }
  const count=(s.match(/[cC]/g)||[]).length;
  if(!skeletons.has(count))skeletons.set(count,[]);
  skeletons.get(count).push({id,zh,en,s});
}
export function naturalStructure(raw){
  if(raw.length>128||/(?:^|\(|,|\d)[rsze][,)]/u.test(raw))return null;
  return words.get(norm(raw));
}
export function naturalName(input,smiles){
  const carbon=input.atoms.filter(a=>a.el==='C').length;
  const rows=skeletons.get(carbon);
  if(!rows||input.atoms.some(a=>!['C','H','O','N'].includes(a.el)))return null;
  if(!resolved.has(carbon)){
    const found=new Map();
    for(const {s,zh,en} of rows){
      const key=canonicalSmiles(s);
      if(key)found.set(key,{zh,en});
    }
    resolved.set(carbon,found);
  }
  return resolved.get(carbon).get(canonicalSmiles(smiles))||null;
}
