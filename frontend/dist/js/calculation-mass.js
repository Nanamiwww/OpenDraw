// Gaussian's default nuclear masses use a principal isotope. ORCA's
// ordinary Cartesian (a.u.) print instead uses average atomic weights.
// Compare the identity of every centre, never a molecular mass alone.
import {atomicNumber,ELEMENTS,isElement,isotopeMass} from './elements.js';
import {tr} from './locale-core.js';

export const massNotice=()=>tr('同位素或原子质量需核对，不能关联、比较或导出。');
export const oldMass=r=>['Gaussian','ORCA'].includes(r?.engine)&&!r.analysis?.mass&&!r.mass&&!r.massReview;
const fail=line=>{throw Object.assign(Error(massNotice()),{massIssue:true,line});};
const shortNumber=s=>typeof s==='string'&&s.length<=24&&/^\d+(?:\.\d+)?$/.test(s)?Number(s):NaN;
const close=(a,b,t)=>Number.isFinite(a)&&Math.abs(a-b)<=t;
function standard(el,mass,g){
  if(!isElement(el)||!Number.isFinite(mass)||mass<=0)return false;
  // Observed legacy tables: Gaussian b005/b030 (Mo), r010 (I), ORCA
  // older records for B and Fe. Do not widen the tolerance for all atoms.
  if(g)return close(mass,ELEMENTS[el].mono,.000011)||
    el==='Mo'&&mass===97.9055||el==='I'&&mass===126.9004;
  return close(mass,ELEMENTS[el].avg,.00051)||el==='B'&&mass===10.810||el==='Fe'&&mass===55.850;
}
const totalFits=(rows,total,g)=>close(rows.reduce((s,[,v])=>s+v,0),total,
  g?(rows.length+1)*.0000051:rows.length*.00051+.00501);
