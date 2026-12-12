// Conversions between the drawing and chemical file formats.

import { parseMolfile, normalizeMol, writeMolfile, isV3000, v2000ChiralFlag, splitSdfNumbered, sdfMeta, MolfileError } from './molfile.js';
import { parseLabel, resolveAbbr } from './abbrev.js';
import { ABBR_COORDS } from './abbrcoords.js';
import { unlocatedAnchorReason, analyze, atomKind } from './chem.js';
import { bondValenceSums } from './bond-valence.js';
import { touchesPtGeometry, geometryExportReason } from './pt-geometry.js';
import { declaredScopes, declarationExportReason } from './record-declarations.js';
import { recordSolvate } from './solvate.js';
import { valenceList, writeSmiles } from './smiles.js';
import * as RDK from './rdkit.js';
import { Doc, MAX_KEY, MAX_VALUE, MAX_RECORDS, MAX_FIELDS, MAX_RECORD_NAME, MAX_ATOM_LABEL, CHECK_KINDS, remapStereoGroup } from './model.js';
import { v } from './util.js';
import { MAX_ISO, MAX_ATOM_H, MAX_ATOM_CHARGE, isotopeMass } from './elements.js';
import { buildScene } from './render.js';

// ------------------------------------------------------------------
// label editing
export function applyLabel(doc, atom, text) {
  if (typeof text === 'string' && text.trim().length > MAX_ATOM_LABEL)
    throw new Error(`原子标签最多 ${MAX_ATOM_LABEL} 个字符。较长的说明可用独立文字标注`);
  const p = parseLabel(text);
  atom.hc = null;
  delete atom.cshow;
  if (!p) {
    atom.el = 'C'; atom.label = null; atom.charge = 0; atom.iso = 0;
    doc.touch();
    return;
  }
  if (p.kind === 'element') {
    atom.el = p.el; atom.iso = p.iso || 0; atom.charge = p.charge || 0; atom.label = null;
    if (p.el === 'C' && p.explicit) atom.cshow = true;
    doc.touch();
    if (p.hc != null) {
      const h = analyze(doc).info.get(atom.id)?.h;
      if (h !== p.hc) { atom.hc = p.hc; doc.touch(); }
    }
    return;
  }
  atom.el = 'C'; atom.charge = 0; atom.iso = 0;
  if (p.kind === 'abbr') {
    const ab = resolveAbbr(p.key);
    atom.label = p.charge || text === ab.left && text !== ab.key ? ab.key : text.trim();
    atom.charge = p.charge || 0;
  } else {
    atom.label = p.text;
  }
  doc.touch();
}

// text that represents the atom when editing its label
export function labelEditText(doc, atom) {
  if (atom.label === 'PPh3' && atom.charge === 1) return 'PPh3+';
  if (atom.label) return atom.label;
  const h = analyze(doc).info.get(atom.id)?.h || 0;
  let s = '';
  if (atom.iso && !(atom.el === 'H' && (atom.iso === 2 || atom.iso === 3))) s += atom.iso;
  s += atom.el === 'H' && atom.iso === 2 ? 'D' : atom.el === 'H' && atom.iso === 3 ? 'T' : atom.el;
  if (atom.el !== 'C' || atom.cshow) { if (h) s += 'H' + (h > 1 ? h : ''); }
  if (atom.charge) s += (Math.abs(atom.charge) > 1 ? Math.abs(atom.charge) : '') + (atom.charge > 0 ? '+' : '-');
  return s;
}

