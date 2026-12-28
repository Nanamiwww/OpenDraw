import { tr, listSep } from './i18n.js';
// Keys pressed over an atom or a bond, in the ChemDraw habit: a letter sets the
// label, a digit grows the structure. The user can add or change label keys.
import { v } from './util.js';
import { newBondAngle, freeDirection, circumradius, ringOnBond, mergeTemplate } from './layout.js';
import { chairPlacement } from './ring-draft.js';
import { stamp } from './template-ink.js';
import { applyLabels } from './io.js';
import { parseLabel } from './abbrev.js';
import { replaceElements } from './element-edit.js';
import { automaticBond, blockedBond, sproutConflict } from './bond-placement.js';
import { availableSites, checkJoinedSites, SiteError } from './template-site.js';
import { findNickname } from './nicknames.js';
import { analyze } from './chem.js';

const LABEL_KEYS = {
  c: 'C', n: 'N', o: 'O', s: 'S', p: 'P', f: 'F', h: 'H', b: 'Br', i: 'I', k: 'K', l: 'Cl', q: 'O', w: 'N', m: 'Me', e: 'Et', r: 'R', x: 'X', d: 'D',
  'Shift+A': 'Ac', 'Shift+B': 'B', 'Shift+C': 'Cl', 'Shift+E': 'CO2Me', 'Shift+F': 'CF3', 'Shift+N': 'Na', 'Shift+O': 'OMe', 'Shift+P': 'Ph', 'Shift+S': 'Si',
};
// digits and the letters a, z over an atom
const SPROUTS = new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'z']);
const KEY = 'ss.hotkeys';

function keyName(e) {
  const k = e.key;
  if (!/^[a-z]$/i.test(k)) return k;
  return e.shiftKey ? 'Shift+' + k.toUpperCase() : k.toLowerCase();
}
const validKey = (k) => /^(?:Shift\+[A-Z]|[a-z])$/.test(k) && k !== 'a' && k !== 'z';

let own = null;
function ownKeys() {
  if (own) return own;
  own = {};
  try {
    for (const [k, label] of Object.entries(JSON.parse(localStorage.getItem(KEY) || '{}')))
      if (validKey(k) && typeof label === 'string' && label.length <= 64) own[k] = label;
  } catch { /* no storage */ }
  return own;
}
// only what differs from the defaults is kept ('' turns a default off)
function saveKeys(next) {
  own = Object.fromEntries(Object.entries(next).filter(([k, label]) => validKey(k) && label !== (LABEL_KEYS[k] ?? '')));
  try { localStorage.setItem(KEY, JSON.stringify(own)); } catch { /* kept for this session */ }
}
const labelKeys = () => ({ ...LABEL_KEYS, ...ownKeys() });

const displayKey = key => key.length === 1 ? key.toUpperCase() : key;
const keyRows = () => Object.entries(labelKeys()).filter(([, label]) => label)
  .sort(([a], [b]) => a.length - b.length || a.localeCompare(b));

// The label parser accepts lowercase symbols such as n and cl. Use the
// same interpretation for key hints and edits. D, NH and Ac have their
// own isotope, hydrogen or abbreviation semantics.
function plainElement(label) {
  if (!/^[A-Za-z][a-z]?$/.test(label)) return null;
  const parsed = parseLabel(label);
  return parsed?.kind === 'element' && !parsed.iso && !parsed.charge && parsed.hc == null ? parsed.el : null;
}

// Show an actual hover binding, preferring the one-letter key on the
// palette. F1 lists all alternatives, including any remapped by the user.
export function elementShortcuts() {
  const bindings = new Map();
  for (const [key, label] of keyRows()) {
    const el = plainElement(label);
    if (el && (!bindings.has(el) || key === el.toLowerCase())) bindings.set(el, displayKey(key));
  }
  return bindings;
}

export function atomShortcutHelp(defaults) {
  if (!Object.keys(ownKeys()).length) return defaults;
  return keyRows().map(([key, label]) => displayKey(key) + ' → ' + label).join(listSep()) ||
    tr('自定义原子快捷键…');
}

