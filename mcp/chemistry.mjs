import {readFile} from 'node:fs/promises';
import {polymerPair} from '../frontend/dist/js/polymer-identify.js';
import {buildPolymer} from '../frontend/dist/js/polymer-sources.js';
import {NAMING_VERSION,NAMING_ENGINE} from '../frontend/dist/js/naming.js';
import {arrangeEta5} from '../frontend/dist/js/eta5-display.js';
import {arrangeHydrate} from '../frontend/dist/js/hydrate-display.js';
import { readName } from '../frontend/dist/js/opsin.js';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Doc } from '../frontend/dist/js/model.js';
import { nativeText, PROTECTED } from '../frontend/dist/js/native-file.js';
import { dataBytes, oversizedToolResult, ResultTooLarge, RowBudget, toolBudget } from './frames.mjs';
import { MolfileError, isSdfSeparator, molEndIndex, sdfValueLine, paddedSdfBreak, sdfTaggedHeader, sdfNumberedHeader } from '../frontend/dist/js/molfile.js';
import { addMolToDoc, identifiers, parseChemText, smilesToMol, docToMolfile, checkSdfFields } from '../frontend/dist/js/io.js';
import { summarize, displayFormula } from '../frontend/dist/js/chem.js';
import { trackRecords } from '../frontend/dist/js/identity.js';
import { namingGroups, namingInputGroup } from '../frontend/dist/js/namer.js';
import { bilingualName, formulaAndMass } from '../frontend/dist/js/naming-pair.js';
import { setRDKit, rdkitReady } from '../frontend/dist/js/rdkit.js';
import { recordPtGeometry, COORD_GEOMETRY_FIELD, coordOptions } from '../frontend/dist/js/pt-geometry.js';
import { recordSolvate, SOLVATE_FIELD } from '../frontend/dist/js/solvate.js';
import {stereoPair} from '../frontend/dist/js/stereo-axes.js';
import { recordDeclaration } from '../frontend/dist/js/record-declarations.js';

import { FROM_NAME, NAME, ANALYZE, BATCH, MAX_RECORDS, MAX_TEXT, sharedProperties, toolDefinitions } from './tools.mjs';
export { toolDefinitions };

const require = createRequire(import.meta.url);
const MAX_ATOMS = 256;
const MAX_BONDS = 512;
let ready;
function loadEngine() {
  if (rdkitReady()) return;
  if (!ready) {
    const makeRDKit = require('../frontend/dist/lib/RDKit_minimal.js');
    const wasm = fileURLToPath(new URL('../frontend/dist/lib/RDKit_minimal.wasm', import.meta.url));
    ready = makeRDKit({ locateFile: () => wasm, print() {}, printErr() {} }).then(setRDKit).finally(() => {
      ready = undefined;
    });
  }
  return ready;
}

import {InputError,batchTools,checkResearch,research} from './research.mjs';
function refuse(message) { throw new InputError(message); }
function checkArgs(tool, args) {
  const def = toolDefinitions.find(t => t.name === tool);
  if (!def || !args || typeof args !== 'object' || Array.isArray(args)) refuse('无效的工具或参数。');
  if (Object.keys(args).some(key => !Object.hasOwn(def.inputSchema.properties,key))) refuse('参数中有此工具不支持的字段。');
  if (batchTools.has(tool)) return checkResearch(def,args);
  if (Object.hasOwn(args,'output') && !def.inputSchema.properties.output.enum.includes(args.output))
    refuse('output 仅接受 document 或 chemdoc。');
  if (tool===FROM_NAME) {
    if(typeof args.name!=='string'||!args.name.trim()||args.name.length>512||/[\u0000-\u001f\u007f]/u.test(args.name))
      refuse('请输入单个中文名或英文名，最多 512 个字符。');
    if(/^\d{2,7}-\d\d-\d$/.test(args.name.trim()))refuse('离线工具不查询 CAS 号。');
    return;
  }
  if (tool===BATCH) {
    if (!Array.isArray(args.records) || !args.records.length || args.records.length>MAX_RECORDS)
      refuse('每批须包含 1 至 16 条结构记录。');
    let total=0;
    for (const [i,record] of args.records.entries()) {
      try { checkArgs(NAME,record); }
      catch(e) {
        if (!(e instanceof InputError)) throw e;
        refuse('第 '+(i+1)+' 条记录的参数无效。'+e.message);
      }
      total+=record.structure.length;
      if (total>MAX_TEXT) refuse('每批结构文本合计不得超过 131072 个字符。');
    }
    return;
  }
  if (!sharedProperties.format.enum.includes(args.format) || typeof args.structure !== 'string' ||
      !args.structure.trim() || args.structure.length > MAX_TEXT) refuse('请提供一条 SMILES、MOL 或 SDF 文本，最多 131072 个字符。');
  if (Object.hasOwn(args,'mode') && !['systematic','biochemical'].includes(args.mode)) refuse('mode 仅接受 systematic 或 biochemical。');
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(args.structure)) refuse('输入含无效控制字符。');
}

