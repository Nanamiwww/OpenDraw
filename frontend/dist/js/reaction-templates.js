import { chemicalRecord } from './record-declarations.js';
import { tr } from './locale-core.js';
import { Doc } from './model.js';
import { routeSource } from './route-source.js';
import { readParts,conditionKeys } from './condition-parts.js';
import { isStepArrow } from './rigid-units.js';

// Keep chemistry declarations, remove record names, provenance, worksheets,
// unstructured captions, free notes, generated identities and measured yield.
export function templateDrawing(fragment){
  const out=Doc.fromJSON(fragment).toJSON();
  if(!out.arrows.some(isStepArrow)||out.atoms.length>2000||out.arrows.length>80)
    throw Error(tr('请选取一条完整、较短的反应路线。'));
  for(const k of ['measurements','notebook','regions','yieldLinks','routePlans','editRules'])delete out[k];
  out.checks=[];
  for(const a of out.atoms)delete a.chk;
  for(const r of out.arrows)delete r.rxn;
  out.records=out.records.map(chemicalRecord);
  out.texts=out.texts.filter(t=>{
    if(!t.arrowAnchor)return !t.gen&&/^\s*[+＋]\s*$/.test(t.text);
    const fields=readParts(t);
    if(!fields)return false;
    const sizes=[],list=[];
    for(const key of conditionKeys(t.arrowAnchor.side)){
      const value=key==='yield'||key==='note'?'':fields[key]||'';
      if(value)list.push(value);
      sizes.push(value.length);
    }
    if(!list.length)return false;
    t.text=list.join(', ');t.parts=sizes;delete t.gen;delete t.runs;
    return true;
  });
  return Doc.fromJSON(out).toJSON();
}
export function extractRouteTemplate(doc,scene,sel){
  const route=routeSource(doc,scene,sel);
  for(const edge of route.edges)for(const end of [edge.from,edge.to]){
    const n=route.nodes[end];
    if(!n?.units.length||n.units.some(u=>!u.atoms.length))
      throw Error(tr('请确认每个箭头两侧都有完整结构。'));
  }
  const only=Object.fromEntries(Object.entries(route.only).map(([k,ids])=>[k,[...ids]]));
  return templateDrawing(doc.extract(only));
}
export function basicSchemes(){
  const draw=(points,edges)=>{
    const doc=new Doc();
    for(const [i,[x,y]] of points.entries())doc.addText(x,y-6,String.fromCharCode(65+i),{align:'center',chem:false});
    for(const [a,b] of edges){
      const [x,y]=points[a],[u,v]=points[b],k=15/Math.hypot(u-x,v-y);
      doc.addArrow(x+k*(u-x),y+k*(v-y),u-k*(u-x),v-k*(v-y));
    }
    return doc.toJSON();
  };
  return [
    {name:tr('连续两步'),data:draw([[0,0],[95,0],[190,0]],[[0,1],[1,2]])},
    {name:tr('分支路线'),data:draw([[0,0],[95,-40],[95,40]],[[0,1],[0,2]])},
    {name:tr('汇合路线'),data:draw([[0,-40],[0,40],[95,0],[190,0]],[[0,2],[1,2],[2,3]])},
    {name:tr('平行路线'),data:draw([[0,0],[95,0],[0,70],[95,70]],[[0,1],[2,3]])},
  ];
}
