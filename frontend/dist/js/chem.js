import { tr } from './locale-core.js';
// Chemistry on the drawing: implicit hydrogens, valence checks, rings,
// formulae, masses and elemental analysis.

import { ELEMENTS, isotopeMass } from './elements.js';
import { bondValenceAt, bondValenceSums, isNeutralBoronAdductBond } from './bond-valence.js';
import { escapeHtml } from './util.js';
import { valenceList, formulaKey } from './smiles.js';
import { abbrOf, abbrComposition, abbreviationAnchorCharge, parseLabel, formulaComposition, splitCharge } from './abbrev.js';
import { endPlace } from './label-ends.js';
import {keptElements,queryAt} from './cdx-details.js';
import {recordDeclaration} from './record-declarations.js';

const cache = new WeakMap();
export const unlocatedAnchorReason = '此标签没有明确的连接原子，无法定位指定的原子属性；请画出对应原子。';

// What an atom stands for chemically.
export function atomKind(a) {
  if (!a.label) return { kind: 'element' };
  const ab = abbrOf(a);
  if (ab) return { kind: 'abbr', abbr: ab };
  const p = parseLabel(a.label);
  if (p && p.kind === 'formula') return { kind: 'formula', counts: p.counts, charge: p.charge || 0 };
  return { kind: 'generic' };
}

// hydrogens on a later atom of a group, when bonds of the page take `more` of its
// valence; null when it has not as much, Infinity for a metal
function innerHydrogens(abbr, i, more = 0) {
  const a = abbr.mol.atoms[i], used = more + abbr.mol.bonds.reduce((s, b) => s + (b.a === i || b.b === i ? b.order : 0), 0);
  if (a.hcount != null) return a.hcount < more ? null : a.hcount - more;
  const valence = valenceList(a.el, a.charge || 0), full = valence?.find((x) => x >= used);
  return !valence?.length ? Infinity : full != null ? full - used : more ? null : 0;
}

// the hydrogens of a group as it stands on the page
function groupHydrogens(abbr, rec) {
  let n = (abbr.comp.counts.H || 0) - abbr.attachedRootH + rec.h;
  if (rec.inner) for (const [i, more] of rec.inner) { const h = innerHydrogens(abbr, i); if (Number.isFinite(h)) n += (innerHydrogens(abbr, i, more) || 0) - h; }
  return n;
}
// those that the text of a condensed label gives it; null for a name such as Gly
const saidCache = new WeakMap();
function saidHydrogens(abbr, label) {
  if (saidCache.has(abbr)) return saidCache.get(abbr);
  const text = formulaComposition(splitCharge(label).body), { counts } = abbr.comp, same = text && [...new Set([...Object.keys(text), ...Object.keys(counts)])].every((el) => el === 'H' || text[el] === counts[el]);
  const n = same ? text.H || 0 : null;
  saidCache.set(abbr, n);
  return n;
}

export function analyze(doc) {
  const c = cache.get(doc);
  if (c && c.version === doc.version) return c;
  if (c && doc.chemVersion != null && c.chemVersion === doc.chemVersion) {
    const rings = { ...c.rings, list: c.rings.list.map(ring => ({ ...ring, center: ringCenter(doc, ring.atoms) })) };
    const res = { ...c, rings, version: doc.version };
    cache.set(doc, res);
    return res;
  }
  const info = analyzeSites(doc);
  const rings = perceiveRings(doc);
  const res = { version: doc.version, chemVersion: doc.chemVersion, info, rings };
  cache.set(doc, res);
  return res;
}

