import {tr} from './locale-core.js';
import {Doc} from './model.js';
import {readReaction} from './reaction-source.js';
import {mappingError as mismatch} from './molfile.js';
import {smilesToMol,addMolToDoc,docToMolfile} from './io.js';
import {rdkitReady,smilesToMolblock,mappedDepictionIdentity,withMol} from './rdkit.js';
import {mappedMol} from './mapped-smiles.js';
import {MAX_SIDE} from './reaction-map.js';
import {buildScene,layoutText} from './render.js';
import {atomsBox,PLUS_CENTRE} from './arrange.js';
import {cmToPt} from './util.js';
import {linkSteps,cells} from './route-input.js';
import {routeSource} from './route-source.js';
import {planRoute,applyRoute} from './route-layout.js';

const syntax=()=>new Error(tr('每行输入一个反应，如 CC=O.O>>CC(O)O。试剂可写在两个 > 之间。'));


import {reactionFields as fields,containsReaction} from './smiles-record.js';
export {containsReaction};

function participant(doc,smiles,agent) {
  if(!smiles)throw syntax();
  const tags=[...smiles.matchAll(/:(\d+)\]/g)].map(m=>+m[1]);
  if(tags.length&&(agent||tags.some(n=>n<1||n>999)))throw mismatch();
  const plain=smiles.replace(/:\d+\]/g,']');
  const mol=smilesToMol(plain);
  if(!mol)throw syntax();
  const {atoms}=addMolToDoc(doc,mol,{record:false,separate:false});
  if(doc.fragments(atoms).length!==1)throw syntax();
  const labels=new Map();
  if(tags.length){
    // Read maps at RDKit's exact atom indices. Check them after the complete
    // model round trip, including tetrahedral and double-bond stereo.
    const block=smilesToMolblock(smiles),lines=block?.split('\n');
    if(!lines||!/V2000\s*$/.test(lines[3])||+lines[3].slice(0,3)!==atoms.length)throw mismatch();
    atoms.forEach((id,i)=>{
      const n=+lines[i+4].slice(60,63);
      if(n)labels.set(i,n);
    });
    const copy=mappedMol(docToMolfile(doc,new Set(atoms)).molblock,labels);
    const original=mappedDepictionIdentity(smiles);
    if(!copy||!original||tags.length!==labels.size||mappedDepictionIdentity(copy)!==original)throw mismatch();
  }
  return {atoms,ids:atoms.map((id,i)=>[id,labels.get(i)||0])};
}

function arrange(doc,row,top,scene){
  const bl=doc.style.bondLength,gap=bl*1.7;
  const parts=row.groups.map(group=>{
    const blocks=group.map(({atoms})=>{
      const box=atomsBox(doc,scene,atoms);
      return {atoms,...box};
    });
    return {blocks,width:blocks.reduce((s,b)=>s+b.x2-b.x1,0)+gap*Math.max(0,blocks.length-1),
      height:Math.max(0,...blocks.map(b=>b.y2-b.y1))};
  });
  const [lhs,agents,rhs]=parts;
  const arrowWidth=Math.max(3.25*bl,agents.width+bl);
  const extent=Math.max(bl,lhs.height,rhs.height)/2;
  const y=top+Math.max(extent,agents.height+bl*.72);
  const draw=(group,x,cy)=>{
    group.blocks.forEach((b,i)=>{
      // Text origins are at the top of the type box. Centre the plus sign
      // optically on the reaction axis, including on reopen and SVG export.
      const size=Math.round(bl*.8*10)/10;
      if(i)doc.addText(x-gap/2,cy-size*PLUS_CENTRE,'+',{size,align:'center',chem:false});
      for(const id of b.atoms){
        const a=doc.atoms.get(id);
        a.x+=x-b.x1;a.y+=cy-(b.y1+b.y2)/2;
      }
      x+=b.x2-b.x1+gap;
    });
  };
  draw(lhs,-arrowWidth/2-bl-lhs.width,y);
  draw(agents,-agents.width/2,y-agents.height/2-bl*.72);
  draw(rhs,arrowWidth/2+bl,y);
  const arrow=doc.addArrow(-arrowWidth/2,y,arrowWidth/2,y,{rxn:row.rxn});
  const caption=row.name&&doc.addText(0,y,row.name,{align:'center',chem:false,arrowAnchor:{id:arrow.id,side:'below'},maxWidth:arrowWidth});
  return Math.max(y+extent,caption?layoutText(doc,caption).box.y2:y)+bl*2;
}

