// Generate an editable two-dimensional depiction. There is deliberately
// no front/back convention for an unassigned plane or helix.
import {helicene,cyclophane} from './stereo-axes.js';
const deg=180/Math.PI;
function paracyclophane(m,adj){
  // Para bridges and two parallel rings, CCS 2017 p. 289. Place the
  // substituted carbon on an outer edge, never inside the inter-ring gap.
  const loc=m.findIndex((i,k)=>k<12&&adj[i].some(j=>!m.includes(j)));
  const reverse=loc>=6, sign=[2,3,4].includes(loc%6)?-1:1;
  const side=[4,5].includes(loc%6)?-1:1;
  const f=new Map();
  for(const [i,k] of m.entries()){
    const y0=(reverse?-1:1)*(i<6?1:-1)*.845;
    const t=2*Math.PI*(i%6)/6;
    const x=sign*Math.cos(t),y=side*Math.sin(t);
    if(i<12)f.set(k,[1.17*x,y0+.63*y,Math.atan2(y,x)*deg]);
    else f.set(k,[(i<14?1:-1)*sign*2.06,((i%2)?-1:1)*(reverse?-1:1)*.845,0]);
  }
  return f;
}

// Unroll the overlapping terminal rings into a gap. Every fused edge is
// shared, both caps are regular hexagons and all new C–C bonds have the
// same length. This avoids a miniature or inverted final ring.
function coil(m){
  const n=(m.length-2)/4, steps=n-2;
  const f=new Map();
  const theta=Math.min(54,306/(n+.34))/deg;
  const r=.5/Math.sin(theta/2), R=r+1;
  const h=R*Math.sin(theta/2)-.5;
  const radial=R*Math.cos(theta/2)+Math.sqrt(1-h*h);
  function point(i,t,d,v,angle=t*deg){
    const x=Math.cos(t)*d-Math.sin(t)*v, y=Math.sin(t)*d+Math.cos(t)*v;
    f.set(m[i],[x,y,angle]);
  }
  for(let i=0;i<=steps;i++){
    const t=Math.PI+(i-steps/2)*theta;
    point(m.length-1-i,t,r,0);
    point(4+i*3,t,R,0);
    if(i<steps){
      point(5+3*i,t+theta/2,radial,-.5,(t+theta/2)*deg-30);
      point(6+3*i,t+theta/2,radial, .5,(t+theta/2)*deg+30);
    }
  }
  for(const s of [-1,1]){
    const t=Math.PI+s*steps*theta/2;
    const start=s===-1?3:3*n-1;
    const v=s*Math.sqrt(3)/2;
    point(start,t,R+.5,v,t*deg);
    point(start+s,t,R,2*v,t*deg+s*60);
    point(start+2*s,t,r,2*v,t*deg+s*120);
    point(start+3*s,t,r-.5,v,t*deg+180);
  }
  return f;
}
export function axisProjection(mol,adj,core){
  if(core.length!==16&&(core.length<22||core.length>66||core.length%4!==2))return;
  const at=mol.atoms.map(a=>({...a,h:0,nb:[]}));
  for(const {a,b,order:o} of mol.bonds){
    at[a].nb.push({to:b,o});at[b].nb.push({to:a,o});
  }
  for(const a of at)if(a.el==='C'&&!a.charge)a.h=4-a.nb.reduce((n,e)=>n+e.o,0);
  const plane=cyclophane(at,core,true);
  if(plane)return [paracyclophane(plane.perimeter,adj),'Paracyclophane'];
  const result=helicene(at,core);
  if(result)return [coil(result.perimeter),'Helicene'];
}