function molRecord(text, format) {
  const lines = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trimEnd().split('\n');
  const delimiters = lines.filter(isSdfSeparator);
  if (format === 'sdf') {
    if (delimiters.length !== 1 || !isSdfSeparator(lines.at(-1))) refuse('SDF 必须是以 $$$$ 结束的一条完整记录。');
    lines.pop();
  } else if (delimiters.length) refuse('带 $$$$ 分隔符的记录须使用 sdf 格式。');
  const end = molEndIndex(lines);
  if (end < 0) refuse('MOL/SDF 缺少结构结束标记 M  END。');
  const tail = lines.slice(end + 1);
  if (format === 'mol' && tail.some(line => line.trim())) refuse('MOL 的 M  END 后有额外内容；含数据字段时请提交完整 SDF。');
  // Accept the same tagged items and DT field numbers as the desktop reader.
  // Check the framing so an extra connection table or stray text is never silently skipped.
  if (format === 'sdf') {
    let inValue = false;
    for (const [i, line] of tail.entries()) {
      if (/^M  END\s*$/.test(line)) refuse('一次只能处理一条结构记录。');
      const tagged = sdfTaggedHeader(line);
      const numbered = sdfNumberedHeader(line);
      if (tagged || numbered) {
        if (tagged && !tagged[1].trim()) refuse('SDF 数据字段名不能为空。');
        if (inValue) refuse('相邻 SDF 数据字段之间缺少空行。');
        inValue = true;
      } else if (!sdfValueLine(line) || paddedSdfBreak(line,tail[i+1]||'') || (!inValue&&!line.trim())) inValue = false;
      else if (!inValue) refuse('SDF 数据项缺少有效的字段名。');
    }
  }
  const parsed = parseChemText(lines.join('\n'));
  if (parsed.kind !== 'mol' || parsed.mols.length !== 1 || parsed.skipped?.length) refuse('请提供一条完整的 V2000 或 V3000 记录。');
  return parsed.mols[0];
}
// Only the offline name reader may supply a stereogroup. Keep public
// SMILES input plain. Do not pass through arbitrary CX fields or a
// title, and never turn a grouped result into one enantiomer.
function namedGroup(s){
  const m=/^[^\s|]+ \|([&o][1-9]\d*:\d+(?:,\d+)*(?:,[&o][1-9]\d*:\d+(?:,\d+)*)*)\|$/.exec(s);
  if(!m)return null;
  const ids=new Set(),sites=new Set(),groups=[];
  for(const field of m[1].split(/,(?=[&o])/)){
    const [id,body]=field.split(':');
    if(ids.has(id)||Number(id.slice(1))>MAX_ATOMS)refuse('无法完整保留立体分组。');
    ids.add(id);
    const members=body.split(',').map(Number);
    for(const i of members){
      if(!Number.isSafeInteger(i)||i>=MAX_ATOMS||sites.has(i))refuse('无法完整保留立体分组。');
      sites.add(i);
    }
    groups.push(id[0]+':'+members.sort((a,b)=>a-b).join(','));
  }
  return groups.sort().join(';');
}
function checkGroup(atoms,expected){
  // V3000 can renumber groups. Compare sign and membership, so a
  // merger of two equivalent ions or a split group is still a failure.
  const sets=new Map();
  for(const [i,a]of atoms.entries()){
    const id=a.mdlRelative;
    if(!id)continue;
    if(!sets.has(id))sets.set(id,[]);
    sets.get(id).push(i);
  }
  const actual=[...sets].map(([id,indices])=>(id>0?'&':'o')+':'+indices.join(',')).sort().join(';');
  if(actual!==expected)refuse('无法完整保留立体分组。');
}

