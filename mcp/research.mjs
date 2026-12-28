// Bound, inline-only research tools. File reads use fixed shipping resources.
// Never read a requester-supplied path or the desktop's local database.
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {compute} from '../frontend/dist/js/analysis-rdkit.js';
import {loadAqueous,aqueousEstimates,aqueousSource,propertyFields} from '../frontend/dist/js/aqueous.js';
import {hrmsIons,summarize} from '../frontend/dist/js/chem.js';
import {makeSvg} from '../frontend/dist/js/svg-export.js';
import {fineStructure,envelope,ions} from '../frontend/dist/js/isotope-spectrum.js';
import {NMR_NOTICE,NMR_LICENSE} from '../frontend/dist/js/nmr.js';
import {shiftEstimate} from '../frontend/dist/js/nmr-advanced.js';
import {parseObserver,cieSource,emission} from '../frontend/dist/js/photometry.js';
import {rdkit,rdkitReady} from '../frontend/dist/js/rdkit.js';
import {catalogReactions,reusableReaction} from '../frontend/dist/js/reaction-catalog.js';
import {reactionChanges,reactionSide,mappingSize,MAX_SIDE} from '../frontend/dist/js/reaction-map.js';
import {recordDeclaration} from '../frontend/dist/js/record-declarations.js';
import {recordSolvate} from '../frontend/dist/js/solvate.js';
import {recordPtGeometry} from '../frontend/dist/js/pt-geometry.js';
import {researchGraph} from '../frontend/dist/js/research-graph.js';
import {bandSummary,stokesShift} from '../frontend/dist/js/research-values.js';
import {stepParticipants} from '../frontend/dist/js/reaction-steps.js';
import {routeReview} from '../frontend/dist/js/route-review.js';
import {analysisGroups,material,evaluate} from '../frontend/dist/js/stoichiometry.js';
import {ANALYSIS_BATCH,INVERSE_BATCH,PHOTO_BATCH,RXN_BATCH,MAX_TEXT} from './tools.mjs';
import {RowBudget} from './frames.mjs';

export const batchTools=new Set([ANALYSIS_BATCH,INVERSE_BATCH,PHOTO_BATCH,RXN_BATCH]);
export class InputError extends Error {}
const invalid=message=>{throw new InputError(message);};

// Validate the four closed schemas even when clients don't validate locally.
function validate(schema,v) {
  switch(schema.type){
    case 'object':
      return v && typeof v==='object' && !Array.isArray(v) &&
        schema.required.every(k=>Object.hasOwn(v,k)) &&
        Object.keys(v).every(k=>Object.hasOwn(schema.properties,k)&&validate(schema.properties[k],v[k]));
    case 'array':
      return Array.isArray(v)&&v.length>=schema.minItems&&v.length<=schema.maxItems&&
        (!schema.uniqueItems||new Set(v).size===v.length)&&v.every(x=>validate(schema.items,x));
    case 'number':
      return Number.isFinite(v)&&v>=(schema.minimum??-Infinity)&&v<=(schema.maximum??Infinity);
    case 'string':
      return typeof v==='string'&&v.length>=(schema.minLength??0)&&v.length<=(schema.maxLength??MAX_TEXT)&&
        (!schema.enum||schema.enum.includes(v));
    default:return false;
  }
}
export function checkResearch(def,args){
  if(!validate(def.inputSchema,args))invalid('批量参数无效。请核对任务、字段和数量，每批可提交 1 至 16 条记录。');
  if(def.name===PHOTO_BATCH){
    const n=args.records.reduce((s,r)=>s+r.emission.length+(r.absorption?.length||0),0);
    if(n>80000)invalid('每批最多 40000 个光谱数据点。');
  }else if(args.records?.reduce((s,r)=>s+(r.structure??r.reaction).length,0)>MAX_TEXT)
    invalid('每批文本合计不得超过 131072 个字符。');
}

