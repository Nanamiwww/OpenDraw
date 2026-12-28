// Step figures are rebuilt from whole components, independently of the
// positions of shared, copied or wrapped intermediates. Only captions
// attached to this arrow travel with it. Worksheets stay in the drawing.
import {Doc} from './model.js';
import {buildScene} from './render.js';
import {atomsBox,textBox,PLUS_CENTRE} from './arrange.js';
import {moveGraphic} from './graphics.js';

export function stepFigure(doc,step,rows){
  const frag=doc.extract({atoms:rows.flatMap(r=>r.atoms),arrows:[step.id],texts:[]});
  // Move on a detached copy. Never copy private metadata to the image.
  const d=Doc.fromJSON({...frag,format:'StructureStudio',settings:doc.settings});
  const r=d.arrows.get(step.id),bl=d.style.bondLength;
  Object.assign(r,{x1:0,y1:0,x2:4*bl,y2:0});d.touchGeometry();
  const scene=buildScene(d),width=b=>b.x2-b.x1;
  const parts=role=>rows.filter(s=>s.role===role).map(s=>({s,b:atomsBox(d,scene,s.atoms)}));
  const plus=2.2*bl,margin=1.1*bl;
  function span(p){return p.reduce((x,t)=>x+width(t.b),0)+Math.max(0,p.length-1)*plus;}
  function arrange(p,x,y){
    for(const [i,{s,b}] of p.entries()){
      if(i){d.addText(x+plus/2,y-PLUS_CENTRE*bl*.87,'+',{align:'center',size:bl*.87,chem:false,sid:r.sid});x+=plus;}
      const dx=x-b.x1,dy=y-(b.y1+b.y2)/2;
      for(const id of s.atoms){const a=d.atoms.get(id);a.x+=dx;a.y+=dy;}
      for(const id of d.graphicsWith(new Set(s.atoms)))moveGraphic(d.graphics.get(id),dx,dy);
      x+=width(b);
    }
  }
  const agent=parts('agent'),left=parts('in'),right=parts('out');
  const caps=[...d.arrowCaptions].map(id=>textBox(d,scene,id)).filter(Boolean);
  const shaft=Math.max(4*bl,span(agent),...caps.map(width))+bl*.55;
  r.x1=-shaft/2;r.x2=shaft/2;
  arrange(left,r.x1-margin-span(left),0);
  arrange(right,r.x2+margin,0);
  if(agent.length){
    const top=Math.min(0,...caps.map(b=>b.y1));
    arrange(agent,-span(agent)/2,top-bl*.8-Math.max(...agent.map(p=>p.b.y2-p.b.y1))/2);
  }
  d.touchGeometry();return d;
}
