import { stereoSignature } from './stereo-signature.js';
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
import { abbrMol, abbrOf, abbreviationAnchorCharge, isAlkylPrefix, parseLabel } from './abbrev.js';
import { isElement } from './elements.js';
import { valenceList } from './smiles.js';
import { bondValenceAt, isNeutralBoronAdductBond } from './bond-valence.js';
import * as RDK from './rdkit.js';
import { recordSolvate, conflictingSolvateRecord } from './solvate.js';
import { endPlace } from './label-ends.js';
import {polymerPair} from './polymer-identify.js';
import { declarationSignature } from './record-declarations.js';
import { ptGeometryAt, isGeometryCentre } from './pt-geometry.js';
import { stereoUnitCount, namingInputGroup } from './namer.js';
import { nameStructure, legacyIsotopeCompositionIssue, legacyHydrohalideIssue, legacySaltNameIssue, legacySaltOrderIssue, legacyIonGroupingIssue, legacy128FormattingIssue, legacy129NitrogenIssue, legacy130NitrogenIssue, formerAcylCaption, formerHalideCaption, formerSiteCaption, legacy131SulfurIssue, legacy135MixedEsterIssue, legacyIumHydroIssue, legacyConnectionIssue, legacy140AmidiniumIssue } from './naming.js';

// the identity scheme; a stored SMILES made by another RDKit is written anew by
// this one before the two are compared, one of another scheme is not compared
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
    const ab = abbrOf(a);
    if (ab) {
      if (ab.nick) return false; // told apart by its definition, see atomLabel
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
  // (the places of its atoms count where they tell stereochemistry)
  const own = a.label && a.nick ? ',nick:' + hash(JSON.stringify([a.nick.bonds.some((b) => b[3] || b[2] === 2) ? a.nick.atoms : a.nick.atoms.map((x) => x.slice(0, 3)), a.nick.bonds])) : '';
  return value + own + revision + (geometry ? ',Pt-' + geometry : '') + (claim ? ','+claim : '');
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
    // (which atoms of a label with several bonds it joins)
    const [p, q] = placesOf(doc, b);
    adj[i].push([j, `${b.order}${st}${dir ? '>' : ''}${p || q ? `@${p}/${q}` : ''}`]);
    adj[j].push([i, `${b.order}${st}${dir ? '<' : ''}${p || q ? `@${q}/${p}` : ''}`]);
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

const placesOf = (doc, b) => (b.ends ? [endPlace(b, doc.atoms.get(b.a)), endPlace(b, doc.atoms.get(b.b))] : [0, 0]);

// the graph as drawn, atom by atom, without positions (a wedge and a hashed
// wedge alike, as in the key): whether a record's atoms and bonds are the
// very ones they were
function topoSig(doc, ids, bonds) {
  const parts = [...ids].sort((x, y) => x - y).map((id) => `${id}:${atomLabel(doc, id)}`);
  for (const b of bonds) { const [p, q] = placesOf(doc, b); parts.push(`${b.a}-${b.b}:${b.order}${b.stereo === 'wedge' || b.stereo === 'hashw' ? 'w' : b.stereo || ''}${p || q ? `@${p}/${q}` : ''}`); }
  return parts.join(';') + stereoGroupSignature(doc, ids, ids);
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
  const geo = hash(stereoSignature(doc, bonds));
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
    const same = sameMolecule(v, src);
    stale = same != null ? !same : v.key !== src.key || (!!src.geo && v.geo !== src.geo);
  }
  c.stale.set(rec.id, stale);
  return stale;
}

// RDKit's answer whether this is the molecule tracked (null: it cannot tell)
const rewritten = new Map(); // SMILES of another RDKit → of this one
function sameMolecule(v, src) {
  const now = src.smi && src.rd?.startsWith(SCHEME + '/') ? v.smiles() : null;
  if (!now) return null;
  if (now === src.smi || src.rd === rdTag()) return now === src.smi;
  const old = rewritten.has(src.smi) ? rewritten.get(src.smi) : remember(rewritten, src.smi, RDK.withMol(src.smi, (m) => m.get_smiles()));
  return old ? now === old : null;
}

// the very atoms and bonds tracked, stereo as drawn then
const asTracked = (v, src) => (src.topo ? v.topo === src.topo : v.key === src.key) && (!src.geo || v.geo === src.geo);