const keys=['1H','13C'];
let nmr,observer;
async function readNmr(key){
  const file=key+'.json.gz';
  let bytes;
  try{bytes=await readFile(new URL('../frontend/dist/nmr/'+file,import.meta.url));}
  catch(e){
    if(e.code!=='ENOENT')throw e;
    bytes=await readFile(new URL('../nmr/'+file,import.meta.url));
  }
  return JSON.parse(gunzipSync(bytes));
}
async function estimateNmr(doc,solvent){
  const g=researchGraph(doc,doc.atoms.keys());
  if(!g)invalid('无法为此记录建立核磁预测所需的分子图。');
  if(!nmr){
    const data={ref:await readNmr('reference'),diff:await readNmr('solvents')};
    for(const k of keys){
      const m=await readNmr('environment-'+k);
      if(m.version!==2||m.key!==k||!m.notice.startsWith(NMR_NOTICE))throw Error();
      data[k]=m;
    }
    nmr=data;
  }
  const shifts={};
  for(const k of keys){
    const sites=shiftEstimate(g,nmr[k],nmr,solvent,{pairs:true});
    if(!sites)invalid('此结构不在核磁预测范围内。');
    shifts[k]=sites.map(r=>({
      atoms:r.indices.map(i=>i+1),label:r.label,n:r.weight,part:r.part||null,
      ppm:r.delta,radius90:r.delta==null?null:r.radius,referenceCount:r.count,
      exchange:r.exchange,generic:!!r.generic,
    }));
  }
  if(!keys.some(k=>shifts[k].some(r=>r.ppm!=null)))invalid('这条记录没有可预测的氢或碳位点。');
  return {solvent:solvent||null,method:'environment',...shifts,notice:NMR_NOTICE,license:NMR_LICENSE};
}
async function estimateAqueous(smiles){
  const model=await loadAqueous(()=>readFile(new URL('../frontend/dist/models/aqueous.json.gz',import.meta.url)));
  let mol;
  try{
    mol=rdkit().get_mol(smiles);
    const estimates=mol?.is_valid()&&aqueousEstimates(mol,model);
    if(!estimates||!Object.keys(estimates).length)invalid('此结构不在水相性质模型的适用范围内。');
    return {model:aqueousSource,...estimates};
  }finally{mol?.delete();}
}
function isotopes(doc,resolvingPower=60000,isotopeIon='default'){
  const groups=analysisGroups(doc);
  if(groups.length!==1)invalid('同位素峰计算需要单一明确组成。');
  const candidates=ions(material(doc,groups[0]));
  const ion=isotopeIon==='[M-H]-'?candidates.find(i=>i.label==='[M − H]⁻'):candidates[0];
  if(!ion&&isotopeIon==='[M-H]-')invalid('此组成不适用 [M − H]⁻。请核对电荷和同位素标记。');
  const e=ion&&envelope(fineStructure(ion),resolvingPower,.1);
  if(!e)invalid('无法为此组成计算同位素峰。');
  return {ion:ion.label,z:ion.z,resolvingPower,thresholdPercent:.1,probabilityShown:e.shown,
    peaks:e.peaks.map(p=>({mz:p.x,percent:p.y,probability:p.p,lines:p.lines}))};
}

async function analyze(record,args,api){
  const {doc,rec,warnings}=api.read(record);
  const results={},errors={};
  let props,propertyError;
  async function task(k){
    if(k==='names'){
      const names=api.names(doc,record.mode||'systematic',[...warnings]);
      if(names.error)throw Error();
      return names;
    }
    if(k==='svg'){
      if([...doc.checks.values()].some(c=>!c.done))invalid('请先核对导入的二维结构。');
      return makeSvg(doc,null)||invalid('无法导出结构图。');
    }
    if(propertyError)throw propertyError;
    if(!props)try{props=api.properties(doc,rec,[...warnings]);}
    catch(e){
      // Only deterministic input failures are shared, and only on this row.
      if(e instanceof InputError && rdkitReady())propertyError=e;
      throw e;
    }
    if(k==='properties')return props;
    if(k==='hrms'||k==='isotopes'){
      if(props.monoisotopicMass==null)invalid('缺少同位素质量数据。');
      if(k==='isotopes')return isotopes(doc,args.resolvingPower,args.isotopeIon);
      const values=hrmsIons(summarize(doc).total);
      if(!values.length)invalid('无法计算离子质量。');
      return values;
    }
    if(!props.smiles||doc.fragments([...doc.atoms.keys()]).length!==1)
      invalid('需要一个连接完整、构型明确且可表示为 SMILES 的分子。');
    if(k==='descriptors'){
      const values=compute(rdkit(),props.smiles);
      if(!values)invalid('无法计算分子描述符。');
      for(const [key] of propertyFields)delete values[key];
      return values;
    }
    if(k==='aqueous')return estimateAqueous(props.smiles);
    if(k==='nmr')return estimateNmr(doc,args.solvent);
    throw Error();
  }
  for(const k of args.tasks||['names','properties','hrms']){
    try{results[k]=await task(k);}
    catch(e){
      if(!(e instanceof InputError))throw e;
      errors[k]=e.message;
    }
  }
  const ok=Object.keys(results).length>0;
  let svgStatus;
  if(results.svg){
    const claim=recordDeclaration(rec),solvate=recordSolvate(rec),geometry=recordPtGeometry(rec);
    const declaration=claim?.invalid||solvate==='invalid'||geometry==='invalid'?'invalid':
      claim?.field==='OPENDRAW_OCCUPANCY'?'indeterminate':claim||solvate||geometry?'present':'none';
    svgStatus={declaration,composition:props?'computed':propertyError?'unavailable':'not_requested'};
  }
  return {ok,partial:ok&&Object.keys(errors).length>0,results,errors,...(svgStatus?{svgStatus}:{}),
    warnings:[...new Set([...warnings,...(props?.warnings||[])])]};
}

