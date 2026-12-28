// Public text fixtures are optional. Do not execute their contents, fetch
// resources, copy input paths into results, or invoke external processors.
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {readCube,readMolden,cubeSurface} from '../frontend/dist/js/orbital-import.js';
import {edgeMaximum,gridStats,sampledOrbital} from '../frontend/dist/js/orbital-sampling.js';

const cases=JSON.parse(readFileSync(new URL('./quantum-fields-public-samples.json',import.meta.url),'utf8'));
const dir=process.env.OPENDRAW_TEST_QC_FIELDS;
assert.equal(cases.length,17);
for(const k of ['id','url','sha256'])assert.equal(new Set(cases.map(c=>c[k])).size,cases.length);
for(const s of cases){
  assert.match(s.id,/^[cm]\d\d$/);
  assert.match(s.url,/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/blob\/[0-9a-f]{40}\/[^\s?#]+$/);
  assert.match(s.sha256,/^[0-9a-f]{64}$/);
  assert.ok(Number.isSafeInteger(s.bytes)&&s.bytes>0&&s.bytes<2*1024*1024);
}
if(!dir){
  if(process.argv.includes('--json'))throw Error('OPENDRAW_TEST_QC_FIELDS must point to the verified files.');
  console.log('Public field manifest checked. Original CUBE/Molden checks skipped (OPENDRAW_TEST_QC_FIELDS unset).');
  process.exit(0);
}
const raw={},ledger=new Map(),source=new Map(),refs=new Map();
for(const s of cases){
  const file=join(dir,s.id+(s.id.startsWith('c')?'.cube':'.molden'));
  assert.equal(statSync(file).size,s.bytes,s.id+' bytes');
  const buf=readFileSync(file);
  assert.equal(createHash('sha256').update(buf).digest('hex'),s.sha256,s.id+' digest');
  raw[s.id]=buf.toString('utf8');
  ledger.set(s.id,{...s});
}
const approx=(a,b,tol,label)=>assert.ok(Math.abs(a-b)<=tol,label+'  '+a+' vs '+b);
const dot=(x,y)=>x.reduce((a,v,i)=>a+v*y[i],0);
const unit=x=>x.map(v=>v/Math.hypot(...x));

// Independent check for the pinned, dense s/p/d fixtures only. It uses
// analytic Gaussian pair integrals over all space, not the display grid.
const BOHR=.529177210903,EV=27.211386245988;
const choose=[[1],[1,1],[1,2,1]];
function oneDim(a,b,na,nb,p,mu){
  let total=0;
  for(let i=0;i<=na;i++)for(let j=0;j<=nb;j++){
    const degree=i+j;
    if(degree%2)continue;
    const moment=degree===4?3/(4*p*p):degree===2?.5/p:1;
    total+=choose[na][i]*choose[nb][j]*(mu-a)**(na-i)*(mu-b)**(nb-j)*moment;
  }
  return total;
}
function overlap(a,b){
  let sum=0;
  for(const [u,cu] of a.terms)for(const [v,cv] of b.terms){
    const p=u+v;
    const r2=a.at.reduce((s,x,j)=>s+(x-b.at[j])**2,0);
    let poly=0;
    for(const x of a.poly)for(const y of b.poly){
      let q=x[3]*y[3];
      for(let k=0;k<3;k++)q*=oneDim(a.at[k],b.at[k],x[k],y[k],p,(u*a.at[k]+v*b.at[k])/p);
      poly+=q;
    }
    sum+=cu*cv*(Math.PI/p)**1.5*Math.exp(-u*v*r2/p)*poly;
  }
  return sum;
}
function angular(kind,pure){
  const h=Math.sqrt(3);
  if(kind==='s')return [[[0,0,0,1]]];
  if(kind==='p')return [[[1,0,0,1]],[[0,1,0,1]],[[0,0,1,1]]];
  assert.equal(kind,'d');
  const xy=[[1,1,0,h]],xz=[[1,0,1,h]],yz=[[0,1,1,h]];
  return pure?[[[0,0,2,1],[2,0,0,-.5],[0,2,0,-.5]],xz,yz,[[2,0,0,h/2],[0,2,0,-h/2]],xy]:
    [[[2,0,0,1]],[[0,2,0,1]],[[0,0,2,1]],xy,xz,yz];
}
function referenceMolden(text,id){
  const chunks=text.trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const at=chunks.findIndex(s=>/^\[atoms\]/i.test(s)),gto=chunks.indexOf('[GTO]'),mo=chunks.indexOf('[MO]');
  assert.ok(at>0&&gto>at&&mo>gto);
  const inAng=/Angs/i.test(chunks[at]);
  const xyz=chunks.slice(at+1,gto).map(s=>s.split(/\s+/).slice(3).map(x=>Number(x)/(inAng?BOHR:1)));
  const embedded=['m01','m02','m05'].includes(id),pure=chunks.some(x=>/^\[5d/i.test(x));
  const ao=[],shellChecks=[];
  let atom;
  for(let i=gto+1;i<mo&&!chunks[i].startsWith('[');i++){
    const [kind,n]=chunks[i].split(/\s+/);
    if(n==='0'){atom=xyz[Number(kind)-1];continue;}
    const raw=chunks.slice(i+1,i+1+Number(n)).map(s=>s.split(/\s+/).map(x=>Number(x.replace(/d/i,'E'))));i+=+n;
    const polys=angular(kind,pure);
    for(const poly of polys){
      const terms=raw.map(([a,c])=>{
        const primitive={at:atom,poly,terms:[[a,1]]};
        return [a,embedded?c:c/Math.sqrt(overlap(primitive,primitive))];
      });
      const v={at:atom,terms,poly},diag=overlap(v,v);
      if(poly===polys[0])shellChecks.push([kind,diag]);
      for(const row of terms)row[1]/=Math.sqrt(diag);
      ao.push(v);
    }
  }
  const entries=[];
  for(let i=mo+1;i<chunks.length;){
    assert.match(chunks[i++],/^Sym\s*=/i);
    const e=Number(chunks[i++].split('=')[1]),spin=chunks[i++].split('=')[1].trim().toLowerCase();
    const occupation=Number(chunks[i++].split('=')[1]);
    const coeff=ao.map((_,j)=>{
      const [n,c]=chunks[i++].split(/\s+/);
      assert.equal(+n,j+1);return Number(c.replace(/d/i,'E'));
    });
    entries.push({e,spin:spin==='alpha'?'α':'β',occupation,coeff});
  }
  const matrix=ao.map(a=>ao.map(b=>overlap(a,b)));
  const norms=entries.map(({coeff:c})=>c.reduce((total,x,i)=>
    total+x*c.reduce((v,y,j)=>v+y*matrix[i][j],0),0));
  function value(index,p){
    const coeff=entries[index].coeff;
    return ao.reduce((sum,a,k)=>{
      const [x,y,z]=p.map((q,j)=>q-a.at[j]),r2=x*x+y*y+z*z;
      const radial=a.terms.reduce((s,[e,c])=>s+c*Math.exp(-e*r2),0);
      const poly=a.poly.reduce((s,[i,j,l,c])=>s+c*x**i*y**j*z**l,0);
      return sum+coeff[k]*radial*poly;
    },0);
  }
  return {xyz,entries,norms,value,shellChecks,pure,columns:ao.length};
}

// Independently differentiate the local Lagrange interpolant. Choose a
// two-, three- or five-node neighbourhood as specified by the shading
// scheme. Do not import the renderer's finite difference coefficients.
function slope(field,offset,stride,index,n){
  const size=n===2?2:Math.min(index,n-1-index)>=2?5:3;
  const first=Math.max(0,Math.min(n-size,index-Math.floor(size/2)))-index;
  const nodes=Array.from({length:size},(_,j)=>first+j);
  let value=0;
  for(const x of nodes){
    let derivative=0;
    for(const y of nodes)if(x!==y){
      let term=1/(x-y);
      for(const z of nodes)if(z!==x&&z!==y)term*=-z/(x-z);
      derivative+=term;
    }
    value+=derivative*field[offset+x*stride];
  }
  return value;
}
// Compute the skew cell's mean edge intersection in physical coordinates.
// Check directional derivatives along all three lattice vectors at that
// position, independently of the renderer's inverse-transpose transform.
function verifySkew(mesh,c,level){
  const [nx,ny,nz]=c.n,field=c.fields[0],v=mesh.vertices;
  let n=0,maxPointError=0,maxNormalError=0;
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    const corners=[];
    for(let x=0;x<2;x++)for(let y=0;y<2;y++)for(let z=0;z<2;z++){
      const u=[i+x,j+y,k+z],offset=u[0]+nx*(u[1]+ny*u[2]);
      corners.push({bits:[x,y,z],u,offset,f:field[offset],p:c.origin.map((q,a)=>BOHR*(q+u.reduce((s,r,b)=>s+r*c.vectors[b][a],0)))});
    }
    const hits=[],mix=[0,0,0];
    for(const a of corners)for(const b of corners){
      if(a.f>level||b.f<=level||a.bits.reduce((s,x,t)=>s+Math.abs(x-b.bits[t]),0)!==1)continue;
      const r=(level-a.f)/(b.f-a.f);
      for(let t=0;t<3;t++)mix[t]+=(1-r)*a.bits[t]+r*b.bits[t];
      hits.push(a.p.map((x,t)=>(1-r)*x+r*b.p[t]));
    }
    if(!hits.length)continue;
    const p=[0,1,2].map(k=>hits.reduce((s,q)=>s+q[k],0)/hits.length);
    const g=[1,nx,nx*ny].map((stride,k)=>corners.reduce((s,q)=>{
      const weight=q.bits.reduce((w,b,t)=>w*(b?mix[t]:hits.length-mix[t])/hits.length,1);
      return s+weight*slope(field,q.offset,stride,q.u[k],c.n[k]);
    },0));
    const observed=[...v.slice(n*6+3,n*6+6)];
    approx(Math.hypot(...observed),1,1e-6,'unit normal');
    const direction=unit(c.vectors.map(a=>dot(a,observed)));
    maxNormalError=Math.max(maxNormalError,...unit(g).map((x,k)=>Math.abs(x+direction[k])));
    maxPointError=Math.max(maxPointError,...p.map((x,k)=>Math.abs(v[6*n+k]-x)));
    n++;
  }
  assert.equal(v.length,n*6);assert.ok(n>100&&mesh.faces.length>100);
  assert.ok(maxPointError<2e-6&&maxNormalError<1e-6,JSON.stringify({maxPointError,maxNormalError}));
  return {vertices:n,maxPointError,maxNormalError};
}
function cubeChecks(id){
  const text=raw[id],entry=ledger.get(id);
  if(id==='c04'){
    // It declares three atoms but jumps straight to the scalar values.
    assert.equal(text.split(/\r?\n/)[6].trim().split(/\s+/).length,6);
    assert.throws(()=>readCube(text),/^Error: field$/);entry.outcome='incomplete-atom-table';return;
  }
  if(id==='c03')assert.throws(()=>readCube(text),/^Error: units$/);
  const ang=id==='c03',c=readCube(text,ang?{lengthUnit:'angstrom'}:{});
  const lines=text.trimEnd().split(/\r?\n/).slice(2).map(row=>row.trim().split(/\s+/).map(Number));
  const [header,...rest]=lines,nAtoms=Math.abs(header[0]),A=rest.slice(0,3).map(x=>x.slice(1)),u=ang?1:BOHR;
  assert.deepEqual(c.n,rest.slice(0,3).map(r=>Math.abs(r[0])));
  assert.equal(c.model.atoms.length,nAtoms);
  for(let i=0;i<3;i++){
    approx(c.origin[i]*BOHR,header[i+1]*u,1e-12,'origin');
    for(let j=0;j<3;j++)approx(c.vectors[i][j]*BOHR,A[i][j]*u,1e-12,'grid vector');
  }
  for(let a=0;a<nAtoms;a++)for(let j=0;j<3;j++)
    approx(c.model.conformers[0].xyz[a][j],rest[3+a][2+j]*u,1e-12,'atom position');
  const [[a,b,d],[e,f,g],[h,i,j]]=A;
  const determinant=a*(f*j-g*i)-b*(e*j-g*h)+d*(e*i-f*h);
  approx(c.volume,Math.abs(determinant)*(u/BOHR)**3,1e-11,'voxel volume');
  const [nx,ny,nz]=c.n,field=c.fields[0],vals=rest.slice(3+nAtoms).flat();
  if(header[0]<0)assert.deepEqual(vals.splice(0,2),[1,21]);
  assert.deepEqual(c.ids,[id==='c05'?21:1]);assert.equal(vals.length,nx*ny*nz);
  let max=0,edge=0,l2=0;
  for(let t=0;t<vals.length;t++){
    const x=Math.floor(t/(ny*nz)),y=Math.floor(t/nz)%ny,z=t%nz,s=vals[t];
    assert.equal(field[x+nx*(y+ny*z)],Math.fround(s));
    max=Math.max(max,Math.abs(s));l2+=s*s*c.volume;
    if(!x||!y||!z||x===nx-1||y===ny-1||z===nz-1)edge=Math.max(edge,Math.abs(Math.fround(s)));
  }
  assert.equal(c.maxima[0],max);assert.equal(edgeMaximum({field,n:c.n}),edge);
  const level=id==='c02'?.1:.03;
  const pos=cubeSurface(c,0,level);
  assert.ok(pos.faces.length);
  if(id==='c02')entry.affine=verifySkew(pos,c,level);
  if(id==='c05'){
    const neg=cubeSurface(c,0,-level);
    assert.ok(neg.faces.length);approx(l2,1,.001,'benzene orbital integral');
    entry.integral=l2;entry.triangles=[pos.faces.length/3,neg.faces.length/3];
  }
  Object.assign(entry,{outcome:ang?'explicit-angstrom':'read',n:c.n,ids:c.ids,originBohr:c.origin,
    vectorsBohr:c.vectors,volumeBohr3:c.volume,edge,maximum:max});
  source.set(id,c);
}
for(const id of Object.keys(raw).filter(k=>k.startsWith('c')))cubeChecks(id);
const manual=source.get('c03'),ordinary=source.get('c06');
assert.deepEqual(manual.fields[0],ordinary.fields[0]);
for(let i=0;i<3;i++){
  approx(manual.origin[i],ordinary.origin[i],.00008,'paired origin');
  for(let j=0;j<3;j++)approx(manual.vectors[i][j],ordinary.vectors[i][j],2e-6,'paired vectors');
  for(const [k,x] of manual.model.conformers[0].xyz.entries())
    approx(x[i],ordinary.model.conformers[0].xyz[k][i],1e-6,'paired atom');
}


// Cover all printed coefficient vectors with the analytic reference.
// For grid checks, probe the occupied edge and a virtual in each channel,
// plus the most prominent coefficient of each d component.
function sampleSelection(ref,id){
  const selected=new Set();
  for(const spin of ['α','β']){
    const i=ref.entries.findLastIndex(e=>e.spin===spin&&e.occupation>1e-5);
    if(i<0)continue;
    selected.add(i);
    if(ref.entries[i+1]?.spin===spin)selected.add(i+1);
  }
  if(ref.shellChecks.some(r=>r[0]==='d')){
    let col=0;
    for(const [kind] of ref.shellChecks){
      const len=kind==='d'?ref.pure?5:6:kind==='s'?1:3;
      if(kind==='d')for(let j=col;j<col+len;j++){
        let index=0;
        for(const [k,e] of ref.entries.entries())
          if(Math.abs(e.coeff[j])>Math.abs(ref.entries[index].coeff[j]))index=k;
        selected.add(index);
      }
      col+=len;
    }
  }
  if(id==='m03'||id==='m09')selected.add(0);
  return [...selected];
}
function probeField(m,ref,id,index){
  const e=m.entries[index],result={external:true,mos:[e.coeff],shells:m.shells,start:index};
  const g=sampledOrbital(m.model,0,result,index,.03,false),stats=gridStats(g);
  const [nx,ny]=g.n;
  let maxError=0,peak=0,probes=0;
  for(const centre of ref.xyz){
    for(const d of [[0,0,0],[.29,.11,-.32],[-.5,.42,.19],[1.31,.79,.38],[-.33,1.82,.73],[.81,-.11,-1.42]]){
      const q=centre.map((v,k)=>Math.round((v+d[k]-g.origin[k])/g.step));
      assert.ok(q.every((n,k)=>n>=0&&n<g.n[k]));
      const reference=ref.value(index,q.map((n,k)=>g.origin[k]+n*g.step));
      const field=g.field[q[0]+nx*(q[1]+ny*q[2])];
      maxError=Math.max(maxError,Math.abs(reference-field));peak=Math.max(peak,Math.abs(reference));probes++;
    }
  }
  assert.ok(maxError<.00002,id+' pointwise amplitude error '+maxError);
  assert.ok(peak>1e-6,id+' all probes negligible');
  return {spin:e.spin,ordinal:e.ordinal,occupation:e.occupation,eneRaw:e.eneRaw,energyEV:e.energy,
    probes,maxError,peak,previewIntegral:stats.integral,previewStep:stats.step};
}
for(const id of Object.keys(raw).filter(k=>k.startsWith('m'))){
  const entry=ledger.get(id),text=raw[id];
  if(id==='m07'){
    assert.match(text,/^\s*f\s+\d+\s+1\.0\s*$/im);
    assert.throws(()=>readMolden(text),/^Error: basis$/);entry.outcome='actual-f-shell';continue;
  }
  const ref=referenceMolden(text,id),m=readMolden(text);
  source.set(id,m);refs.set(id,ref);
  const counts={α:0,β:0};
  assert.equal(m.spherical,ref.pure);
  assert.equal(m.model.conformers[0].xyz.length,ref.xyz.length);
  for(const [i,p] of ref.xyz.entries())for(const [k,x] of p.entries())
    approx(m.model.conformers[0].xyz[i][k],x*BOHR,1e-10,id+' coordinate');
  assert.equal(m.entries.length,ref.entries.length);
  assert.equal(m.ambiguousEnergy,id==='m09');
  const normError=Math.max(...ref.norms.map(v=>Math.abs(v-1)));
  assert.ok(normError<2e-5,id+' analytic squared norm error '+normError);
  for(const [k,x] of ref.entries.entries()){
    const e=m.entries[k];
    assert.equal(e.spin,x.spin);assert.equal(e.occupation,x.occupation);
    assert.equal(e.ordinal,++counts[x.spin]);
    assert.equal(e.eneRaw,x.e);
    if(id==='m09'){
      approx(x.e,x.occupation/2,1e-12,'natural occupations');
      assert.equal(e.energy,null);
    }else approx(e.energy,x.e*EV,1e-9,'orbital energy');
  }
  assert.equal(m.both,counts.β>0);
  for(const [kind,overlap] of ref.shellChecks)
    approx(overlap,kind==='d'&&['m02','m05'].includes(id)?3:1,.002,id+' input contraction');
  const checked=sampleSelection(ref,id).map(i=>probeField(m,ref,id,i));
  Object.assign(entry,{outcome:id==='m09'?'Ene-unverified':'read',counts,columns:ref.columns,
    shells:ref.shellChecks.map(p=>p[0]).join(''),spherical:m.spherical,normError,checked});
}
assert.deepEqual(ledger.get('m05').counts,{α:42,β:42});
assert.deepEqual(ledger.get('m10').counts,{α:60,β:60});
assert.throws(()=>readMolden(raw.m02.replace('orca_2mkl','unknown_writer')),/^Error: basis$/);
assert.throws(()=>readMolden(raw.m05.replace('[5D]','[6D]')),/^Error: basis$/);
assert.throws(()=>readMolden(raw.m06.replace('made by pyscf','arbitrary title')));
assert.throws(()=>readMolden(raw.m11.replace('[6d]','[5d]')),/^Error: (?:basis|field)$/);

// A producer may reverse the phase of a whole orbital. Choose one global
// sign per MO. Never realign separate lobes, shells or sample points.
const pairChecks=[];
for(const [left,right] of [['m02','m03'],['m03','m06'],['m04','m11']]){
  const a=refs.get(left),b=refs.get(right);
  assert.equal(a.entries.length,b.entries.length);
  let maxError=0,flipped=0;
  for(const [k,v] of a.entries.entries()){
    approx(v.e,b.entries[k].e,2e-5,left+'/'+right+' eigenvalue');
    let same=0,opposite=0;
    for(let i=0;i<48;i++){
      const point=[2+Math.sin(i*.71)*2.47,Math.cos(i*.67)*1.94,Math.sin(i*2.79)*2.19];
      const x=a.value(k,point),y=b.value(k,point);
      same=Math.max(same,Math.abs(x-y));opposite=Math.max(opposite,Math.abs(x+y));
    }
    if(opposite<same)flipped++;
    maxError=Math.max(maxError,Math.min(same,opposite));
  }
  assert.ok(maxError<1e-6);
  pairChecks.push({left,right,orbitals:a.entries.length,pointsPerMO:48,flipped,maxError});
}


// Exercise the actual module worker against verified text. Its messages
// are synchronous today. Keep the test valid if processing becomes async.
const oldSelf=globalThis.self;
let reply,serial=0;
globalThis.self={postMessage:v=>{reply=v;}};
const bytes=id=>new TextEncoder().encode(raw[id]);
const ask=async request=>{
  reply=null;
  await globalThis.self.onmessage({data:{...request,id:++serial}});
  assert.equal(reply?.id,serial);return reply;
};
try{
  await import('../frontend/dist/js/orbital-file-worker.js');
  assert.equal((await ask({bytes:bytes('c03'),cube:true,unit:'auto'})).error,'units');
  assert.equal((await ask({index:0,level:.03})).error,'field');
  const recovered=await ask({reload:true,cube:true,unit:'angstrom'});
  assert.deepEqual(recovered.meta.n,[6,6,6]);
  const benzene=await ask({bytes:bytes('c05'),cube:true,unit:'auto'});
  assert.deepEqual(benzene.meta.ids,[21]);
  const pair=await ask({index:0,level:.03});
  assert.deepEqual(pair.pair.map(p=>p.faces.length/3),ledger.get('c05').triangles);
  assert.ok((await ask({index:0,level:.03,exportCube:true})).error);
  assert.equal((await ask({bytes:bytes('m07'),cube:false})).error,'basis');
  assert.ok((await ask({index:0,level:.03})).error);
  for(const [id,idx] of [['m03',0],['m04',18],['m05',52],['m09',8],['m10',93]]){
    const m=source.get(id),entry=ledger.get(id),e=m.entries[idx],ref=refs.get(id);
    const {meta}=await ask({bytes:bytes(id),cube:false});
    assert.equal(meta.ambiguousEnergy,id==='m09');
    assert.equal(meta.both,m.both);
    const row=meta.entries[idx];
    assert.equal(row.ordinal,e.ordinal);assert.equal(row.energy,e.energy);assert.equal(row.eneRaw,e.eneRaw);
    assert.ok(!('coeff'in row));
    const drawn=await ask({index:idx,level:.03});
    assert.ifError(drawn.error);
    assert.ok(drawn.pair.some(mesh=>mesh.faces.length));
    const stats=drawn.stats;
    assert.ok(Math.abs(stats.integral-1)<=.025,id+' norm');
    if(id==='m03')assert.ok(stats.step<=.12&&Math.abs(stats.integral-1)<.01);
    entry.worker={spin:e.spin,ordinal:e.ordinal,step:stats.step,integral:stats.integral};
    if(id!=='m10'&&id!=='m09')continue;
    const saved=await ask({index:idx,level:.03,fine:true,exportCube:true});
    assert.ifError(saved.error);
    const file=new TextDecoder().decode(saved.bytes),title=file.slice(0,file.indexOf('\n'));
    if(id==='m09'){
      assert.ok(title.includes('Ene='+e.eneRaw+' (unverified)'));assert.doesNotMatch(title,/\beV\b/);
    }else{
      assert.match(title,/\bbeta MO 34\s+-10\.479105 eV$/);assert.doesNotMatch(title,/MO 94/);
    }
    const grid=readCube(file);
    assert.equal(grid.model.atoms.length,m.model.atoms.length);
    const [nx,ny,nz]=grid.n;
    let maxError=0;
    for(const [j,atom] of ref.xyz.entries()){
      const off=[.27,.51,-.39].map((v,k)=>v+atom[k]);
      const q=off.map((v,k)=>Math.round((v-grid.origin[k])/grid.vectors[k][k]));
      assert.ok(q.every((i,k)=>i>=0&&i<grid.n[k]));
      const point=grid.origin.map((v,k)=>v+grid.vectors[k][k]*q[k]);
      const error=Math.abs(ref.value(idx,point)-grid.fields[0][q[0]+nx*(q[1]+ny*q[2])]);
      maxError=Math.max(maxError,error);
      for(let k=0;k<3;k++)approx(grid.model.conformers[0].xyz[j][k],atom[k]*BOHR,5e-8,'saved atom');
    }
    assert.ok(maxError<2e-5,id+' exported point error '+maxError);
    entry.worker.export={title,n:[nx,ny,nz],maxError};
  }
}finally{
  if(oldSelf===undefined)delete globalThis.self;else globalThis.self=oldSelf;
}
const output=[...ledger.values()],allChecks=output.flatMap(v=>v.checked??[]);
const summary={
  originals:cases.length,parsedCubes:output.filter(v=>v.n).length,parsedMolden:refs.size,
  orbitals:[...refs.values()].reduce((s,x)=>s+x.entries.length,0),
  sampledOrbitals:allChecks.length,signedSamples:allChecks.reduce((s,q)=>s+q.probes,0),
  maxSampleError:Math.max(...allChecks.map(q=>q.maxError))
};
assert.equal(summary.parsedCubes,5);assert.equal(summary.parsedMolden,10);
if(process.argv.includes('--json'))console.log(JSON.stringify({summary,pairChecks,results:output},null,2));
else console.log('Verified public CUBE/Molden files, full-space norms, signed amplitudes, affine surfaces and worker exports.',summary);