// ------------------------------------------------------------------
// molfile → document
export function addMolToDoc(doc, mol, opts = {}) {
  const bl = opts.bondLength || doc.style.bondLength;
  normalizeMol(mol, bl, opts.center || { x: 0, y: 0 });
  const ids = [];
  const res = { atoms: [], bonds: [] };
  const stereoGroups = new Map();
  for (const a of mol.atoms) {
    const at = doc.addAtom(a.x, a.y, { el: a.el, charge: a.charge || 0, iso: a.iso || 0, rad: a.rad || 0 });
    if (a.mdlRelative) at.mdlRelative = remapStereoGroup(stereoGroups, a.mdlRelative, at.id);
    if (a.mdlChiral) at.mdlChiral = true;
    if (a.hc != null) at.hc = a.hc; // a hydrogen count the file fixed (its valence)
    if (opts.sid) at.sid = opts.sid;
    if (a.label) {
      applyLabel(doc, at, a.label);
      if (a.iso) at.iso = a.iso;
      if (a.charge) at.charge = a.charge;
      if (a.hc != null) at.hc = a.hc;
      doc.touch();
    }
    ids.push(at.id);
    res.atoms.push(at.id);
  }
  for (const b of mol.bonds) {
    const bd = doc.addBond(ids[b.a], ids[b.b], { order: b.order, stereo: b.stereo || '' });
    if (bd) {
      if (bd.a !== ids[b.a]) { bd.a = ids[b.a]; bd.b = ids[b.b]; }
      if (opts.sid) bd.sid = opts.sid;
      res.bonds.push(bd.id);
    }
  }
  doc.touch();
  // one file record = one molecule record, so a salt or a named entry keeps its
  // name, data fields and its pieces together when written back to SDF
  const name = (mol.name || '').trim();
  if (opts.record !== false && res.atoms.length && (name || mol.props?.length || doc.fragments(res.atoms).length > 1)) {
    const rec = doc.addRecord(name, mol.props || []);
    if (rec) {
      for (const id of res.atoms) doc.atoms.get(id).rec = rec.id;
      res.record = rec.id;
      if (name.length > MAX_RECORD_NAME) res.nameTruncated = true;
      else if (rec.name !== name) res.nameAdjusted = true;
      if ((mol.props || []).some(([k, val]) => String(k).length > MAX_KEY || String(val ?? '').length > MAX_VALUE)) res.fieldsTruncated = true;
      if (res.nameTruncated || res.fieldsTruncated) res.truncated = true;
      if ((mol.props || []).length > MAX_FIELDS) res.fieldsDropped = mol.props.length - MAX_FIELDS;
    } else res.recordDropped = true;
  }
  // what the import could only guess or had to leave out stays with the
  // structure until the user marks it checked (结构 → 导入检查)
  const kinds = (mol.notes || []).filter((k) => CHECK_KINDS.includes(k));
  if (opts.checks !== false && kinds.length && res.atoms.length) {
    const groupsText = () => {
      const g = mol.stereoGroups || [];
      const and = g.filter((x) => x.kind === 'and').length, or = g.filter((x) => x.kind === 'or').length;
      return [and ? `相对构型（AND）${and} 组` : '', or ? `不确定构型（OR）${or} 组` : ''].filter(Boolean).join('、');
    };
    const items = kinds.map((kind) => kind === 'stereo-groups' ? { kind, text: groupsText(), retained: true } : { kind, text: kind === 'sgroups' ? (mol.lostSgroups || []).join('、') : kind === 'nh-guess' ? String(mol.atoms.filter((a) => a.nhGuess).length) : '' });
    const focus = [];
    mol.atoms.forEach((a, i) => { if ((a.nhGuess && kinds.includes('nh-guess')) || (a.sgLost && kinds.includes('sgroups')) || (a.mdlRelative && kinds.includes('stereo-groups'))) focus.push(ids[i]); });
    const ck = doc.addCheck(opts.source || '', items, focus);
    if (ck) {
      for (const id of res.atoms) doc.atoms.get(id).chk = ck.id;
      res.check = ck.id;
    }
  }
  if (opts.separate !== false) separateFragments(doc, res.atoms, opts.bondLength || doc.style.bondLength);
  return res;
}