// While a record's structure is as tracked, its SMILES (none yet: tracked
// before RDKit was there, or a file's record; or one of another RDKit) is
// made now.
// These optional caches are the only identity data written by idle work.
// Charge an upper bound (both new fields, ignoring any values replaced).
// An existing binding must remain intact if the result does not fit.
function cacheSmiles(src,smi,allow) {
  if(!smi||smi.length>4000)return;
  const data={smi,rd:rdTag()};
  if(allow&&!allow(new TextEncoder().encode(JSON.stringify(data)).length-1))return;
  Object.assign(src,data);
}
function fillSmiles(doc, rec, allow) {
  const src = rec.src;
  if (!src || (src.smi && src.rd === rdTag()) || !RDK.rdkitReady()) return;
  const v = look(doc, recordAtomIds(doc, rec.id), cacheOf(doc), rec.id);
  if (!asTracked(v, src)) return;
  cacheSmiles(src,v.smiles(),allow);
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
  let added=false;
  for (const rec of recs) {
    if (rec.src) continue;
    const fields = identityFields(rec.props);
    if (!fields.length) continue;
    const cid = rec.props.find(([k]) => /^PUBCHEM_COMPOUND_CID$/i.test(k))?.[1];
    const nameAuto = !!rec.name && cid != null && rec.name.trim() === String(cid).trim();
    rec.src = makeSrc(doc, recordAtomIds(doc, rec.id), { via: 'file', fields, props: rec.props, nameAuto, recId: rec.id, withSmiles: false });
    added=true;
  }
  return added;
}

// Fill in the SMILES of tracked records that have none (or one of another
// RDKit) while their structure is still as tracked – a little at a time, so
// that opening a large file stays quick. go: whether to carry on (the same
// document still open).
export function backfillSmiles(doc, go = () => true, allow) {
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
      if (doc.records.get(rec.id) === rec) fillSmiles(doc, rec, allow);
    }
    while (i >= todo.length && j < names.length && performance.now() - t0 < 25) {
      const {t, src} = names[j++];
      if (doc.texts.get(t.id) === t && t.gen?.src === src) fillNameSmiles(doc, t, src, allow);
    }
    if (i < todo.length || j < names.length) setTimeout(step, 30);
  };
  setTimeout(step, 50);
}

