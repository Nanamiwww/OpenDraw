// One row per drawn formula unit. Measurements are joined by atom set and
// unchanged chemical identity. The displayed code never acts as a key.
import {recordStates,compoundStamp} from './compound-records.js';
import {structureKey} from './structure-order.js';
import {seedColumns} from './enumeration.js';
import {inspectorScope} from './composition-scope.js';
import {compactFormula} from './stoichiometry.js';
import {hrmsIons} from './chem.js';
import {rdkit} from './rdkit.js';
import {compute,fields} from './analysis-rdkit.js';
import {chemicalIndex} from './series-compare.js';
import {bilingualName} from './naming-pair.js';
import {namingInputGroup} from './namer.js';
import {polymerPair} from './polymer-identify.js';
import {validateOptical,bandSummary} from './research-values.js';
import {tabular} from './analysis.js';
import {tr} from './locale-core.js';
import {oldMass} from './calculation-mass.js';
import {calculationTarget,matchCoordinates} from './calculation-match.js';
import {levelReviews} from './calculation-evidence.js';

export function deskIndex(doc){
  const records=recordStates(doc).filter(row=>!row.orphan);
  const seeds=new Map(),rows=[],codes=new Set(doc.notebook.map(n=>n.code));
  for(const row of records){
    if(row.group.frags.length!==1||!row.atoms.some(i=>/^R\d*$/.test(doc.atoms.get(i).label)))continue;
    try{
      const columns=seedColumns(doc,row.atoms);
      seeds.set(row.key,{...row,columns,stamp:compoundStamp(doc,row.atoms)});
    }catch{/* Not an editable template. Keep it in the ordinary table. */}
  }
  for(const row of records){
    if(seeds.has(row.key))continue;
    const rec=row.stale?null:row.record,d=rec?.design;
    const linked=d&&d.product===rec.stamp&&d.core.every(([,id])=>row.atoms.includes(id));
    const seed=linked?seeds.get(structureKey(d.ids)):null;
    const current=seed&&seed.stamp===d.stamp&&seed.columns.length===d.groups.length&&
      seed.columns.every((k,i)=>d.groups[i][0]===k)?seed:null;
    let code=rec?.code;
    if(!code){
      let i=row.ordinal;
      while(codes.has('C'+i))i++;
      code='C'+i;codes.add(code);
    }
    // A historical substitution remains meaningful on its unchanged product
    // if the template was since removed. Do not offer it as a live template.
    rows.push({...row,rec,code,design:linked?d:null,seed:current});
  }
  return {rows,seeds};
}

export function moleculeData(doc,row,model){
  const {atoms,group}=row,ids=new Set(atoms);
  const polymer=doc.repeatUnits?.some(u=>u.atoms.some(i=>ids.has(i)));
  const result={names:{},ions:[],properties:{}};
  if(polymer){
    result.names=polymerPair(doc,atoms)||{};
    return result;
  }
  const {sum}=inspectorScope(doc,atoms);
  const comp=sum?.total;
  if(comp&&!comp.unknown.length&&!comp.isoMissing.length&&!sum.errors.length){
    Object.assign(result,{comp,formula:compactFormula(comp),mw:sum.masses.mw,exact:sum.masses.exact,ions:hrmsIons(comp)});
    const smiles=chemicalIndex(doc,row)?.smiles;
    if(smiles)result.properties=compute(rdkit(),smiles,null,model)||{};
  }
  const prepared=namingInputGroup(doc,group);
  if(prepared.input){
    const pair=bilingualName(prepared);
    result.names=pair.names;result.reasons=pair.reasons;
  }else result.reasons={en:prepared.reason,zh:prepared.reason};
  return result;
}

export function deskDraft(products,model){
  return products.map(p=>{
    const row=recordStates(p.doc)[0];
    return {code:p.code,...moleculeData(p.doc,row,model),duplicate:p.duplicate,crowded:p.crowded,
      file:p.doc.toJSON(),values:p.values,source:p.source};
  });
}

