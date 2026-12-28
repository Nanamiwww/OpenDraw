import { tr } from './locale-core.js';
import { safeFontName } from './styles.js';

export const MAX_TEXT_RUNS = 4096;
const fields = ['bold','italic','font','color','script'];
const hasStyle = style => fields.some(k => style[k] !== undefined);
const sameStyle = (a,b) => fields.every(k => a[k] === b[k]);

export function textStyle(style = {}) {
  const out = {};
  for (const k of ['bold','italic']) if (typeof style[k] === 'boolean') out[k] = style[k];
  const font = safeFontName(style.font,'');
  if (font) out.font = font;
  if (typeof style.color === 'string' && /^#[\da-f]{6}$/i.test(style.color)) out.color = style.color.toLowerCase();
  if (['normal','sub','super'].includes(style.script)) out.script = style.script;
  return out;
}

// Ranges use JavaScript string offsets (UTF-16), including newlines. Never
// separate the surrogate pair of a symbol when reading an external document.
function boundary(text,n) {
  n = Math.max(0,Math.min(text.length,n));
  return n > 0 && /[\uDC00-\uDFFF]/.test(text[n] || '') && /[\uD800-\uDBFF]/.test(text[n-1]) ? n-1 : n;
}

export function normalizeTextRuns(text,runs) {
  if (!Array.isArray(runs)) return [];
  return mergeRuns(text,runs.slice(0,MAX_TEXT_RUNS));
}

function mergeRuns(text,runs) {
  const valid=[];
  for (const r of runs) {
    if (!r || !Number.isSafeInteger(r.start) || !Number.isSafeInteger(r.end)) continue;
    const start=boundary(text,r.start), end=boundary(text,r.end);
    const style=textStyle(r);
    if (start<end && hasStyle(style)) valid.push({start,end,...style});
  }
  valid.sort((a,b)=>a.start-b.start);
  const out=[];
  for (const r of valid) {
    const prev=out.at(-1);
    if (prev) r.start=Math.max(prev.end,r.start);
    if (r.start>=r.end) continue;
    if (prev && prev.end===r.start && sameStyle(prev,r)) prev.end=r.end;
    else out.push(r);
  }
  return out;
}

// Include plain gaps. Editing and inline preview need the same boundaries.
export function selectedTextRuns(text,runs,start,end) {
  const out=[];
  let at=start;
  for (const r of runs) {
    if (r.end<=at) continue;
    if (r.start>=end) break;
    if (r.start>at) out.push({start:at,end:r.start});
    const last=Math.min(end,r.end);
    out.push({...r,start:Math.max(at,r.start),end:last});
    at=last;
  }
  if (at<end) out.push({start:at,end});
  return out;
}

// Untouched characters keep their own overrides. Pasted ranges are relative
// to the first inserted character; plain typing can supply the caret style.
export function replaceTextRuns(text,runs,start,end,inserted,insertedRuns=[]) {
  const shift=inserted.length-(end-start), out=[];
  for (const r of runs) {
    if (r.start<start) out.push({...r,end:Math.min(r.end,start)});
    if (r.end>end) out.push({...r,start:Math.max(r.start,end)+shift,end:r.end+shift});
  }
  for (const r of insertedRuns) out.push({...r,start:start+r.start,end:start+r.end});
  const result=mergeRuns(text.slice(0,start)+inserted+text.slice(end),out);
  if (result.length>MAX_TEXT_RUNS) throw new RangeError(tr('每段文字最多支持 {0} 个字符样式区间', MAX_TEXT_RUNS));
  return result;
}