// as fillSmiles, for a generated name still right for its structure
export function fillNameSmiles(doc, t, src = t.gen?.src, allow) {
  if (!src || t.gen?.src !== src || (src.smi && src.rd === rdTag()) || !RDK.rdkitReady()) return;
  const ids = nameAtoms(doc, t);
  if (!ids.length) return;
  const v = look(doc, ids);
  if (!asTracked(v, src)) return;
  cacheSmiles(src,v.smiles(),allow);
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
  const selected=new Set(atomIds);
  if(doc.repeatUnits?.some(u=>u.atoms.some(i=>selected.has(i))))out.polymer=true;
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
const OLD_ZH_NUMERAL_JOIN = /[二三四五六七八九十][一二三四五六七八九十]{1,5}烷?(?:基|酸)/;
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

function ionGroupingCandidate(t,doc=null){
  const g=t?.gen;
  if(!g||!['en','zh'].includes(g.lang)||g.ver>22||!/^OpenDraw 1\.0\.\d+$/.test(g.eng||''))return false;
  if(g.lang==='zh'&&t.text?.includes('硼酸')&&(!doc?.atoms||g.atoms.some(id=>{
    const atom=doc.atoms.get(id);
    return atom?.el==='B'&&atom.charge===-1;
  })))return true;
  if(!(g.lang==='zh'?/[二三四五六七八九十](?![([{])/:/\s(?:di|tri|tetra|penta|hexa|hepta|octa|nona|deca)/).test(t.text||''))return false;
  if(!doc?.atoms||typeof doc.fragmentOf!=='function')return (g.src?.smi?.split('.').length||0)>=3;
  const ids=new Set(g.atoms.filter(id=>doc.atoms.has(id)));
  for(let n=0;ids.size;n++){
    if(n===2)return true;
    const id=ids.values().next().value;
    ids.delete(id);
    for(const atom of doc.fragmentOf(id))ids.delete(atom);
  }
  return false;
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

// (a ring cation is written with a locant: pyridin-1-ium, not sodium or anilinium)
function oldIumHydroCandidate(t) {
  const g = t?.gen;
  return g?.ver > 0 && g.ver <= 21 && (g.lang === 'en' ? /\d[a-z]?′*-(?:di|tri|tetra|penta|hexa)?ium\b/.test(t.text || '') : g.lang === 'zh' && /\d[a-z]?′*-[双二三四五六]?正离子/.test(t.text || ''));
}

// Revision 21 was corrected without a new number, so names of that revision
// are looked at as well: the answer is kept for each structure and text, and
// known in advance for a name that was made just now.
const iumNames = new Map();
export function nameMadeNow(src, lang, text) {
  if (iumNames.size > 500) iumNames.clear();
  iumNames.set(`${src.key}|${src.geo}|${lang}|${text}`, false);
}
function oldIumHydroName(doc, t, ids, v) {
  if (!oldIumHydroCandidate(t) || !RDK.rdkitReady()) return false;
  const k = `${v.key}|${v.geo}|${t.gen.lang}|${t.text}`;
  if (!iumNames.has(k)) {
    const { input } = nameInputForAtoms(doc, ids);
    if (!input) return false;
    if (iumNames.size > 500) iumNames.clear();
    iumNames.set(k, legacyIumHydroIssue(input, t.gen.lang, t.text));
  }
  return iumNames.get(k);
}

// Revisions through 21 could call a terminal thiocarbonyl a ketone.
// Signal the changed functional class only after re-naming the unchanged
// structure. Never replace linked text on open or expire a genuine thione.
// Some older automatic labels used tert-butyl for a trimethylsilyl
// group. Never rewrite user text. Require a complete match with the
// former spelling, including the salt and all other substituents.
function acylSiteCandidate(t,doc){
  const g=t?.gen;
  return !!g&&!g.mode&&g.ver>0&&g.ver<=22&&Array.isArray(g.atoms)&&
    (g.lang==='zh'?/甲酸|甲酰[氟氯溴碘]/.test(t.text):g.lang==='en'&&/form(?:ate|ic acid|yl (?:fluoride|chloride|bromide|iodide))/.test(t.text))&&
    (!doc?.atoms||g.atoms.some(i=>['P','B'].includes(doc.atoms.get(i)?.el)));
}
function groupSiteCandidate(t,doc){
  const g=t?.gen;
  if(!g||g.mode||!(g.ver>0&&g.ver<=22)||!Array.isArray(g.atoms))return false;
  const silicon=g.lang==='zh'&&/[二三四]甲硅基/.test(t.text);
  const sulfur=g.lang==='zh'?/羰基|二硫代-[OS]-酸|二二硫代酸/.test(t.text):
    g.lang==='en'&&/oxy(?:\)|\]|\})?carbonyl|dithioic [OS]-acid|didithioic acid/.test(t.text);
  const oxide=g.lang==='zh'?/\d-[^ ]*氧化物/.test(t.text):
    g.lang==='en'&&/\d-[^ ]*oxide\b/.test(t.text);
  return (silicon||sulfur||oxide)&&(!doc?.atoms||g.atoms.some(i=>{
    const a=doc.atoms.get(i),e=a?.el;
    return silicon&&e==='Si'||sulfur&&e==='S'||oxide&&e==='N'&&a.charge===1;
  }));
}
function silylCandidate(t,doc){
  const g=t?.gen;
  return !!g&&!g.mode&&g.ver>0&&g.ver<=22&&Array.isArray(g.atoms)&&
    (g.lang==='zh'?/叔丁基/.test(t.text):g.lang==='en'&&/tert-butyl/.test(t.text))&&
    (!doc?.atoms||g.atoms.some(i=>doc.atoms.get(i)?.el==='Si'));
}
function formerSilylCaption(doc,t,ids){
  if(!silylCandidate(t,doc)||!RDK.rdkitReady())return false;
  const {input}=nameInputForAtoms(doc,ids);if(!input)return false;
  let changed=false;
  function compareComponent(g){
    if(!g.atoms?.some(a=>a.el==='Si'))return g;
    const atoms=g.atoms.map((a,i)=>{
      if(a.el!=='Si'||a.charge||a.h||a.iso||a.rad)return a;
      const edges=g.bonds.filter(e=>e.a===i||e.b===i);
      if(edges.length!==4||edges.some(e=>e.order!==1))return a;
      const nb=edges.map(e=>g.atoms[e.a===i?e.b:e.a]);
      if(nb.filter(x=>x.el==='C'&&x.h===3&&!x.charge&&!x.iso&&!x.rad).length!==3||
         !nb.some(x=>x.charge===1&&['O','S','P','Se','Te','As','Sb','Bi','F','Cl','Br','I'].includes(x.el)))return a;
      changed=true;
      return {...a,el:'C'};
    });
    return {...g,atoms};
  }
  const proof=input.components?{...input,components:input.components.map(compareComponent)}:compareComponent(input);
  if(!changed)return false;
  const current=nameStructure(input,t.gen.lang);
  if(!current.ok||current.name===t.text)return false;
  const former=nameStructure(proof,t.gen.lang);
  return former.ok&&former.name===t.text;
}
function connectionCandidate(t,doc) {
  const g=t?.gen,s=t?.text||'';
  if(!g||g.mode||!(g.ver>0&&g.ver<=21)||!Array.isArray(g.atoms))return false;
  if(/\d+[a-z](?:[,RSH-])|\[b,g\]/i.test(s)&&g.atoms.length>=10)return true;
  if(g.lang==='zh'&&/二氧杂硼杂环|杂环[丙丁戊己庚辛壬癸]-\d+-基/.test(s))return true;
  if(g.lang==='zh'?/膦酰基|[²³]H₃|氧亚基|二氢|[鎓锍]|二酚根|二醇根|苯甲基/.test(s):/phosphoryl|[²³]H₃|oxo|dihydro|(?:di|tri|tetra|penta|hexa|hepta|octa|nona|deca)(?:sulf|sel|tell|phosph|bor|az|disulf)an(?:ium)?yl/i.test(s))return true;
  if(!(g.lang==='zh'?s.includes('氨基'):/amino/i.test(s)))return false;
  return !doc?.atoms||g.atoms.filter(id=>doc.atoms.get(id)?.el==='N').length>=2;
}
function connectionIssue(doc,t,ids) {
  if(!connectionCandidate(t,doc)||!RDK.rdkitReady())return false;
  const {input}=nameInputForAtoms(doc,ids);
  if(!input)return false;
  if(t.gen.lang==='zh'&&/二氧杂硼杂环/.test(t.text)){
    const x=nameStructure(input,'zh');
    if(x.ok&&x.name!==t.text&&x.name.replace(/二氧硼杂环/g,'二氧杂硼杂环')===t.text)return true;
  }
  if(t.gen.lang==='zh'&&/[鎓锍]|二酚根|二醇根|苯甲基/.test(t.text)){
    const x=nameStructure(input,'zh');
    if(x.ok&&x.name!==t.text){
      const old=x.name.replace(/苄基/g,'苯甲基').replace(/双(酚|醇)根/g,'二$1根').replace(/碘正离子/g,'碘鎓');
      if(old===t.text)return true;
    }
  }
  return legacyConnectionIssue(input,t.gen.lang,t.text);
}
function oldThioneCandidate(t) {
  const g=t?.gen;
  return g?.ver>0 && g.ver<=21 && !g.mode &&
    (g.lang==='en'?/thione$/i.test(t.text||''):g.lang==='zh'&&/硫酮$/.test(t.text||''));
}
function halideCountCandidate(t) {
  const g=t?.gen;
  if(!g||g.mode||g.ver!==22||g.eng!=='OpenDraw 2.0.0')return false;
  return g.lang==='en'?/(?:sulfonyl|carbono(?:fluor|chlor|brom|iod)idoyl).+ (?:\w+)(?:fluor|chlor|brom|iod)ide$/i.test(t.text||''):
    g.lang==='zh'&&/[氟氯溴碘](?:磺酰|羰)基.*酰[二三四五六七八九十百]+[氟氯溴碘]$/.test(t.text||'');
}
function oldThioneName(doc,t,ids) {
  if(!oldThioneCandidate(t)||!RDK.rdkitReady())return false;
  const {input}=nameInputForAtoms(doc,ids);
  if(!input)return false;
  const result=nameStructure(input,t.gen.lang);
  return !!result.ok && (t.gen.lang==='en'?/thi(?:al|aldehyde)$/i.test(result.name):result.name.endsWith('硫醛'));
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
function changedRingCandidate(t){
  return !!t?.gen&&(!t.gen.ver||t.gen.ver<=22)&&
    /(?:ano|eno|epoxy|epimino|epithio|桥)\d+(?:,\d+)*-(?:benz|苯并)|\([^()]*[²³]H[₀-₉]+,[^()]*¹[⁷⁸]O[^()]*\)|环[戊己庚辛壬癸]蕃|(?:tribenzo|三苯并)\[a,c,e\]\[7\](?:annulen|轮烯)|(?:spiro|螺)\[(?:2-benzofuran-3|2-苯并呋喃-3|anthracene-9|蒽-9|(?:thio)?chromene-2|(?:硫代)?色烯-2),[29]′-/i.test(t.text||'');
}
export function nameRuleCheckPending(t, doc = null) {
  const grouping = !!t?.gen && t.gen.lang === 'zh' && (t.gen.ver || 0) < 5 && OLD_ZH_NUMERAL_JOIN.test(t.text || '');
  return (grouping || halideCountCandidate(t) || acylSiteCandidate(t,doc) || groupSiteCandidate(t,doc) || silylCandidate(t,doc) || changedRingCandidate(t) || connectionCandidate(t,doc) || oldThioneCandidate(t) || oldHydrohalideCandidate(t) || oldIsotopeCompositionCandidate(t,doc) || oldRule17Candidate(t, doc) || oldOxoanionCandidate(t) || oldAmidiniumCandidate(t) || oldIumHydroCandidate(t) || legacySaltCandidate(t, doc) || legacySaltOrderCandidate(t, doc) || ionGroupingCandidate(t,doc) ||
    legacy137Candidate(t,doc) || legacy135Candidate(t,doc) || legacy131Candidate(t, doc) || legacy130Candidate(t, doc) || legacy129Candidate(t, doc) || legacy128Candidate(t, doc) && !/undefined|NaN|\[object Object\]/.test(t.text || '')) && !RDK.rdkitReady();
}

// Revision 5 added grouping for multiplied numeral-initial Chinese names:
// 二(十二基), 三(十六酸)酯. A run of numerals alone proves nothing (a single
// 二十二基 was valid). Rule 22 also retains 烷 in long-chain roots. Only
// expire a linked automatic name if dropping the grouping actually joins
// numerals and the entire spelling matches the reconstructed legacy text.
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
  const before22 = legacy.replace(/([二三四五六七八九]?十[一二三四五六七八九]?)烷(?=基|酸|酯|醇|胺|酮|醛|腈|-[0-9])/g, '$1');
  const stale = legacy !== current.name && (legacy === t.text || before22 === t.text);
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
  const oldGrouping=ionGroupingCandidate(t,doc);
  if ((!legacySaltCandidate(t, doc)&&!oldOrder&&!oldGrouping) || !RDK.rdkitReady()) return false;
  const stamp = JSON.stringify([t.text, t.gen.ver, t.gen.eng, t.gen.lang, t.gen.src]);
  const cached = legacySaltCache.get(t);
  if (cached?.stamp === stamp) return cached.stale;
  const prepared = nameInputForAtoms(doc, ids);
  if (!prepared.input) return false;
  const stale = oldGrouping&&legacyIonGroupingIssue(prepared.input,t.gen.lang,t.text) ||
    (oldOrder ? legacySaltOrderIssue(prepared.input,t.gen.lang,t.text) :
      legacySaltCandidate(t,doc)&&legacySaltNameIssue(prepared.input,t.gen.lang,t.text));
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
  if(t.gen.src.polymer||doc.repeatUnits?.some(u=>u.atoms.some(i=>ids.includes(i)))){
    // A molecular name becomes stale when brackets are introduced and an
    // SRU name becomes stale when brackets, membership or end groups change.
    const names=t.gen.src.polymer&&ids.length?polymerPair(doc,ids):null;
    const state=!ids.length?'gone':names?.[t.gen.lang]===t.text?null:'changed';
    c.map.set(k,state);return state;
  }
  if (!ids.length) r = 'gone';
  else {
    const v = look(doc, ids);
    const src = t.gen.src;
    if ((src.solvate ?? null) !== nameSolvateDeclaration(doc, ids)) r = 'changed';
    if ((src.declaration ?? null) !== declarationSignature(doc, ids)) r = 'changed';
    if (!asTracked(v, src)) {
      const same = sameMolecule(v, src);
      if (same != null ? !same : v.key !== src.key || (!!src.geo && v.geo !== src.geo)) r = 'changed';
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
    if (!r && oldIumHydroName(doc, t, ids, v)) r = 'rules';
    if (!r && oldThioneName(doc,t,ids)) r='rules';
    if (!r && halideCountCandidate(t) && RDK.rdkitReady() &&
        formerHalideCaption(nameInputForAtoms(doc,ids).input,t.gen.lang,t.text))r='rules';
    if (!r && formerSilylCaption(doc,t,ids)) r='rules';
    if (!r && groupSiteCandidate(t,doc) && RDK.rdkitReady() &&
        formerSiteCaption(nameInputForAtoms(doc,ids).input,t.gen.lang,t.text))r='rules';
    if (!r && acylSiteCandidate(t,doc) && RDK.rdkitReady() &&
        formerAcylCaption(nameInputForAtoms(doc,ids).input,t.gen.lang,t.text))r='rules';
    if (!r && connectionIssue(doc,t,ids)) r='rules';
    if(!r&&changedRingCandidate(t)&&RDK.rdkitReady()){
      const {input}=nameInputForAtoms(doc,ids),current=input&&nameStructure(input,t.gen.lang);
      if(current?.ok&&current.name!==t.text)r='rules';
    }
  }
  c.map.set(k, r);
  return r;
}
