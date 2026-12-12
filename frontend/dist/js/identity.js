// Names and numbers that describe a molecule record's structure – the name
// and PubChem ids of a name lookup, identity fields read from a file – are
// remembered together with the structure they belong to. Once the structure
// changes (atoms, bonds, charges, isotopes, radicals, hydrogens, stereo; not
// position, rotation, size or style) they are out of date: the panel says so
// and exports leave them out. A name or field the user typed is a label and
// stays.
//
// How it is told, quickest first:
//  - key: a Weisfeiler–Lehman key of the graph (elements, charges, bonds,
//    stereo marks) – does not depend on positions;
//  - geo: where stereo comes from in a drawing – on which side of each double
//    bond its neighbours lie, and the order of the neighbours around each
//    wedged atom – unchanged by moving, turning, scaling and mirroring (with
//    the wedges swapped, as 左右翻转 does);
//  - smi: RDKit's canonical SMILES, which decides whenever key or geo differ
//    (another Kekulé form is the same molecule; a methyl dragged across a
//    double bond is not), stored with the RDKit version that made it.
// Same key and geo: unchanged, without asking RDKit. Results are cached by
// the structure's own signature, so undo, redo and thousands of records stay
// quick.

import { isIdentityField } from './model.js';
export { isIdentityField, normFieldName } from './model.js';
import { identifiers } from './io.js';
import { abbrMol, abbreviationAnchorCharge, isAlkylPrefix, parseLabel, resolveAbbr } from './abbrev.js';
import { isElement } from './elements.js';
import { valenceList } from './smiles.js';
import { bondValenceAt, isNeutralBoronAdductBond } from './bond-valence.js';
import * as RDK from './rdkit.js';
import { recordSolvate, conflictingSolvateRecord } from './solvate.js';
import { declarationSignature } from './record-declarations.js';
import { ptGeometryAt, isGeometryCentre } from './pt-geometry.js';
import { stereoUnitCount, namingInputGroup } from './namer.js';
import { nameStructure, legacyIsotopeCompositionIssue, legacyHydrohalideIssue, legacySaltNameIssue, legacySaltOrderIssue, legacy128FormattingIssue, legacy129NitrogenIssue, legacy130NitrogenIssue, legacy131SulfurIssue, legacy135MixedEsterIssue, legacy140AmidiniumIssue } from './naming.js';

// the identity scheme; a stored SMILES made by another RDKit or scheme is
// not compared, but made anew while the structure is still as tracked
const SCHEME = 'id2';
const rdTag = () => `${SCHEME}/${RDK.rdkitVersion() || '?'}`;

export function identityFields(props) {
  return [...new Set((props || []).map(([k]) => k).filter(isIdentityField))];
}

// cyrb53: a short, well spread string hash
function hash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

// the bonds among a set of atoms (each once), through the document's adjacency
function bondsAmong(doc, set) {
  const out = [];
  for (const id of set) {
    for (const bid of doc.bondIdsOf(id)) {
      const b = doc.bonds.get(bid);
      if (b && b.a === id && set.has(b.b)) out.push(b);
    }
  }
  return out;
}

// Older documents store the drawn label, but the molecular interpretation of
// these particular labels and implicit valences changed in revision 18. Force
// comparison against the saved molecular identity before trusting old fields.
function revisedAtomMeaning(doc, a) {
  if (a.label) {
    const ab = resolveAbbr(a.label);
    if (ab) {
      if (ab.key === 'PPh3') return abbreviationAnchorCharge(doc, a, ab, 0) !== 1;
      if (a.charge) return true;
      const root = abbrMol(ab).atoms[0];
      if (!root.bracket) return false;
      const occupied = doc.bondIdsOf(a.id).reduce((n,id) => n + bondValenceAt(doc.bonds.get(id), a.id), ab.rootBondSum);
      const oldH = (valenceList(root.el, root.charge)?.find(v => v >= occupied) ?? occupied) - occupied;
      return oldH !== (root.hcount || 0);
    }
    const p = parseLabel(a.label);
    if (p?.kind !== 'formula') return !!a.charge;
    if (p.charge) return true;
    for (let i = 1; i < a.label.length; i++) {
      if (isElement(a.label.slice(i-1,i+1)) && isAlkylPrefix(a.label, i)) return true;
    }
    return false;
  }
  if (a.hc != null) return false;
  if (!a.charge) {
    if (['Li','Na','K','Mg','Al','Ga'].includes(a.el)) return doc.degree(a.id) === 0;
    if (a.el === 'Xe') return doc.degree(a.id) > 0;
    return a.el === 'B' && doc.bondIdsOf(a.id).some(id => {
      const b = doc.bonds.get(id), donor = doc.atoms.get(b.a);
      return b.b === a.id && ['O', 'S'].includes(donor?.el) && isNeutralBoronAdductBond(b, donor, a);
    });
  }
  return (a.charge === -2 && ['Si','Ge','Sn'].includes(a.el)) ||
    (a.el === 'P' && a.charge === 1 && doc.degree(a.id) > 4) ||
    (a.el === 'N' && a.charge > 1) || (a.el === 'O' && a.charge > 2) ||
    (a.el === 'B' && a.charge < -1) || (a.el === 'F' && a.charge > 3);
}

function atomLabel(doc, id) {
  const a = doc.atoms.get(id);
  const value = [a.label || a.el, a.charge || 0, a.iso || 0, a.rad || 0, a.hc == null ? '' : a.hc].join(',');
  const geometry = isGeometryCentre(a) && ptGeometryAt(doc, id);
  const claim = declarationSignature(doc,[id]);
  const decorated = a.label && (a.iso || a.rad || a.hc != null);
  const revision = decorated ? ',anchor18' : revisedAtomMeaning(doc, a) ? ',chem18' : '';
  return value + revision + (geometry ? ',Pt-' + geometry : '') + (claim ? ','+claim : '');
}

