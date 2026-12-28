// Resolve absolute locants in a numbered graph. DFS in writeSmiles()
// determines neighbour order, but a slash or @ mark by itself says
// nothing about CIP. Re-read the *emitted* graph and check every tag.
import {parseSmiles,writeSmiles} from './smiles.js';
import {rdkit,loadRDKit,stereoTags,withMol} from './rdkit.js';

export async function ensureStereo(){
  if(rdkit())return true;
  if(typeof self==='undefined'||typeof importScripts!=='function')return false;
  if(!globalThis.initRDKitModule)importScripts('../lib/RDKit_minimal.js');
  await loadRDKit(new URL('../lib/',globalThis.location.href).href);
  return !!rdkit();
}
export async function buildStereo({atoms,bonds,wanted}){
  if(!wanted.length)return writeSmiles({atoms,bonds});
  if(!await ensureStereo())return null;
  const signs=new Map(),dirs=new Map(),geometries=[];
  const atomTags=new Map(),bondTags=new Map();
  const next=(i,b)=>b.a===i?b.b:b.a;
  const adjacent=atoms.map(()=>[]);
  bonds.forEach(({a,b},k)=>{adjacent[a].push(k);adjacent[b].push(k);});
  const singles=i=>adjacent[i].filter(k=>bonds[k].order===1).sort((a,b)=>{
    const count=k=>adjacent[next(i,bonds[k])].some(j=>bonds[j].order===2)?1:0;
    return count(a)-count(b);
  });
  for(const [i,tag] of wanted){
    if(tag==='R'||tag==='S'){
      if(!atoms[i]||atoms[i].h>1||atoms[i].h+adjacent[i].length!==4)return null;
      signs.set(i,false);atomTags.set(i,tag);
    }else{
      const k=adjacent[i].find(k=>bonds[k].order===2&&bonds[k].a===i&&atoms[bonds[k].b].el==='C');
      if(k==null)return null;
      const j=bonds[k].b, u=singles(i)[0],v=singles(j)[0];
      if(u==null||v==null||u===v)return null;
      dirs.set(u,false);dirs.set(v,false);bondTags.set(k,tag);
      geometries.push({u,v,k});
    }
  }
  for(let attempt=0;attempt<4;attempt++){
    const order=[];
    const smiles=writeSmiles({atoms,bonds},{
      atom(i){order.push(i);return signs.has(i)?(signs.get(i)?'@@':'@'):'';},
      direction(k,i){return dirs.has(k)?(dirs.get(k)===(bonds[k].a===i)?'/':'\\'):'';}
    });
    const t=stereoTags(smiles);
    const assigned=t?.atoms.filter(([,tag])=>tag!=='(?)');
    if(!t||assigned.length!==atomTags.size||t.bonds.length!==bondTags.size)return null;
    let ok=true;
    const wrong=new Set();
    for(const [j,tag] of assigned){
      const i=order[j];
      if(!atomTags.has(i)||!/^\([RS]\)$/.test(tag))return null;
      if(atomTags.get(i)!==tag[1]){signs.set(i,!signs.get(i));ok=false;}
    }
    for(const [j,l,tag] of t.bonds){
      const k=adjacent[order[j]].find(k=>next(order[j],bonds[k])===order[l]);
      if(!bondTags.has(k)||!/^\([EZ]\)$/.test(tag))return null;
      if(bondTags.get(k)!==tag[1]){wrong.add(k);ok=false;}
    }
    if(ok)return smiles;
    // A conjugated pair may use a common slash. Solve all relative
    // changes together, so flipping one alkene cannot flip its neighbour.
    const flips=new Map();
    for(const start of dirs.keys()){
      if(flips.has(start))continue;
      const queue=[start];flips.set(start,false);
      for(const a of queue)for(const {u,v,k} of geometries)if(a===u||a===v){
        const b=u===a?v:u,f=flips.get(a)!==wrong.has(k);
        if(flips.has(b)){if(flips.get(b)!==f)return null;}
        else {flips.set(b,f);queue.push(b);}
      }
    }
    for(const [k,f] of flips)if(f)dirs.set(k,!dirs.get(k));
  }
  return null;
}

