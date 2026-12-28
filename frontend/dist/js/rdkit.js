import { tr } from './locale-core.js';
import {standardInchi,standardKey} from './inchi-identity.js';
// RDKit (WebAssembly) loader and thin wrappers. Everything degrades
// gracefully when RDKit is unavailable.

import { parseSmiles } from './smiles.js';
import { comparisonSmiles } from './comparison-smiles.js';

let RD = null;
let loading = null;
let failed = null;
let base0 = null; // where RDKit was loaded from, to load a fresh copy after a crash

export function rdkitReady() { return !!RD; }

// called each time RDKit becomes ready: the first load, and a fresh copy
// loaded after the old one broke (see checkAlive)
const readyHooks = [];
export function onRDKitReady(fn) { readyHooks.push(fn); if (RD) { try { fn(); } catch { /* the hook's own */ } } }
const runReady = () => { for (const f of readyHooks) { try { f(); } catch { /* the hook's own */ } } };
export function rdkitError() { return failed; }
export function rdkit() { return RD; }

export function loadRDKit(base = 'lib/') {
  if (RD) return Promise.resolve(RD);
  if (loading) return loading;
  base0 = base;
  failed = null;
  loading = new Promise((resolve, reject) => {
    const start = () => {
      Promise.resolve().then(() => globalThis.initRDKitModule({ locateFile: () => base + 'RDKit_minimal.wasm' }))
        .then((m) => {
          RD = m;
          try { RD.prefer_coordgen(true); } catch { /* older builds */ }
          resolve(RD);
          runReady();
        })
        .catch((e) => { failed = e; reject(e); });
    };
    if (globalThis.initRDKitModule) { start(); return; }
    if (typeof document === 'undefined') { failed = new Error('no document'); reject(failed); return; }
    const s = document.createElement('script');
    s.src = base + 'RDKit_minimal.js';
    s.onload = start;
    s.onerror = () => { failed = new Error(tr('化学引擎加载失败')); reject(failed); };
    document.head.appendChild(s);
  }).catch(error => {
    loading = null;
    failed = error;
    throw error;
  });
  return loading;
}

// for tests under Node
export function setRDKit(m) { RD = m; try { RD.prefer_coordgen(true); } catch { /* ignore */ } }

// ------------------------------------------------------------------
// Size limit. RDKit (WebAssembly build) walks rings and chains recursively; a
// long enough path through a structure overflows its stack, and an overflow
// can leave the whole module unusable until it is loaded again (measured with
// RDKit 2026.09.3: chains and fused ring systems of 600 atoms work, at 800 to
// 1000 atoms SMILES fail or a call never returns). So a structure goes to
// RDKit only when the longest path any depth-first walk could take — every
// atom of each ring system it passes through counted — stays within the limit.
// Long but branched structures (dendrimers) stay well within it.
export const RDKIT_DEPTH_LIMIT = 400;
let depthLimit = RDKIT_DEPTH_LIMIT;

