// The default face uses Helvetica AFM base widths plus selected Windows
// Arial advances. Keep the same layout for screen, vector and outline output.

const REG = {
  ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333, '*': 389, '+': 584,
  ',': 278, '-': 333, '.': 278, '/': 278, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015,
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778,
  P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, '[': 278, '\\': 278, ']': 278,
  '^': 469, _: 556, '`': 333, a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222,
  m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500, '{': 334,
  '|': 260, '}': 334, '~': 584, '•': 350, '⇌': 1000, '≡': 584, '…': 1000,
  '–': 556, '—': 1000, '‡': 556, '†': 556,
};
const BOLD = {
  ' ': 278, '!': 333, '(': 333, ')': 333, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278, ':': 333, ';': 333, '=': 584,
  A: 722, B: 722, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 556, K: 722, L: 611, M: 833, N: 722, O: 778,
  P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
  a: 556, b: 611, c: 556, d: 611, e: 556, f: 333, g: 611, h: 611, i: 278, j: 278, k: 556, l: 278, m: 889, n: 611, o: 611,
  p: 611, q: 611, r: 389, s: 556, t: 333, u: 611, v: 556, w: 778, x: 556, y: 556, z: 500, "'": 238,
};

// Selected advance widths measured from Windows Arial. When the font lacks a
// Unicode script glyph, use the equivalent reduced digit/charge width.
const scriptWidths = {};
for (const ch of '₀₁₂₃₄₅₆₇₈₉') scriptWidths[ch] = 333;
for (const ch of '⁺⁻₊₋') scriptWidths[ch] = 350;
Object.assign(REG, scriptWidths, { '℃':1000,
  "⁰":333, "¹":333, "²":333, "³":333, "⁴":333, "⁵":333, "⁶":333, "⁷":333,
  "⁸":333, "⁹":333, "′":188, "″":354, "‴":354, "≤":549, "≥":549,
  "→":1000, "±":549, "·":333, "−":584, "°":400, "×":584,
});
Object.assign(BOLD, scriptWidths, { '℃':1000,
  "0":556, "1":556, "2":556, "3":556, "4":556, "5":556, "6":556, "7":556,
  "8":556, "9":556, "⁰":333, "¹":333, "²":333, "³":333, "⁴":333, "⁵":333,
  "⁶":333, "⁷":333, "⁸":333, "⁹":333, "′":240, "″":479, "‴":479,
  "≤":549, "≥":549, "→":1000, "±":549, "·":333, "−":584, "°":400,
  "×":584, "!":333, "\"":474, "#":556, "$":556, "%":889, "&":722, "(":333,
  ")":333, "*":389, "+":584, ",":278, ".":278, "/":278, ":":333, ";":333,
  "<":584, "=":584, ">":584, "?":611, "@":975, "[":333, "\\":278, "]":333,
  "^":584, "_":556, "`":333, "{":389, "|":280, "}":389, "~":584,
});
// Arial glyph advances, rounded to thousandths of an em like REG. A
// generic 556 here places a PL subscript *inside* capital phi, and can
// clip the end of a line of symbols in SVG, EMF and PDF. Keep glyph
// identity intact (e.g. Greek mu and the micro sign are not aliases).
const ITALIC={}, BOLD_ITALIC={};
for (const [ch,[regular,bold,italic,boldItalic]] of Object.entries({
  Α:[667,722,667,722], Β:[667,722,667,722], Γ:[551,601,570,610], Δ:[668,719,671,671],
  Ε:[667,667,667,667], Ζ:[611,611,611,611], Η:[722,722,722,722], Θ:[778,778,778,778],
  Ι:[278,278,278,278], Κ:[667,722,667,722], Λ:[668,667,667,667], Μ:[833,833,833,833],
  Ν:[722,722,722,722], Ξ:[650,644,648,657], Ο:[778,778,778,778], Π:[722,722,725,718],
  Ρ:[667,667,667,667], Σ:[618,600,600,590], Τ:[611,611,611,611], Υ:[667,667,667,667],
  Φ:[798,821,837,822], Χ:[667,667,667,667], Ψ:[835,809,831,829], Ω:[748,802,761,781],
  α:[578,615,570,620], β:[575,610,571,621], γ:[500,556,500,556], δ:[557,606,556,610],
  ε:[446,475,439,479], ζ:[441,460,463,492], η:[556,611,555,611], θ:[556,541,542,558],
  ι:[222,278,222,278], κ:[500,558,500,566], λ:[500,556,492,556], μ:[576,612,548,603],
  ν:[500,556,500,556], ξ:[448,445,447,450], ο:[556,611,556,611], π:[690,766,670,712],
  ρ:[569,619,573,605], ς:[482,520,486,532], σ:[617,684,603,664], τ:[395,446,374,409],
  υ:[547,582,550,591], φ:[648,715,652,704], χ:[525,576,546,578], ψ:[713,753,728,773],
  ω:[781,845,779,834], ϕ:[560,750,556,757], ϵ:[442,479,441,479], ϑ:[547,582,550,591],
  ϖ:[781,845,779,834], ϱ:[573,618,579,618], ϰ:[601,676,563,676],
})) {
  REG[ch]=regular; BOLD[ch]=bold; ITALIC[ch]=italic; BOLD_ITALIC[ch]=boldItalic;
}
Object.assign(REG,{
  'µ':576, '≈':549, '≠':549, '÷':549, '←':1000, '↑':500, '↓':500, '↔':1000,
  '∞':713, '∫':274, '∑':713, '∏':823, '∂':494, '∆':612, '√':549, '‰':1000,
  '¼':834, '½':834, '¾':834, '●':604, '○':604, '▪':354, '■':604, '□':604,
  '▲':990, '\u2009':200, '\u200a':83, '\u202f':200, '\u00a0':278,
  '‘':222, '’':222, '“':333, '”':333, 'Œ':1000, 'œ':944, 'Æ':1000, 'æ':889,
  'ø':611, 'Ø':778, 'ß':611, 'ı':278, 'Ł':556, 'ł':222, 'Đ':722, 'đ':556,
});
Object.assign(BOLD,{'‘':278, '’':278, '“':500, '”':500, 'Ł':611, 'ł':278, 'đ':611});
// These accented Latin letters use their base letter's advance. Only
// copy measured equivalents, without normalising or rewriting the text.
for (const [base,letters] of Object.entries({
  A:'ÀÁÂÃÄÅĀĂĄǍǺ', C:'ÇĆĈĊČ', E:'ÈÉÊËĒĔĖĘĚ', I:'ÌÍÎÏĨĪĬĮİǏ', N:'ÑŃŅŇ',
  O:'ÒÓÔÕÖŌŎŐǑ', U:'ÙÚÛÜŨŪŬŮŰŲǓǕǗǙǛ', Y:'ÝŶŸ', S:'ŚŜŞŠȘ', Z:'ŹŻŽ',
  a:'àáâãäåāăąǎǻ', c:'çćĉċč', e:'èéêëēĕėęě', n:'ñńņň', o:'òóôõöōŏőǒ',
  u:'ùúûüũūŭůűųǔǖǘǚǜ', y:'ýÿŷ', s:'śŝşšș', z:'źżž',
})) for (const ch of letters) {
  REG[ch]=REG[base]; BOLD[ch]=BOLD[base]??REG[base];
}

