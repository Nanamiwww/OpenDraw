import { tr } from './i18n.js';
import { Doc } from './model.js';
import * as RDK from './rdkit.js';
import {standardInchi,standardKey} from './inchi-identity.js';
import { addMolToDoc, identifiers, smilesToMol, prepareSdfFile } from './io.js';

// Do not reinterpret MOL titles, SDF fields, RXN headers or drawing files as
// identifiers. A bare InChIKey merits a specific error, never a web lookup.
const key = /^(?:InChIKey\s*=|[A-Z]{14}-[A-Z]{10}-[A-Z]$)/i;
export function hasInchi(text) {
  if (!text || /^\s*(?:[<{]|\$RXN\b)/.test(text) || /^M  END\b|V[23]000[ \t]*$/m.test(text)) return false;
  // Keep indentation on a single line. A long run of blank lines must not
  // be scanned again for every possible line start.
  return /^[^\S\r\n]*(?:InChI(?:Key)?[^\S\r\n]*=|[A-Z]{14}-[A-Z]{10}-[A-Z][^\S\r\n]*$)/im.test(text);
}

function* identifiersByRow(text) {
  // File input can be much larger than a valid batch. Scan once and keep
  // only the requested rows, without allocating an array for every newline.
  let start = 0, row = 1;
  for (let i = 0; i <= text.length; i++) {
    const c = text.charCodeAt(i);
    if (i < text.length && c !== 10 && c !== 13) continue;
    if (i > start) {
      const input = text.slice(start, i).trim();
      if (input && !input.startsWith('#')) yield { row, input };
    }
    if (c === 13 && text.charCodeAt(i + 1) === 10) i++;
    start = i + 1;
    row++;
  }
}

function decodeBatch(inputs) {
  return new Promise((resolve, reject) => {
    let worker, timer;
    const finish = (value) => {
      clearTimeout(timer);
      worker?.terminate();
      if (value) resolve(value);
      else reject(new Error(tr('无法读取 InChI。请检查输入或分批导入。')));
    };
    try {
      worker = new Worker(new URL('./inchi-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = e => finish(e.data);
      worker.onerror = e => { e.preventDefault(); finish(); };
      worker.onmessageerror = () => finish();
      timer = setTimeout(finish, 15000);
      worker.postMessage(inputs);
    } catch { finish(); }
  });
}

function unverified(row) {
  return new Error(tr('无法核实第 {0} 行的 InChI。请检查内容，或改用 MOL 或 SDF 文件。', row));
}

// Verify the actual 2D depiction, including wedges, charges and isotope labels.
// No drawing or undo transaction is touched until the entire batch succeeds.
export function verifyInchi(input, raw, row, readerKey) {
  try {
    const smi = RDK.canonicalSmiles(raw);
    const mol = smi && smilesToMol(smi);
    if (mol) {
      const check = new Doc();
      addMolToDoc(check, mol);
      const ids=identifiers(check);
      if (ids.inchi===input && standardKey(ids.key) && (readerKey===undefined||readerKey===ids.key)) return smi;
    }
  } catch { /* report the source row, not an internal parser error */ }
  throw unverified(row);
}

export async function prepareInchi(text) {
  const inputs = [], rows = [];
  for (const { row, input } of identifiersByRow(text)) {
    if (key.test(input)) throw new Error(tr('第 {0} 行是 InChIKey。请粘贴以 InChI=1S/ 开头的完整标识符。', row));
    if (inputs.length >= 64 || input.length > 32768) throw new Error(tr('每次最多导入 64 个 InChI，每行最多 32,768 个字符。'));
    if (!standardInchi(input)) throw new Error(tr('第 {0} 行需要标准 InChI（InChI=1S/），每行一个。', row));
    inputs.push(input);
    rows.push(row);
  }
  if (!inputs.length) throw new Error(tr('请输入 SMILES 或 InChI'));
  if (!RDK.rdkitReady()) throw new Error(tr('化学引擎尚未就绪，请稍后重试'));
  const { result, error } = await decodeBatch(inputs);
  if (error != null) throw unverified(rows[error]);
  if (!Array.isArray(result)||result.length!==inputs.length) throw unverified(rows[0]);
  return inputs.map((input,i)=>{
    const item=result[i];
    if(!standardKey(item?.key)||typeof item.smiles!=='string')throw unverified(rows[i]);
    return verifyInchi(input,item.smiles,rows[i],item.key);
  }).join('\n');
}

export async function prepareChemFile(file, signal) {
  if (typeof file?.Text === 'string' && /\.(sdf|sd)$/i.test(file.Name)) return prepareSdfFile(file, signal);
  if (!file || typeof file.Text !== 'string' || /\.(?:chemdoc|json|cdxml|cdx|mol|mdl|sdf|sd|rxn|rdf)$/i.test(file.Name)) return file;
  if (!/\.inchi$/i.test(file.Name) && !hasInchi(file.Text)) return file;
  return { ...file, Text: await prepareInchi(file.Text) };
}