const at = (a, angle, length) => ({ x: a.x + Math.cos(angle) * length, y: a.y + Math.sin(angle) * length });
const occupied = Symbol('occupied');
function grow(ed, id, { angle, order = 1, stereo = '', el = 'C', close = false } = {}) {
  const plan=automaticBond(ed,id,order,angle);
  // Never silently turn a multi-atom abbreviation into a partial ring,
  // or replace an existing atom during a carbonyl or nitrile shortcut.
  if(!plan || plan.target&&!close)throw occupied;
  const b=plan.target??ed.newAtom(plan.p,{el},id);
  ed.newBond(id, b.id, { order, stereo }, id);
  return { id:b.id, angle:plan.angle };
}
// carry on round a ring instead of zigzagging: same turn as the bond before
function curlAngle(doc, id) {
  const near = doc.neighbors(id);
  if (near.length !== 1) return newBondAngle(doc, id);
  const a = doc.atoms.get(id), p = near[0].atom, back = doc.neighbors(p.id).find((n) => n.atom.id !== id)?.atom;
  const t = newBondAngle(doc, id), axis = Math.atan2(a.y - p.y, a.x - p.x);
  if (!back) return t;
  const side = (q) => Math.sign(v.cross(v.sub(a, p), v.sub(q, p)));
  return side(at(a, t, 1)) === side(back) ? t : 2 * axis - t;
}
function attachRing(ed, id, size, aromatic) {
  const doc = ed.doc, a = doc.atoms.get(id), bl = ed.bondLengthFor(id), f = freeDirection(doc, id);
  const first = v.add(a, v.mul(f, bl)), R = circumradius(size, bl), c = v.add(first, v.mul(f, R)), t0 = Math.atan2(first.y - c.y, first.x - c.x), pts = [];
  for (let i = 0; i < size; i++) pts.push(at(c, t0 + i * 2 * Math.PI / size, R));
  const tpl = { atoms: pts.map(() => ({ el: 'C' })), bonds: pts.map((_, i) => ({ a: i, b: (i + 1) % size, order: 1 })) };
  if(sproutConflict(ed,pts,bl,id,tpl))throw occupied;
  const r = mergeTemplate(doc, tpl, pts, {}, { bondLength: bl, sid: ed.sidFor(id), kekuleRing: aromatic ? pts.map((_, i) => i) : null, saturate: !aromatic });
  ed.newBond(id, r.map[0], { order: 1 }, id);
  checkJoinedSites(doc,r,id);
}
function fuseRing(ed, bond, size, aromatic = false, diene = false) {
  const doc = ed.doc, pts = ringOnBond(doc, bond, size);
  const order = (i) => (diene && (i === 1 || i === 3) ? 2 : 1);
  const tpl = { atoms: pts.map(() => ({ el: 'C' })), bonds: pts.map((_, i) => ({ a: i, b: (i + 1) % size, order: order(i) })) };
  stamp(doc,{pts,n:size,forced:{0:bond.a,1:bond.b},kekule:aromatic,...(diene?{tpl}:{})},
    ed.bondLengthFor(bond.a),ed.sidFor(bond.a));
}

function sprout(ed, id, k) {
  const doc = ed.doc, a = doc.atoms.get(id), deg = doc.degree(id), carbon = a.el === 'C' && !a.label, free = freeDirection(doc, id);
  const spread = (n, first) => { // n new bonds as evenly as the neighbours allow
    const base = Math.atan2(free.y, free.x), step = deg >= 2 ? Math.PI / 3 : deg === 1 ? 2 * Math.PI / 3 : 2 * Math.PI / 3;
    for (let i = 0; i < n; i++) first(base + (i - (n - 1) / 2) * step, i);
  };
  switch (k) {
    case '0': grow(ed, id, { angle: curlAngle(doc, id), close:true }); break;
    case '1': grow(ed, id,{close:true}); break;
    case '2':
      // a chain carbon becomes the C=O; anything else gains an acetyl group
      if (carbon && deg >= 1 && (analyze(doc).info.get(id)?.h ?? 0) >= 2) {
        if (deg === 1) spread(2, (t, i) => grow(ed, id, i ? { angle: t } : { angle: t, order: 2, el: 'O' }));
        else grow(ed, id, { angle: Math.atan2(free.y, free.x), order: 2, el: 'O' });
      } else {
        const c = grow(ed, id, { angle: Math.atan2(free.y, free.x) });
        for (const [s, el, order] of [[1, 'O', 2], [-1, 'C', 1]]) grow(ed, c.id, { angle: c.angle + s * Math.PI / 3, el, order });
      }
      break;
    case '3': case 'a': attachRing(ed, id, 6, true); break;
    case '4': grow(ed, id, { stereo: 'wedge',close:true }); break;
    case '5': grow(ed, id, { stereo: 'hashw',close:true }); break;
    case '6': attachRing(ed, id, 6, false); break;
    case '7': attachRing(ed, id, 5, false); break;
    case '8': grow(ed, id, { angle: deg >= 2 ? Math.atan2(free.y, free.x) : undefined, order: 2, close:true }); break;
    case '9':
      if (deg >= 3 || (deg >= 2 && !carbon)) { const c = grow(ed, id, { angle: Math.atan2(free.y, free.x) }); for (const s of [1, -1]) grow(ed, c.id, { angle: c.angle + s * Math.PI / 3 }); }
      else spread(2, (t) => grow(ed, id, { angle: t }));
      break;
    case 'z': { const c = grow(ed, id); grow(ed, c.id, { angle: c.angle, order: 3 }); break; }
    default: return false;
  }
  return true;
}

