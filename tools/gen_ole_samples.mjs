// node tools/gen_ole_samples.mjs
//
// Writes the pictures the program embeds (ole_samples/), made with the
// program's own renderer and EMF writer:
//  - placeholder.emf: what Word / PowerPoint show for an OpenDraw object that
//    has no drawing yet (inserted new, or emptied) — a fixed, visible size
//    instead of a zero-sized, invisible shape
//  - sample-pyridine.emf / .chemdoc: a drawing made exactly as Ctrl+J makes
//    one (default style, ACS 1996), for the Word / PPT diagnosis to paste and
//    check the size Office shows against the picture's frame
// Run again only when the renderer, the EMF writer or the default style
// changes; the diagnosis reports the sample's frame it expects.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const mod = (f) => import(pathToFileURL(path.join(root, 'frontend/dist/js', f)).href);
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
(await mod('rdkit.js')).setRDKit(RD);
const { Doc } = await mod('model.js');
const { addMolToDoc, smilesToMol } = await mod('io.js');
const { makeEmf } = await mod('exporter.js');
const { itemsToEmf } = await mod('emf.js');

const out = path.join(root, 'ole_samples');
fs.mkdirSync(out, { recursive: true });

// ---- placeholder: 80 × 30 pt, a dashed frame, a ring and two short lines of text
{
  const W = 80, H = 30, c = '#9aa5b1', ink = '#5d6a77';
  const items = [];
  const dash = (x1, y1, x2, y2) => {
    const len = Math.hypot(x2 - x1, y2 - y1), on = 2.4, off = 1.6;
    for (let s = 0; s < len; s += on + off) {
      const e = Math.min(len, s + on), k1 = s / len, k2 = e / len;
      items.push({ t: 'line', x1: x1 + (x2 - x1) * k1, y1: y1 + (y2 - y1) * k1, x2: x1 + (x2 - x1) * k2, y2: y1 + (y2 - y1) * k2, w: 0.6, c, cap: 'butt' });
    }
  };
  const m = 0.6;
  dash(m, m, W - m, m); dash(W - m, m, W - m, H - m); dash(W - m, H - m, m, H - m); dash(m, H - m, m, m);
  // a benzene ring
  const cx = 14, cy = H / 2, r = 7.2;
  const pts = [];
  for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 + (i * Math.PI) / 3; pts.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  items.push({ t: 'polyline', pts, w: 0.7, c, cap: 'round' });
  for (const i of [0, 2, 4]) {
    const a1 = Math.PI / 2 + (i * Math.PI) / 3, a2 = a1 + Math.PI / 3, k = 0.72;
    items.push({ t: 'line', x1: cx + r * k * Math.cos(a1), y1: cy + r * k * Math.sin(a1), x2: cx + r * k * Math.cos(a2), y2: cy + r * k * Math.sin(a2), w: 0.7, c, cap: 'round' });
  }
  items.push({ t: 'text', s: 'OpenDraw', x: 26, y: 13.2, size: 8, font: 'Arial', bold: true, c: ink });
  items.push({ t: 'text', s: '双击编辑结构', x: 26, y: 23.4, size: 7, font: 'Microsoft YaHei', c: ink });
  fs.writeFileSync(path.join(out, 'placeholder.emf'), itemsToEmf(items, { x1: 0, y1: 0, x2: W, y2: H }, { margin: 0 }));
}

// ---- the real-renderer sample: pyridine in the default style
{
  const d = new Doc();
  addMolToDoc(d, smilesToMol('c1ccncc1'), { record: false });
  fs.writeFileSync(path.join(out, 'sample-pyridine.chemdoc'), JSON.stringify(d.toJSON()));
  fs.writeFileSync(path.join(out, 'sample-pyridine.emf'), makeEmf(d, null, {}));
}

for (const f of fs.readdirSync(out)) console.log(f, fs.statSync(path.join(out, f)).size);