// Build the complete scheme off-canvas. A bad component never leaves half
// a reaction in the active tab or changes a mapping in another document.
export function reactionDrawing(lines,style){
  if(!rdkitReady())throw new Error(tr('化学引擎尚未就绪，暂时不能导入 SMILES'));
  const doc=new Doc();if(style)doc.style=style;
  let count=0;
  const limit=()=>{throw new Error(tr('每次最多导入 32 个反应，每个反应最多 36 个组分，映射时每侧最多 {0} 个原子。',MAX_SIDE));};
  if(lines.length>32)limit();
  // "A>r>B>s>C" is a route of several steps on one line
  const steps=lines.flatMap(line=>{
    const [smi,...tail]=line.split(/\s+/),name=tail.join(' '),segments=fields(smi);
    if(segments.length<3||segments.length%2===0||segments.some((s,i)=>i%2===0&&!s)||name.startsWith('|')||name.length>120)throw syntax();
    const split=segments.map(s=>s?s.split('.'):[]);
    if(split.some(part=>part.length>36)||split.slice(0,3).flat().length>36||segments.length>65||smi.length>32768)limit();
    if(split.flat().some(s=>!s))throw syntax();
    return Array.from({length:(segments.length-1)/2},(_,i)=>({left:split[2*i],agents:split[2*i+1],right:split[2*i+2],next:i>0,name:i===0?name:''}));
  });
  if(steps.length>32)limit();
  const route=linkSteps(steps,s=>withMol(s,m=>m.get_smiles())||null);
  if(route)return drawRoute(doc,steps,route,limit);
  const rows=steps.map(({left,agents,right,name})=>{
    const groups=[left,agents,right].map((part,i)=>part.map(s=>participant(doc,s,i===1)));
    const refs=groups.map(group=>group.flatMap(g=>g.ids));
    if(refs.some(r=>r.length>2048)||(refs.some(r=>r.some(v=>v[1]))&&[0,2].some(i=>refs[i].length>MAX_SIDE)))limit();
    const rxn=readReaction(refs,doc.atoms);
    if(!rxn)throw mismatch();
    count+=groups.flat().length;
    return {groups,rxn,name};
  });
  return arrangeRows(doc,rows,count);
}

export function rxnDrawing(reaction,style,source='RXN'){
  return reactionRecordsDrawing([reaction],style,source);
}
export function reactionRecordsDrawing(reactions,style,source='RXN'){
  const doc=new Doc();if(style)doc.style=style;
  let count=0;
  const rows=reactions.map(reaction=>{
    // Reader order is reactants, products, reagents. Arrow order is left,
    // above, right. Preserve the CTAB atom order through this one translation.
    const {reactants,products,agents,name}=reaction;
    const groups=[reactants,agents,products].map(part=>part.map(mol=>{
      const {atoms}=addMolToDoc(doc,mol,{source});
      return {atoms,ids:atoms.map((id,i)=>[id,mol.atoms[i].rxnMap||0])};
    }));
    const rxn=readReaction(groups.map(g=>g.flatMap(p=>p.ids)),doc.atoms);
    if(!rxn)throw mismatch();
    count+=groups.flat().length;
    return {rxn,groups,name};
  });
  const result=arrangeRows(doc,rows,count);
  if(reactions.some(r=>r.flags))result.notes=[tr('未保留反应中心、构型反转或精确变化标记（RXCTR、INVRET、EXACHG）。')];
  return result;
}

function arrangeRows(doc,rows,count){
  const scene=buildScene(doc);
  let y=0;
  for(const row of rows)y=arrange(doc,row,y,scene);
  const all=buildScene(doc),box=all.bbox;
  // a row wider than the page is broken, like a route drawn by hand
  if(box&&box.x2-box.x1>pageWidth(doc))setOut(doc,all);
  return {doc,count};
}

const pageWidth=doc=>cmToPt(doc.style.columns?.[1]??17);
function setOut(doc,scene){
  const source=routeSource(doc,scene);
  applyRoute(doc,planRoute(source,{gap:Math.max(4,Math.round(doc.style.bondLength*.6)),width:pageWidth(doc)}));
}