// returns true when the key did something to the atom
export function atomKey(ed, a, e) {
  const k = keyName(e);
  if (SPROUTS.has(k)) {
    if(!availableSites(ed.doc,a)){
      ed.app.ui?.toast(new SiteError().message,'info');
      return true;
    }
    ed.begin();
    try {
      const done = sprout(ed, a.id, k);
      ed.doc.touch();
      if(analyze(ed.doc).info.get(a.id)?.err)throw new SiteError();
      ed.commit();
      return done;
    } catch(error) {
      ed.history.cancel(true,true);
      ed.requestRender();
      if(error instanceof SiteError)ed.app.ui?.toast(error.message,'info');
      else if(error===occupied)blockedBond(ed);
      else throw error;
      return true;
    }
  }
  const label = labelKeys()[k];
  if (!label) return false;
  return shortcutLabel(ed,[a.id],label);
}

// Apply one shortcut to an explicit set of atoms. A whole fragment includes
// bonds and must never turn into a uniform set of labels on a single key.
export function selectedAtomKey(ed,e){
  const {atoms,bonds,graphics,texts,arrows}=ed.sel;
  if(atoms.size<2||bonds.size||graphics.size||texts.size||arrows.size||
     ed.tool.kind!=='select'||ed.drag||ed.editing||ed.pivotMode||ed.tiltMode||
     e.ctrlKey||e.metaKey||e.altKey||e.isComposing||!/[a-z]/i.test(e.key)||e.key.length!==1)return false;
  const label=labelKeys()[keyName(e)];
  if(!label)return false;
  // Off an atom, keep the unmodified keys for switching tools.
  if(!e.shiftKey&&'vewhbta'.includes(e.key.toLowerCase())&&ed.hover?.type!=='atom')return false;
  if(e.repeat)return true;
  return shortcutLabel(ed,[...atoms],label);
}

function shortcutLabel(ed,ids,label){
  const doc=ed.doc, el=plainElement(label);
  const plain=el&&!findNickname(doc,label);
  const targets=ids.filter(id=>{
    const a=doc.atoms.get(id);
    return a&&(a.iso||a.hc!=null||a.cshow||a.nick||(a.label?a.label!==label:a.el!==el));
  });
  if(!targets.length||ed.history.pending)return true;
  const change=d=>{
    const atoms=targets.map(id=>d.atoms.get(id));
    if(plain)replaceElements(d,atoms,el,{reset:true});
    else applyLabels(d,atoms,label);
  };
  // Preflight without invalidating a live caption, experiment, undo mark or
  // selection. Do not expand a one-port shorthand across a ring junction.
  const conflict=r=>r?.err||r?.unlocated||(r?.kind==='abbr'&&r.warn);
  try{
    const draft=doc.clone();
    change(draft);
    const next=analyze(draft).info;
    const bad=targets.some(id=>conflict(next.get(id))||
      doc.neighbors(id).some(({atom:{id:other}})=>conflict(next.get(other))&&!conflict(analyze(doc).info.get(other))));
    if(bad){
      ed.app.ui?.toast(tr('标签与现有连接不符，请选择其他位置。'),'info');
      return true;
    }
    ed.history.run(()=>change(doc));
    ed.requestRender();
  }catch(error){
    ed.app.ui?.toast(error.message||String(error),'err');
  }
  return true;
}

