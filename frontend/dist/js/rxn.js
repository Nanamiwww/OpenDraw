// MDL reaction containers. No molecule fallback is safe here: it could
// accept only the first participant, drop the atom maps or skip a side.
import { tr } from './locale-core.js';
import { MolfileError, parseMolfile, isCountsLine } from './molfile.js';

const bad = () => new MolfileError(tr('RXN 反应文件不完整，或组分数量与记录不符。'));
const limit = () => new MolfileError(tr('每个 RXN 反应最多 36 个组分，反应物、试剂和产物各最多 2048 个原子。'));

export function isRxn(text) {
  // "$RXN" is also a valid title of a single MOL or the first SD record.
  return /^\s*\$RXN\b/.test(text) && !isCountsLine(text.split('\n',4)[3]);
}

function counts(line, v3) {
  const s = line.trim();
  let fields;
  if (v3) {
    if (!/^M  V30 COUNTS\s+/.test(s)) throw bad();
    fields = s.split(/\s+/).slice(3);
  } else {
    // Normally fixed-width rrrppp[ggg]. Also accept space-delimited fields.
    const fixed = [line.slice(0,3),line.slice(3,6),line.slice(6,9)].map(x => x.trim());
    if (!fixed[2]) fixed.pop();
    fields = !line.slice(9).trim() && fixed.every(x => /^\d+$/.test(x)) ? fixed : s.split(/\s+/);
  }
  if (![2,3].includes(fields.length) || fields.some(x => !/^\d+$/.test(x))) throw bad();
  const [left,right,agents=0] = fields.map(Number);
  if (!left || !right) throw bad();
  if (left + right + agents > 36) throw limit();
  return [left,right,agents];
}

export function parseRxn(text) {
  const lines = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trimStart().split('\n');
  if (!/^\$RXN(?:\s+V[23]000)?\s*$/.test(lines[0]) || lines.length < 6) throw bad();
  const name = lines[1].trim();
  const v3 = /V3000/.test(lines[0]) || /^M  V30 COUNTS\b/.test(lines[4]);
  const sizes = counts(lines[4],v3);
  const rxn = {flags:false};
  let pos = 5;
  const next = () => {
    while (pos < lines.length && !lines[pos].trim()) pos++;
    return lines[pos++]?.trim() || '';
  };
  const block = v3000 => {
    const start = pos;
    const end = v3000 ? /^M  V30 END CTAB\s*$/ : /^M  END\s*$/;
    if (v3000 && !/^M  V30 BEGIN CTAB\s*$/.test(lines[pos])) throw bad();
    while (pos < lines.length && !end.test(lines[pos])) {
      if (/^\$(?:MOL|RXN|RDFILE)\s*$/.test(lines[pos]) && pos > start + 2) throw bad();
      pos++;
    }
    if (pos >= lines.length) throw bad();
    const body = lines.slice(start,++pos).join('\n');
    const mol = parseMolfile(v3000 ?
      '\n\n\n  0  0  0  0  0  0            999 V3000\n' + body + '\nM  END' : body, {rxn});
    if (!mol.atoms.length) throw bad();
    return mol;
  };
  const groups = sizes.map((n,i) => {
    if (!n) return [];
    let role;
    if (v3) {
      const head = next();
      role = ['REACTANT','PRODUCT',head === 'M  V30 BEGIN AGENT' ? 'AGENT' : 'REAGENT'][i];
      if (head !== 'M  V30 BEGIN ' + role) throw bad();
    }
    const mols = [];
    let atoms = 0;
    for (let j=0; j<n; j++) {
      if (!v3 && next() !== '$MOL') throw bad();
      const mol = block(v3);
      atoms += mol.atoms.length;
      if (atoms > 2048) throw limit();
      mols.push(mol);
    }
    if (v3 && next() !== 'M  V30 END ' + role) throw bad();
    return mols;
  });
  if (v3 && next() !== 'M  END') throw bad();
  if (next()) throw bad();
  const [reactants,products,agents] = groups;
  return {name,reactants,products,agents,flags:rxn.flags};
}