function readDocument({format,structure},field,group=null) {
  let mol;
  try {
    if (format === 'smiles') {
      const s = structure.trim();
      if (/:\d+\]/.test(s)) refuse('SMILES、MOL 和 SDF 均不支持原子映射。请保留原文件，仅提交去除映射的副本。');
      if (s.length > 4096) refuse('SMILES 最多 4096 个字符。');
      if (/@(?:AL|SP|TB|OH)/.test(s)) refuse('暂不支持此扩展立体构型。请保留原始构型信息。');
      if (!group && /[\s|]/u.test(s)) refuse('请输入单行 SMILES，不含名称、空格或扩展字段。');
      if ((s.match(/\[[^\]]*\]|Cl|Br|[BCNOSPFIbcnops*]/g) || []).length > MAX_ATOMS) refuse('单条结构最多 256 个原子。');
      mol = smilesToMol(s);
      if(field&&mol)mol.props=[...(mol.props||[]),field];
    } else {
      mol = molRecord(structure, format);
      try { checkSdfFields([mol]); }
      catch { refuse('记录名称或字段超出原生文档可保留的范围。'); }
    }
  } catch (e) {
    if (e instanceof InputError) throw e;
    if (e instanceof MolfileError || e.integrity || e.unsupported) refuse(e.message);
    refuse('无法完整解析所提供的结构记录。');
  }
  if (!mol?.atoms?.length) refuse('输入未生成可编辑的分子结构。');
  if (mol.atoms.length > MAX_ATOMS || mol.bonds.length > MAX_BONDS) refuse('单条结构最多 256 个原子、512 条键。');
  const doc = new Doc();
  const added = addMolToDoc(doc,mol);
  const rec = doc.records.get(added.record);
  if (added.recordDropped || added.truncated || added.fieldsDropped || (rec &&
      (rec.name !== (mol.name || '').trim() || JSON.stringify(rec.props) !== JSON.stringify(mol.props || [])))) refuse('记录名称或字段超出原生文档可保留的范围。');
  if ([...doc.atoms.values()].some(a => !Number.isFinite(a.x) || !Number.isFinite(a.y) || Math.abs(a.x) >= 1e7 || Math.abs(a.y) >= 1e7))
    refuse('输入坐标不能保存在原生文档中。');
  const warnings = [...new Set(mol.notes || [])];
  if (mol.expandedSup) warnings.push(`${mol.expandedSup} 个缩写无法核实，已保留原始结构`);
  if (mol.ignoredAliases) warnings.push(`已按连接表保留原子，忽略 ${mol.ignoredAliases} 个显示别名`);
  return {doc, rec, warnings};
}

function names(doc, mode, warnings) {
  const groups = namingGroups(doc, [...doc.atoms.keys()]);
  if (groups.length !== 1) refuse('一次只能对一条完整记录命名。');
  if(doc.repeatUnits.length&&mode==='systematic'&&groups[0].frags.length===1){
    const names=polymerPair(doc,groups[0].frags[0]);
    if(names)return {mode,polymer:true,nomenclature:'source-based',names,reasons:{},warnings,engine:NAMING_ENGINE,ruleVersion:NAMING_VERSION};
  }
  const prepared = namingInputGroup(doc,groups[0],{biochemical:mode === 'biochemical'});
  if (!prepared.input) refuse(prepared.code === 'pending-import' ? '导入信息需要核对。请提供带有明确立体标注的二维 MOL/SDF 或异构 SMILES。' : prepared.reason);
  const pair=bilingualName(prepared,mode==='biochemical');
  if (!pair.names.en && !pair.names.zh) refuse([...new Set(Object.values(pair.reasons))].join('；'));
  return {mode,...pair,warnings:[...new Set([...warnings,...pair.warnings])]};
}
function properties(doc, rec, warnings) {
  const claim = recordDeclaration(rec);
  if (claim?.invalid || claim?.field === 'OPENDRAW_OCCUPANCY') refuse('记录含无效声明或未定占位，无法确定完整组成。');
  if(doc.repeatUnits.length)refuse('请先将重复单元展开为确定的链长');
  const summary = summarize(doc), comp = summary.total;
  if (summary.errors.length || comp.unknown.length) refuse('含未知基团或无效价态，无法确定完整组成。');
  if ([...doc.checks.values()].some(check => !check.done && check.items.some(i => !i.retained && i.kind !== '3d')))
    refuse('请先在桌面版中核对影响结构的导入警告。');
  const hasClaim = !!(claim || recordSolvate(rec) || recordPtGeometry(rec));
  const projected3d = warnings.includes('3d');
  const ids = hasClaim || projected3d ? null : identifiers(doc);
  if(claim?.field==='OPENDRAW_ISOTOPE_LABEL'){
    if(![...doc.atoms.values()].some(a=>a.isotope||a.iso))refuse('请核对同位素标记的位置和原子数。');
    warnings.push('分子式和质量对应标记组分，样品丰度未指定。');
  }
  if (hasClaim) warnings.push('普通 SMILES 和 InChI 无法保留此记录的完整声明。');
  else if (projected3d) warnings.push('导入时已从三维坐标投影到平面，未核对立体构型，省略结构标识符。');
  else if (ids?.unreadableWedge) warnings.push(ids.reason);
  else if (ids?.relativeStereo) warnings.push('V3000 保留了立体分组，已省略普通 SMILES 和 InChI。');
  else if (!ids?.rdkitOk || ids.graph.warnings.length) warnings.push('无法确认可完整表示此结构的标准标识符。');
  const full = ids?.rdkitOk && !ids.graph.warnings.length && !ids.relativeStereo && !ids.unreadableWedge;
  if (full && ids.inchiReason) warnings.push(ids.inchiReason);
  const giveInchi = full && !ids.inchiReason && !comp.isoMissing.length;
  if (comp.isoMissing.length) warnings.push('同位素精确质量未收录，质量值留空。');
  return {
    formula:displayFormula(comp,false), charge:comp.charge,
    averageMolarMass:Number.isFinite(summary.masses.mw) ? summary.masses.mw : null,
    monoisotopicMass:Number.isFinite(summary.masses.exact) ? summary.masses.exact : null,
    smiles:full ? ids.smiles : null, inchi:giveInchi ? ids.inchi : null, inchiKey:giveInchi ? ids.key : null, warnings,
  };
}