// atoms and bonds of a molblock (V2000 or V3000) or a SMILES string (one our
// parser cannot read counts all its atoms as one path: the safe side)
function inputGraph(input) {
  const s = String(input || '');
  if (!/\n/.test(s)) {
    try {
      const m = parseSmiles(s);
      return { n: m.atoms.length, edges: m.bonds.map((b) => [b.a, b.b]) };
    } catch {
      return { n: (s.match(/\[[^\]]*\]|Cl|Br|[BCNOSPFI]|[bcnops]/g) || []).length, edges: null };
    }
  }
  const lines = s.replace(/\r/g, '').split('\n');
  let ci = 3;
  for (let k = 0; k < Math.min(lines.length, 12); k++) if (/^\s*\d+\s+\d+.*V[23]000\s*$/.test(lines[k])) { ci = k; break; }
  const edges = [];
  if (/V3000/.test(lines[ci] || '')) {
    // records joined over "-" continuations; atoms by their own index; more
    // than one CTAB (R-group files) or an index not found: all atoms count
    // as one path (the safe side)
    const recs = [];
    let cur = null;
    for (let i = ci + 1; i < lines.length; i++) {
      const l = lines[i];
      if (/^M {2}END/.test(l)) break;
      if (!l.startsWith('M  V30 ')) continue;
      let body = l.slice(7);
      const more = /-\s*$/.test(body);
      if (more) body = body.replace(/-\s*$/, '');
      cur = cur == null ? body : cur + body;
      if (!more) { recs.push(cur.trim()); cur = null; }
    }
    const index = new Map();
    let mode = null, ctabs = 0, sure = true;
    const pairs = [];
    for (const r of recs) {
      const w = r.split(/\s+/);
      if (w[0] === 'BEGIN') { mode = w[1]; if (w[1] === 'CTAB') ctabs++; continue; }
      if (w[0] === 'END') { mode = null; continue; }
      if (mode === 'ATOM') index.set(w[0], index.size);
      else if (mode === 'BOND' && w.length >= 4) pairs.push([w[2], w[3]]);
    }
    for (const [x, y] of pairs) {
      if (!index.has(x) || !index.has(y)) { sure = false; break; }
      edges.push([index.get(x), index.get(y)]);
    }
    return { n: index.size, edges: sure && ctabs <= 1 ? edges : null };
  }
  const na = parseInt((lines[ci] || '').slice(0, 3), 10) || 0, nb = parseInt((lines[ci] || '').slice(3, 6), 10) || 0;
  for (let i = 0; i < nb; i++) {
    const l = lines[ci + 1 + na + i] || '';
    edges.push([parseInt(l.slice(0, 3), 10) - 1, parseInt(l.slice(3, 6), 10) - 1]);
  }
  return { n: na, edges };
}

// Upper bound on the number of atoms a simple path can visit: in the tree of
// ring systems (biconnected blocks) and the atoms joining them, the heaviest
// path, each block weighing its atom count. Iterative throughout.
export function pathBound(n, edges) {
  if (!n) return 0;
  if (!edges) return n;
  const adj = Array.from({ length: n }, () => []);
  edges.forEach(([a, b], i) => { if (a !== b && a >= 0 && b >= 0 && a < n && b < n) { adj[a].push(b, i); adj[b].push(a, i); } });
  const disc = new Int32Array(n).fill(-1), low = new Int32Array(n);
  const blocks = [];
  const es = [];
  let t = 0;
  for (let s0 = 0; s0 < n; s0++) {
    if (disc[s0] >= 0) continue;
    disc[s0] = low[s0] = t++;
    if (!adj[s0].length) { blocks.push([s0]); continue; }
    const st = [[s0, -1, 0]];
    while (st.length) {
      const top = st[st.length - 1];
      const u = top[0];
      if (top[2] < adj[u].length) {
        const v = adj[u][top[2]], ei = adj[u][top[2] + 1];
        top[2] += 2;
        if (ei === top[1]) continue;
        if (disc[v] < 0) {
          es.push(u, v);
          disc[v] = low[v] = t++;
          st.push([v, ei, 0]);
        } else if (disc[v] < disc[u]) {
          es.push(u, v);
          if (disc[v] < low[u]) low[u] = disc[v];
        }
      } else {
        st.pop();
        if (!st.length) break;
        const p = st[st.length - 1][0];
        if (low[u] < low[p]) low[p] = low[u];
        if (low[u] >= disc[p]) {
          const set = new Set();
          while (es.length) {
            const y = es.pop(), x = es.pop();
            set.add(x); set.add(y);
            if (x === p && y === u) break;
          }
          blocks.push([...set]);
        }
      }
    }
  }
  // block–cut forest: nodes 0..B-1 blocks (weight size − 1), then one node per
  // atom in two or more blocks (weight 0); the path bound is its heaviest path + 1
  const B = blocks.length;
  const where = new Map();
  blocks.forEach((bl, i) => { for (const a of bl) { const l = where.get(a); if (l) l.push(i); else where.set(a, [i]); } });
  const nadj = Array.from({ length: B }, () => []);
  const w = blocks.map((bl) => bl.length - 1);
  for (const list of where.values()) {
    if (list.length < 2) continue;
    const c = nadj.length;
    nadj.push([]); w.push(0);
    for (const b of list) { nadj[c].push(b); nadj[b].push(c); }
  }
  const N = nadj.length, seen = new Uint8Array(N), down = new Float64Array(N);
  let best = 0;
  for (let r = 0; r < N; r++) {
    if (seen[r]) continue;
    const order = [], par = new Map([[r, -1]]);
    const st = [r];
    seen[r] = 1;
    while (st.length) {
      const u = st.pop();
      order.push(u);
      for (const v of nadj[u]) if (!seen[v]) { seen[v] = 1; par.set(v, u); st.push(v); }
    }
    for (let k = order.length - 1; k >= 0; k--) {
      const u = order[k];
      let m1 = 0, m2 = 0;
      for (const v of nadj[u]) {
        if (v === par.get(u)) continue;
        const d = down[v];
        if (d > m1) { m2 = m1; m1 = d; } else if (d > m2) m2 = d;
      }
      down[u] = w[u] + m1;
      if (w[u] + m1 + m2 > best) best = w[u] + m1 + m2;
    }
  }
  return best + 1;
}

