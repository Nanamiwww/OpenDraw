import {researchGraph,pair} from './research-graph.js';
import {withMol} from './rdkit.js';
import {proposeMapping,MAX_SIDE} from './reaction-map.js';
import {chemicalIndex,relation,claimKey} from './series-compare.js';
import {recordSolvate} from './solvate.js';
import {material} from './stoichiometry.js';
import {formulaDifference} from './structure-order.js';
import {codeText} from './stereo-axes.js';
import {geometryMark} from './pt-geometry.js';

const isPartial=(doc,ids)=>ids.some(i=>{
  const a=doc.atoms.get(i);
  return a.label||a.nick||a.chk&&!doc.checks.get(a.chk)?.done;
});
function side(doc,entry){
  const {atoms:list}=entry,keep=new Set(list),claims=claimKey(doc,list);
  if(claims.invalid||isPartial(doc,list)||list.length>320)return;
  const solvent=[...new Set(list.map(i=>recordSolvate(doc.records.get(doc.atoms.get(i).rec))).filter(Boolean))];
  if(solvent.includes('invalid'))return;
  const g=researchGraph(doc,list,{geometryInRecord:true});
  const nodes=new Map(g?.nodes.map(n=>[n.id,n]));
  const parsed=new Map(g?.edges.map(e=>[e.id,e]));
  const tags=g&&withMol(g.block,m=>JSON.parse(m.get_stereo_tags()),{removeHs:false});
  const centres=new Map(tags?.CIP_atoms?.map(([i,s])=>[g.nodes[i].id,s.slice(1,-1)]));
  const stereobonds=new Map(tags?.CIP_bonds?.map(([i,j,s])=>[pair(g.nodes[i].id,g.nodes[j].id),s.slice(1,-1)]));
  const atoms=[],ids=new Map(),edges=[];
  for(const id of list){
    const a=doc.atoms.get(id),n=nodes.get(id);
    if(n&&n.z===1&&!n.iso&&n.all.length===1&&!n.q&&!n.rad&&g.nodes[n.all[0].to].z!==1)continue;
    const i=atoms.length;ids.set(id,i);
    const labelled=n?.all.filter(e=>g.nodes[e.to].z===1&&g.nodes[e.to].iso).length||0;
    atoms.push({id,i,el:a.el,iso:a.iso||0,q:a.charge||0,rad:a.rad||0,h:n?n.h-labelled:a.hc??0,
      ar:n?.ar||0,ring:n?.minRing||0,deg:0,nb:[],cip:centres.get(id)||n?.cip||'',group:a.mdlRelative||0});
  }
  const table=Array.from(atoms,()=>new Float32Array(atoms.length));
  for(const bond of doc.bondsWithin(keep)){
    const u=ids.get(bond.a),v=ids.get(bond.b);if(u==null||v==null)continue;
    const e=parsed.get(bond.id),o=e?.o??bond.order;
    const dative=bond.order===9||bond.stereo==='dative';
    const label=stereobonds.get(pair(bond.a,bond.b))||
      (['either','wavy'].includes(bond.stereo)?'?':!g&&['wedge','hashw'].includes(bond.stereo)?bond.stereo:'');
    edges.push({u,v,o,id:bond.id,label,dative});
    atoms[u].nb.push({to:v,o});atoms[v].nb.push({to:u,o});
    atoms[u].deg++;atoms[v].deg++;table[u][v]=table[v][u]=o;
  }
  const info=chemicalIndex(doc,entry,{compare:true});
  return {doc,entry,g,atoms,ids,edges,table,info,claims,solvent:solvent.sort().join(' / '),...material(doc,entry)};
}