// N-acyl aziridine has a planar amide N. A parser may place a lone
// unlocanted descriptor there instead of the only stereogenic carbon.
// Accept the older short name only for one possible site and an exact
// numbered reading. Never infer a carbon locant for a pyramidal N.
export async function checkedAziridine(word,smiles,parse){
  if(word.length>512||!await ensureStereo())return null;
  const marks=[...smiles.matchAll(/\[\d*N(@@?)\]/g)];
  if(marks.length!==1||smiles.includes(' |'))return null;
  if(/\([RS]\)-/.test(word)){
    if(!/aziridine-1-carboxylate$/i.test(word)||!/\b2-/.test(word)||
        (word.match(/\([RS]\)-/g)||[]).length!==1)return null;
    const plain=stereoTags(smiles.replaceAll('@',''));
    if(plain?.atoms.length!==1||plain.bonds.length)return null;
    const numbered=word.replace(/\(([RS])\)-/,'(2$1)-'),alt=parse(numbered);
    if(alt?.status!=='SUCCESS'||!alt.smiles||
        alt.smiles.replace(/\[C@@?H\]/g,'C')!==smiles.replace(/\[N@@?\]/,'N'))return null;
    // The short isopropyl form and propan-2-yl denote the same
    // substituent. Normalize only the C-2 substituent; leave the
    // alcohol of the carbamate and every other locant intact.
    const standard=numbered.replace(/2-isopropyl(?=aziridine-1-carboxylate$)/i,'2-(propan-2-yl)');
    return await hasNumberedName(alt.smiles,standard)?alt.smiles:null;
  }
  // A lone pair comes last. Check the sign in the actual wedged
  // drawing since the SMILES-only reader may drop that configuration.
  if(await hasNumberedName(smiles,word))return smiles;
  const reversed=smiles.replace(/\[(\d*N)(@@?)\]/,(_,n,t)=>'['+n+(t==='@'?'@@':'@')+']');
  return await hasNumberedName(reversed,word)?reversed:null;
}

