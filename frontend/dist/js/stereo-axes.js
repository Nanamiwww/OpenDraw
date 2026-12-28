// Single, explicitly assigned stereogenic elements. CCS 2017 §7.3.2,
// pp 287–291. Topology can locate the element, never choose its handedness.
// None of these tests assert a kinetic barrier or configurational stability.
export const axes = Object.freeze({
  allene:  {field:'OPENDRAW_AXIAL_STEREO', values:['Ra','Sa']},
  biaryl:  {field:'OPENDRAW_AXIAL_STEREO', values:['Ra','Sa']},
  helix:   {field:'OPENDRAW_HELICITY', values:['P','M']},
  plane:   {field:'OPENDRAW_PLANAR_STEREO', values:['Rp','Sp']},
});
export const isAxisField=f=>Object.values(axes).some(a=>a.field===f);
export const stereoPair=value=>{
  if(typeof value!=='string')return null;
  for(const {field,values} of Object.values(axes))for(const v of values)
    if(v.toLowerCase()===value.toLowerCase())return [field,v];
  return null;
};
export const codeText=v=>v[0].toUpperCase()+(v.length===1?'':v[1]==='a'?'ₐ':'ₚ');

// Strip pendant trees, retaining paths joining rings.
function cyclicCore(at) {
  const degree=at.map(a=>a.nb.length), left=new Set(at.keys());
  const queue=[...left].filter(i=>degree[i]<2);
  for(const i of queue){
    left.delete(i);
    for(const {to} of at[i].nb)if(--degree[to]===1)queue.push(to);
  }
  return [...left];
}
const sp2=(at,i)=>at[i].el==='C'&&at[i].nb.filter(e=>e.o===2).length===1&&
  at[i].h+at[i].nb.reduce((n,e)=>n+e.o,0)===4;
const cycle=n=>Array.from({length:n},(_,i)=>[i,(i+1)%n]);
function pattern(at,core,edges) {
  const count=core.length;
  const target=core.map(()=>[]);
  for(const [a,b] of edges){ target[a].push(b); target[b].push(a); }
  const mask=new Set(core);
  const ns=new Map(core.map(i=>[i,at[i].nb.map(e=>e.to).filter(j=>mask.has(j))]));
  if([...ns.values()].reduce((n,t)=>n+t.length,0)!==2*edges.length)return null;
  // Walk the perimeter. At most two continuations once started. Neighbour
  // degrees and already matched edges remove mirror-equivalent choices.
  const order=[];
  const assigned=new Set();
  while(order.length<count){
    const score=i=>10*target[i].filter(j=>assigned.has(j)).length+target[i].length;
    const next=target.map((_,i)=>i).filter(i=>!assigned.has(i)).sort((i,j)=>score(j)-score(i))[0];
    assigned.add(next); order.push(next);
  }
  const match=[], used=new Set();
  let budget=12000;
  function extend(step) {
    if(step===count)return true;
    if(--budget<0)return false;
    const i=order[step], mapped=target[i].map(j=>match[j]).filter(x=>x!=null);
    for(const x of mapped.length?ns.get(mapped[0]):core){
      if(used.has(x)||ns.get(x).length!==target[i].length||mapped.some(y=>!ns.get(x).includes(y)))continue;
      used.add(x); match[i]=x;
      if(extend(step+1))return true;
      used.delete(x); match[i]=undefined;
    }
    return false;
  }
  return extend(0)?match:null;
}

// An inequivalence test. Failure to distinguish two ligands is a refusal.
// Kekulé variants on the same aromatic core must never break a tie.
function colours(at,core) {
  const ring=new Set(core);
  const compact=labels=>{
    const m=new Map();
    return labels.map(s=>{if(!m.has(s))m.set(s,m.size);return m.get(s);});
  };
  let c=compact(at.map(a=>a.el+':'+a.h));
  for(let i=0;i<at.length;i++){
    const d=compact(at.map((a,j)=>c[j]+':'+a.nb.map(({to,o})=>
      (ring.has(j)&&ring.has(to)?'r':o)+'-'+c[to]).sort().join('.')));
    if(d.every((k,j)=>k===c[j]))break;
    c=d;
  }
  return c;
}