// Classify positional changes only for a single ring and acyclic arms.
// Both the core and the multiset of rooted arms must be identical.
function singleRing(side){
  const g=side.g;
  if(!g||g.rings.length!==1||side.multi||g.nodes.some(n=>n.iso||n.rad||n.q))return;
  const ring=g.rings[0],mask=new Set(ring),arms=[];
  const branch=(index,from,depth=0)=>{
    if(depth>80)return '…';
    const a=g.nodes[index];
    return a.z+':'+a.h+'('+a.nb.filter(b=>b.to!==from).map(b=>b.o+'_'+branch(b.to,index,depth+1)).sort().join(',')+')';
  };
  for(const i of ring)for(const b of g.nodes[i].nb)if(!mask.has(b.to))arms.push(b.o+'_'+branch(b.to,i));
  if(!arms.length||arms.some(x=>x.includes('…')))return;
  const path=[];
  for(const v of [ring,ring.slice().reverse()])for(let i=0;i<ring.length;i++){
    const idx=v.slice(i).concat(v.slice(0,i));
    path.push(idx.map((n,j)=>g.nodes[n].z+':'+g.nodes[n].nb.find(b=>b.to===idx[(j+1)%idx.length])?.o).join('/'));
  }
  return JSON.stringify([path.sort()[0],arms.sort()]);
}
function classify(A,B){
  const a=A.info,b=B.info,kind=relation(a,b);
  if(kind==='constitutional'){
    const left=singleRing(A);
    if(left&&left===singleRing(B))return 'positional';
  }
  if(kind!=='stereo'||a.claims?.stereo||b.claims?.stereo)return kind;
  if(!a.smiles.includes('@')&&!b.smiles.includes('@'))return 'geometry';
  if(!a.smiles.includes('@')||!b.smiles.includes('@')||/@(?:TH|SP|TB|OH|AL)/.test(a.smiles+b.smiles))return kind;
  const mirror=a.smiles.replace(/@@?/g,s=>s==='@'?'@@':'@');
  const opposite=withMol(mirror,m=>m.get_smiles());
  return opposite===b.smiles?'enantiomers':opposite?'diastereomers':'stereo';
}

function correspondence(A,B,shared){
  if(shared&&A.atoms.some(t=>B.ids.has(t.id)))
    return {map:A.atoms.map(a=>B.ids.get(a.id)??-1),source:'id'};
  if(Math.max(A.atoms.length,B.atoms.length)>MAX_SIDE)return;
  const proposal=proposeMapping(A,B,[],true,90000);
  if(!proposal.results)return;
  // Symmetric solutions may shift a label or CIP centre from one end
  // to another. Prefer preserving these markers without moving the drawing.
  const cost=m=>m.reduce((s,j,i)=>{
    if(j<0)return s;
    const a=A.atoms[i],b=B.atoms[j];
    return s+Number(a.iso!==b.iso)*3+Number(a.cip!==b.cip)+Number(a.q!==b.q);
  },0);
  const map=proposal.results.slice().sort((a,b)=>cost(a)-cost(b))[0].slice();
  const used=new Set(map);
  // If each end has a single unmatched terminal neighbour, compare it
  // as a replacement at that position, including a changed element.
  for(const [i,j] of map.entries())if(j>=0){
    const a=A.atoms[i].nb.filter(e=>map[e.to]<0&&A.atoms[e.to].deg===1);
    const b=B.atoms[j].nb.filter(e=>!used.has(e.to)&&B.atoms[e.to].deg===1);
    if(a.length===1&&b.length===1){map[a[0].to]=b[0].to;used.add(b[0].to);}
  }
  return {map,source:'graph',bounded:proposal.bounded,alternate:proposal.results.length>1||proposal.more,
    alternatives:proposal.results,more:proposal.more};
}
function notation(s){
  if(!s)return '';
  return s.split(';').map(f=>{
    const [name,value]=f.split('=');
    if(name==='OPENDRAW_COORD_GEOMETRY')return geometryMark(value)||value;
    if(/^OPENDRAW_(AXIAL_STEREO|PLANAR_STEREO|HELICITY)$/.test(name))return codeText(value);
    return name.replace(/^OPENDRAW_/,'')+' '+value;
  }).join(' / ');
}
const exactGroup=(side,n)=>n.group?(n.group>0?'AND ':'OR ')+side.atoms.filter(a=>a.group===n.group)
  .map(a=>a.number).sort((x,y)=>x-y).join(','):'';
