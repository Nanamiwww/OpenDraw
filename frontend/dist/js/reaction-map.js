// Propose correspondences only. This bounded graph-edit search does not
// infer mechanisms, select a product, or alter the native molecular graph.
import { pair } from './research-graph.js';

export const MAX_SIDE=84;
// Fold only unlabelled hydrogens on heavy atoms. Explicit isotope labels
// (including 1H) must be tracked as atoms and counted once in the result.
const mappedAtom=a=>a.z!==1 || a.iso>0;
export function mappingSize(rows) {
  return rows.reduce((n,{graph})=>n+graph.nodes.filter(mappedAtom).length,0);
}
export function reactionSide(rows) {
  const atoms=[],edges=[],ids=new Map();
  for(const {graph:g,index} of rows) {
    const rev=new Map();
    for(const a of g.nodes) {
      if(!mappedAtom(a))continue;
      if(a.id==null||ids.has(a.id)||a.rad)return null;
      const i=atoms.length;
      const labelled=a.all.filter(e=>g.nodes[e.to].z===1&&g.nodes[e.to].iso>0).length;
      const atom={i,id:a.id,z:a.z,iso:a.iso,el:a.z+'/'+a.iso,q:a.q,h:a.h-labelled,ar:a.ar,
        rank:a.rank,deg:0,ring:a.minRing,group:index,local:a.index,nb:[]};
      atoms.push(atom);ids.set(a.id,i);rev.set(a.index,i);
    }
    if(!rev.size)return null;
    for(const b of g.edges) {
      const u=rev.get(b.u),v=rev.get(b.v);
      if(u==null||v==null)continue;
      const e={u,v,o:b.o,id:b.id};
      edges.push(e);
      atoms[u].nb.push({to:v,o:b.o});atoms[v].nb.push({to:u,o:b.o});
      atoms[u].deg++;atoms[v].deg++;
    }
  }
  const table=Array.from(atoms,()=>new Float32Array(atoms.length));
  for(const {u,v,o} of edges)table[u][v]=table[v][u]=o;
  return {atoms,edges,ids,table};
}