function stereoGroupSignature(doc, ids, labels) {
  const groups = new Map();
  ids.forEach((id, i) => {
    const group = doc.atoms.get(id)?.mdlRelative;
    if (!group) return;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(labels[i]);
  });
  if (!groups.size) return '';
  return '|stereo:' + [...groups].map(([group, members]) =>
    (group > 0 ? 'AND' : 'OR') + '(' + members.sort().join(',') + ')').sort().join('/');
}

// A key of the graph that does not depend on atom order or positions
// (Weisfeiler–Lehman refinement, until the classes stop splitting):
// elements and labels, charges, isotopes, radicals, set hydrogen counts, bond
// orders and where stereo bonds are (with their direction).
export function structureKey(doc, atomIds) {
  const ids = [...atomIds].filter((id) => doc.atoms.has(id));
  if (!ids.length) return '';
  const set = new Set(ids);
  const at = new Map(ids.map((id, i) => [id, i]));
  let lab = ids.map(id => atomLabel(doc, id));
  const adj = ids.map(() => []);
  let nb = 0;
  for (const b of bondsAmong(doc, set)) {
    const i = at.get(b.a), j = at.get(b.b);
    // a wedge and a hashed wedge read alike here (which one, and where its
    // neighbours lie, is geo's part: a mirrored drawing with swapped wedges
    // is the same molecule)
    const wedge = b.stereo === 'wedge' || b.stereo === 'hashw';
    const dir = wedge || b.order === 9;
    const st = wedge ? 'w' : b.stereo || '';
    adj[i].push([j, `${b.order}${st}${dir ? '>' : ''}`]);
    adj[j].push([i, `${b.order}${st}${dir ? '<' : ''}`]);
    nb++;
  }
  let classes = new Set(lab).size;
  for (let round = 0; round < Math.min(ids.length, 40); round++) {
    lab = lab.map((l, i) => hash(l + '|' + adj[i].map(([j, e]) => e + ':' + lab[j]).sort().join(';')));
    const n = new Set(lab).size;
    if (n === classes) break; // no class split: further rounds change nothing
    classes = n;
  }
  const stereo = stereoGroupSignature(doc, ids, lab);
  return hash(`${ids.length}/${nb}/` + lab.sort().join(' ') + stereo);
}

// the graph as drawn, atom by atom, without positions (a wedge and a hashed
// wedge alike, as in the key): whether a record's atoms and bonds are the
// very ones they were
function topoSig(doc, ids, bonds) {
  const parts = [...ids].sort((x, y) => x - y).map((id) => `${id}:${atomLabel(doc, id)}`);
  for (const b of bonds) parts.push(`${b.a}-${b.b}:${b.order}${b.stereo === 'wedge' || b.stereo === 'hashw' ? 'w' : b.stereo || ''}`);
  return parts.join(';') + stereoGroupSignature(doc, ids, ids);
}

const sgn = (v) => (v > 1e-9 ? 1 : v < -1e-9 ? -1 : 0);
const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);

// Where stereo comes from in the drawing, unchanged by moving, turning,
// scaling, and by mirroring with the wedges swapped.
function geoSig(doc, bonds) {
  const nb = (id) => doc.bondIdsOf(id).map((bid) => doc.bonds.get(bid)).filter(Boolean).map((b) => (b.a === id ? b.b : b.a));
  const out = [];
  for (const b of bonds) {
    if (b.order !== 2 || b.stereo === 'either') continue; // (crossed: cis / trans unknown)
    // each pair of neighbours across a double bond: same side or not
    const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
    for (const x of nb(b.a)) {
      if (x === b.b) continue;
      for (const y of nb(b.b)) {
        if (y === b.a) continue;
        const s = sgn(cross(A, B, doc.atoms.get(x))) * sgn(cross(A, B, doc.atoms.get(y)));
        out.push(`d${b.id}:${x}/${y}:${s}`);
      }
    }
  }
  // each wedged atom: its neighbours in turning order and its wedges; read so
  // that the first wedge is solid (a mirror image with swapped wedges reads
  // the same)
  const centres = new Map();
  for (const b of bonds) {
    if (b.stereo !== 'wedge' && b.stereo !== 'hashw') continue;
    if (!centres.has(b.a)) centres.set(b.a, []);
    centres.get(b.a).push(b);
  }
  for (const [c, ws] of centres) {
    const C = doc.atoms.get(c);
    const ns = nb(c);
    ws.sort((p, q) => p.id - q.id);
    const flip = ws[0].stereo === 'hashw';
    let turn = '';
    if (ns.length >= 3) {
      const order = ns.map((n) => [n, Math.atan2(doc.atoms.get(n).y - C.y, doc.atoms.get(n).x - C.x)]).sort((p, q) => p[1] - q[1]).map(([n]) => n);
      if (flip) order.reverse();
      const i = order.indexOf(Math.min(...order));
      turn = [...order.slice(i), ...order.slice(0, i)].join(',');
      // With three drawn bonds and an implicit fourth ligand, two ordinary
      // bonds can pass through 180° without changing their circular order.
      // RDKit then reads the opposite tetrahedral configuration.
      if (ns.length === 3) {
        const ordered = [...ns].sort((a, b) => a - b);
        for (let j = 0; j < ordered.length; j++) {
          const a = doc.atoms.get(ordered[j]), b = doc.atoms.get(ordered[(j + 1) % ordered.length]);
          turn += '/' + sgn(cross(C, a, b)) * (flip ? -1 : 1);
        }
      }
    } else if (ns.length === 2) {
      const [p, q] = [...ns].sort((x, y) => x - y);
      turn = String(sgn(cross(C, doc.atoms.get(p), doc.atoms.get(q))) * (flip ? -1 : 1));
    }
    out.push(`w${c}:${turn}:` + ws.map((w) => `${w.id}${(w.stereo === 'wedge') !== flip ? 'W' : 'H'}`).join(','));
  }
  return hash(out.sort().join(';'));
}