// (a few recent answers: the same molblock is often asked for several things
// in a row; large ones are not kept)
const boundCache = new Map();
function inputBound(input) {
  const key = String(input || '');
  let b = boundCache.get(key);
  if (b != null) return b;
  const g = inputGraph(key);
  b = pathBound(g.n, g.edges);
  if (key.length <= 65536) {
    boundCache.set(key, b);
    if (boundCache.size > 8) boundCache.delete(boundCache.keys().next().value);
  }
  return b;
}

// true when the structure is too large for RDKit (see RDKIT_DEPTH_LIMIT)
export function tooLarge(input) { return inputBound(input) > depthLimit; }
export function depthLimitNow() { return depthLimit; }

// drop the module and load a fresh copy (the next calls see "not ready"
// until it is back)
function reloadRDKit() {
  RD = null;
  loading = null;
  if (base0 != null) loadRDKit(base0).catch(() => { /* stays unavailable */ });
}

// After an error inside RDKit: if it no longer answers, load it again.
function checkAlive() {
  try {
    const m = RD.get_mol('C');
    if (m) { m.delete(); return; }
  } catch { /* broken */ }
  reloadRDKit();
}

// Inputs RDKit ran out of memory on (seen with RDKit 2023.09.2: the CIP
// labelling of isotactic polypropylene with 120 stereocentres). The module
// aborts then and answers only some calls afterwards, so it is loaded again;
// and such an input is not given to it again this session (a panel showing
// that structure would otherwise break it again on every refresh).
const outOfMemory = new Set();

export function withMol(input, fn, details = null) {
  if (!RD) return null;
  const key = String(input || '');
  if (outOfMemory.has(key)) return null;
  const bound = inputBound(input);
  if (bound > depthLimit) return null;
  let mol = null;
  try {
    mol = details ? RD.get_mol(input, JSON.stringify(details)) : RD.get_mol(input);
    if (!mol || (mol.is_valid && !mol.is_valid())) return null;
    return fn(mol);
  } catch (e) {
    const msg = String(e?.message || e);
    try { mol && mol.delete(); } catch { /* ignore */ }
    mol = null;
    if (/OOM|Aborted/i.test(msg)) {
      if (outOfMemory.size >= 50) outOfMemory.delete(outOfMemory.values().next().value);
      outOfMemory.add(key);
      reloadRDKit();
      return null;
    }
    // a stack overflow below the limit: lower it for the rest of the session
    if (/stack|memory|bounds|unreachable/i.test(msg) && bound > 50) depthLimit = Math.min(depthLimit, Math.floor(bound * 0.8));
    checkAlive();
    return null;
  } finally {
    try { mol && mol.delete(); } catch { /* ignore */ }
  }
}

