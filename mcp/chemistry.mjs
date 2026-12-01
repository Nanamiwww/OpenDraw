import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Doc } from '../frontend/dist/js/model.js';
import { MolfileError } from '../frontend/dist/js/molfile.js';
import { addMolToDoc, identifiers, parseChemText, smilesToMol } from '../frontend/dist/js/io.js';
import { summarize, siFormulaText } from '../frontend/dist/js/chem.js';
import { trackRecords } from '../frontend/dist/js/identity.js';
import { namingGroups, namingInputGroup } from '../frontend/dist/js/namer.js';
import { nameStructure, NAMING_ENGINE, NAMING_VERSION } from '../frontend/dist/js/naming.js';
import { biochemicalName } from '../frontend/dist/js/naming-biochemical.js';
import { setRDKit } from '../frontend/dist/js/rdkit.js';
import { recordPtGeometry } from '../frontend/dist/js/pt-geometry.js';
import { recordSolvate } from '../frontend/dist/js/solvate.js';
import { recordDeclaration } from '../frontend/dist/js/record-declarations.js';

import { NAME, ANALYZE, MAX_TEXT, sharedProperties, toolDefinitions } from './tools.mjs';
export { toolDefinitions };

const require = createRequire(import.meta.url);
const MAX_ATOMS = 256;
const MAX_BONDS = 512;
// Standard InChI may disconnect even a metal drawn with ordinary single
// bonds. Restrict bonded elements to the molecular main-group subset;
// a separate monatomic counterion does not lose a connection.
const inchiBondElements = new Set('H B C N O F Si P S Cl Ge As Se Br Te I'.split(' '));
let ready;
function loadEngine() {
  if (!ready) {
    const makeRDKit = require('../frontend/dist/lib/RDKit_minimal.js');
    const wasm = fileURLToPath(new URL('../frontend/dist/lib/RDKit_minimal.wasm', import.meta.url));
    ready = makeRDKit({ locateFile: () => wasm, print() {}, printErr() {} }).then(setRDKit).catch(err => {
      ready = undefined;
      throw err;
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
  if (!sharedProperties.format.enum.includes(args.format) || typeof args.structure !== 'string' ||
      !args.structure.trim() || args.structure.length > MAX_TEXT) refuse('请提供单条有效的内联 SMILES、MOL 或 SDF；最长 131072 个字符。');
  if (Object.hasOwn(args,'mode') && !['systematic','biochemical'].includes(args.mode)) refuse('mode 仅接受 systematic 或 biochemical。');
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(args.structure)) refuse('输入含无效控制字符。');
}

function molRecord(text, format) {
  const lines = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trimEnd().split('\n');
  const delimiters = lines.filter(line => line.startsWith('$$$$'));
  if (format === 'sdf') {
    if (delimiters.length !== 1 || lines.at(-1).trimEnd() !== '$$$$') refuse('SDF 必须是以 $$$$ 结束的一条完整记录。');
    lines.pop();
  } else if (delimiters.length) refuse('带 $$$$ 分隔符的记录须使用 sdf 格式。');
  const end = lines.findIndex(line => /^M  END\s*$/.test(line));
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
      if (s.length > 4096 || /[\s|]/u.test(s) || /:\d+\]|@(?:AL|SP|TB|OH)/.test(s)) refuse('请提供单行普通 SMILES；带名称、映射或扩展构型的输入请使用受支持的 MOL/SDF 表示。');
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
  return {doc, rec, warnings: [...new Set(mol.notes || [])]};
}

function names(doc, mode, warnings) {
  const groups = namingGroups(doc, [...doc.atoms.keys()]);
  if (groups.length !== 1) refuse('一次只能对一条完整记录命名。');
  const prepared = namingInputGroup(doc,groups[0],{biochemical:mode === 'biochemical'});
  if (!prepared.input) refuse(prepared.reason);
  const result = {mode, engine:NAMING_ENGINE, ruleVersion:NAMING_VERSION, names:{}, reasons:{}, warnings};
  if (mode === 'biochemical') {
    const r = biochemicalName(prepared);
    if (!r.ok) refuse(r.reason);
    result.names = {en:r.en, zh:r.zh};
  } else {
    for (const lang of ['en','zh']) {
      const r = nameStructure(prepared.input,lang);
      result.names[lang] = r.ok ? r.name : null;
      if (!r.ok) result.reasons[lang] = r.error ? '此结构命名出错。' : r.reason;
      else {
        warnings.push(...(r.notes || []));
        for (const item of r.meta?.zhUnverified || []) warnings.push('中文写法待核定：' + item);
      }
    }
    if (!result.names.en && !result.names.zh) refuse([...new Set(Object.values(result.reasons))].join('；'));
  }
  return result;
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
  const graph = ids?.graph;
  const metalBond = graph && (graph.bonds.some(({a,b}) =>
    !inchiBondElements.has(graph.atoms[a].el) || !inchiBondElements.has(graph.atoms[b].el)) ||
    graph.atoms.some(atom => atom.h > 0 && !inchiBondElements.has(atom.el)));
  if (full && (ids.coordination || metalBond))
    warnings.push('标准 InChI 可能断开绘制的金属或配位连接，此处省略 InChI 和 InChIKey。');
  const explicitSpin = [...doc.atoms.values()].some(atom => atom.rad);
  const giveInchi = full && !ids.coordination && !metalBond && !comp.isoMissing.length && !explicitSpin;
  if (full && !ids.coordination && !metalBond && (explicitSpin || comp.isoMissing.length))
    warnings.push('未核实标准 InChI 是否能保留该电子态或特殊核素，此处省略 InChI 和 InChIKey。');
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

export async function callTool(tool,args) {
  let warnings = [];
  try {
    checkArgs(tool,args);
    await loadEngine();
    const input = readDocument(args);
    warnings = input.warnings;
    let data;
    if (tool === NAME) data = names(input.doc,args.mode || 'systematic',warnings);
    else if (tool === ANALYZE) data = properties(input.doc,input.rec,warnings);
    else {
      trackRecords(input.doc);
      data = {document:input.doc.toJSON(), warnings};
    }
    return {content:[{type:'text',text:JSON.stringify(data)}], structuredContent:data};
  } catch (e) {
    const message = e instanceof InputError ? e.message : '本地化学引擎无法处理此请求。';
    const data = {error:message,warnings};
    return {isError:true,content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data};
  }
}
