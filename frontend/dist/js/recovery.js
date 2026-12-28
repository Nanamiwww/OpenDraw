import { tr, language } from './locale-core.js';
// Copies of unsaved drawings for 文件 → 恢复未保存的绘图. The desktop app keeps
// them as files next to its settings (native document limit); a plain
// browser stores new snapshots transactionally and still reads local storage.

import { goApp } from './native-problems.js';
import { checkSnapshot, parseDrawingText } from './native-file.js';
import { Doc } from './model.js';
import { checkDrawingSize, MAX_PATH_COORDS } from './graph-limits.js';

const onDisk = () => !!goApp()?.RecoveryList;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const INDEX = 'ss.rec.index';
const DOC = 'ss.rec.doc.';

const validID = id => typeof id === 'string' && ID_RE.test(id);
const valid = (m) => m && typeof m === 'object' && validID(m.id) && Number.isFinite(m.t) && Number.isFinite(m.t0) && typeof m.session === 'string' && !!m.session;

// local storage is shared with settings and saved templates: copies may use
// about this many characters in all
const LOCAL_BUDGET = 1500000;

// Order writes from pages of the same origin. A Web Lock alone cannot
// guarantee visibility of a different renderer's localStorage cache.
function localWrite(fn) {
  const locks = globalThis.window?.navigator?.locks;
  return locks?.request ? locks.request('ss.rec.write', fn) : fn();
}

// Match the exact row that the user saw. Keep the original desktop JSON
// separate from localized display labels, including for orphaned drawings.
const observed = new WeakMap();
// The list can already contain a replacement before the save dialog closes.
// Remember the last receipt issued to this editor, independently of that list.
const written = new Map();
function sameReceipt(a, b) {
  if (!a || !b) return false;
  if (typeof a === 'string' || typeof b === 'string') return a === b;
  return a.record === b.record && a.body === b.body && a.key === b.key && a.value === b.value;
}
function changedCopy(id) {
  written.set(id, null); // protect this id without retaining its old body
  throw Object.assign(Error(tr('备份不存在')), { recoveryConflict: true });
}

// Unindexed legacy records need a drawing the native reader can rebuild.
// A missing atoms array is normal for sketches consisting solely of text,
// arrows or graphics. Don't turn a malformed envelope into a legacy drawing.
function recoveryCounts(raw) {
  const legacy = raw.format == null;
  if (legacy && ['format','requires','drawing','minimumReader'].some(k => Object.hasOwn(raw,k))) return null;
  // cleanGraphic truncates oversized paths in permissive legacy reads.
  // Such a path alone cannot establish that an unknown file is a drawing.
  const oversized = g => g?.kind === 'path' && Array.isArray(g.pts) && g.pts.length > MAX_PATH_COORDS;
  if (legacy && raw.graphics?.some(oversized)) {
    checkDrawingSize(raw);
    raw = { ...raw, graphics: raw.graphics.filter(g => !oversized(g)) };
  }
  const doc = Doc.fromJSON(raw);
  if (legacy && !doc.atoms.size && !doc.arrows.size && !doc.graphics.size &&
      !Array.from(doc.texts.values()).some(t => t.text)) return null;
  return { atoms: doc.atoms.size, texts: doc.texts.size, arrows: doc.arrows.size + doc.graphics.size };
}

// Store the document and its description together. In particular the
// comparison and the mutation below must be in one readwrite transaction.
// No Web Locks, BroadcastChannel messages or timers are needed for safety.
let opening;
function database() {
  if (opening) return opening;
  let factory;
  try { factory = globalThis.window?.indexedDB; } catch { return null; }
  if (!factory) return null;
  opening = new Promise((resolve, reject) => {
    const request = factory.open('OpenDraw.Recovery', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('copies', { keyPath: 'id' });
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); opening = null; };
      db.onclose = () => { opening = null; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    opening = null;
    // Some private contexts expose IndexedDB but deny access to it.
    if (error.name === 'SecurityError' || error.name === 'InvalidStateError') return null;
    throw error;
  });
  return opening;
}

