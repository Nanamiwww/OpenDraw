// "My templates": structures the user saved from the canvas, kept in the
// WebView's local storage next to the other settings.

import { isElement, MAX_ISO } from './elements.js';
import { recordSolvate, conflictingSolvateRecord } from './solvate.js';
import { declaredScopes } from './record-declarations.js';
import { touchesPtGeometry } from './pt-geometry.js';
import { median } from './util.js';
import { BOND_STEREO } from './model.js';

const KEY = 'ss.userTemplates';
const MAX = 200;
const templateLimit = '每个模板最多可含 2,000 个原子和 4,000 条键。要保留完整结构，请保存为原生文档。';
const templateStereo = '模板不能保留相对或混合立体分组。请复制为片段，或保存为原生文档。';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e4 ? v : null);

// rebuild a stored template from known fields only
function clean(t) {
  if (!t || typeof t !== 'object' || !Array.isArray(t.atoms) || !Array.isArray(t.bonds)) return null;
  if (t.atoms.length > 2000 || t.bonds.length > 4000 || t.atoms.some(a => a?.mdlRelative)) return null;
  const atoms = [];
  for (const a of t.atoms) {
    const x = num(a?.x), y = num(a?.y);
    if (x == null || y == null) return null;
    const o = { el: isElement(a.el) ? a.el : 'C', x, y };
    if (Number.isInteger(a.charge) && a.charge && Math.abs(a.charge) <= 8) o.charge = a.charge;
    if (Number.isInteger(a.iso) && a.iso > 0 && a.iso <= MAX_ISO) o.iso = a.iso;
    if (a.rad === 1 || a.rad === 2) o.rad = a.rad;
    if (Number.isInteger(a.hc) && a.hc >= 0 && a.hc <= 12) o.hc = a.hc;
    if (typeof a.label === 'string' && a.label) o.label = a.label.slice(0, 200);
    if (a.cshow === true) o.cshow = true;
    atoms.push(o);
  }
  if (!atoms.length) return null;
  const bonds = [];
  for (const b of t.bonds) {
    if (!Number.isInteger(b?.a) || !Number.isInteger(b?.b) || b.a === b.b || !atoms[b.a] || !atoms[b.b]) continue;
    const o = { a: b.a, b: b.b, order: [1, 2, 3, 9].includes(b.order) ? b.order : 1 };
    if (BOND_STEREO.includes(b.stereo) && b.stereo) o.stereo = b.stereo;
    if (['center', 'left', 'right'].includes(b.dbl)) o.dbl = b.dbl;
    bonds.push(o);
  }
  const attach = Number.isInteger(t.attach) && atoms[t.attach] ? t.attach : 0;
  const ab = Array.isArray(t.attachBond) && t.attachBond.length === 2 && t.attachBond.every((i) => Number.isInteger(i) && atoms[i]) && t.attachBond[0] !== t.attachBond[1] ? t.attachBond : null;
  const out = {
    id: typeof t.id === 'string' ? t.id.slice(0, 40) : 'u' + Math.random().toString(36).slice(2, 10),
    name: (typeof t.name === 'string' && t.name.trim() ? t.name.trim() : '我的模板').slice(0, 80),
    atoms, bonds, attach, attachBond: ab || fusionBond(atoms, bonds, attach), user: true,
    t: Number.isFinite(t.t) ? t.t : 0,
  };
  if (!out.attachBond) out.fuse = false; // a lone atom cannot be fused onto a bond
  return out;
}

export function loadUserTemplates() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(a) ? a.map(clean).filter(Boolean) : [];
  } catch { return []; }
}

function store(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX).map(({ _thumb, ...t }) => t))); return true; } catch { return false; }
}

export function addUserTemplate(tpl) {
  if (tpl?.atoms?.length > 2000 || tpl?.bonds?.length > 4000) throw new Error(templateLimit);
  if (tpl?.atoms?.some(a => a?.mdlRelative)) throw new Error(templateStereo);
  const list = loadUserTemplates();
  if (list.length >= MAX) throw new Error(`最多保存 ${MAX} 个模板，请先删除一些`);
  const t = clean({ ...tpl, id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: Date.now() });
  if (!t) return null;
  list.unshift(t);
  return store(list) ? t : null;
}

export function removeUserTemplate(id) {
  const list = loadUserTemplates();
  const i = list.findIndex((t) => t.id === id);
  if (i < 0) return null;
  const [gone] = list.splice(i, 1);
  store(list);
  return { tpl: gone, index: i };
}

export function restoreUserTemplate(tpl, index) {
  const list = loadUserTemplates();
  list.splice(Math.min(index, list.length), 0, tpl);
  store(list);
}

