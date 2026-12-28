// Offline structures from Chinese and English chemical names. OPSIN
// (https://github.com/dan2097/opsin), compiled to JavaScript (tools/opsin).
// Systematic names and selected common names are read offline. The
// editor can ask PubChem for unresolved English names and CAS numbers
// when the user has enabled online lookup and submitted the query.
import {naturalStructure} from './naming-natural.js';
import {namedMetallocene} from './naming-metallocenes-r22.js';
let ready = null;
let mobileHydrides = [];

const bytesOf = async (name) => {
  const res = await fetch(new URL(`../lib/opsin/${name}`, import.meta.url));
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
};

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// read(name): bytes of a file in lib/opsin/, for callers that do not fetch (tests)
export function loadOpsin(read = bytesOf) {
  return ready ||= (async () => {
    const [opsin, data] = await Promise.all([import('../lib/opsin/opsin.js'), read('opsin.dat').then(inflate)]);
    // see tools/opsin/src/pack/java/Pack.java
    const size = new DataView(data.buffer, data.byteOffset).getUint32(0);
    const index = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + size)));
    for (const [name, text] of Object.entries(index.files)) opsin.file(name, text);
    // OPSIN's own retained hydrides with a specified methylene in the
    // parent. A lower-case [cH2] is its descriptor for that carbon.
    mobileHydrides=Array.from(index.files['arylGroups.xml'].matchAll(
      /<token [^>]*\[cH2\][^>]*>([a-z]+)<\/token>/g),m=>m[1]).sort((a,b)=>b.length-a.length);
    let at = 4 + size;
    const take = (n) => new Int8Array(data.buffer, data.byteOffset + (at += n) - n, n);
    for (const a of index.automata) {
      const counts = take(a.states), symbols = take(a.entries), low = take(a.entries), high = take(a.entries);
      opsin.automaton(a.name, a.hash, a.initial, a.points, new Int32Array(a.accept), counts, symbols, low, high);
    }
    opsin.prepare();
    return opsin;
  })().catch((e) => { ready = null; throw e; });
}

