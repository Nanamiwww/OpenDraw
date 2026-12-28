// Ring-preserving, connected, induced common subgraphs. Atom and bond
// order, aromaticity, charge and isotope are exact. Stereo is not a query.
// Search the smallest graph by removing terminal units (an entire fused
// ring system is one unit). Exhaustion is reported, never called a maximum.
function orderKey(n,nodes) {
  // Unlabelled H may be replaced at an R site. Explicit hydrogen isotopes
  // travel with their owner, including ¹H. Keep multiplicity and ignore order.
  const labels=n.all.map(b=>nodes[b.to]).filter(a=>a.z===1&&a.iso>0)
    .map(a=>a.iso).sort((a,b)=>a-b);
  return [n.z,n.iso,n.q,n.ar,labels.join(','),Number(n.minRing>0)].join(':');
}
const maxCandidates=7000,maxMatches=96,maxSteps=2000000;

function prepare(g) {
  const heavy=g.nodes.filter(n=>n.z!==1).map(n=>n.index);
  const ring=(i,j)=>g.nodes[i].rings.some(k=>g.nodes[j].rings.includes(k));
  const bond=g.nodes.map(n=>new Map(n.nb.map(b=>[b.to,b.o+(ring(n.index,b.to)?8:0)])));
  const units=[],byIndex=new Map();
  for(const i of heavy)if(!byIndex.has(i)) {
    const group=[i];
    byIndex.set(i,units.length);
    for(const j of group)for(const [k,t] of bond[j])if(t>8 && !byIndex.has(k)){
      byIndex.set(k,units.length);group.push(k);
    }
    units.push(group);
  }
  const neighbours=units.map((group,i)=>new Set(group.flatMap(j=>[...bond[j].keys()].map(k=>byIndex.get(k))).filter(k=>k!==i)));
  return {heavy,units,byIndex,neighbours,bond,code:g.nodes.map(n=>orderKey(n,g.nodes)),nodes:g.nodes};
}

function connected(graph,indices) {
  if(!indices.length)return false;
  const pool=new Set(indices),seen=new Set([indices[0]]);
  for(const i of seen)for(const j of graph.bond[i].keys())if(pool.has(j))seen.add(j);
  return seen.size===indices.length;
}

function embeddings(seed,keys,target,budget,limit) {
  const pool=new Set(keys);
  const options=new Map(),order=[],degree=i=>[...seed.bond[i].keys()].filter(j=>pool.has(j)).length;
  for(const i of keys){
    const req=degree(i);
    const opts=target.heavy.filter(j=>seed.code[i]===target.code[j] && target.bond[j].size>=req &&
      // Do not cut a ring bond in a larger system.
      seed.nodes[i].nb.filter(b=>seed.bond[i].get(b.to)>8).length===
      target.nodes[j].nb.filter(b=>target.bond[j].get(b.to)>8).length);
    if(!opts.length)return [];
    options.set(i,opts);
  }
  const left=new Set(keys);
  while(left.size) {
    let best=null,priority=-Infinity;
    for(const i of left) {
      let joins=0;
      for(const j of seed.bond[i].keys())if(pool.has(j)&&!left.has(j))joins++;
      const p=joins*100000-options.get(i).length*100+degree(i);
      if(p>priority){best=i;priority=p;}
    }
    left.delete(best);order.push(best);
  }
  const used=new Set(),mapped=new Map(),hits=[],unique=new Set();
  function visit(depth){
    if(hits.length>=limit||budget.exhausted)return;
    if(depth===keys.length) {
      const image=keys.map(i=>mapped.get(i));
      // Collapse automorphisms only if the decorated atom positions agree.
      const code=image.map(j=>target.nodes[j].nb.some(b=>!used.has(b.to))?j:'').join(',');
      if(!unique.has(code)){unique.add(code);hits.push(image);}
      return;
    }
    const i=order[depth];
    for(const j of options.get(i)) {
      if(--budget.left<0){budget.exhausted=true;return;}
      if(used.has(j))continue;
      let ok=true;
      for(const [u,v] of mapped)if(seed.bond[i].get(u)!==target.bond[j].get(v)){ok=false;break;}
      if(!ok)continue;
      mapped.set(i,j);used.add(j);
      visit(depth+1);
      mapped.delete(i);used.delete(j);
      if(budget.exhausted||hits.length>=limit)return;
    }
  }
  visit(0);
  return hits;
}

export function branches(g,core) {
  const anchor=new Map(core.map((n,i)=>[n,i])),seen=new Set(core),groups=[];
  for(const atom of g.nodes)if(atom.z!==1&&!seen.has(atom.index)){
    const nodes=[atom.index],links=[];
    seen.add(atom.index);
    for(const i of nodes)for(const b of g.nodes[i].nb){
      if(anchor.has(b.to))links.push({anchor:anchor.get(b.to),index:i,bond:b.index});
      else if(!seen.has(b.to)){seen.add(b.to);nodes.push(b.to);}
    }
    groups.push({nodes,links});
  }
  return groups;
}

