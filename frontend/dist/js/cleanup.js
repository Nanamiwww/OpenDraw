// Plan each cleanup on a copy, including stereo verification, before changing
// the live document. Atom/bond identities, labels, fields and names stay intact.
import * as RDK from './rdkit.js';
import { docToMolfile, separateFragments } from './io.js';
import { parseMolfile } from './molfile.js';
import { depictionQuality } from './depiction.js';
import { median } from './util.js';
import { Doc } from './model.js';

// Join disconnected pieces only when they belong to the same explicit record
// (e.g. a salt); unrelated structures on a reaction canvas stay separate.
export function cleanupGroups(doc, fragments) {
  const all = doc.fragments(), active = new Set(fragments.flat()), groups = [], seen = new Set();
  const records = new Map();
  for (const f of all) {
    const r = doc.atoms.get(f[0])?.rec;
    if (r && f.every(id => doc.atoms.get(id)?.rec === r)) {
      if (!records.has(r)) records.set(r, []);
      records.get(r).push(...f);
    }
  }
  for (const f of all) {
    if (!f.some(id => active.has(id)) || f.some(id => seen.has(id))) continue;
    const r = doc.atoms.get(f[0])?.rec;
    const ids = r && f.every(id => doc.atoms.get(id)?.rec === r) ? records.get(r) : f;
    ids.forEach(id => seen.add(id)); groups.push(ids);
  }
  return groups;
}

function applyCoordinates(doc, graph, mol, ids, bl) {
  const k = bl / (median(mol.bonds.map(b => Math.hypot(mol.atoms[b.a].x - mol.atoms[b.b].x, mol.atoms[b.a].y - mol.atoms[b.b].y))) || 1);
  let cx = 0, cy = 0, nx = 0, ny = 0;
  for (const id of ids) { const a = doc.atoms.get(id); cx += a.x; cy += a.y; }
  for (let i = 0; i < graph.atoms.length; i++) { nx += mol.atoms[i].x; ny += mol.atoms[i].y; }
  cx /= ids.length; cy /= ids.length; nx /= ids.length; ny /= ids.length;
  graph.atoms.forEach((a, i) => {
    const at = doc.atoms.get(a.docId); at.x = cx + (mol.atoms[i].x - nx) * k; at.y = cy + (mol.atoms[i].y - ny) * k;
  });
  const bonds = doc.bondsWithin(new Set(ids));
  for (const b of bonds) if (b.stereo === 'wedge' || b.stereo === 'hashw') b.stereo = '';
  for (const b of mol.bonds) {
    if (b.stereo !== 'wedge' && b.stereo !== 'hashw') continue;
    const A = graph.atoms[b.a]?.docId, B = graph.atoms[b.b]?.docId;
    if (A == null || B == null) continue;
    const bd = doc.bondBetween(A, B);
    if (bd?.order === 1) { bd.stereo = b.stereo; bd.a = A; bd.b = B; }
  }
  doc.touch();
  // RDKit packs disconnected components using atom coordinates only. Include
  // the rendered O− / Na+ labels when spacing salt fragments, then restore
  // the group centre so repeated cleanup does not drift across the canvas.
  separateFragments(doc, ids, bl);
  let ax=0, ay=0;
  for (const id of ids) { const a=doc.atoms.get(id); ax+=a.x; ay+=a.y; }
  ax=ax/ids.length-cx; ay=ay/ids.length-cy;
  for (const id of ids) { const a=doc.atoms.get(id); a.x-=ax; a.y-=ay; }
}

export function cleanDocument(doc, fragments) {
  const result = { changed: 0, unchanged: 0, single: 0, failed: [], methods: [] };
  for (const ids of cleanupGroups(doc, fragments)) {
    if (ids.length < 2) { result.single++; continue; }
    try {
      // These molblocks supply coordinates only. The authoritative Pt
      // geometry stays in the original record throughout this edit.
      const coordinateOptions = { expand: false, geometryInRecord: true };
      const { graph, molblock } = docToMolfile(doc, ids, coordinateOptions);
      if (RDK.tooLarge(molblock)) { result.failed.push({ ids, reason: '结构过大，超出排布引擎的处理范围' }); continue; }
      const input = parseMolfile(molblock), originalBonds = doc.bondsWithin(new Set(ids));
      const bl = doc.styleOf(doc.atoms.get(ids[0])).bondLength, candidates = [];
      for (const c of RDK.relayoutCandidates(molblock)) {
        try {
          const m = parseMolfile(c.molblock);
          if (m.atoms.length !== input.atoms.length || m.bonds.length !== input.bonds.length) continue;
          // Index mapping is contractual, not inferred from a same-size graph.
          if (m.atoms.some((a, i) => ['el','iso','charge','rad'].some(k => (a[k] || 0) !== (input.atoms[i][k] || 0)))) continue;
          const pairs = new Set(input.bonds.map(b => [Math.min(b.a,b.b),Math.max(b.a,b.b)].join(':')));
          if (m.bonds.some(b => !pairs.has([Math.min(b.a,b.b),Math.max(b.a,b.b)].join(':')))) continue;
          // Candidate layouts only change coordinates and wedge directions in
          // this complete group. Other records, graphics and history can stay put.
          const copy = new Doc();
          copy.style = doc.style; copy.styles = doc.styles; copy.settings = doc.settings;
          copy.records = doc.records; copy.checks = doc.checks;
          for (const id of ids) copy.atoms.set(id, { ...doc.atoms.get(id) });
          for (const bond of originalBonds) copy.bonds.set(bond.id, { ...bond });
          applyCoordinates(copy, graph, m, ids, bl);
          // Check the actual retained bond orders/labels/H counts after copying
          // coordinates and wedges, not just RDKit's intermediate molblock.
          const after = docToMolfile(copy, ids, coordinateOptions).molblock;
          if (RDK.depictionIdentity(after, c.unsanitized) !== c.identity) continue;
          candidates.push({ copy, score: depictionQuality(parseMolfile(after)), engine: c.engine });
        } catch { /* the other complete candidate can still succeed */ }
      }
      candidates.sort((a,b) => a.score - b.score);
      const best = candidates.find(c => Number.isFinite(c.score));
      if (!best) { result.failed.push({ ids, reason: '两种排布均未能保持原结构，请检查原子价态或立体键' }); continue; }
      // Keep a demonstrably better manual arrangement; otherwise normalize the
      // bond lengths even if the coordinates differ only by a common scale.
      if (depictionQuality(input) + .05 < best.score) { result.unchanged++; continue; }
      const changed = ids.some(id => { const a = doc.atoms.get(id), b = best.copy.atoms.get(id); return Math.hypot(a.x-b.x,a.y-b.y) > .01; }) ||
        originalBonds.some(b => { const c=best.copy.bonds.get(b.id); return b.stereo !== c.stereo || b.a !== c.a || b.b !== c.b; });
      if (!changed) { result.unchanged++; continue; }
      for (const id of ids) { const a=doc.atoms.get(id), b=best.copy.atoms.get(id); a.x=b.x; a.y=b.y; }
      for (const b of originalBonds) { const c=best.copy.bonds.get(b.id); b.stereo=c.stereo; b.a=c.a; b.b=c.b; }
      result.changed++; result.methods.push(best.engine);
    } catch (e) { result.failed.push({ ids, reason: e?.message || '无法读取结构进行排布' }); }
  }
  if (result.changed) doc.touch();
  return result;
}
