import { tr } from './locale-core.js';
// Nicknames the user defines: a short label standing for a drawn group. The
// library is kept on this computer; a drawing that uses one carries the
// definition on the atom itself (see cleanNick), so it opens the same anywhere.
import { cleanNick, parseLabel, resolveAbbr, nickAbbr, abbrComposition, NICK_STEREO } from './abbrev.js';
import { Doc } from './model.js';
import { applyLabel, identifiers, completeGraph } from './io.js';
import { rdkitReady } from './rdkit.js';
import { viewIndex } from './perspective.js';
import { forgetEnds } from './label-ends.js';

const KEY = 'ss.nicknames';
const MAX_NICKNAMES = 500;
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N}()*+′'.,-]{0,29}$/u;
export const nickText = (s) => String(s ?? '').trim().replace(/\s+/g, '').replace(/[−–]/g, '-');

let cache = null;
export function loadNicknames() {
  if (cache) return cache;
  let list = [];
  try { list = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { /* none, or no storage (tests, MCP) */ }
  cache = [];
  for (const it of Array.isArray(list) ? list : []) {
    const name = nickText(it?.name), def = cleanNick(it?.def);
    if (def && !nameProblem(name) && !cache.some((x) => x.name === name)) cache.push({ name, def });
    if (cache.length >= MAX_NICKNAMES) break;
  }
  return cache;
}
function store(list) {
  localStorage.setItem(KEY, JSON.stringify(list));
  cache = list;
}

// why a name cannot be used, or ''
export function nameProblem(name) {
  if (!NAME_RE.test(name)) return tr('缩写名须以字母或数字开头，最多 30 个字符，不含空格');
  if (resolveAbbr(name)) return tr('“{0}”是内置缩写', name);
  const p = parseLabel(name);
  if (p?.kind === 'element') return tr('“{0}”是元素或简单氢化物的写法', name);
  return '';
}

export function saveNickname(name, def, replace = false) {
  name = nickText(name);
  const problem = nameProblem(name), clean = cleanNick(def);
  if (problem) throw new Error(problem);
  if (!clean) throw new Error(tr('这个结构不能用作缩写'));
  const list = loadNicknames().slice(), at = list.findIndex((x) => x.name === name);
  if (at >= 0 && !replace) throw new Error(tr('已有同名缩写“{0}”', name));
  if (at < 0 && list.length >= MAX_NICKNAMES) throw new Error(tr('最多保存 {0} 个自定义缩写', MAX_NICKNAMES));
  if (at >= 0) list[at] = { name, def: clean }; else list.push({ name, def: clean });
  list.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  try { store(list); } catch { throw new Error(tr('无法保存到本机，请检查浏览器存储空间')); }
  return name;
}
export function removeNickname(name) {
  const list = loadNicknames(), next = list.filter((x) => x.name !== name);
  if (next.length === list.length) return null;
  store(next);
  return list.find((x) => x.name === name);
}

// The definition a typed label refers to. A drawing that already uses the
// name keeps its own meaning, also when the library says something else (but a
// CO within an imported chain says nothing of one at the end of a bond).
export function findNickname(doc, text) {
  const name = nickText(text);
  if (!name) return null;
  for (const a of doc.atoms.values()) if (a.nick && !a.nick.links && a.label === name) return { name, def: a.nick };
  return loadNicknames().find((x) => x.name === name) || null;
}

// Composition of a definition as an attached group, for the list
export function nickComposition(name, def) { return abbrComposition(nickAbbr(name, def)).counts; }

// Build a definition from a drawn structure. `attach` is the atom the rest of
// the molecule bonds to, `parent` the neighbour left out (or null: the group
// points away from its own centre).
export function nicknameFromAtoms(doc, atomIds, attach, parent = null, {probeBuiltIn = false} = {}) {
  const ids = [attach, ...[...atomIds].filter((id) => id !== attach && id !== parent)];
  const atoms = ids.map((id) => doc.atoms.get(id));
  if (atoms.some((a) => !a)) throw new Error(tr('请选择完整的结构'));
  if (atoms.length > 200) throw new Error(tr('自定义缩写最多 200 个原子'));
  if (atoms.some((a) => a.label)) throw new Error(tr('请先展开结构中的缩写或去掉未定义基团'));
  // Expanding [Si] in TBS records an explicit zero on its anchor. A library
  // probe may consider it. Only a definition with the same explicit count
  // may pass the final check, and custom nicknames still cannot carry it.
  if (atoms.some((a) => a.rad || (a.hc != null && !(probeBuiltIn && a.id === attach && a.hc === 0))))
    throw new Error(tr('自定义缩写不能含自由基或指定氢数'));
  if (atoms.some((a) => a.mdlRelative)) throw new Error(tr('含混合或相对立体标记的基团不能收起为缩写'));
  const index = new Map(ids.map((id, i) => [id, i])), bonds = [];
  for (const b of doc.bondsWithin(new Set(ids))) {
    if (b.order === 9) throw new Error(tr('自定义缩写不能含配位键'));
    const stereo = NICK_STEREO[b.order]?.includes(b.stereo) ? [b.stereo] : [];
    bonds.push([index.get(b.a), index.get(b.b), b.order, ...stereo]);
  }
  // one connected group
  const near = ids.map(() => []), seen = new Set([0]), queue = [0];
  for (const [a, b] of bonds) { near[a].push(b); near[b].push(a); }
  while (queue.length) for (const j of near[queue.pop()]) if (!seen.has(j)) { seen.add(j); queue.push(j); }
  if (seen.size !== ids.length) throw new Error(tr('请选择一个相连的基团'));
  const views = viewIndex(doc), at = ids.map((id) => views.get(id) || doc.atoms.get(id)); // (as drawn flat)
  const o = at[0], from = parent != null && (views.get(parent) || doc.atoms.get(parent));
  let dx, dy;
  if (from) { dx = o.x - from.x; dy = o.y - from.y; } else {
    const rest = at.slice(1);
    dx = rest.reduce((s, a) => s + a.x, 0) / (rest.length || 1) - o.x; dy = rest.reduce((s, a) => s + a.y, 0) / (rest.length || 1) - o.y;
  }
  const bl = doc.styleOf(atoms[0]).bondLength, l = Math.hypot(dx, dy);
  const c = l > 1e-6 ? dx / l : 1, s = l > 1e-6 ? dy / l : 0, r4 = (x) => Math.round(x * 1e4) / 1e4 + 0;
  return cleanNick({
    atoms: atoms.map((a, i) => { const x = (at[i].x - o.x) / bl, y = (at[i].y - o.y) / bl; return [a.el, a.charge || 0, a.iso || 0, r4(1 + x * c + y * s), r4(y * c - x * s)]; }),
    bonds,
  });
}

// Put a label in place of a drawn group {ids, attach, parent}: a built-in
// abbreviation, or an own one with its definition.
export function contractGroup(doc, group, text, nick = null) {
  for (const id of group.ids) if (id !== group.attach) doc.removeAtom(id);
  const a = doc.atoms.get(group.attach), bond = doc.bondBetween(group.attach, group.parent);
  if (bond?.a === group.attach && ['wedge', 'hashw'].includes(bond.stereo)) bond.stereo = ''; // migrated into a custom definition
  Object.assign(a, { el: 'C', charge: 0, iso: 0, rad: 0, hc: null, label: null });
  for (const k of ['cshow', 'lp', 'nick']) delete a[k];
  if (nick) { Object.assign(a, { label: text, nick }); forgetEnds(doc, a.id); } else applyLabel(doc, a, text, {outwards:true});
  doc.touch();
}

export function verifiedSmiles(doc, ids = null) {
  try {
    const id = identifiers(doc, ids, { lite: true });
    return id?.rdkitOk && completeGraph(id.graph) && id.smiles || null;
  } catch { return null; }
}
export const unverifiedGroup = () => new Error(rdkitReady()
  ? tr('无法核实缩写与原结构是否一致，已保留原结构。')
  : tr('化学引擎尚未就绪，请稍后重试'));

// Whether a label means the group as drawn, the rest of the molecule being one
// marker atom; null when RDKit cannot tell.
export function sameGroup(doc, group, text, nick = null) {
  if (!rdkitReady()) return null;
  // Copy only the terminal fragment and its root. Removing every other
  // atom from a large page would rebuild adjacency after every deletion.
  const probe = new Doc(), ids = new Set([...group.ids, group.parent]), views = viewIndex(doc);
  probe.style = doc.style;
  probe.styles = doc.styles;
  for (const id of ids) {
    const atom = doc.atoms.get(id);
    if (!atom) return null;
    const {x,y} = views.get(id) || atom;
    const copy = id === group.parent ? {id, el:'At', iso:0, charge:0, rad:0, hc:null, label:null} : {...atom};
    delete copy.tilt;
    probe.atoms.set(id, {...copy,x,y});
  }
  for (const b of doc.bondsWithin(ids)) probe.bonds.set(b.id, {...b});
  const bond = probe.bondBetween(group.attach, group.parent);
  if (!bond || bond.order !== 1) return null;
  if (bond.a === group.parent) bond.stereo = '';
  probe.touch();
  const drawn = verifiedSmiles(probe);
  contractGroup(probe, group, text, nick);
  const label = verifiedSmiles(probe);
  return drawn && label ? drawn === label : null;
}

// The definition of a drawn group. A first atom whose centre is told by a wedge
// on the bond to the rest gets it on a bond of its own: the label has to mean
// the same wherever it is used.
export function groupDefinition(doc, group) {
  const def = nicknameFromAtoms(doc, group.ids, group.attach, group.parent);
  if (!def) throw unverifiedGroup();
  const right = (d) => {
    const result = sameGroup(doc, group, 'Q1', d);
    if (result == null) throw unverifiedGroup();
    return result;
  };
  if (right(def)) return def;
  for (const [k, b] of def.bonds.entries()) {
    if (b[2] !== 1 || b[3] || (b[0] && b[1])) continue;
    for (const stereo of NICK_STEREO[1].slice(0, 2)) {
      const next = { ...def, bonds: def.bonds.with(k, [0, b[0] || b[1], 1, stereo]) };
      if (right(next)) return next;
    }
  }
  throw new Error(tr('缩写不能保留所选基团的立体化学'));
}

// whether two definitions are the same group
export function sameDefinition(p, q) {
  const [a, b] = [p, q].map((nick) => {
    const d = new Doc(), mark = d.addAtom(0, 0, { el: 'At' }), at = d.addAtom(d.style.bondLength, 0, { label: 'Q1', nick });
    d.addBond(mark.id, at.id);
    return verifiedSmiles(d);
  });
  return a && b ? a === b : JSON.stringify(p) === JSON.stringify(q);
}
