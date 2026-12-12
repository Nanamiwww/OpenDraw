import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Doc } from '../frontend/dist/js/model.js';
import { MolfileError, isSdfSeparator, molEndIndex } from '../frontend/dist/js/molfile.js';
import { addMolToDoc, identifiers, parseChemText, smilesToMol } from '../frontend/dist/js/io.js';
import { summarize, siFormulaText } from '../frontend/dist/js/chem.js';
import { trackRecords } from '../frontend/dist/js/identity.js';
import { namingGroups, namingInputGroup } from '../frontend/dist/js/namer.js';
import { bilingualName, formulaAndMass } from '../frontend/dist/js/naming-pair.js';
import { setRDKit, rdkitReady } from '../frontend/dist/js/rdkit.js';
import { recordPtGeometry } from '../frontend/dist/js/pt-geometry.js';
import { recordSolvate } from '../frontend/dist/js/solvate.js';
import { recordDeclaration } from '../frontend/dist/js/record-declarations.js';

import { NAME, ANALYZE, BATCH, MAX_RECORDS, MAX_TEXT, sharedProperties, toolDefinitions } from './tools.mjs';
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

class InputError extends Error {}
function refuse(message) { throw new InputError(message); }
function checkArgs(tool, args) {
  const def = toolDefinitions.find(t => t.name === tool);
  if (!def || !args || typeof args !== 'object' || Array.isArray(args)) refuse('无效的工具或参数。');
  if (Object.keys(args).some(key => !Object.hasOwn(def.inputSchema.properties,key))) refuse('参数中有此工具不支持的字段。');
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
    for (const line of tail) {
      if (/^M  END\s*$/.test(line)) refuse('一次只能处理一条结构记录。');
      const tagged = /^>\s*(?:\S+\s+)*?<([^<>]*)>/.exec(line);
      const numbered = /^>\s*(?:\([^()]*\)\s*)*DT\d+\s*(?:\([^()]*\)\s*)*$/.test(line);
      if (tagged || numbered) {
        if (tagged && !tagged[1].trim()) refuse('SDF 数据字段名不能为空。');
        if (inValue) refuse('相邻 SDF 数据字段之间缺少空行。');
        inValue = true;
      } else if (!line.trim()) inValue = false;
      else if (!inValue) refuse('SDF 数据项缺少有效的字段名。');
    }
  }
  const parsed = parseChemText(lines.join('\n'));
  if (parsed.kind !== 'mol' || parsed.mols.length !== 1 || parsed.skipped?.length) refuse('请提供一条完整的 V2000 或 V3000 记录。');
  return parsed.mols[0];
}
function readDocument({format,structure}) {
  let mol;
  try {
    if (format === 'smiles') {
      const s = structure.trim();
      if (/:\d+\]/.test(s)) refuse('SMILES、MOL 和 SDF 均不支持原子映射。请保留原文件，仅提交去除映射的副本。');
      if (s.length > 4096) refuse('SMILES 最多 4096 个字符。');
      if (/@(?:AL|SP|TB|OH)/.test(s)) refuse('暂不支持此扩展立体构型。请保留原始构型信息。');
      if (/[\s|]/u.test(s)) refuse('请输入单行 SMILES，不含名称、空格或扩展字段。');
      if ((s.match(/\[[^\]]*\]|Cl|Br|[BCNOSPFIbcnops*]/g) || []).length > MAX_ATOMS) refuse('单条结构最多 256 个原子。');
      mol = smilesToMol(s);
    } else mol = molRecord(structure, format);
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
  const prepared = namingInputGroup(doc,groups[0],{biochemical:mode === 'biochemical'});
  if (!prepared.input) refuse(prepared.code === 'pending-import' ? '导入信息需要核对。请提供带有明确立体标注的二维 MOL/SDF 或异构 SMILES。' : prepared.reason);
  const pair=bilingualName(prepared,mode==='biochemical');
  if (!pair.names.en && !pair.names.zh) refuse([...new Set(Object.values(pair.reasons))].join('；'));
  return {mode,...pair,warnings:[...new Set([...warnings,...pair.warnings])]};
}
function properties(doc, rec, warnings) {
  const claim = recordDeclaration(rec);
  if (claim?.invalid || claim?.field === 'OPENDRAW_OCCUPANCY') refuse('记录含无效声明或未定占位，无法确定完整组成。');
  const summary = summarize(doc), comp = summary.total;
  if (summary.errors.length || comp.unknown.length) refuse('含未知基团或无效价态，无法确定完整组成。');
  if ([...doc.checks.values()].some(check => !check.done && check.items.some(i => !i.retained && i.kind !== '3d')))
    refuse('请先在桌面版中核对影响结构的导入警告。');
  const hasClaim = !!(claim || recordSolvate(rec) || recordPtGeometry(rec));
  const projected3d = warnings.includes('3d');
  const ids = hasClaim || projected3d ? null : identifiers(doc);
  if (hasClaim) warnings.push('普通 SMILES 和 InChI 无法保留此记录的完整声明。');
  else if (projected3d) warnings.push('导入时已从三维坐标投影到平面，未核对立体构型，省略结构标识符。');
  else if (!ids?.rdkitOk || ids.graph.warnings.length || ids.relativeStereo) warnings.push('无法确认可完整表示此结构的标准标识符。');
  const full = ids?.rdkitOk && !ids.graph.warnings.length && !ids.relativeStereo;
  if (full && ids.inchiReason) warnings.push(ids.inchiReason);
  const giveInchi = full && !ids.inchiReason && !comp.isoMissing.length;
  const isotopes = [...comp.isoMass, ...comp.isoMissing.map(tag => {
    const [,iso,el] = /^(\d+)([A-Za-z]+)$/.exec(tag);
    return {el,iso:Number(iso)};
  })];
  if (comp.isoMissing.length) warnings.push('同位素精确质量未收录，质量值留空。');
  return {
    formula:siFormulaText(comp.counts,isotopes), charge:comp.charge,
    averageMolarMass:Number.isFinite(summary.masses.mw) ? summary.masses.mw : null,
    monoisotopicMass:Number.isFinite(summary.masses.exact) ? summary.masses.exact : null,
    smiles:full ? ids.smiles : null, inchi:giveInchi ? ids.inchi : null, inchiKey:giveInchi ? ids.key : null, warnings,
  };
}