async function access(write, fn, id = null) {
  const db = await database();
  if (!db) return fn(null, []);
  return new Promise((resolve, reject) => {
    const tx = db.transaction('copies', write ? 'readwrite' : 'readonly');
    const store = tx.objectStore('copies');
    const req = id == null ? store.getAll() : store.get(id);
    let result, failure;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure || tx.error || new Error(tr('备份不存在')));
    req.onsuccess = () => {
      try { result = fn(store, id == null ? req.result : req.result ? [req.result] : []); }
      catch (e) { failure = e; tx.abort(); }
    };
  });
}

function storedMeta(row) {
  if (!validID(row?.id)) return null;
  const text = typeof row.doc === 'string' ? row.doc : '';
  if (text && valid(row.meta) && row.id === row.meta.id) {
    const m = { ...row.meta, size: text.length };
    try {
      observed.set(m, { record: JSON.stringify(m), body: text });
      return m;
    } catch { /* invalid metadata must not mask an intact body */ }
  }
  // Match the old localStorage fallback: recover the body independently.
  // Do not repair, expire, or overwrite an orphan just because it was listed.
  let counts;
  if (text && text.length <= LOCAL_BUDGET) {
    try { counts = recoveryCounts(parseDrawingText(text)); } catch { /* show for manual removal */ }
  }
  const m = { id:row.id, session:'unindexed-'+row.id, unindexed:true, t0:0, t:0,
    state:'unknown', name:counts?tr('未编入索引的绘图'):tr('备份已损坏'),
    size:text.length, ...counts, ...(counts?{}:{damaged:true}) };
  // Bind a manual removal to the damaged header too. Exotic non-text
  // payloads cannot safely be compared and are never automatically removed.
  if (row.doc == null || typeof row.doc === 'string') {
    try {
      const key = JSON.stringify({meta:row.meta, doc:row.doc==null?row.doc:'text'});
      observed.set(m, {record:'orphan:'+key, body:row.doc});
    } catch { /* unrepresentable header: read-only */ }
  }
  return m;
}

// Old browser versions wrote one shared index. A stale renderer can
// overwrite unrelated rows in that index even when Web Locks are used.
// Leave it read-only. Each new copy commits its header and body together
// in one key, so another page cannot discard the owner's heartbeat by
// rewriting the description of a different document.
const COPY = 'ss.rec.copy.';

// A page can still see a superseded physical key for a short time after
// another renderer removed it. Recording a prompt must never rewrite its
// body or change an independent 'discarded' / 'restored' decision.
const STATUS = 'ss.rec.status.', NOTICE = 'ss.rec.notice.';
const statusKeys = ['state','t0','t','beat','prompted'];
const stamp = (m, size) => JSON.stringify([m.session,m.inst,m.revision,m.t0,m.t,size]);
function clearStatus(id) {
  localStorage.removeItem(STATUS+id);
  localStorage.removeItem(NOTICE+id);
}
function localMeta(meta, size) {
  const current = { ...meta, size }, token = stamp(meta,size);
  const raw = localStorage.getItem(STATUS+meta.id);
  if (raw) {
    try {
      const status = JSON.parse(raw);
      if (status?.token === token) {
        const updated = { ...current };
        for (const k of statusKeys) if (Object.hasOwn(status,k)) updated[k] = status[k];
        if (valid(updated)) Object.assign(current,updated);
      }
    } catch { /* a damaged status must not hide a recoverable drawing */ }
  }
  if (localStorage.getItem(NOTICE+meta.id) === token) current.prompted = true;
  return current;
}

function markLocal(next, row, notice) {
  let base = row.meta;
  if (row.legacy) {
    const index = JSON.parse(localStorage.getItem(INDEX)||'[]');
    base = Array.isArray(index) && index.findLast(m=>valid(m)&&m.id===next.id);
  }
  if (!valid(base) || base.id!==next.id || base.session!==next.session)
    throw new Error(tr('无效的备份'));
  const token = stamp(base,row.body.length);
  if (notice) localStorage.setItem(NOTICE+next.id,token);
  else {
    const status = { token };
    for (const k of statusKeys) if (Object.hasOwn(next,k)) status[k] = next[k];
    localStorage.setItem(STATUS+next.id,JSON.stringify(status));
    if (next.prompted === false) localStorage.removeItem(NOTICE+next.id);
  }
  return next;
}

