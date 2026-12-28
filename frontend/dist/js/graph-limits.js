// Shared by native drawing reads, commits and writes, CT files and aromatic
// matching. Character counts use UTF-16. Check UTF-8 after JSON escaping too.
// Multi-record files spend one budget, including failed parses and retries.
// Callers can reduce these limits for previews or cancel a long import.
import {tr} from './locale-core.js';
import {ITEM_RANGE} from './styles.js';
import {readTilt} from './perspective.js';

export const GRAPH_LIMITS = Object.freeze({
  chars: 64 * 1024 * 1024, lines: 2000000, records: 20000,
  atoms: 300000, bonds: 600000, entities: 1000000,
  fields: 500, checks: 20000, graphics: 20000,
  recordName: 500, key: 100, value: 100000,
  bytes: 64 * 1024 * 1024, officeBytes: 32 * 1024 * 1024,
  rings: 40000, steps: 12000000, searchMs: 3000,
});

// Imported documents can use sparse ids right up to MAX_SAFE_INTEGER.
// Wrap to the first free positive id, never round the next one into a collision.
export function nextFreeId(candidate, ...maps) {
  let id = Number.isSafeInteger(candidate) && candidate > 0 ? candidate : 1;
  while (maps.some(map => map.has(id))) id = id === Number.MAX_SAFE_INTEGER ? 1 : id + 1;
  return id;
}

// Once the highest id is present, a valid saved cursor still matters.
// Adding one to the maximum would discard that cursor and reuse early gaps.
export function nextDrawingId(high, saved, ...maps) {
  const low = high === Number.MAX_SAFE_INTEGER ? 1 : high + 1;
  return nextFreeId(Math.max(low, Number.isSafeInteger(saved) ? saved : 1), ...maps);
}

export class GraphLimitError extends Error {
  constructor(key) {
    super(key === 'cancel' ? tr('已取消导入') :
      key === 'geometry' ? tr('图稿中的位置或尺寸超出允许范围。请移回画布或缩小图形后重试。') :
      key === 'bytes' ? tr('文档超过 64 MiB，无法保存。请分成多个文档后重试。') :
      key === 'officeBytes' ? tr('绘图封装后太大') :
      ['rings', 'steps', 'searchMs'].includes(key) ?
        tr('芳香键搜索超出限额，请核对结构并改用单双键交替的形式导入。') :
        tr('结构文件超出读取限额，请拆分后再导入。'));
    this.name = 'GraphLimitError';
    this.limit = key;
    this.integrity = true; // never retry a budget failure with a permissive converter
  }
}

const now = () => globalThis.performance?.now?.() ?? Date.now();

export class GraphBudget {
  constructor(limits, signal) {
    this.left = { ...GRAPH_LIMITS };
    if (limits) for (const key of Object.keys(GRAPH_LIMITS)) {
      if (Object.hasOwn(limits, key) && Number.isSafeInteger(limits[key]) && limits[key] >= 0) {
        this.left[key] = Math.min(this.left[key], limits[key]);
      }
    }
    this.signal = signal;
    this.check();
  }
  check() {
    if (this.signal?.aborted) throw new GraphLimitError('cancel');
  }
  fit(key, n) {
    if (n > this.left[key]) throw new GraphLimitError(key);
  }
  take(key, n = 1) {
    this.fit(key, n);
    this.left[key] -= n;
  }
  // Measure active search only. Disk I/O, user interaction, UI yields and
  // large non-aromatic records do not spend the matching time budget.
  search(fn) {
    this.check();
    const start = now();
    let untilCheck = 0;
    const tick = (n = 1) => {
      if ((this.left.steps -= n) < 0) throw new GraphLimitError('steps');
      if ((untilCheck -= n) <= 0) {
        this.check();
        if (now() - start >= this.left.searchMs) throw new GraphLimitError('searchMs');
        untilCheck = 4096;
      }
    };
    tick();
    const result = fn(tick);
    this.left.searchMs -= now() - start;
    if (this.left.searchMs < 0) throw new GraphLimitError('searchMs');
    return result;
  }
}

export function graphBudget(options) {
  return options?.graphBudget instanceof GraphBudget ? options.graphBudget :
    new GraphBudget(options?.limits, options?.signal);
}

// Readers of older files can discard invalid objects or clamp dimensions.
// Never depend on that repair when recording an edit or writing a new file.
// Test the coordinates actually stored, not the rendered bounding box.
export const drawingNumber = x => Number.isFinite(x) && Math.abs(x)<1e7 ? x : null;
export const MAX_PATH_COORDS = 6002; // first x,y followed by cubic segments
export const validPathLength = n => n>=8 && n<=MAX_PATH_COORDS && (n-2)%6===0;
const inRange = (v,range) => Number.isFinite(v) && v>=range[0] && v<=range[1];
const fits = (v,delta) => drawingNumber(v)!=null && (!delta || drawingNumber(v+delta)!=null);
const badGeometry = () => { throw new GraphLimitError('geometry'); };

