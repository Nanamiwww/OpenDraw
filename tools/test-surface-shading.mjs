// An analytic field lets us distinguish the light direction from surface
// placement. The domain is in bohr, displayed vertices in Angstrom.
import assert from 'node:assert/strict';
import {surface} from '../frontend/dist/js/orbital-field.js';
const bohr=.529177210903;
function check({n,origin,step,fn,gradient,level,tol}){
  const [nx,ny,nz]=n,field=new Float64Array(nx*ny*nz);
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const [x,y,z]=[i,j,k].map((v,a)=>origin[a]+v*step);
    field[i+nx*(j+ny*k)]=fn(x,y,z);
  }
  const input={n,origin,step,field},copy=field.slice();
  const {vertices,faces}=surface(input,level);
  assert.deepEqual(field,copy);assert(vertices.length>0&&vertices.length%6===0);
  assert(faces.length>0&&faces.length%3===0);
  for(const v of faces)assert(v<vertices.length/6);
  let worst=0;
  for(let p=0;p<vertices.length;p+=6){
    const xyz=Array.from(vertices.subarray(p,p+3),v=>v/bohr),dir=vertices.subarray(p+3,p+6);
    const g=gradient(...xyz),scale=-Math.sign(level)/Math.hypot(...g);
    const angle=Math.hypot(...g.map((v,i)=>v*scale-dir[i]));
    assert(Number.isFinite(angle));worst=Math.max(worst,angle);
    assert(Math.abs(Math.hypot(...dir)-1)<1e-6);
    for(let i=0;i<3;i++)assert(xyz[i]>=origin[i]-1e-6&&xyz[i]<=origin[i]+step*(n[i]-1)+1e-6);
  }
  assert(worst<=tol,'normal error '+worst+' exceeds '+tol);
  return vertices.length/6;
}
let count=0;
for(const sign of [-1,1]){
  const sphere={origin:[-1.35,-1.21,-1.17],step:.13,
    fn:(x,y,z)=>sign*(1-x*x-1.3*y*y-.8*z*z+.2*x*y),
    gradient:(x,y,z)=>[sign*(-2*x+.2*y),sign*(-2.6*y+.2*x),-1.6*z*sign],
    level:.19*sign,tol:2e-6};
  count+=check({...sphere,n:[22,21,19]});
  count+=check({...sphere,n:[13,16,11]}); // boundary cuts an ellipsoid
  for(const n of [[2,8,11],[8,2,11],[8,11,2],[3,4,7]]){
    const center=n.map(v=>(1-v)*.5);
    count+=check({n,origin:center,step:1,fn:(x,y,z)=>.27*x-.47*y+.71*z,
      gradient:()=>[.27,-.47,.71],level:sign*.026,tol:1e-6});
  }
}
console.log('Unchanged inputs, finite normal directions and in-range face indices on '+count+' analytic vertices.');
