// Recognise only the complete chain between two independent end groups.
// Nothing here relies on bracket coordinates, atom order, a name stored in
// the drawing, or a finite "example" SMILES with the brackets discarded.
import {analyze} from './chem.js';
import {inspectUnits} from './repeat-units.js';
import {buildPolymer,polymerUnits,polymerEnds,polymerNames,chainSpec} from './polymer-sources.js';
import {chemicalField} from './record-declarations.js';

function path(d,ids,head,tail){
  const prev=new Map([[head,null]]);
  for(const [i] of prev){
    if(i===tail)break;
    for(const {atom:a} of d.neighbors(i))
      if(ids.has(a.id)&&!prev.has(a.id))prev.set(a.id,i);
  }
  if(!prev.has(tail))throw Error();
  const order=[];
  for(let i=tail;i!=null;i=prev.get(i))order.push(i);
  return order.reverse();
}
function signature(d,ids,head,tail=head){
  const spine=path(d,ids,head,tail),rank=new Map(spine.map((x,i)=>[x,i]));
  const info=analyze(d).info;
  let steps=0;
  const visit=(i,stack,origin)=>{
    if(++steps>300||stack.length>24)throw Error();
    if(stack.length&&rank.has(i))return '@'+(rank.get(i)-origin);
    if(stack.includes(i))return '^'+(stack.length-stack.indexOf(i));
    const a=d.atoms.get(i),children=[];
    for(const {atom:b,bond} of d.neighbors(i)){
      if(b.id===stack.at(-1)||!ids.has(b.id))continue;
      if(!stack.length&&rank.has(b.id)&&Math.abs(rank.get(b.id)-origin)===1){
        if(bond.order!==1)throw Error();
        continue;
      }
      children.push(bond.order+visit(b.id,[...stack,i],origin));
    }
    return (a.label?'*':a.el+info.get(i).h)+'('+children.sort().join(',')+')';
  };
  return spine.map((x,i)=>visit(x,[],i)).join('|');
}
function terminal(d,start,marked){
  const ids=new Set([start]);
  for(const i of ids){
    if(ids.size>10)throw Error();
    for(const {atom} of d.neighbors(i))if(!marked.has(atom.id))ids.add(atom.id);
  }
  return ids;
}
let reference;
function references(){
  if(reference)return reference;
  const units=new Map(),ends=new Map();
  for(const {code} of polymerUnits){
    const d=buildPolymer({mode:'homo',codes:[code],left:'Me',right:'Me'});
    const [node]=inspectUnits(d);
    const key=signature(d,node.members,node.cross[0].inside,node.cross[1].inside);
    if(units.has(key))throw Error();
    units.set(key,code);
  }
  for(const {code} of polymerEnds){
    const d=buildPolymer({mode:'homo',codes:['PE'],left:code,right:code});
    const [node]=inspectUnits(d),start=node.cross[0].outside;
    const key=signature(d,terminal(d,start,node.members),start);
    if(ends.has(key))throw Error();
    ends.set(key,code);
  }
  reference={units,ends};return reference;
}
function identify(d,ids){
  const active=new Set(ids),owner=new Map();
  if(!ids.length||ids.length>150||active.size!==ids.length)return;
  const nodes=inspectUnits(d,d.repeatUnits.filter(u=>u.atoms.some(i=>active.has(i))));
  if(!nodes.length||nodes.length>6||nodes.some(n=>!n.valid||n.parent||n.unit.connect!=='HT'))return;
  for(const n of nodes)for(const id of n.members)owner.set(id,n);
  const analysis=analyze(d).info;
  for(const i of ids){
    const a=d.atoms.get(i);
    if(!a||a.charge||a.iso||a.rad||a.nick||a.mdlRelative||a.mdlChiral||a.map||
      a.label&&a.label!=='R'||a.chk&&!d.checks.get(a.chk)?.done||analysis.get(i)?.err||
      d.records.get(a.rec)?.props?.some(p=>chemicalField(p[0])))return;
    if(d.neighbors(i).some(({atom,bond})=>!active.has(atom.id)||bond.stereo||bond.ends?.length||
      ![1,2,3].includes(bond.order)))return;
  }
  const boundaries=nodes.flatMap(n=>n.cross.filter(e=>!owner.has(e.outside)));
  if(boundaries.length!==2)return;
  const {units,ends}=references();
  const capIds=boundaries.map(e=>terminal(d,e.outside,owner));
  if([...capIds[0]].some(i=>capIds[1].has(i)))return;
  const full=new Set([...capIds[0],...capIds[1],...owner.keys()]);
  if(active.size!==full.size||ids.some(i=>!full.has(i)))return;
  const caps=boundaries.map(({outside},i)=>ends.get(signature(d,capIds[i],outside)));
  if(!caps.every(Boolean))return;
  const solutions=[];
  for(let i=0;i<=1;i++){
    let enter=boundaries[i];
    const codes=[],labels=[],visited=new Set();
    let mode=nodes.length>1?'block':'homo';
    while(enter){
      const n=owner.get(enter.inside);
      if(!n||visited.has(n))break;
      visited.add(n);
      const exit=n.cross.find(other=>other.id!==enter.id);
      const key=signature(d,n.members,enter.inside,exit.inside);
      const single=units.get(key);
      const basis=n.unit.sourceMode;
      if(single==='PTHF'&&nodes.length===1&&!basis)break;
      if(single&&basis!=='alt')codes.push(single);
      else if(nodes.length===1&&basis!=='homo'){
        const split=[];
        for(const [left,a] of units)if(key.startsWith(left+'|')){
          const b=units.get(key.slice(left.length+1));
          if(b&&b!==a)split.push([a,b]);
        }
        if(split.length!==1)break;
        mode='alt';codes.push(...split[0]);
      }else break;
      labels.push(n.unit.label);
      if(exit.id===boundaries[1-i].id&&visited.size===nodes.length){
        if(!codes.some((c,j)=>j&&c===codes[j-1]))
          solutions.push(chainSpec({mode,codes,left:caps[i],right:caps[1-i],labels}));
        break;
      }
      enter=owner.get(exit.outside)?.cross.find(e=>e.id===exit.id);
    }
  }
  if(!solutions.length)return;
  if(solutions.length===2){
    const [a,b]=solutions;
    if(a.mode!==b.mode||(a.codes.join('/')!==b.codes.join('/')&&a.codes.join('/')!==[...b.codes].reverse().join('/')))return;
    // Equivalent directions on symmetric chains. Use a stable source
    // ordering in both languages, independent of coordinate orientation.
    solutions.sort((x,y)=>polymerNames(x).en<polymerNames(y).en?-1:1);
  }
  return solutions[0];
}
export function polymerSpec(doc,ids){
  try{return identify(doc,ids);}catch{return;}
}
export function polymerPair(doc,ids){
  const spec=polymerSpec(doc,ids);
  return spec?polymerNames(spec):null;
}