// Match desktop saves, including protected-document readback. Keep the
// object API for consumers that inspect document.atoms. Never duplicate
// large drawings just to transport the envelope alongside the object.
function drawingFields(doc,output) {
  let text;
  try { text=nativeText(doc,Doc.fromJSON); }
  catch { refuse('原生文档未通过回读校验，请保留原始记录。'); }
  if(output==='chemdoc')return {chemdoc:text};
  const raw=JSON.parse(text);
  if(raw.format!==PROTECTED)return {document:raw};
  const {drawing:document,...documentHeader}=raw;
  return {document,documentHeader};
}

async function fromName(text,output) {
  const name=text.trim();
  const answer=await readName(name,async()=>readFile(new URL('../frontend/dist/lib/opsin/opsin.dat',import.meta.url)));
  if (answer.code==='label')refuse('请核对同位素标记的位置和原子数。');
  if (answer.code==='condensed')refuse('暂不支持该缩合阴离子的结构。');
  if (answer.code==='tribromide')refuse('无法无损绘制三溴离子（Br₃⁻）。');
  if (answer.code==='salt')refuse('请核对成盐位点和离子配比。');
  if (answer.bonding)refuse('请核对成键数和位次。');
  if (answer.ambiguous||answer.code==='ambiguous'||answer.code==='locants')
    refuse('名称有歧义，请补充位次、构型或完整名称。');
  if(answer.polymer){
    const d=buildPolymer(answer.polymer);
    if(!polymerPair(d,[...d.atoms.keys()]))refuse('单元划分有歧义，请更换单体或嵌段顺序');
    const mol=docToMolfile(d,null,{version:'V3000'}).molblock;
    if(!mol)refuse('无法完整表达解析出的结构。');
    const source=d.repeatUnits.some(u=>u.sourceMode);
    return {name,polymer:true,nomenclature:'source-based',mol,formula:null,smiles:null,monoisotopicMass:null,
      ...(source||output==='chemdoc'?drawingFields(d,output):{}),warnings:source?['MOL 仅保留重复单元，单体来源见原生文档。']:[]};
  }
  if (!answer.smiles) refuse('本机无法解析该名称。');
  if(answer.geometry&&!coordOptions.includes(answer.geometry))refuse('无法保存配位声明。');
  const field=answer.axis?stereoPair(answer.axis):answer.eta5?['OPENDRAW_MULTICENTRE','eta5']:answer.geometry?[COORD_GEOMETRY_FIELD,answer.geometry]:answer.formulaField||null;
  const group=(!field||field[0]===SOLVATE_FIELD)?namedGroup(answer.smiles):null;
  const {doc,rec,warnings}=readDocument({format:'smiles',structure:answer.smiles},field,group);
  if(group)checkGroup([...doc.atoms.values()],group);
  if(field){
    if(!rec)refuse('无法保存记录声明。');
    if(answer.eta5)arrangeEta5(doc,[...doc.atoms.keys()]);
    const parts=answer.formulaField&&arrangeHydrate(doc,[...doc.atoms.keys()],answer.formulaField);
    // readCrystal checked the host and each solvent. Check the imported
    // fragments as well, without assigning one absolute hand to the host.
    if(group){
      if(recordSolvate(rec)!==field[1]||!parts)refuse('无法保存溶剂合物的组成。');
    }else names(doc,'systematic',warnings);
  }
  const result=properties(doc,rec,group?warnings.filter(x=>x!=='stereo-groups'):warnings);
  const opts=field?{geometryInRecord:true}:{};
  if(group)opts.version='V3000';
  const {molblock,graph}=docToMolfile(doc,null,opts);
  if(!molblock||graph.warnings.length)refuse('无法完整表达解析出的结构。');
  if(group){
    checkGroup(molRecord(molblock,'mol').atoms,group);
    if(result.smiles||result.inchi||result.inchiKey)refuse('无法完整保留立体分组。');
  }
  if(output==='chemdoc'){
    trackRecords(doc);
    Object.assign(result,drawingFields(doc,output));
  }
  if(!field)return {name,mol:molblock,...result};
  // A validated field from the local parser. MOL alone cannot carry
  // the geometry, hapticity or the declared roles of formula units.
  const sdf=molblock.trimEnd()+'\n>  <'+field[0]+'>\n'+field[1]+'\n\n$$$$\n';
  return {name,sdf,mol:null,...result};
}