// Lay out fragments of an imported molecule in a row when they overlap
// (salts, counter-ions, mixtures).
export function separateFragments(doc, atomIds, bl) {
  const frags = doc.fragments(atomIds);
  if (frags.length < 2) return;
  const boxes = frags.map((f) => {
    const fs = new Set(f);
    const bs = new Set(doc.bondsWithin(fs).map((b) => b.id));
    const sc = buildScene(doc, { only: { atoms: fs, bonds: bs, texts: new Set(), arrows: new Set() } });
    return sc.bbox || doc.atomBox(f);
  });
  const gap = bl * 0.5;
  let overlap = false;
  for (let i = 0; i < boxes.length && !overlap; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.x1 - gap < b.x2 && a.x2 + gap > b.x1 && a.y1 - gap < b.y2 && a.y2 + gap > b.y1) { overlap = true; break; }
  }
  if (!overlap) return;
  const order = frags.map((f, i) => i).sort((i, j) => (boxes[i].x1 + boxes[i].x2) - (boxes[j].x1 + boxes[j].x2));
  const total = order.reduce((s, i) => s + (boxes[i].x2 - boxes[i].x1), 0) + gap * (order.length - 1);
  const cx = boxes.reduce((s, b) => s + (b.x1 + b.x2) / 2, 0) / boxes.length;
  const cy = boxes.reduce((s, b) => s + (b.y1 + b.y2) / 2, 0) / boxes.length;
  let x = cx - total / 2;
  for (const i of order) {
    const b = boxes[i];
    const dx = x - b.x1, dy = cy - (b.y1 + b.y2) / 2;
    for (const id of frags[i]) { const a = doc.atoms.get(id); a.x += dx; a.y += dy; }
    x += b.x2 - b.x1 + gap;
  }
  doc.touch();
}

export function parseChemText(text) {
  // returns {mols:[parsed], kind}
  // Only trim the end: the first line of a molfile is its (often empty) name.
  const t = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trimEnd();
  const hasSeparator = /^\$\$\$\$[ \t]*$/m.test(t);
  if (/M {2}END|V2000|V3000/.test(t) || hasSeparator) {
    const recs = hasSeparator ? splitSdfNumbered(t) : [{ text: t, n: 1 }];
    const mols = [];
    // records that cannot be read as they are (a hydrogen bond, a query
    // bond, an R-group definition…) are left out, each with its reason; the
    // others of an SD file are read
    const skipped = [];
    recs.forEach(({ text: r, n: recNo }) => {
      const mb = r;
      let m;
      try {
        try {
          // V2000 and V3000 are both read here (V3000 with coordinates, charges,
          // isotopes, radicals, wedges and abbreviations as written)
          m = parseMolfile(mb);
        } catch (e) {
          // aromatic bonds we cannot resolve: let RDKit try before giving up. RDKit takes
          // any Kekulé structure it finds, so its N–H placement is not checked: flag it.
          // A V3000 record our reader cannot parse goes to RDKit as well; one it
          // understood but cannot hold (e.unsupported) does not.
          const v3 = isV3000(mb);
          const wantsRdkit = !e.integrity && !e.unsupported && (e.aromatic || v3);
          if (wantsRdkit && !RDK.rdkitReady()) {
            // not this record's fault: the whole file waits for RDKit
            const err = new Error(`${e.message}（需要 RDKit 处理，RDKit 仍在加载或加载失败，请稍后再打开）`);
            err.rdkitPending = true;
            throw err;
          }
          // Converting an unreadable enhanced collection through V2000 loses
          // its atom membership before the native reader can record it.
          const conv = wantsRdkit && !(v3 && /BEGIN COLLECTION/i.test(mb)) ? RDK.toV2000(mb) : null;
          if (!conv) throw e;
          // Conversion drops SD fields. Validate record boundaries on the
          // original input before assigning its metadata to the new graph.
          const meta = sdfMeta(r, true);
          m = parseMolfile(conv, { sourceChiralFlag: v3 ? 1 : v2000ChiralFlag(mb) });
          Object.assign(m, meta);
          if (e.aromatic) m.notes = [...(m.notes || []), 'rdkit-kekule'];
        }
      } catch (e) {
        if (recs.length === 1 || e.rdkitPending) throw e;
        // a format problem gives its reason; anything else is this program's
        // failure on that record, and is said to be
        const reason = e instanceof MolfileError ? e.message : `记录解析失败（${e.message || e}）。请核对文件格式`;
        skipped.push({ n: recNo, name: sdfMeta(r).name, reason });
        return;
      }
      mols.push(m);
    });
    if (!mols.length && skipped.length) throw new Error(skipped.length > 1 ? `${skipped.length} 条记录均未导入。首条错误：${skipped[0].reason}` : skipped[0].reason);
    return { mols, kind: 'mol', skipped };
  }
  return { mols: [], kind: 'smiles' };
}

