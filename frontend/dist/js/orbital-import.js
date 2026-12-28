// Read-only volumetric files. No labels, paths, scripts or commands from
// either source are reused as a native document or calculation request.
import {isElement,symbolOf,atomicNumber} from './elements.js';
import {cross,dot,sub,norm} from './conformer-data.js';
import {surface} from './orbital-field.js';
const bohr=.529177210903,ev=27.211386245988;
const fail=(code='field')=>{throw Error(code);};
const number=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eEdD][+-]?\d+)?$/;
function num(s,max=1e7){
  if(typeof s!=='string'||s.length>48||!number.test(s))fail();
  const n=Number(s.replace(/[dD]/,'e'));
  if(!Number.isFinite(n)||Math.abs(n)>max)fail();
  return n;
}
function integer(s,min,max){
  if(typeof s!=='string'||!/^[-+]?\d{1,9}$/.test(s))fail();
  const n=Number(s);if(n<min||n>max)fail('resolution');
  return n;
}
function reader(text){
  if(typeof text!=='string'||text.length>48*1024*1024||text.includes('\0'))fail('resolution');
  let at=text.charCodeAt(0)===0xfeff?1:0,lines=0;
  function line(){
    if(at>=text.length)return null;
    let end=text.indexOf('\n',at);
    if(end<0)end=text.length;
    if(end-at>8192||++lines>1500000)fail('resolution');
    const s=text.slice(at,end).trim();at=end+1;return s;
  }
  function next(){
    let v=line();while(v==='')v=line();return v;
  }
  const row=()=>{const s=next();if(!s)fail();return s.split(/\s+/);};
  return {line,next,row,offset:()=>at};
}
function displayModel(atoms,xyz,method){
  if(!atoms.length||atoms.length>320)fail('resolution');
  // Distance hints are display-only and cannot be written back as bonds.
  const radii={H:.31,B:.84,C:.76,N:.71,O:.66,F:.57,Si:1.11,P:1.07,S:1.05,Cl:1.02,
    Ge:1.20,As:1.19,Se:1.2,Br:1.2,Sn:1.39,Te:1.38,I:1.39};
  const bonds=[];
  for(let i=1;i<atoms.length;i++)for(let j=0;j<i;j++){
    const d=Math.hypot(...sub(xyz[i],xyz[j]));
    if(d<.18)fail();
    if(d<1.16*(radii[atoms[i][0]]+radii[atoms[j][0]]))bonds.push([j,i,1]);
  }
  return {atoms,bonds,conformers:[{xyz}],method,unassigned:0,imported:true};
}
export function readCube(text,{lengthUnit='auto'}={}){
  const r=reader(text);
  if(r.line()===null||r.line()===null)fail();
  const h=r.row();
  if(![4,5].includes(h.length))fail();
  const count=integer(h[0],-320,320);
  if(!count)fail();
  const origin=h.slice(1,4).map(x=>num(x,1e4));
  let sets=h[4]===undefined?1:integer(h[4],1,16);
  const vectors=[],n=[],signs=new Set();
  for(let i=0;i<3;i++){
    const f=r.row();if(f.length!==4)fail();
    const dim=integer(f[0],-1600,1600);
    if(Math.abs(dim)<2)fail();
    signs.add(Math.sign(dim));n.push(Math.abs(dim));
    vectors.push(f.slice(1).map(x=>num(x,100)));
  }
  if(signs.size!==1||!['auto','bohr','angstrom'].includes(lengthUnit)||lengthUnit==='auto'&&signs.has(-1))fail('units');
  const unit=lengthUnit==='angstrom'?1/bohr:1;
  for(const v of [origin,...vectors])for(let k=0;k<3;k++)v[k]*=unit;
  const [u,v,w]=vectors,det=dot(u,cross(v,w));
  if(Math.abs(det)<1e-10||vectors.some(p=>Math.hypot(...p)>20))fail('units');
  const atoms=[],xyz=[];
  for(let i=0;i<Math.abs(count);i++){
    const f=r.row();if(f.length!==5)fail();
    const s=symbolOf(integer(f[0],1,118));
    num(f[1],200);if(!isElement(s))fail();
    atoms.push([s,0,0]);xyz.push(f.slice(2).map(x=>num(x,1e4)*unit*bohr));
  }
  const model=displayModel(atoms,xyz,'CUBE');
  let pos=r.offset();
  const token=()=>{
    while(pos<text.length&&text.charCodeAt(pos)<=32)pos++;
    if(pos>=text.length)return null;
    const start=pos;
    while(pos<text.length&&text.charCodeAt(pos)>32){if(pos-start>48)fail();pos++;}
    return text.slice(start,pos);
  };
  let ids;
  if(count<0){
    if(sets!==1)fail();
    sets=integer(token(),1,16);
    ids=Array.from({length:sets},()=>integer(token(),0,1000000));
    if(new Set(ids).size!==sets)fail();
  }else ids=Array.from({length:sets},(_,i)=>i+1);
  const [nx,ny,nz]=n,size=nx*ny*nz;
  if(size*sets>3200000||size*sets>text.length)fail('resolution');
  const fields=ids.map(()=>new Float32Array(size)),maxima=ids.map(()=>0);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
    const idx=i+nx*(j+ny*k);
    for(let l=0;l<sets;l++){
      const val=num(token(),1e10);fields[l][idx]=val;
      maxima[l]=Math.max(maxima[l],Math.abs(val));
    }
  }
  if(token()!==null)fail();
  return {model,origin,vectors,volume:Math.abs(det),n,ids,fields,maxima,format:'cube'};
}