export function structureDifference(doc,left,other,right,shared=false){
  const A=side(doc,left),B=side(other,right);
  if(!A||!B||!A.atoms.length||!B.atoms.length)return;
  const result=correspondence(A,B,shared);if(!result)return;
  const {map}=result;
  const inverse=new Map(map.flatMap((n,i)=>n<0?[]:[[n,i]]));
  A.atoms.forEach((a,i)=>a.number=i+1);
  let last=A.atoms.length;
  B.atoms.forEach((a,j)=>a.number=inverse.has(j)?inverse.get(j)+1:++last);
  const changes=[];
  const push=(type,x,y)=>changes.push({type,left:x,right:y});
  const atom=(a,value='')=>({atoms:[a.id],bonds:[],value:a.el+a.number+(value!==''?'  '+value:'')});
  const bond=(s,e,value='')=>{
    const a=s.atoms[e.u],b=s.atoms[e.v],label=t=>t.el+t.number;
    const symbol=e.dative?'→':e.o===1.5?'∶':e.o===3?'≡':e.o===2?'=':'–';
    const ends=e.dative||a.number<b.number?[a,b]:[b,a];
    return {atoms:[a.id,b.id],bonds:[e.id],value:ends.map(label).join(symbol)+(value?'  '+value:'')};
  };
  const claim=(s,val)=>{
    const atoms=val&&val===s.claims.stereo?s.info?.claims.atomIds:null;
    const bonds=atoms?s.doc.bondsWithin(new Set(atoms)).map(b=>b.id):[];
    return {atoms:atoms||s.atoms.map(a=>a.id),bonds,value:notation(val)||'—'};
  };
  for(const k of ['stereo','other'])if(A.claims[k]!==B.claims[k])
    push(k==='stereo'?'configuration':'claim',claim(A,A.claims[k]),claim(B,B.claims[k]));
  if(A.solvent!==B.solvent)push('solvate',{...claim(A,''),value:A.solvent||'—'},{...claim(B,''),value:B.solvent||'—'});
  for(const a of A.atoms){
    const b=B.atoms[map[a.i]];
    if(!b){push('removed',atom(a),null);continue;}
    if(a.el!==b.el)push('element',atom(a),atom(b));
    for(const k of ['iso','q','rad','h','cip']){
      if(k==='h'&&(!A.g||!B.g)||k==='cip'&&(a.group||b.group))continue;
      const value=v=>k==='h'?'H'+v:k==='q'&&v>0?'+'+v:k==='iso'&&!v?'—':v||v===0?v:'?';
      if(a[k]!==b[k])push(k,atom(a,value(a[k])),atom(b,value(b[k])));
    }
    const ag=exactGroup(A,a),bg=exactGroup(B,b);
    if(ag!==bg||ag&&a.cip!==b.cip){
      const label=(group,n)=>group?group+(n.cip?' '+n.cip+'*':''):n.cip||'?';
      push('group',atom(a,label(ag,a)),atom(b,label(bg,b)));
    }
  }
  for(const b of B.atoms)if(!inverse.has(b.i))push('added',null,atom(b));
  const target=new Map(B.edges.map(e=>[pair(e.u,e.v),e])),seen=new Set();
  for(const e of A.edges){
    const f=target.get(pair(map[e.u],map[e.v]));
    if(!f){push('break',bond(A,e),null);continue;}
    seen.add(f.id);
    if(e.dative!==f.dative||e.dative&&map[e.u]!==f.u)push('direction',bond(A,e),bond(B,f));
    else if(e.o!==f.o)push('order',bond(A,e),bond(B,f));
    if(e.label!==f.label)push('bondStereo',bond(A,e,e.label||'?'),bond(B,f,f.label||'?'));
  }
  for(const f of B.edges)if(!seen.has(f.id))push('form',null,bond(B,f));
  const uncertain=!A.g||!B.g||!A.info||!B.info||A.info.uncertain||B.info.uncertain;
  return {A,B,changes,kind:classify(A,B),uncertain,deltaFormula:formulaDifference(B.counts,A.counts),
    deltaMass:Number.isFinite(A.exact)&&Number.isFinite(B.exact)?B.exact-A.exact:null,...result};
}