const gaussianPoint=/^\s*Atom\s+(\d+)\s+has atomic number\s+(\d+)\s+and mass\s+(\S+)\s*$/i;
const orcaHeader=/^\s*NO\s+LB\s+ZA\s+FRAG\s+MASS\s+X\s+Y\s+Z\s*$/i;
const numberRow=(s,re)=>s?.match(re)?.[1]?.trim().split(/\s+/).map(shortNumber);
const explicitG=/\b(?:readiso(?:topes?)?|readmass(?:es)?)\b|[(,]\s*(?:iso(?:tope)?|mass)\s*=/i;
const explicitO=/\b(?:mass2016|readisotopes)\b/i;

// Only a complete, coherent anomalous table can reach the separate
// read-only preview. A fragment, changing site masses, or broken numbering
// cannot be repaired by using a different import mode.
export function jobMass(lines,{gaussian:g,start,end,atoms,energyAt,geomAt},review=false){
  let rows=null,total,earlyTotal,issue=0,groups=0,headings=0,matched=false;
  let pending=[],lastPoint=-2,lastWeight=-10,lastAU=-1,input=-1;
  const labels=[],numbered=[],declared=[];
  const n=atoms?.length;
  const limit=atoms?320:40000;
  const identity=(el,i,at)=>{
    if(!isElement(el)||atoms&&el!==atoms[i]?.[0])fail(at);
  };
  const mark=i=>{issue||=i+1;};
  function commit(type,at,aligned=false){
    if(!pending.length||pending.length>limit||n!=null&&pending.length!==n)fail(at);
    if(rows&&(rows.length!==pending.length||rows.some(([,m],i)=>!close(m,pending[i][1],g ? .000011 : .000001))))fail(at);
    if(!rows||type!=='thermo')rows=pending;
    if(type==='au')matched=aligned;
    if(type==='weights')groups++;
    pending=[];
  }
  for(let i=start;i<end;i++){
    const line=lines[i],at=i+1;
    if(g?explicitG.test(line):explicitO.test(line)||
       /^\s*(?:\|\s*\d+>|[A-Za-z]{1,2}\s+[-+.\d])/.test(line)&&/\b(?:M|Z)\s*=/i.test(line))mark(i);
    if(g){
      // D can also denote a d shell in a printed Gaussian basis. Only
      // recognise the D/T atom shorthand in the molecular input block.
      if(/^\s*Charge\s*=\s*[-+]?\d+\s+Multiplicity\s*=\s*\d+\s*$/i.test(line))input=0;
      else if(input>=0){
        const atom=line.match(/^\s*([A-Za-z]{1,3})\d*(?=[\s,(]|$)/);
        if(!atom)input=-1;
        else{
          const dt=/^[DT]$/i.test(atom[1]),iso=line.match(/[(,]\s*iso(?:tope)?\s*=\s*(\d{1,3})\s*[,)]/i);
          if(dt||iso){
            mark(i);
            const a=dt?(/^D$/i.test(atom[1])?2:3):+iso[1];
            const el=dt?'H':atom[1][0].toUpperCase()+atom[1].slice(1).toLowerCase();
            if(!n||atoms[input]?.[0]!==el||!a||declared[input]&&declared[input]!==a)fail(at);
            declared[input]=a;
          }
          input++;
        }
      }
      if(/^\s*Isotopes and Nuclear Properties\s*:/i.test(line)){
        if(pending.length||++headings>groups+1)fail(at);
      }
      if(/^\s*IAtWgt\b/i.test(line)){
        lastWeight=i;
        const ids=numberRow(lines[i-1],/^\s*Atom\s+(.+)$/i);
        const isos=numberRow(line,/^\s*IAtWgt\s*=\s*(.+)$/i);
        const masses=numberRow(lines[i+1],/^\s*AtmWgt\s*=\s*(.+)$/i);
        if(!n||!ids||ids.length>10||ids.length!==isos?.length||ids.length!==masses?.length||i+1>=end)fail(at);
        for(let k=0;k<ids.length;k++){
          const j=pending.length,el=atoms[j]?.[0],m=masses[k],a=isos[k];
          if(ids[k]!==j+1||!isElement(el)||!Number.isSafeInteger(a)||a<1||a>400||
             !Number.isFinite(m)||m<=0||m>400||Math.round(m)!==a)fail(at);
          if(!standard(el,m,true))mark(i);
          pending.push([at+1,m]);
          numbered[j]=a;
        }
        if(pending.length===n)commit('weights',at);
        i++;continue;
      }
      if(/^\s*AtmWgt\b/i.test(line))fail(at);
      if(/^\s*(?:NucSpn|NQMom|NMagM)\s*=/i.test(line)&&i-lastWeight>9)fail(at);
      if(/^\s*Atom\s+\d+\s+has atomic number\b/i.test(line)){
        const m=line.match(gaussianPoint),j=pending.length,el=atoms?.[j]?.[0];
        if(!m||!el||+m[1]!==j+1||+m[2]!==atomicNumber(el)||j&&i!==lastPoint+1)fail(at);
        const mass=shortNumber(m[3]);
        if(!Number.isFinite(mass)||mass<=0||mass>400)fail(at);
        if(!standard(el,mass,true))mark(i);
        pending.push([at,mass]);lastPoint=i;
        if(pending.length===n)commit('thermo',at);
      }
    }else{
      if(/^\s*CARTESIAN COORDINATES \(A\.U\.\)\s*$/i.test(line)&&
         !orcaHeader.test(lines[i+2]??''))fail(at);
      if(/^\s*NO\s+LB\s+ZA\s+FRAG\b/i.test(line)){
        if(!orcaHeader.test(line))fail(at);
        lastAU=i;
        let aligned=!!n&&i>geomAt&&i<energyAt;
        for(let j=i+1;j<end;j++){
          const text=lines[j];
          if(!/^\s*\d+\s/.test(text))break;
          const f=text.trim().split(/\s+/),k=pending.length,el=f[1],m=shortNumber(f[4]);
          // Zero-mass dummy sites are permitted only for the unassigned
          // level table. They are never included in molecular coordinates.
          const dummy=!atoms&&el==='-'&&m===0&&Number(f[2])===0;
          if(k>=limit||f.length!==8||+f[0]!==k||!Number.isFinite(m)||!dummy&&m<=0||m>400||
             !/^\d+(?:\.\d+)?\*?$/.test(f[2])||!/^-?\d+$/.test(f[3]))fail(j+1);
          if(!dummy)identity(el,k,j+1);
          if(labels[k]&&labels[k]!==el)fail(j+1);
          labels[k]=el;
          if(!dummy&&!standard(el,m,false))mark(j);
          for(let axis=0;axis<3;axis++){
            const v=Number(f[5+axis]);
            if(!Number.isFinite(v))fail(j+1);
            if(aligned&&!close(v*.529177210903,atoms[k][axis+1],.00002))aligned=false;
          }
          pending.push([j+1,m]);
        }
        commit('au',at,aligned);
      }
    }
    if((g?/^\s*Molecular mass\s*:/i:/^\s*Total Mass\s+\.{2,}/i).test(line)){
      const match=line.match(g?/^\s*Molecular mass:\s*(\S+)\s+amu\.?\s*$/i:
        /^\s*Total Mass\s+\.{2,}\s*(\S+)\s+amu\.?\s*$/i);
      const m=shortNumber(match?.[1]);
      // Some ORCA symmetry reports print an earlier molecular mass
      // before the first Cartesian block. It is not a thermal total.
      if(!g&&i<energyAt){
        if(!Number.isFinite(m)||earlyTotal&&earlyTotal[1]!==m)fail(at);
        earlyTotal=[at,m];continue;
      }
      if(!rows||!totalFits(rows,m,g)||total&&total[1]!==m)fail(at);
      total=[at,m];
    }
  }
  if(pending.length||headings>groups)fail(end);
  if(!g&&rows&&geomAt>=start){
    if(lastAU<=geomAt||lastAU>=energyAt||atoms&&!matched)fail(lastAU+1);
    // The level-only route also handles >320 centres and dummy sites.
    // Cross-check the printed order without admitting these as geometry.
    if(!atoms){
      let k=0;
      for(let i=geomAt+2;i<lastAU&&lines[i].trim();i++){
        const f=lines[i].trim().split(/\s+/);
        if(f.length!==4||labels[k++]!==f[0])fail(i+1);
      }
      if(k!==rows.length)fail(lastAU+1);
    }
  }
  if(earlyTotal&&(!rows||!totalFits(rows,earlyTotal[1],g)))fail(earlyTotal[0]);
  if(issue){
    if(!review||!rows||!n)fail(issue);
    // A mass alone is not a nuclide assignment. Give an explicit isotope
    // number only for a matching Gaussian integer + exact-mass pair.
    const isotopes=rows.map(([,m],i)=>{
      const el=atoms[i][0],a=numbered[i];
      if(declared[i]){
        if(a&&declared[i]!==a||!close(m,isotopeMass(el,declared[i]),.000011))fail(issue);
        return declared[i];
      }
      return a&&!standard(el,m,true)&&close(m,isotopeMass(el,a),.000011)?a:0;
    });
    return {review:{line:issue,rows,isotopes}};
  }
  if(!rows)return {kind:'unreported'};
  return {kind:g?'principal':'average',rows,...(total?{total}:{}),...(matched?{aligned:true}:{})};
}

// Preserve the evidence on disk without treating arbitrary masses as defaults.
// Unreported is different from malformed and from a legacy unscreened record.
export function checkedMass(mass,record,line){
  const g=record.engine==='Gaussian';
  if(!mass||typeof mass!=='object'||Array.isArray(mass))fail();
  if(mass.kind==='unreported'&&Object.keys(mass).length===1)return {kind:mass.kind};
  if(mass.kind!==(g?'principal':'average')||Object.keys(mass).some(k=>!['kind','rows','total','aligned'].includes(k))||
     !Array.isArray(mass.rows)||mass.rows.length!==record.centres.length||
     'aligned'in mass&&(g||mass.aligned!==true))fail();
  const rows=mass.rows.map((p,i)=>{
    if(!Array.isArray(p)||p.length!==2||!line(p[0])||!standard(record.centres[i][0],p[1],g)||
       i&&(p[0]<mass.rows[i-1][0]||!g&&p[0]!==mass.rows[i-1][0]+1))fail();
    return p.slice();
  });
  if('total'in mass){
    const p=mass.total;
    if(!Array.isArray(p)||p.length!==2||!line(p[0])||p[0]<=rows.at(-1)[0]||!totalFits(rows,p[1],g))fail();
  }
  return {...mass,rows,...(mass.total?{total:mass.total.slice()}:{})};
}