// surface() operates in the index frame. Transform points with the full
// affine lattice, normals with its inverse transpose, not a scalar step.
export function cubeSurface(cube,index,level){
  const {fields,origin,vectors,n}=cube;
  if(!Number.isSafeInteger(index)||!fields[index])fail();
  const [a,b,c]=vectors,d=dot(a,cross(b,c));
  const normal=[cross(b,c),cross(c,a),cross(a,b)].map(row=>row.map(x=>x/d));
  const mesh=surface({n,field:fields[index],step:1,origin:[0,0,0]},level),v=mesh.vertices;
  for(let i=0;i<v.length;i+=6){
    const xyz=[v[i],v[i+1],v[i+2]],g=[v[i+3],v[i+4],v[i+5]];
    const mul=(m,x,k)=>m[0][k]*x[0]+m[1][k]*x[1]+m[2][k]*x[2];
    const t=norm([0,1,2].map(k=>mul(normal,g,k)))||[0,0,1];
    for(let k=0;k<3;k++){v[i+k]=bohr*origin[k]+mul(vectors,xyz,k);v[i+k+3]=t[k];}
  }
  return mesh;
}

function shell(kind,atom,raw,orca){
  const power={s:0,p:1,d:2}[kind],fact=power===2?3:1;
  const overlap=terms=>{
    let n=0;
    for(const [a,x] of terms)for(const [b,y] of terms)
      n+=x*y*(Math.PI/(a+b))**1.5*fact/(2*(a+b))**power;
    return n;
  };
  const adjusted=raw.map(([a,c])=>[a,c*(2*a/Math.PI)**.75*Math.sqrt((4*a)**power/fact)]);
  // Some orca_2mkl files embed d primitive norms for xy. Our six-term
  // evaluator uses xx and applies sqrt(3) to the cross terms exactly once.
  // Require a matching writer marker, 5D tag and contraction integral.
  const choices=[raw,adjusted];
  if(orca&&power===2)choices.push(raw.map(([a,c])=>[a,c/Math.sqrt(3)]));
  const valid=choices.map(terms=>({terms,delta:Math.abs(overlap(terms)-1)}))
    .filter(x=>x.delta<=.002).sort((a,b)=>a.delta-b.delta);
  if(!valid.length||valid.slice(1).some(x=>x.terms.some((v,i)=>Math.abs(v[1]-valid[0].terms[i][1])>1e-4)))fail('basis');
  return {kind,atom,terms:valid[0].terms};
}
function convertBasis(row,shells,spherical){
  if(!spherical)return row;
  const a=[];let start=0;
  for(const s of shells){
    const n={s:1,p:3,d:5}[s.kind];
    if(n===5){
      const [m0,p1,m1,p2,m2]=row.slice(start,start+5);
      a.push(-.5*m0+Math.sqrt(.75)*p2,-.5*m0-Math.sqrt(.75)*p2,m0,m2,p1,m1);
    }else a.push(...row.slice(start,start+n));
    start+=n;
  }
  return a;
}