// the canonical SMILES of the atoms (RDKit; null when it cannot tell)
function canonKey(doc, atomIds) {
  if (!RDK.rdkitReady()) return null;
  try {
    const id = identifiers(doc, [...atomIds], { lite: true, forIdentity: true });
    return id?.rdkitOk && !id.graph.atoms.some(a => a.dummy) ? id.smiles : null;
  } catch { return null; }
}

// Caches by signature, shared by every document (undo, redo and copies
// meet the same structures again); bounded. The SMILES depends on positions
// only through what geo reads.
const keyCache = new Map(); // topology signature → key
const smiCache = new Map(); // topology signature # geo → SMILES (null: RDKit could not)
function remember(map, k, v) {
  if (map.size >= 20000) map.delete(map.keys().next().value);
  map.set(k, v);
  return v;
}

// Per document version: the record → atoms index and the answers.
const docs = new WeakMap();
function cacheOf(doc) {
  let c = docs.get(doc);
  if (!c) { c = { version: null, rd: null, atoms: null, stale: new Map(), sigs: new Map() }; docs.set(doc, c); }
  const rd = RDK.rdkitReady();
  if (c.version !== doc.version || c.rd !== rd) { c.version = doc.version; c.rd = rd; c.atoms = null; c.stale = new Map(); c.sigs = new Map(); }
  return c;
}

// the atoms of a record (as doc.recordAtoms, all records in one pass)
export function recordAtomIds(doc, recId) {
  const c = cacheOf(doc);
  if (!c.atoms) {
    c.atoms = new Map();
    for (const g of doc.recordGroups()) if (g.rec != null) c.atoms.set(g.rec, g.frags.flat());
  }
  return c.atoms.get(recId) || [];
}

// what can be told of a set of atoms now: key, geo, and the SMILES on demand
function look(doc, ids, c = null, recId = null) {
  if (c && recId != null && c.sigs.has(recId)) return c.sigs.get(recId);
  const bonds = bondsAmong(doc, new Set(ids));
  const topo = topoSig(doc, ids, bonds);
  const key = keyCache.has(topo) ? keyCache.get(topo) : remember(keyCache, topo, structureKey(doc, ids));
  const geo = geoSig(doc, bonds);
  const sk = topo + '#' + geo;
  const v = {
    key, geo, topo: hash(topo),
    smiles() {
      if (!RDK.rdkitReady() || !ids.length) return null;
      if (smiCache.has(sk)) return smiCache.get(sk);
      return remember(smiCache, sk, canonKey(doc, ids));
    },
  };
  if (c && recId != null) c.sigs.set(recId, v);
  return v;
}

// A field is tracked by its name and the value it had then: a field the user
// renamed to that name, or gave another value, is the user's.
export function trackedProp(src, k, v) {
  if (!src?.fields?.includes(k)) return false;
  return !src.vals || !Object.prototype.hasOwnProperty.call(src.vals, k) || src.vals[k] === v;
}

// tracked: a name from a lookup still there, or a field still as it was
const tracked = (rec) => !!rec?.src && ((rec.src.nameAuto && !!rec.name) || rec.props.some(([k, v]) => trackedProp(rec.src, k, v)));

// the values of the tracked fields, as they are now
export function fieldValues(props, fields) {
  const vals = Object.create(null);
  for (const [k, v] of props || []) if (fields.includes(k) && !Object.prototype.hasOwnProperty.call(vals, k)) vals[k] = v;
  return { ...vals };
}

// What a record's identity is tied to, made now from its atoms (props: the
// record's fields, for the values of the tracked ones). withSmiles: ask
// RDKit now (one structure looked up); otherwise the SMILES is filled in
// later, while the structure is still the same (see backfillSmiles).
export function makeSrc(doc, atomIds, { via = 'lookup', nameAuto = false, fields = [], props = null, recId = null, withSmiles = true } = {}) {
  const ids = [...atomIds];
  const v = look(doc, ids, recId != null ? cacheOf(doc) : null, recId);
  const src = { via, key: v.key, topo: v.topo, geo: v.geo, nameAuto: !!nameAuto, fields: [...fields] };
  if (props) src.vals = fieldValues(props, src.fields);
  const smi = withSmiles ? v.smiles() : null;
  if (smi) { src.smi = smi; src.rd = rdTag(); }
  return src;
}

// A record's identity once the user takes it over (a record made by hand):
// nothing to watch, and its fields are not taken for ones read from a file.
export const userSrc = () => ({ via: 'user', key: '0000000000000000', nameAuto: false, fields: [] });

// Out of date: the structure is not the one the identity was found for.
export function recordStale(doc, rec) {
  if (!tracked(rec)) return false;
  const c = cacheOf(doc);
  if (c.stale.has(rec.id)) return c.stale.get(rec.id);
  const ids = recordAtomIds(doc, rec.id);
  const v = look(doc, ids, c, rec.id);
  const src = rec.src;
  let stale = false;
  if (!asTracked(v, src)) {
    // changed as drawn: RDKit tells whether it is another molecule; without
    // it, the key and geo do (a structure the key cannot tell apart passes)
    const smi = src.smi && src.rd === rdTag() ? v.smiles() : null;
    stale = smi ? smi !== src.smi : v.key !== src.key || (!!src.geo && v.geo !== src.geo);
  }
  c.stale.set(rec.id, stale);
  return stale;
}