// For a projected edit, inspect only the affected atoms against their
// current neighbours. This performs no ring search or document caching.
export function analyzeSites(doc, atoms = doc.atoms.values()) {
  const info = new Map();
  for (const a of atoms) {
    let sum = 0;
    let inner = null; // what bonds to later atoms of a label's definition take from each
    for (const bid of doc.bondIdsOf(a.id)) {
      const b = doc.bonds.get(bid), order = bondValenceAt(b, a.id), place = b.ends ? endPlace(b, a) : 0;
      if (place) { inner ||= new Map(); inner.set(place, (inner.get(place) || 0) + order); } else sum += order;
    }
    const k = atomKind(a);
    const rec = { bondSum: sum, kind: k.kind, h: 0, err: false, warn: null }, links = k.abbr?.coords?.links;
    let root = a;
    if (k.kind === 'abbr') {
      abbrComposition(k.abbr);
      const template = k.abbr.mol.atoms[0];
      root = rec.anchor = { el: template.el, iso: a.iso || template.iso || 0, rad: a.rad || 0,
        charge: abbreviationAnchorCharge(doc, a, k.abbr, template.charge), hc: a.hc ?? (template.bracket ? template.hcount || 0 : null) };
      sum += k.abbr.rootBondSum;
      if (links ? doc.degree(a.id) > links.length : rec.bondSum > 1 && !(k.abbr.key === 'PPh3' && rec.bondSum === 2 && doc.degree(a.id) === 1)) rec.warn = '缩写基团连接了多个键';
      if (inner) { rec.inner = inner; for (const [i, more] of inner) if (innerHydrogens(k.abbr, i, more) == null) rec.err = true; }
    }
    if (k.kind === 'element' || rec.anchor) {
      // A neutral Lewis borane with one incoming lone-pair donor is tetrahedral.
      // Its three ordinary bonds (including H) accompany the donor bond.
      const borane = root.el==='B' && doc.bondIdsOf(a.id).filter(id=>{
        const b=doc.bonds.get(id);
        if (b.order !== 9 || b.b !== a.id) return false;
        let donor = doc.atoms.get(b.a);
        const abbr = abbrOf(donor);
        if (abbr) {
          abbrComposition(abbr);
          const anchor = abbr.mol?.atoms[0];
          if (anchor) donor = {...donor, el:anchor.el, charge:abbreviationAnchorCharge(doc, donor, abbr, anchor.charge)};
        }
        return isNeutralBoronAdductBond(b,donor,root);
      }).length===1;
      const vl = borane ? [4] : valenceList(root.el, root.charge || 0);
      if (vl && !vl.length) rec.err = true;
      const rad = root.rad === 1 ? 1 : root.rad === 2 ? 2 : 0;
      if (root.hc != null) {
        rec.h = root.hc;
        if (vl && vl.length && sum + root.hc + rad > Math.max(...vl)) rec.err = true;
      } else if (vl && vl.length) {
        let h = null;
        for (const v of vl) if (v >= sum + rad) { h = v - sum - rad; break; }
        if (h == null) { rec.err = true; h = 0; }
        rec.h = h;
      } else {
        rec.h = 0; // metals etc.: no implicit hydrogens
      }
    } else if (a.iso || a.rad || a.hc != null || (k.kind === 'generic' && a.charge && !keptElements(a))) {
      rec.unlocated = true;
      rec.warn = unlocatedAnchorReason;
    } else if (k.kind === 'generic') {
      rec.warn = '未定义的基团';
    }
    // CH2CH2O that has lost what hung on its oxygen no longer says what is there
    if (links && a.hc == null && !a.rad) {
      const said = saidHydrogens(k.abbr, a.label);
      if (said != null && said !== groupHydrogens(k.abbr, rec)) rec.err = true;
    }
    info.set(a.id, rec);
  }
  return info;
}