// Tricoordinate phosphorus and pyramidal sulfur carry a last-priority
// lone pair (CCS 2017, p. 284). A SMILES @ sign records neighbour order,
// not absolute configuration. Check the finished graph, including ring
// closures, before using an explicit R/S name to construct the drawing.
export async function checkedPyramidalName(word,smiles,parse){
  if(smiles.includes(' |')||/\b(?:rac|rel|cis|trans)-/i.test(word))return smiles;
  const descriptors=[];
  for(const m of word.matchAll(/\(((?:(?:\d+[a-z]?['′]*|[NPS])?[RSEZ],)*(?:\d+[a-z]?['′]*|[NPS])?[RSEZ])\)-/g)){
    for(const d of m[1].matchAll(/[RS](?=,|$)/g))descriptors.push({at:m.index+1+d.index,label:d[0]});
  }
  if(!descriptors.length)return smiles;
  const signs=[...smiles.matchAll(/@@?/g)];
  // Retained parents can supply stereocentres with no explicit descriptor.
  // Do not pair those with a locant merely by SMILES order.
  if(signs.length!==descriptors.length||signs.length>12)return smiles;
  if(!await ensureStereo())return null;
  const labels=s=>stereoTags(s)?.atoms.filter(([,t])=>t==='(R)'||t==='(S)').sort((a,b)=>a[0]-b[0]);
  const initial=labels(smiles);
  if(initial?.length!==signs.length)return null;
  const wanted=new Map();
  for(const {at,label} of descriptors){
    let index=0;
    if(signs.length>1){
      // Probe one locant at a time. Accept a mapping only if inverting it
      // changes exactly one sign and leaves all other tokens untouched.
      const other=parse(word.slice(0,at)+(label==='R'?'S':'R')+word.slice(at+1));
      if(!other||other.replaceAll('@','')!==smiles.replaceAll('@',''))return null;
      const alt=[...other.matchAll(/@@?/g)];
      if(alt.length!==signs.length)return null;
      const changed=alt.map(([s],i)=>s!==signs[i][0]?i:-1).filter(i=>i>=0);
      if(changed.length!==1)return null;
      [index]=changed;
    }
    if(wanted.has(index))return null;
    wanted.set(index,'('+label+')');
  }
  let i=0;
  const result=smiles.replace(/@@?/g,s=>{
    const k=i++;
    return initial[k][1]===wanted.get(k)?s:s==='@'?'@@':'@';
  });
  if(result===smiles)return smiles;
  const final=labels(result);
  return final?.length===signs.length&&final.every(([atom,tag],k)=>
    atom===initial[k][0]&&tag===wanted.get(k))?result:null;
}

async function numberedDrawing(smiles,lang,assign=false){
  const [{Doc},io,{namingInputGroup,namingGroups},{namePreparedStructure}]=await Promise.all([
    import('./model.js'),import('./io.js'),import('./namer.js'),import('./naming.js')]);
  const doc=new Doc();
  let mol;
  try{mol=io.smilesToMol(smiles);}
  catch(e){if(e?.integrity)return null;throw e;}
  if(!mol||mol.atoms.length>150)return null;
  io.addMolToDoc(doc,mol,{});
  const ids=[...doc.atoms.keys()],parts=namingGroups(doc,ids);
  if(parts.length!==1)return null;
  const input=namingInputGroup(doc,parts[0]);
  if(!input.input)return null;
  const result=namePreparedStructure(input,lang,assign);
  return result.ok?{mol,ids,result,input:input.input}:null;
}

// Requiring the same numbered name also guards against bad locants on
// a symmetric graph, e.g. a (1s,4s) prefix on 2,5-dimethylcyclohexane.
export async function hasNumberedName(smiles,word){
  const lang=/\p{Script=Han}/u.test(word)?'zh':'en';
  const drawing=await numberedDrawing(smiles,lang);
  const canonical=s=>s.replace(/[’′]/g,"'").replace(/″/g,"''").replace(/‴/g,"'''").replace(/\s+/g,' ');
  if(!drawing)return false;
  if(canonical(drawing.result.name)===canonical(word))return true;
  const {matchesFormerBridge}=await import('./naming.js');
  return matchesFormerBridge(drawing.input,lang,word);
}

// Some valence patterns in 10H-benzo[b]fluoren-10-ones require a
// quinonoid path instead of two separate aromatic rings. Use the dihydro
// scaffold to locate 5–4b=10a–11, then remove exactly those two hydrogens.
// Do not reserialize stereochemical, radical or explicitly charged atoms.
export async function readFluorenone(word,expected,parse){
  const suffix='10H-benzo[b]fluoren-10-one';
  if(!word.endsWith(suffix)||word.length>320||!await ensureStereo())return null;
  const base=parse(word.slice(0,-suffix.length)+'5,11-dihydro-'+suffix);
  if(base.status!=='SUCCESS'||!base.smiles||/[.@/\\]/.test(base.smiles))return null;
  const drawing=await numberedDrawing(base.smiles,'en',true);
  if(!drawing)return null;
  const {mol,ids,result}=drawing;
  if(mol.atoms.some(a=>a.iso||a.charge||a.rad||a.hc!=null)||mol.bonds.some(b=>b.stereo))return null;
  const locs=new Map((result.meta?.assignment?.parent||[]).map(([id,l])=>[l,ids.indexOf(id)]));
  const path=['5','4b','10a','11'].map(l=>locs.get(l));
  if(path.some(i=>mol.atoms[i]?.el!=='C'))return null;
  const {assignImplicitH}=await import('./smiles.js');
  assignImplicitH(mol);
  if(!mol.atoms[path[0]].h||!mol.atoms[path[3]].h)return null;
  for(let i=0;i<3;i++){
    const a=path[i],b=path[i+1];
    const bond=mol.bonds.find(z=>z.a===a&&z.b===b||z.a===b&&z.b===a);
    if(bond?.order!==1+i%2)return null;
    bond.order=3-bond.order;
  }
  assignImplicitH(mol);
  const smiles=writeSmiles(mol);
  return await hasNumberedName(smiles,expected)?smiles:null;
}

// P-93.5. The two paths around a ring may be distinguished only by
// stereochemistry elsewhere. A lower-case descriptor cannot be treated as
// upper-case. Try one explicit descriptor list on one ring system at a time.
// A successful reading needs both the original, fully numbered name and a
// unique isomeric graph. Bound the search before enumerating signs.
function ringCandidates(s,count){
  if(!s||s.length>900||/[.|]/.test(s))return [];
  const graph=withMol(s,m=>JSON.parse(m.get_json()).molecules[0]);
  if(!graph||graph.atoms.length>120)return [];
  const tokens=[...s.matchAll(/\[[^\]]*\]|Br|Cl|[BCNOPSFIbcnops]/g)];
  if(tokens.length!==graph.atoms.length)return [];
  const repr=graph.extensions.find(x=>x.name==='rdkitRepresentation');
  const cycles=repr?.atomRings||[],ranks=repr?.cipRanks;
  const groups=[];
  for(const ring of cycles){
    const current=new Set(ring);
    for(let i=groups.length-1;i>=0;i--)if(groups[i].some(a=>current.has(a))){
      for(const a of groups.splice(i,1)[0])current.add(a);
    }
    groups.push([...current]);
  }
  const sites=[];
  for(const cycle of groups){
    const set=cycle.filter(i=>{
      if(!/^(C|N)$/.test(tokens[i][0])||(graph.atoms[i].impHs||0)>1)return false;
      const edges=graph.bonds.filter(b=>b.atoms.includes(i));
      if(edges.some(b=>b.bo>1))return false;
      if(tokens[i][0]==='N'&&(edges.length!==3||edges.some(b=>b.atoms.some(a=>!cycle.includes(a)))||
          cycles.filter(r=>r.includes(i)).length<2))return false;
      const outside=edges.flatMap(b=>b.atoms).filter(a=>!cycle.includes(a));
      // A geminal pair of identical external groups (e.g. gem-dimethyl)
      // cannot be the carrier of an independent descriptor.
      return !ranks||new Set(outside.map(a=>ranks[a])).size===outside.length;
    });
    // One further position may deliberately have no absolute configuration.
    if(set.length!==count&&!(set.length===count+1&&count<=4))continue;
    const possible=set.sort((a,b)=>a-b).map(i=>({i,at:tokens[i].index,el:tokens[i][0],h:graph.atoms[i].impHs?'H':''}));
    if(possible.length===count)sites.push(possible);
    else for(const omit of possible)sites.push(possible.filter(x=>x!==omit));
  }
  return sites;
}