export function canonicalSmiles(molblock) {
  return withMol(molblock, (m) => m.get_smiles());
}

export function readableMol(molblock) {
  return !!withMol(molblock, () => true);
}

export function inchiInfo(molblock) {
  return withMol(molblock, (m) => {
    const inchi = m.get_inchi();
    if (!standardInchi(inchi)) return null;
    let key = '';
    try { key = RD.get_inchikey_for_inchi(inchi); } catch { /* ignore */ }
    return { inchi, key:standardKey(key)?key:'' };
  });
}

export function descriptors(molblock) {
  return withMol(molblock, (m) => JSON.parse(m.get_descriptors()));
}

export function stereoTags(molblock) {
  return withMol(molblock, (m) => {
    const t = JSON.parse(m.get_stereo_tags());
    return { atoms: t.CIP_atoms || [], bonds: withoutChelateRings(m, ringAxes(m, t.CIP_bonds || [])) };
  });
}

// P and M belong to the axis between two rings (biaryls, N-aryl lactams). RDKit
// also reads one from a wedge drawn at the nitrogen of an amide or the oxygen of
// an ester, whose bonds turn freely.
function ringAxes(m, bonds) {
  if (!bonds.some((b) => /[PM]/i.test(b[2]))) return bonds;
  const rings = JSON.parse(m.get_json()).molecules[0].extensions?.find((x) => x.atomRings)?.atomRings || [];
  const inRing = (a) => rings.some((r) => r.includes(a));
  return bonds.filter(([a, b, label]) => !/[PM]/i.test(label) || (inRing(a) && inRing(b) && !rings.some((r) => r.includes(a) && r.includes(b))));
}

// A double bond in a ring of up to seven atoms has one possible arrangement
// and no label. RDKit does not count coordinate bonds as part of a ring and
// would label the double bonds of a chelate ring (acetylacetonate).
function withoutChelateRings(m, bonds) {
  if (!bonds.length) return bonds;
  const all = JSON.parse(m.get_json()).molecules[0].bonds;
  if (!all.some((b) => b.bo === 17)) return bonds;
  const next = new Map();
  for (const { atoms: [a, b] } of all) for (const [p, q] of [[a, b], [b, a]]) next.set(p, [...(next.get(p) || []), q]);
  return bonds.filter(([a, b]) => {
    let edge = [a];
    const seen = new Set(edge);
    for (let step = 1; step <= 6 && edge.length; step++) {
      const out = [];
      for (const p of edge) for (const q of next.get(p) || []) {
        if (p === a && q === b) continue;
        if (q === b) return false;
        if (!seen.has(q)) { seen.add(q); out.push(q); }
      }
      edge = out;
    }
    return true;
  });
}

// SMILES / molblock → molblock with fresh 2D coordinates (Kekulé form)
export function layoutMolblock(input) {
  return withMol(input, (m) => {
    if (!m.has_coords() || /^[^\n]*$/.test(input)) m.set_new_coords();
    try { m.straighten_depiction(); } catch { /* optional */ }
    return m.get_molblock(JSON.stringify({ kekulize: true }));
  });
}

export function relayoutMolblock(molblock) {
  return relayoutCandidates(molblock)[0]?.molblock || null;
}