// Choose orientations that put substitutions on the fewest distinct
// scaffold positions. Several orientations can be equally defensible.
function align(graphs,options) {
  const rows=options.map((maps,i)=>maps.map(core=>{
    const groups=branches(graphs[i],core),hits=new Set(groups.flatMap(f=>f.links.map(x=>x.anchor)));
    return {core,hits,groups};
  }));
  let picked=rows.map(opts=>opts[0]);
  for(let pass=0;pass<6;pass++){
    let changed=false;
    for(let i=0;i<rows.length;i++){
      const common=new Map();
      for(let j=0;j<rows.length;j++)if(i!==j)for(const p of picked[j].hits)common.set(p,(common.get(p)||0)+1);
      const score=r=>[...r.hits].reduce((s,p)=>s+(common.get(p)||-10000),0);
      let winner=picked[i],best=score(winner);
      for(const r of rows[i]){
        const n=score(r);if(n>best){best=n;winner=r;}
      }
      if(winner!==picked[i]){picked[i]=winner;changed=true;}
    }
    if(!changed)break;
  }
  const anchors=[...new Set(picked.flatMap(r=>[...r.hits]))].sort((a,b)=>a-b);
  return {anchors,rows:picked.map(({core,groups},i)=>({core,groups,orientations:rows[i].length}))};
}

export function seriesCore(input,manual=null,bounds={}) {
  if(input.length<2 || input.length>64)return {reason:'size'};
  const graphs=input.map(prepare);
  if(graphs.some(g=>g.heavy.length>100||!connected(g,g.heavy)))return {reason:'structure'};
  const k=manual?manual.index:graphs.map(g=>g.heavy.length).indexOf(Math.min(...graphs.map(g=>g.heavy.length)));
  const seed=graphs[k],budget={left:bounds.steps??maxSteps,exhausted:false};
  if(!seed)return {reason:'manual'};
  const queue=new Map(),seen=new Set();
  let tried=0,available=0,limited=false;
  const put=units=>{
    const id=units.join(',');
    if(seen.has(id))return;
    if(seen.size>=(bounds.candidates??maxCandidates)){limited=true;return;}
    seen.add(id);
    const n=units.reduce((sum,i)=>sum+seed.units[i].length,0);
    if(n<2)return;
    if(!queue.has(n))queue.set(n,[]);
    queue.get(n).push(units);available++;
  };
  if(manual){
    const wanted=new Set(manual.atoms);
    const units=seed.units.map((v,i)=>i).filter(i=>seed.units[i].some(j=>wanted.has(j)));
    const keys=units.flatMap(i=>seed.units[i]);
    if(keys.length!==wanted.size||!keys.every(i=>wanted.has(i))||wanted.size<2||!connected(seed,keys))return {reason:'manual'};
    put(units);
  }else put(seed.units.map((v,i)=>i));
  while(available && !budget.exhausted){
    const n=Math.max(...queue.keys()),entries=queue.get(n),units=entries.pop();
    if(!entries.length)queue.delete(n);
    available--;tried++;
    const keys=units.flatMap(i=>seed.units[i]).sort((a,b)=>a-b);
    if(graphs.every((g,i)=>i===k||embeddings(seed,keys,g,budget,1).length)){
      const options=graphs.map((g,i)=>i===k?[keys]:embeddings(seed,keys,g,budget,maxMatches));
      if(options.some(v=>!v.length))return {reason:'timeout'};
      return {...align(graphs,options),size:n,tried,bounded:limited||budget.exhausted||
        options.some(v=>v.length===maxMatches),seed:k};
    }
    if(!manual){
      const set=new Set(units);
      for(const i of units)if([...seed.neighbours[i]].filter(j=>set.has(j)).length===1)put(units.filter(j=>j!==i));
    }
  }
  return {reason:limited||budget.exhausted?'timeout':'noCore',tried};
}

const bits=Uint8Array.from({length:256},(_,x)=>x.toString(2).replaceAll('0','').length);
export function tanimoto(a,b) {
  if(a.length!==b.length)throw Error('Fingerprint size');
  let both=0,total=0;
  for(let i=0;i<a.length;i++){
    both+=bits[a[i]&b[i]];total+=bits[a[i]|b[i]];
  }
  return total?both/total:0;
}

// Greedy Butina with neighbour counts recomputed after each cluster.
export function cluster(fp,threshold) {
  if(!Number.isFinite(threshold)||threshold<=0||threshold>1)throw Error('Threshold');
  const matrix=fp.map((a,i)=>fp.map((b,j)=>i===j?1:tanimoto(a,b)));
  const rest=new Set(fp.map((v,i)=>i)),clusters=[];
  while(rest.size){
    let choice=null;
    for(const center of rest){
      const members=[...rest].filter(i=>i!==center&&matrix[center][i]>=threshold);
      if(!choice||members.length>choice.members.length)choice={center,members};
    }
    const {center,members}=choice;
    members.sort((a,b)=>matrix[center][b]-matrix[center][a]);
    for(const i of [center,...members])rest.delete(i);
    clusters.push([center,...members]);
  }
  return {clusters,matrix};
}