function biaryl(at,core) {
  if(![12,16,20].includes(core.length)||!core.every(i=>sp2(at,i)))return;
  const first=core.length===12?6:10, second=core.length-first;
  const edges=[...cycle(first),...cycle(second).map(e=>e.map(i=>i+first)),[0,first]];
  for(const [i,n] of [[0,first],[first,second]])if(n===10)edges.push([i+4,i+9]);
  // In the 6+10 case start on the naphthyl ring. The fused neighbour
  // fixes the 1-position and is itself a blocked face of the axis.
  const m=pattern(at,core,edges);
  if(!m||!at[m[0]].nb.some(e=>e.to===m[first]&&e.o===1))return;
  const c=colours(at,core);
  let crowded=0;
  for(const [i,n] of [[0,first],[first,second]]){
    const l=m[i+1],r=m[i+n-1];
    if(c[l]===c[r])return;
    for(const ortho of [l,r])if(!at[ortho].h&&!at[ortho].nb.some(e=>at[e.to].el==='F'))crowded++;
  }
  if(crowded>=3)return {kind:'biaryl',sites:[m[0],m[first]]};
}

function allene(at) {
  const doubles=at.flatMap((a,i)=>a.nb.filter(e=>e.o===2&&e.to>i).map(e=>[i,e.to]));
  if(doubles.length!==2)return;
  const center=doubles[0].find(i=>doubles[1].includes(i));
  if(center==null||at[center].el!=='C'||at[center].nb.length!==2||at[center].h)return;
  const ends=at[center].nb.map(e=>e.to),c=colours(at,[]);
  for(const j of ends){
    if(!sp2(at,j))return;
    const arms=at[j].nb.filter(e=>e.to!==center).map(e=>c[e.to]);
    if(at[j].h===1)arms.push(-1);
    if(arms.length!==2||arms[0]===arms[1])return;
  }
  return {kind:'allene',sites:[ends[0],center,ends[1]]};
}

export function cyclophane(at,core,includeParent=false) {
  if(core.length!==16||core.filter(i=>sp2(at,i)).length!==12)return;
  const m=pattern(at,core,[...cycle(6),...cycle(6).map(e=>e.map(i=>i+6)),
    [0,12],[12,13],[13,6],[3,14],[14,15],[15,9]]);
  if(!m||m.slice(12).some(i=>at[i].el!=='C'||at[i].h!==2)||
    !m.slice(0,12).every(i=>sp2(at,i)))return;
  const attached=m.slice(0,12).filter(i=>at[i].nb.some(e=>!core.includes(e.to)));
  if(!attached.length&&includeParent)return {kind:'plane',sites:[],perimeter:m};
  if(attached.length!==1)return;
  const start=m.indexOf(attached[0])<6?0:6;
  return {kind:'plane',sites:m.slice(start,start+6),perimeter:m};
}

export function helicene(at,core) {
  const n=(core.length-2)/4;
  if(!Number.isInteger(n)||n<5||n>16||!core.every(i=>sp2(at,i)))return;
  const edges=cycle(core.length);
  for(let i=0;i<n-1;i++)edges.push([4+3*i,core.length-1-i]);
  const m=pattern(at,core,edges);
  if(m)return {kind:'helix',sites:m.slice(3*n+3),perimeter:m};
}

export function stereoElement(g) {
  const {at}=g;
  if(!at?.length||at.length>200||g.unknownStereo||g.cipA?.size||g.cipB?.size||
     at.some(a=>a.charge||a.iso||a.rad||Object.keys(a.hiso||{}).length||
       a.nb.some(e=>e.o!==1&&e.o!==2)))return null;
  const core=cyclicCore(at);
  const found=core.length?biaryl(at,core)||cyclophane(at,core)||helicene(at,core):allene(at);
  if(!found||g.units>(found.kind==='allene'?1:0))return null;
  return {...found,...axes[found.kind]};
}