// the very atoms and bonds tracked, stereo as drawn then
const asTracked = (v, src) => (src.topo ? v.topo === src.topo : v.key === src.key) && (!src.geo || v.geo === src.geo);

// While a record's structure is as tracked, its SMILES (none yet: tracked
// before RDKit was there, or a file's record; or one of another RDKit) is
// made now.
function fillSmiles(doc, rec) {
  const src = rec.src;
  if (!src || (src.smi && src.rd === rdTag()) || !RDK.rdkitReady()) return;
  const v = look(doc, recordAtomIds(doc, rec.id), cacheOf(doc), rec.id);
  if (!asTracked(v, src)) return;
  const smi = v.smiles();
  if (smi) { src.smi = smi; src.rd = rdTag(); }
}

// the out-of-date parts of a record: its name (when it came from the lookup)
// and the identity fields
export function staleParts(rec) {
  return { name: !!(rec?.src?.nameAuto && rec.name), fields: (rec?.props || []).filter(([k, v]) => trackedProp(rec.src, k, v)).map(([k]) => k) };
}

// What an export writes for a record: without what is out of date
// (nameDropped, fieldsDropped: whether something was left out).
export function exportRecord(doc, rec) {
  if (!rec) return { name: '', props: [], stale: false, nameDropped: false, fieldsDropped: false };
  if (!recordStale(doc, rec)) return { name: rec.name, props: rec.props, stale: false, nameDropped: false, fieldsDropped: false };
  const name = rec.src.nameAuto ? '' : rec.name;
  const props = rec.props.filter(([k, v]) => !trackedProp(rec.src, k, v));
  return { name, props, stale: true, nameDropped: name !== rec.name, fieldsDropped: props.length !== rec.props.length };
}

// records (ids) among `recIds` that are out of date
export function staleRecords(doc, recIds) {
  return [...new Set(recIds)].map((r) => doc.records.get(r)).filter((r) => r && recordStale(doc, r));
}

// The user edits a record by hand: a typed name is the user's from then on
// (a field given another value, or renamed, is the user's by its value, see
// trackedProp). The record keeps its src even with nothing left to watch,
// so that its fields are not taken for ones read from a file when the
// document is opened again.
export function userEdited(rec, { name = false, field = null } = {}) {
  if (!rec?.src) return;
  if (name) rec.src.nameAuto = false;
  if (field != null) rec.src.fields = rec.src.fields.filter((x) => x !== field);
}

// Remove what is out of date (the name from the lookup, the identity fields).
export function dropStale(rec) {
  if (!rec?.src) return;
  rec.props = rec.props.filter(([k, v]) => !trackedProp(rec.src, k, v));
  if (rec.src.nameAuto) rec.name = '';
  rec.src.nameAuto = false;
  rec.src.fields = [];
}

// Records read from a file (or kept in an older document): the identity
// fields found there are tied to the structure as it is now. A PubChem file's
// title line is its CID: such a name counts as one from the lookup.
export function trackRecords(doc, recIds = null) {
  const recs = recIds ? recIds.map((r) => doc.records.get(r)).filter(Boolean) : [...doc.records.values()];
  for (const rec of recs) {
    if (rec.src) continue;
    const fields = identityFields(rec.props);
    if (!fields.length) continue;
    const cid = rec.props.find(([k]) => /^PUBCHEM_COMPOUND_CID$/i.test(k))?.[1];
    const nameAuto = !!rec.name && cid != null && rec.name.trim() === String(cid).trim();
    rec.src = makeSrc(doc, recordAtomIds(doc, rec.id), { via: 'file', fields, props: rec.props, nameAuto, recId: rec.id, withSmiles: false });
  }
}

// Fill in the SMILES of tracked records that have none (or one of another
// RDKit) while their structure is still as tracked – a little at a time, so
// that opening a large file stays quick. go: whether to carry on (the same
// document still open).
export function backfillSmiles(doc, go = () => true) {
  if (!RDK.rdkitReady()) return;
  const todo = [...doc.records.values()].filter((r) => r.src && (r.src.nameAuto || r.src.fields.length) && (!r.src.smi || r.src.rd !== rdTag()));
  // generated names as well (made with another RDKit: otherwise only the
  // atom-by-atom signatures would tie them, and a copy would look changed)
  // Editing a caption can detach its generated name without replacing the
  // text object. Keep the source binding that was actually queued.
  const names = [...doc.texts.values()].filter((t) => t.gen?.src && (!t.gen.src.smi || t.gen.src.rd !== rdTag()))
    .map(t => ({ t, src: t.gen.src }));
  let i = 0, j = 0;
  const step = () => {
    if (!go()) return;
    const t0 = performance.now();
    while (i < todo.length && performance.now() - t0 < 25) {
      const rec = todo[i++];
      if (doc.records.get(rec.id) === rec) fillSmiles(doc, rec);
    }
    while (i >= todo.length && j < names.length && performance.now() - t0 < 25) {
      const {t, src} = names[j++];
      if (doc.texts.get(t.id) === t && t.gen?.src === src) fillNameSmiles(doc, t, src);
    }
    if (i < todo.length || j < names.length) setTimeout(step, 30);
  };
  setTimeout(step, 50);
}