// Read the literal numbers before RDKit stores them in fixed-width fields.
// Comparing to the already parsed molecule cannot detect wraparound.
function checkSmilesAtoms(smiles) {
  const base = smiles.trim().split(/\s+/)[0];
  const fail = message => {
    const e = new MolfileError(message);
    e.unsupported = true;
    throw e;
  };
  for (const [,atom] of base.matchAll(/\[([^\[\]\s]+)\]/g)) {
    const isotope=/^\d+/.exec(atom)?.[0];
    if (isotope && Number(isotope)>MAX_ISO)
      fail(`质量数 ${isotope.length>12 ? isotope.slice(0,12)+'…' : isotope} 无效（可读入 1–${MAX_ISO}），未导入该结构`);
    // H in hydrogen, Hg and the TH/OH stereo descriptors is not an H count.
    const h=/^\d*(?:[A-Z][a-z]?|se|as|[a-z]|\*)(?:@(?:TH|AL|SP|TB|OH)\d+|@@?)?H(\d+)/.exec(atom);
    if (h && Number(h[1]) > MAX_ATOM_H) fail(`单个原子的显式氢数超过 ${MAX_ATOM_H}，未导入该结构`);
    const charge=/([+-])(\d+)|(\++|-+)/.exec(atom);
    if (charge && (charge[2] ? Number(charge[2]) : charge[3].length) > MAX_ATOM_CHARGE)
      fail(`原子形式电荷超出 −${MAX_ATOM_CHARGE} 至 +${MAX_ATOM_CHARGE} 的范围，未导入该结构`);
  }
}

export function smilesToMol(smiles) {
  checkSmilesAtoms(smiles);
  const mb = RDK.smilesToMolblock(smiles.trim(), (candidate, identity) => {
    const parsed = parseMolfile(candidate, { smilesDepiction: true }), scratch = new Doc();
    addMolToDoc(scratch, parsed, { separate: false, record: false });
    const graph = buildGraph(scratch);
    // Check the actual native-model route as well as RDKit's own MOL. Use
    // the naming writer and both export formats; atom order is unchanged.
    return ['auto', 'V3000'].every(version => RDK.mappedDepictionIdentity(
      writeMolfile(graph, { bondLength: scratch.style.bondLength, version })
    ) === identity);
  });
  if (!mb) return null;
  return parseMolfile(mb, { smilesDepiction: true });
}