// MinimalLib's no-argument set_new_coords() does not select CoordGen, even
// after prefer_coordgen(true). Request it explicitly, then try RDDepictor on
// a fresh molecule. Never let a depiction remove explicit H / reorder atoms.
export function relayoutCandidates(molblock) {
  const candidates = [];
  for (const sanitize of [true, false]) {
    for (const coordgen of [true, false]) {
      const value = withMol(molblock, m => {
        const identity = m.get_smiles();
        if (!identity || !m.set_new_coords(coordgen)) return null;
        try { m.straighten_depiction(); } catch { /* optional */ }
        return { molblock: m.get_molblock(JSON.stringify({ kekulize: true })), identity,
          engine: coordgen ? 'CoordGen' : 'RDDepictor', unsanitized: !sanitize };
      }, { removeHs: false, sanitize });
      if (value) candidates.push(value);
    }
    if (candidates.length) break;
  }
  return candidates;
}

export function depictionIdentity(molblock, unsanitized = false) {
  return withMol(molblock, m => m.get_smiles(), { removeHs: false, sanitize: !unsanitized });
}

// Preserve the input's atom indices as the mapping across depiction. Besides
// isomeric SMILES, compare atom properties, aromatic-normalised connectivity,
// and the assigned CIP at those indices. A wedge flag alone is not proof:
// nearly collinear neighbours can make a MOL reader lose its configuration.
function mappedIdentity(m) {
  const j = JSON.parse(m.get_json()), g = j.molecules[0], da = j.defaults?.atom || {};
  const aromatic = new Set(g.extensions?.find(e => e.name === 'rdkitRepresentation')?.aromaticBonds || []);
  const st = JSON.parse(m.get_stereo_tags());
  // A terminal CH2 drawn with one explicit H can acquire meaningless
  // slashes from its coordinates. Normalize only this redundant spelling.
  // The atom-by-atom comparison still includes the original H, its index,
  // bonds and isotope, and the original CIP tags on all stereocentres.
  const terminal = g.atoms.some(a => a.z === 1 && !a.isotope) && hasExplicitTerminalH(g);
  return JSON.stringify({
    smiles: terminal ? comparisonSmiles(m) : m.get_smiles(),
    atoms: g.atoms.map(a => ['z', 'impHs', 'chg', 'nRad', 'isotope'].map(k => a[k] ?? da[k] ?? 0)),
    bonds: g.bonds.map((b, i) => b.bo === 17 ? [...b.atoms, b.bo] :
      [Math.min(...b.atoms), Math.max(...b.atoms), aromatic.has(i) ? 1.5 : (b.bo ?? j.defaults?.bond?.bo ?? 1)]).sort((a,b) => a[0]-b[0] || a[1]-b[1]),
    atomsCIP: (st.CIP_atoms || []).filter(([,s]) => s !== '(?)' && s !== '?').sort((a,b) => a[0]-b[0]),
    bondsCIP: (st.CIP_bonds || []).filter(([, ,s]) => s !== '(?)' && s !== '?').map(([a,b,s]) => [Math.min(a,b),Math.max(a,b),s]).sort((a,b) => a[0]-b[0] || a[1]-b[1]),
  });
}

function hasExplicitTerminalH(g) {
  const ends = new Set();
  for (const b of g.bonds) if (b.bo === 2) for (const i of b.atoms) {
    const a = g.atoms[i];
    if ((a.z ?? 6) === 6 && a.impHs === 1) ends.add(i);
  }
  return g.bonds.some(({ atoms: [a, b] }) => (ends.has(a) && ordinary(b)) || (ends.has(b) && ordinary(a)));
  function ordinary(i) {
    const h = g.atoms[i];
    return h.z === 1 && !h.isotope && !h.chg && !h.nRad;
  }
}

export function mappedDepictionIdentity(input) {
  return withMol(input, mappedIdentity, { removeHs: false });
}

