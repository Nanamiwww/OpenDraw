import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export async function createRuntime(root = defaultRoot) {
  root = path.resolve(root);
  const require = createRequire(import.meta.url);
  const mod = (f) => import(pathToFileURL(path.join(root, 'frontend/dist/js', f)).href);
  const RD = await require(path.join(root, 'frontend/dist/lib/RDKit_minimal.js'))({ locateFile: () => path.join(root, 'frontend/dist/lib/RDKit_minimal.wasm') });
  (await mod('rdkit.js')).setRDKit(RD);
  const { Doc } = await mod('model.js'), io = await mod('io.js');
  const { parseMolfile } = await mod('molfile.js');
  const { namingInputGroup, namingGroups } = await mod('namer.js');
  const { nameStructure } = await mod('naming.js');
  const input = (smiles) => {
    const d = new Doc(), m = io.smilesToMol(smiles);
    if (!m) throw new Error('Invalid independent SMILES: ' + smiles);
    io.addMolToDoc(d, m, {});
    const groups = namingGroups(d, [...d.atoms.keys()]);
    if (groups.length !== 1) throw new Error('Expected one explicit record');
    const r = namingInputGroup(d, groups[0]);
    return r;
  };
  const inputDocument = (fixture) => {
    if(fixture?.format!=='mol'||typeof fixture.text!=='string'||!fixture.text.trim())throw Error('Executable document guard requires an actual inline MOL fixture');
    const d=new Doc(),mol=parseMolfile(fixture.text);io.addMolToDoc(d,mol,{source:'independent major acceptance MOL fixture'});
    const groups=namingGroups(d,[...d.atoms.keys()]);if(groups.length!==1)throw Error('Expected one imported naming record');
    const r=namingInputGroup(d,groups[0]);
    return{...r,importEvidence:{format:'mol',notes:mol.notes||[],stereoGroups:mol.stereoGroups||[],checks:[...d.checks.values()],atoms:d.atoms.size,bonds:d.bonds.size}};
  };
  return { input, inputDocument, nameStructure, canonical(smiles) { const m = RD.get_mol(smiles); if (!m) throw new Error('Invalid structure'); try { return m.get_smiles(); } finally { m.delete(); } }, name(smiles, lang) { const r = input(smiles); return r.input ? nameStructure(r.input, lang) : { ok: false, reason: r.reason }; } };
}

// Shuffle full input records, including each component, all atom-indexed
// stereo labels, and bond order. Unlike the old common.order path it never
// skips salts and never equates unrelated refusal reasons.
export function permuteInput(input, seed) {
  let state = seed >>> 0;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const graph = (g) => {
    const order = shuffle(g.atoms.map((_, i) => i)), map = new Map(order.map((v, i) => [v, i]));
    return { ...g, atoms: order.map((i) => structuredClone(g.atoms[i])), bonds: shuffle(g.bonds.map((b) => ({ ...b, a: map.get(b.a), b: map.get(b.b) }))).map((b) => b.order !== 9 && rand() < .5 ? { ...b, a: b.b, b: b.a } : b), cip: { atoms: (g.cip?.atoms || []).map(([i, d]) => [map.get(i), d]), bonds: (g.cip?.bonds || []).map(([i, j, d]) => [map.get(i), map.get(j), d]) } };
  };
  return input.components ? { ...input, components: shuffle(input.components.map(graph)) } : graph(input);
}
