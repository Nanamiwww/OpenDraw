// Publisher drawing-style templates ("document settings").
// All dimensions are in typographic points (1 pt = 1/72 in), bond spacing is
// a percentage of the bond length — the same convention ChemDraw uses.

export const STYLE_KEYS = ['bondLength', 'lineWidth', 'boldWidth', 'marginWidth', 'hashSpacing', 'bondSpacing', 'labelFont', 'labelSize', 'captionFont', 'captionSize'];

export const PRESETS = [
  {
    id: 'acs1996', name: 'ACS 1996', short: 'ACS',
    publisher: 'American Chemical Society',
    desc: 'ACS Document 1996：JACS、JOC、Org. Lett. 等 ACS 期刊；Chin. J. Chem.、J. Chin. Chem. Soc. 也要求此设置。',
    bondLength: 14.4, lineWidth: 0.6, boldWidth: 2.0, marginWidth: 1.6, hashSpacing: 2.5, bondSpacing: 18,
    labelFont: 'Arial', labelSize: 10, captionFont: 'Arial', captionSize: 10,
    columns: [8.47, 17.78], source: 'ACS Document 1996 设置；ACS 作者指南（单栏 ≤ 240 pt，双栏 ≤ 504 pt）',
  },
  {
    id: 'rsc', name: 'RSC', short: 'RSC',
    publisher: 'Royal Society of Chemistry',
    desc: 'RSC 期刊（Chem. Sci.、OBC、J. Mater. Chem. 等）作者指南给出的结构式设置。',
    bondLength: 12.2, lineWidth: 0.5, boldWidth: 1.6, marginWidth: 1.25, hashSpacing: 1.8, bondSpacing: 20,
    labelFont: 'Arial', labelSize: 7, captionFont: 'Arial', captionSize: 7,
    columns: [8.3, 17.1], source: 'RSC 作者指南：Figures, graphics, images',
  },
  {
    id: 'wiley', name: 'Wiley 标准', short: 'Wiley',
    publisher: 'Wiley',
    desc: 'Wiley 作者服务“Preparing Chemical Structures”标准（反应箭头上下文字建议 7 pt）。',
    bondLength: 12.6, lineWidth: 0.6, boldWidth: 1.75, marginWidth: 1.0, hashSpacing: 1.8, bondSpacing: 18,
    labelFont: 'Arial', labelSize: 9, captionFont: 'Arial', captionSize: 9,
    columns: null, source: 'Wiley Author Services「Preparing Chemical Structures」',
  },
  {
    id: 'angew', name: 'Wiley-VCH (Angewandte)', short: 'Angew',
    publisher: 'Wiley-VCH',
    desc: 'Angewandte Chemie 提供的 ChemDraw 模板尺寸；按此尺寸绘制，排版时由编辑部缩放到栏宽（成品文字约 7–8 pt）。',
    bondLength: 17, lineWidth: 0.75, boldWidth: 2.6, marginWidth: 2, hashSpacing: 2.6, bondSpacing: 18,
    labelFont: 'Arial', labelSize: 12, captionFont: 'Arial', captionSize: 12,
    columns: null, source: 'Wiley-VCH 期刊作者指南 Graphics FAQ（ChemDraw 设置）',
  },
  {
    id: 'nature', name: 'Nature', short: 'Nature',
    publisher: 'Springer Nature',
    desc: 'Nature 系列期刊化学结构样式指南（标签 6 pt，正文说明文字 6–6.5 pt）。',
    bondLength: 10.8, lineWidth: 0.595, boldWidth: 1.559, marginWidth: 1.191, hashSpacing: 1.701, bondSpacing: 18,
    labelFont: 'Arial', labelSize: 6, captionFont: 'Arial', captionSize: 6.5,
    columns: [8.9, 18.3], source: 'Nature《Style guide for chemical structures》',
  },
  {
    id: 'thieme', name: 'Thieme (Synthesis/Synlett)', short: 'Thieme',
    publisher: 'Thieme',
    desc: 'Synthesis / Synlett 最终尺寸（无需再缩到 69%）。',
    bondLength: 10.12, lineWidth: 0.567, boldWidth: 1.389, marginWidth: 0.907, hashSpacing: 1.757, bondSpacing: 18,
    labelFont: 'Arial', labelSize: 6, captionFont: 'Arial', captionSize: 6,
    columns: [8.3, 17.3], source: 'Synthesis / Synlett Instructions for Authors',
  },
  {
    id: 'slides', name: '演示文稿 / 海报', short: 'PPT',
    publisher: '通用',
    desc: '保持 ACS 比例、整体放大 2 倍，适合 PPT 与海报。',
    bondLength: 28.8, lineWidth: 1.2, boldWidth: 4, marginWidth: 3.2, hashSpacing: 5, bondSpacing: 18,
    labelFont: 'Arial', labelSize: 20, captionFont: 'Arial', captionSize: 20,
    columns: null, source: '基于 ACS 1996 等比放大',
  },
];

export const DEFAULT_PRESET_ID = 'acs1996';

const CUSTOM_KEY = 'ss.customStyles';

export function presetById(id) {
  return PRESETS.find((p) => p.id === id) || loadCustomStyles().find((p) => p.id === id) || null;
}