// Also used before inserting a translated fragment. Fail before allocating
// any target IDs, styles or attached data. No per-point arrays or clones.
export function checkDrawingGeometry(o,dx=0,dy=0) {
  if(!Number.isFinite(dx)||!Number.isFinite(dy))badGeometry();
  const point=p=>p&&fits(p.x,dx)&&fits(p.y,dy);
  const line=p=>p&&fits(p.x1,dx)&&fits(p.y1,dy)&&fits(p.x2,dx)&&fits(p.y2,dy);
  for(const a of o.atoms?.values()??[]){
    if(!point(a)||a.tilt!=null&&!readTilt(a.tilt))badGeometry();
  }
  for(const t of o.texts?.values()??[]){
    if(!point(t)||t.size!=null&&!inRange(t.size,ITEM_RANGE.textSize)||
       t.maxWidth!=null&&!inRange(t.maxWidth,ITEM_RANGE.textWidth)||
       t.lineHeight!=null&&!inRange(t.lineHeight,ITEM_RANGE.lineHeight)||
       t.rotation!=null&&!Number.isFinite(t.rotation))badGeometry();
  }
  for(const r of o.arrows?.values()??[]){
    if(!line(r)||r.curv!=null&&!inRange(r.curv,ITEM_RANGE.arrowCurve))badGeometry();
  }
  for(const g of o.graphics?.values()??[]){
    if(!g||g.lw!=null&&!inRange(g.lw,ITEM_RANGE.graphicLine))badGeometry();
    if(g.kind==='ring'||g.kind==='link')continue; // attached to atoms
    if(g.kind==='line'){
      if(!line(g))badGeometry();
    }else if(g.kind==='path'){
      const pts=g.pts;
      if(!Array.isArray(pts)||!validPathLength(pts.length))badGeometry();
      for(let i=0;i<pts.length;i+=2)if(!fits(pts[i],dx)||!fits(pts[i+1],dy))badGeometry();
    }else{
      if(!point(g)||g.rot!=null&&drawingNumber(g.rot)==null)badGeometry();
      if(g.kind==='rect'||g.kind==='ellipse'||g.kind==='bracket'){
        if(!inRange(g.w,ITEM_RANGE.box)||!inRange(g.h,ITEM_RANGE.box)||
           g.kind==='rect'&&g.r!=null&&!inRange(g.r,ITEM_RANGE.radius))badGeometry();
      }else if((g.kind!=='symbol'&&g.kind!=='orbital')||!inRange(g.size,ITEM_RANGE.symbol))badGeometry();
    }
  }
}

// Charge the actual representation. Privacy filtering, deletion of orphaned
// records and drawing-only conversions can all change these counts.
export function checkDrawingSize(o, options, writing=false) {
  const work = graphBudget(options);
  const count = k => Array.isArray(o[k]) ? o[k].length : 0;
  for (const k of ['records','atoms','bonds']) work.take(k,count(k));
  if (count('checks') > work.left.checks || count('graphics') > work.left.graphics) throw new GraphLimitError('entities');
  for (const k of ['atoms','bonds','texts','arrows','graphics','checks','records','routePlans','measurements',
    'dataGroups','repeatUnits','yieldLinks','notebook','regions']) work.take('entities',count(k));
  if (o.styles && typeof o.styles === 'object') {
    for (const k in o.styles) if (Object.hasOwn(o.styles,k)) work.take('entities');
  }
  const text = s => { if (typeof s === 'string') work.take('chars',s.length); };
  if (count('texts')) for (const t of o.texts) {
    if(writing&&t?.text?.length>100000)throw new GraphLimitError('entities');
    text(t?.text);
  }
  if (count('records')) for (const r of o.records) {
    text(r?.name);
    if(writing&&r?.name?.length>work.left.recordName)throw new GraphLimitError('entities');
    if (Array.isArray(r?.props)) {
      if (r.props.length > work.left.fields) throw new GraphLimitError('entities');
      work.take('entities',r.props.length);
      for (const pair of r.props) {
        if(writing&&(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||!pair[0]||
          typeof pair[1]!=='string'||pair[0].length>work.left.key||pair[1].length>work.left.value))
          throw new GraphLimitError('entities');
        if(Array.isArray(pair)){text(pair[0]);text(pair[1]);}
      }
    }
  }
  if(writing)checkDrawingGeometry(o);
  return work;
}

// One code unit takes at most three UTF-8 bytes. Near a boundary count the
// exact bytes in bounded blocks, without allocating a second full document.
export function checkDrawingBytes(text, work, framing = 0, measure = false) {
  const key = framing ? 'officeBytes' : 'bytes';
  const max = work.left[key] - framing;
  if (!measure && text.length <= max / 3) return;
  if (text.length > max) throw new GraphLimitError(key);
  const encoder = new TextEncoder(), buf = new Uint8Array(65536);
  let n=0;
  for (let i=0; i<text.length;) {
    const {read,written} = encoder.encodeInto(text.slice(i),buf);
    if (!read || (n+=written)>max) throw new GraphLimitError(key);
    i+=read;
  }
  return max-n;
}