const STEREO = { w: 'wedge', h: 'hashw', 'Shift+H': 'hash', y: 'wavy', d: 'dash', b: 'bold' };
const RINGS = { a: [6, true], z: [5, false, true], v: [3], 4: [4], 5: [5], 6: [6], 7: [7], 8: [8] };
export function bondKey(ed, b, e) {
  const doc = ed.doc, k = keyName(e);
  const edit = (fn) => { ed.begin(); doc.editBonds([b], fn); ed.commit(); return true; };
  if (/^[1-3]$/.test(k)) return (b.order === +k && !b.stereo && b.dbl === 'auto') || edit(() => { b.order = +k; b.stereo = ''; b.dbl = 'auto'; });
  if (STEREO[k]) {
    const st = STEREO[k], same = b.order === 1 && b.stereo === st, wedge = st === 'wedge' || st === 'hashw';
    return (same && !wedge) || edit(() => {
      if (b.stereo === st && wedge) [b.a, b.b] = [b.b, b.a];
      else { b.order = 1; b.stereo = st; }
    });
  }
  if (b.order === 2 && b.stereo !== 'either' && (k === 'l' || k === 'r' || k === 'c')) {
    // left and right as seen on the page, whatever way the bond was drawn
    return edit(() => { b.dbl = k === 'c' ? 'center' : doublePlace(doc, b, k); });
  }
  if (RINGS[k] || k==='9' || k==='0') {
    try {ed.history.run(()=>{
      if(RINGS[k])fuseRing(ed,b,...RINGS[k]);
      else {
        const pl=chairPlacement(ed,null,{type:'bond',id:b.id},null,k==='9'?'chairL':'chairR');
        if(pl.blocked)throw new SiteError(pl.conflict);
        stamp(doc,pl,ed.bondLengthFor(b.a),ed.sidFor(b.a));
      }
      doc.touch();
    });
      ed.preview=null;
      ed.requestRender();
    } catch(error){
      if(!(error instanceof SiteError))throw error;
      ed.app.ui?.toast(error.message,'info');
      ed.requestRender();
    }
    return true;
  }
  return false;
}
// The stored side refers to the bond's own direction; a horizontal bond reads
// left as above.
function doublePlace(doc, b, k) {
  const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b), dx = B.x - A.x, dy = B.y - A.y;
  // 'left' in the file lies along this normal (doublePlacement)
  const n = { x: -dy, y: dx }, leftward = Math.abs(n.x) > 0.02 * Math.hypot(dx, dy) ? n.x < 0 : n.y < 0;
  return leftward === (k === 'l') ? 'left' : 'right';
}

// ---------------------------------------------------------------- the table
export function showHotkeys(ui, h) {
  const rows = h('div', { class: 'hotkey-list' });
  const apply = next => {
    saveKeys(next);
    ui.buildPalette();
  };
  const help = tr('光标停在原子上按键，把它换成对应的标签。标签可以是元素、缩写或“我的缩写”中的名称。');
  const hint = h('p', { class: 'note', role: 'status' }, help);
  const showHint = (invalid) => {
    if (hint.classList.contains('warntext') === invalid) return;
    hint.classList.toggle('warntext', invalid);
    hint.textContent = invalid ? tr('请按字母键，可加 Shift。单按 A 连接苯基，单按 Z 连接乙炔基。') : help;
  };
  const add = (key = '', label = '') => {
    const k = h('input', { type: 'text', readonly: true, class: 'hk-key', value: key, placeholder: tr('按键'), 'aria-label': tr('按键') });
    k.addEventListener('keydown', (e) => {
      if (['Tab', 'Escape', 'Enter'].includes(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Shift') return;
      const name = keyName(e), valid = validKey(name);
      if (valid) k.value = name;
      showHint(!valid);
    });
    k.addEventListener('blur', () => showHint(false));
    const text = h('input', { type: 'text', maxlength: 64, value: label, spellcheck: 'false', placeholder: tr('标签，如 OTBS'), 'aria-label': tr('标签') });
    const del = h('button', { type: 'button', class: 'linkbtn' }, tr('删除'));
    const row = h('div', { class: 'hk-row' }, k, text, del);
    del.addEventListener('click', () => row.remove());
    rows.append(row);
    return k;
  };
  for (const [key, label] of keyRows()) add(key, label);
  const more = h('button', { type: 'button', class: 'btn small' }, tr('添加按键'));
  more.addEventListener('click', () => { const k = add(); k.scrollIntoView({ block: 'nearest' }); k.focus(); });
  return ui.openModal(tr('原子快捷键'), h('div', {}, hint, rows, h('div', { class: 'btnrow' }, more)), [
    { label: tr('恢复默认'), run: () => { apply(LABEL_KEYS); ui.toast(tr('已恢复默认按键'), 'ok'); } },
    { label: tr('取消') },
    { label: tr('保存'), primary: true, run: () => {
      const next = {};
      for (const row of rows.children) {
        const [k, t] = [...row.querySelectorAll('input')].map((i) => i.value.trim());
        if (!k && !t) continue;
        if (!k || !t) throw new Error(tr('每一行都要有按键和标签'));
        if (next[k]) throw new Error(tr('按键 {0} 重复', k));
        next[k] = t;
      }
      // a default the user deleted stays off
      for (const k of Object.keys(LABEL_KEYS)) if (!next[k]) next[k] = '';
      apply(next);
    } },
  ]);
}