// Only status keys can arrive late. Do not copy names or drawing data
// into them. Drop these keys too once the removal is visible locally.
globalThis.window?.addEventListener?.('storage',ev=>{
  if (ev.newValue!==null || !ev.key) return;
  const prefix = ev.key.startsWith(COPY) ? COPY : ev.key.startsWith(DOC) ? DOC : null;
  if (!prefix) return;
  const id = ev.key.slice(prefix.length);
  try { if (validID(id) && !localRecord(id)) clearStatus(id); } catch { /* storage unavailable */ }
});
function localRecord(id) {
  const record = localStorage.getItem(COPY + id);
  if (record != null) {
    const end = record.indexOf('\n');
    if (end !== -1) {
      let meta;
      try { meta = JSON.parse(record.slice(0, end)); } catch { /* recover the body below */ }
      return { meta, body: record.slice(end + 1), key: COPY + id, value: record };
    }
  }
  const body = localStorage.getItem(DOC + id);
  return body == null ? null : { legacy: true, body, key: DOC + id, value: body };
}

const local = {
  list() {
    let a;
    try { a = JSON.parse(localStorage.getItem(INDEX) || '[]'); } catch { a = []; }
    const entries = new Map((Array.isArray(a) ? a : []).filter(valid).map(m => [m.id, m]));
    const ids = new Set();
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const prefix = key?.startsWith(COPY) ? COPY : key?.startsWith(DOC) ? DOC : null;
      if (prefix && validID(key.slice(prefix.length))) ids.add(key.slice(prefix.length));
    }
    const found = [];
    const remember = (m, row) => {
      observed.set(m, { legacy: true, record: JSON.stringify(m), body: row.body, key: row.key, value: row.value });
      found.push(m);
    };
    for (const id of ids) {
      const row = localRecord(id);
      if (!row) continue;
      const text = row.body;
      const meta = row.legacy ? entries.get(id) : row.meta;
      if (valid(meta) && meta.id === id) {
        remember(localMeta(meta, text.length), row);
        continue;
      }
      // A broken header or an old document without an index is still
      // recoverable. Never repair or evict a document while listing it.
      let counts;
      try { counts = recoveryCounts(parseDrawingText(text)); } catch { continue; }
      if (!counts) continue;
      remember({id,session:'unindexed-'+id,unindexed:true,t0:0,t:0,state:'unknown',
        name:tr('未编入索引的绘图'),size:text.length,...counts}, row);
    }
    return found;
  },
  put(meta, doc, heartbeat = false) {
    const previous = localRecord(meta.id);
    if (!doc && !previous) throw new Error(tr('备份不存在'));
    if (!doc && !heartbeat) return markLocal(meta, previous, false);
    // A delayed deletion must only be able to touch the old physical key.
    // This also applies to resuming an idle tab without editing the drawing.
    const rotated = heartbeat || (!!doc && (meta.revision > 1 || !!previous));
    const next = rotated ? { ...meta, id: newSessionId() + '_' + newSessionId() } : meta;
    if (rotated && localRecord(next.id)) throw new Error(tr('无效的备份'));
    if (doc) {
      const used = local.list().reduce((n, m) => n + (m.id === meta.id ? 0 : m.size), 0);
      if (used + doc.length > LOCAL_BUDGET) throw new Error(tr('浏览器恢复空间不足。请先将文档保存到本机'));
    }
    // A quota failure here leaves the previous key, including its metadata,
    // untouched. A heartbeat also creates a new physical key.
    clearStatus(next.id);
    const key = COPY + next.id, body = doc || previous.body, value = JSON.stringify(next) + '\n' + body;
    localStorage.setItem(key, value);
    observed.set(next, { legacy:true, record:JSON.stringify({ ...next, size:body.length }), body, key, value });
    if (rotated && previous) local.remove(meta.id, previous);
    return next;
  },
  get(id) {
    const row = localRecord(id);
    if (!row) throw new Error(tr('备份不存在'));
    return row.body;
  },
  remove(id, previous) {
    // Different generations can have the same ID in two different keys.
    // Drop only the physical record that was observed.
    if (localStorage.getItem(previous.key) !== previous.value) return false;
    localStorage.removeItem(previous.key);
    clearStatus(id);
    return true;
  },
};