// ------------------------------------------------------------------
// document → chemical graph (abbreviations expanded)
export function buildGraph(doc, atomIds = null, opts = {}) {
  const ids = atomIds ? [...atomIds] : [...doc.atoms.keys()];
  const set = new Set(ids);
  const an = analyze(doc);
  const atoms = [];
  const bonds = [];
  const map = new Map();
  const warnings = [];
  const fixedH = new Set();
  for (const id of ids) {
    const a = doc.atoms.get(id);
    if (!a) continue;
    const kind = atomKind(a);
    const bl = doc.styleOf(a).bondLength;
    if (kind.kind === 'element') {
      map.set(id, atoms.length);
      fixedH.add(atoms.length);
      atoms.push({ el: a.el, charge: a.charge || 0, iso: a.iso || 0, rad: a.rad || 0, h: an.info.get(id)?.h || 0, hFixed: a.hc != null, x: a.x, y: a.y, docId: id });
    } else if (kind.kind === 'abbr' && opts.expand !== false && ABBR_COORDS[kind.abbr.key]) {
      // place the expansion so the attachment atom sits on the label and the
      // group points away from the parent atom
      const coords = ABBR_COORDS[kind.abbr.key];
      const nb = doc.neighbors(id).find((n) => set.has(n.atom.id));
      const ang = nb ? Math.atan2(a.y - nb.atom.y, a.x - nb.atom.x) : 0;
      const base = atoms.length;
      coords.atoms.forEach(([el, charge, iso, x, y], i) => {
        const rel = v.rot({ x: x - 1, y }, ang);
        const node = { el, charge, iso, rad: 0, h: null, x: a.x + rel.x * bl, y: a.y + rel.y * bl, docId: i === 0 ? id : null };
        if (i === 0) {
          const { anchor, h } = an.info.get(id);
          Object.assign(node, {charge: anchor.charge, iso: anchor.iso, rad: anchor.rad, h, hFixed: anchor.hc != null});
          fixedH.add(base);
        }
        atoms.push(node);
      });
      map.set(id, base);
      for (const [i, j, o] of coords.bonds) bonds.push({ a: base + i, b: base + j, order: o, stereo: '' });
    } else {
      map.set(id, atoms.length);
      fixedH.add(atoms.length);
      atoms.push({ el: '*', dummy: true, alias: a.label || '*', charge: 0, iso: 0, rad: 0, h: 0, x: a.x, y: a.y, docId: id });
      if (an.info.get(id).unlocated) atoms[atoms.length - 1].unlocated = true;
      warnings.push(a.label || '?');
    }
    const node = atoms[map.get(id)];
    const group = doc.relativeGroupIn(a, set);
    if (group) node.mdlRelative = group;
    if (a.mdlChiral) node.mdlChiral = true;
  }
  // A per-record index must include bonds crossing the selection boundary.
  for (const b of opts.incidentBonds ?? doc.bonds.values()) {
    if (set.has(b.a) !== set.has(b.b)) {
      // a bond to outside the part: that atom's open valence is left to the
      // reader (no valence written for it)
      const k = map.get(set.has(b.a) ? b.a : b.b);
      if (k != null) atoms[k].cut = true;
      continue;
    }
    if (!set.has(b.a)) continue;
    const ia = map.get(b.a), ib = map.get(b.b);
    if (ia == null || ib == null) continue;
    bonds.push({ a: ia, b: ib, order: b.order, stereo: b.stereo || '', docBond: b.id });
  }
  // implicit hydrogens for expanded atoms
  const sum = bondValenceSums({ atoms, bonds });
  atoms.forEach((a, i) => {
    if (fixedH.has(i) || a.dummy) return;
    a.h = defaultHydrogens(a, sum[i]);
  });
  return { atoms, bonds, map, warnings };
}

// explicit hydrogen counts that differ from the default are written as
// bracket atoms in SMILES; for the molfile, add explicit H via valence (RDKit
// recomputes implicit H, so non-default counts get an explicit count field).
export function graphToMolfile(graph, opts = {}) {
  if (graph.atoms.some(a => a.unlocated)) throw new MolfileError(unlocatedAnchorReason);
  return writeMolfile(graph, opts);
}

export function docToMolfile(doc, atomIds = null, opts = {}) {
  if (!opts.geometryInRecord && touchesPtGeometry(doc, atomIds)) throw new MolfileError(geometryExportReason);
  if (!opts.geometryInRecord && declaredScopes(doc,atomIds).length) throw new MolfileError(declarationExportReason);
  const g = buildGraph(doc, atomIds, opts);
  const mb = graphToMolfile(addExplicitHydrogens(g), { bondLength: doc.style.bondLength, name: opts.name || '', version: opts.version || 'auto' });
  return { molblock: mb, graph: g };
}

