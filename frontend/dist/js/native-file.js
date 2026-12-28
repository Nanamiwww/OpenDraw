import { tr,listSep } from './locale-core.js';
import {withoutSource} from './source-3d.js';
import {crossingLevel} from './bond-crossings.js';
import {drawingVersion,fixedPaperCopy} from './drawing-version.js';
import {APP_VERSION,AUDITED_144,READER_2201,READER_2301} from './build-id.js';
import {checkDrawingSize,checkDrawingBytes,checkDrawingGeometry,graphBudget,nextFreeId,nextDrawingId} from './graph-limits.js';
import {checkNotebookSize} from './notebook-data.js';
import {boundedYieldLabel} from './display-precision.js';
import {inspectUnits,repeatBox} from './repeat-units.js';
import {NUM_RANGE} from './styles.js';

// Files, recovery and editable Office objects preserve required features. Undo
// and clipboard fragments continue to use the drawing schema.
// Readers that accept either StructureStudio or a top-level atoms array
// will reject this container before acquiring the original path for Save.
export const PROTECTED='OpenDraw.Document';
const newStereo=d=>!!d?.records?.some(r=>r?.props?.some(p=>typeof p?.[0]==='string'&&
  /^OPENDRAW_(?:PLANAR_STEREO|HELICITY)$/i.test(p[0].trim())));