export function smilesToMolblock(smiles, accept = null) {
  const source = withMol(smiles, m => {
    const g = JSON.parse(m.get_json()).molecules[0];
    return { identity: mappedIdentity(m), given: g.bonds.map(b => !!b.stereo && b.stereo !== 'unspecified'),
      labelledH: g.atoms.some(a => a.z === 1 && a.isotope), radicals: g.atoms.map(a => a.nRad || 0) };
  }, { removeHs: false });
  if (!source) return null;
  // Keep the usual drawing when faithful. Explicit CoordGen is the second
  // layout engine; prefer_coordgen alone does not select it in this build.
  // Each attempt starts from the original graph, never from a lossy MOL.
  for (const coordgen of [false, true]) for (const straighten of [true, false]) {
    const raw = withMol(smiles, m => {
      if (!m.set_new_coords(coordgen)) return null;
      if (straighten) { try { m.straighten_depiction(); } catch { /* optional */ } }
      return m.get_molblock(JSON.stringify({ kekulize: true }));
    }, { removeHs: false });
    if (!raw) continue;
    const out = markUnknownDoubleBonds(smiles, raw, source.given, source.labelledH);
    if (!radicalsWritten(out, source.radicals) || mappedDepictionIdentity(out) !== source.identity) continue;
    // The production reader/model/writer must also preserve the source,
    // before anything is inserted into the user's live document.
    if (!accept || accept(out, source.identity)) return out;
  }
  const e = new Error(tr('无法在二维图中完整保留输入的结构与立体信息，没有导入。请改用保留构型的 MOL 文件。'));
  e.integrity = true;
  throw e;
}

// A molfile states one or two unpaired electrons of an atom. Three come out as
// one; RDKit finds the others again from the valence, a drawing does not.
function radicalsWritten(molblock, radicals) {
  for (const [, list] of molblock.matchAll(/^M {2}RAD {1,2}\d+(.*)$/gm)) {
    const v = list.trim().split(/\s+/).map(Number);
    for (let i = 0; i + 1 < v.length; i += 2) if (radicals[v[i] - 1] !== (v[i + 1] === 2 ? 1 : 2)) return false;
  }
  for (const [, index, code] of molblock.matchAll(/^M {2}V30 (\d+) [^\n]*\bRAD=(\d)/gm)) if (radicals[index - 1] !== (code === '2' ? 1 : 2)) return false;
  return true;
}

// With an explicit D or T, a terminal alkene can be stereogenic even
// though the unmarked depiction does not flag an unknown double bond.
// Identify only assignments introduced by the new coordinates. An input
// direction always wins, and the final MOL still has to match every atom.
function inferredHydrogenStereo(molblock, given) {
  return withMol(molblock, m => {
    const g = JSON.parse(m.get_json()).molecules[0], attached = new Set();
    // A cis/trans flag can come just from the projected bonds at an
    // explicitly drawn terminal CH2. Require an actual assignment at this
    // particular double bond, not a labelled H somewhere in the molecule.
    const key = (a,b) => a < b ? a + ',' + b : b + ',' + a;
    const assigned = new Set((JSON.parse(m.get_stereo_tags()).CIP_bonds || [])
      .filter(([, ,label]) => /^\(?[EZ]\)?$/.test(label)).map(([a,b]) => key(a,b)));
    for (const { atoms: [a, b] } of g.bonds) {
      if (g.atoms[a].z === 1 && g.atoms[a].isotope) attached.add(b);
      if (g.atoms[b].z === 1 && g.atoms[b].isotope) attached.add(a);
    }
    return g.bonds.map((b, i) => !given[i] && b.bo === 2 && (b.stereo === 'cis' || b.stereo === 'trans') &&
      b.atoms.some(a => attached.has(a)) && assigned.has(key(...b.atoms)));
  }, { removeHs: false });
}