function defaultHydrogens(atom, bondOrderSum) {
  const radicalElectrons = atom.rad === 1 || atom.rad === 2 ? atom.rad : 0;
  const occupied = bondOrderSum + radicalElectrons;
  const valence = valenceList(atom.el, atom.charge || 0)?.find((v) => v >= occupied);
  return valence == null ? 0 : valence - occupied;
}

// Atoms whose drawn H count differs from what a reader would infer (radicals
// aside) get explicit H atoms so the chemistry round-trips exactly.
function addExplicitHydrogens(g) {
  const out = { atoms: g.atoms.map((a) => ({ ...a })), bonds: g.bonds.map((b) => ({ ...b })) };
  const sum = bondValenceSums(out);
  const n = out.atoms.length;
  for (let i = 0; i < n; i++) {
    const a = out.atoms[i];
    if (a.dummy || a.h == null) continue;
    if (a.h > defaultHydrogens(a, sum[i])) {
      // add the missing hydrogens explicitly
      for (let k = 0; k < a.h; k++) {
        const ang = (k / a.h) * Math.PI * 2 + 0.3;
        out.atoms.push({ el: 'H', charge: 0, iso: 0, rad: 0, h: 0, x: a.x + Math.cos(ang) * 8, y: a.y + Math.sin(ang) * 8 });
        out.bonds.push({ a: i, b: out.atoms.length - 1, order: 1, stereo: '' });
      }
      // no implicit ones left: the writer gives it a valence of its bond total
      // (else a reader tops P with 4 H up to PH5)
      a.h = 0;
      a.hExplicit = true;
    }
  }
  return out;
}