export function optics(row){
  const items=[];
  for(const b of row.rec?.optical||[]){
    validateOptical(b);
    items.push({batch:b.batch,medium:b.medium,phase:b.phase,absorption:b.absorption,emission:b.emission,
      quantum:b.quantum,lifetime:b.lifetime,concentration:b.concentration,temperature:b.temperature,atmosphere:b.atmosphere});
  }
  return items;
}
import {analysisXY,analysisUnit} from './optical-units.js';
export function curveIndex(row){
  return (row.rec?.spectra||[]).map((s,i)=>({id:row.code+'-S'+(i+1),batch:s.batch,medium:s.medium,
    kind:s.kind,points:s.xy.length/2,...(s.signalUnit?{sourceUnit:s.signalUnit,unit:analysisUnit(s)}:{}),
    ...(s.kind==='other'?{}:bandSummary(analysisXY(s)))}));
}
export function groupNames(rows){
  return [...new Set(rows.flatMap(r=>r.design?.groups.map(g=>g[0])||[]))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
}
// The desk exports the selected records in full, including blank or
// duplicate batch names. Never turn a stale request for a subset into a
// broader export.
export function deskTables(rows,legacyBatch=-1){
  if(legacyBatch!==-1)throw Error(tr('请先核对化合物档案。'));
  const cols=groupNames(rows);
  const make=(name,labels,body)=>({name:name+'.tsv',data:tabular([['ID',...labels],...body])});
  const six=m=>Number.isFinite(m)?m.toFixed(6):'';
  const props=make('Compounds',[...cols,'Name_zh','Name_en','Formula','M_g_mol','Exact_Da',...fields.map(([key])=>key)],
    rows.map(r=>{
      const groups=new Map(r.design?.groups);
      return [r.code,...cols.map(k=>groups.get(k)),r.names.zh,r.names.en,r.formula,six(r.mw),six(r.exact),
        ...fields.map(([k,,d])=>r.properties[k]?.toFixed(d===0?0:Math.max(d,4)))];
    }));
  const hrms=make('Ions',['Ion','Formula','z','Calculated_m_z'],
    rows.flatMap(r=>r.ions.map(i=>[r.code,i.label,i.formula,i.z,six(i.mz)])));
  const data=[props,hrms];
  const optical=rows.flatMap(r=>optics(r).map(b=>[r.code,b.batch,b.phase,b.medium,b.concentration,b.temperature,
    b.atmosphere,b.absorption,b.emission,b.quantum,b.lifetime]));
  if(optical.length)data.push(make('Optical',['Batch','Phase','Medium','Concentration','Temperature','Atmosphere',
    'Abs_nm','Em_nm','Phi_percent','Lifetime_ns'],optical));
  const curves=rows.flatMap(r=>curveIndex(r).map(s=>[r.code,s.id,s.batch,s.medium,s.kind,s.points,s.peak,s.width]));
  if(curves.length)data.push(make('Spectra',['Spectrum','Batch','Medium','Kind','Points','Peak_nm','FWHM_nm'],curves));
  return data;
}
export function checkSeriesSize(rows){
  if(rows.length<1||rows.length>64||rows.reduce((n,r)=>n+r.atoms.length,0)>8192)
    throw Error(tr('请选取 1 至 64 个结构，原子总数不超过 8192。'));
}

export const ionText=s=>s.replace(/NH4/,'NH₄').replace(/\+$/,'⁺').replace(/−$/,'⁻');

// Validate only when the levels page or its export asks. A notebook stamp
// identifies the drawing but cannot certify the geometry in an older log.
export function computedLevels(row,doc){
  let target;
  return (row.rec?.calculations||[]).flatMap((c,i)=>{
    if(c.archivedFrom||c.massReview||!c.frontiers.length)return [];
    if(target===undefined)target=doc&&!row.stale?calculationTarget(chemicalIndex(doc,row)):null;
    const assignment=c.assignment;
    const review=levelReviews(c.analysis,target&&assignment&&(assignment.canvasCharge!==target.charge||
      assignment.canvasMultiplicity!==target.multiplicity));
    try{matchCoordinates(target,c);}catch{review.unshift('geometry-unverified');}
    const mass=oldMass(c)?'legacy-unverified':c.analysis?.mass?.kind||'';
    const settings=c.analysis?.settings,spatial=c.analysis?.wave==='RO'||c.local?.unpaired>0;
    const method=[settings?.method,settings?.basis,settings?.dispersion==='default'?'':settings?.dispersion].filter(Boolean).join(' / ');
    const solvent=settings?[settings.medium,settings.solvent].filter(Boolean).join(' / '):
      c.solvent!=null?(c.solvent?'ALPB / '+c.solvent:'gas'):undefined;
    return c.frontiers.map(([,h,l],j)=>({
      index:i+1,engine:c.engine,geometry:c.geometry,mass,
      spin:c.frontiers.length===2?['α','β'][j]:spatial?'SOMO':'',
      ...(review.length?{review}:{method,solvent,charge:c.charge,multiplicity:c.multiplicity,h,l,gap:l-h})
    }));
  });
}