// as fillSmiles, for a generated name still right for its structure
function fillNameSmiles(doc, t, src) {
  if ((src.smi && src.rd === rdTag()) || !RDK.rdkitReady()) return;
  const ids = nameAtoms(doc, t);
  if (!ids.length) return;
  const v = look(doc, ids);
  if (!asTracked(v, src)) return;
  const smi = v.smiles();
  if (smi) { src.smi = smi; src.rd = rdTag(); }
}

// ---------------------------------------------------------------- names
// A name generated for a structure (a text under it, see namer.js) is tied
// to the structure as a record's identity is: unchanged by moving, turning
// or restyling; out of date once it is another molecule (RDKit decides, as
// for records), or once its atoms are gone.
export function nameSolvateDeclaration(doc, ids) {
  if (conflictingSolvateRecord(doc, ids)) return 'invalid';
  const rec = doc.atoms.get(ids[0])?.rec ?? doc.fragmentRecord(ids);
  const declaration = recordSolvate(doc.records.get(rec));
  if (!declaration) return null;
  const members = new Set(doc.recordAtoms(rec));
  return members.size === ids.length && ids.every(id => members.has(id)) ? declaration : null;
}
export function nameSrc(doc, atomIds) {
  const s = makeSrc(doc, atomIds, { via: 'name' });
  const out = { key: s.key, topo: s.topo, geo: s.geo };
  const solvate = nameSolvateDeclaration(doc, atomIds);
  if (solvate) out.solvate = solvate;
  const declaration = declarationSignature(doc,atomIds);
  if (declaration) out.declaration = declaration;
  if (s.smi) { out.smi = s.smi; out.rd = s.rd; }
  return out;
}

// the structure a generated name belongs to now: the whole structures its
// atoms are in
export function nameAtoms(doc, t) {
  const live = (t.gen?.atoms || []).filter((id) => doc.atoms.has(id));
  const ids = new Set();
  for (const id of live) if (!ids.has(id)) for (const x of doc.fragmentOf(id)) ids.add(x);
  return [...ids];
}

// null (still right), 'changed', 'gone' or 'rules'; per document version.
// 'rules': a linked automatic name affected by a known corrected rule:
// revision 2's Chinese stereo locants, revision 5's Chinese numeral
// grouping, or the known salt identity/multiplier errors corrected before
// revision 6, or revision-6 English component ordering / Chinese numeric
// salt separator proved by structure-aware historical reconstruction.
// Other old names stay valid.
const nameCache = new WeakMap();
const OLD_ZH_STEREO = /^\([EZRSrs]\)-/;
const OLD_ZH_NUMERAL_JOIN = /[二三四五六七八九十][一二三四五六七八九十]+(?:基|酸)/;
const legacyGroupingCache = new WeakMap();
const legacySaltCache = new WeakMap();
const legacy128Cache = new WeakMap();
const legacy129Cache = new WeakMap();
const legacy130Cache = new WeakMap();
const legacy131Cache = new WeakMap();

// 1.0.37 could name a drawing whose definite wedge no longer yielded a
// descriptor. Only linked automatic names from that engine are candidates;
// an unspecified centre, a different old version or user text is not proof.
function legacy137Candidate(t, doc = null) {
  const g = t?.gen;
  if (!g || g.ver !== 13 || g.eng !== 'OpenDraw 1.0.37' || !['en','zh'].includes(g.lang)) return false;
  if (!doc?.atoms) return true;
  const ids = new Set(g.atoms);
  return [...doc.bonds.values()].some(b => ids.has(b.a) && ids.has(b.b) && (b.stereo === 'wedge' || b.stereo === 'hashw'));
}
function legacy137Name(doc, t, ids) {
  return legacy137Candidate(t, doc) && RDK.rdkitReady() && nameInputForAtoms(doc, ids).code === 'unreadable-wedge';
}