// Molden normally supplies Ene in Hartree. A title can explicitly reuse
// the field for occupation numbers or give another unit. Keep that label
// unconverted, including single-MO files where a pattern across several
// occupations cannot be checked. Never infer a unit from the sign alone.
function ambiguousTitle(lines){
  const caption=lines.join(' ').normalize('NFKC').replace(/[_‐‑–-]/gu,' ');
  if(/\b(?:natural\s+(?:(?:spin|transition|atomic|bond|localized|molecular|alpha|beta)\s+)*orbitals?|ntos?|nsos?|noons?)\b/i.test(caption))return true;
  // A title like "MO (eV)" or "Units: eV" can omit the name
  // of the Ene field altogether. A conflicting unit always takes priority.
  if(/\b(?:[μµmk]?ev|electron\s*volts?|(?:kilo)?joules?|k?j|k?cal|rydbergs?|ry|m(?:ha|eh|hartrees?))\b|\bcm\s*\^?\s*[− -]\s*1\b/i.test(caption))return true;
  const energy=/\b(?:ene(?:rgy|rgies)?|eigenvalues?)\b/i;
  if(!energy.test(caption))
    return /^(?:(?:electron|orbital|mo)\s+)?(?:occupations?|occupancy|occupancies|populations?)(?:\s+numbers?)?\b/i.test(caption);
  if(/\b(?:not\s+(?:an?\s+)?(?:orbital\s+)?energ(?:y|ies)|orbital\s+(?:index|indices|numbers?)|singular\s+values?|density\s+eigenvalues?|arbitrary\s+units?)\b/i.test(caption))return true;
  // Do not mistake "Ene (Eh), Occup (electrons)" for an assignment of
  // occupations to Ene. Remove only the explicitly identified energy field.
  const remaining=caption.replace(/\b(?:ene(?:rgy|rgies)?|eigenvalues?)\b\s*(?:(?:in|is|are|=|:)\s*)?[(\[]?\s*(?:hartrees?|eh|a\.?\s*u|atomic\s+units?)\b/gi,'');
  return energy.test(remaining)&&/\b(?:occs?|occup|occupations?|occupancy|occupancies|populations?)\b/i.test(remaining);
}
export function readMolden(text){
  if(text.length>32*1024*1024)fail('resolution');
  const r=reader(text);
  if(!/^\[molden format\]$/i.test(r.next()))fail();
  let line=r.next(),orca=false,unclearTitle=false;
  if(/^made by pyscf v\[[0-9a-z_.+-]{1,48}\]$/i.test(line))line=r.next();
  if(/^\[title\]$/i.test(line)){
    const captions=[];
    for(let n=0;n<16;n++){
      line=r.next();if(!line||line.startsWith('['))break;
      if(/^molden file created by orca_2mkl\b/i.test(line))orca=true;
      captions.push(line);
    }
    unclearTitle=ambiguousTitle(captions);
  }
  const m=line?.match(/^\[atoms\]\s*\(?(au|angs|angstroms)\)?$/i);
  if(!m)fail('units');
  const factor=m[1].toLowerCase()==='au'?bohr:1,atoms=[],xyz=[];
  while((line=r.next())&&!line.startsWith('[')){
    const f=line.split(/\s+/),id=atoms.length+1;
    if(f.length!==6||integer(f[1],1,320)!==id)fail();
    const s=symbolOf(integer(f[2],1,118));
    if(!isElement(s)||s.toLowerCase()!==f[0].replace(/\d+$/,'').toLowerCase())fail();
    atoms.push([s,0,0]);xyz.push(f.slice(3).map(x=>num(x,1e4)*factor));
  }
  const model=displayModel(atoms,xyz,'Molden');
  // Core / pseudo / nval contain no additional geometry or coefficients.
  // Their presence never authorizes an all-electron interpretation.
  const pseudo=/^\[core\]$/i.test(line);
  if(pseudo){
    for(let n=0;n<1000&&line;n++){
      if(/^\[gto\]$/i.test(line))break;
      if(line.startsWith('[')&&!/^\[(?:core|pseudo|nval)\]$/i.test(line))fail('basis');
      line=r.next();
    }
  }
  let spherical=false,declared=false;
  function angular(){
    // PySCF declares unused high-angular conventions. Actual f/g shells
    // still fail at the GTO parser below.
    if(!/^\[(?:5d|6d|5d7f|5d10f|7f|10f|9g|15g)\]$/i.test(line))return false;
    if(/^\[[56]d/i.test(line)){
      if(declared)fail('basis');spherical=line[1]==='5';declared=true;
    }
    line=r.next();return true;
  }
  while(angular()){}
  if(!/^\[gto\]$/i.test(line))fail('basis');
  const shells=[];let atom=-1,terms=0;
  while((line=r.next())&&!line.startsWith('[')){
    const parts=line.toLowerCase().split(/\s+/);
    if(parts.length===2&&parts[1]==='0'&&/^\d+$/.test(parts[0])){
      if(Number(parts[0])!==atom+2||atom>=0&&shells.at(-1)?.atom!==atom||++atom>=atoms.length)fail('basis');
      continue;
    }
    if(parts.length!==3||atom<0||!['s','p','sp','d'].includes(parts[0])||num(parts[2])!==1)fail('basis');
    const kinds=[...parts[0]],k=integer(parts[1],1,32),rows=[];
    terms+=k*kinds.length;
    if(terms>2600||shells.length>=480)fail('resolution');
    for(let a=0;a<k;a++){
      const f=r.row();if(f.length!==1+kinds.length)fail('basis');
      const row=f.map(x=>num(x,1e6));if(row[0]<1e-6)fail('basis');rows.push(row);
    }
    for(const [i,kind] of kinds.entries())shells.push({kind,atom,raw:rows.map(row=>[row[0],row[i+1]])});
  }
  while(angular()){}
  if(!/^\[mo\]$/i.test(line)||atom!==atoms.length-1||shells.at(-1)?.atom!==atom)fail('basis');
  for(const [i,s] of shells.entries())shells[i]=shell(s.kind,s.atom,s.raw,orca&&declared&&spherical);
  const cols=shells.reduce((n,s)=>n+{s:1,p:3,d:spherical?5:6}[s.kind],0);
  if(cols<1||cols>900)fail('resolution');
  const entries=[],serial={α:0,β:0};
  line=r.next();
  while(line!=null){
    if(entries.length>=1200||cols*(entries.length+1)>750000)fail('resolution');
    const fields=Object.create(null);
    while(line&&/^[a-z]+\s*=/i.test(line)){
      const match=line.match(/^(sym|ene|spin|occup)\s*=\s*(.{1,96})$/i);
      if(!match||Object.hasOwn(fields,match[1].toLowerCase()))fail();
      fields[match[1].toLowerCase()]=match[2].trim();line=r.next();
    }
    const {spin,ene,occup}=fields;
    if(!/^(alpha|beta)$/i.test(spin))fail();
    const eneRaw=num(ene,1e5),occupation=num(occup,2.000001);
    if(occupation<0)fail();
    const row=[];
    for(let i=1;i<=cols;i++){
      const f=line?.split(/\s+/);
      if(f?.length!==2||integer(f[0],1,cols)!==i)fail('basis');
      row.push(num(f[1],1e4));line=r.next();
    }
    if(!row.some(x=>x!==0))fail('basis');
    const channel=spin.toLowerCase()==='alpha'?'α':'β';
    entries.push({eneRaw,energy:eneRaw*ev,occupation,spin:channel,ordinal:++serial[channel],coeff:convertBasis(row,shells,spherical)});
  }
  const both=entries.some(x=>x.spin==='β');
  if(!entries.length||both&&(!entries.some(x=>x.spin==='α')||entries.some(x=>x.occupation>1.000001)))fail();
  // Some natural-orbital writers store density eigenvalues in Ene.
  // Do not assign energy units to a raw field whose role is ambiguous.
  const ambiguousEnergy=unclearTitle||entries.every(e=>e.eneRaw===0)||
    entries.length>1&&[1,.5].some(f=>entries.every(e=>Math.abs(e.eneRaw-f*e.occupation)<=1e-7));
  if(ambiguousEnergy)for(const e of entries)e.energy=null;
  return {format:'molden',model,shells,entries,spherical,pseudo,both,ambiguousEnergy};
}