function bucket(atoms) {
  const groups=new Map();
  for(const a of atoms){
    if(!groups.has(a.el))groups.set(a.el,[]);
    groups.get(a.el).push(a.i);
  }
  return groups;
}
function priority(a,b) {
  return Math.abs(a.deg-b.deg)*8+Math.abs(a.h-b.h)*3+Math.abs(a.q-b.q)*3+
    (a.ring===b.ring?0:5)+Math.abs(a.ar-b.ar)*7;
}
export function proposeMapping(A,B,pins=[],partial=false,maxSteps=180000){
  const n=A.atoms.length,m=B.atoms.length;
  if(!n||!m||Math.max(n,m)>MAX_SIDE)return {reason:'size'};
  const left=bucket(A.atoms),right=bucket(B.atoms);
  const remaining=new Map(), vacant=new Map();
  let matched=0;
  for(const [el,ids] of left) {
    remaining.set(el,ids.length);
    const c=right.get(el)?.length||0;
    vacant.set(el,c);matched+=Math.min(ids.length,c);
  }
  if(!matched)return {reason:'no-match'};
  if(!partial&&(matched!==n||matched!==m))return {reason:'balance'};
  const map=Array(n).fill(-2),used=new Int16Array(m).fill(-1),order=[],pinned=new Set();
  const changes=(a,b)=>a===b?0:a&&b?2:4;
  const delta=(i,j)=>{
    let cost=0;
    // Every undirected bond is evaluated exactly once, when its second
    // endpoint becomes assigned. Missing partners pay a full edge cost.
    for (const {to,o} of A.atoms[i].nb) if(map[to]!==-2) {
      cost+=changes(o,j<0||map[to]<0?0:B.table[j][map[to]]);
    }
    if(j>=0)for(const {to} of B.atoms[j].nb)if(used[to]>=0&&!A.table[i][used[to]])cost+=4;
    return cost;
  };
  const assign=(i,j)=>{
    const el=A.atoms[i].el;
    remaining.set(el,remaining.get(el)-1);
    map[i]=j;
    if(j>=0){vacant.set(el,vacant.get(el)-1);used[j]=i;}
  };
  const undo=(i,j)=>{
    const el=A.atoms[i].el;
    remaining.set(el,remaining.get(el)+1);
    map[i]=-2;
    if(j>=0){vacant.set(el,vacant.get(el)+1);used[j]=-1;}
  };
  let initial=0,prior=0;
  for (const [a,b] of pins) {
    const i=A.ids.get(a),j=B.ids.get(b);
    if(i==null||j==null||map[i]!==-2||used[j]!==-1||A.atoms[i].el!==B.atoms[j].el)return {reason:'anchors'};
    initial+=delta(i,j);prior+=priority(A.atoms[i],B.atoms[j]);assign(i,j);pinned.add(i);
  }
  const done=new Set(pinned);
  while(done.size<n) {
    let best=-Infinity,pick=-1;
    for (const a of A.atoms) if(!done.has(a.i)) {
      const count=vacant.get(a.el);
      const score=(count===0?1e6:0)+a.nb.filter(b=>done.has(b.to)).length*200+
        a.deg*6-Math.sqrt(count)*9+(a.ar?2:0);
      if(score>best){pick=a.i;best=score;}
    }
    done.add(pick);order.push(pick);
  }
  let best=Infinity,tie=Infinity,results=[],steps=0,bounded=false,more=false;
  function visit(depth,cost,chem) {
    if(++steps>maxSteps){bounded=true;return;}
    if(cost>best||cost===best&&chem>tie)return;
    if(depth===order.length){
      for(const {u,v} of B.edges) if(used[u]===-1||used[v]===-1)cost+=4;
      if(cost<best || cost===best&&chem<tie) {
        best=cost;tie=chem;results=[];more=false;
      }
      if(cost===best&&chem===tie){
        if(results.length<16)results.push(map.slice());else more=true;
      }
      return;
    }
    const i=order[depth],a=A.atoms[i],el=a.el,options=[];
    for(const j of right.get(el)||[]) if(used[j]===-1) {
      const extra=delta(i,j);
      if(cost+extra>best) continue;
      options.push({j,extra,bias:priority(a,B.atoms[j])});
    }
    if(remaining.get(el)>vacant.get(el))options.push({j:-1,extra:delta(i,-1),bias:0});
    options.sort((x,y)=>x.extra-y.extra||x.bias-y.bias||x.j-y.j);
    for (const {j,extra,bias} of options){
      if(bounded || more&&best===0&&tie===0)return;
      if(cost+extra>best)break;
      assign(i,j);visit(depth+1,cost+extra,chem+bias);undo(i,j);
    }
  }
  visit(0,initial,prior);
  return results.length?{results,bounded,more,matched,steps,score:best}:{reason:'timeout'};
}

export function reactionChanges(A,B,map) {
  const changes=[], reversed=Array(B.atoms.length).fill(-1);
  const left=new Map(), right=new Map();
  const origin=new Map(A.edges.map(e=>[pair(e.u,e.v),e])), target=new Map(B.edges.map(e=>[pair(e.u,e.v),e]));
  for(const [i,j] of map.entries())if(j>=0) {
    reversed[j]=i;
    left.set(A.atoms[i].id,i+1);right.set(B.atoms[j].id,i+1);
  }
  for(const e of A.edges){
    const u=map[e.u],v=map[e.v], f=target.get(pair(u,v));
    if (f?.o===e.o)continue;
    const type=u<0||v<0?'partial':f?'order':'break';
    changes.push({type,left:e,right:f,from:e.o,to:f?.o||0});
  }
  for(const e of B.edges){
    const u=reversed[e.u],v=reversed[e.v];
    if(origin.has(pair(u,v)))continue;
    changes.push({type:u<0||v<0?'partial':'form',right:e,from:0,to:e.o});
  }
  for(const [i,j] of map.entries()) if(j>=0){
    const a=A.atoms[i],b=B.atoms[j];
    for (const k of ['q','h']) if(a[k]!==b[k])changes.push({type:k,atom:i,from:a[k],to:b[k]});
  }
  return {changes,left,right,reversed};
}