// Draw a route with room to spare on its rough cells, then set it out.
function drawRoute(doc,steps,{nodes,edges},limit){
  const bl=doc.style.bondLength,drawn=nodes.map(parts=>parts.map(s=>participant(doc,s,false)));
  const agents=edges.map(e=>e.agents.map(s=>participant(doc,s,true)));
  const refs=list=>list.flatMap(p=>p.ids);
  if([...drawn,...agents].some(list=>refs(list).length>2048))limit();
  const scene=buildScene(doc),size=list=>{
    const boxes=list.map(({atoms})=>atomsBox(doc,scene,atoms));
    return {boxes,w:boxes.reduce((s,b)=>s+b.x2-b.x1,0)+2*bl*Math.max(0,boxes.length-1),h:Math.max(0,...boxes.map(b=>b.y2-b.y1))};
  };
  const place=(list,m,x,y,sign=true)=>{
    list.forEach((p,i)=>{
      const b=m.boxes[i],at=Math.round(bl*8)/10;
      if(i&&sign)doc.addText(x-bl,y-at*PLUS_CENTRE,'+',{size:at,align:'center',chem:false});
      for(const id of p.atoms){const a=doc.atoms.get(id);a.x+=x-b.x1;a.y+=y-(b.y1+b.y2)/2;}
      x+=b.x2-b.x1+2*bl;
    });
  };
  const at=cells(nodes.length,edges),N=drawn.map(size),A=agents.map(size),most=list=>Math.max(0,...list);
  const step=Math.max(8*bl,most(A.map(m=>m.w))+2*bl),colX=new Map(),rowY=new Map(),places=[...at];
  let pos=0;
  for(const c of [...new Set(places.map(([,p])=>p.c))].sort((a,b)=>a-b)){const w=most(places.filter(([,p])=>p.c===c).map(([i])=>N[i].w));colX.set(c,pos+w/2);pos+=w+step;}
  pos=0;
  for(const r of [...new Set(places.map(([,p])=>p.r))].sort((a,b)=>a-b)){const h=most(places.filter(([,p])=>p.r===r).map(([i])=>N[i].h));rowY.set(r,pos+h/2);pos+=h+Math.max(8*bl,most(A.map(m=>m.h))+4*bl);}
  const centre=i=>({x:colX.get(at.get(i).c),y:rowY.get(at.get(i).r)});
  drawn.forEach((list,i)=>{const p=centre(i);place(list,N[i],p.x-N[i].w/2,p.y);});
  edges.forEach((e,i)=>{
    const p=centre(e.from),q=centre(e.to),level=Math.abs(p.y-q.y)<1,s=Math.sign(level?q.x-p.x:q.y-p.y),g=bl*.8;
    const [x1,x2]=level?[p.x+s*(N[e.from].w/2+g),q.x-s*(N[e.to].w/2+g)]:[p.x,q.x],[y1,y2]=level?[p.y,q.y]:[p.y+s*(N[e.from].h/2+g),q.y-s*(N[e.to].h/2+g)];
    // the record keeps every compound in the role it was typed in, wherever it is drawn
    const st=steps[e.step],extra=agents[i].slice(0,e.extra||0),over=agents[i].slice(e.extra||0);
    const rxn=e.side?undefined:readReaction([[e.from,...(e.also||[])].flatMap(n=>refs(drawn[n])).concat(refs(extra)),refs(over).map(([id])=>[id,0]),refs(drawn[e.to])],doc.atoms);
    if(rxn===null)throw mismatch();
    const arrow=doc.addArrow(x1,y1,x2,y2,rxn?{rxn}:{});
    const mx=(x1+x2)/2,my=(y1+y2)/2;
    if(agents[i].length)place(agents[i],A[i],level?mx-A[i].w/2:mx+bl,level?my-A[i].h/2-bl:my);
    if(st.name&&!e.side)doc.addText(0,0,st.name,{align:'center',chem:false,arrowAnchor:{id:arrow.id,side:'below'}});
  });
  doc.touch();
  setOut(doc,buildScene(doc));
  return {doc,count:drawn.flat().length+agents.flat().length};
}