function nameBatch(records) {
  const rows=[];
  for (const [i,args] of records.entries()) {
    const index=i+1, mode=args.mode||'systematic';
    let warnings=[];
    try {
      const input=readDocument(args);
      warnings=input.warnings;
      const pair=names(input.doc,mode,warnings);
      if (pair.error) throw new Error('calculation failed');
      rows.push({index,ok:true,...pair,...formulaAndMass(input.doc)});
    } catch(e) {
      if (!(e instanceof InputError) || !rdkitReady()) throw e;
      rows.push({index,mode,ok:false,error:e.message,warnings});
    }
    // Never continue with or return a broken WASM instance to the pool.
    if (!rdkitReady()) throw new Error('engine unavailable');
  }
  const succeeded=rows.filter(r=>r.ok).length;
  return {total:rows.length,succeeded,failed:rows.length-succeeded,rows};
}

export async function runTool(tool,args) {
  let warnings = [];
  let started = false;
  try {
    checkArgs(tool,args);
    await loadEngine();
    started = true;
    if (tool===BATCH) {
      const data=nameBatch(args.records);
      return {reusable:true,result:{content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data}};
    }
    const input = readDocument(args);
    warnings = input.warnings;
    let data;
    if (tool === NAME) data = names(input.doc,args.mode || 'systematic',warnings);
    else if (tool === ANALYZE) data = properties(input.doc,input.rec,warnings);
    else {
      trackRecords(input.doc);
      data = {document:input.doc.toJSON(), warnings};
    }
    if (!rdkitReady()) throw new Error('engine unavailable');
    return {reusable:true, result:{content:[{type:'text',text:JSON.stringify(data)}], structuredContent:data}};
  } catch (e) {
    const reusable = e instanceof InputError && (!started || rdkitReady());
    const message = reusable ? e.message : '本地化学引擎未能完成计算。请重试。';
    const data = {error:message,warnings};
    return {reusable, result:{isError:true,content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data}};
  }
}

export async function callTool(tool,args) {
  return (await runTool(tool,args)).result;
}