const stereoLoss=()=>tr('旧版本无法保留平面或螺旋手性，请使用当前版本。');
const cdxFields=[['atoms','cdElements'],['atoms','cdAutoH'],['bonds','cdBond'],['texts','cdLabel'],['graphics','cdLink']];
const cdxDetails=d=>cdxFields.some(([list,key])=>d[list]?.some(o=>o?.[key]!=null));
// The sanitized value on the right has bounded depth. Comparing its
// fields avoids relying on the order of attributes in an imported file.
function sameDetail(raw,clean){
  if(raw===clean)return true;
  if(!raw||!clean||typeof raw!=='object'||typeof clean!=='object'||Array.isArray(raw)!==Array.isArray(clean))return false;
  const keys=Object.keys(clean);
  return Object.keys(raw).length===keys.length&&keys.every(k=>Object.hasOwn(raw,k)&&sameDetail(raw[k],clean[k]));
}
const cdxLoss=()=>tr('旧版本无法保留 ChemDraw 查询和特殊结构，请使用当前版本。');
// A pin or lock is membership, unlike the order of runs, steps or atoms.
function sameRules(a,b){
  if(sameDetail(a,b))return true;
  if(!a||!b)return false;
  const ordered=v=>Array.isArray(v)?v.slice().sort((x,y)=>x-y):v;
  const normalize=r=>({...r,...(r.pins?{pins:ordered(r.pins)}:{}),
    ...(r.locks?{locks:Object.fromEntries(Object.entries(r.locks).map(([k,v])=>[k,ordered(v)]))}:{})});
  return sameDetail(normalize(a),normalize(b));
}
// Defaults absent in old records may be populated by the reader. Never accept
// a different value for stored geometry, element identity or connectivity.
const geometry={
  atoms:['x','y'], bonds:['a','b'], texts:['x','y'], arrows:['x1','y1','x2','y2'],
  graphics:['kind','x','y','x1','y1','x2','y2','w','h','size','pts','atoms','a','b'],
};
const retained={
  atoms:['x','y','el','label','charge','iso','rad','hc','valenceH','rec','chk','mdlChiral','nick','lp','tilt'],
  bonds:['a','b','order','stereo','dbl','ends','crossingOrder'],texts:['x','y','text','parts','arrowAnchor'],
  arrows:['x1','y1','x2','y2','kind','color','bias','rxn'],
  graphics:geometry.graphics,
};
// The ordinary reader also accepts incomplete old documents. On an explicit
// readback of newly serialized data require every object and connection in
// the same order. Inspect the receiving maps without making a third copy.
// Visual group numbers are stored verbatim across all four object types.
// Some legacy fragments use zero for "not grouped".
const sameGroup=(a,b)=>(a.grp??0)===(b.grp??0);
function sameGeometry(d,doc){
  for(const [kind,fields] of Object.entries(geometry)){
    const rows=d[kind]??[],items=doc[kind];
    if(rows.length!==items.size)return false;
    let i=0;
    for(const item of items.values()){
      const raw=rows[i++];
      if(raw.id!==item.id||kind!=='bonds'&&!sameGroup(raw,item))return false;
      for(const key of fields)if(raw[key]!=null&&!sameDetail(raw[key],item[key]))return false;
    }
  }
  return true;
}
// The reader chooses the first surviving atom as an AND/OR group's ID.
// IDs may change after editing or extracting part of a group. A bijection
// in atom order preserves membership, sign, and separation of the groups.
export function sameStereoPartition(before,after){
  if(before.length!==after.length)return false;
  const forward=new Map(),reverse=new Map();
  for(let i=0;i<before.length;i++){
    const a=before[i].mdlRelative,b=after[i].mdlRelative;
    if(a===undefined&&b===undefined)continue;
    if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||!a||!b||Math.sign(a)!==Math.sign(b))return false;
    if(forward.has(a)&&forward.get(a)!==b||reverse.has(b)&&reverse.get(b)!==a)return false;
    forward.set(a,b);reverse.set(b,a);
  }
  return true;
}
function preservesStyle(raw,clean){
  if(!raw)return true;
  return !!clean&&Object.keys(raw).every(k=>Object.hasOwn(clean,k)&&sameDetail(raw[k],clean[k]));
}
// Explicit references must resolve in the rebuilt drawing. Some early
// files also wrote an empty string or zero for "use the document style".
function sameStyleRef(raw,clean){
  const k=raw.sid;
  return k==null||k===''||k===0||k===false ? clean.sid==null : k===clean.sid;
}
// Old presets may omit fields, use decimal strings, or include descriptive
// metadata. A stored dimension must not be silently clamped or defaulted.
const styleDimensions=Object.keys(NUM_RANGE);
function sameDimensions(raw,clean){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||!clean)return false;
  for(const key of styleDimensions){
    if(!Object.hasOwn(raw,key))continue;
    const value=raw[key];
    if(value==null&&(key==='headLength'||key==='headWidth'))continue;
    if(value===clean[key])continue;
    if(typeof value!=='string'||!value.trim()||Number(value)!==clean[key])return false;
  }
  return true;
}
function ordinaryStylesIntact(raw,doc){
  if(raw.style!=null&&!sameDimensions(raw.style,doc.style))return false;
  if(raw.styles==null)return true;
  if(typeof raw.styles!=='object'||Array.isArray(raw.styles)&&raw.styles.length)return false;
  for(const sid in raw.styles)if(Object.hasOwn(raw.styles,sid)&&
    (!Object.hasOwn(doc.styles,sid)||!sameDimensions(raw.styles[sid],doc.styles[sid])))return false;
  return true;
}
// Import order, repeated field names and field order carry information.
// Ignore the derived identity cache. Explicitly stored values, including
// warning state, cannot be silently clipped or removed by a newer reader.
function sameAttachedData(expected,actual){
  for(const [list,keys] of [['records',['name','props']],['checks',['src','t','items','focus','done']]]){
    const old=expected[list]??[],now=actual[list]??[];
    if(!Array.isArray(old)||old.length!==now.length)return false;
    for(const [i,v] of old.entries()){
      if(!v||v.id!==now[i].id)return false;
      for(const key of keys)if(Object.hasOwn(v,key)&&!sameDetail(v[key],now[i][key]))return false;
    }
  }
  return true;
}
const explicitValence=d=>d.atoms?.some(a=>a?.valenceH!=null);
// Older readers treat a charged element list as incompatible with its
// displayed label. Require a reader that preserves both query conditions.
const chargedElementList=d=>d.atoms?.some(a=>a?.cdElements!=null && !!a.charge);
const valenceLoss=()=>tr('旧版可能改变显式价态的表示，请保存为当前格式。');
const arrowDimensions=s=>s?.headLength!=null||s?.headWidth!=null;
const arrowStyle=d=>arrowDimensions(d.style)||Object.values(d.styles||{}).some(arrowDimensions);
const capabilities={
  explicitValence,
  panelLinks:d=>d.texts?.some(t=>t?.panelFor!=null),
  arrowStyle,
  polymerName:d=>d.texts?.some(t=>t?.gen?.src?.polymer),
  cdxDetails,
  chargedElementList,
  atomData:d=>!!d.dataGroups?.length,
  multipleGroups:d=>d.repeatUnits?.some(u=>u?.multiple),
  stereochemistry:newStereo,
  worksheet:d=>!!d.measurements?.length,
  polymers:d=>!!d.repeatUnits?.length,
  polymerSource:d=>!!d.repeatUnits?.some(u=>u?.sourceMode),
  plan:d=>!!d.routePlans?.length,
  editing:d=>!!d.editRules,
  ringAlignment:d=>d.editRules?.route?.ringAxis===true,
  bondStacking:d=>d.bonds?.some(b=>b?.crossingOrder!==undefined),
  conditions:d=>d.texts?.some(t=>t?.parts),
  reaction:d=>d.arrows?.some(r=>r?.rxn),
  notebook:d=>!!d.notebook?.length,
  seriesDesign:d=>d.notebook?.some(n=>!!n?.design),
  calculations:d=>d.notebook?.some(n=>!!n?.calculations?.length),
  calculationProperties:d=>d.notebook?.some(n=>n?.calculations?.some(c=>c?.local?.wbo||c?.local?.initialPoint||c?.local?.replayDigest)),
  calculationDetails:d=>d.notebook?.some(n=>n?.calculations?.some(c=>c?.analysis!=null||c?.assignment!=null||c?.local!=null)),
  archivedCalculations:d=>d.notebook?.some(n=>n?.calculations?.some(c=>c?.archivedFrom!=null)),
  source3d:d=>d.checks?.some(c=>c?.items?.some(it=>it?.source3d!=null)),
  spectralUnits:d=>d.notebook?.some(n=>n?.spectra?.some(s=>s?.signalUnit)),
  spectralChannels:d=>d.notebook?.some(n=>n?.spectra?.some(s=>s?.channel)),
  nmrAssignments:d=>d.notebook?.some(n=>!!n?.assignments),
  regions:d=>!!d.regions?.length,
  yields:d=>!!d.yieldLinks?.length,
  boundedYields:d=>d.yieldLinks?.some(link=>boundedYieldLabel(link?.value)),
};
export const features=d=>Object.keys(capabilities).filter(k=>capabilities[k](d));
// Pasting reassigns atom IDs. Full-document data and private reference
// coordinates stay with the original, even when all atoms were selected.
export function insertionOmissions(d){
  return [
    capabilities.worksheet(d)&&tr('计量表'),
    capabilities.plan(d)&&tr('用量分配'),
    capabilities.yields(d)&&tr('收率关联'),
    capabilities.editing(d)&&tr('锁定和自动排版设置'),
    capabilities.regions(d)&&tr('出图区域'),
    capabilities.notebook(d)&&tr('实验档案'),
    capabilities.source3d(d)&&tr('原始三维副本')
  ].filter(Boolean);
}
// Old files without a build number keep their original shape. Introducing
// a header on every save would lock out programs that can read the drawing.
const auditedFeatures=new Set(['worksheet','conditions','reaction','notebook','regions','yields']);
const needs2201=features=>features.some(key=>!auditedFeatures.has(key));
const needs2301=keys=>keys.includes('source3d')||keys.includes('calculationProperties')||keys.includes('spectralUnits')||keys.includes('archivedCalculations')||keys.includes('boundedYields')||keys.includes('calculationDetails')||keys.includes('explicitValence')||keys.includes('chargedElementList')||keys.includes('ringAlignment')||keys.includes('bondStacking');
const readerTag=keys=>needs2301(keys)?READER_2301:needs2201(keys)?READER_2201:null;
export function minimumReader(d){
  const required=features(d);
  if(readerTag(required)===READER_2301)return {Version:'2.0.0',Build:2301};
  if(needs2201(required))return {Version:'1.0.44',Build:2201};
  if(required.length||d.version>1||d.atoms?.some(a=>a?.tilt))return {Version:'1.0.44',LegacyBuild:AUDITED_144};
  return {Version:'1.0.43'};
}
function wrap(d){
  const requires=features(d);
  if(!requires.length)return d;
  const minimumReader=readerTag(requires);
  return {format:PROTECTED,requires,...(minimumReader?{minimumReader}:{}),drawing:d};
}
export function protectedDrawing(d){
  checkDrawingSize(d);
  checkDrawingGeometry(d);
  return wrap(d);
}
// Old readers may expand an explicit MDL valence into H atoms and bonds.
// Keep the legacy clipboard shape for ordinary drawings.
export function clipboardDrawing(fragment){
  if(explicitValence(fragment)||chargedElementList(fragment)||capabilities.bondStacking(fragment))return protectedDrawing({...fragment,format:'StructureStudio'});
  checkDrawingGeometry(fragment);
  return fragment;
}
function matchingFeatures(d,keys){
  // Existing documents predate the explicitValence marker. They are still
  // checked field by field on import and gain the guard when next saved.
  const present=features(d).filter(k=>k!=='explicitValence'||keys.includes(k));
  return present.sort().join(',')===[...keys].sort().join(',');
}
export function openEnvelope(o){
  if(o?.format!==PROTECTED)return o;
  const d=o.drawing;
  if(Object.keys(o).some(k=>!['format','drawing','requires','minimumReader'].includes(k))||d?.format!=='StructureStudio'||!Array.isArray(d.atoms)||!Array.isArray(d.bonds)||
     !Array.isArray(d.arrows)||!Array.isArray(d.texts)||!Array.isArray(o.requires)||!o.requires.length||
     o.requires.some(k=>typeof k!=='string'||!Object.hasOwn(capabilities,k))||
     (Object.hasOwn(o,'minimumReader')&&(!readerTag(o.requires)||o.minimumReader!==readerTag(o.requires)))||
      (needs2301(o.requires)&&o.minimumReader!==READER_2301)||
     !matchingFeatures(d,o.requires))
    throw Error(tr('此文件含有无法读取的数据，请保留原件并使用创建它的程序打开。'));
  return d;
}
// Old recovery copies may omit format and version. A foreign named
// format must not become an empty document with a path that Save can own.
// An imported file can be overwritten by Save. Pasting a fragment can
// likewise change the chemistry of a document. Mark external reads without
// changing the payload or making internal repair/history readers strict.
const nativeInputs=new WeakSet();
export const nativeInput=o=>nativeInputs.has(o);
export function parseDrawingText(text,{clipboard=false,optional=false}={}){
  let raw;
  try{raw=JSON.parse(text);}
  catch(e){
    if(!clipboard)throw e;
    if(optional&&!/"(?:atoms|bonds|format)"\s*:/.test(text))return null;
    throw Error(tr('无法识别剪贴板内容'));
  }
  const kinds=['atoms','bonds','texts','arrows','graphics'];
  const fragment='StructureStudio.Fragment';
  if(clipboard&&optional&&!['StructureStudio',fragment,PROTECTED].includes(raw?.format)&&
     !kinds.some(k=>Object.hasOwn(raw??{},k)))return null;
  const d=openEnvelope(raw);
  if(!d||(d.format!=null&&d.format!=='StructureStudio'&&!(clipboard&&d.format===fragment))||
     (raw===d&&['requires','minimumReader','drawing'].some(k=>Object.hasOwn(d,k)))||
     !kinds.some(k=>k!=='bonds'&&Array.isArray(d[k])&&(!clipboard||d[k].length))||
     kinds.some(k=>d[k]!==undefined&&!Array.isArray(d[k]))||
     (d.format==null&&Object.hasOwn(d,'version')&&
       (!Number.isSafeInteger(d.version)||d.version<0||d.version>2)))
    throw Error(tr('不是 OpenDraw 文档'));
  // These fields first shipped under a capability guard. There is no
  // legacy unwrapped representation for them. Do not accept a drawing
  // stripped of its envelope, then silently give it overwrite authority.
  if(raw===d&&(chargedElementList(d)||capabilities.ringAlignment(d)||capabilities.bondStacking(d)||capabilities.source3d(d)||capabilities.spectralUnits(d)||capabilities.calculationProperties(d)))
    throw Error(tr('此文件含有无法读取的数据，请保留原件并使用创建它的程序打开。'));
  if(raw===d)nativeInputs.add(raw);
  return raw;
}
// Legacy readers fill omitted defaults. An explicitly null element, order or
// wedge is different: substituting C, a single bond or no stereochemistry can
// change the compound. Null is normal for labels and implicit H counts.
function validChemicalFields(d){
  return !d.atoms?.some(a=>!a||a.el!==undefined&&(typeof a.el!=='string'||!a.el.trim())||
    a.charge===null||a.iso===null||a.rad===null||a.mdlChiral===null||a.tilt===null)&&
    !d.bonds?.some(b=>!b||b.order===null||b.stereo===null||b.dbl===null||
      (b.crossingOrder!==undefined&&!crossingLevel(b)));
}
// A damaged bond must not become a single bond or disappear on the next
// save or paste. Older drawings can omit headers, IDs and defaults. Check
// the explicitly stored attributes even when the header is incomplete.
function ordinaryDrawingIntact(raw,doc){
  if(!validChemicalFields(raw)||!ordinaryStylesIntact(raw,doc))return false;
  const fields={
    atoms:['rec','chk','charge','hc','rad','valenceH','mdlChiral','label','nick','tilt','cdElements','cdAutoH'],
    bonds:['a','b','order','stereo','ends','dbl','cdBond','crossingOrder'],
    texts:['text','cdLabel'],arrows:['kind','rxn'],graphics:['kind','cdLink'],
  };
  for(const [kind,keys] of Object.entries(fields)){
    const rows=raw[kind]??[],items=doc[kind];
    if(rows.length!==items.size)return false;
    let i=0;
    for(const item of items.values()){
      const r=rows[i++];
      if((r.id!=null&&r.id!==item.id)||!sameStyleRef(r,item))return false;
      // Old pseudo-elements and mass numbers outside the editor's range
      // can survive as visible labels, never as a different isotope.
      if(kind==='atoms'){
        if(r.el!=null&&r.el!==item.el&&r.el!==item.label)return false;
        if(r.iso!=null&&r.iso!==item.iso&&(r.label||item.iso!==0||item.label!==String(r.iso)+r.el))return false;
      }
      for(const k of keys){
        if(k==='mdlChiral'&&r[k]===false&&!item[k])continue;
        if(r[k]!=null&&!sameDetail(r[k],item[k]))return false;
      }
    }
  }
  // Re-keying a stereogroup to its first atom is valid. Losing the
  // group, changing its sign or accepting a coerced ID is not.
  if(raw.atoms?.some(a=>a.mdlRelative!==undefined)&&
     !sameStereoPartition(raw.atoms,[...doc.atoms.values()]))return false;
  // An orphan can exist in memory after an edit. It is not serialized by
  // Doc.toJSON, so accepting it from a file would make Save As discard it.
  return sameAttachedData(raw,{records:doc.usedRecords(),checks:doc.usedChecks()});
}
// A protected file must never silently lose a required section when the
// typed drawing is rebuilt. Ordinary inputs retain the legacy defaults.
export function verifyReadback(raw,doc,fragment=false){
  const expected=openEnvelope(raw);
  if(expected===raw&&!fragment){
    if(!ordinaryDrawingIntact(raw,doc))
      throw Error(tr('此文件含有无法读取的数据，请保留原件并使用创建它的程序打开。'));
    return;
  }
  const actual=doc.toJSON();
  const damaged=()=>{throw Error(tr('此文件含有无法读取的数据，请保留原件并使用创建它的程序打开。'));};
  if(!validChemicalFields(expected))damaged();
  const allowed=new Set(['format','version','style','styles','settings','nextId','atoms','bonds','texts',
    'arrows','graphics','records','checks','editRules','dataGroups','measurements','notebook','regions','yieldLinks','repeatUnits','routePlans']);
  if(Object.keys(expected).some(k=>!allowed.has(k)))damaged();
  for(const k of ['atoms','bonds','texts','arrows','graphics','measurements','notebook','regions','yieldLinks','repeatUnits','routePlans']){
    if(expected[k]===undefined)continue;
    if(!Array.isArray(expected[k])||expected[k].length!==(actual[k]||[]).length)damaged();
    if(['atoms','bonds','texts','arrows','graphics'].includes(k)&&
       expected[k].some((o,i)=>!o||o.id!==actual[k][i].id||!sameStyleRef(o,actual[k][i])))damaged();
  }
  // These readers deliberately ignore unknown fields in old fragments.
  // A newer protected document must retain them or stay read-only.
  for(const list of ['measurements','yieldLinks','repeatUnits','routePlans']){
    if(!expected[list]?.length)continue;
    const fields=list==='repeatUnits'?['atoms','connect','label','shape','sourceMode','multiple']:list==='routePlans'?
      ['step','product','yield','extra','target','unit','feeds','ratios','branch']:Object.keys(actual[list][0]);
    if(expected[list].some(r=>Object.keys(r).some(k=>!fields.includes(k))))damaged();
  }
  if(!sameDetail(expected.dataGroups,actual.dataGroups)||!sameRules(expected.editRules,actual.editRules))damaged();
  if(!sameStereoPartition(expected.atoms,actual.atoms))damaged();
  for(const kind of ['atoms','texts','arrows','graphics'])
    if(expected[kind]?.some((o,i)=>!sameGroup(o,actual[kind][i])))damaged();
  if(!sameAttachedData(expected,actual))damaged();
  for(const [i,r] of expected.arrows.entries()){
    const saved=actual.arrows[i];
    // Older editors emitted an explicit false after the second reflection.
    if((r.flatHeadRight??false)!==(saved.flatHeadRight??false))damaged();
    if((r.kind==='fishhook'||r.kind==='curved')&&(r.curv??0)!==(saved.curv??0))damaged();
  }
  if(!preservesStyle(expected.style,actual.style))damaged();
  for(const [sid,style] of Object.entries(expected.styles||{}))
    if(!Object.hasOwn(actual.styles,sid)||!preservesStyle(style,actual.styles[sid]))damaged();
  if(capabilities.calculations(expected))for(const [i,n] of expected.notebook.entries())
    if(!sameDetail(n.calculations,actual.notebook[i]?.calculations))damaged();
  for(const [list,keys] of Object.entries(retained))
    for(const [i,item] of (expected[list]??[]).entries())for(const key of keys)
      if(item[key]!=null&&!sameDetail(item[key],actual[list][i][key]))damaged();
  for(const [i,atom] of expected.atoms.entries()){
    const clean=actual.atoms[i];
    for(const key of Object.keys(atom))if(!Object.hasOwn(clean,key)&&
        !['cshow','mdlChiral','hl','lp','color','sid','chk','grp'].includes(key)&&atom[key]!=null)damaged();
  }
  for(const [i,t] of expected.texts.entries()){
    if(t.panelFor!==actual.texts[i].panelFor||t.gen?.src?.polymer!==actual.texts[i].gen?.src?.polymer)damaged();
  }
  if(features(expected).join(',')!==features(actual).join(','))damaged();
  for(const [list,key] of cdxFields)for(const [i,item] of (expected[list]||[]).entries()){
    if(item[key]!==undefined&&!sameDetail(item[key],actual[list][i][key]))damaged();
  }
}
// Keep in step with makeEnvelope in ole_common.go. The stream contains
// the raw UTF-8 drawing verbatim, plus an ASCII wrapper and optional tuple.
const officeHeader=JSON.stringify({app:'OpenDraw',version:APP_VERSION,doc:null}).length-4;
function framing(drawing) {
  return officeHeader+(drawing.format===PROTECTED?JSON.stringify([PROTECTED,null]).length-4:0);
}
// Validate the representation that will actually be handed to the next
// reader. In particular, a compatibility copy can add shapes and styles.
function checkOutput(drawing,options){
  const body=drawing.format===PROTECTED?drawing.drawing:drawing;
  const work=checkDrawingSize(body,options,true);
  checkNotebookSize(body.notebook);
  return work;
}
export function checkSnapshot(text){
  checkDrawingBytes(text,graphBudget());
  const raw=parseDrawingText(text);
  checkOutput(raw);
}
export function checkedText(drawing,readback,replacer,options){
  const work=checkOutput(drawing,options);
  const text=JSON.stringify(drawing,replacer);
  const left=checkDrawingBytes(text,work,options?.office?framing(drawing):0,!!options?.onSpace);
  options?.onSpace?.(left);
  if(readback){
    const raw=JSON.parse(text);
    // Use the same retention check as Open on a newly serialized drawing.
    // The lower-level history and clipboard readers stay permissive.
    if(raw.format==='StructureStudio'&&raw.version>=1&&raw.checks?.some(c=>c.items?.some(i=>i.retained)))
      nativeInputs.add(raw);
    const copy=readback(raw);
    // The legacy reader deliberately accepts and cleans incomplete records.
    // Never publish a new file that needs such cleanup to reopen.
    if(raw.format!==PROTECTED&&(!sameGeometry(raw,copy)||!ordinaryDrawingIntact(raw,copy)))
      throw Error(tr('此文件含有无法读取的数据，请保留原件并使用创建它的程序打开。'));
  }
  return text;
}
export function nativeText(doc,readback,options){
  return checkedText(wrap(doc.toJSON()),readback,undefined,options);
}
// History stores only the drawing, while on disk some features require
// an envelope. Validate that exact output first. For protected files the
// body is the last field of wrap(). Only re-encode a possible no-op, and
// always compare the entire unwrapped snapshot before dropping a step.
export function checkedEditChanged(doc,before,limits){
  const drawing=doc.toJSON(),file=wrap(drawing);
  const text=checkedText(file,undefined,undefined,{limits});
  if(file===drawing)return text!==before;
  return !text.endsWith(before,text.length-1)||JSON.stringify(drawing)!==before;
}
export function recoveryText(drawing,options){
  return checkedText(wrap(drawing),undefined,undefined,options);
}
// Preflight the exact editable data before a cut can remove any objects.
// Protected fragments are checked by the reader itself. Ordinary fragments
// use a permissive legacy reader, so verify their round trip explicitly.
export function clipboardText(fragment,readback,cut=false,options){
  const payload=clipboardDrawing(fragment),text=checkedText(payload,undefined,undefined,options);
  if(cut||payload.format===PROTECTED){
    const raw=JSON.parse(text),copy=readback(raw);
    if(raw.format!==PROTECTED)verifyReadback(raw,copy,true);
  }
  return text;
}
export function legacyDrawing(d){
  if(explicitValence(d))throw Error(valenceLoss());
  if(newStereo(d))throw Error(stereoLoss());
  if(cdxDetails(d))throw Error(cdxLoss());
  const {measurements,notebook,regions,yieldLinks,repeatUnits,dataGroups,routePlans,editRules,...out}=d;
  if(capabilities.source3d(d))out.checks=d.checks.map(withoutSource);
  if(capabilities.bondStacking(d))out.bonds=d.bonds.map(({crossingOrder,...rest})=>rest);
  if(repeatUnits?.length){
    const atoms=new Map(d.atoms.map(a=>[a.id,a])),bonds=new Map(d.bonds.map(b=>[b.id,b]));
    out.graphics=[...(d.graphics||[])];
    // Each outline is an ordinary graphic in an older reader. Reserve its
    // id in the same namespace as the retained objects, including on wrap.
    const other=new Set();
    let high=0;
    for(const block of [d.atoms,d.bonds,d.texts,d.arrows,out.graphics]){
      for(const obj of block){
        high=Math.max(high,obj.id);
        if(block!==d.atoms&&block!==d.bonds)other.add(obj.id);
      }
    }
    const after=id=>id===Number.MAX_SAFE_INTEGER?1:id+1;
    let next=nextDrawingId(high,d.nextId,atoms,bonds,other);
    for(const n of inspectUnits({atoms,bonds},repeatUnits)){
      const box=repeatBox(n,id=>atoms.get(id),d.style?.bondLength||14.4);
      if(!box)throw Error(tr('请检查重复单元及其两条跨界键'));
      out.graphics.push({id:next,kind:'bracket',style:n.unit.shape||'square',x:box.x,y:box.y,rot:box.angle,
        w:box.width,h:box.height,sub:n.unit.label});
      other.add(next);
      next=nextFreeId(after(next),atoms,bonds,other);
    }
    out.nextId=next;out.version=2;
  }
  out.texts=d.texts.map(({parts,panelFor,...t})=>{
    if(t.gen?.src?.polymer)delete t.gen;
    return t;
  });
  if(arrowStyle(d)){
    const plain=({headLength,headWidth,...s})=>s;
    if(d.style)out.style=plain(d.style);
    out.styles=Object.fromEntries(Object.entries(d.styles||{}).map(([k,v])=>[k,plain(v)]));
  }
  out.arrows=d.arrows.map(({rxn,...r})=>r);
  out.version=drawingVersion(out);
  checkDrawingSize(out);
  checkDrawingGeometry(out);
  return out;
}
export function compatibleCopy(ui,h){
  const app=ui.app;
  app.commitInput();
  const state=app.documentState(),drawing=state.doc.toJSON();
  if(explicitValence(drawing))return ui.toast(valenceLoss(),'info');
  if(newStereo(drawing))return ui.toast(stereoLoss(),'info');
  if(cdxDetails(drawing))return ui.toast(cdxLoss(),'info');
  let legacy,paper;
  try{legacy=legacyDrawing(drawing);paper=fixedPaperCopy(legacy,state.doc);}
  catch(e){return ui.toast(e.message||String(e),'err');}
  const fixed=h('input',{type:'checkbox',id:'compat-fixed'});
  const title=tr('保存兼容副本');
  const omitted=[
    capabilities.worksheet(drawing)&&tr('计量表'),
    capabilities.plan(drawing)&&tr('用量分配'),
    capabilities.conditions(drawing)&&tr('条件分栏'),
    capabilities.reaction(drawing)&&tr('反应映射'),
    capabilities.yields(drawing)&&tr('收率关联'),
    capabilities.editing(drawing)&&tr('锁定和自动排版设置'),
    capabilities.bondStacking(drawing)&&tr('手动设置的交叉键层次'),
    capabilities.regions(drawing)&&tr('出图区域'),
    capabilities.atomData(drawing)&&tr('原子数据'),
    capabilities.source3d(drawing)&&tr('原始三维副本'),
    capabilities.notebook(drawing)&&tr('实验档案'),
    capabilities.calculations(drawing)&&tr('计算记录')
  ].filter(Boolean);
  const hasView=legacy.atoms.some(a=>a.tilt),hasLabels=legacy.texts.some(t=>t.arrowAnchor);
  const fixLabel=hasView&&hasLabels?tr('兼容 1.0.43，固定当前视角和条件文字位置'):
    hasView?tr('兼容 1.0.43，固定当前透视'):tr('兼容 1.0.43，固定条件文字位置');
  const notes=[capabilities.panelLinks(drawing)&&tr('编号将转为普通文字。'),
    arrowStyle(drawing)&&tr('箭头将使用默认尺寸。'),
    drawing.repeatUnits?.length&&tr('重复单元将改为普通括号。')].filter(Boolean);
  const body=h('div',{},
    omitted.length?h('p',{},tr('副本不含{0}。',omitted.join(listSep()))):null,
    notes.length?h('p',{class:'hint'},notes.join(' ')):null,
    paper&&(hasView||hasLabels)?h('label',{class:'check'},fixed,fixLabel):
      paper?h('p',{class:'hint'},tr('副本可用 OpenDraw 1.0.43 打开。')):null,
    !paper?h('p',{class:'hint'},tr('副本需要支持格式 2 的 OpenDraw 1.0.44。')):null);
  return ui.openModal(title,body,[{label:tr('取消')},{label:tr('另存一份'),primary:true,run:async()=>{
    if(!app.documentCurrent(state))throw Error(tr('文档已变化，请重新打开'));
    const data=checkedText(fixed.checked&&paper?paper:legacy,state.doc.constructor.fromJSON);
    const saved=await app.queueFileSave({title,defaultName:app.fileName+'-compat.chemdoc',
      filters:app.fileFilters('save'),data,protectOwner:true});
    return !!saved;
  }}]);
}