// Selected Arial kern pairs in the same units. Space pairs occur between
// formulae, e.g. "H2O   AgNO3". The EMF dx array must include them too.
const KERN = {
  AV:-74, VA:-74, AW:-37, AY:-74, Ta:-111, To:-111, Te:-111, Wa:-37, Yo:-92,
  ' A':-55, ' T':-18, ' Y':-18, ' Α':-55, ' Δ':-55, ' Λ':-55, ' Τ':-18, ' Υ':-18,
  'A ':-55, 'L ':-37, 'P ':-18, 'T ':-18, 'Y ':-18,
  'Α ':-55, 'Δ ':-55, 'Λ ':-55, 'Ρ ':-18, 'Τ ':-18, 'Υ ':-18,
};
const BOLD_KERN = {
  AV:-74, VA:-74, AW:-55, AY:-92, Ta:-74, To:-74, Te:-74, Wa:-37, Yo:-74,
  ' A':-37, ' Y':-18, ' Α':-37, ' Δ':-37, ' Λ':-37, ' Υ':-18,
  'A ':-37, 'L ':-18, 'P ':-18, 'Y ':-18,
};
const ITALIC_KERN = {
  AV:-55, VA:-55, AW:-18, AY:-74, Ta:-92, To:-92, Te:-92, Wa:-18, Yo:-55,
  ' A':-37, ' Y':-18, ' Α':-37, ' Δ':-37, ' Λ':-18, ' Υ':-18,
  'A ':-37, 'F ':-18, 'L ':-18, 'P ':-37, 'Y ':-18,
  'Α ':-37, 'Δ ':-37, 'Λ ':-18,
};
const BOLD_ITALIC_KERN = {
  AV:-74, VA:-74, AW:-55, AY:-74, Ta:-37, To:-37, Te:-37, Wa:-18, Yo:-37,
  ' A':-37, ' Y':-18, ' Α':-37, ' Δ':-37, ' Λ':-37, ' Υ':-18,
  'A ':-37, 'L ':-18, 'P ':-37, 'Y ':-18,
  'Α ':-37, 'Δ ':-37, 'Λ ':-37,
};
function kerning(opts) {
  if (opts.italic) return opts.bold ? BOLD_ITALIC_KERN : ITALIC_KERN;
  return opts.bold ? BOLD_KERN : KERN;
}