// A double bond of unknown cis / trans (stereo 'either') is drawn crossed,
// except where cis / trans cannot be told apart in the drawing anyway:
//   'small': in a ring of fewer than 8 atoms (also a chelate ring through a
//            metal), where it can only be cis;
//   'conj':  in a conjugated ring of 8 or more atoms (porphyrins,
//            phthalocyanines, annulenes, cyclooctatetraene: RDKit marks their
//            unspecified ring bonds as unknown), drawn as usual.
// Only the drawing: the bond stays "unknown" in the model, in MOL files and in
// SMILES / InChI ('' : drawn crossed).
export function eitherPlainReason(doc, b, an = analyze(doc)) {
  const rs = an.rings?.byBond?.get(b.id);
  if (!rs || !rs.length) return '';
  let ring = null;
  for (const i of rs) { const r = an.rings.list[i]; if (!ring || r.size < ring.size) ring = r; }
  if (!ring) return '';
  if (ring.size < 8) return 'small';
  const conj = ring.atoms.every((id) => {
    const a = doc.atoms.get(id);
    if (!a) return false;
    const nb = doc.neighbors(id);
    if (nb.some(({ bond }) => bond.order === 2 || bond.order === 3)) return true;
    if (a.charge || a.rad) return true; // carbanion, cation, radical: part of the π system
    // an atom carrying the conjugation with a lone pair: pyrrole NH, furan O…
    const lp = ['N', 'O', 'S', 'Se', 'P'].includes(a.el);
    return lp && nb.length <= (a.el === 'N' || a.el === 'P' ? 3 : 2);
  });
  return conj ? 'conj' : '';
}
export const eitherDrawnPlain = (doc, b, an) => !!eitherPlainReason(doc, b, an);

// Rings: for every bond, the smallest ring through it (BFS). Collected rings
// are then indexed per bond so fused bonds know all their rings.
export function perceiveRings(doc) {
  const list = [];
  const keySet = new Map();
  const adj = doc.adjacency();
  for (const b of doc.bonds.values()) {
    const path = shortestPath(doc, adj, b.b, b.a, b.id, 40);
    if (!path) continue;
    const key = [...path].sort((x, y) => x - y).join(',');
    if (keySet.has(key)) continue;
    keySet.set(key, list.length);
    list.push(path);
  }
  const rings = list.map((atoms) => {
    const bonds = [];
    for (let i = 0; i < atoms.length; i++) {
      const bd = doc.bondBetween(atoms[i], atoms[(i + 1) % atoms.length]);
      if (bd) bonds.push(bd.id);
    }
    return { atoms, bonds, size: atoms.length, center: ringCenter(doc, atoms) };
  });
  const byBond = new Map();
  rings.forEach((r, i) => {
    for (const bid of r.bonds) {
      if (!byBond.has(bid)) byBond.set(bid, []);
      byBond.get(bid).push(i);
    }
  });
  const byAtom = new Map();
  rings.forEach((r, i) => { for (const a of r.atoms) { if (!byAtom.has(a)) byAtom.set(a, []); byAtom.get(a).push(i); } });
  return { list: rings, byBond, byAtom };
}

function ringCenter(doc, atoms) {
  let x = 0, y = 0;
  for (const id of atoms) {
    const a = doc.atoms.get(id); x += a.x; y += a.y;
  }
  return { x: x / atoms.length, y: y / atoms.length };
}

function shortestPath(doc, adj, from, to, skipBond, maxLen) {
  // BFS from `from` to `to` avoiding `skipBond`; returns atom path [to ... from]
  const prev = new Map([[from, null]]);
  let frontier = [from];
  let depth = 0;
  while (frontier.length && depth < maxLen) {
    const next = [];
    for (const u of frontier) {
      for (const bid of adj.get(u) || []) {
        if (bid === skipBond) continue;
        const b = doc.bonds.get(bid);
        const w = b.a === u ? b.b : b.a;
        if (prev.has(w)) continue;
        prev.set(w, u);
        if (w === to) {
          const path = [];
          let x = w;
          while (x != null) { path.push(x); x = prev.get(x); }
          return path;
        }
        next.push(w);
      }
    }
    frontier = next;
    depth++;
  }
  return null;
}

export function implicitH(doc, aid) {
  const r = analyze(doc).info.get(aid);
  return r ? r.h : 0;
}