function marked(s,sites,mask){
  let out='',start=0;
  for(const [k,{at,el,h}] of sites.entries()){
    out+=s.slice(start,at)+'['+el+(mask&(1<<k)?'@':'@@')+h+']';
    start=at+1;
  }
  return out+s.slice(start);
}
// CCS 2017 p. 286. Two constitutionally identical arms can differ
// only in E/Z. They become distinguishable after the double bonds
// have been assigned. Retain those assignments, locate the newly
// stereogenic carbon(s) and require a unique complete numbered name.
export async function readGeometryStereo(word,parse,expected){
  if(word.length>512||!await ensureStereo())return null;
  word=word.replace(/\s*,\s*/g,',');
  expected=expected.replace(/\s*,\s*/g,',');
  const head=/^\((\d+[RSEZ](?:,\d+[RSEZ]){2,11})\)-/.exec(word);
  if(!head)return null;
  const tokens=head[1].split(','),ez=tokens.filter(x=>/[EZ]$/.test(x));
  const rs=tokens.filter(x=>/[RS]$/.test(x));
  if(!rs.length||rs.length>4||!ez.some(x=>x.endsWith('E'))||!ez.some(x=>x.endsWith('Z')))return null;
  const base=parse('('+ez.join(',')+')-'+word.slice(head[0].length));
  const s=base?.smiles;
  if(!s||base.status!=='SUCCESS'||s.length>900||/[.|@]/.test(s))return null;
  const tags=stereoTags(s);
  if(!tags||tags.bonds.length!==ez.length||tags.atoms.length!==rs.length||
      tags.atoms.some(([,label])=>label!=='(?)'))return null;
  const graph=withMol(s,m=>JSON.parse(m.get_json()).molecules[0]);
  const atoms=[...s.matchAll(/\[[^\]]*\]|Br|Cl|[BCNOPSFIbcnops]/g)];
  if(!graph||graph.atoms.length>150||atoms.length!==graph.atoms.length)return null;
  const sites=[];
  for(const [i] of tags.atoms){
    if(atoms[i]?.[0]!=='C'||graph.atoms[i].impHs>1)return null;
    sites.push({i,at:atoms[i].index,el:'C',h:graph.atoms[i].impHs?'H':''});
  }
  sites.sort((a,b)=>a.at-b.at);
  // Equal ends can be numbered from either direction. Swapping
  // E and Z is admissible only if the two complete geometric graphs
  // are identical before the single central R/S centre is assigned.
  let reverse;
  if(rs.length===1&&ez.length===2){
    const swap=x=>x.slice(0,-1)+(x.endsWith('E')?'Z':'E');
    const other=parse('('+ez.map(swap).join(',')+')-'+word.slice(head[0].length));
    const id=withMol(s,m=>m.get_smiles());
    if(id&&other?.status==='SUCCESS'&&other.smiles&&id===withMol(other.smiles,m=>m.get_smiles()))
      reverse=expected.replace(/^\([\dRSEZ,]+\)/,prefix=>prefix.replace(/[EZ]/g,swap));
  }
  const answers=new Map();
  for(let mask=0;mask<(1<<sites.length);mask++){
    const candidate=marked(s,sites,mask),assigned=stereoTags(candidate);
    if(!assigned||assigned.atoms.some(([,label])=>!/^\([RS]\)$/.test(label))||
       assigned.atoms.length!==rs.length||assigned.bonds.length!==ez.length)continue;
    if(!await hasNumberedName(candidate,expected)&&
       !(reverse&&assigned.atoms[0][1]==='('+rs[0].at(-1)+')'&&await hasNumberedName(candidate,reverse)))continue;
    const id=withMol(candidate,m=>m.get_smiles());
    if(!id)return null;
    answers.set(id,candidate);
    if(answers.size>1)return null;
  }
  return answers.size===1?[...answers.values()][0]:null;
}