// Template from atoms of the drawing: coordinates in bond lengths around the
// centroid (y down, as drawn), attachment atom = index of `attachId`.
export function templateFromAtoms(doc, atomIds, attachId, name) {
  const ids = [...atomIds].filter((id) => doc.atoms.has(id));
  const idx = new Map(ids.map((id, i) => [id, i]));
  const set = new Set(ids);
  const bonds = doc.bondsWithin(set);
  if (ids.length > 2000 || bonds.length > 4000) throw new Error(templateLimit);
  if (ids.some(id => doc.atoms.get(id).mdlRelative)) throw new Error(templateStereo);
  if (ids.some(id => {
    const ck=doc.checks.get(doc.atoms.get(id).chk);
    return ck?.items.some(i=>!i.retained && (!ck.done || i.kind==='stereo-groups'));
  })) throw new Error('所选结构含待核对或未保留的导入信息。请先查看导入检查，再保存模板。');
  if (touchesPtGeometry(doc,ids) || declaredScopes(doc,ids).length || conflictingSolvateRecord(doc,ids) ||
      ids.some(id=>recordSolvate(doc.records.get(doc.atoms.get(id).rec))))
    throw new Error('模板不能保留所选结构的记录声明。请使用原生文档。');
  const ls = bonds.map((b) => { const p = doc.atoms.get(b.a), q = doc.atoms.get(b.b); return Math.hypot(p.x - q.x, p.y - q.y); }).filter((l) => l > 1e-6);
  const bl = ls.length ? median(ls) : doc.style.bondLength;
  let cx = 0, cy = 0;
  for (const id of ids) { const a = doc.atoms.get(id); cx += a.x; cy += a.y; }
  cx /= ids.length; cy /= ids.length;
  const atoms = ids.map((id) => {
    const a = doc.atoms.get(id);
    const o = { el: a.el, x: +((a.x - cx) / bl).toFixed(4), y: +((a.y - cy) / bl).toFixed(4) };
    if (a.charge) o.charge = a.charge;
    if (a.iso) o.iso = a.iso;
    if (a.rad) o.rad = a.rad;
    if (a.hc != null) o.hc = a.hc;
    if (a.label) o.label = a.label;
    if (a.cshow) o.cshow = true;
    return o;
  });
  const tb = bonds.map((b) => {
    const o = { a: idx.get(b.a), b: idx.get(b.b), order: b.order };
    if (b.stereo) o.stereo = b.stereo;
    if (b.dbl && b.dbl !== 'auto') o.dbl = b.dbl;
    return o;
  });
  const attach = idx.has(attachId) ? idx.get(attachId) : 0;
  return { name, atoms, bonds: tb, attach, attachBond: fusionBond(atoms, tb, attach) };
}

// Default attachment atom for a selection: an atom that was bonded to the
// rest of the drawing, else a terminal carbon, else the first atom.
export function defaultAttach(doc, atomIds) {
  const set = new Set(atomIds);
  for (const id of set) if (doc.neighbors(id).some((n) => !set.has(n.atom.id))) return id;
  for (const id of set) {
    const a = doc.atoms.get(id);
    if (a && a.el === 'C' && !a.label && doc.neighbors(id).filter((n) => set.has(n.atom.id)).length === 1) return id;
  }
  return [...set][0];
}

// Bond used when the template is clicked onto a bond (ring fusion): a ring
// edge between two CH carbons near the attachment atom (as for the built-in
// templates, see tools/gen_templates.mjs).
export function fusionBond(atoms, bonds, root = 0) {
  if (!bonds.length) return null;
  const nb = atoms.map(() => []);
  bonds.forEach((b) => { nb[b.a].push(b.b); nb[b.b].push(b.a); });
  const connectedWithout = (x, y) => {
    const seen = new Set([x]); const st = [x];
    while (st.length) {
      const u = st.pop();
      for (const w of nb[u]) {
        if ((u === x && w === y) || (u === y && w === x)) continue;
        if (w === y) return true;
        if (!seen.has(w)) { seen.add(w); st.push(w); }
      }
    }
    return false;
  };
  const dist = new Array(atoms.length).fill(Infinity);
  dist[root] = 0;
  const q = [root];
  while (q.length) { const u = q.shift(); for (const w of nb[u]) if (dist[w] === Infinity) { dist[w] = dist[u] + 1; q.push(w); } }
  let best = null, bestS = -Infinity;
  for (const b of bonds) {
    if (!connectedWithout(b.a, b.b)) continue;
    let s = 0;
    if (nb[b.a].length === 2 && nb[b.b].length === 2) s += 4;
    if (atoms[b.a].el === 'C' && atoms[b.b].el === 'C' && !atoms[b.a].label && !atoms[b.b].label) s += 2;
    if (b.a === root || b.b === root) s += 1;
    s -= 0.1 * Math.min(dist[b.a], dist[b.b]);
    if (s > bestS) { bestS = s; best = dist[b.a] <= dist[b.b] ? [b.a, b.b] : [b.b, b.a]; }
  }
  if (best) return best;
  const nbr = nb[root][0];
  return nbr != null ? [root, nbr] : [bonds[0].a, bonds[0].b];
}