// ------------------------------------------------------------------
// Composition of a set of atoms (one fragment or a selection).
export function composition(doc, atomIds, {repeat=false}={}) {
  let variable=false;
  if(!repeat&&doc.repeatUnits?.length){
    atomIds=new Set(atomIds);
    variable=doc.repeatUnits.some(u=>u.atoms.some(i=>atomIds.has(i)));
  }
  const an = analyze(doc);
  const counts = {};
  const isoMass = []; // extra exact-mass corrections for isotopes
  const isoMissing = []; // isotopes with no mass in the table (e.g. "500C"): masses not computed
  let charge = 0;
  const unknown = [];
  let abbrevCount = 0;
  let dbeAdjustment = 0;
  const add = (el, n) => {
    if (!n) return;
    counts[el] = (counts[el] || 0) + n;
    if (!counts[el]) delete counts[el];
  };
  const addAtom = (a) => {
    const el = formulaKey(a);
    add(el, 1);
    if (el === a.el) {
      if (a.iso && ELEMENTS[a.el]) {
        // (the mass number is no stand-in for an exact mass: without the
        // isotope's mass nothing mass-based is computed)
        const m = isotopeMass(a.el, a.iso);
        if (m == null) isoMissing.push(`${a.iso}${a.el}`);
        else isoMass.push({ el: a.el, iso: a.iso, mono: m - ELEMENTS[a.el].mono, avg: m - ELEMENTS[a.el].avg });
      }
    }
  };
  for (const id of atomIds) {
    const a = doc.atoms.get(id);
    if (!a) continue;
    const rec = an.info.get(id);
    if (rec.unlocated||queryAt(doc,id)) { unknown.push(a.label || '?'); continue; }
    if (rec.kind === 'element') {
      if (dbeAdjustment !== null) {
        const normal = DBE_VALENCE[a.el];
        if (!normal || a.charge || a.rad || rec.err || doc.bondIdsOf(id).some(i => doc.bonds.get(i).order === 9)) dbeAdjustment = null;
        else dbeAdjustment += (rec.bondSum + rec.h - normal) / 2;
      }
      addAtom(a);
      add('H', rec.h);
      charge += a.charge || 0;
    } else if (rec.kind === 'abbr') {
      const abbr = atomKind(a).abbr, c = abbrComposition(abbr);
      for (const [el, n] of Object.entries(c.counts)) add(el, n);
      const anchor = rec.anchor, template = abbr.mol.atoms[0];
      // The cached group formula includes its ordinary attachment atom and
      // assumes one external bond. Substitute the actual, decorated atom.
      add(formulaKey(template), -1);
      addAtom(anchor);
      // (a labelled atom further in the group: its mass)
      abbr.mol.atoms.forEach((x, i) => { if (i && x.iso) { add(formulaKey(x), -1); addAtom(x); } });
      add('H', groupHydrogens(abbr, rec) - (c.counts.H || 0));
      charge += c.charge + anchor.charge - template.charge;
      if (dbeAdjustment !== null) {
        const normal = DBE_VALENCE[anchor.el], inside = internalAbbrDBE(abbr);
        if (!normal || inside === null || anchor.charge || anchor.rad || rec.err || doc.bondIdsOf(id).some(i => doc.bonds.get(i).order === 9)) dbeAdjustment = null;
        else dbeAdjustment += inside + (abbr.rootBondSum + rec.bondSum + rec.h - normal) / 2;
      }
      abbrevCount++;
    } else if (rec.kind === 'formula') {
      const formula = atomKind(a);
      for (const [el, n] of Object.entries(formula.counts)) add(el, n);
      charge += a.charge || formula.charge;
      if (Object.keys(formula.counts).some(el => VARIABLE_VALENCE.has(el))) dbeAdjustment = null;
    } else {
      unknown.push(a.label || '?');
    }
  }
  if(variable){unknown.push('SRU');dbeAdjustment=null;}
  return { counts, charge, unknown, isoMass, isoMissing, abbrevCount, dbeAdjustment };
}

const HILL_SPECIAL = ['C', 'H', 'D', 'T'];

export function hillOrder(counts) {
  const els = Object.keys(counts).filter((e) => counts[e] > 0);
  if (counts.C) {
    const rest = els.filter((e) => !HILL_SPECIAL.includes(e)).sort();
    return HILL_SPECIAL.filter((e) => counts[e]).concat(rest);
  }
  return els.sort();
}

