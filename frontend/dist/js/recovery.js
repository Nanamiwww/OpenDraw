// Copies of unsaved drawings for 文件 → 恢复未保存的绘图. The desktop app keeps
// them as files next to its settings (native document limit); a plain
// browser uses local storage.

const goApp = () => (window.go && window.go.main && window.go.main.App) || null;
const onDisk = () => !!goApp()?.RecoveryList;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const INDEX = 'ss.rec.index';
const DOC = 'ss.rec.doc.';

const valid = (m) => m && typeof m === 'object' && ID_RE.test(m.id) && Number.isFinite(m.t) && Number.isFinite(m.t0) && typeof m.session === 'string';

// local storage is shared with settings and saved templates: copies may use
// about this many characters in all
const LOCAL_BUDGET = 1500000;

const local = {
  list() {
    let a;
    try { a = JSON.parse(localStorage.getItem(INDEX) || '[]'); } catch { a = []; }
    if (!Array.isArray(a)) a = [];
    // A damaged or stale index (including concurrent writes in two tabs)
    // must not delete recoverable drawings. Enumerating backups is read-only.
    const entries = new Map(a.filter(valid).map(m=>[m.id,m]));
    const found = [];
    for (let i=0; i<localStorage.length; i++) {
      const key=localStorage.key(i);
      if (!key?.startsWith(DOC)) continue;
      const id=key.slice(DOC.length);
      if (!ID_RE.test(id)) continue;
      const text=localStorage.getItem(key);
      if (text == null) continue;
      if (entries.has(id)) {found.push({...entries.get(id),size:text.length});continue;}
      let raw;
      try {raw=JSON.parse(text);} catch {continue;}
      if (raw?.format!=='StructureStudio' || !Array.isArray(raw.atoms)) continue;
      found.push({id,session:'unindexed-'+id,unindexed:true,t0:0,t:0,state:'unknown',
        name:'未编入索引的绘图',size:text.length,atoms:raw.atoms.length,
        texts:Array.isArray(raw.texts)?raw.texts.length:0,arrows:Array.isArray(raw.arrows)?raw.arrows.length:0});
    }
    return found;
  },
  put(meta, doc) {
    const key = DOC + meta.id;
    const previous = localStorage.getItem(key);
    const list = local.list().filter((m) => m.id !== meta.id);
    if (doc) {
      const used = list.reduce((n, m) => n + (Number.isFinite(m.size) ? m.size : (localStorage.getItem(DOC + m.id) || '').length), 0);
      if (used + doc.length > LOCAL_BUDGET) throw new Error('浏览器恢复空间不足。请先将文档保存到本机');
      localStorage.setItem(key, doc);
    } else if (previous == null) throw new Error('备份不存在');
    list.push(meta);
    try { localStorage.setItem(INDEX, JSON.stringify(list)); } catch (e) {
      if (doc && localStorage.getItem(key)===doc) {
        if (previous == null) localStorage.removeItem(key);
        else localStorage.setItem(key,previous);
      }
      throw e;
    }
  },
  get(id) {
    const s = localStorage.getItem(DOC + id);
    if (s == null) throw new Error('备份不存在');
    return s;
  },
  remove(id) {
    localStorage.removeItem(DOC + id);
    localStorage.setItem(INDEX, JSON.stringify(local.list().filter((m) => m.id !== id)));
  },
};

export const recoveryStore = {
  get onDisk() { return onDisk(); },
  // newest first
  async list() {
    let metas = [];
    if (onDisk()) {
      for (const s of (await goApp().RecoveryList()) || []) {
        try { metas.push(JSON.parse(s)); } catch { /* skip a damaged entry */ }
      }
    } else metas = local.list();
    return metas.filter(valid).sort((a, b) => b.t - a.t);
  },
  // doc: the document as JSON text; '' updates the description only
  async put(meta, doc = '') {
    if (!valid(meta)) throw new Error('无效的备份');
    if (onDisk()) return goApp().RecoveryPut(meta.id, JSON.stringify(meta), doc || '');
    return local.put(meta, doc);
  },
  async get(id) {
    if (!ID_RE.test(id)) throw new Error('无效的备份');
    return onDisk() ? goApp().RecoveryGet(id) : local.get(id);
  },
  async remove(id) {
    if (!ID_RE.test(id)) return;
    return onDisk() ? goApp().RecoveryDelete(id) : local.remove(id);
  },
};

export function newSessionId() {
  return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// "今天 14:32", "昨天 09:05", "10月21日 14:32", "2025年10月21日 14:32"
export function recoveryTime(t) {
  if (!t) return '时间未知';
  const d = new Date(t), now = new Date();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (diff === 0) return `今天 ${hm}`;
  if (diff === 1) return `昨天 ${hm}`;
  return `${d.getFullYear() !== now.getFullYear() ? d.getFullYear() + '年' : ''}${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
}