// This writer has no tetrahedral or double-bond stereo notation. A double
// bond with substituents on both ends can carry E/Z through its coordinates.
export function graphSmilesFallback(g, doc = null) {
  if (g.atoms.some((a) => a.mdlRelative || a.unlocated) || g.bonds.some((b) => b.order === 9 || b.stereo === 'wedge' || b.stereo === 'hashw')) return null;
  const degree = g.atoms.map(() => 0), orderSum = g.atoms.map(() => 0);
  for (const b of g.bonds) {
    degree[b.a]++; degree[b.b]++;
    orderSum[b.a] += b.order; orderSum[b.b] += b.order;
  }
  for (const b of g.bonds) {
    if (b.order !== 2 || b.stereo === 'either' || degree[b.a] < 2 || degree[b.b] < 2) continue;
    const rings = doc && analyze(doc).rings;
    const small = rings?.byBond.get(b.docBond)?.some((i) => {
      const ring = rings.list[i];
      return ring.size < 8 && ring.atoms.every((id) => g.map.has(id));
    });
    if (!small) return null;
  }
  // (a very long chain that RDKit did not take would overrun the recursive
  // writer: no SMILES then, rather than an error in the panel)
  try {
    const atoms = g.atoms.map((a, i) => {
      if (!a.cut) return a;
      // MOL leaves a cut bond's open valence to the reader.
      return { ...a, h: defaultHydrogens(a, orderSum[i]) };
    });
    return writeSmiles({ atoms, bonds: g.bonds });
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}

// SMILES / InChI for a set of atoms (RDKit when available); opts.lite: SMILES
// and the RDKit check only
const inchiBondElements = new Set('H B C N O F Si P S Cl Ge As Se Br Te I'.split(' '));
function inchiOmission(graph) {
  if (graph.bonds.some(({a,b,order}) => order === 9 || !inchiBondElements.has(graph.atoms[a].el) ||
      !inchiBondElements.has(graph.atoms[b].el)) || graph.atoms.some(a => a.h > 0 && !inchiBondElements.has(a.el)))
    return '标准 InChI 可能断开绘制的金属或配位连接，此处省略 InChI 和 InChIKey。';
  if (graph.atoms.some(a => a.rad || (a.iso && isotopeMass(a.el,a.iso) == null)))
    return '未核实标准 InChI 是否能保留该电子态或特殊核素，此处省略 InChI 和 InChIKey。';
  return '';
}

export function identifiers(doc, atomIds = null, opts = {}) {
  if (atomIds) atomIds = [...atomIds];
  const analysis = analyze(doc);
  if ([...(atomIds || doc.atoms.keys())].some(id => analysis.info.get(id)?.unlocated)) {
    return {smiles:null,inchi:null,key:null,stereo:null,desc:null,molblock:null,graph:buildGraph(doc,atomIds),
      rdkit:RDK.rdkitReady(),rdkitOk:false,reason:unlocatedAnchorReason};
  }
  const squarePlanar = touchesPtGeometry(doc, atomIds);
  const declared = declaredScopes(doc,atomIds).length > 0;
  const owners = new Set((atomIds || [...doc.atoms.keys()]).map(id => doc.atoms.get(id)?.rec));
  // Internal name revision checks compare the drawn graph and the solvate
  // declaration separately. Public identifiers must represent the whole record.
  if (!opts.forIdentity && [...owners].some(id => recordSolvate(doc.records.get(id))))
    return {smiles:null,inchi:null,key:null,stereo:null,desc:null,molblock:null,graph:buildGraph(doc,atomIds),
      rdkit:RDK.rdkitReady(),rdkitOk:false,declared:true,reason:'普通结构标识符无法保留结晶溶剂声明。请使用原生文档或整条记录的 SDF。'};
  const { molblock, graph } = docToMolfile(doc, atomIds, {geometryInRecord: squarePlanar || declared});
  if (!graph.atoms.length) return null;
  if (declared) return {smiles:null,inchi:null,key:null,stereo:null,desc:null,molblock:null,graph,rdkit:RDK.rdkitReady(),rdkitOk:false,declared:true};
  const coordination = graph.bonds.some(b => b.order === 9);
  const inchiReason = inchiOmission(graph);
  let smiles = null, inchi = null, key = null, stereo = null, desc = null, rdkitOk = false;
  // too large for RDKit's recursion (rdkit.js): not handed to it at all
  const large = RDK.rdkitReady() && RDK.tooLarge(molblock);
  if (squarePlanar) return { smiles, inchi, key, stereo, desc, molblock: null, graph, rdkit: RDK.rdkitReady(), rdkitOk: false, large, squarePlanar: true };
  if (graph.atoms.some(a => a.mdlRelative)) {
    // Plain SMILES, standard InChI and CIP labels would identify one member
    // of the group. Formula and mass remain meaningful for all members.
    desc = !opts.lite && RDK.rdkitReady() && !large ? RDK.descriptors(molblock) : null;
    rdkitOk = opts.lite ? RDK.rdkitReady() && !large && RDK.readableMol(molblock) : !!desc;
    return { smiles, inchi, key, stereo, desc, molblock, graph, rdkit: RDK.rdkitReady(), rdkitOk, large, relativeStereo: true };
  }
  if (RDK.rdkitReady() && !large) {
    smiles = RDK.canonicalSmiles(molblock);
    rdkitOk = !!smiles; // false: RDKit rejected the structure (valence/charge it cannot accept)
    if (!opts.lite) {
      if (!graph.warnings.length && !inchiReason) {
        const ii = RDK.inchiInfo(molblock);
        if (ii) { inchi = ii.inchi; key = ii.key; }
      }
      stereo = RDK.stereoTags(molblock);
      desc = RDK.descriptors(molblock);
    }
  }
  if (!smiles) smiles = graphSmilesFallback(graph, doc);
  return { smiles, inchi, key, stereo, desc, molblock, graph, rdkit: RDK.rdkitReady(), rdkitOk, large, coordination, inchiReason };
}