export function formulaParts(comp) {
  // [{el, n}] in Hill order plus charge
  return hillOrder(comp.counts).map((el) => ({ el, n: comp.counts[el] }));
}

export function formulaText(comp) {
  let s = formulaParts(comp).map(({ el, n }) => el + (n > 1 ? n : '')).join('');
  if (comp.charge) s += (Math.abs(comp.charge) > 1 ? Math.abs(comp.charge) : '') + (comp.charge > 0 ? '+' : '-');
  return s;
}

// The formula as written next to a calculated mass: labelled atoms
// (13C, 15N…) shown with their mass number after their element, e.g. C¹³CH5O2
// for [1-13C]acetic acid + H (the value is calculated for the labelled ion)
const SUPDIG = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export function siFormulaText(counts, isoMass) {
  const lab = new Map();
  for (const d of isoMass || []) if (d.el && d.iso) { const k = `${d.el}|${d.iso}`; lab.set(k, (lab.get(k) || 0) + 1); }
  if (!lab.size) return formulaText({ counts, charge: 0 });
  const rest = { ...counts };
  for (const [k, n] of lab) { const el = k.split('|')[0]; rest[el] = (rest[el] || 0) - n; }
  let out = '';
  for (const el of hillOrder(counts)) {
    if (rest[el] > 0) out += el + (rest[el] > 1 ? rest[el] : '');
    const isos = [...lab].filter(([k]) => k.split('|')[0] === el).map(([k, n]) => [+k.split('|')[1], n]).sort((x, y) => x[0] - y[0]);
    for (const [iso, n] of isos) out += String(iso).replace(/\d/g, (d) => SUPDIG[d]) + el + (n > 1 ? n : '');
  }
  return out;
}

// Formula for a reader, including isotopes with no tabulated mass.
// Keep elemental counts for mass algorithms separate from this spelling.
export function displayFormula(comp,includeCharge=true) {
  const nuclides = (comp.isoMass || []).slice();
  for (const tag of comp.isoMissing || []) {
    const m = /^(\d+)([A-Za-z]+)$/.exec(tag);
    if (m) nuclides.push({iso:+m[1],el:m[2]});
  }
  let f=siFormulaText(comp.counts,nuclides);
  // Table 9-2. The brackets identify labelled sites without implying
  // that the entire sample consists of the indicated isotopologue.
  if (comp.specific) f=f.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+[A-Z][a-z]?\d*|[DT](?![a-z])\d*/gu,
    term=>'['+term.replace(/^D/,'²H').replace(/^T/,'³H')+']');
  if(includeCharge&&comp.charge)f+=(Math.abs(comp.charge)>1?Math.abs(comp.charge):'')+(comp.charge>0?'+':'-');
  return f;
}

export function formulaHtml(comp) {
  if (comp.unknown?.length) return tr('分子式不完整');
  let s = displayFormula(comp,false).split(/(\d+)/).map((s,i)=>i%2?'<sub>'+s+'</sub>':escapeHtml(s)).join('');
  if (comp.charge) s += `<sup>${Math.abs(comp.charge) > 1 ? Math.abs(comp.charge) : ''}${comp.charge > 0 ? '+' : '−'}</sup>`;
  return s;
}

const SPECIAL_MASS = {
  D: { avg: 2.014102, mono: 2.01410177785 },
  T: { avg: 3.016049, mono: 3.0160492777 },
};

export function masses(comp) {
  if (comp.unknown?.length || comp.isoMissing?.length) return { mw: NaN, exact: NaN };
  let avg = 0, mono = 0;
  for (const [el, n] of Object.entries(comp.counts)) {
    const e = SPECIAL_MASS[el] || ELEMENTS[el];
    if (!e) continue;
    avg += e.avg * n;
    mono += e.mono * n;
  }
  for (const d of comp.isoMass || []) { mono += d.mono; avg += d.avg; }
  return { mw: avg, exact: mono };
}

// Monoisotopic m/z for a charged species (electron mass correction)
export function mzOf(comp) {
  const { exact } = masses(comp);
  const z = comp.charge || 0;
  if (!z) return null;
  return (exact - z * 0.000548579909) / Math.abs(z);
}

