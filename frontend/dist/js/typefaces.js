// Resolve only fonts available to this export on this machine. PDF and
// SVG share fallback order, script substitutions and style synthesis.
import { documentFontFace } from './styles.js';
import { TrueType } from './truetype.js';

// other places to look for a sign the document's own font lacks
const OTHERS = ['Arial', 'Microsoft YaHei', 'SimSun', 'Segoe UI Symbol', 'Cambria Math', 'Segoe UI'];
const SUPER = new Map([...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾'].map((c, i) => [c, '0123456789+-=()'[i]])), SUB = new Map([...'₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎'].map((c, i) => [c, '0123456789+-=()'[i]]));

export function exportTypefaces(fonts) {
  const faces = new Map(), used = [];
  async function face(family, bold, italic) {
    const id = `${family}|${!!bold}|${!!italic}`;
    if (faces.has(id)) return faces.get(id);
    let f = null;
    const file = await fonts?.find(family, !!bold, !!italic).catch(() => null);
    if (file) {
      const same = used.find((u) => u.key === file.key && u.family === family && u.bold === (!!bold && !file.bold) && u.slant === (!!italic && !file.italic));
      if (same) f = same;
      else {
        const font = await TrueType.open(file.read, family).catch(() => null);
        if (font?.embeddable) f = { key: file.key, font, bold: !!bold && !file.bold, slant: !!italic && !file.italic, glyphs: new Map(), chars: [], name: `F${used.length + 1}`, family };
        if (f) used.push(f);
      }
    }
    faces.set(id, f);
    return f;
  }
  // the font that draws a letter, and its number in the subset
  async function letter(it, ch) {
    for (const family of new Set([documentFontFace(it.font || 'Arial', ch), it.font || 'Arial', ...OTHERS])) {
      const f = await face(family, it.bold, it.italic), g = f?.font.glyph(ch.codePointAt(0));
      if (!g) continue;
      if (!f.glyphs.has(g)) { f.glyphs.set(g, f.glyphs.size + 1); f.chars.push(ch); }
      return { f, g, id: f.glyphs.get(g) };
    }
    return null;
  }

  async function lookup(it, ch) {
    let got=await letter(it,ch),em=it.size,rise=0;
    if (!got && (SUPER.has(ch) || SUB.has(ch))) {
      got=await letter(it,SUPER.get(ch)||SUB.get(ch));
      em=it.size*.72;rise=(SUPER.has(ch) ? .42 : -.24)*it.size;
    }
    return {got,em,rise};
  }
  return {used,lookup};
}