function nameBatch(records,budget) {
  const remaining=new RowBudget(budget);
  const rows=[];
  for (const [i,args] of records.entries()) {
    const index=i+1, mode=args.mode||'systematic';
    let warnings=[];
    try {
      const input=readDocument(args);
      warnings=input.warnings;
      const pair=names(input.doc,mode,warnings);
      if (pair.error) throw new Error('calculation failed');
      rows.push({index,ok:true,...pair,...(pair.polymer?{}:formulaAndMass(input.doc))});
    } catch(e) {
      if (!(e instanceof InputError) || !rdkitReady()) throw e;
      rows.push({index,mode,ok:false,error:e.message,warnings});
    }
    // Never continue with or return a broken WASM instance to the pool.
    if (!rdkitReady()) throw new Error('engine unavailable');
    remaining.add(rows.at(-1));
  }
  const succeeded=rows.filter(r=>r.ok).length;
  return {total:rows.length,succeeded,failed:rows.length-succeeded,rows};
}

function toolReply(data,budget,reusable=true,isError=false){
  const text=JSON.stringify(data);
  const result=dataBytes(text)+(isError?15:0)>budget ? oversizedToolResult() :
    {...(isError?{isError:true}:{}),content:[{type:'text',text}],structuredContent:data};
  return {reusable,result};
}
export async function runTool(tool,args,budget=toolBudget(null,{})) {
  let warnings = [];
  let started = false;
  try {
    checkArgs(tool,args);
    await loadEngine();
    started = true;
    if (tool===BATCH || tool===FROM_NAME || batchTools.has(tool)) {
      const data=tool===BATCH?nameBatch(args.records,budget):tool===FROM_NAME?await fromName(args.name,args.output):
        await research(tool,args,{
          read:r=>{checkArgs(NAME,r);return readDocument(r);},
          fromName:name=>{checkArgs(FROM_NAME,{name});return fromName(name,args.output);},
          names,properties,
        },budget);
      if(!rdkitReady())throw Error();
      return toolReply(data,budget);
    }
    const input = readDocument(args);
    warnings = input.warnings;
    let data;
    if (tool === NAME) data = names(input.doc,args.mode || 'systematic',warnings);
    else if (tool === ANALYZE) data = properties(input.doc,input.rec,warnings);
    else {
      trackRecords(input.doc);
      data = {...drawingFields(input.doc,args.output), warnings};
    }
    if (!rdkitReady()) throw new Error('engine unavailable');
    return toolReply(data,budget);
  } catch (e) {
    if(e instanceof ResultTooLarge)return {reusable:rdkitReady(),result:oversizedToolResult()};
    const reusable = e instanceof InputError && (!started || rdkitReady());
    const message = reusable ? e.message : '本地化学引擎未能完成计算。请重试。';
    const data = {error:message,warnings};
    return toolReply(data,budget,reusable,true);
  }
}

export async function callTool(tool,args) {
  return (await runTool(tool,args)).result;
}