// the bond rows of a V2000 or V3000 block (RDKit writes V3000 when the
// SMILES carries stereo groups): atoms and order, and whether marked unknown
function bondRows(mb) {
  const lines = mb.split('\n');
  const ci = lines.findIndex((l) => /V2000\s*$/.test(l));
  const rows = [];
  if (ci >= 0) {
    const na = parseInt(lines[ci].slice(0, 3), 10), nb = parseInt(lines[ci].slice(3, 6), 10);
    for (let i = 0; i < nb; i++) {
      const at = ci + 1 + na + i, l = lines[at];
      if (l == null) return null;
      rows.push({ at, key: l.slice(0, 9), double: l.slice(6, 9).trim() === '2', unknown: l.slice(9, 12).trim() === '3', mark: () => { lines[at] = l.slice(0, 9) + '  3' + l.slice(12); } });
    }
    return { lines, rows };
  }
  const b0 = lines.findIndex((l) => /^M {2}V30 BEGIN BOND/.test(l));
  if (b0 < 0) return null;
  for (let at = b0 + 1; at < lines.length && !/^M {2}V30 END BOND/.test(lines[at]); at++) {
    const l = lines[at];
    const m = /^M {2}V30 \d+ (\d+) (\d+) (\d+)(.*)$/.exec(l);
    if (!m || /-\s*$/.test(l)) return null; // (continued lines: left alone)
    rows.push({ at, key: `${m[1]} ${m[2]} ${m[3]}`, double: m[1] === '2', unknown: /\bCFG=2\b/.test(m[4]), mark: () => { lines[at] = /\bCFG=\d/.test(l) ? l.replace(/\bCFG=\d/, 'CFG=2') : l + ' CFG=2'; } });
  }
  return { lines, rows };
}

// Count possible E/Z sites, including the ones left unspecified by
// a reader. A terminal methylene, two identical branches or a small
// ring do not add a second choice. Retain chiral atoms and isotopes.
export function doubleBondSites(smiles) {
  const plain = smiles.split(' ')[0].replace(/[\/\\]/g, '');
  return withMol(plain, m => {
    const ref = bondRows(m.get_molblock(JSON.stringify({ kekulize: true })));
    return ref && ref.rows.filter(r => r.double && r.unknown).length;
  }, { removeHs: false });
}

// A double bond whose cis / trans the SMILES does not give must not take one
// from the coordinates drawn for it: it is written as "either" (stereo 3), as
// RDKit does when nothing in the SMILES has a direction. When some bonds have
// one, RDKit leaves the others unmarked; the SMILES without its directions
// tells which of those could have a cis / trans at all (same atom and bond
// order: the directions are only marks between atoms).
function markUnknownDoubleBonds(smiles, molblock, given, labelledH) {
  const base = smiles.trim().split(/\s+/, 1)[0];
  const directed = /[\/\\]/.test(base);
  const inferred = labelledH ? inferredHydrogenStereo(molblock, given) : null;
  if (!directed && !inferred?.some(Boolean)) return molblock;
  // Strip directional marks only from the base SMILES. RDKit must receive
  // the original CX extension intact, including spaces in labels/properties.
  const plain = base.replace(/[\/\\]/g, '') + smiles.trim().slice(base.length);
  const ref = directed ? withMol(plain, (m) => m.get_molblock(JSON.stringify({ kekulize: true })), { removeHs: false }) : molblock;
  if (!ref) return molblock;
  const A = bondRows(molblock), R = bondRows(ref);
  if (!A || !R || A.rows.length !== R.rows.length || given.length !== A.rows.length) return molblock;
  A.rows.forEach((row, i) => {
    const r = R.rows[i];
    if (!row.double || given[i]) return;
    if (r.key === row.key && (r.unknown || inferred?.[i])) row.mark();
  });
  return A.lines.join('\n');
}

// Convert any RDKit-readable input (V3000, SMILES, aromatic molblock) to a
// Kekulé V2000 molblock keeping coordinates when present.
export function toV2000(input) {
  return withMol(input, (m) => {
    if (!m.has_coords()) m.set_new_coords();
    return m.get_molblock(JSON.stringify({ kekulize: true }));
  });
}

export function rdkitVersion() { try { return RD ? RD.version() : null; } catch { return null; } }