// Style values may come from documents or the clipboard: keep numbers finite and
// in a sane range and font names to plain names.
const NUM_RANGE = {
  bondLength: [2, 300], lineWidth: [0.05, 20], boldWidth: [0.1, 40], marginWidth: [0, 40],
  hashSpacing: [0.3, 40], bondSpacing: [5, 60], labelSize: [2, 200], captionSize: [2, 200],
};
const FONT_RE = /^[\p{L}\p{N} ._-]{1,48}$/u;
export function safeFontName(n, fallback = 'Arial') { return typeof n === 'string' && FONT_RE.test(n.trim()) ? n.trim() : fallback; }
const clampNum = (v, [lo, hi], dflt) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : dflt; };
const shortText = (v, d) => (v == null ? d : String(v).slice(0, 80));

export function makeStyle(src) {
  const base = PRESETS[0];
  const s = { id: shortText(src?.id, 'custom') || 'custom', name: shortText(src?.name, '自定义') || '自定义' };
  for (const k of STYLE_KEYS) {
    const v = src && src[k] != null ? src[k] : base[k];
    s[k] = NUM_RANGE[k] ? clampNum(v, NUM_RANGE[k], base[k]) : safeFontName(v, base[k]);
  }
  const cols = src && 'columns' in src ? src.columns : null;
  s.columns = Array.isArray(cols) && cols.length === 2 && cols.every((c) => Number.isFinite(Number(c)) && c > 0) ? cols.map(Number) : null;
  s.chainAngle = 120;
  return s;
}

export function defaultStyle() { return makeStyle(presetById(DEFAULT_PRESET_ID)); }

export function styleEquals(a, b) {
  if (!a || !b) return false;
  return STYLE_KEYS.every((k) => (typeof a[k] === 'number' ? Math.abs(a[k] - b[k]) < 1e-6 : a[k] === b[k]));
}

// Which preset a style matches (by values), if any.
export function matchPreset(style) {
  return [...PRESETS, ...loadCustomStyles()].find((p) => styleEquals(p, style)) || null;
}

export function loadCustomStyles() {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x) => x && x.id && x.name).map((x) => ({ ...makeStyle(x), custom: true, desc: shortText(x.desc, ''), source: '自定义' })) : [];
  } catch { return []; }
}

export function saveCustomStyle(style) {
  const list = loadCustomStyles();
  const s = makeStyle(style);
  s.id = style.id && style.id.startsWith('custom-') ? style.id : 'custom-' + Date.now().toString(36);
  s.name = style.name || '自定义样式';
  s.custom = true;
  s.desc = style.desc || '用户自定义样式';
  s.source = '自定义';
  const i = list.findIndex((x) => x.id === s.id);
  if (i >= 0) list[i] = s; else list.push(s);
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
  return s;
}

export function deleteCustomStyle(id) {
  const list = loadCustomStyles().filter((x) => x.id !== id);
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

export function allStyles() { return [...PRESETS, ...loadCustomStyles()]; }

// Derived drawing metrics
export function metrics(style) {
  const bl = style.bondLength;
  return {
    bl,
    lw: style.lineWidth,
    bold: style.boldWidth,
    margin: style.marginWidth,
    hash: style.hashSpacing,
    spacing: (style.bondSpacing / 100) * bl,
    font: fontStack(style.labelFont),
    fontName: style.labelFont,
    size: style.labelSize,
    capFont: fontStack(style.captionFont),
    capFontName: style.captionFont,
    capSize: style.captionSize,
    headLen: Math.max(bl * 0.42, style.lineWidth * 6),
    headHalf: Math.max(bl * 0.15, style.lineWidth * 2.2),
  };
}

export const cjkGlyph = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u2e80-\u303f\uff00-\uffef]/u;

// Single-face file formats cannot express the CSS font fallback list.
export function documentFontFace(family, ch) {
  if (!cjkGlyph.test(ch)) return family;
  const cp = ch.codePointAt(0);
  if (cp >= 0x20000 && /^(Arial|Helvetica|Calibri|Aptos|Times New Roman|Times|Georgia|Liberation (Sans|Serif)|sans-serif|serif|Microsoft YaHei|微软雅黑|SimSun|宋体)$/i.test(family)) {
    if (cp <= 0x2ebe0) return 'SimSun-ExtB';
    if ((cp >= 0x2ebf0 && cp <= 0x2ee5d) || (cp >= 0x30000 && cp <= 0x323af)) return 'SimSun-ExtG';
  }
  if (/^(Arial|Helvetica|Calibri|Aptos|Liberation Sans|sans-serif)$/i.test(family)) return 'Microsoft YaHei';
  if (/^(Times New Roman|Times|Georgia|Liberation Serif|serif)$/i.test(family)) return 'SimSun';
  return family;
}

export function fontStack(name) {
  const n = safeFontName(name);
  const serif = /times|georgia|serif|simsun|宋体|宋體|明朝|明體|songti|mingliu/i.test(n) && !/sans/i.test(n);
  const latin = serif ? ['Times New Roman', 'Times', 'Liberation Serif'] : ['Arial', 'Helvetica', 'Liberation Sans'];
  const cjk = serif ? ['Noto Serif CJK SC', 'Source Han Serif SC', 'Songti SC', 'SimSun']
    : ['Microsoft YaHei', 'PingFang SC', 'Noto Sans CJK SC', 'Source Han Sans SC'];
  const faces = [...new Set([n, ...latin, ...cjk, 'SimSun-ExtB', 'SimSun-ExtG'])];
  return faces.map(f => f.includes(' ') ? '"' + f + '"' : f).concat(serif ? 'serif' : 'sans-serif').join(', ');
}