export async function readRingStereo(word,parse,expectedName){
  if(word.length>512||/\b(?:rac|rel|cis|trans)-/i.test(word))return null;
  const groups=[...word.matchAll(/\(((?:\d+[a-z]?[′']{0,2}[RrSs],){1,5}\d+[a-z]?[′']{0,2}[RrSs])\)-/g)];
  if(!groups.length||groups.length>4||!await ensureStereo())return null;
  const solutions=new Map(),checked=new Set();
  let budget=128;
  for(const hit of groups){
    const locants=hit[1].split(','),n=locants.length;
    if(new Set(locants.map(x=>x.slice(0,-1))).size!==n)return null;
    const expected=locants.map(x=>x.at(-1)).sort().join('');
    const plain=word.slice(0,hit.index)+word.slice(hit.index+hit[0].length);
    const parsed=parse(plain);
    if(parsed?.status!=='SUCCESS')continue;
    const s=parsed.smiles;
    for(const sites of ringCandidates(s,n)){
      budget-=1<<n;
      if(budget<0)return null;
      for(let mask=0;mask<(1<<n);mask++){
        const candidate=marked(s,sites,mask);
        const tags=new Map(stereoTags(candidate)?.atoms);
        // MinimalLib can drop the sign at a pyramidal bridgehead N in
        // canonical SMILES. Check that locant on the actual wedged drawing
        // before coalescing candidates. Unresolved carbon is never accepted.
        const pending=sites.filter(({i,el})=>el==='N'&&tags.get(i)==='(?)');
        let rest=expected;
        for(const {i} of sites){
          const label=tags.get(i)?.[1];
          if(label&&rest.includes(label))rest=rest.replace(label,'');
        }
        if(rest.length!==pending.length||/[rs]/.test(rest))continue;
        const key=withMol(candidate,m=>m.get_smiles());
        const testKey=pending.length?candidate:key;
        if(!key||checked.has(testKey))continue;
        if(checked.size>=24)return null;
        checked.add(testKey);
        if(await hasNumberedName(candidate,expectedName))solutions.set(key,candidate);
        if(solutions.size>1)return null;
      }
    }
  }
  return solutions.size===1?[...solutions.values()][0]:null;
}

// In a three- or four-sided cycloocta fusion OPSIN may localize all four
// double bonds on the links between the outer rings. Prefer the equivalent
// Kekulé form with alternating bonds in the outer rings. Change
// only an alternating eight-carbon cycle and verify the complete InChI.
export async function localizeOctagon(smiles) {
  // Only plain, explicit Kekulé inputs. Leave stereo, isotope, charge,
  // bracketed hydrogen and query notation untouched.
  if (!smiles || smiles.length > 320 || !/^(?:Cl|Br|[BCNOFPSI0-9()=%#-])+$/.test(smiles) || !await ensureStereo()) return smiles;
  const input = withMol(smiles, m => ({g: JSON.parse(m.get_json()).molecules[0], inchi: m.get_inchi()}));
  if (!input?.inchi) return smiles;
  const rings = input.g.extensions.find(e => e.name === 'rdkitRepresentation')?.atomRings || [];
  const centers = rings.filter(c => c.length === 8);
  if (centers.length !== 1) return smiles;
  const ring = centers[0];
  const arms = rings.filter(c => c !== ring && c.some(i => ring.includes(i)));
  if (arms.length < 3 || arms.length > 4 ||
      arms.some(c => ![5,6].includes(c.length) || c.filter(i => ring.includes(i)).length !== 2)) return smiles;
  try {
    const graph = parseSmiles(smiles);
    if (graph.atoms.length !== input.g.atoms.length || ring.some(i => graph.atoms[i].el !== 'C')) return smiles;
    const edges = ring.map((a,i) => {
      const b = ring[(i+1)%8];
      return graph.bonds.find(e => (e.a===a && e.b===b) || (e.b===a && e.a===b));
    });
    if (edges.includes(undefined) || edges.some((e,i) => e.order + edges[(i+1)%8].order !== 3)) return smiles;
    for (const arm of arms) {
      const shared = edges.find(e => arm.includes(e.a) && arm.includes(e.b));
      if (shared?.order !== 1) return smiles;
    }
    for (const e of edges) e.order = 3 - e.order;
    const candidate = writeSmiles(graph);
    return withMol(candidate, m => m.get_inchi() === input.inchi ? m.get_smiles() : smiles) || smiles;
  } catch { return smiles; }
}
