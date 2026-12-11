// Font metrics. Arial and Helvetica share widths, so layout is computed from
// the Helvetica AFM tables: identical on every machine and in every export.

const REG = {
  ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333, '*': 389, '+': 584,
  ',': 278, '-': 333, '.': 278, '/': 278, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015,
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778,
  P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, '[': 278, '\\': 278, ']': 278,
  '^': 469, _: 556, '`': 333, a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222,
  m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500, '{': 334,
  '|': 260, '}': 334, '~': 584, '−': 584, '°': 400, '·': 278, '•': 350, '′': 191, '″': 355, '×': 584, '±': 584, 'μ': 556,
  'α': 578, 'β': 575, 'γ': 500, 'δ': 556, 'Δ': 668, 'λ': 500, 'π': 556, 'σ': 616, 'ν': 500, 'Ω': 768, '→': 1000, '⇌': 1000,
  '≡': 584, '≈': 584, '…': 1000, '–': 556, '—': 1000, '‡': 556, '†': 556,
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
  "⁸":333, "⁹":333, "′":188, "″":354, "‴":354, "κ":500, "η":556, "Λ":668,
  "Å":667, "≤":549, "≥":549, "τ":395, "φ":648, "ω":781, "α":578, "β":575,
  "γ":500, "δ":557, "Δ":668, "λ":500, "π":690, "σ":617, "ν":500, "Ω":748,
  "→":1000, "±":549, "μ":576, "·":333, "−":584, "°":400, "×":584,
});
Object.assign(BOLD, scriptWidths, { '℃':1000,
  "0":556, "1":556, "2":556, "3":556, "4":556, "5":556, "6":556, "7":556,
  "8":556, "9":556, "⁰":333, "¹":333, "²":333, "³":333, "⁴":333, "⁵":333,
  "⁶":333, "⁷":333, "⁸":333, "⁹":333, "′":240, "″":479, "‴":479, "κ":558,
  "η":611, "Λ":667, "Å":722, "≤":549, "≥":549, "τ":446, "φ":715, "ω":845,
  "α":615, "β":610, "γ":556, "δ":606, "Δ":719, "λ":556, "π":766, "σ":684,
  "ν":556, "Ω":802, "→":1000, "±":549, "μ":612, "·":333, "−":584, "°":400,
  "×":584, "!":333, "\"":474, "#":556, "$":556, "%":889, "&":722, "(":333,
  ")":333, "*":389, "+":584, ",":278, ".":278, "/":278, ":":333, ";":333,
  "<":584, "=":584, ">":584, "?":611, "@":975, "[":333, "\\":278, "]":333,
  "^":584, "_":556, "`":333, "{":389, "|":280, "}":389, "~":584,
});
const KERN = {"AV":-74,"VA":-74,"AW":-37,"AY":-74,"Ta":-111,"To":-111,"Te":-111,"Wa":-37,"Yo":-92};
const BOLD_KERN = {"AV":-74,"VA":-74,"AW":-55,"AY":-92,"Ta":-74,"To":-74,"Te":-74,"Wa":-37,"Yo":-74};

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
      w1000 = 0;
      let prev = '';
      const kern = opts.bold ? BOLD_KERN : KERN;
      for (const ch of str) {
        w1000 += kern[prev + ch] || 0;
        prev = ch;
        if (tbl[ch] != null) w1000 += tbl[ch];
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
  const kern = opts.bold ? BOLD_KERN : KERN;
  for (let i = 0; i + 1 < chars.length; i++) {
    const pair = chars[i] + chars[i + 1];
    out[i] += tableFont ? (kern[pair] || 0) * size / 1000
      : textWidth(pair,size,opts) - textWidth(chars[i],size,opts) - textWidth(chars[i + 1],size,opts);
  }
  return out;
}