const legacy135Cache=new WeakMap();
function legacy135Candidate(t,doc=null){
  const g=t?.gen,engines={9:'OpenDraw 1.0.30',10:'OpenDraw 1.0.31',11:'OpenDraw 1.0.32'};
  // Do not enumerate organyl suffixes: pentayl, hexayl and further valences
  // are supported too. Exact historical reconstruction below decides stale.
  if(!g||g.lang!=='en'||!engines[g.ver]||g.eng!==engines[g.ver]||!/[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(t.text||''))return false;
  return !doc?.atoms||g.atoms.some(id=>{const a=doc.atoms.get(id);return a?.iso||Object.values(a?.hiso||{}).some(Boolean);});
}
function legacy135Name(doc,t,ids){
  if(!legacy135Candidate(t,doc)||!RDK.rdkitReady())return false;
  const stamp=JSON.stringify([t.text,t.gen,doc.version]),cached=legacy135Cache.get(t);if(cached?.stamp===stamp)return cached.stale;
  const prepared=nameInputForAtoms(doc,ids);if(!prepared.input)return false;
  const stale=legacy135MixedEsterIssue(prepared.input,t.gen.lang,t.text);legacy135Cache.set(t,{stamp,stale});return stale;
}

function legacy131Candidate(t, doc = null) {
  const g = t?.gen;
  if (!g || g.ver !== 10 || g.eng !== 'OpenDraw 1.0.31' || !['en', 'zh'].includes(g.lang) || !/hydrazinecarbonyl|肼基羰基/.test(t.text || '')) return false;
  return !doc?.atoms || g.atoms.some(id => doc.atoms.get(id)?.el === 'S');
}

function legacy131Name(doc, t, ids) {
  if (!legacy131Candidate(t, doc) || !RDK.rdkitReady()) return false;
  const stamp = JSON.stringify([t.text, t.gen, doc.version]), cached = legacy131Cache.get(t);
  if (cached?.stamp === stamp) return cached.stale;
  const prepared = nameInputForAtoms(doc, ids);
  if (!prepared.input) return false;
  const stale = legacy131SulfurIssue(prepared.input, t.gen.lang, t.text);
  legacy131Cache.set(t, { stamp, stale });
  return stale;
}

function legacy130Candidate(t, doc = null) {
  const g = t?.gen;
  if (!g || g.ver !== 9 || g.eng !== 'OpenDraw 1.0.30' || !['en', 'zh'].includes(g.lang) || !/甲酰基|formyl/.test(t.text || '')) return false;
  // The old English neutral route was correct. Only charged fragment
  // assembly used the incorrect capped-H shortcut in that language.
  if (g.lang === 'en' && doc?.atoms && !g.atoms.some(id => doc.atoms.get(id)?.charge)) return false;
  return !doc?.atoms || g.atoms.some(id => doc.atoms.get(id)?.el === 'N');
}

function legacy130Name(doc, t, ids) {
  if (!legacy130Candidate(t, doc) || !RDK.rdkitReady()) return false;
  const stamp = JSON.stringify([t.text, t.gen, doc.version]), cached = legacy130Cache.get(t);
  if (cached?.stamp === stamp) return cached.stale;
  const prepared = nameInputForAtoms(doc, ids);
  if (!prepared.input) return false;
  const stale = legacy130NitrogenIssue(prepared.input, t.gen.lang, t.text);
  legacy130Cache.set(t, { stamp, stale });
  return stale;
}

function legacy129Candidate(t, doc = null) {
  const g = t?.gen;
  if (!g || g.ver !== 8 || g.eng !== 'OpenDraw 1.0.29' || !['en', 'zh'].includes(g.lang)) return false;
  // This is only the inexpensive candidate gate. Old generated isotope
  // descriptors can precede the acid parent or the ester's acid portion;
  // stripping them HERE must not skip that real old output. The helper
  // below still reconstructs and compares the original, unmodified text.
  const parentText = (t.text || '').replace(/\([^()]*[⁰¹²³⁴⁵⁶⁷⁸⁹]+[A-Z][^()]*\)/g, '');
  if (g.lang === 'en' ? !/^(?:formic acid|.+ formate)$/.test(parentText) : !/^甲酸(?:.*酯)?$/.test(parentText)) return false;
  return !doc?.atoms || g.atoms.some(id => doc.atoms.get(id)?.el === 'N');
}

function legacy129Name(doc, t, ids) {
  if (!legacy129Candidate(t, doc) || !RDK.rdkitReady()) return false;
  const stamp = JSON.stringify([t.text, t.gen, doc.version]);
  const cached = legacy129Cache.get(t);
  if (cached?.stamp === stamp) return cached.stale;
  const prepared = nameInputForAtoms(doc, ids);
  if (!prepared.input) return false;
  const stale = legacy129NitrogenIssue(prepared.input, t.gen.lang, t.text);
  legacy129Cache.set(t, { stamp, stale });
  return stale;
}

function legacy128Candidate(t, doc = null) {
  const g = t?.gen;
  if (!g || !Number.isInteger(g.ver) || g.ver < 5 || g.ver > 7 ||
      !/^OpenDraw 1\.0\.2[5-8]$/.test(g.eng || '') || !['en','zh'].includes(g.lang)) return false;
  const text = t.text || '';
  if (/undefined|NaN|\[object Object\]/.test(text)) return true;
  if (g.lang === 'zh') return text.startsWith('硫酸') && /[一二三四五六七八九十]/.test(text);
  if (doc?.atoms) {
    const atoms = g.atoms.map(id => doc.atoms.get(id)).filter(Boolean);
    return atoms.some(a => a.el === 'Si') && atoms.some(a => a.iso > 0);
  }
  return /sil(?:ane|yl)/.test(text) && /[¹²³⁴⁵⁶⁷⁸⁹⁰]/.test(text);
}

function legacy128Name(doc, t, ids) {
  if (!legacy128Candidate(t, doc)) return false;
  if (/undefined|NaN|\[object Object\]/.test(t.text || '')) return true;
  if (!RDK.rdkitReady()) return false;
  const stamp = JSON.stringify([t.text,t.gen.ver,t.gen.eng,t.gen.lang,t.gen.src,doc.version]);
  const cached = legacy128Cache.get(t);
  if (cached?.stamp === stamp) return cached.stale;
  const prepared = nameInputForAtoms(doc, ids);
  if (!prepared.input) return false;
  const stale = legacy128FormattingIssue(prepared.input, t.gen.lang, t.text);
  legacy128Cache.set(t, { stamp, stale });
  return stale;
}

// Salt names were first generated in 1.0.25. The affected revision-5
// engines are known; absent or unrelated provenance is not proof that an
// arbitrary text was made by that old rule.
function legacySaltCandidate(t, doc = null) {
  const g = t?.gen;
  if (!g || (g.ver || 0) !== 5 || !/^OpenDraw 1\.0\.2[56]$/.test(g.eng || '')) return false;
  // Keep the one-argument callback form safe as well (Array.some supplies
  // its numeric index as the second argument).
  if (!doc?.atoms || typeof doc.fragmentOf !== 'function') return String(g.src?.smi || '').includes('.');
  const ids = g.atoms.filter((id) => doc.atoms.has(id));
  if (ids.length < 2) return false;
  const first = new Set(doc.fragmentOf(ids[0]));
  return ids.some((id) => !first.has(id));
}

function legacySaltOrderCandidate(t, doc = null) {
  const g=t?.gen;
  if(!g||!['en','zh'].includes(g.lang)||g.ver!==6||g.eng!=='OpenDraw 1.0.27')return false;
  if(g.lang==='zh'&&!/ \d/.test(t.text||''))return false;
  if(!doc?.atoms||typeof doc.fragmentOf!=='function')return String(g.src?.smi||'').includes('.');
  const ids=g.atoms.filter(id=>doc.atoms.has(id));if(ids.length<2)return false;
  const first=new Set(doc.fragmentOf(ids[0]));return ids.some(id=>!first.has(id));
}

function nameInputForAtoms(doc, ids) {
  const todo = new Set(ids), frags = [];
  for (const id of ids) {
    if (!todo.has(id)) continue;
    const f = doc.fragmentOf(id);
    f.forEach((x) => todo.delete(x));
    frags.push(f);
  }
  return namingInputGroup(doc, { frags });
}

const repeatedOxoanions = {bis:'di',tris:'tri',tetrakis:'tetra',pentakis:'penta',hexakis:'hexa'};
function oldOxoanionCandidate(t) {
  const g = t?.gen;
  return g?.lang === 'en' && g.ver >= 5 && g.ver <= 16 && /^OpenDraw 1\.0\.\d+$/.test(g.eng || '') &&
    /\b(?:di|tri|tetra|penta|hexa)(?:sulfate|phosphate)\b/.test(t.text || '');
}
function oldOxoanionName(doc, t, ids) {
  if (!oldOxoanionCandidate(t) || !RDK.rdkitReady()) return false;
  const prepared = nameInputForAtoms(doc,ids);
  if (!prepared.input?.components) return false;
  const current = nameStructure(prepared.input,'en');
  if (!current.ok || current.name === t.text) return false;
  const old = current.name.replace(/\b(bis|tris|tetrakis|pentakis|hexakis)\((sulfate|phosphate)\)/g,
    (_,prefix,ion) => repeatedOxoanions[prefix] + ion);
  return old === t.text;
}

function oldAmidiniumCandidate(t) {
  return t?.gen?.lang === 'en' && Number.isInteger(t.gen.ver) && t.gen.ver > 0 && t.gen.ver < 15 &&
    /^OpenDraw 1\.0\.\d+$/.test(t.gen.eng || '') && /imidamid/i.test(t.text || '');
}

function oldRule17Candidate(t, doc) {
  if (t?.gen?.ver !== 17 || t.gen.eng !== 'OpenDraw 1.0.41') return false;
  const text = t.text || '';
  if (t.gen.lang === 'zh' && ((text.includes(')-N-(') && text.includes('氨基甲酸')) || text.includes(']双('))) return true;
  return !!doc && t.gen.atoms.some(id => doc.atoms.get(id)?.label === 'PPh3');
}

function oldHydrohalideCandidate(t) {
  const g=t?.gen;
  return !!g && Number.isInteger(g.ver) && g.ver>=5 && g.ver<=19 &&
    /^OpenDraw 1\.0\.(?:2[5-9]|3\d|4[012])$/.test(g.eng || '') &&
    (g.lang==='en' ? /hydro(?:fluor|chlor|brom|iod)ide$/.test(t.text) :
      g.lang==='zh' && /(?:盐酸|氢[氟溴碘]酸)盐\(1\/\d+\)$/.test(t.text));
}

function oldIsotopeCompositionCandidate(t, doc) {
  const g=t?.gen;
  if (!g || !Number.isInteger(g.ver) || g.ver<13 || g.ver>17 || !/^OpenDraw 1\.0\.(?:3[789]|4[01])$/.test(g.eng || '') ||
      !/[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(t.text || '')) return false;
  if (g.lang==='en') return /(?:epoxy|epithio|epimino|sulfano|azano|oxymethano)/.test(t.text);
  return g.lang==='zh' && (/[桥叉]/.test(t.text) || !doc || g.atoms.some(id=>doc.atoms.get(id)?.charge));
}

function oldIsotopeCompositionName(doc,t,ids) {
  if (!oldIsotopeCompositionCandidate(t,doc) || !RDK.rdkitReady()) return false;
  const { input }=nameInputForAtoms(doc,ids);
  return !!input && legacyIsotopeCompositionIssue(input,t.gen.lang,t.text);
}

// The previous rules could emit redundant carbamate prefixes, a multiplicative
// prefix for two instead of three parents, or a name using the PPh3 template's
// old charge. Only a linked label for which the actual current name differs
// needs to be regenerated.
function oldRule17Name(doc, t, ids) {
  if (!oldRule17Candidate(t, doc) || !RDK.rdkitReady()) return false;
  const prepared = nameInputForAtoms(doc, ids);
  if (!prepared.input) return false;
  const current = nameStructure(prepared.input, t.gen.lang);
  return current.ok && current.name !== t.text;
}

// A candidate needs the structure-aware migration check once RDKit loads;
// this does not itself say the name is stale. Outputs wait rather than
// treating an unavailable check as proof that the name is still valid.
export function nameRuleCheckPending(t, doc = null) {
  const grouping = !!t?.gen && t.gen.lang === 'zh' && (t.gen.ver || 0) < 5 && OLD_ZH_NUMERAL_JOIN.test(t.text || '');
  return (grouping || oldHydrohalideCandidate(t) || oldIsotopeCompositionCandidate(t,doc) || oldRule17Candidate(t, doc) || oldOxoanionCandidate(t) || oldAmidiniumCandidate(t) || legacySaltCandidate(t, doc) || legacySaltOrderCandidate(t, doc) ||
    legacy137Candidate(t,doc) || legacy135Candidate(t,doc) || legacy131Candidate(t, doc) || legacy130Candidate(t, doc) || legacy129Candidate(t, doc) || legacy128Candidate(t, doc) && !/undefined|NaN|\[object Object\]/.test(t.text || '')) && !RDK.rdkitReady();
}

// Revision 5 added grouping for multiplied numeral-initial Chinese names:
// 二(十二基), 三(十六酸)酯. A run of numerals alone proves nothing (a single
// 二十二基 is valid). Only expire a linked automatic name if naming its
// unchanged structure now differs by exactly those grouping marks. This is
// deliberately not a blanket rule-version invalidation or a text rewrite.
function legacyNumberGrouping(doc, t, ids) {
  const gen = t.gen;
  if (gen.lang !== 'zh' || (gen.ver || 0) >= 5 || !OLD_ZH_NUMERAL_JOIN.test(t.text || '') || !RDK.rdkitReady()) return false;
  const stamp = JSON.stringify([t.text, gen.ver || 0, gen.src]);
  const cached = legacyGroupingCache.get(t);
  if (cached?.stamp === stamp) return cached.stale;
  const prepared = nameInputForAtoms(doc, ids);
  // A temporary input restriction (e.g. an import check awaiting review)
  // must not cache "valid" after the user resolves it.
  if (!prepared.input) return false;
  const current = nameStructure(prepared.input, 'zh');
  if (!current.ok) return false;
  const legacy = current.name.replace(/([一二三四五六七八九十])\(([一二三四五六七八九十][^()]*)\)/g, '$1$2');
  const stale = legacy !== current.name && legacy === t.text;
  legacyGroupingCache.set(t, { stamp, stale });
  return stale;
}

// This does not infer correctness from current-engine success/refusal.
// The engine helper first proves a known old salt-rule defect in the
// actual components, then reconstructs the old output and compares it
// exactly with the stored automatic text. It also handles the known
// structures that the current engine intentionally refuses.
function legacySaltName(doc, t, ids) {
  const oldOrder=legacySaltOrderCandidate(t,doc);
  if ((!legacySaltCandidate(t, doc)&&!oldOrder) || !RDK.rdkitReady()) return false;
  const stamp = JSON.stringify([t.text, t.gen.ver, t.gen.eng, t.gen.lang, t.gen.src]);
  const cached = legacySaltCache.get(t);
  if (cached?.stamp === stamp) return cached.stale;
  const prepared = nameInputForAtoms(doc, ids);
  if (!prepared.input) return false;
  const stale = oldOrder ? legacySaltOrderIssue(prepared.input,t.gen.lang,t.text) : legacySaltNameIssue(prepared.input, t.gen.lang, t.text);
  legacySaltCache.set(t, { stamp, stale });
  return stale;
}

export function nameStale(doc, t) {
  if (!t?.gen) return null;
  let c = nameCache.get(doc);
  const rd = RDK.rdkitReady();
  if (!c || c.version !== doc.version || c.rd !== rd) { c = { version: doc.version, rd, map: new Map() }; nameCache.set(doc, c); }
  const k = `${t.id}|${t.gen.atoms.length}|${t.gen.src.key}|${t.gen.ver || 0}|${t.gen.eng || ''}|${t.gen.lang}|${t.gen.mode||''}|${t.text}`;
  if (c.map.has(k)) return c.map.get(k);
  let r = null;
  const ids = nameAtoms(doc, t);
  if (!ids.length) r = 'gone';
  else {
    const v = look(doc, ids);
    const src = t.gen.src;
    if ((src.solvate ?? null) !== nameSolvateDeclaration(doc, ids)) r = 'changed';
    if ((src.declaration ?? null) !== declarationSignature(doc, ids)) r = 'changed';
    if (!asTracked(v, src)) {
      const smi = src.smi && src.rd === rdTag() ? v.smiles() : null;
      if (smi ? smi !== src.smi : v.key !== src.key || (!!src.geo && v.geo !== src.geo)) r = 'changed';
    }
    if (!r && t.gen.lang === 'zh' && !t.gen.ver && OLD_ZH_STEREO.test(t.text || '') && (stereoUnitCount(doc, ids) || 0) > 1) r = 'rules';
    if (!r && legacyNumberGrouping(doc, t, ids)) r = 'rules';
    if (!r && oldOxoanionName(doc, t, ids)) r = 'rules';
    if (!r && legacySaltName(doc, t, ids)) r = 'rules';
    if (!r && oldHydrohalideCandidate(t) && RDK.rdkitReady()) {
      const {input}=nameInputForAtoms(doc,ids);
      if (input && legacyHydrohalideIssue(input,t.gen.lang,t.text)) r='rules';
    }
    if (!r && legacy128Name(doc, t, ids)) r = 'rules';
    if (!r && legacy129Name(doc, t, ids)) r = 'rules';
    if (!r && legacy130Name(doc, t, ids)) r = 'rules';
    if (!r && legacy131Name(doc, t, ids)) r = 'rules';
    if (!r && legacy135Name(doc,t,ids)) r = 'rules';
    if (!r && legacy137Name(doc,t,ids)) r = 'rules';
    if (!r && oldRule17Name(doc,t,ids)) r = 'rules';
    if (!r && oldIsotopeCompositionName(doc,t,ids)) r = 'rules';
    if (!r && oldAmidiniumCandidate(t) && RDK.rdkitReady()) {
      const prepared = nameInputForAtoms(doc, ids);
      if (prepared.input && legacy140AmidiniumIssue(prepared.input, t.gen.lang, t.text)) r = 'rules';
    }
  }
  c.map.set(k, r);
  return r;
}