const atomTokens=base=>[...base.matchAll(/\[[^\]]*\]|Br|Cl|[BCNOPSFI]|[bcnops]|\*/g)];
const chiralAtoms=base=>{
  const centres=[];
  atomTokens(base).forEach(([atom],i)=>{
    if(atom.includes('@'))centres.push(i);
  });
  return centres;
};
// A face and a locanted descriptor may share one set of brackets.
// Keep all the locants. An unnumbered face must go through the same
// scope and ambiguity checks as a separately written cis- or trans-.
// Never separate a locanted bond (2-cis), nor change a diene list.
const centreTerm=/^(?:\d+[a-z]?'*|[NPS])?(?:R\/?S|S\/?R|[RS]\*?)$/i;
function stereoSpelling(name){
  const zh=/\p{Script=Han}/u.test(name.replace(/[顺反]式?/g,''));
  const prefix=(lead,word)=>{
    const cis=/^(cis|顺式?)$/i.test(word);
    return lead+(zh?(cis?'顺':'反'):(cis?'cis':'trans'))+'-';
  };
  return name
    .replace(/([([{])([^()[\]{}]{1,256})([)\]}])\s*[-‐‑‒–—―−﹣]?/gi,
      (all,open,text,close)=>{
        if(stereoOpen[open]!==close||!/(?:cis|trans|顺|反)/i.test(text))return all;
        const entries=locantSpelling(text).trim().split(/[,\s-]/);
        const face=entries.filter(w=>/^(?:cis|trans|[顺反]式?)$/i.test(w));
        if(entries.length<2||face.length!==1)return all;
        const terms=entries.filter(w=>w!==face[0]);
        if(!terms.every(t=>centreTerm.test(t)||/^(?:\d+[a-z]?'*)?[EZ]$/i.test(t)))return all;
        return prefix('',face[0])+'('+terms.join(',')+')-';
      })
    // Accept the mirrored single-centre input alias for (R/S).
    // Never rewrite a slash in a multi-centre descriptor list.
    .replace(/\((\d*)S\/R\)(?=[-‐‑‒–—−])/g,'($1SR)')
    .replace(/(^|[\s([{‐‑‒–—−-])(?:\(\s*(cis|trans|[顺反]式?)\s*\)|\[\s*(cis|trans|[顺反]式?)\s*\]|\{\s*(cis|trans|[顺反]式?)\s*\})\s*[-‐‑‒–—−]?\s*/gi,
      (_,lead,a,b,c)=>prefix(lead,a||b||c))
    .replace(/(^|[\s([{‐‑‒–—−-])(cis|trans)(?:\s*[-‐‑‒–—−]\s*|\s+|(?=\d))/gi,
      (_,lead,word)=>prefix(lead,word));
}

// cis/trans determines ring faces, not an absolute enantiomer. Compare
// the graph without that term. Only group the centres which actually
// acquired a configuration on the same ring, leaving a specified ester
// partner or an assigned substituent untouched.
async function ringRelative(name,smiles,opsin){
  if(!smiles.includes('@')||!/(?:cis|trans)/i.test(name))return smiles;
  const plain=name.replace(/(^|[\s([{-])(?:cis|trans)-/gi,'$1');
  if(plain===name)return smiles;
  const probe=opsin.structure(plain);
  // Removing the ring descriptor may leave more than one site for
  // rac- or rel-. Only use that probe for its graph, never as output.
  if(!probe.smiles||probe.status!=='SUCCESS'&&!/^STEREOCHEMISTRY_IGNORED: More than one undefined stereocenter for rac- or rel- mixture$/.test(probe.message))
    return null;
  const {ensureStereo}=await import('./stereo-build.js');
  const {withMol}=await import('./rdkit.js');
  if(!await ensureStereo())return null;
  const graph=s=>withMol(s,m=>JSON.parse(m.get_json()).molecules[0]);
  const [base,cx]=smiles.split(' ');
  const a=graph(base),b=graph(probe.smiles.split(' ')[0]);
  const shape=g=>JSON.stringify([g.atoms.map(({stereo,...atom})=>atom),g.bonds.map(e=>[e.atoms,e.bo])]);
  if(!a||!b||shape(a)!==shape(b))return null;
  const rings=a.extensions?.find(x=>x.atomRings)?.atomRings||[];
  // CX collections belong to individual atom sets. The presence of
  // an AND group on an ester partner says nothing about the ring.
  const parts=cx?cx.slice(1,-1).split(/,(?=[^\d])/):[];
  const owner=new Map();
  let next=1;
  for(const [j,s]of parts.entries()){
    const m=/^([&o]\d+|a):(\d+(?:,\d+)*)$/.exec(s);
    if(!m)continue;
    if(m[1][0]==='o')next=Math.max(next,1+Number(m[1].slice(1)));
    for(const i of m[2].split(',').map(Number))owner.set(i,j);
  }
  // A locanted (1RS) or (1R*) can lose its collection when the
  // relative partner is added. Recover it only on the common ring.
  const inherited=new Map();
  const saved=racemicGroup(probe.smiles).split(' ')[1];
  for(const s of saved?.slice(1,-1).split(/,(?=[^\d])/)||[]){
    const m=/^([&o])\d+:(\d+(?:,\d+)*)$/.exec(s);
    if(!m)continue;
    const group={kind:m[1],ids:m[2].split(',').map(Number)};
    for(const i of group.ids)inherited.set(i,group);
  }
  const include=(j,atoms)=>{
    for(const i of atoms)if(!owner.has(i)){
      parts[j]+=','+i;
      owner.set(i,j);
    }
  };
  let face;
  function faceGraph(){
    if(face!==undefined)return face;
    const faceName=name.replace(/\(([^()]+)\)-?/g,(all,text)=>
      locantSpelling(text).split(',').every(t=>centreTerm.test(t))?'':all);
    const bare=opsin.structure(faceName);
    const c=bare.smiles&&bare.status==='SUCCESS'&&graph(bare.smiles.split(' ')[0]);
    face=c&&shape(c)===shape(a)?c:null;
    return face;
  }
  for(const r of rings){
    const newSites=r.filter(i=>a.atoms[i].stereo&&!b.atoms[i].stereo);
    if(!newSites.length){
      // Both partners can already be specified. Inverting just one
      // through a separate OR/AND group would reverse the stated face.
      const fixed=r.filter(i=>b.atoms[i].stereo);
      const linked=(x,y)=>owner.get(x)===owner.get(y)&&inherited.get(x)===inherited.get(y);
      // A fully assigned ring may be the other half of an ester, not
      // the ring bearing cis/trans. A common group cannot split a pair.
      if(fixed.length<2||fixed.every(i=>linked(i,fixed[0])))continue;
      const c=faceGraph();
      if(!c)return null;
      const pair=fixed.filter(i=>c.atoms[i].stereo);
      if(pair.length===2&&!linked(pair[0],pair[1]))return null;
      continue;
    }
    // A centre already fixed by an absolute descriptor on the ring
    // can fix the other by its face. A separate chiral side chain cannot.
    let anchors=r.filter(i=>b.atoms[i].stereo);
    if(newSites.length===1&&anchors.length){
      if(anchors.length>1){
        if(![...newSites,...anchors].some(i=>owner.has(i)||inherited.has(i)))continue;
        // On a cyclic sulfite, S-2 and C-4 can both be assigned.
        // Identify the two atoms constrained by the face alone. Do not
        // include the sulfinyl centre just because it shares the ring.
        const c=faceGraph();
        if(!c||!c.atoms[newSites[0]].stereo)return null;
        anchors=anchors.filter(i=>c.atoms[i].stereo);
        if(anchors.length!==1)return null;
      }
      const prior=inherited.get(anchors[0]);
      const pair=[...(prior?.ids||anchors),...newSites].sort((x,y)=>x-y);
      const previous=new Set(pair.filter(i=>owner.has(i)).map(i=>owner.get(i)));
      if(previous.size>1)return null;
      if(previous.size===1){
        const j=[...previous][0];
        if(prior&&parts[j][0]!==prior.kind)return null;
        include(j,pair);
      }else if(prior){
        const kind=prior.kind;
        const id=kind==='o'?next++:1+Math.max(0,...parts.map(s=>Number(/^&(\d+):/.exec(s)?.[1]||0)));
        for(const i of pair)owner.set(i,parts.length);
        parts.push(kind+id+':'+pair.join(','));
      }
      continue;
    }
    if(newSites.length!==2)return null;
    const pair=newSites.sort((x,y)=>x-y);
    const existing=new Set(pair.filter(i=>owner.has(i)).map(i=>owner.get(i)));
    if(existing.size>1)return null;
    if(existing.size)include([...existing][0],pair);
    else{
      for(const i of pair)owner.set(i,parts.length);
      parts.push('o'+next+':'+pair.join(','));
      next++;
    }
  }
  return parts.length?base+' |'+parts.join(',')+'|':base;
}

// |r| marks every stereocentre as racemic; written as the group it stands for
export function racemicGroup(smiles) {
  if (!/ \|r\|$/.test(smiles)) return smiles;
  const base = smiles.slice(0, -4), centres = chiralAtoms(base);
  return centres.length ? `${base} |&1:${centres.join(',')}|` : base;
}

// An explicit racemate needs a distinguishable enantiomer pair. Removing
// an empty CX group must not turn rac-benzene into a valid name. With
// two or more centres a meso structure can still equal its mirror.
async function racematePair(smiles){
  const [base,group]=smiles.split(' ');
  if(!group?.startsWith('|&1:')||!base.includes('@'))return false;
  if(group!=='|&1:'+chiralAtoms(base).join(',')+'|')return true;
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return false;
  const {withMol}=await import('./rdkit.js');
  const key=s=>withMol(s,m=>m.get_smiles());
  const a=key(base),b=key(base.replace(/@@?/g,v=>v==='@'?'@@':'@'));
  return a&&b&&a!==b;
}

// Where reading stopped: OPSIN names the rest of the name it found no meaning
// for, which is what the user has to look at.
function rest(message) {
  const m = /The following was not parseable: (.*)$/s.exec(message) || /following being uninterpretable: (.*?)(?: The following|$)/s.exec(message);
  return m ? m[1].trim() : '';
}

const retainedPair=/(?:threon|isoleuc)(?:in|yl)|(?:苏|异亮)氨[酸酰]/i;

// An unrecognised ending (for example a salt abbreviation) must not
// send a retained two-centre parent back through a generic parser that
// inverts only its first centre. Outside the covered grammar keep
// explicit D/L derivatives only after checking both carbon sites.
async function retainedPairsAgree(raw,answer){
  if(['biochemical','formula'].includes(answer.source))return true;
  const name=locantSpelling(raw.trim());
  if(/(?:threon|isoleuc)ine (?:phosphate|sulfate|sulphate|nitrate)$/i.test(name)||
     /(?:^|[^\p{L}])(?:rac|rel|d,?l|[αβ23]?[rs])(?:[,\s)\]-]|$)/iu.test(name)||answer.smiles.includes('|'))return false;
  const pairs=[...name.matchAll(/(?:^|[^a-z])([DL])-(allo-?|别)?(threon|isoleuc|苏氨|异亮氨)(?=in|yl|[酸酰])/gi)];
  if(pairs.length!==name.match(new RegExp(retainedPair,'gi'))?.length)return false;
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return false;
  const {withMol,stereoTags}=await import('./rdkit.js');
  const g=withMol(answer.smiles,m=>JSON.parse(m.get_json()).molecules[0]);
  const stereo=stereoTags(answer.smiles);
  if(!g||!stereo)return false;
  const seen=new Map(stereo.atoms);
  const graph=g.atoms.map(()=>[]),z=i=>g.atoms[i].z||6;
  for(const {atoms:[a,b],bo=1}of g.bonds){graph[a].push([b,bo]);graph[b].push([a,bo]);}
  const found=[];
  graph.forEach((nbr,i)=>{
    if(z(i)!==6||nbr.length!==3||!nbr.some(([n])=>z(n)===7)||
       !nbr.some(([n])=>z(n)===6&&graph[n].some(([u,b])=>z(u)===8&&b===2)))return;
    for(const [beta]of nbr){
      if(z(beta)!==6||graph[beta].length!==3||graph[beta].some(([,b])=>b!==1))continue;
      const side=graph[beta].map(([n])=>n).filter(n=>n!==i);
      if(!side.some(n=>z(n)===6&&graph[n].length===1))continue;
      const thr=side.some(n=>z(n)===8);
      if(!thr&&!side.some(n=>z(n)===6&&graph[n].length===2&&graph[n].some(([u])=>z(u)===6&&graph[u].length===1)))continue;
      found.push([thr,seen.get(i),seen.get(beta)].join(':'));
    }
  });
  const wanted=pairs.map(([,series,allo,base])=>{
    const thr=/^(?:threon|苏氨)$/i.test(base),l=series.toUpperCase()==='L';
    return [thr,l?'(S)':'(R)',(thr!==!!allo)===l?'(R)':'(S)'].join(':');
  });
  return found.sort().join(',')===wanted.sort().join(',');
}

// CCS 2017 pp. 216, 274, 286. The retained tartrate names may
// lack atom locants in the underlying parser. Expand the numbered
// parent explicitly. DL denotes a pair, never an unmarked graph.
function hydroxyAcidSpelling(name){
  return name.replace(/(^|[\s([{])(?:D,?L|\(D,?L\)|\(RS\)|外消旋(?:体)?)[-‐‑‒–—−]?(?=(?:乳酸|扁桃酸|苦杏仁酸|苹果酸|(?:lactic acid|lactate|malic acid|malate|mandelic acid|mandelate)\b))/gi,'$1rac-(R)-')
    .replace(/(^|[\s([{])(D,?L|\(D,?L\)|外消旋(?:体)?|rac|meso|内消旋(?:体)?|\(2[RS],3[RS]\))[-‐‑‒–—−]?(酒石酸|tartaric acid\b|tartrate\b)/gi,
      (_,lead,d,acid)=>{
        const stereo=d[1]==='2'?d.toUpperCase():/^(?:meso|内消旋)/i.test(d)?'(2R,3S)':'rac-(2R,3R)';
        const stem=acid==='酒石酸'?'2,3-二羟基丁二酸':/^tartrate$/i.test(acid)?'2,3-dihydroxybutanedioate':'2,3-dihydroxybutanedioic acid';
        return lead+stereo+'-'+stem;
      });
}

// CX indexes include bracketed atoms and explicit hydrogens. Keep groups
// local to the component whose name established them. In particular a
// 2:1 salt contains two copies, not one correlated set of stereocentres.
function stereoFragments(smiles){
  const [graph,cx,extra]=smiles.split(' ');
  if(extra!==undefined||!graph||/->|<-/.test(graph))return;
  const sets=[];
  if(cx){
    if(!/^\|[&o]\d+:\d+(?:,\d+)*(?:,[&o]\d+:\d+(?:,\d+)*)*\|$/.test(cx))return;
    for(const s of cx.slice(1,-1).split(/,(?=[&o])/))
      sets.push({kind:s[0],ids:s.split(':')[1].split(',').map(Number)});
  }
  const sites=new Set(chiralAtoms(graph));
  for(const g of sets)for(const i of g.ids)if(!sites.delete(i))return;
  let offset=0;
  return graph.split('.').map(base=>{
    const count=atomTokens(base).length,groups=[];
    for(const {kind,ids} of sets){
      const rel=ids.filter(i=>i>=offset&&i<offset+count).map(i=>i-offset);
      if(rel.length)groups.push({kind,ids:rel});
    }
    offset+=count;
    return {base,count,groups};
  });
}

function joinFragments(parts){
  const tags=[],next={'&':1,o:1};
  let offset=0;
  for(const p of parts){
    for(const {kind,ids} of p.groups)
      tags.push(kind+(next[kind]++)+':'+ids.map(i=>i+offset).join(','));
    offset+=p.count;
  }
  return parts.map(p=>p.base).join('.')+(tags.length?' |'+tags.join(',')+'|':'');
}

// A prefix may follow a counterion or a multiplier, and both ions
// can be chiral. Use the parser's grouped sites to identify each
// affected molecule, then compare with the same name without global
// qualifiers. A local RS or R* stays local on every copy.
async function ionConfigurations(name,answer,read){
  const flags=[];
  const plain=unqualifiedComponents(hydroxyAcidSpelling(name),flags);
  const s=answer.smiles;
  if(!flags.length&&!s.includes(' |'))return s;
  const parts=stereoFragments(s);
  if(!parts)return flags.length?null:s;
  // The hydrate reader has already processed the entire dry host and
  // validated the water coefficient before replicating its collections.
  if(!flags.length||answer.formulaField)return joinFragments(parts);
  if(!s.includes('@'))return null;
  const local=await readComponents(plain,read);
  const bare=local.smiles&&!local.ambiguous&&stereoFragments(local.smiles);
  if(!bare||bare.length!==parts.length)return null;
  const matched=[];
  const same=(a,b)=>a.kind===b.kind&&a.ids.length===b.ids.length&&a.ids.every(i=>b.ids.includes(i));
  // The same methine is [C@H] or [C@@H] when qualified and C when
  // unnamed. Match those spellings without shifting any atom indices.
  const shape=b=>b.replace(/\[C@@?H\]/g,'C').replace(/@@?/g,'');
  for(const [i,p] of parts.entries()){
    // Counterions sometimes change order between equivalent spellings.
    // Never apply a CX index to a differently ordered molecular graph.
    const j=bare.findIndex(x=>shape(x.base)===shape(p.base));
    if(j<0)return null;
    const [q]=bare.splice(j,1);
    const added=p.groups.filter(g=>!q.groups.some(h=>same(g,h)));
    if(!added.length){
      if(p.base!==q.base||p.groups.length!==q.groups.length)return null;
      // Retained names such as isoleucine already specify the same
      // relative configuration when written without rel-.
      if(answer.source==='biochemical'&&p.groups.length===1&&p.groups[0].kind==='o'&&
         p.groups[0].ids.length===chiralAtoms(p.base).length)matched.push('o');
      continue;
    }
    if(added.length!==1||!flags.includes(added[0].kind))return null;
    const kind=added[0].kind;
    const one=await wholeConfiguration(plain,joinFragments([p]),kind,read,{smiles:joinFragments([q])});
    if(!one||kind==='&'&&!await racematePair(one))return null;
    const result=stereoFragments(one);
    if(!result||result.length!==1)return null;
    parts[i]=result[0];
    matched.push(kind);
  }
  for(const k of flags){
    const j=matched.indexOf(k);
    if(j<0)return null;
    matched.splice(j,1);
  }
  return joinFragments(parts);
}

// { smiles, ambiguous } or { smiles: '', rest, message }
// IUPAC P-93.1.2.2 / P-93.1.3. An initial rel- or rac- applies
// to the molecule. A local R* or RS does not. A functional-class
// name may have several numbered parts and nested stereodescriptors.
// Use the same reader without the prefix to determine which centres
// were actually specified. A cis/trans ring without an absolute anchor
// stays independent; never infer an orientation between that ring and
// a side chain. The order of double bonds is unchanged by reflection.
async function wholeConfiguration(stem,qualified,kind,read,reference){
  if(!qualified.includes('@'))return null;
  // Retained names such as rac-threonine and rac-tartaric acid
  // define a pair even when the unprefixed name omits the hand.
  // Keep complete assignments, except where a bare face word could
  // have linked an unanchored ring to an unrelated centre.
  const [graph,assigned]=qualified.split(' ');
  const face=/(?:cis|trans|顺|反)/i.test(stem);
  if(!face&&assigned==='|'+kind+'1:'+chiralAtoms(graph).join(',')+'|')return qualified;
  const local=reference||await readComponents(stem,read);
  if(!local.smiles||local.ambiguous)return null;
  const [base,cx]=local.smiles.split(' ');
  if(base.includes('.'))return null;
  // rac-butan-2-ol, for instance, has one implied chiral site. Never
  // add an inferred centre alongside an explicitly numbered one.
  if(!base.includes('@'))return null;
  if(base!==graph){
    const {ensureStereo}=await import('./stereo-build.js');
    if(!await ensureStereo())return null;
    const {withMol}=await import('./rdkit.js');
    const key=s=>withMol(s.split(' ')[0].replace(/@/g,''),m=>m.get_smiles());
    const k=key(base);
    if(!k||k!==key(qualified))return null;
  }
  const parts=cx?cx.slice(1,-1).split(/,(?=[^\d])/):[];
  const sites=chiralAtoms(base);
  if(parts.length){
    // A second, explicit grouping cannot be silently reinterpreted
    // as a single global group. Allow an equivalent repeated qualifier.
    if(parts.length===1&&parts[0]===kind+'1:'+sites.join(','))return local.smiles;
    if(!face||/[RS](?:\*|[RS]|\/[RS])(?=[\s,)\]}-])/i.test(stem)||
       parts.some(g=>!/^o\d+:\d+,\d+$/.test(g)))return null;
  }
  const free=new Set(parts.flatMap(g=>g.split(':')[1].split(',').map(Number)));
  const common=sites.filter(i=>!free.has(i));
  if(!common.length){
    // With (±)-1-phenylethyl cis-..., the prefix supplies the one
    // otherwise absent centre. The two ring sites are already paired.
    const implied=chiralAtoms(graph).length-sites.length;
    if(implied){
      const groups=assigned?.slice(1,-1).split(/,(?=[^\d])/)||[];
      const own=groups.filter(s=>s.startsWith(kind)&&/^\D\d+:\d+$/.test(s));
      const rings=groups.filter(s=>/^o\d+:\d+,\d+$/.test(s));
      if(implied!==1||own.length!==1||rings.length!==parts.length||groups.length!==1+parts.length)return null;
      return qualified;
    }
    // A single unanchored ring fixes the relative pair on its own.
    if(parts.length!==1)return null;
    return base+' |'+kind+'1:'+sites.join(',')+'|';
  }
  const groups=[kind+'1:'+common.join(',')];
  for(const [i,g] of parts.entries())groups.push('o'+(i+(kind==='o'?2:1))+':'+g.split(':')[1]);
  return base+' |'+groups.join(',')+'|';
}

// Recognize global stereo words before looking at the underlying graph.
// Parentheses around an entire component can be spelling variants,
// parentheses around a substituent carry chemical meaning. Retain e.g.
// the scope of (rel-1-phenylethyl) in an ester. A coefficient also
// needs its own pair of brackets, even around a single ion.
const stereoOpen={'(':')','[':']','{':'}'};
const multiplication=/(?:^|[\s;·—])(?:bis|tris|tetrakis|pentakis|hexakis|di|tri|tetra|penta|hexa)$|[双二三四五六]$/i;
function componentStereoSpelling(word){
  if(word.length>512)return word;
  // Keep (4R S) distinct from (4RS). Whitespace in a copied name
  // must not silently turn two descriptors into a racemic pair.
  if(/(?:^|[([{,])\s*(?:\d+[a-z]?'*|[αβ])\s*[RS]\s+[RS]\s*(?=[,)\]}-])/i.test(locantSpelling(word)))return null;
  // A parenthesized descriptor can follow an explicit coefficient.
  // Bracket the entire anion to disambiguate this shorthand. Only
  // consider complete salts, never replace "di" inside another name.
  word=word.replace(/^(\s*[a-z]+(?:\([ivx]+\))?\s+(?:bis|tris|tetrakis|pentakis|hexakis|di|tri|tetra|penta|hexa))(\(\s*(?:±|\+\s*\/?\s*[-−]|rac|rel)\s*\)\s*[‐‑‒–—―−﹣-]\s*\(\d*[RS][^;·⋅]+(?:ate|ite|ide))\s*$/i,'$1($2)');
  const prefix=/(^|[\s;；·⋅‐‑‒–—―−﹣([{-])(?:\(\s*(±|\+\s*\/?\s*[-−]|rac|rel)\s*\)|(±|外消旋(?:体)?(?=[\s‐‑‒–—―−﹣-]*\(\d*[RS])|(?:rac(?:emic)?|rel)(?=\s|[‐‑‒–—―−﹣-])))\s*[‐‑‒–—―−﹣-]?\s*/gi;
  const norm=word.replace(prefix,(_,lead,wrapped,raw,index)=>
    (index===0&&!lead.trim()?'':lead)+(/^rel$/i.test(wrapped||raw)?'rel-':'rac-'));
  if(norm.length>512)return null;
  if(!/(?:rel|rac)-/i.test(norm))return norm;
  // Walk paired delimiters from the inside out. Do not guess the
  // scope of an unbalanced name or silently accept an attached prefix
  // such as "bisrac-". Hyphens inside the body remain untouched.
  if(/(?:^|[\s;·—])(?:bis|tris|tetrakis|pentakis|hexakis|di|tri|tetra|penta|hexa)(?:rac|rel)-/i.test(norm))return null;
  const stack=[],pairs=[];
  for(let i=0;i<norm.length;i++){
    if(stereoOpen[norm[i]])stack.push(i);
    if(/[)\]}]/.test(norm[i])){
      const start=stack.pop();
      if(start===undefined||stereoOpen[norm[start]]!==norm[i])return null;
      pairs.push([start,i]);
    }
  }
  if(stack.length)return null;
  const chars=norm.split('');
  for(const [a,b]of pairs){
    const text=chars.slice(a+1,b).join('').trim();
    // Discard one complete outer wrapper even if the first ester
    // component has to keep its own qualifier in parentheses.
    if(!/^(?:rac|rel)-/i.test(text)&&!(a===0&&b===norm.length-1&&/^[([{]+\s*(?:rac|rel)-/i.test(text)))continue;
    const lead=norm.slice(0,a),post=norm.slice(b+1);
    const end=post.trimStart(),base=lead.trimEnd();
    const close=!end||/^[;·⋅—)\]}]/.test(end);
    const salt=/(?:ate|ite|ide|ide anion|ion|ium|amine|acid|酸|胺|铵|鎓)$/i.test(text);
    if(multiplication.test(base)){
      for(let i=base.length;i<a;i++)chars[i]='';
    }else if((!lead||/[\s;·⋅—([{]$/.test(lead))&&(close||salt&&/^\s/.test(post)||
             /^(?:[一二三四五六七八九十半]?水合物|钠|钾|锂|铵|镁|钙|盐酸盐|溴化物|氯化物)$/.test(end))){
      chars[a]=chars[b]='';
    }else continue;
    for(let i=a+1;i<b&&!chars[i].trim();i++)chars[i]='';
    for(let i=b-1;i>a&&!chars[i].trim();i--)chars[i]='';
  }
  return chars.join('').trim();
}

// Record only terms that qualify an entire ion or molecule. A term
// inside a substituent must never bind an unrelated parent centre.
function unqualifiedComponents(word,flags){
  let result='',level=0,at=0;
  for(let i=0;i<word.length;i++){
    if(stereoOpen[word[i]]){level++;continue;}
    if(/[)\]}]/.test(word[i])){level--;continue;}
    const type=word.slice(i,i+4).toLowerCase();
    if(type!=='rel-'&&type!=='rac-')continue;
    const head=word.slice(0,i);
    const top=level===0&&(!i||/[\s;；·⋅—]$/.test(head));
    if(!top&&!(level===1&&stereoOpen[head.at(-1)]&&multiplication.test(head.slice(0,-1))))continue;
    flags.push(type==='rel-'?'o':'&');
    result+=word.slice(at,i);
    at=i+4;
    i+=3;
  }
  return result+word.slice(at);
}

// Prefer R*/S* for local relative descriptors (IUPAC P-93.1.2.2).
// Also accept the common input shorthand "(rel-...) ..." on one part
// of a functional-class name. Its first numbered parent is not the
// full scope: a named substituent inside the brackets can carry its
// own set of locants. Resolve the absolute spelling, then invert only
// the descriptors of one part. Compare atom positions on an identical
// graph; never transfer a CX index across a reordering of the atoms.
function localStereoParts(name){
  const parts=[],stack=[];
  for(let i=0;i<name.length;i++){
    const c=name[i];
    if(stereoOpen[c])stack.push(i);
    else if(')]}'.includes(c)){
      const open=stack.pop();
      for(const p of parts)if(p.open===open)p.end=i;
    }else if(i&&/[\s([{]/.test(name[i-1])){
      const prefix=name.slice(i,i+4).toLowerCase();
      if(prefix==='rel-'||prefix==='rac-')
        parts.push({at:i,open:stack.at(-1),end:name.length,kind:prefix==='rel-'?'o':'&'});
    }
  }
  return parts;
}

async function localConfigurations(name,qualified,read){
  const parts=localStereoParts(name);
  if(!parts.length)return qualified;
  if(parts.length>12||/^(?:rel|rac)-/i.test(name))return;
  for(const [i,p]of parts.entries()){
    if(i+1<parts.length&&p.end>parts[i+1].at)return;
    // A separate starred site outside the brackets remains independent.
    // A second qualifier inside them would overlap the requested set.
    if(/[RS](?:\*|[RS]|\/[RS])(?=\s*[,)\]}-])/.test(name.slice(p.at+4,p.end)))return;
  }
  // Only ordinary tetrahedral descriptors may be inverted. Do not
  // change atom-symbol locants, E/Z, a star or a face descriptor.
  const descriptor=/([(\[{,]\s*(?:(?:\d+[a-z]?|[NPS])['’′″‴]*)?)([RS])(?=\s*[,)\]}])/g;
  const spelling=flip=>{
    let s='',at=0;
    for(const p of parts){
      const body=name.slice(p.at+4,p.end);
      s+=name.slice(at,p.at)+(p===flip?body.replace(descriptor,(_,n,d)=>n+(d==='R'?'S':'R')):body);
      at=p.end;
    }
    return s+name.slice(at);
  };
  const plain=spelling();
  if(!descriptor.test(plain))return qualified; // retained name or implicit centre
  const parse=async word=>{
    const a=await readComponents(word,read);
    return a?.smiles&&!a.ambiguous&&!a.smiles.includes('.')&&stereoFragments(a.smiles)?.[0];
  };
  const base=await parse(plain),source=stereoFragments(qualified)?.[0];
  const topology=s=>s.replace(/@@/g,'@');
  if(!base||!source||topology(base.base)!==topology(source.base))return;
  const original=atomTokens(base.base);
  const used=new Set(base.groups.flatMap(g=>g.ids));
  const anchors=new Set(source.groups.flatMap(g=>g.ids).filter(i=>!used.has(i)));
  for(const p of parts){
    const alt=spelling(p);
    if(alt===plain)return;
    const inverse=await parse(alt);
    if(!inverse||topology(inverse.base)!==topology(base.base))return;
    const flipped=atomTokens(inverse.base);
    const ids=original.flatMap(([s],i)=>s===flipped[i][0]?[]:[i]);
    if(!ids.length||ids.some(i=>used.has(i))||
       !source.groups.some(g=>g.kind===p.kind&&g.ids.some(i=>ids.includes(i))))return;
    for(const i of ids){used.add(i);anchors.delete(i);}
    base.groups.push({kind:p.kind,ids});
  }
  if(anchors.size)return;
  const result=joinFragments([base]);
  if(base.groups.length===1&&base.groups[0].kind==='&'&&!await racematePair(result))return;
  return result;
}

// Semicolon-separated components are a list, not a crystalline
// adduct. Let each component resolve its own stereo words before
// adjoining its graph. No relative group may span the separator.
async function stereoList(word,read){
  const names=word.split(';').map(s=>s.trim());
  if(names.length>24||names.some(n=>!n))return;
  const parts=[];
  for(const n of names){
    const res=await readName(/^H[2₂]O$/i.test(n)?'water':n,read);
    if(!res?.smiles||res.ambiguous||res.formulaField||res.geometry||res.axis||res.eta5)return;
    const component=stereoFragments(res.smiles);
    if(!component||parts.length+component.length>24)return;
    parts.push(...component);
  }
  if(parts.reduce((n,p)=>n+p.count,0)>500)return;
  return joinFragments(parts);
}

export async function readName(name,read){
  if(typeof name==="string"){
    const normalized=componentStereoSpelling(chemicalSpelling(name));
    if(normalized==null)return {smiles:'',code:'locants',rest:name,chinese:/\p{Script=Han}/u.test(name)};
    // This retained spelling is a complete pentahydrate name. Route it
    // through the same stoichiometry and declaration checks as 水合.
    name=normalized.replace(/^\s*五水硫酸铜\s*$/,'五水合硫酸铜')
    .replace(/环([戊己庚辛壬癸])蕃/g,(_,k)=>'环'+'五六七八九十'['戊己庚辛壬癸'.indexOf(k)]+'蕃').replace(/^([αβγ])环糊精$/,'$1-环糊精');
  }
  // A compound cannot be simultaneously an absolute structure, a
  // relative one and a racemate. Do not let a permissive secondary
  // reader silently discard one of two consecutive qualifiers.
  if(typeof name==='string'&&name.length<=512&&
      /(?:^|[\s([{;；·—-])(?:rac|rel|abs)-[\s([{]*(?:\((?:rac|rel|abs|±)\)|(?:rac(?:emic)?|rel|abs|±)(?=[\s‐‑‒–—−-]))/i.test(locantSpelling(name)))
    return {smiles:'',code:'locants',rest:name,chinese:/\p{Script=Han}/u.test(name)};
  if(typeof name==='string'&&name.length<=512&&name.includes(';')&&
      /(?:rac|rel)-|(?:^|;)\s*(?:water|H[₂2]O|水)\s*(?:;|$)/i.test(name)){
    const smiles=await stereoList(name,read);
    const chinese=/\p{Script=Han}/u.test(name);
    return smiles?{smiles,ambiguous:false,chinese,source:'components'}:{smiles:'',code:'locants',rest:name,chinese};
  }
  let answer=await readComponents(name,read);
  if(answer?.smiles&&!answer.ambiguous&&!answer.smiles.includes('.')&&name.length<=512&&/[\s([{](?:rac|rel)-/i.test(name)){
    const smiles=await localConfigurations(name,answer.smiles,read);
    if(!smiles)return {smiles:'',code:'locants',rest:name,chinese:!!answer.chinese};
    answer={...answer,smiles};
  }
  if(answer?.smiles&&!answer.ambiguous&&!answer.smiles.includes('.')&&name.length<=512&&/^(?:rac|rel)-/i.test(name)){
    const kind=/^rac-/i.test(name)?'&':'o';
    const smiles=await wholeConfiguration(name.slice(4),answer.smiles,kind,read);
    if(!smiles||kind==='&'&&!await racematePair(smiles))
      return {smiles:'',code:'locants',rest:name,chinese:/\p{Script=Han}/u.test(name)};
    answer={...answer,smiles};
  }
  if(answer?.smiles&&retainedPair.test(name)&&!await retainedPairsAgree(name,answer))
    return {smiles:'',code:'locants',rest:name,chinese:/\p{Script=Han}/u.test(name)};
  if(answer?.smiles&&!answer.ambiguous&&name.length<=512){
    const word=answer.translation||name;
    if(/\s/.test(word)&&/ate\b/i.test(word)){
      const {needsEsterSites}=await import('./read-esters.js');
      if(await needsEsterSites(word,answer.smiles))
        return {smiles:'',code:'locants',rest:name,chinese:!!answer.chinese};
    }
  }
  if(answer?.smiles?.includes('.')){
    const {intactSalt}=await import('./name-salts-r22.js');
    const smiles=await ionConfigurations(name,answer,read);
    if(!smiles)return {smiles:'',code:'locants',rest:name,chinese:!!answer.chinese};
    if(!intactSalt(answer.translation||name,smiles.split(' ')[0],answer.formulaField))
      return {smiles:'',code:'salt',rest:name,chinese:!!answer.chinese};
    answer={...answer,smiles};
  }
  return answer;
}

async function readComponents(name,read) {
  if(typeof name!=='string')return {smiles:'',rest:''};
  if(name.length<=512)name=hydroxyAcidSpelling(stereoSpelling(name));
  if(name.length<=512&&/(?:[a-z]yl|酰|(?:cyclo|环)-?\(|aminomethylbenzoyl|hexadecaphan|环十六蕃|(?:^|[-(])(?:β?[A-Z][a-z]{2}|a(?:Thr|Ile))[-‐‑‒–—−])/i.test(name)){
    const {peptideResidues}=await import('./naming-biochemical.js');
    const chain=await peptideResidues(locantSpelling(name.trim()),freeAminoAcid);
    if(chain!==undefined){
      const chinese=/\p{Script=Han}/u.test(name);
      if(!chain)return {smiles:'',code:'locants',rest:name,chinese};
      const {smiles,groups}=chain;
      const sites=chiralAtoms(smiles),serial={o:0,'&':0};
      const cx=groups.map(({group,index,count})=>group+(++serial[group])+':'+sites.slice(index,index+count).join(','));
      return {smiles:smiles+(cx.length?' |'+cx.join(',')+'|':''),source:'biochemical',ambiguous:false,chinese};
    }
  }
  if(name.length<=320&&/(?:盐酸|氢[氟溴碘]酸)/.test(name)){
    const {chineseHydrohalide}=await import('./name-salts-r22.js');
    const spec=chineseHydrohalide(locantSpelling(name.trim()));
    const fail={smiles:'',code:'salt',rest:name,chinese:true};
    if(spec===null)return fail;
    if(spec?.amino)name=spec.amino;
    else if(spec?.base){
      const hit=await readName(spec.base,read);
      if(!hit.smiles||hit.ambiguous||hit.smiles.includes('.')||hit.geometry||hit.axis||hit.eta5)return fail;
      return {smiles:hit.smiles.replace(/^[^ ]+/,s=>s+spec.add),ambiguous:false,chinese:true,source:'zh'};
    }
  }
  // Resolve complete single-residue derivatives before a generic salt
  // or ester reader can separate a descriptor from its parent.
  if(name.length<=320&&/(?:氨酸|氨酰胺|胱氨酸|门冬酰胺|天冬酰胺|(?:alan|glyc|val|leuc|ser|threon|cyste|methion|tyros|prol|asparag|glutam|lys|argin|histid|ornith|citrull)in(?:e|ate|amide|ium|anilide)|tryptophan|aspartate|glutamate|(?:aspartic|glutamic) (?:acid )?[145]-amide)/i.test(name)){
    const {functionalAminoParent}=await import('./naming-biochemical.js');
    const {aminoMetalSalt}=await import('./name-zh-salts.js');
    const resolve=async part=>{
      const acid=functionalAminoParent(part);
      return acid&&await freeAminoAcid(acid.stem,acid);
    };
    const text=locantSpelling(name.trim());
    const salt=await aminoMetalSalt(text,resolve);
    if(salt)return salt;
    const hit=await resolve(text);
    if(hit!==undefined){
      const chinese=/\p{Script=Han}/u.test(name);
      return hit?.smiles?{...hit,chinese}:{smiles:'',code:'locants',rest:name,chinese};
    }
  }
  // Expand shortened group names before interpreting a leading numeral
  // as a counterion coefficient. Keep 苯氧自由基 and other oxygen names intact.
  // Phenoxy already occupies one ring position. Only five identical
  // substituents determine all other positions without locants.
  if(name.length<=512)name=name.replace(/(^|[\s([{])(?=penta(?:chloro|bromo|fluoro|iodo|methyl|methoxy|nitro)phenoxy[)\]}]*acet(?:ate|ic acid)|五(?:氯|溴|氟|碘|甲基|甲氧基|硝基)苯氧基?[)\]}]*乙酸)/giu,
    lead=>lead+'2,3,4,5,6-');
  if(name.length<=512&&/(?:^|[([{]|水合)[二三四五]?(?:氯|溴|氟|碘|甲基|甲氧基|硝基)苯氧基?[)\]}]*乙酸|(?:^|[\s([{])(?:di|tri|tetra|penta)?(?:chloro|bromo|fluoro|iodo|methyl|methoxy|nitro)phenoxy[)\]}]*acet(?:ate|ic acid)/iu.test(name))
    return {smiles:'',code:'locants',rest:name,chinese:name.includes('苯')};
  // Match full electrolyte names before the generic ester and salt readers.
  // A halogen substituent on a cyclic ester must not replace an entire O.
  if(name.length<=320 && /碳酸|硫酸|磺酰|磺酸内酯|二氧(?:杂)?[戊己五六]环|醇二甲醚|carbonate|sul(?:f|ph)(?:ite|ate|onyl)|sultone|oxalatoborate|T?FSI|咪唑|^\[(?:EMIM|BMIM|C[24]mim)\]|^(?:VEC|FEC|(?:Li|K|Na|Rb|Cs|NH[4₄])(?:DFOB|BOB|PF|BF|ClO|PO|OTf))/i.test(name)){
    const {electrolyteName}=await import('./name-electrolytes.js');
    const expanded=electrolyteName(name);
    if(expanded===null)return {smiles:'',code:'locants',rest:name,chinese:/\p{Script=Han}/u.test(name)};
    if(expanded)name=expanded;
  }
  if(name.length<=512&&name.includes('硼')){
    name=name.replace(/(双|二|二氟|双氟)(?:\((?:草酸|乙二酸)(?:根)?\)|草酸)合?硼(?:\(III\))?酸/g,
      (_,m)=>(m.endsWith('氟')?'二氟':'双')+'草酸硼酸')
      .replace(/四(?:\(([邻间对])甲苯基\)|([邻间对])甲苯基)(?=(?:合)?硼)/g,
        (_,a,b)=>'四('+(2+'邻间对'.indexOf(a||b))+'-甲基苯基)');
  }
  if(name.length<=512&&name.includes('苯')){
    name=name.replace(/四苯硼酸/g,'四苯基硼酸')
      .replace(/四苯(?:基)?硼(?=[锂钠钾铷铯镁钙锶钡锌铵])/g,'四苯基硼酸')
      .replace(/苯氧(?=[)\]}]*乙酸)/g,'苯氧基');
  }
  if(name.includes('[')&&name.includes(']')){
    const {specifiedLabel}=await import('./read-nuclides.js');
    const label=await specifiedLabel(name,base=>readName(base,read));
    if(label)return label;
  }
  if(name.length<=512&&/(?:borax|borate|silicate|硼砂|[硅硼]酸)/i.test(name)){
    const {condensedSalt}=await import('./name-zh-salts.js');
    const result=condensedSalt(name);
    if(result)return result;
  }
  if(name.length<=180&&(/\s/.test(name)||/\p{Script=Han}/u.test(name))){
    const {simpleMetalSalt}=await import('./name-zh-salts.js');
    const salt=simpleMetalSalt(name);
    if(salt)return salt;
  }
  if(name.length<=320 && /(?:磺酰\)亚胺|氯酸|甲磺酸|草酸硼酸|二氟磷酸|(?:sulfonyl\)(?:imide|azanide)|perchlorate|trifluoromethanesulfonate|oxalato\)borate|difluorophosphate)$)/i.test(name) &&
     /铵|鎓|正离子|ium\s/i.test(name)){
    const {electrolytePair}=await import('./name-zh-salts.js');
    const result=await electrolytePair(name,c=>readName(c,read));
    if(result)return result;
  }
  // A dot followed by discrete water specifies a count. In contrast,
  // the suffix "hydrate" alone does not establish a 1:1 ratio.
  if(name.length<=512&&/[·⋅]\s*(?:[1-9]\d?\s*)?(?:water|水|H[₂2]O)$/i.test(name.trim())){
    const {waterDot}=await import('./read-crystals.js');
    name=waterDot(name.trim());
  }
  if(name.length<=512&&/(?:水合物$|^[一二三四五六七八九十]{1,3}水合|[·⋅]\d{0,2}H[₂2]O$)/.test(name)){
    const {waterAlias}=await import('./name-zh-salts.js');
    name=waterAlias(name);
  }
  // Only complete, unique common names are aliases. A modifier,
  // a salt, or a partial match must go through the normal parser.
  if(/^7-dehydrocholesterol$/i.test(name.trim()))name='cholesta-5,7-dien-3β-ol';
  // The locant example on CCS p. 142 has the same skeleton as
  // on p. 19, where the ring descriptor is spelled "bicyclo".
  name=name.replace(/^bicycle(?=\[6\.5\.1\]\s*tetradec-1\(13\)-ene$)/i,'bicyclo');
  if(/^aspirin$/i.test(name.trim()))name='acetylsalicylic acid';
  if(/^acetaminophen$/i.test(name.trim()))name='paracetamol';
  // CCS p. 106 splits spirobi across a line, p. 54 prints acane
  // in place of the eight-membered saturated ending ocane.
  name=name.replace(/-spiro-bi(?=\[)/gi,'-spirobi')
    .replace(/^1,3,5,7-tetroxacane$/i,'1,3,5,7-tetroxocane');
  // CCS §§6.2.5, 6.5.9.3. The charge-separated representation of
  // an oxycyano group has ordinary nitrogen valence. Convert this
  // *complete* five-valent prefix only, before the lambda tests.
  if(name.length<=512)name=name
    .replace(/\[\(oxo-(?:λ|lambda)(?:5|⁵)-azanylidyne\)methyl\]/gi,'(oxidonitriliomethyl)')
    .replace(/\[\(氧亚基-(?:λ|lambda)(?:5|⁵)-氮次基\)甲基\]/gi,'氧氰基');
  // Table 6-13, note a. The alternative name nitrylium explicitly
  // refers to NO2+, even in a salt. Nitryl chloride remains covalent.
  name=name.replace(/^nitrylium(?=\s|$)/i,'nitronium');
  // CCS 2017 p. 227 uses 3-seleno for the terminal -Se(O)2OH
  // substituent. Spell out the prefix from P-65.3, Table 6.2.
  // OPSIN otherwise ignores the 3 and modifies the acid carbonyl.
  if(/^3-selenopropanoic acid$/i.test(name))name='3-selenonopropanoic acid';
  // In this monoester the acidic hydrogen is on oxygen. Without
  // "hydrogen" OPSIN attaches the organyl group to a doubly bound S.
  name=name.replace(/^(S-\S+) carbonothioic (?:O-)?acid$/i,'$1 hydrogen carbonothioate')
    .replace(/^((?:hydrogen )?carbonate|fluoride|chloride|bromide|iodide) ion$/i,'$1');
  if(/\s+(?:cat)?ion$/i.test(name)){
    const {withoutCationSuffix}=await import('./name-salts-r22.js');
    name=withoutCationSuffix(name);
  }
  // In the printed ester examples on pp.230–231 "(基)" marks
  // optional text. It does not introduce another structural branch.
  name=name.replace(/([甲乙丙丁戊己庚辛壬癸苯苄])\(基\)(?=酯)/g,'$1基');
  // Both 溴化十六烷基三甲基铵 and 十六烷基三甲基溴化铵
  // put the same four substituents on one N. Keep their order and
  // brackets intact for the ordinary branch and charge checks.
  name=name.replace(/^([\p{Script=Han}0-9,()\[\]{}-]{1,160}基[\])}]*)([氟氯溴碘]化|四氟硼酸|六氟磷酸|硝酸|氢氧化)铵$/u,'$2$1铵');
  const parse=word=>readBondingName(word,read);
  if(name.length<=320&&/^(?:amide|imide)$|(?:yl|ylene)[\s-]*(?:di|tri)?(?:cation|anion)$/i.test(name.trim())){
    const {classIon}=await import('./name-salts-r22.js');
    const ion=await classIon(name,parse);
    if(ion)return ion;
  }
  if(name.length<=320&&/硼酸.+酯| (?:borate|\S+boronate)[)\]}]?$/i.test(name)){
    const {borateEsterSalt}=await import('./name-zh-salts.js');
    const salt=await borateEsterSalt(name,parse);
    if(salt)return salt;
  }
  if(/\bacid[, -].*ate|酯$|[氯溴碘]盐$|氧羰基.*铵$/iu.test(name.trim())){
    const {functionalEster}=await import('./name-salts-r22.js');
    const ester=await functionalEster(name,parse);
    if(ester)return ester;
  }
  // Keep the separate validation of partially esterified polyacids.
  if(name.length<=320&&!/yl[)\]}]*\s+\S/i.test(name)&&/(?:ate|ite|boranuide|borohydride)[)\]}]?(?:\s*\([\d\s:/]+\))?$|(?:酸(?:[二三四]?氢)?|硼氢化|硅[双二]?醇)[)\]}]?[二三四五六七八九十]?[\p{Script=Han}]{1,2}(?:\([^)]+\))?$/iu.test(name.trim())){
    const {organicMetalSalt}=await import('./name-zh-salts.js');
    const salt=await organicMetalSalt(name,parse);
    if(salt)return salt;
  }
  if(/(?:bis|tris|tetrakis|di|tri)[\s\p{Dash_Punctuation}−]*[([{]|yl[)\]}]*\s+\S|酯|[二双三叁四肆]\s*[(（[\{]/iu.test(name)){
    const {repeatedIon}=await import('./name-salts-r22.js');
    const salt=await repeatedIon(name,parse);
    if(salt)return salt;
  }
  const answer=await parse(name);
  if(answer.smiles&&!answer.formulaField&&['inorganic','template'].includes(answer.source)&&
      /水合|[·⋅]\d*H[2₂]O$/.test(name)){
    const {declaredWaters}=await import('./name-zh-salts.js');
    const n=declaredWaters(name,answer.smiles);
    if(n){
      const {SOLVATE_FIELD}=await import('./solvate.js');
      answer.formulaField=[SOLVATE_FIELD,'water '+n];
    }
  }
  // The current depiction engine rejects the two-coordinate Br−
  // centre. A detached Br− and Br2 would change the connection table.
  if(answer.smiles&&/(?:^|\.)(?:\[Br-\]\(Br\)Br|Br\[Br-\]Br)(?:\.|$)/.test(answer.smiles))
    return {smiles:'',code:'tribromide',rest:name};
  // A named ring cation (pyridinium, quinolinium, …) is also one
  // formula unit. Do not silently duplicate it to neutralise an
  // explicit dihalide. A genuine dication can bind both anions.
  if(answer.smiles?.includes('.')){
    const {counterionsAgree}=await import('./name-salts-r22.js');
    if(!counterionsAgree(answer.translation||name,answer.smiles))
      return {smiles:'',code:'salt',rest:name,chinese:!!answer.chinese};
  }
  if(/(?:[a-z]ium|amine|phosphane|arsane|stibane|bismuthane|onio|anio)(?![a-z])/i.test(answer.translation||name)){
    const {attachmentsAgree}=await import('./name-salts-r22.js');
    if(!attachmentsAgree(answer.translation||name,answer.smiles))
      return {smiles:'',code:'locants',bonding:true,rest:name,chinese:!!answer.chinese};
  }
  // A neutral metal next to a separate molecule cannot serve as
  // its counterion. Connected organometallics keep their original graph.
  const bare=answer.smiles?.includes('.')&&/(?:^|\.)\[\d*(?:Li|Na|K|Rb|Cs|Be|Mg|Ca|Sr|Ba|Sc|Ti|V|Cr|Mn|Fe|Co|Ni|Cu|Zn|Al|Ga|Ag|Cd|Sn|Pt|Pd|Au|Hg|Pb)\](?:\.|$)/.test(answer.smiles);
  const explicit=/\bsalt\b|[锂钠钾铷铯镁钙锶钡]盐$/iu.test(name.trim());
  // Check detached counterions on the final graph, independently
  // of any trailing hydrate, stoichiometry or other solvent text.
  // A free ion in an explicit list of components is not a salt.
  const freeHalide=/(?:^|\.)\[\d*(?:Cl|Br|I|F)-1?\](?:\.|$)/.test(answer.smiles);
  // Detached water supplied by a fallback parser has no confirmed role
  // or coefficient. Do not pass an undeclared salt-water mixture off
  // as the requested hydrate. A covalent hydrate can still be one graph.
  if(answer.smiles?.includes('.')&&!answer.formulaField&&/(?:hydrate|水合物)(?:\s*\([\d\s:/]+\))?$/i.test(name.trim())&&
      /(?:^|\.)O(?:\.|$)/.test(answer.smiles))return {smiles:'',code:'locants',rest:name};
  if(!bare&&answer.smiles?.includes('.')&&freeHalide){
    const parts=(answer.translation||name).split(/\s+and\s+|[;；]/i);
    const explicitIon=parts.length>1&&parts.some(p=>/^(?:chloride|bromide|iodide|fluoride)(?: ion)?$/i.test(p.trim()));
    const {balancedSalt}=await import('./name-salts-r22.js');
    if(!explicitIon&&!balancedSalt(answer.smiles))return {smiles:'',code:'salt',rest:name,chinese:!!answer.chinese};
  }
  if(answer.polymer||answer.code==='locants'||answer.smiles&&!bare&&!explicit)return answer;
  const salt=/(?:sulfide|sulphide|selenide|telluride|mercaptide)$|[锂钠钾铷铯镁钙锶钡铝锌]$|[锂钠钾铷铯镁钙锶钡].*酯$/iu.test(name.trim());
  if(bare||explicit||salt){
    const unresolved={smiles:'',code:'salt',rest:name,chinese:/\p{Script=Han}/u.test(name)};
    if(name.length>512)return unresolved;
    const {readMetalSalt,balancedSalt}=await import('./name-salts-r22.js');
    if(!bare&&answer.smiles&&balancedSalt(answer.smiles))return answer;
    const fixed=await readMetalSalt(name,parse);
    if(fixed)return fixed;
    if(bare||explicit)return unresolved;
  }
  return answer;
}

async function readBondingName(name,read){
  const conflict=()=>({smiles:'',code:'locants',bonding:true,rest:name,chinese:/\p{Script=Han}/u.test(name)});
  if(!/(?:λ|δ(?=[\d⁰¹²³⁴⁵⁶⁷⁸⁹^<~*([{])|l\s*a\s*m\s*b\s*d\s*a)/iu.test(name)){
    const answer=await resolveName(name,read);
    if(answer.smiles&&!answer.geometry&&!answer.eta5&&/(?:oxide|oxo|氧亚基|氧化物|氧代)/iu.test(name)){
      const {validBondingGraph}=await import('./naming-bonding-r22.js');
      if(!validBondingGraph(answer.smiles,{upperBoundOnly:true}))return conflict();
    }
    return answer;
  }
  if(name.length>512)return conflict();
  const {bondingSpelling,lambdaConflict,hydrideSpelling,validBondingGraph}=await import('./naming-bonding-r22.js');
  const word=bondingSpelling(name);
  if(lambdaConflict(word))return conflict();
  const answer=await resolveName(hydrideSpelling(word),read);
  // A Λ coordination result has independently checked dative bonds.
  // A spelling we do not recognize must still pass graph validation.
  if(answer.source==='coordination'&&answer.geometry?.endsWith('lambda'))return answer;
  return answer.smiles&&!validBondingGraph(answer.smiles)?conflict():answer;
}

async function resolveName(name,read){
  if(name.length<=512&&/^(?:(?:α|Α)-.{1,48}-)?(?:poly|聚)/i.test(name.trim())){
    const {parsePolymer}=await import('./polymer-sources.js');
    const polymer=parsePolymer(name);
    if(polymer)return {polymer,smiles:'',source:'polymer',ambiguous:false};
    // The small-molecule parser can split an unknown polymer into a
    // wildcard chain and an unrelated free acid. Neither describes the
    // requested repeat unit.
    if(/碳酸|carbonate|sul(?:f|ph)(?:ite|ate)|硫酸/i.test(name))
      return {smiles:'',code:'locants',rest:name,chinese:name.includes('聚')};
  }
  if(name.length<=512&&/(?:水合物|hydrate|[锂钠钾铷铯镁钙锶钡铝铵][二三四五六七八九]?[锂钠钾铷铯镁钙锶钡铝铵])$|(?:共晶| cocrystal|溶剂合物| solvate)\s*\(|[·—].*\(\d{1,2}\/\d{1,2}\/\d{1,2}/i.test(name.trim())){
    const {readCrystal}=await import('./read-crystals.js');
    // Resolve an anhydrous salt through the same checked path as a
    // standalone name. Exclude nested crystals and recursive re-entry.
    const hydrate=/(?:水合物|hydrate)$/i.test(name.trim());
    if(hydrate&&/(?:水合物|hydrate).+(?:水合物|hydrate)$/i.test(name.trim()))return {smiles:'',code:'locants',rest:name};
    let invalidHost;
    const r=await readCrystal(name,async base=>{
      if(base.length>512||/(?:水合物|hydrate|共晶|cocrystal|溶剂合物|solvate|[·—])/i.test(base))
        return readCore(base,read);
      const host=await readName(base,read);
      if(!invalidHost&&(host.ambiguous||host.code))invalidHost=host;
      return host;
    });
    if(r)return r;
    // A generated spelling for an inorganic salt can itself lack
    // a reader (e.g. a multiplicative halide). An exact table
    // entry is balanced independently of every fallback parser.
    if(name.endsWith('水合物')){
      const {hydratedSalt}=await import('./name-zh-salts.js');
      const smiles=hydratedSalt(name);
      if(smiles)return {smiles,source:'inorganic',chinese:true,ambiguous:false};
    }
    // A second parse as a mixture must not turn an invalid or
    // ambiguous host into an accepted hydrate.
    if(invalidHost)return {smiles:'',code:invalidHost.code||'locants',rest:name,chinese:!!invalidHost.chinese};
    // Do not let an unconfirmed hydrate fall through to a second
    // parse as separate free acids plus water. The stoichiometry of
    // an unqualified "hydrate" is not generally one water molecule.
    if(hydrate&&/\bacid\b.+ate\b|酯/iu.test(name))
      return {smiles:'',code:'locants',rest:name,chinese:/\p{Script=Han}/u.test(name)};
    // A failed hydrated salt must not lose its coefficient.
    if(hydrate&&/(?:bis|tris|tetrakis|di|tri)[\s\p{Dash_Punctuation}−]*[([{]|yl[)\]}]*\s+\S|\bsalt\b|酯根/iu.test(name))
      return {smiles:'',code:'salt',rest:name};
    if(/(?:共晶| cocrystal|溶剂合物| solvate)\s*\(|水合物$/i.test(name))return {smiles:'',code:'locants',rest:name};
  }
  if(name.length<=512&&/(?:自由基(?:阴离子|阳离子|\))?|\(radical\)| radical(?: (?:cation|anion)|\))?|-1-oxyl|-[0-9,]+-diyl|二基)$|^(?:DABNA-1|DOBNA|4CzIPN|TTM(?:-1Cz)?|PTM|(?:4-(?:OH|oxo)-)?TEMPO|PROXYL)$/i.test(name.trim())){
    const {materialStructure}=await import('./read-materials.js');
    const resolved=await materialStructure(name,base=>readCore(base,read));
    if(resolved)return resolved;
  }
  if(/^\(\s*(?:[RS][ₐₚap]|[PM])\s*\)|环六蕃|对环芳烷|dibenzenacyclohexaphan|paracyclophane|联萘|binaphthalene/i.test(name)){
    const {readAxes}=await import('./read-axes.js');
    const result=await readAxes(name,base=>readCore(base,read));
    if(result)return result;
  }
  if (/\(hydroxyphosphoryl\)/i.test(name))return {smiles:'',ambiguous:true,rest:name};
  if (/(?:10[bc].*(?:cyclohepta\[bc\]acenaphthylene|环庚熳并\[bc\]苊)|13[bc].*(?:\]\[1,5\]naphthyridine|\]\[1,5\]萘啶))$/i.test(name))
    return {smiles:'',ambiguous:true,rest:name};
  // A word inside the isotope descriptor is a position, not another
  // functional group. OPSIN can otherwise read (hydroxy-¹⁸O)acetic acid
  // as an acid with an extra hydroxyl group and report it as unambiguous.
  const wordLocant=/[(,（](?:羟基|羰基|氰基|羧基|carbonyl|hydroxy|carboxyl|cyano)[‐‑‒–−-][⁰¹²³⁴⁵⁶⁷⁸⁹\d]{2}[CNO]/i.test(name);
  const result=wordLocant?{smiles:'',code:'locants',rest:name}:await readCore(name,read);
  if((!result.smiles||result.ambiguous)&&name.length<=512&&
      /(?:[⁰¹²³⁴⁵⁶⁷⁸⁹]+|[(,\-]\d{2,3})[A-Z]|[(,\-][23]H(?:\d|[,)])/.test(name)){
    const {readNuclides}=await import('./read-nuclides.js');
    const answer=await readNuclides(name,base=>readCore(base,read));
    if(answer)return answer;
    if(result.ambiguous)return {...result,smiles:'',code:'ambiguous',rest:name};
  }
  // Nested bridge and spiro readers can fail before translation or
  // numbering. Keep definite locant errors local even if an online
  // lookup was enabled for unknown common names.
  if(!result.smiles&&result.code!=='locants'&&name.length<=512&&name.includes('[')&&
      (fusionSites(name)==='invalid'||repeatedSpiroJunction(name)))
    return {smiles:'',code:'locants',rest:name};
  return result;
}

// Use the same separators before dispatch and in the local checks.
// Avoid NFKC: it also flattens isotope labels, bridge locants and primes.
// In particular do not turn the em dash of an adduct into a hyphen here.
function chemicalSpelling(name){
  return name.replace(/[０-９Ａ-Ｚａ-ｚ，：；［］（）｛｝－＇]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0))
    .replace(/([RS])[∗＊](?=\s*[,)\]}-])/g,'$1*')
    .replace(/【/g,'[').replace(/】/g,']').replace(/﹐/g,',')
    .replace(/[\u00ad\u200b\u200d\ufeff]/g,'');
}

// This form is only for testing positions, never for returning a graph.
// OPSIN can read typographic digits as locants. A raised digit following
// a digit or letter may instead be part of a bridge or a heteroatom label.
function locantSpelling(name){
  return chemicalSpelling(name)
    .replace(/[‘’‛ʼ′ʹ‵´ˊ\u0301]/g,"'").replace(/[“”"″ʺ‶˝\u030b]/g,"''")
    .replace(/[‴‷]/g,"'''").replace(/⁗/g,"''''")
    .replace(/[‐‑‒–—―−﹣]/g,'-').replace(/\s*([,-])\s*/g,'$1')
    .replace(/(^|[,\s(\[{:;-])([₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g,(m,p,s)=>
      p+s.replace(/./g,c=>String('₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)%10)));
}

// A top-level R or S without a locant can refer to the first atom
// chosen by a parser, e.g. S-2 or C-4 in 4-fluoroethylene sulfite.
// Examine the entire leading group, including mixed descriptors and
// the bracket and separator variants accepted by the name reader.
// Do not search inside a substituent with its own local numbering.
function unnumberedCentre(name,geometry=false){
  let tail=locantSpelling(name).trim();
  while(tail){
    const flag=/^(?:(?:rac(?:emic)?|rel|abs|cis|trans|meso)(?:[ .-]+|(?=\())|\(\s*(?:[+±-]|\+\/-|rac|rel|abs|cis|trans|meso)\s*\)-?)/i.exec(tail);
    if(flag){
      tail=tail.slice(flag[0].length).trimStart();
      continue;
    }
    const group=/^[([{]([^()[\]{}]{1,256})[)\]}]/.exec(tail);
    const raw=group||/^((?:\d+[a-z]?'*|[NPS])?[RSEZ]\*?(?:,(?:\d+[a-z]?'*|[NPS])?[RSEZ]\*?)*)-/i.exec(tail);
    if(!raw)return false;
    // Interpret the separators only inside a descriptor. A slash may
    // mean RS at one site. Spaces between descriptors are not locants.
    const tokens=raw[1].trim().replace(/\s+(?:and|or)\s+/gi,',')
      .replace(/([RSEZ]\*?)\s+(?=[RSEZ\d])/gi,'$1,')
      .replace(/\s/g,'').replace(/([RS])\/(?=[RS])/gi,'$1').split(/[,-]/);
    // A face word mixed with E/Z or another face still needs a
    // locant if interchanging the bonds would give a different graph.
    if(geometry&&tokens.every(s=>/^(?:\d+[a-z]?'*)?(?:cis|trans|[RSEZ])$/i.test(s))&&
        tokens.some(s=>/^(?:cis|trans|[EZ])$/i.test(s)))return true;
    if(!tokens.every(s=>/^(?:\d+[a-z]?'*|[NPS])?(?:RS|SR|[RSEZ])\*?$/i.test(s)))return false;
    if(tokens.some(s=>geometry?/^[EZ]\*?$/i.test(s):/^(?:RS|SR|[RS])\*?$/i.test(s)))return true;
    tail=tail.slice(raw[0].length).replace(/^\s*[-,]?\s*/,'');
  }
  return false;
}

function seriesPrefix(word){
  return /^(?:[({\[]\s*(?:[DL]|D\s*,?\s*L|LD)\s*[)}\]]|(?:D,?L|LD|[DL])(?:-|\s+))/i.test(word);
}

// Walk each numbered component independently, including multiply
// substituted esters, salts with spaced metal valences and descriptors
// after N-/O-substituents. Whitespace inside a bracket belongs to that
// bracket. A descriptor itself does not start a new numbering scope.
function stereoTerms(word){
  const terms=[],stack=[{at:-1}];
  const finish=(frame,end)=>{
    if(frame.at<0)return;
    const part=word.slice(frame.at,end).trim();
    // "(S) 2,3-..." can have a space in place of the separator.
    if(!/[a-z]{2,}/i.test(part.slice(frame.size)))return;
    terms.push({at:frame.at,end,part,nested:stack.length>1});
    frame.at=-1;
  };
  for(let i=0;i<word.length;i++){
    const c=word[i],frame=stack.at(-1);
    if(/\s/.test(c)){finish(frame,i);continue;}
    if(')]}'.includes(c)){
      if(stack.length>1){finish(frame,i);stack.pop();}
      continue;
    }
    const open='([{'.includes(c);
    if(!open&&(!/[RSDLEZCT]/i.test(c)||i&&!/[\s([{,-]/.test(word[i-1])))continue;
    const tail=word.slice(i);
    const m=open?/^[([{][^()[\]{}]{1,256}[)\]}]/.exec(tail):
      /^(?:(?:d,?l|ld|[dl]|cis|trans)|(?:RS|SR|[RSEZ])\*?(?:,(?:\d+[a-z]?'*|[NPS])?[RSEZ]\*?)*)-/i.exec(tail);
    const tag=m?.[0];
    if(tag&&(unnumberedCentre(tag)||unnumberedCentre(tag,true)||seriesPrefix(tag)||/^(?:cis|trans)-/i.test(tag))){
      if(frame.at<0){frame.at=i;frame.size=tag.length;}
      i+=tag.length-1;
    }else if(open)stack.push({at:-1});
  }
  finish(stack[0],word.length);
  return terms;
}

const bareGeometry=word=>unnumberedCentre(word,true)||/^(?:cis|trans)-/i.test(word);

// An unspecified double bond is missing from CIP_bonds. Count the
// sites on the same graph with the slash directions removed. Multiple
// copies of one ion do not create different locants. A fully specified
// (E,E)- or (Z,Z)- list is independent of the order of the sites.
async function ambiguousGeometry(word,smiles){
  if(!/[\/\\]/.test(smiles)||!bareGeometry(word))return false;
  const {ensureStereo}=await import('./stereo-build.js');
  const {doubleBondSites,stereoTags}=await import('./rdkit.js');
  if(!await ensureStereo())return true;
  let base=smiles.split(' ')[0];
  const ions=base.split('.').filter(s=>/[\/\\]/.test(s));
  if(ions.length&&ions.every(s=>s===ions[0])&&/[+-]\d*\]/.test(ions[0]))base=ions[0];
  const n=doubleBondSites(base);
  if(n===null||n===undefined)return true;
  if(n<2)return false;
  const labels=stereoTags(base)?.bonds.filter(b=>/^\([EZ]\)$/.test(b[2]));
  if(!labels||labels.length!==n)return true;
  const faces=/^[(\[{]\s*((?:cis|trans)(?:\s*,\s*(?:cis|trans))+)\s*[)\]}]/i.exec(word);
  if(faces){
    const parts=faces[1].toLowerCase().split(/\s*,\s*/);
    return parts.length!==n||new Set(parts).size!==1;
  }
  const all=/^\(\s*([EZ])((?:,\1)+)\)-/i.exec(word);
  if(all&&all[2].length/2+1===n&&labels.every(b=>b[2]==='('+all[1].toUpperCase()+')'))return false;
  return true;
}

// A descriptor in a functional-class name is local to the part it
// prefixes. For example the alcohol and the acid of an ester each
// have independent numbering. A second centre on one part cannot be
// disambiguated by a locant on the other. Use the isolated ion, or an
// achiral acetate cap for an alcohol fragment, only to test its scope.
// Never transfer coordinates or stereochemistry from the probe graph.
async function ambiguousPart(word,smiles,opsin){
  const check=async (part,alcohol=false,acid=false)=>{
    if(!unnumberedCentre(part)&&!seriesPrefix(part)&&!bareGeometry(part))return;
    const probe=alcohol?part+' acetate':part;
    let test=opsin.structure(probe);
    // E.g. a phosphinate may be stereogenic only in the ester.
    // Use an achiral organyl group and keep the descriptor on the
    // same acid word when counting possible sites.
    const assigned=s=>bareGeometry(part)?/[\/\\]/.test(s||''):s?.includes('@');
    if(acid&&(test.status!=='SUCCESS'||!assigned(test.smiles)))
      test=opsin.structure('ethyl '+part);
    if(test.status!=='SUCCESS'||!assigned(test.smiles))return;
    if(alcohol&&/^\([RS]\)-/i.test(part)&&/(?:methyl|sulfanyl|phosphanyl)$/i.test(part)){
      // (R)-(A)(B)methyl and (R)-(A)(B)-λ4-sulfanyl have
      // one-atom parents. Sites on A and B use their own numbering.
      // Check both bracket scope and the tagged atom on the probe.
      let tail='',depth=0;
      for(const c of part.slice(4)){
        if('([{'.includes(c))depth++;
        else if(')]}'.includes(c))depth--;
        else if(!depth)tail+=c;
        if(depth<0)break;
      }
      const root=tail.toLowerCase().replace(/^-?λ\d+-/,'');
      const el=({methyl:'C',sulfanyl:'S',phosphanyl:'P'})[root];
      if(depth===0&&el&&/^C\(C\)\(=O\)O\[([CSP])@@?H?\]/.exec(test.smiles)?.[1]===el)
        return false;
    }
    return ambiguousCentre(probe,test.smiles,opsin,true);
  };
  let checkedHead=false;
  for(const {at,end,part,nested} of stereoTerms(word)){
    // A group qualifier before the first descriptor changes neither
    // the numbering scope nor the eligibility for a capped probe.
    const head=!at||/^(?:(?:rac(?:emic)?|rel|abs)[ .-]+|\((?:rac|rel|abs|±)\)-?)+$/i.test(word.slice(0,at));
    if(head&&end===word.length)continue;
    const alcohol=/yl$/i.test(part),acid=/(?:ate|ite)[)\]}]*$/i.test(part);
    if(head&&!alcohol&&!acid&&!/ium$/i.test(part))continue;
    let bad=await check(part,alcohol,acid);
    if(bad==null&&nested&&/(?:phosphane|arsane|stibane|silane)$/i.test(part)){
      // A bridge completes the coordination sphere of each terminal
      // atom in a bis(phosphane). Probe one copy with a methyl cap.
      const probe=opsin.structure('methyl'+part);
      if(probe.status==='SUCCESS'&&probe.smiles?.includes('@'))
        bad=await ambiguousCentre(part,probe.smiles,opsin,true);
    }
    if(bad==null&&nested&&/(?:oxy|amino|sulfanyl|ylidene)$/i.test(part)){
      // Isolate a substituted alkoxy or amino side chain without
      // counting sites on its parent. Use only an achiral cap.
      const probe=opsin.structure('1-['+part+']benzene');
      if(probe.status==='SUCCESS'&&/[@\/\\]/.test(probe.smiles||''))
        bad=await ambiguousCentre(part,probe.smiles,opsin,true);
    }
    if(bad??await ambiguousCentre(part,smiles,opsin,true))return true;
    if(head)checkedHead=true;
  }
  if(checkedHead)return false;
}

async function ambiguousCentre(name,smiles,opsin,local=false){
  if(!/[@\/\\]/.test(smiles||''))return false;
  if(!local&&name.length<=512&&/(?:[RSEZDL]|cis-|trans-)/i.test(name)){
    const bad=await ambiguousPart(locantSpelling(name.trim()),smiles,opsin);
    if(bad!==undefined)return bad;
  }
  if(await ambiguousGeometry(locantSpelling(name.trim()),smiles))return true;
  if(!smiles.includes('@'))return false;
  // Initial S and S,S may be sulfur locants. If dropping them
  // preserves the very same stereograph (as in a sulfoximide),
  // or if replacing them with R cannot name the compound, do not
  // count the element locant as a stereochemical descriptor.
  const element=/^S(?:,S)*-/.exec(name)?.[0];
  if(element&&smiles.includes('S')){
    const rest=name.slice(element.length);
    if(opsin.structure(rest).smiles===smiles||!opsin.structure(element.replaceAll('S','R')+rest).smiles)
      name=rest;
  }
  const bare=unnumberedCentre(name);
  const dl=seriesPrefix(name.trim());
  // CCS 2017 §8.5.1.1. A series prefix on a systematic alpha-amino
  // acid can refer to the alpha centre alone. Retained names with
  // specified side chains have already been resolved by their reader.
  const single=/^(?:\(\s*[DL]\s*\)-?|[DL](?:-|\s+))/i.exec(name);
  if(!bare&&single){
    const stem=name.slice(single[0].length);
    // Unspecified anomeric configurations in e.g. D-glucopyranose
    // are intentional. Limit this check to systematic substituents.
    if(!/^\d+(?:,\d+)*-/.test(stem)||/^2-amino-/i.test(stem))return false;
  }
  if(!bare&&!dl)return false;
  const {ensureStereo}=await import('./stereo-build.js');
  const {stereoTags}=await import('./rdkit.js');
  const tags=await ensureStereo() && stereoTags(smiles.split(' ')[0]);
  // Retained names such as DL-threonine specify a whole pair. Do not
  // resolve a partial DL assignment on an unspecified polycentre.
  if(!tags||!tags.atoms.length||tags.atoms.some(a=>a[1]==='(?)'))return true;
  if(!bare||tags.atoms.length===1)return false;
  // A salt may contain two or more copies of the same chiral ion.
  // Count sites within the named ion, never across its stoichiometric
  // copies. Keep every centre for mixtures and for unlike fragments.
  let copies=1,sites=tags.atoms;
  const base=smiles.split(' ')[0];
  if(base.includes('.')&&/\+\d*\]/.test(base)&&/-\d*\]/.test(base)){
    const ions=base.split('.').filter(s=>s.includes('@'));
    if(ions.length>1&&/[+-]\d*\]/.test(ions[0])&&ions.every(s=>s===ions[0])){
      const local=stereoTags(ions[0])?.atoms;
      if(!local?.length||local.length*ions.length!==sites.length||
          !sites.every((t,i)=>t[1]===local[i%local.length][1]))return true;
      copies=ions.length;
      sites=local;
      if(sites.length===1)return false;
    }
  }
  const word=locantSpelling(name.trim());
  // (R,R) is unambiguous when it exhausts the centres and they all
  // have that hand. A mixed or partial list still needs locants.
  const repeated=/^\(\s*([RS])((?:,\1)+)\)-/.exec(word);
  if(repeated&&repeated[2].length/2+1===sites.length&&
      sites.every(([,lab])=>lab==='('+repeated[1]+')'))return false;

  // A stereogenic substituent, ester component or counterion may
  // have its own descriptor. A second set of parentheses immediately
  // following (R) is still the same scope and cannot supply a locant.
  const head=/^\(\s*([RS])\s*\)-?\s*/i.exec(word);
  if(!head)return true;
  const rest=word.slice(head[0].length);
  const scope=/(?:\s|[([{])\((?:\d+[a-z]?'*)?[RS](?:[,)]|\s)/i.exec(rest);
  // A locanted branch can precede the parent it modifies, as in
  // (R)-[(2R,4S)-...-2-yl](phenylacetamido)acetamido. It must be a
  // full named branch. Bare consecutive descriptors are not enough.
  let child=false;
  if(/^[([{]\(\d+[a-z]?'*[RS](?:,\d+[a-z]?'*[RS])*\)-/i.test(rest)){
    let depth=0;
    for(let i=0;i<rest.length;i++){
      if('([{'.includes(rest[i]))depth++;
      if(')]}'.includes(rest[i])&&!--depth){
        child=/[a-z]{2,}/i.test(rest.slice(0,i))&&/[a-z]{2,}/i.test(rest.slice(i+1));
        break;
      }
    }
  }
  if(!scope||!child&&!/[a-z]/i.test(rest.slice(0,scope.index)))return true;
  // Remove just the leading descriptor. Exactly one formerly
  // unassigned site must acquire it. Check every other centre by
  // index rather than trusting the number of '@' characters.
  const partial=opsin.structure(rest);
  if(partial.status!=='SUCCESS'||!partial.smiles)return true;
  const prior=stereoTags(partial.smiles.split(' ')[0])?.atoms;
  if(!prior||prior.length!==tags.atoms.length)return true;
  const before=new Map(prior);
  let changed=0;
  for(const [i,now]of tags.atoms){
    const old=before.get(i);
    if(old===now)continue;
    if(old!=='(?)'||now!=='('+head[1].toUpperCase()+')')return true;
    changed++;
  }
  return changed!==copies;
}

function repeatedSpiroJunction(name){
  if(!/(?:spiro|螺)\[/i.test(name))return false;
  // Look only inside a pair of component names, not at geminal
  // substituents on the complete spiro system.
  const word=locantSpelling(name);
  for(const component of word.matchAll(/(?:spiro|螺)\[([^\[\]]{1,300})\]/gi)){
    for(const m of component[1].matchAll(/-(\d+[a-z]?(?:,\d+[a-z]?'?){1,8})-/gi)){
      const parts=m[1].split(',');
      if(new Set(parts).size===parts.length)continue;
      if(parts.at(-1).endsWith("'"))return true;
      // Repetition of a double-bond position within a component
      // differs from two substituents on the same saturated carbon.
      const suffix=component[1].slice(m.index+m[0].length);
      if(/^(?:(?:di|tri|tetra)?(?:ene|yne)|[二三四]?[烯炔])(?:-|$)/i.test(suffix))return true;
    }
  }
  return false;
}
// CCS 2017 §3.5.3.4–7 and IUPAC P-25.3.4. Only consecutive edges
// on a simple ring can be specified with just two numbers. OPSIN may
// silently expand a gap, remove a carbon or saturate an overlapping site.
// Do not apply this rule to the locants of a fused or bridged component.
const simpleFusions = new Map([
  ['cyclopropa',3],['cyclobuta',4],['cyclopenta',5],['cyclohexa',6],
  ['cyclohepta',7],['cycloocta',8],['cyclonona',9],['cyclodeca',10],
  ['oxepino',7],['thiepino',7],['azepino',7],['pyrano',6],['thiopyrano',6],
  ['oxocino',8],['thiocino',8],['azocino',8],['pyrido',6],['pyrimido',6],
  ['pyrazino',6],['pyridazino',6],['pyrrolo',5],['thieno',5],['furo',5],
  ['imidazo',5],['pyrazolo',5],['selenopheno',5],['telluropheno',5]
]);
// For an abbreviated attachment to one of these rings, the locants
// are those of the linking component. Treat Hantzsch–Widman prefixes
// such as [1,3]oxazolo separately from the preceding fusion descriptor.
const terminalFusion=/(di|tri|tetra)?(benzo|cyclo(?:prop|but|pent|hex|hept|oct|non|dec)a|pyrido|pyrimido|pyrazino|pyridazino|imidazo|pyrazolo|furo|thieno|pyrrolo|pyrano|thiopyrano|selenopheno|telluropheno)\[([0-9,':;]{3,160})\]$/;

const repeatedFusionCount={di:2,tri:3,tetra:4};

// A single component contributes an ordered walk around its perimeter.
// A wrap such as 8,1 or 1,8 is valid. Repeated sites within one walk,
// direction reversals, skipped atoms and changes of prime level are not.
function simplePath(text,size,depth=0){
  const path=text.split(',');
  if(path.length<2||path.length>size)return null;
  const nums=[];
  for(const word of path){
    const m=/^([1-9]\d?)('*)$/.exec(word);
    if(!m||m[2].length!==depth||+m[1]>size)return null;
    nums.push(+m[1]);
  }
  if(new Set(nums).size!==nums.length)return null;
  const step=(nums[1]-nums[0]+size)%size;
  if(step!==1&&step!==size-1)return null;
  return nums.every((x,i)=>!i||(x-nums[i-1]+size)%size===step)?nums:null;
}

function fusionSites(word) {
  if (!word.includes('[') || !word.includes(',')) return '';
  const s=locantSpelling(word.toLowerCase()).replace(/\s*([;:\[\]])\s*/g,'$1');
  // Check each path separately, including in ordinary first-order
  // fusions. OPSIN may collapse 9,10,10-b to 9,10-b. Do not turn a
  // malformed atom list into another structure, including in a branch.
  for(const part of s.matchAll(/([a-z]+|并|\))\[([\da-z',:;-]{3,512})\]/g)){
    // A first-order fusion prefix precedes another component. Exclude
    // a complete, bracketed name (spirobi[1,3-benzodioxole]) and
    // wrappers such as bis[...]. Older elided benz-/naphth- still occur.
    const prefix=part[1],tail=s.slice(part.index+part[0].length);
    if(!/(?:[ao]|benz|naphth|并|\))$/.test(prefix)||prefix.endsWith('spiro'))continue;
    if(prefix!=='并'&&!/^(?:[a-z\d\[]|-[a-z])/.test(tail))continue;
    const descriptor=part[2];
    // Assemblies connect two separate atoms. In [1,1′-biphenyl] or
    // [1,1′:4′,1″-terphenyl] a prime changes the component by design.
    if(/-(?:bi|ter|quater|quinque|sexi|septi|octi|novi|deci)[a-z]{2,}$/.test(descriptor))continue;
    // FR-4.6.1: an unambiguous terminal component can omit part
    // of the locant set (cyclopenta[4,5]pyrrolo...). Check every
    // numeric walk before looking up ring sizes. A retained parent or
    // a heteroatom list need not have consecutive numeric locants.
    if(!/[-:]/.test(descriptor)){
      if(!/^\d+[a-z]?'*(?:,\d+[a-z]?'*)+$/.test(descriptor))continue;
      const path=descriptor.split(',');
      if(new Set(path).size!==path.length)return 'invalid';
      continue;
    }
    for(const group of descriptor.split(/[;:]/)){
      // Retained systems can contribute fusion carbons such as 6a.
      // Keep the letter in the identity of the vertex (6 and 6a differ).
      const m=/^(\d[\da-z',]*)(?:-([a-z]+)'*)?$/.exec(group);
      if(!m||!m[1].includes(','))continue;
      const path=m[1].split(',');
      const level=path[0].match(/'*$/)[0].length;
      if(path.some(x=>!/^[1-9]\d?[a-z]?'*$/.test(x)||x.match(/'*$/)[0].length!==level)||
          new Set(path).size!==path.length)return 'invalid';
      if(m[2]){
        // Internal fusion carbons of retained components may be
        // omitted. A path never needs more than one atom per vertex.
        if(path.length>m[2].length+1||new Set(m[2]).size!==m[2].length)return 'invalid';
        const size=simpleFusions.get(part[1]);
        if(size&&(m[2].length+1!==path.length||!simplePath(m[1],size,level)))return 'invalid';
      }
    }
  }
  let confirm=false;
  // In dibenzo[b,c] the two edges share a vertex. An indicated
  // hydrogen can become necessary. Verify such a name by re-numbering.
  for(const m of s.matchAll(/(di|tri|tetra)benzo\[([a-z](?:,[a-z]){1,6})\]/g)){
    const letters=m[2].split(',').map(c=>c.charCodeAt(0)-96);
    const used=new Set(letters);
    if(used.size!==letters.length||used.size!==repeatedFusionCount[m[1]])return 'invalid';
    if(letters.some(x=>used.has(x+1)))confirm=true;
  }
  for(const main of s.matchAll(/([a-z]+)\[([0-9a-z',:-]{4,96})\]/g)){
    const size=simpleFusions.get(main[1]);
    if(!size||s[main.index-1]!==']')continue;
    const primary=main[2].split(':').map(d=>/^([\d,]+)-[a-z]+'*$/.exec(d));
    if(primary.some(d=>!d))continue;
    const used=new Set(),edges=new Set();
    function take(nums,outer){
      if(!nums)return false;
      if(outer&&nums.some(x=>used.has(x)))confirm=true;
      for(let i=1;i<nums.length;i++){
        const a=nums[i-1],b=nums[i],e=Math.min(a,b)*100+Math.max(a,b);
        if(edges.has(e))return false;
        edges.add(e);
      }
      for(const n of nums)used.add(n);
      return true;
    }
    let left=s.slice(0,main.index);
    let first=true;
    while(left){
      const m=terminalFusion.exec(left);
      if(!m)break;
      // A terminal carbocycle can give only the linking ring's
      // sites. With both sets present, a colon separates components and
      // a semicolon separates repeated attachments. Higher tiers use
      // primed base locants and refer to another ring entirely.
      const explicit=m[3].includes("'");
      const paths=m[3].split(explicit?';':':').map(t=>t.split(':'));
      if(paths.some(p=>p.at(-1).includes("'"))||(!explicit&&m[2]!=='benzo'&&!m[2].startsWith('cyclo')))break;
      if(first){
        for(const part of primary)if(!take(simplePath(part[1],size),false))return 'invalid';
        first=false;
      }
      if(paths.length!==(repeatedFusionCount[m[1]]||1))return 'invalid';
      for(const [i,parts] of paths.entries()){
        const base=simplePath(parts.at(-1),size);
        if(!take(base,true))return 'invalid';
        if(explicit){
          if(parts.length!==2)return 'invalid';
          const own=simplePath(parts[0],simpleFusions.get(m[2])||6,i+1);
          if(!own||own.length!==base.length)return 'invalid';
        }
      }
      left=left.slice(0,m.index);
    }
  }
  return confirm?'confirm':'';
}

// A second substitution at an already occupied ring site can make
// OPSIN shift the indicated H or change aromatic bonds. The same
// substituents at other sites must not restore a lost aromatic system or
// change the total unsaturation. Probe positions only, never the drawing.
function occupiedRingPositions(name){
  const tokens=[],group=start=>({start,end:name.length,counts:new Map(),tokens:[]}),stack=[group(0)];
  const site=/(\d{1,3}[a-z]?'*(?:,\d{1,3}[a-z]?'*)*)-(?=[a-zA-Z([{])/y;
  for(let i=0;i<name.length;i++){
    const c=name[i];
    if('([{'.includes(c)){stack.push(group(i+1));continue;}
    if(')]}'.includes(c)){if(stack.length<2)return [];stack.pop().end=i;continue;}
    // Alkyl and acid components of esters have independent numbering.
    if(c===' '&&!/^ (?:acid|oxide|dioxide)\b/i.test(name.slice(i))){
      stack.at(-1).end=i;stack[stack.length-1]=group(i+1);continue;
    }
    if(!/\d/.test(c)||i&&!'- ()[]{}'.includes(name[i-1]))continue;
    site.lastIndex=i;
    const m=site.exec(name);
    if(!m)continue;
    const start=i,end=site.lastIndex;
    i=end-1;
    // Keep reductions and bridge spans fixed. Indicated H is not
    // part of a list of substitution sites.
    if(/^(?:(?:di|tri|tetra|penta|hexa|hepta|octa|nona|deca)?(?:de)?hydro(?!xy)|(?:meth|eth|prop|but)ano(?!yl))/i.test(name.slice(end)))continue;
    const sites=m[1].split(','),unit=stack.at(-1),scope=unit.counts;
    for(const s of sites)scope.set(s,(scope.get(s)||0)+1);
    unit.tokens.push({start,end,sites});
    tokens.push({start,end,sites,unit,scope});
  }
  // A prefix and a suffix in the same group can refer to the same
  // carbon. Test each repeated position once, keeping nested groups local.
  const seen=new Set(),positions=[];
  for(const t of tokens)for(const s of t.sites){
    const key=t.unit.start+':'+s;
    // A fused junction such as 4a in naphthalene has no free H even
    // for the first substituent. Hydrogenated junctions can have one.
    // A locant need not be repeated in the text. A retained parent
    // can already occupy the site, e.g. 1 and 2 of catechol or
    // 1 of anisole. Verify such a conflict on the graph below.
    if(!seen.has(key)){
      seen.add(key);
      const implicit=t.scope.get(s)===1&&!/[a-z]/.test(s);
      positions.push({...t,site:s,implicit});
    }
  }
  return positions;
}

function ringInventory(mol,matching=null){
  const g=JSON.parse(mol.get_json()).molecules[0];
  const rd=g.extensions.find(x=>x.name==='rdkitRepresentation'),rings=rd?.atomRings||[];
  if(!rings.length)return null;
  const degree=g.atoms.map(()=>0),edges=g.atoms.map(()=>new Set());
  for(const b of g.bonds)for(const i of b.atoms)degree[i]++;
  for(const r of rings)for(let j=0;j<r.length;j++){
    const a=r[j],b=r[(j+1)%r.length];edges[a].add(b);edges[b].add(a);
  }
  let h=0,q=0,geminal=false,junction=false,substitutedN=false;
  const aromatic=new Set(rd?.aromaticAtoms),atoms=[];
  for(const [i,a] of g.atoms.entries()){
    const z=a.z??6;
    if(z===1)h++;else atoms.push(z);
    h+=a.impHs||0;q+=a.chg||0;
    // Probe ring nitrogen on the actual graph, independently of
    // which systematic or retained name is used for the parent.
    if(z===7&&edges[i].size>=2&&!aromatic.has(i)&&
        degree[i]+(a.nRad||0)===3+(a.chg||0))substitutedN=true;
    // An explicit radical centre consumes a valence just as a single
    // substituent does, e.g. in a pyridin-2-yl group.
    if(z===6&&degree[i]+(a.nRad||0)+Math.abs(a.chg||0)===4){
      if(edges[i].size===2)geminal=true;
      if(edges[i].size===3)junction=true;
    }
  }
  // Do not conflate, for example, the 1,3 and 2,3 locants of a
  // benzoxazole. A probe moving O next to N changes the ring,
  // even if its atom inventory remains identical. Compare each
  // element's neighbours independently of cycle orientation.
  const shell=rings.map(r=>r.map((i,k)=>{
    const z=j=>g.atoms[r[(j+r.length)%r.length]].z??6;
    const a=z(k-1),b=z(k+1);
    return Math.min(a,b)+'-'+(g.atoms[i].z??6)+'-'+Math.max(a,b);
  }).sort().join(',')).sort();
  const pi=g.bonds.reduce((n,b)=>n+(b.bo??1)-1,0);
  // A relocation probe must preserve the exocyclic multiple bonds
  // of the ring system. Moving one oxo from a sulfone to a carbon
  // can introduce S=C in place of the second S=O. The ring sizes,
  // elements and charge still match but the parents no longer do.
  // Keep the bond group at each centre together so two sulfoxides
  // cannot stand in for a sulfone on a ring with two sulfur atoms.
  const outside=new Map();
  for(const {atoms:[a,b],bo=1} of g.bonds){
    if(bo===1||edges[a].has(b))continue;
    for(const [i,j] of [[a,b],[b,a]])if(edges[i].size){
      if(!outside.has(i))outside.set(i,[]);
      outside.get(i).push(bo+':'+(g.atoms[j].z??6));
    }
  }
  const exo=Array.from(outside,([i,bonds])=>(g.atoms[i].z??6)+'='+bonds.sort().join(','));
  const info={key:[q,atoms.sort().join(','),...shell,'exo',...exo.sort()].join('/'),geminal,junction,substitutedN,hasExocyclic:outside.size>0,h,pi,aromatic:aromatic.size};
  if(!matching)return info;
  if(g.atoms.length>150)return null;
  if(g.atoms.some(a=>a.chg||a.nRad)){
    // A pyridinium ion (also as a salt) or a pyridyl radical may
    // suffer the same +H2 shift. Compare only when charge, radicals
    // and every neighbour can be paired without reindexing atoms.
    info.key+=JSON.stringify([g.atoms.map(a=>[a.z??6,a.chg||0,a.nRad||0,a.isotope||0]),
      g.bonds.map(b=>[...b.atoms].sort((a,b)=>a-b).join(',')).sort()]);
  }
  // Keep all non-ring bonds, including carbonyls, fixed. Neutral N with
  // three neighbours and C with four have no available pi valence.
  const fixed=degree.slice(),rnb=new Map();
  info.ringPi=0;
  for(const {atoms:[a,b],bo=1} of g.bonds){
    if(edges[a].has(b)){
      if(bo>2)return null;
      info.ringPi+=bo-1;
    }else{
      fixed[a]+=bo-1;
      fixed[b]+=bo-1;
    }
  }
  const eligible=[];
  for(const [i,a] of g.atoms.entries()){
    if(!edges[i].size)continue;
    const z=a.z??6;
    if(![6,7,8,16,34,52].includes(z))return null;
    rnb.set(i,[...edges[i]]);
    if(Math.abs(a.chg||0)>1||(a.nRad||0)>1)return null;
    const valence=z===6?4-Math.abs(a.chg||0):(z===7?3:2)+(a.chg||0);
    if(fixed[i]+(a.nRad||0)<valence)eligible.push(i);
  }
  info.maximum=(eligible.length-matching({rnb},eligible))/2;
  return info;
}

// Normalize only the spelling used by the checks. The parser still
// gets the original name. Allow copied dashes, spaces and (1H)benzene,
// but leave added H in -2(3H)-one and isotope labels such as (2H3) alone.
function indicatedForm(raw){
  if(raw.length>512||!/[0-9₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹][a-z]?[′']*\s*h/i.test(raw))return null;
  const word=locantSpelling(raw)
    .replace(/(\d[a-z]?[′']*)\s+(?=h)/gi,'$1')
    .replace(/(^|[-\s])\(((?:\d+[a-z]?[′']*h,)*\d+[a-z]?[′']*h)\)-?/gi,'$1$2-');
  const groups=[];
  const bare=word.replace(/(?<![\d,])((?:\d+[a-z]?[′']*h[,-])*\d+[a-z]?[′']*h)[- ]*(?=[a-z\d\[])/gi,(match,part,i)=>{
    // Do not parse the h in an unhyphenated 2hydroxy... or 2hexyl...
    if(part===match&&/^(?:ydro|exa?|ept|alo)/i.test(word.slice(i+part.length)))return match;
    groups.push({start:i,part});
    return '';
  });
  return groups.length?{word,bare,groups}:null;
}

// Test a specific locant with an isotope marker. An O with two ring
// neighbours, an N with three or a C with four cannot carry indicated H.
// Count ring bonds only, so substitution of an H (1-methyl-1H-pyrrole)
// is allowed. The marked graph must agree exactly after isotope removal.
// Never return or save the probe molecule.
function impossibleParentH({word,groups},smiles,opsin,withMol){
  if(groups.length!==1||/hydro|spiro|cyclo\[|(?:meth|eth|prop|but)ano|(?:epoxy|epithio)|[⁰¹²³⁴⁵⁶⁷⁸⁹]/i.test(word))return false;
  const {start,part}=groups[0];
  const sites=part.split(/[,-]/).map(h=>h.slice(0,-1));
  if(sites.length>4||sites.some(x=>!/^[1-9]\d?[a-z]?$/i.test(x)))return false;
  const tags=new Map([[8,'18O'],[16,'34S'],[34,'77Se'],[52,'125Te'],[6,'13C'],[7,'15N']]);
  function blocked(mol,marker=false){
    const g=JSON.parse(mol.get_json()).molecules[0];
    const rings=g.extensions.find(x=>x.name==='rdkitRepresentation')?.atomRings;
    if(!rings||g.atoms.length>80||g.atoms.some(a=>a.chg||a.nRad||(!marker&&a.isotope)))return null;
    const edges=g.atoms.map(()=>new Set());
    for(const r of rings)for(let k=0;k<r.length;k++){
      const a=r[k],b=r[(k+1)%r.length];edges[a].add(b);edges[b].add(a);
    }
    const labels=new Set();
    for(const [i,a] of g.atoms.entries()){
      const z=a.z??6;
      if(!tags.has(z)||a.impHs||marker&&!a.isotope)continue;
      if(edges[i].size===(z===6?4:z===7?3:2))labels.add(tags.get(z));
    }
    return labels.size?{labels,key:mol.get_smiles()}:null;
  }
  const parent=withMol(smiles,m=>blocked(m));
  if(!parent)return false;
  for(const loc of sites)for(const label of parent.labels){
    const trial=opsin.structure(word.slice(0,start)+'('+loc+'-'+label+')-'+word.slice(start));
    const token='['+label+']';
    if(trial.status!=='SUCCESS'||!trial.smiles?.includes(token))continue;
    const symbol=label.replace(/^\d+/,'');
    const plain=trial.smiles.replace(token,symbol.length===1?symbol:'['+symbol+']');
    if(withMol(plain,mol=>mol.get_smiles())===parent.key&&
        withMol(trial.smiles,mol=>blocked(mol,true))?.labels.has(label))return true;
  }
  return false;
}

// CCS 2017 §2.3: an indicated H locates a hydrogen in a mancude
// parent. It cannot reduce an extra double bond. Compare the same
// name without the indicated H, retaining all explicit hydro prefixes,
// added H in parentheses, charges, functional groups and substituents.
// The alternative is a control, never a replacement for the user's input.
async function reducesIndicatedParent(name,smiles,opsin){
  const form=indicatedForm(name);
  if(!form)return false;
  const {bare}=form;
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return false;
  const [{withMol},{unmatchedCount}]=await Promise.all([import('./rdkit.js'),import('./naming-rings.js')]);
  if(impossibleParentH(form,smiles,opsin,withMol))return true;
  const control=opsin.structure(bare);
  if(!control.smiles||control.smiles===smiles||control.status!=='SUCCESS')return false;
  const actual=withMol(smiles,m=>ringInventory(m,unmatchedCount));
  if(!actual||actual.ringPi>=actual.maximum)return false;
  const ref=withMol(control.smiles,m=>ringInventory(m,unmatchedCount));
  if(!ref||actual.key!==ref.key||ref.maximum!==actual.maximum)return false;
  const delta=ref.ringPi-actual.ringPi;
  return delta>0&&delta===ref.pi-actual.pi&&actual.h-ref.h===2*delta;
}

// Indene and related hydrides can move the saturated atom while keeping
// both the formula and the aromatic atom count. Probe the *named* hydride
// in isolation. Respect explicit indicated H, do not strip hydro prefixes,
// and never infer a hydride from part of a larger fused ring system.
function mobileParent(word,unit){
  const part=word.slice(unit.start,unit.end);
  if(/hydro(?!xy)|spiro|(?:benzo|naphtho|indeno|cyclo)[a-z]*\[/i.test(part))return '';
  const base=part.toLowerCase().replace(/ acid$/,'');
  let offset=-1,root='';
  for(const end of [base,base.replace(/-\d+[a-z]?'*(?:,\d+[a-z]?'*)*-[a-z]+$/,'')]){
    const stem=end.replace(/e$/,'');
    root=mobileHydrides.find(k=>stem.endsWith(k));
    if(root){offset=stem.length-root.length;break;}
  }
  if(offset<0)return '';
  const before=part.slice(0,offset);
  const indicated=before.match(/(?:\d+[a-z]?H,)*\d+[a-z]?H-$/i)?.[0]||'';
  if(/(?:benzo|naphtho|indeno|dihydro|\])$/i.test(before.slice(0,before.length-indicated.length)))return '';
  return indicated+root+'e';
}

// More than one overloaded site can mask a lost double bond: changing
// either end alone will not recover it. Build comparison names for the
// whole numbering scope at once. The tokens exclude hydro prefixes and
// indicated H, so those stay in the comparison, as do nested locants.
const multipliers=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca','undeca','dodeca'];
function smallerMultiplier(tail,n,k){
  if(!multipliers[n]||k<1||k>=n)return;
  const compound=n===2?'bis':n===3?'tris':multipliers[n]+'kis';
  const complex=tail.toLowerCase().startsWith(compound)&&/^[-([{]/.test(tail[compound.length]||'');
  const from=complex?compound:multipliers[n];
  if(!tail.toLowerCase().startsWith(from))return;
  const to=!complex||k===1?multipliers[k]:k===2?'bis':k===3?'tris':multipliers[k]+'kis';
  return {skip:from.length+(!to&&tail[from.length]==='-'?1:0),to};
}
function simultaneousTrials(word,unit,trials){
  const {tokens,counts}=unit;
  if([...counts.values()].filter(n=>n>1).length<2)return;
  const seen=new Set();
  let reduced=word,unlocated=word;
  for(let i=tokens.length-1;i>=0;i--){
    const {start,end,sites}=tokens[i];
    if(!sites.some(s=>counts.get(s)>1))continue;
    unlocated=word.slice(0,start)+unlocated.slice(end);
    const keep=[];
    for(const s of sites)if(!seen.has(s)){seen.add(s);keep.push(s);}
    if(keep.length===sites.length)continue;
    if(!keep.length){
      // A separate prefix at the same position can be removed only
      // at its own boundary. Do not consume part of a parent or a suffix.
      const next=tokens[i+1].start,part=word.slice(end,next);
      if(/^(?:[a-z]+|\([^()]+\)|\[[^\[\]]+\])-$/i.test(part))
        reduced=word.slice(0,start)+reduced.slice(next);
      continue;
    }
    const m=smallerMultiplier(word.slice(end),sites.length,keep.length);
    if(m)reduced=word.slice(0,start)+keep.join(',')+'-'+m.to+reduced.slice(end+m.skip);
  }
  if(reduced!==word)trials.set(reduced,true);
  if(unlocated!==word)trials.set(unlocated,false);
}

function matchingPrefix(word){
  const m=/^(di|tri|tetra|penta|hexa|hepta|octa|nona|deca|undeca|dodeca)-?((?:meth|eth|prop|but|pent|hex|hept|oct|non|dec)yl|fluoro|chloro|bromo|iodo|hydroxy|amino|methoxy|ethoxy|phenyl|benzyl|phenoxy|vinyl|ethenyl|ethynyl|cyano)-?(.+)$/i.exec(word);
  if(!m)return;
  const count=multipliers.indexOf(m[1].toLowerCase());
  const arm=m[2].toLowerCase();
  const pi=({phenyl:3,benzyl:3,phenoxy:3,vinyl:1,ethenyl:1,ethynyl:2,cyano:2})[arm]||0;
  return {count,parent:m[3],pi:count*pi};
}

// Only the original structure is eligible for insertion. Neither an
// unlocanted comparison nor a trial position is returned to the caller.
async function exceedsRingHydrogens(name,smiles,opsin){
  if(name.length>512||!/\d/.test(smiles))return false;
  // OPSIN can parse both "2, 2-dibromo" and "2,2dibromo". Check
  // the same substitution sites even with an omitted separator.
  const word=locantSpelling(name).replace(/(\d{1,3}[a-z]?'*(?:,\d{1,3}[a-z]?'*)*,\d{1,3}'*)\s*(?=[a-z]{2})/gi,'$1-');
  const positions=occupiedRingPositions(word);
  const markedN=[...word.matchAll(/(?:^|[\s(\[{\-])N('*)-(?!oxide|dioxide)(?=[a-zA-Z(\[{])/g)];
  // For repeated monovalent groups, subtract the pi bonds belonging
  // to the substituents. Attaching them cannot hydrogenate the parent.
  const repeated=matchingPrefix(word);
  if(!positions.length&&!markedN.length&&!repeated)return false;
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return false;
  const {withMol}=await import('./rdkit.js');
  const g=withMol(smiles,ringInventory);
  if(!g?.geminal&&!g?.junction&&!g?.substitutedN)return false;
  if(repeated){
    const bare=opsin.structure(repeated.parent);
    const ref=bare.smiles&&withMol(bare.smiles,ringInventory);
    if(ref&&ref.pi+repeated.pi>g.pi)return true;
  }
  // Vary the complete name, leaving branches, other substituents and
  // functional suffixes in place. No list of known prefix names is needed.
  const trials=new Map(),alternatives=new Set(),implied=new Set();
  if(g.substitutedN){
    // For N-alkylation of e.g. a picoline or nicotinic acid, or
    // locants inside a fused parent, moving a substituent to carbon
    // must not restore a lost pi bond. N-substituted amides, reduced
    // heterocycles and N-H azoles retain their hydrogen balance.
    for(const m of markedN){
      const head=word.slice(0,m.index+m[0].length-2-m[1].length);
      const tail=word.slice(m.index+m[0].length);
      implied.add(head+tail);
      for(const i of [1,2,3,4,5,6])implied.add(head+i+m[1]+'-'+tail);
    }
    for(const {start,end,sites,site} of positions){
      if(implied.size>=32)break;
      const head=word.slice(0,start),tail=word.slice(end);
      implied.add(head+tail);
      for(const n of [1,2,3,4,5,6]){
        const label=n+site.match(/'*$/)[0];
        if(sites.includes(label))continue;
        const copy=sites.slice();copy[copy.indexOf(site)]=label;
        implied.add(head+copy.join(',')+'-'+tail);
      }
    }
  }
  if(g.geminal)for(const unit of new Set(positions.map(t=>t.unit))){
    simultaneousTrials(word,unit,trials);
    const sites=unit.tokens.filter(t=>t.sites.every(s=>unit.counts.get(s)===1));
    if(sites.length>1){
      let bare=word;
      for(const {start,end} of sites.reverse())bare=bare.slice(0,start)+bare.slice(end);
      implied.add(bare);
    }
  }
  for(const {start,end,sites,unit,scope,site,implicit} of positions){
    const demand=implicit?2:scope.get(site);
    if(!g.geminal&&demand>1||!g.junction&&demand===1)continue;
    const parent=!implicit&&mobileParent(word,unit);
    if(parent){
      const probe=opsin.structure('('+site+'-13C)-'+parent);
      if(probe.status==='SUCCESS'&&probe.smiles&&withMol(probe.smiles,m=>{
        const c=JSON.parse(m.get_json()).molecules[0].atoms.filter(a=>a.isotope===13&&(a.z??6)===6);
        return c.length===1&&(c[0].impHs??0)<Math.min(2,demand);
      }))return true;
    }
    const prefix=word.slice(0,start),tail=word.slice(end);
    if(implicit)implied.add(prefix+tail);
    else trials.set(prefix+tail,false);
    const k=sites.indexOf(site);
    const num=Number.parseInt(sites[k]),primes=sites[k].match(/'*$/)[0];
    let first=true;
    for(const test of new Set([num+1,num-1,1,2,3,4,5,6])){
      if(test<=0||scope.has(test+primes))continue;
      const changed=sites.slice();changed[k]=test+primes;
      const other=prefix+changed.join(',')+'-'+tail;
      // At the last position of a ring, num + 1 may not exist. A
      // neighbouring nitrogen may also be unable to take the group.
      if(implicit){
        if(implied.size<32)implied.add(other);
      }else if(first)trials.set(other,false);
      else if(alternatives.size<32)alternatives.add(other);
      first=false;
    }
    // When every other position is occupied try removing one copy.
    // A monovalent substituent cannot destroy aromaticity or a parent
    // double bond even when the formula of the product looks plausible.
    if(sites.length===2&&sites[0]===sites[1]&&/^(?:bis(?=[([{])|di)-?/i.test(tail))
      trials.set(prefix+sites[0]+'-'+tail.replace(/^(?:bis|di)-?/i,''),true);
  }
  // When both a substituent and a suffix claim the same site the
  // parser may reduce the ring *with or without* an indicated H.
  // Test alternate sites without the indication as well, preserving
  // all explicit hydrogenation and the number of substituents.
  const stripped=new Set();
  function restoresDoubleBond(bare){
    if(stripped.has(bare))return false;
    stripped.add(bare);
    const alt=opsin.structure(bare);
    if(alt.status!=='SUCCESS'||!alt.smiles)return false;
    const ref=withMol(alt.smiles,ringInventory);
    // Indicated H can move a double bond between rings and change
    // aromaticity, as in 3,3-dimethyl-3H-indole. Test net H2 only.
    return ref?.key===g.key&&ref.pi>g.pi&&ref.h+2*(ref.pi-g.pi)===g.h;
  }
  let queries=0;
  for(const [test,removed] of trials){
    if(++queries>32)return true;
    const form=!removed&&indicatedForm(test);
    if(form&&restoresDoubleBond(form.bare))return true;
    const other=opsin.structure(test);
    if(!other.smiles)continue;
    const alt=withMol(other.smiles,ringInventory);
    if(!alt)continue;
    if(removed?alt.pi>g.pi||alt.aromatic>g.aromatic:
      alt.key===g.key&&(alt.h+2<=g.h||alt.aromatic>g.aromatic))return true;
  }
  for(const candidate of alternatives){
    if(stripped.size>=32)break;
    if(restoresDoubleBond(indicatedForm(candidate)?.bare||candidate))return true;
  }
  // A single locant may also be part of a chain or a valid
  // saturated ring. Require recovery of an aromatic system AND
  // the exact loss of H2 per restored pi bond. Do not move oxo
  // groups or change the element inventories of the rings.
  let count=0;
  for(const candidate of implied){
    if(count++>=32)break;
    const alt=opsin.structure(candidate);
    if(!alt.smiles||alt.smiles===smiles)continue;
    const ref=withMol(alt.smiles,ringInventory);
    if(ref?.key===g.key&&ref.aromatic>g.aromatic&&ref.pi>g.pi&&
        ref.h+2*(ref.pi-g.pi)===g.h)return true;
  }
  return false;
}

// For an unnumbered N-oxide, test the *same* named parent with
// numbered sites. Pyrazine has one possible monooxide, whereas
// 2-methylpyrazine has two. Do not accept the parser's first hit in
// the latter case. Only a change between N+–O− placements counts.
async function differentOxideSites(name,smiles,opsin){
  const tail=/(?: |-)(?:N-)?oxide(?=$|\s)/i.exec(locantSpelling(name));
  if(!tail||name.length>512||!/[Nn]/.test(smiles)||
      (!/[Nn].*[Nn]/.test(smiles)&&!/(?:thiol|selenol|tellurol)$/i.test(tail.input.slice(0,tail.index))))return false;
  const base=tail.input.slice(0,tail.index),rest=tail.input.slice(tail.index+tail[0].length);
  // 'nitrile oxide' without an element locant names C≡N⁺–O⁻
  // (CCS §6.5.9.3). An unqualified N-oxide of a molecule with
  // both ring N and a nitrogen suffix may denote a different atom.
  // A numbered oxide is already explicit. For all other endings,
  // test the graph rather than a list of permitted parent suffixes.
  // In particular the locants of carboxylic acids, esters and
  // aldehydes are not locants of their ring nitrogen oxides.
  if(/(?:^|[-\s,])\d+[a-z]?'*$/i.test(base)||
      (/nitrile$/i.test(base)&&!/^[- ]N-/i.test(tail[0])))return false;
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return false;
  const {withMol}=await import('./rdkit.js');
  const snapshot=m=>{
    const g=JSON.parse(m.get_json()).molecules[0];
    const oxide=g.bonds.some(({atoms:[i,j],bo=1})=>bo===1&&[i,j].some(a=>{
      const n=g.atoms[a],o=g.atoms[a===i?j:i];
      return n.z===7&&n.chg===1&&o.z===8&&o.chg===-1;
    }));
    return oxide?{key:m.get_smiles(),size:g.atoms.length}:null;
  };
  // A bare 'thiol oxide' may instead have been attached to sulfur.
  // Require a position when an N-oxide of that parent is also possible.
  const ref=withMol(smiles,m=>snapshot(m)||(/(?:thiol|selenol|tellurol)$/i.test(base)?
    {key:m.get_smiles(),size:JSON.parse(m.get_json()).molecules[0].atoms.length}:null));
  if(!ref)return false;
  const primes=base.includes("''")?['',"'","''"]:base.includes("'")?['',"'"]:[''];
  for(const suffix of primes)for(let i=1;i<=Math.min(16,ref.size-1);i++){
    const alt=opsin.structure(base+' '+i+suffix+'-oxide'+rest);
    if(alt.status!=='SUCCESS'||!alt.smiles||alt.smiles===smiles)continue;
    const other=withMol(alt.smiles,snapshot);
    if(other&&ref.size===other.size&&ref.key!==other.key)return true;
  }
  return false;
}

// Added H follows the locant of a suffix, e.g. pyridin-1(4H)-yl.
// If both the suffix and the H claim the same position in a
// conjugated system, a parser may reduce an extra double bond.
// Keep both positions local to their own parent. Never insert a
// comparison molecule.
const addedHydrogen=/-(\d+[a-z]?)\((\d+[a-z]?)H\)-(?=[a-z])/gi;
const hydrogenCounts={di:2,tetra:4,hexa:6,octa:8,deca:10,dodeca:12,tetradeca:14,hexadeca:16,octadeca:18,icosa:20};
const hydroLocants=/\b(\d+[a-z]?'*(?:,\d+[a-z]?'*){1,19})(?:-|\s*)(di|tetra|hexa|octa|deca|dodeca|tetradeca|hexadeca|octadeca|icosa)hydro(?!x)/gi;
// Locants of a hydrogenated substituent apply to each copy of
// that substituent, e.g. bis(4,5-dihydrothiophen-2-yl)germane.
// Multipliers on closed siblings do not affect the current branch.
function hydroCopies(word,at){
  const stack=[1];
  for(let i=0;i<at;i++){
    if('([{'.includes(word[i])){
      const left=word.slice(0,i).toLowerCase().replace(/-$/,'');
      let n=left.endsWith('spirobi')?2:left.endsWith('spiroter')?3:1;
      for(let k=multipliers.length-1;k>1&&n===1;k--){
        const complex=k===2?'bis':k===3?'tris':multipliers[k]+'kis';
        if(left.endsWith(complex)||left.endsWith(multipliers[k])){n=k;break;}
      }
      stack.push(stack.at(-1)*n);
    }else if(')]}'.includes(word[i])&&stack.length>1)stack.pop();
  }
  return stack.at(-1);
}
async function extraHydrogenation(name,smiles,opsin){
  if(!/\d/.test(smiles)||name.length>512||!/(?:\d[a-z]?[Hh]\)|hydro(?!x))/i.test(name))return false;
  const word=locantSpelling(name),probes=new Set();
  // Control for shifted double bonds. The H position can move,
  // but a different H count on the very same graph is a conflict.
  for(const m of word.matchAll(addedHydrogen)){
    const [,site,h]=m;
    if(!/^\d+$/.test(h))continue;
    const p=m.index+site.length+2;
    // An ordinary substituent on a carbon that already bears H
    // needs no extra saturation. Keep the suffix and its locant.
    probes.add(word.slice(0,p-1)+word.slice(p+h.length+2));
    if(site===h&&/(?:pyridin|quinolin|quinazolin|quinoxalin|cinnolin|phthalazin|acridin|phenanthridin|phenanthrolin|pyridazin|pyrimidin|pyrazin|naphthyridin|phenazin|pteridin|[a-z]+azol|[a-z]+azin)e?$/i.test(word.slice(0,m.index)))return true;
    for(const other of [+h+1,+h-1,1,2,3,4,5,6]){
      if(other<1||other===+h||other===+site)continue;
      probes.add(word.slice(0,p)+other+word.slice(p+h.length));
    }
  }
  const additions=[...word.matchAll(hydroLocants)];
  const compare=!!additions.length&&!probes.size;
  for(const m of additions){
    const locs=m[1].split(',').map(Number);
    if(locs.length!==hydrogenCounts[m[2].toLowerCase()])return true;
    if(!locs.every(Number.isInteger))continue;
    for(let i=0;i<locs.length;i++){
      const n=locs[i];
      for(const other of new Set([n+1,n-1,n+2,n-2,1,2])){
        if(other<1||locs.includes(other))continue;
        const alt=locs.slice();alt[i]=other;alt.sort((a,b)=>a-b);
        probes.add(word.slice(0,m.index)+alt.join(',')+word.slice(m.index+m[1].length));
      }
    }
  }
  if(!compare&&!probes.size)return false;
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return false;
  const {withMol}=await import('./rdkit.js');
  const snapshot=m=>{
    const info=ringInventory(m);
    if(!info)return null;
    const g=JSON.parse(m.get_json()).molecules[0];
    // The prefix-free form is an independent H-count control only
    // for a fully unsaturated skeleton. A lactam, for example, can
    // keep the same C=O and ring H count without its hydro prefix.
    const rd=g.extensions.find(x=>x.name==='rdkitRepresentation');
    const conjugated=new Set(g.bonds.filter(b=>b.bo===2).flatMap(b=>b.atoms));
    info.full=!info.geminal&&!info.junction&&!info.substitutedN&&
      rd.atomRings.flat().every(i=>{
        const a=g.atoms[i],z=a.z??6;
        const validCharge=!a.chg||(a.chg===1&&z===7&&rd.aromaticAtoms?.includes(i));
        return validCharge&&!a.nRad&&([6,7].includes(z)?conjugated.has(i):[8,16,34,52].includes(z));
      })&&!info.hasExocyclic;
    // Compare bonds without their orders, retaining all atom
    // identities, isotope labels, formal charges and radical sites.
    info.key+=JSON.stringify([g.atoms.map(a=>[a.z??6,a.chg||0,a.nRad||0,a.isotope||0]),
      g.bonds.map(b=>[...b.atoms].sort((a,b)=>a-b).join(',')).sort()]);
    return info;
  };
  const ref=withMol(smiles,snapshot);
  if(!ref)return false;
  if(compare){
    // Changing a locant can put it on an ether oxygen, silently
    // discarding part of a prefix such as hexahydro. First compare
    // the same numbered skeleton without that prefix. A correct
    // increase by n H must not be discarded in favour of such a probe.
    let n=0,parent=word;
    for(const add of additions.reverse()){
      n+=add[1].split(',').length*hydroCopies(word,add.index);
      parent=parent.slice(0,add.index)+parent.slice(add.index+add[0].length).replace(/^[- ]/,'');
    }
    const control=opsin.structure(parent);
    const base=control.smiles&&withMol(control.smiles,snapshot);
    if(base?.key===ref.key){
      // A saturated side ring cannot justify reducing more bonds
      // than requested. The reverse is not true for lactams, etc.,
      // whose prefix-free form may itself have added H (§4.1.2).
      if(ref.h>base.h+n&&ref.h-base.h===2*(base.pi-ref.pi))return true;
      if(base.full&&control.status==='SUCCESS')return ref.h!==base.h+n||ref.pi!==base.pi-n/2;
    }
  }
  let i=0;
  for(const test of probes){
    if(++i>16)break;
    const alt=opsin.structure(test);
    if(alt.status!=='SUCCESS'||!alt.smiles||alt.smiles===smiles)continue;
    const other=withMol(alt.smiles,snapshot);
    if(other?.key===ref.key&&other.pi>ref.pi&&ref.h-other.h===2*(other.pi-ref.pi))return true;
  }
  return false;
}

// A locant can consume a pyridine-like nitrogen's pi valence even
// without any repeated position. OPSIN may silently add two hydrogens
// (e.g. 1-methylpyridine, or 3-methyloxazole N-oxide). Count the
// aromatic N rings required by the name in their own bracket scopes.
// A hydrogenated side chain does not reduce the parent or vice versa.
function azaRingDemand(name){
  const stack=[''],parts=[];
  // Keep a marker at the root to which added H actually belongs.
  // An added H on a side chain cannot exempt an aromatic parent.
  // In a multiplied suffix the added H follows the whole list,
  // e.g. benzimidazole-1,3(2H)-dicarboxylate. Preserve its scope.
  const check=locantSpelling(name.toLowerCase()).replace(
    /-(?:\d+[a-z]?'*,)*\d+[a-z]?'*\(\d+[a-z]?'*h\)-(?=[a-z])/g,'~');
  // Hydrogenation on a spiro parent applies to the bracket that
  // identifies its component rings, not to a substituent outside it.
  const hydro=/(?:di|tri|tetra|penta|hexa|hepta|octa|nona|deca)hydro(?!x)/;
  for(const c of check){
    if('([{'.includes(c)){
      const prefix=stack[stack.length-1];
      // The saturated spiro atom belongs to both named components.
      // Its indicated H can occur before the bracket, as in
      // 10H-spiro[acridine-9,9'-thioxanthene]. Do not transfer
      // this exception to substituents in their own scopes.
      const spiro=c==='['&&/spiro(?:bi|ter)?$/.test(prefix)&&
        (hydro.test(prefix)||/\d+[a-z]?'*h-(?:\d+[a-z]?'*,\d+[a-z]?'*-)?spiro(?:bi|ter)?$/.test(prefix));
      stack.push(spiro?'dihydro-':'');
    }
    else if(')]}'.includes(c)){
      if(stack.length===1)return null;
      parts.push(stack.pop());
      stack[stack.length-1]+='*';
    }else stack[stack.length-1]+=c;
  }
  if(stack.length!==1)return null;
  parts.push(stack[0]);
  const demand=[0,0];
  for(const scope of parts){
    // Explicit hydro prefixes, exocyclic multiple bonds and reduced
    // retained parents can change aromaticity. Do not count those.
    if(hydro.test(scope)||/(?:oxo|thioxo|imino|ylidene)/.test(scope))continue;
    for(const [i,roots] of [
      /(?:oxazol|thiazol|selenazol|tellurazol|imidazol|pyrazol|indazol|(?:di|tri|tetr|pent)azol)(?=$|[^a-z]|e|yl|ium)/g,
      /(?:pyridin|pyridyl|quinolin|quinoxalin|quinazolin|cinnolin|phthalazin|naphthyridin|pyrimidin|pyridazin|pyrazin|acridin|phenazin|phenanthridin|phenanthrolin|pteridin|(?:tri|tetr|pent|hex)azin)(?=$|[^a-z]|e|yl|ium)/g
    ].entries()){
      for(const m of scope.matchAll(roots)){
        if(/^e?~/.test(scope.slice(m.index+m[0].length)))continue;
        // A 9,10 bridge with indicated H closes across the central
        // acridine ring. The bridgehead N is saturated by design.
        if(m[0]==='acridin'&&/(?:9h-9,10-(?:epi[a-z]+|ethano|etheno|propano)|9,10-(?:epi[a-z]+|ethano|etheno|propano)-9h-)$/.test(scope.slice(0,m.index)))continue;
        const n=/^(?:naphthyridin|phenanthrolin|pteridin)$/.test(m[0])?2:1;
        demand[i]+=n*(scope.slice(0,m.index).endsWith('bi')?2:1);
      }
    }
  }
  return demand.some(Boolean)?demand:null;
}

async function reducedHeteroRing(name,smiles){
  if(!/\d/.test(smiles))return false;
  const chalcogen=/(?:S(?!i)|Te)/.test(smiles)&&!/(?:λ|lambda)/i.test(name);
  const demand=/[Nn]/.test(smiles)&&/(?:az|idin|idyl|olin|xalin)/i.test(name)&&azaRingDemand(name);
  if(!demand&&!chalcogen)return false;
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return false;
  const {withMol}=await import('./rdkit.js');
  return withMol(smiles,m=>{
    const g=JSON.parse(m.get_json()).molecules[0];
    const rd=g.extensions.find(x=>x.name==='rdkitRepresentation');
    const aromatic=new Set(rd?.aromaticAtoms),found=[0,0],saturated=[false,false];
    const neighbours=g.atoms.map(()=>[]);
    for(const b of g.bonds)for(const i of b.atoms)neighbours[i].push(b.bo??1);
    for(const ring of rd?.atomRings||[]){
      // At a neutral ring chalcogen a third single bond can cause
      // silent addition of S-H, Se-H or Te-H. Exocyclic oxides have
      // two ring bonds and no such H. An explicit lambda descriptor
      // is handled by the separate bonding-number checks.
      if(chalcogen&&ring.some(i=>{
        const a=g.atoms[i];
        return [16,34,52].includes(a.z)&&!a.chg&&(
          a.impHs&&(neighbours[i].length>=3||a.nRad)||
          neighbours[i].length===4&&neighbours[i].every(b=>b===1));
      }))return true;
      const k=ring.length-5;
      if(!demand||!demand[k]||!ring.some(i=>g.atoms[i].z===7))continue;
      if(ring.every(i=>aromatic.has(i))){found[k]++;continue;}
      // A pyridone or cyclic imide (e.g. an NDI tetrone) can have
      // a non-aromatic amide N. Its exocyclic C=X bonds belong
      // to the ring itself, unlike the carbonyl of a side chain.
      // A C=N bond shared with an adjoining aromatic ring is not
      // exocyclic (e.g. the second ring in a naphthyridine).
      if(g.bonds.some(({atoms:[i,j],bo})=>bo===2&&[i,j].some(a=>{
        const b=a===i?j:i;
        return ring.includes(a)&&!ring.includes(b)&&!aromatic.has(b)&&(g.atoms[a].z??6)===6&&
          [7,8,16,34,52].includes(g.atoms[b].z);
      })))continue;
      // A neutral tertiary N or four-coordinate N+ (including its
      // oxide) has no remaining pi valence. A pyrrolic N substituted
      // at H and a pyridinium cation retain their aromatic rings.
      if(ring.some(i=>{
        const a=g.atoms[i];
        return a.z===7&&!aromatic.has(i)&&neighbours[i].every(b=>b===1)&&
          neighbours[i].length+(a.nRad||0)===3+(a.chg||0);
      }))saturated[k]=true;
    }
    return !!demand&&demand.some((n,k)=>saturated[k]&&found[k]<n);
  });
}

// OPSIN can silently hydrogenate the parent at an occupied locant.
// For example, 1,1-dichlorobenzene may be returned as a cyclohexadiene.
// A repeated number in a branch or on a reduced ring is legitimate.
function suspectAromaticSites(name){
  const s=locantSpelling(name.toLowerCase());
  if(!/\d/.test(s)||!/(?:benzene|biphenyl|toluene|phenol|aniline|benzoic acid|benzoate|benzaldehyde|benzonitrile|pyridine|pyrimidine|pyridazine|pyrazine|naphthalene|quinoline|anthracene|phenanthrene|thiophene|furan)$/.test(s))return false;
  let level=0,outer='';
  for(const c of s){
    if('([{'.includes(c)){level++;outer+='*';}
    if(!level){
      // Alcohol and acid locants of an ester have independent scopes.
      if(/\s/.test(c)&&!outer.endsWith('benzoic'))outer='';
      else outer+=c;
    }
    if(')]}'.includes(c))level--;
  }
  if(level||/hydro(?!xy)|\d+[a-z]?h-|(?:ylidene|oxo|thioxo|imino)/.test(outer))return false;
  const occupied=new Set(/(?:phenol|toluene|aniline|benzoic acid|benzoate|benzaldehyde|benzonitrile)$/.test(s)?['1']:[]);
  for(const item of outer.matchAll(/(?:^|[-, ])(\d+'*)(?=[,-])/g)){
    if(occupied.has(item[1]))return true;
    occupied.add(item[1]);
  }
  return false;
}

async function reducedAromaticParent(smiles){
  const {ensureStereo}=await import('./stereo-build.js');
  if(!await ensureStereo())return false;
  const {withMol}=await import('./rdkit.js');
  return withMol(smiles,m=>{
    const g=JSON.parse(m.get_json()).molecules[0];
    const rings=g.extensions.find(x=>x.name==='rdkitRepresentation');
    const aromatic=new Set(rings?.aromaticAtoms);
    const degree=g.atoms.map(()=>0);
    for(const b of g.bonds)for(const atom of b.atoms)degree[atom]++;
    return rings?.atomRings?.some(r=>r.length>=5&&r.length<=6&&
      r.some(i=>!aromatic.has(i)&&degree[i]===4&&(g.atoms[i].z??6)===6)&&
      g.bonds.some(b=>b.bo===2&&b.atoms.every(i=>r.includes(i))));
  });
}

// Table 8-1, §8.5.1.1 and IUPAC 3AA-3 / 3AA-4.4. Specifying one
// centre on a retained parent selects its entire enantiomer, not a
// single-site inversion. The latter changes threonine into its allo form.
async function freeAminoAcid(name,modified=null){
  if(name.length>96||!/(?:酸|酰胺|ine|acid|tryptophan)\s*$/i.test(name))return;
  // Resolve typography before falling back to a systematic reader. All
  // descriptors apply to the same parent, even in two sets of brackets.
  // An optical rotation sign does not encode R/S. Do not let it
  // mask a locant or alter the relative configuration of the parent.
  let rotation=0;
  const word=locantSpelling(name.trim())
    .replace(/\(\s*[+-]\s*\)[ -]*/g,()=>{rotation++;return '';})
    .replace(/\[([^\[\]]+)\]|\{([^{}]+)\}/g,(_,a,b)=>'('+(a||b)+')')
    .replace(/^\((rac|rel|abs)\)-?/i,'$1-')
    .replace(/^((?:rac-|rel-|abs-)?)\((D,?L|D|L|ξ)\)-?/i,'$1$2-')
    .replace(/^(D[,/-]L|DL|D|L|rac|rel|abs|ξ)\s+/i,'$1-')
    .replace(/^d[,/-]l-/i,'DL-')
    .replace(/^([DL])-(\([^()]+\))-?/i,'$2-$1-');
  const m=/^(?:(rac|rel|abs)-)?(?:(\([^()]+\)(?:[-, ]*\([^()]+\))*)[ -]*|((?:\d+|α|β)?[RS]{1,2}(?:,(?:\d+|α|β)?[RS]{1,2})*)-)?(?:(DL|D|L|ξ)-)?((?:allo-)?[a-z]+(?: acid)?|[\p{Script=Han}]+)$/iu.exec(word);
  if(!m)return;
  const {freeAminoParent}=await import('./naming-biochemical.js');
  const pair=modified||freeAminoParent(m[5]);
  if(!pair)return;
  const fail={smiles:'',code:'locants',chinese:/\p{Script=Han}/u.test(name),rest:name};
  const ok=smiles=>({smiles,source:'biochemical',ambiguous:false});
  const sites=chiralAtoms(pair.L), series=m[4]?.toUpperCase();
  const group=m[1]?.toLowerCase();
  const token=(m[2]?.slice(1,-1).replace(/\)[-, ]*\(/g,',')||m[3]||'')
    .replace(/([RS])\s+(?=[αβ\d])/gi,'$1,').replace(/\s/g,'')
    .replace(/α/gi,'2').replace(/β/gi,'3').toUpperCase();
  // Isotopes and substituent prefixes belong to their dedicated readers.
  if(m[2]&&!/^[\dLRSD/,*-]+$/.test(token))return;
  if(!sites.length)return series||group||token||rotation?fail:ok(pair.L);
  let selected=pair[series];
  let rac=series==='DL'||group==='rac', relative=group==='rel';
  if(token){
    if(/^(?:DL|RS|SR|R\/S|S\/R)$/.test(token)){
      if(series||group||(sites.length>1&&token!=='DL'))return fail;
      rac=true;
    }else{
      const stated=token.replace(/([RS])\/(?=[SR])/g,'$1').split(/[,-]/);
      if(stated.every(t=>/^\d+(?:RS|SR)$/.test(t))){
        if(series||(group&&group!=='rac'))return fail;
        rac=true;
        for(let i=0;i<stated.length;i++)stated[i]=stated[i].slice(0,-1);
      }else if(stated.every(t=>/^\d*[RS]\*$/.test(t))){
        if(series||(group&&group!=='rel'))return fail;
        relative=true;
        for(let i=0;i<stated.length;i++)stated[i]=stated[i].slice(0,-1);
      }
      if(!stated.every(t=>/^\d*[RS]$/.test(t))||sites.length>1&&stated.some(t=>t.length===1))return fail;
      const {ensureStereo}=await import('./stereo-build.js');
      const {stereoTags}=await import('./rdkit.js');
      const tags=await ensureStereo()&&stereoTags(pair.L);
      if(!tags||tags.atoms.length!==sites.length)return fail;
      const seen=new Set();
      for(const t of stated){
        const index=Number(t.slice(0,-1)||'2')-2;
        if(!sites[index]||seen.has(index))return fail;
        seen.add(index);
        const label=tags.atoms.find(([n])=>n===sites[index])?.[1];
        if(label!=='(R)'&&label!=='(S)')return fail;
        const candidate=label[1]===t.at(-1)?pair.L:pair.D;
        if(selected&&selected!==candidate)return fail;
        selected=candidate;
      }
    }
  }
  if(series==='Ξ'&&(group||token)||series==='DL'&&group&&group!=='rac')return fail;
  if(rotation&&(rotation>1||!selected||rac||relative))return fail;
  if(rac)return ok(racemicGroup((selected||pair.L)+' |r|'));
  if(group==='abs'&&!selected)return fail;
  if(selected&&!relative)return ok(selected);
  if(sites.length>1||relative)return ok((selected||pair.L)+' |o1:'+sites.join(',')+'|');
  return ok(pair.L.replace('[C@@H]','C'));
}

async function readCore(name,read,expected=name){
  // Give OPSIN the two explicit N locants for symmetric dialkyl esters.
  // The ester suffix otherwise competes with formation of the N=N bond.
  name=name.replace(/^(di(?:meth|eth|prop|but|pent|hex|hept|oct|non|dec)yl )diazenedicarboxylate$/i,'$1diazene-1,2-dicarboxylate');
  const amino=await freeAminoAcid(name);
  if(amino)return amino;
  if(name.length<=512&&/[λδ]/.test(name)&&!/\p{Script=Han}/u.test(name)){
    const {bondingRing}=await import('./naming-bonding-r22.js');
    const smiles=bondingRing(name.trim());
    if(smiles!==null)return smiles?{smiles,source:'bonding',ambiguous:false}:{smiles:'',code:'locants',rest:name};
  }
  if(/(?:蕃|冠-|杯\[|柱\[|crown-|calix\[|pillar\[|benzenacyclo)/i.test(name)){
    const {phaneStructure}=await import('./naming-phanes.js');
    const smiles=phaneStructure(name);
    if(smiles)return {smiles,source:'phane',ambiguous:false};
  }
  if((name.includes('合')||/\((?:0|I|II|III|IV)\)\s*[)\]}]?\s*$/i.test(name))&&name.length<=512){
    const {coordinationStructure,explicitCoordinationName}=await import('./naming-coordination.js');
    const text=name.trim(),result=coordinationStructure(text);
    if(result)return result;
    if(/(?:fluorido|chlorido|bromido|iodido|[氟氯溴碘]合)/i.test(text)){
      const {readHalometalate}=await import('./naming-halometalates.js');
      const smiles=readHalometalate(text);
      if(smiles)return {smiles,source:'halometalate',ambiguous:false,chinese:text.includes('合')};
    }
    if(explicitCoordinationName(text))return {smiles:'',rest:text};
  }
  if(/\d+[a-z][⁰¹²³⁴⁵⁶⁷⁸⁹]|\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]+(?:[RS]|,|-)/.test(name)&&
      !/\[(?:\d+\.){2,}\d+[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(name)) {
    // OPSIN indexes retained parents with the older interior letters.
    // Never flatten 3a¹ to 3a1 or infer a mapping from a different ring.
    const {readerFusionLocants}=await import('./naming-fusion.js');
    const entry=readerFusionLocants(name),mapped=entry?.word;
    if(!mapped||mapped===name)return {smiles:'',rest:name};
    if(entry.confirm){
      // The suffix's parent, and not an enclosing branch, must carry
      // the interior atom. Check its original modern number on re-entry.
      const {ensureStereo,hasNumberedName}=await import('./stereo-build.js');
      const candidate=await readCore(mapped,read,name);
      if(!candidate.smiles||candidate.ambiguous||!await ensureStereo()||
        !await hasNumberedName(candidate.smiles,name))return {smiles:'',rest:name};
      return candidate;
    }
    name=mapped;
  }
  if(name.length<=512&&/\d+[a-z]?,\d+[a-z]?-\((?:[a-z]+(?:methano|ethano)|[甲氧硫亚氨]+[甲乙]叉基)\)/.test(name)){
    const {readCompositeBridge}=await import('./read-bridges.js');
    const ops=await loadOpsin(read);
    const smiles=await readCompositeBridge(name.trim(),s=>ops.structure(s),expected.trim());
    if(smiles)return {smiles,source:'bridge',ambiguous:false};
  }
  const natural=naturalStructure(name);
  if(natural)return {smiles:natural,source:'biochemical',ambiguous:false};
  if(/苄基四氢异喹啉|小檗烷|阿朴菲烷|benzyltetrahydroisoquinolin|berbin|aporphin/i.test(name)){
    const {alkaloidStructure}=await import('./naming-alkaloids.js');
    const s=alkaloidStructure(name);
    if(s)return {smiles:s,source:'biochemical',ambiguous:false};
  }
  if(name.length<=320&&/薄荷|蒎|莰|葑|蒈|苎|金合欢|没药|榄|葎草|苦味毒|绿苔|石竹|花柏|植|烟草|(?:p-menth|pin|born|fench|car|thuj|farnes|bisabol|elem|humul|picrotox|pinguis|caryophyll|chamigr|phyt|cembr)(?:an|a?[-‐‑–−]\d)/i.test(name)){
    const {parseTerpene}=await import('./naming-terpenes.js');
    const spec=parseTerpene(name);
    if(spec){
      const {buildStereo}=await import('./stereo-build.js');
      const s=await buildStereo(spec);
      return s?{smiles:s,source:'biochemical',ambiguous:false}:{smiles:'',rest:name};
    }
  }
  if (/\p{Script=Han}/u.test(name)) {
    const {readChinese}=await import('./name-zh.js');
    return readChinese(name,english=>/\(hydroxyphosphoryl\)/i.test(english)?
      {smiles:'',ambiguous:true,rest:english}:readCore(english,read,name));
  }
  if(/estr|androst|pregn|chol|ergost|stigmast|sitosterol|cortis|testosterone|progesterone|prednis/i.test(name)){
    const {steroidStructure}=await import('./naming-steroids.js');
    const s=steroidStructure(name);
    if(s)return {smiles:s,source:'biochemical',ambiguous:false};
  }
  if(/\bion\s*$/i.test(name)){
    const {discreteSpecies}=await import('./naming-inorganic.js');
    const word=name.trim().toLowerCase().replace(/\s+ion$/,'');
    const candidates=discreteSpecies.filter(x=>x.charge && x.en.toLowerCase()===word);
    if(candidates.length===1)return {smiles:candidates[0].smiles,source:'inorganic',ambiguous:false};
  }
  if(name.length<300 && name.includes('cyclohex') && /^\(\(?1[RrSs],2[RrSs],3[RrSs],/.test(name)){
    const {readCyclitol}=await import('./name-cyclitols.js');
    const resolved=await readCyclitol(name);
    if(resolved)return resolved;
  }
  const opsin = await loadOpsin(read);
  // In the second spiro component the double bond sites are bracketed
  // (CCS p.109, IUPAC P-24.5). Scope them to that ring for OPSIN.
  if(/spiro\[/i.test(name))name=name.replace(/(-\d+[a-z]?,\d+[a-z]?['′]-cyclo(?:prop|but|pent|hex|hept|oct|non|dec)a?)\[(\d+(?:,\d+){0,3})\]((?:di|tri|tetra)?ene?\])/gi,'$1-$2-$3');
  // OPSIN may attach an unlocanted amino group to the acid O
  // when the parent is fully deuterated. Keep the old glycine-d5
  // spelling usable alongside the explicit 2-amino spelling.
  const word=name.trim().replace(/hydrohydroxyphosphoryl/gi,'hydroxyphosphinoyl').replace(/^(\((?:[²³]|[23])H[₂2]\)amino\((?:[²³]|[23])H[₃3]\)acetic acid)$/i,'2-$1');
  // OPSIN accepts the isotope after a bridge prefix. Keep the numbering
  // of the complete bridged parent, including the carbon on the bridge.
  // The two sets of fusion sites distinguish a repeated locanted
  // component from a multiplier on the substituents of that component.
  // On an onium parent or a hydroxy substituent, (2H) denotes a
  // single D. Some parent names and their salts require an explicit
  // count in OPSIN. Keep indicated hydrogen on ring parents intact.
  // A fully deuterated/tritiated tert-butyl group has three
  // identical methyl groups. Expand only a complete nine-H label.
  // A pyrrole has exactly five substitutable H atoms, including
  // N–H. The five identical groups occupy every site. With fewer
  // groups the placement can be ambiguous, so never fill a subset.
  const full=word.length<=512&&/^penta/i.test(word)&&matchingPrefix(word);
  const located=full&&full.count===5&&/^pyrrole(?:\s|$)/i.test(full.parent)?
    '1,2,3,4,5-'+word:word;
  const opsinWord=located.replace(/\(([23²³])H[9₉]\)-?tert-butyl(?=[^a-z]|$)/gi,(_,mass)=>
    '{tris[('+(mass==='²'?'2':mass==='³'?'3':mass)+'H3)methyl]methyl}')
    .replace(/\(([23²³])H\)(?=(?:aminium|[a-z]+(?:onium|anium)|hydroxy|sulfanyl|selanyl|tellanyl)(?![a-z]))/ig,(_,mass)=>'('+(mass==='²'?'2':mass==='³'?'3':mass)+'H1)')
    .replace(/(bis|tris|tetrakis)\((\[[\d,]+\][a-z]+o)\)(?=\[[\da-z′',:-]+:[\da-z′',:-]+\])/g,'$1$2').replace(/^(?:(\d+,\d+-dihydro))?(\(\d+[a-z]?-[0-9⁰¹²³⁴⁵⁶⁷⁸⁹]{1,3}C\))-(\d+,\d+-(?:methano|ethano|propano))(naphthalene|anthracene)$/i,
    (_,hydrogen,isotope,bridge,parent)=>(hydrogen?hydrogen+'-':'')+bridge+isotope+parent);
  if(/\](?:benz(?:odi)?)?azepine(?:-|$)/.test(opsinWord)){
    const {readerOuterLocants}=await import('./naming-fusion.js');
    const alt=readerOuterLocants(opsinWord);
    if(alt){
      const candidate=opsin.structure(alt);
      const {ensureStereo,hasNumberedName}=await import('./stereo-build.js');
      if(candidate.status==='SUCCESS'&&candidate.smiles&&await ensureStereo()&&
          await hasNumberedName(candidate.smiles,expected.trim()))
        return {smiles:candidate.smiles,ambiguous:false};
      return {smiles:'',rest:name};
    }
  }
  const fusion=fusionSites(opsinWord);
  if(fusion==='invalid')return {smiles:'',code:'locants',rest:name};
  // CCS 2017 pp. 222–224. The book also places "acid" outside
  // the parentheses. Without a hydrogen locant the bracketed forms
  // describe both tautomers. Do not pick an arbitrary attachment.
  // With a numbered parent, a leading di-/trithio can consume
  // the parent's attachment locant. Put the same replacements into
  // the infix, keeping O- or S- exactly as specified (Table 6-9).
  const acidWord=opsinWord.replace(/bis\(((?:di)?thioic)\) acid$/i,'bis($1 acid)')
    .replace(/-(\d+)-dithio(sulf|selen|tellur)inic acid$/i,'-$1-$2inodithioic acid')
    .replace(/-(\d+)-dithio(sulf|selen|tellur)onic ([SO])-acid$/i,'-$1-$2onodithioic $3-acid')
    .replace(/-(\d+)-trithio(sulf|selen|tellur)onic acid$/i,'-$1-$2onotrithioic acid');
  if(/(?:(?:ane|ene|yne|carbo)(?:thio|seleno|telluro|selenothio|tellurothio|telluroseleno)ic acid|(?:ane|ene|yne|carbo)di(?:thio|seleno|telluro)ic (?:S|O|Se|Te)-acid|(?:thio|seleno|telluro)benzoic acid|bis\(thioic acid\))$/i.test(acidWord)||
      /(?:(?:sulf|selen|tellur)(?:inothio|ono(?:di)?thio|onimidothio|onothioimid)ic|(?<!di|tri)thio(?:sulf|selen|tellur)(?:in|on|onimid)ic|dithio(?:sulf|selen|tellur)onic) acid$/i.test(acidWord)||
      /(?:^|[^a-z])(?:\d+-)?(?:thio|seleno|telluro)(?:meth|eth|prop|but|pent|hex|hept|oct|non|dec)anoic acid$/i.test(acidWord)||
      /(?:^|[^a-z])thiocarboxy(?:\)|\]|-|[a-z])/i.test(acidWord))
    return {smiles:'',code:'locants',rest:name};
  const pair=/bis\(thioic ([SO])-acid\)$/i.exec(acidWord);
  let r = opsin.structure(pair?acidWord.slice(0,-pair[0].length)+'bis(dithioic acid)':acidWord);
  let checkAlias=false;
  if(pair){
    // OPSIN binds a single H locant to just one end of the parent.
    // Use both equivalent dithio ends as anchors, and confirm the
    // complete rebuilt name (including other substituents) below.
    const ends=/\(=S\)S(?=\)|$)/g;
    if(r.status!=='SUCCESS'||r.smiles?.match(ends)?.length!==2)return {smiles:'',code:'locants',rest:name};
    r={...r,smiles:r.smiles.replace(ends,pair[1].toUpperCase()==='S'?'(=O)S':'(=S)O')};
    checkAlias=true;
  }
  // OPSIN can group the oxazole heteroatom locants with an adjacent
  // multiplier. Try the unambiguous short root with the same fusion
  // descriptors. Accept it only if numbering reconstructs the full name.
  if(!r.smiles && /\[1,[23]\]oxazolo\[[\d′',:a-z-]+\]dipyrido\[/i.test(opsinWord)){
    const alt=opsinWord.replace(/\[1,([23])\]oxazolo(?=\[)/gi,(_,n)=>n==='2'?'isoxazolo':'oxazolo');
    r=opsin.structure(alt);
    checkAlias=true;
  }
  if (r.smiles) {
    if(await reducedHeteroRing(opsinWord,r.smiles))
      return {smiles:'',code:'locants',bonding:true,rest:name};
    if(await extraHydrogenation(opsinWord,r.smiles,opsin)||
        await differentOxideSites(opsinWord,r.smiles,opsin)||
        (suspectAromaticSites(word)&&await reducedAromaticParent(r.smiles))||
        await reducesIndicatedParent(opsinWord,r.smiles,opsin)||await exceedsRingHydrogens(word,r.smiles,opsin))
      return {smiles:'',code:'locants',rest:name};
    let smiles=await ringRelative(opsinWord,racemicGroup(r.smiles),opsin);
    // Recheck the old N-carbamate spelling against the complete
    // numbered graph before counting sites on an isolated acid.
    if(smiles&&/\[\d*N@@?\]/.test(smiles)&&/aziridin/i.test(word)&&/[RS][,)]/.test(word)){
      const {checkedAziridine}=await import('./stereo-build.js');
      smiles=r.status==='SUCCESS'&&await checkedAziridine(opsinWord,smiles,alt=>opsin.structure(alt));
      if(!smiles)return {smiles:'',code:'locants',rest:name};
    }else if(await ambiguousCentre(opsinWord,smiles,opsin)){
      // A nested ligand or a ylidene group may have its own descriptor
      // and multiple stereogenic sites beyond it. If the isolated part
      // cannot disambiguate them, require exact agreement with the
      // independently numbered drawing, including all bracket levels.
      const scoped=/[\s[({]\((?:\d+[a-z]?[′']*)?[RSEZ](?:[,)]|\s)/i.test(opsinWord);
      const {ensureStereo,hasNumberedName}=await import('./stereo-build.js');
      if(!scoped||r.status!=='SUCCESS'||!await ensureStereo()||!await hasNumberedName(smiles,expected.trim()))
        return {smiles:'',code:'locants',rest:name};
    }
    if (smiles && r.status==='SUCCESS' && /cycloocta\[/i.test(opsinWord)) {
      const {localizeOctagon}=await import('./stereo-build.js');
      smiles=await localizeOctagon(smiles);
    }
    if(smiles&&(fusion==='confirm'||checkAlias)){
      const {ensureStereo,hasNumberedName}=await import('./stereo-build.js');
      if(r.status!=='SUCCESS'||!await ensureStereo()||!await hasNumberedName(smiles,expected.trim()))
        return {smiles:'',code:'locants',rest:name};
    }
    if(smiles&&r.status!=='WARNING'&&/\[\d*(?:P|As|S|Se)@/.test(smiles)&&/[RS]\b/.test(word)){
      const {checkedPyramidalName}=await import('./stereo-build.js');
      smiles=await checkedPyramidalName(opsinWord,smiles,alt=>opsin.structure(alt).smiles);
    }
    if(!smiles)return {smiles:'',ambiguous:true,rest:name};
    if((/^rac-/i.test(opsinWord.trim())&&!smiles.includes('.')&&!await racematePair(smiles))||/^\(?∓/.test(opsinWord.trim()))
      return {smiles:'',code:'locants',rest:name};
    return {smiles,ambiguous:r.status==='WARNING',
      ...(namedMetallocene(name)&&r.smiles.includes('.')?{eta5:true}:{})};
  }
  if(fusion==='confirm'||/Invalid fusion descriptor/i.test(r.message||''))
    return {smiles:'',code:'locants',rest:name};
  if(opsinWord.length<=512&&/(?:-(?:di|tri|tetra)yl \d|thioate$|pentahydroxycyclohexyl\)? phosphate$)/.test(opsinWord)){
    const {readAssignedEster}=await import('./read-esters.js');
    const smiles=await readAssignedEster(opsinWord,expected.trim(),s=>opsin.structure(s));
    if(smiles)return {smiles,ambiguous:false};
  }
  if(opsinWord.endsWith('10H-benzo[b]fluoren-10-one')){
    const {readFluorenone}=await import('./stereo-build.js');
    const smiles=await readFluorenone(opsinWord,expected.trim(),s=>opsin.structure(s));
    if(smiles)return {smiles,ambiguous:false};
  }
  if(/Failed to assign CIP|Could not find atom that: <stereoChemistry/.test(r.message)){
    const {readGeometryStereo,readRingStereo}=await import('./stereo-build.js');
    const parse=s=>opsin.structure(s);
    const smiles=await readGeometryStereo(opsinWord,parse,expected.trim())||
      await readRingStereo(opsinWord,parse,expected.trim());
    if(smiles)return {smiles,ambiguous:false};
    // The word was read, but the specified centre does not exist in
    // this stereoisomer. Keep this a local locant error, not a synonym.
    if(/^Could not find atom that: <stereoChemistry\b[^>]*\btype="RorS"/.test(r.message))
      return {smiles:'',code:'locants',rest:name};
  }
  return { smiles: '', rest: rest(r.message), message: r.message };
}

// The same off the page's thread (start-up takes about half a second). A name
// that takes too long is given up.
export class NameReader {
  constructor() { this.seq = 0; this.waiting = new Map(); this.start(); }

  start() {
    try {
      const worker = new Worker(new URL('./opsin-worker.js', import.meta.url));
      worker.onmessage = ({ data }) => { const done = this.waiting.get(data.id); this.waiting.delete(data.id); done?.(data.result); };
      worker.onerror = (e) => { e.preventDefault?.(); this.stop({ smiles: '', failed: true }); };
      this.worker = worker;
    } catch { this.worker = null; }
  }

  read(name, limit = 15000) {
    if (!this.worker) return readName(name).catch(() => ({ smiles: '', failed: true }));
    const id = ++this.seq;
    return new Promise((resolve) => {
      const timer = setTimeout(() => { this.stop({ smiles: '', failed: true }); this.start(); }, limit);
      this.waiting.set(id, (result) => { clearTimeout(timer); resolve(result); });
      this.worker.postMessage({ id, name });
    });
  }

  stop(answer = { smiles: '', stopped: true }) {
    this.worker?.terminate();
    this.worker = null;
    for (const done of this.waiting.values()) done(answer);
    this.waiting.clear();
  }
}