// ---- elemental analysis and HRMS values

export const ELECTRON_MASS = 0.000548579909;

// Degree of unsaturation (rings + π bonds) from the formula; null when an
// element has no usual valence here (metals) or a group is unknown
const DBE_VALENCE = { C: 4, Si: 4, Ge: 4, Sn: 4, N: 3, P: 3, As: 3, B: 3, H: 1, D: 1, T: 1, F: 1, Cl: 1, Br: 1, I: 1, O: 2, S: 2, Se: 2, Te: 2 };
const VARIABLE_VALENCE = new Set(['P','As','S','Se','Te','Cl','Br','I','Sn','Ge']);
// The part away from an abbreviation's attachment site is constant.
const internalDBE = new WeakMap();
function internalAbbrDBE(abbr) {
  if (internalDBE.has(abbr)) return internalDBE.get(abbr);
  const sums = bondValenceSums(abbr.mol);
  let value = 0;
  for (let i = 1; i < abbr.mol.atoms.length; i++) {
    const a = abbr.mol.atoms[i], normal = DBE_VALENCE[a.el];
    if (!normal || a.charge || a.rad) { value = null; break; }
    value += (sums[i] + a.h - normal) / 2;
  }
  internalDBE.set(abbr,value);
  return value;
}
export function unsaturation(comp) {
  if (comp.unknown?.length || comp.charge || comp.dbeAdjustment === null) return null;
  let d = 1 + (comp.dbeAdjustment || 0);
  for (const [el, n] of Object.entries(comp.counts)) {
    const v = DBE_VALENCE[el];
    if (v == null) return null;
    d += n * (v - 2) / 2;
  }
  return Number.isInteger(d) && d >= 0 ? d : null;
}

// Calculated monoisotopic m/z of the usual ESI ions of a neutral molecule
// (electron mass counted); a charged one: its own ion only. Labels as in a
// paper ([M + H]+); formula: the ion's, in Hill order, without its charge.
const ADDUCTS = [
  { label: '[M + H]+', add: { H: 1 }, z: 1 },
  { label: '[M + Na]+', add: { Na: 1 }, z: 1 },
  { label: '[M + K]+', add: { K: 1 }, z: 1 },
  { label: '[M + NH4]+', add: { N: 1, H: 4 }, z: 1 },
  { label: '[M − H]−', add: { H: -1 }, z: -1 },
];
// A formula-level candidate, not a prediction of the ionization site.
// Preserve isotope labels where possible. An explicit 1H can supply a
// proton, but losing D or T would describe a different ion.
export function protonLoss(ordinary,protium,count) {
  if (![ordinary,protium,count].every(n=>Number.isSafeInteger(n)&&n>=0) || ordinary+protium<count)return null;
  const h=Math.min(ordinary,count);
  return {ordinary:h,protium:count-h};
}
export function hrmsIons(comp) {
  if (comp.unknown?.length || comp.isoMissing?.length || !Object.keys(comp.counts).length) return [];
  const ion = (counts, z, label, isoMass = comp.isoMass) => {
    const c = { ...comp, counts, charge: z, isoMass };
    return { label, z, formula: siFormulaText(counts, isoMass), mz: (masses(c).exact - z * ELECTRON_MASS) / Math.abs(z) };
  };
  if (comp.charge) {
    const z = comp.charge, n = Math.abs(z);
    return [ion({ ...comp.counts }, z, `[M]${n > 1 ? n : ''}${z > 0 ? '+' : '−'}`)];
  }
  const out = [];
  for (const a of ADDUCTS) {
    const counts = { ...comp.counts };
    let ok = true;
    for (const [el, n] of Object.entries(a.add)) { counts[el] = (counts[el] || 0) + n; if (counts[el] < 0) ok = false; if (!counts[el]) delete counts[el]; }
    if (!ok || !Object.keys(counts).length) continue;
    let isotopes = comp.isoMass || [];
    if (a.add.H<0) {
      const labelled=isotopes.filter(x=>x.el==='H');
      const loss=protonLoss((comp.counts.H||0)-labelled.length,labelled.filter(x=>x.iso===1).length,-a.add.H);
      if(!loss)continue;
      let remaining=loss.protium;
      if(remaining)isotopes=isotopes.filter(x=>{
        if(!remaining||x.el!=='H'||x.iso!==1)return true;
        remaining--;return false;
      });
    }
    out.push(ion(counts, a.z, a.label, isotopes));
  }
  return out;
}
// "HRMS (ESI) m/z: [M + H]+ Calcd for C9H9O4 181.0495; Found" (ACS style; the
// found value is the author's)
export const hrmsText = (ion, source='ESI') => `HRMS${source?' ('+source+')':''} m/z: ${ion.label} Calcd for ${ion.formula} ${ion.mz.toFixed(4)}; Found`;
// "Anal. Calcd for C9H8O4: C, 60.00; H, 4.48. Found:" (C, H, N, S as reported)
// (an ion on its own is not analysed: drawn with its counter-ion the total
// is neutral)
export function eaText(comp, ea) {
  const pick = ['C', 'H', 'D', 'T', 'N', 'S'].map((el) => ea.find((e) => e.el === el)).filter(Boolean);
  if (!pick.length || comp.charge) return '';
  return `Anal. Calcd for ${siFormulaText(comp.counts, comp.isoMass)}: ${pick.map((e) => `${e.el}, ${e.pct.toFixed(2)}`).join('; ')}. Found:`;
}