export const recoveryStore = {
  get onDisk() { return onDisk(); },
  // Successful save and discard may affect only copies issued to this page.
  // An id restored after an earlier clean-up is not a current receipt.
  owned(meta) { return written.has(meta.id) && this.unchanged(meta); },
  unchanged(meta) {
    if (!written.has(meta.id)) return true;
    if (sameReceipt(written.get(meta.id), observed.get(meta))) return true;
    written.set(meta.id, null);
    return false;
  },
  async importLegacy(entry) {
    if (!entry.doc || entry.saved != null && entry.saved !== false) return false;
    const text = JSON.stringify(entry.doc);
    checkSnapshot(text);
    const counts = recoveryCounts(entry.doc);
    if (!counts || !(counts.atoms || counts.texts || counts.arrows)) return false;
    const t = Number.isFinite(entry.t) ? entry.t : Date.now();
    // Keep the original age for retention, but never overwrite an earlier
    // migration or an unrelated snapshot with the same millisecond.
    await this.put({ id: 'legacy_' + newSessionId(), session: 'legacy', t0: t, t,
      name: String(entry.name || '未命名').slice(0, 200), ...counts, size: text.length, state: 'open' }, text);
    return true;
  },
  async identifyWindow(id) {
    // Older desktop clients and ordinary browsers rely on heartbeats.
    try {
      const source=await goApp()?.RecoveryWindow?.(id);
      return typeof source==='string' && /^s[a-z0-9]{8,20}$/.test(source) && source!==id ? source : '';
    } catch { return ''; }
  },
  // newest first
  async list() {
    let metas = [];
    if (onDisk()) {
      for (const s of (await goApp().RecoveryList()) || []) {
        try {
          const entry=JSON.parse(s);
          if(entry?.unindexed&&!entry.name)entry.name=tr('未编入索引的绘图');
          if (valid(entry)) { observed.set(entry, s); metas.push(entry); }
        } catch { /* skip a damaged entry */ }
      }
    } else {
      metas = await access(false, (_, rows) => {
        const recent = rows.map(storedMeta).filter(Boolean);
        const ids = new Set(recent.map(m => m.id));
        for (const m of local.list()) {
          if (ids.has(m.id)) continue;
          recent.push(m);
        }
        return recent;
      });
    }
    return metas.filter(valid).sort((a, b) => b.t - a.t);
  },
  // doc: the document as JSON text; '' updates the description only
  async put(meta, doc = '', { heartbeat = false, previous } = {}) {
    if (!valid(meta)) throw new Error(tr('无效的备份'));
    // The editor passes null for a fresh slot and its actual receipt for
    // every subsequent full write or heartbeat, not a newly enumerated row.
    const before = previous && observed.get(previous);
    if (previous && (previous.unindexed || previous.id !== meta.id || !before)) changedCopy(meta.id);
    if (onDisk()) {
      if (previous && typeof before !== 'string') changedCopy(meta.id);
      const row = await goApp().RecoveryCommit(meta.id, before || '', JSON.stringify(meta), doc || '');
      if (!row) changedCopy(meta.id);
      observed.set(meta, row);
      if (previous !== undefined) written.set(meta.id, row);
      return meta;
    }
    const value = await localWrite(() => access(true, (store, rows) => {
      const old = rows.find(r => r.id === meta.id);
      const legacy = !store || (!old && !!localRecord(meta.id));
      if (previous !== undefined) {
        const current = legacy ? local.list().find(m=>m.id===meta.id) : storedMeta(old);
        if (previous ? !sameReceipt(before, observed.get(current)) : !!old || !!localRecord(meta.id))
          changedCopy(meta.id);
      }
      if (legacy) return local.put(meta, doc, heartbeat);
      if (!doc && (!old || typeof old.doc!=='string' || !old.doc)) throw new Error(tr('备份不存在'));
      if (old && storedMeta(old)?.unindexed) changedCopy(meta.id);
      if (doc) {
        const used = rows.reduce((n, r) => n + (r.id === meta.id || typeof r.doc !== 'string' ? 0 : r.doc.length), 0)
          + local.list().reduce((n, r) => n + r.size, 0);
        if (used + doc.length > LOCAL_BUDGET) throw new Error(tr('浏览器恢复空间不足。请先将文档保存到本机'));
      }
      const row = { id: meta.id, meta, doc: doc || old.doc };
      store.put(row);
      return storedMeta(row);
    }));
    if (previous !== undefined) {
      if (previous && value.id !== previous.id) written.delete(previous.id);
      written.set(value.id, observed.get(value));
    }
    return value;
  },
  // The source can have changed since a dialog, reminder or pruning
  // pass enumerated it. An old row must never affect the new revision.
  async change(meta, fields = null) {
    const before = observed.get(meta);
    if (!before || !valid(meta)) return false;
    const next = fields === null ? null : { ...meta, ...fields };
    if (next && (next.id !== meta.id || next.session !== meta.session || meta.unindexed)) return false;
    if (onDisk()) {
      const app = goApp();
      if (!app.RecoveryChange) return false;
      const ok = await app.RecoveryChange(meta.id, before, next ? JSON.stringify(next) : '');
      if (ok && (!next || fields.state)) written.delete(meta.id);
      return ok;
    }
    const ok = await localWrite(() => access(true, (store, [row]) => {
      if (row) {
        const current = storedMeta(row);
        if (!current || before.legacy || !sameReceipt(before,observed.get(current))) return false;
        if (next) store.put({ ...row, meta: next });
        else store.delete(meta.id);
      } else {
        if (!before.legacy) return false;
        const current = local.list().find(m => m.id === meta.id);
        const after = observed.get(current);
        if (!after || after.record !== before.record || after.key !== before.key || after.value !== before.value) return false;
        if (next) markLocal(next, localRecord(meta.id), fields.prompted===true && Object.keys(fields).length===1);
        else return local.remove(meta.id, before);
      }
      return true;
    }, meta.id));
    if (ok && (!next || fields.state)) written.delete(meta.id);
    return ok;
  },
  // Preview and restore must use the same observed row. Never read the
  // latest body by ID and show it under an earlier title or timestamp.
  async readObserved(meta) {
    const before = observed.get(meta);
    if (!before || !valid(meta) || meta.damaged) return null;
    if (onDisk()) {
      const app = goApp();
      if (typeof before !== 'string' || !app.RecoveryRead) return null;
      return (await app.RecoveryRead(meta.id, before)) || null;
    }
    return access(false, (_, [row]) => {
      if (!!row === !!before.legacy) return null;
      const current = row ? storedMeta(row) : local.list().find(m => m.id === meta.id);
      const after = observed.get(current);
      return after && before.record === after.record && before.body === after.body &&
        before.key === after.key && before.value === after.value ? after.body : null;
    }, meta.id);
  },
  async get(id) {
    if (!validID(id)) throw new Error(tr('无效的备份'));
    if (onDisk()) return goApp().RecoveryGet(id);
    return access(false, (_, [row]) => row ? (typeof row.doc==='string'?row.doc:null) : local.get(id), id);
  },
};

export function newSessionId() {
  return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// "今天 14:32", "昨天 09:05", "10月21日 14:32", "2025年10月21日 14:32"
export function recoveryTime(t) {
  if (!t) return tr('时间未知');
  const d = new Date(t), now = new Date();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (diff === 0) return tr('今天 {0}', hm);
  if (diff === 1) return tr('昨天 {0}', hm);
  if (!language().startsWith('zh')) return d.toLocaleDateString(language(),{year:d.getFullYear()===now.getFullYear()?undefined:'numeric',month:'short',day:'numeric'})+' '+hm;
  return `${d.getFullYear() !== now.getFullYear() ? d.getFullYear() + '年' : ''}${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
}