function checkAxis(xy){
  if(xy.length%2)invalid('请按波长、信号成对输入数据。');
  const direction=Math.sign(xy[2]-xy[0]);
  for(let i=0;i<xy.length;i+=2){
    if(xy[i]<=0||xy[i]>=1e7||Math.abs(xy[i+1])>=1e30||
      (i&&!(direction*(xy[i]-xy[i-2])>0)))invalid('波长须为严格递增或递减的正数，信号须在允许范围内。');
  }
}
async function spectra(r){
  checkAxis(r.emission);
  if(r.absorption)checkAxis(r.absorption);
  if(!observer)observer=parseObserver(await readFile(new URL('../frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv',import.meta.url),'utf8'));
  try{
    const {lo,hi,unit,baseline,area,centroid,peak,width,max,chroma,negative,negativeDetails,coarse,truncated}=emission(r.emission,observer,r);
    const absorption=r.absorption?bandSummary(r.absorption):null;
    return {emission:{lo,hi,unit,baseline,area,centroid,peak,width,max,negative,negativeDetails,coarse,truncated},
      cie1931:chroma?{x:chroma[0],y:chroma[1]}:null,source:cieSource,
      absorption,stokes:absorption?.peak&&peak?stokesShift(absorption.peak,peak):null};
  }catch(e){
    if(e instanceof RangeError)
      throw Object.assign(new InputError('无法积分，请检查光谱范围、信号和发射基线。'),{negativeDetails:e.negativeDetails});
    throw e;
  }
}

// Only compare input mappings. A bond to an unmapped atom cannot be
// classified as formed or broken. Never substitute inferred map numbers.
function mappedChanges(doc,step){
  const {rows,numbers}=stepParticipants(doc,step);
  const absent=mappingStatus=>({mapping:null,mappingStatus});
  if(!numbers.size)return absent('unmapped');
  function side(role){
    const parts=rows.filter(r=>r.role===role).map((r,i)=>({index:i+1,graph:researchGraph(doc,r.atoms)}));
    if(parts.some(p=>!p.graph))return {reason:'unsupported'};
    if(mappingSize(parts)>MAX_SIDE)return {reason:'over_limit'};
    const graph=reactionSide(parts);
    return graph?{graph}:{reason:'unsupported'};
  }
  const left=side('in'),right=side('out');
  if(left.reason||right.reason)return absent(left.reason||right.reason);
  const A=left.graph,B=right.graph;
  const num=a=>numbers.get(a.id)||0;
  const byNumber=new Map(B.atoms.filter(num).map(a=>[num(a),a.i]));
  const map=A.atoms.map(a=>byNumber.get(num(a))??-1);
  const matched=map.filter(i=>i>=0).length;
  if(!matched)return absent('no_match');
  const {changes}=reactionChanges(A,B,map);
  const result=changes.filter(c=>c.type!=='partial').map(c=>{
    const edge=c.left||c.right,atoms=c.left?A.atoms:B.atoms;
    const maps=edge?[num(atoms[edge.u]),num(atoms[edge.v])]:[num(A.atoms[c.atom])];
    return {maps,type:c.type,from:c.from,to:c.to};
  });
  return {mappingStatus:'compared',
    mapping:{matched,complete:matched===A.atoms.length&&matched===B.atoms.length,changes:result}};
}
async function reactions(r){
  if(!r.reaction.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(r.reaction)||
    r.format==='rsmi'&&(/[\s|]/.test(r.reaction.trim())||r.reaction.trim().startsWith('#')))
    invalid('请输入一个 RXN 或一行不含标题的反应 SMILES。');
  try{
    const drafts=await catalogReactions(r.reaction,r.format);
    if(!drafts.length||drafts.length>32)throw Error();
    return {steps:drafts.map((item,i)=>{
      if(item.error||item.guessed)throw Error();
      const doc=reusableReaction(item);
      const {steps}=routeReview(doc,null,{details:true});
      if(steps.length!==1||!steps[0].work||steps[0].guessed)throw Error();
      const step=steps[0],{residual}=evaluate(step.work);
      return {index:i+1,participants:item.meta.items,equation:step.equation,
        balanced:step.balanced?true:residual?false:null,residual:residual||[],
        ...mappedChanges(doc,step),rxn:item.value};
    })};
  }catch(e){
    if(!rdkitReady())throw e;
    invalid('无法完整回读这条反应，请检查格式、参与物、映射和步数。');
  }
}
export async function research(tool,args,api,budget){
  const remaining=new RowBudget(budget);
  const rows=[];
  for(const [i,v] of (args.records||args.names).entries()){
    let result;
    try{
      if(tool===ANALYSIS_BATCH)result=await analyze(v,args,api);
      else if(tool===PHOTO_BATCH)result=await spectra(v);
      else if(tool===RXN_BATCH)result=await reactions(v);
      else if(tool===INVERSE_BATCH)result=await api.fromName(v);
      else throw Error();
    }catch(e){
      if(!(e instanceof InputError))throw e;
      result={ok:false,error:e.message,...(tool===RXN_BATCH?{mappingStatus:'parse_error'}:{}),
        ...(tool===PHOTO_BATCH&&e.negativeDetails?{negativeDetails:e.negativeDetails}:{})};
    }
    if(!rdkitReady())throw Error();
    const row={index:i+1,ok:true,...result};
    remaining.add(row);
    rows.push(row);
  }
  const succeeded=rows.filter(r=>r.ok).length;
  return {total:rows.length,succeeded,failed:rows.length-succeeded,partial:rows.filter(r=>r.partial).length,rows};
}
