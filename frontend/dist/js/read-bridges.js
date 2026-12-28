// CCS 2017 pp. 87–89. The bridge prefix lists its atoms in a
// direction, but the bridge numbers start at the higher parent locant.
// Ask OPSIN for the carbon bridge with a replacement at the corresponding
// site. A replacement is usable only if the numbered name is recovered.
import {compositeBridges} from './naming-rings-major.js';
import {ensureStereo,hasNumberedName} from './stereo-build.js';
import {withMol} from './rdkit.js';

// A fusion carbon has a lettered locant. Inserting a bridge adds up to
// two new junctions, according to whether each end was already a junction.
function candidateEnds(smiles){
  const graph=withMol(smiles,m=>JSON.parse(m.get_json()).molecules[0]);
  if(!graph||graph.atoms.length>150)return [];
  const rings=graph.extensions.find(e=>e.name==='rdkitRepresentation')?.atomRings||[];
  const adjacent=new Map();
  for(const ring of rings)for(let i=0;i<ring.length;i++){
    const a=ring[i];
    if(!adjacent.has(a))adjacent.set(a,new Set());
    for(const j of [i-1,i+1])adjacent.get(a).add(ring[(j+ring.length)%ring.length]);
  }
  const ends=new Set(),seen=new Set();
  for(const seed of adjacent.keys()){
    if(seen.has(seed))continue;
    const stack=[seed];let size=0,total=0,edges=0;
    while(stack.length){
      const u=stack.pop();
      if(seen.has(u))continue;
      seen.add(u);total++;
      const next=adjacent.get(u);edges+=next.size;
      if(next.size===2||(graph.atoms[u].z??6)!==6)size++;
      for(const v of next)if(!seen.has(v))stack.push(v);
    }
    if(edges/2-total>=2&&total<=35)for(let j=0;j<=2;j++)ends.add(size+j);
  }
  return ends.size<=9?[...ends]:[];
}
// CCS 2017 p.89. A change from 3a¹ to terminal 9c puts that
// bridgehead after 9. The reader then numbers the bridge backwards.
// Exchange its substituent locants as well. Locants within a branch,
// an isotope label or a fusion descriptor belong to that branch.
function reverseBridgeLocants(word,marker,end,n){
  const stop=word.indexOf(marker);
  if(stop<0)return null;
  const lead=word.slice(0,stop);
  let depth=0,out='';
  for(let i=0;i<lead.length;){
    const c=lead[i];
    if(!depth&&/\d/.test(c)){
      const text=/^\d+/.exec(lead.slice(i))[0],v=+text;
      const swap=v<=end&&v>end-n&&/^[,-]/.test(lead.slice(i+text.length));
      out+=swap?String(2*end+1-n-v):text;
      i+=text.length;
      continue;
    }
    if('([{'.includes(c))depth++;
    if(')]}'.includes(c)){
      depth--;
      if(depth<0)return null;
    }
    out+=c;i++;
  }
  return depth?null:out+word.slice(stop);
}
export async function readCompositeBridge(word,parse,expected=word){
  const found=[...word.matchAll(/(\d+[a-z]?),(\d+[a-z]?)-\(([a-z]+|[\p{Script=Han}]+)\)/gu)]
    .filter(m=>Object.values(compositeBridges).some(pair=>pair.includes(m[3])));
  if(found.length!==1||!await ensureStereo())return null;
  const hit=found[0],pattern=Object.keys(compositeBridges).find(k=>compositeBridges[k].includes(hit[3]));
  const zh=/\p{Script=Han}/u.test(word),n=pattern.length;
  const bridge=n===2?(zh?'乙桥':'ethano'):(zh?'丙桥':'propano');
  const prefix=hit[1]+','+hit[2]+'-';
  let base=word.slice(0,hit.index)+prefix+bridge+word.slice(hit.index+hit[0].length);
  if(zh){
    const {translateChinese}=await import('./name-zh.js');
    try{base=translateChinese(base).translation;}
    catch(e){if(e.invalidName)return null;throw e;}
  }
  const marker=prefix+(n===2?'ethano':'propano');
  if(!base||base.split(marker).length!==2)return null;
  const skeleton=parse(base);
  if(skeleton?.status!=='SUCCESS'||!skeleton.smiles)return null;
  const rank=x=>{
    const m=/^(\d+)([a-z]?)([¹²³⁴⁵⁶⁷⁸⁹]?)$/.exec(x);
    if(!m)return NaN;
    return +m[1]*1000+(m[2]?m[2].charCodeAt(0)-96:0)*10+' ¹²³⁴⁵⁶⁷⁸⁹'.indexOf(m[3]);
  };
  const original=[...expected.matchAll(/(\d+[a-z]?[¹²³⁴⁵⁶⁷⁸⁹]?),(\d+[a-z]?[¹²³⁴⁵⁶⁷⁸⁹]?)-\(([a-z]+|[\p{Script=Han}]+)\)/gu)]
    .filter(m=>compositeBridges[pattern].includes(m[3]));
  const reversed=original.length===1&&
    (rank(original[0][1])>rank(original[0][2]))!==(rank(hit[1])>rank(hit[2]));
  if(rank(hit[1])===rank(hit[2]))return null;
  const index=pattern.search(/[ONS]/);
  const offset=rank(hit[1])>rank(hit[2])?n-1-index:index;
  const replacement=({O:'oxa',N:'aza',S:'thia'})[pattern[index]];
  const solutions=new Map();
  for(const end of candidateEnds(skeleton.smiles)){
    if(end<=offset)continue;
    const text=reversed?reverseBridgeLocants(base,marker,end,n):base;
    if(!text)continue;
    const alt=parse(text.replace(marker,(end-offset)+'-'+replacement+'-'+marker));
    if(alt?.status!=='SUCCESS'||!alt.smiles||!await hasNumberedName(alt.smiles,expected))continue;
    const key=withMol(alt.smiles,m=>m.get_smiles());
    if(key)solutions.set(key,alt.smiles);
  }
  return solutions.size===1?[...solutions.values()][0]:null;
}