export function elementalAnalysis(comp) {
  const { mw } = masses(comp);
  if (!(mw > 0)) return [];
  // labelled atoms (13C, 15N…) contribute their isotope mass to their element
  const extra = {};
  for (const d of comp.isoMass || []) if (d.el) extra[d.el] = (extra[d.el] || 0) + d.avg;
  return hillOrder(comp.counts).map((el) => {
    const e = SPECIAL_MASS[el] || ELEMENTS[el];
    return { el, pct: ((e ? e.avg * comp.counts[el] : 0) + (extra[el] || 0)) * 100 / mw };
  });
}

export function mergeCompositions(list) {
  const out = { counts: {}, charge: 0, unknown: [], isoMass: [], isoMissing: [], abbrevCount: 0, dbeAdjustment: 0 };
  for (const c of list) {
    for (const [el, n] of Object.entries(c.counts)) out.counts[el] = (out.counts[el] || 0) + n;
    out.charge += c.charge;
    out.unknown.push(...c.unknown);
    out.isoMass.push(...(c.isoMass || []));
    out.isoMissing.push(...(c.isoMissing || []));
    out.abbrevCount += c.abbrevCount || 0;
    if (out.dbeAdjustment !== null) out.dbeAdjustment = c.dbeAdjustment === null ? null : out.dbeAdjustment + (c.dbeAdjustment || 0);
  }
  return out;
}

// Summary for a set of atoms: per-fragment formulae + totals
export function summarize(doc, atomIds = null) {
  const ids = atomIds ? [...atomIds] : [...doc.atoms.keys()];
  if (!ids.length) return null;
  const frags = doc.fragments(ids).sort((p, q) => {
    const a = doc.atomBox(p), b = doc.atomBox(q);
    return a.x1 - b.x1 || a.y1 - b.y1;
  });
  const comps = frags.map((f) => composition(doc, f));
  const total = mergeCompositions(comps);
  if (frags.length===1 && (total.isoMass.length||total.isoMissing.length||total.counts.D||total.counts.T)) {
    const rec=doc.atoms.get(ids[0])?.rec;
    if(rec&&ids.every(id=>doc.atoms.get(id)?.rec===rec)&&recordDeclaration(doc.records?.get(rec))?.field==='OPENDRAW_ISOTOPE_LABEL')
      total.specific=comps[0].specific=true;
  }
  const an = analyze(doc);
  const errors = ids.filter((id) => an.info.get(id)?.err);
  return { frags, comps, total, masses: masses(total), ea: elementalAnalysis(total), errors };
}

export { formulaComposition };