export const CAP_HEIGHT = 0.716;
export const X_HEIGHT = 0.519;
export const ASCENT = 0.905;
export const DESCENT = 0.212;

function isWide(ch) {
  const c = ch.codePointAt(0);
  // Supplementary CJK ideographs use the same square-cell fallback as BMP
  // ideographs. Do not size a valid surrogate pair as a Latin unknown glyph.
  return (c >= 0x2e80 && c <= 0x9fff) || (c >= 0x20000 && c <= 0x2fffd) || (c >= 0x30000 && c <= 0x3fffd) || (c >= 0xac00 && c <= 0xd7af) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xff00 && c <= 0xffef) || (c >= 0x3000 && c <= 0x303f);
}

let canvasCtx = null;
function ctx() {
  if (canvasCtx !== null) return canvasCtx;
  try {
    if (typeof document !== 'undefined') canvasCtx = document.createElement('canvas').getContext('2d');
    else canvasCtx = false;
  } catch { canvasCtx = false; }
  return canvasCtx;
}

const cache = new Map();

// width in the same units as `size`
export function textWidth(str, size, opts = {}) {
  const family = opts.family || 'Arial';
  const key = `${family}|${opts.bold ? 1 : 0}|${opts.italic ? 1 : 0}|${str}`;
  let w1000 = cache.get(key);
  if (w1000 == null) {
    if (/^(arial|helvetica)/i.test(family) || !ctx()) {
      const tbl = opts.bold ? BOLD : REG;
      const oblique = opts.italic ? (opts.bold ? BOLD_ITALIC : ITALIC) : null;
      w1000 = 0;
      let prev = '';
      const kern = kerning(opts);
      for (const ch of str) {
        w1000 += kern[prev + ch] || 0;
        prev = ch;
        if (oblique?.[ch] != null) w1000 += oblique[ch];
        else if (tbl[ch] != null) w1000 += tbl[ch];
        else if (REG[ch] != null) w1000 += REG[ch];
        else if (isWide(ch)) w1000 += 1000;
        else w1000 += 556;
      }
    } else {
      const c = ctx();
      c.font = `${opts.italic ? 'italic ' : ''}${opts.bold ? 'bold ' : ''}1000px ${family}`;
      w1000 = c.measureText(str).width;
    }
    if (cache.size >= 8192) cache.delete(cache.keys().next().value);
    cache.set(key, w1000);
  }
  return (w1000 / 1000) * size;
}

// widths of each character (for EMF dx arrays)
export function charAdvances(str, size, opts = {}) {
  const chars = [...str], out = chars.map(ch => textWidth(ch, size, opts));
  const tableFont = /^(arial|helvetica)/i.test(opts.family || 'Arial') || !ctx();
  const kern = kerning(opts);
  for (let i = 0; i + 1 < chars.length; i++) {
    const pair = chars[i] + chars[i + 1];
    out[i] += tableFont ? (kern[pair] || 0) * size / 1000
      : textWidth(pair,size,opts) - textWidth(chars[i],size,opts) - textWidth(chars[i + 1],size,opts);
  }
  return out;
}
