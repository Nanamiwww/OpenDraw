// Six fully substituted cyclohexane positions. Pseudoasymmetric r/s
// depends on both ring paths, so a lookup of the individual @ signs
// (or replacing them with R/S) is unsound. Validate the whole ring.
import {canonicalSmiles,stereoTags} from './rdkit.js';
import {ensureStereo} from './stereo-build.js';

const phosphate='OP(=O)(O)O';
const prefixes=['','','di','tri','tetra','penta','hexa'];
const complex=['','','bis','tris','tetrakis','pentakis','hexakis'];
const cache=new Map();

function layout(name){
  const ester=/^\((\(.+cyclohexyl)\) dihydrogen phosphate$/.exec(name);
  const s=ester?ester[1]+' dihydrogen phosphate':name;
  const m=/^\(1([RrSs]),2([RrSs]),3([RrSs]),4([RrSs]),5([RrSs]),6([RrSs])\)-(.+)$/.exec(s);
  if(!m)return null;
  const groups=[],want=m.slice(1,7).join('');
  if(/^cyclohexane-1,2,3,4,5,6-hexa?ol$/.test(m[7]))
    return {want,groups:Array(6).fill('O')};
  const suffix=/^(.+)cyclohex(ane|yl dihydrogen phosphate)$/.exec(m[7]);
  if(!suffix)return null;
  if(suffix[2]!=='ane')groups[0]=phosphate;
  let rest=suffix[1];
  const kind={hydroxy:'O','(phosphonooxy)':phosphate,fluoro:'F',chloro:'Cl',bromo:'Br',iodo:'I'};
  while(rest){
    const sub=/^([1-6](?:,[1-6]){0,5})-([a-z]*?)(hydroxy|\(phosphonooxy\)|fluoro|chloro|bromo|iodo)(?:-(?=[1-6])|$)/.exec(rest);
    if(!sub)return null;
    const sites=sub[1].split(',');
    if((sub[3][0]==='('?complex:prefixes)[sites.length]!==sub[2])return null;
    for(const i of sites){
      if(groups[i-1])return null;
      groups[i-1]=kind[sub[3]];
    }
    rest=rest.slice(sub[0].length);
  }
  if(groups.filter(Boolean).length!==6)return null;
  return {want,groups};
}

function enumerate(groups){
  // At most 64 configurations. Keep a descriptor only if all solutions
  // are the same canonical isomer. Atom order follows the SMILES below.
  const results=new Map();
  for(let mask=0;mask<64;mask++){
    const indices=[];
    let offset=0,smiles='';
    groups.forEach((sub,i)=>{
      indices.push(offset);
      offset+=sub===phosphate?6:2;
      smiles+=(mask&(1<<i)?'[C@H]':'[C@@H]')+(i===0||i===5?'1':'')+'('+sub+')';
    });
    const tags=new Map(stereoTags(smiles)?.atoms||[]);
    const labels=indices.map(i=>tags.get(i));
    if(labels.some(s=>!/^\([RrSs]\)$/.test(s)))continue;
    const key=labels.map(s=>s[1]).join('');
    const id=canonicalSmiles(smiles);
    if(!id||results.has(key)&&results.get(key)!==id)results.set(key,'');
    else results.set(key,id);
  }
  return results;
}

export async function readCyclitol(name){
  const spec=layout(name);
  if(!spec)return null;
  if(!await ensureStereo())return {smiles:'',rest:name};
  const key=spec.groups.join('.');
  if(!cache.has(key)){
    if(cache.size>=12)cache.delete(cache.keys().next().value);
    cache.set(key,enumerate(spec.groups));
  }
  const smiles=cache.get(key).get(spec.want);
  return smiles?{smiles,source:'systematic',ambiguous:false}:{smiles:'',rest:name};
}
