import { tr } from './i18n.js';
// Bridge to the Go host (Wails). In a plain browser the same API falls back
// to file inputs, downloads and the async clipboard.

import { uint8ToBase64, base64ToUint8 } from './util.js';
import { isCdx, cdxToCdxml } from './cdx.js';

import { goApp } from './native-problems.js';
const rt = () => window.runtime || null;

let memClipboard = null;
let pageCopy = null;
let clipboardRequest = 0;
let watchingClipboard = false;

// A failed browser write can leave a readable, unrelated molecule on the
// system clipboard. The copy explicitly promised to this page takes priority
// until the user leaves it or copies a selection in a text field. Never read
// the system clipboard at copy time to guess what was there previously.
function watchBrowserCopies() {
  if (watchingClipboard || !globalThis.window?.addEventListener || !globalThis.document?.addEventListener) return;
  watchingClipboard = true;
  const leave = () => { pageCopy = null; clipboardRequest++; };
  window.addEventListener('blur', leave);
  window.addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
  const copiedText = event => {
    const field = event.target;
    const selected = typeof field?.selectionStart === 'number'
      ? field.selectionStart !== field.selectionEnd : !window.getSelection()?.isCollapsed;
    if (!selected) return;
    leave();
    memClipboard = null;
  };
  document.addEventListener('copy', copiedText, true);
  document.addEventListener('cut', copiedText, true);
}
let dialogSync = Promise.resolve();

export const MAX_DOCUMENT_BYTES = 64 * 1024 * 1024;

// Match file_budget.go before base64 expansion or IPC. The host repeats
// these checks for callers that do not use this bridge.
const MiB = 1024 * 1024;
// The host accepts up to 512 observations and 2 MiB of UTF-8 metadata.
// Trim history only. All current tab exclusions are mandatory. When a
// former destination ages out, it can only be selected via the save dialog.
export function saveReceipts(revisions, current, payload={}, blocked=[]) {
  if (!revisions?.size) return [];
  const enc=new TextEncoder();
  const bytes=s=>enc.encode(s||'').length;
  let left=2*MiB-4096-bytes(payload.path)-bytes(payload.defaultName)-bytes(payload.title);
  for(const p of blocked)left-=bytes(p);
  for(const f of payload.filters||[])left-=bytes(f.DisplayName)+bytes(f.Pattern);
  const latest=Array.from(revisions.keys()).reverse(), keep=new Set();
  for(const p of [payload.path,current,...latest]){
    if(keep.size===512||left<1)break;
    if(!p||!revisions.has(p)||keep.has(p))continue;
    const n=bytes(p)+bytes(revisions.get(p));
    if(n<=left){keep.add(p);left-=n;}
  }
  // Preserve strict newest-first ordering even if two paths are aliases.
  return latest.filter(p=>keep.has(p)).map(Path=>({Path,Revision:revisions.get(Path)}));
}

function payloadBytes(data, limit) {
  if (data == null) return 0;
  if (data instanceof Uint8Array) return data.byteLength;
  if (typeof data !== 'string' || data.length > limit) return limit + 1;
  return new Blob([data]).size;
}

export function checkExportSize(name, data) {
  const limit = /\.(tiff?|png|pdf)$/i.test(name) ? 192 * MiB
    : /\.(zip|cube|svg)$/i.test(name) ? 128 * MiB : MAX_DOCUMENT_BYTES;
  if (payloadBytes(data, limit) > limit) throw new Error(tr('导出内容过大，请降低分辨率或分批导出。'));
}

export function checkClipboardSize({ png, emf, cdx, fragment, text }) {
  let remaining = 128 * MiB;
  for (const [data, bound] of [[png, 64], [emf, 32], [cdx, 64], [fragment, 64], [text, 64]]) {
    const limit = Math.min(remaining, bound * MiB), n = payloadBytes(data, limit);
    if (n > limit) throw new Error(tr('剪贴板内容过大，请缩小选区'));
    remaining -= n;
  }
}

export function checkDocumentSize(data) {
  if (typeof data !== 'string') throw new Error(tr('OpenDraw 文档必须使用 UTF-8 文本'));
  // A UTF-16 code unit occupies at most three bytes in UTF-8.
  if (data.length > MAX_DOCUMENT_BYTES / 3 && new Blob([data]).size > MAX_DOCUMENT_BYTES) {
    throw new Error(tr('文档超过 64 MiB，无法保存。请分成多个文档后重试。'));
  }
}

// Only CDXML with an explicit XML declaration may select an older
// encoding. A few legacy writers emit a Windows smart quote in the
// ignored Warning attribute of an otherwise UTF-8 file. Never replace
// malformed bytes in a caption, atom, coordinate or native document.
export function documentText(bytes,name=''){
  if(isCdx(bytes))return cdxToCdxml(bytes);
  const xml=/\.cdxml$/i.test(name);
  const bom=bytes[0]===0xff&&bytes[1]===0xfe?'utf-16le'
    :bytes[0]===0xfe&&bytes[1]===0xff?'utf-16be'
    :bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf?'utf-8':null;
  const head=xml&&!bom&&new TextDecoder().decode(bytes.subarray(0,512));
  const encoding=head&&/^\s*<\?xml\s+[^?>]*?\bencoding\s*=\s*["']([\w.-]+)["']/i.exec(head)?.[1]?.toLowerCase();
  const enc=bom||encoding||'utf-8';
  const bad=()=>new Error(tr('无法识别文件编码。请另存为 UTF-8 或带 BOM 的 UTF-16 后重试'));
  if(!bom&&!/^(?:utf-?8|us-ascii|iso-8859-(?:1|2|5|7|15)|windows-125[0-8]|gb2312|gbk|gb18030|big5|shift[_-]jis|euc-jp|euc-kr)$/.test(enc))throw bad();
  if(enc==='us-ascii'&&bytes.some(v=>v>127))throw bad();
  try{return new TextDecoder(enc,{fatal:true}).decode(bytes);}
  catch{
    if(xml&&/^utf-?8$/.test(enc)&&bytes.length<=12*1024*1024){
      const text=new TextDecoder().decode(bytes).replace(/<(?:n|b)\s[^<>]*>/g,
        tag=>tag.replace(/\sWarning="[^"<>]{0,4096}"/g,w=>w.includes('\ufffd')?'':w));
      if(!text.includes('\ufffd'))return text;
    }
    throw bad();
  }
}

export async function readBrowserFile(file) {
  if (file.size > MAX_DOCUMENT_BYTES) throw new Error(tr('文件超过 64 MiB，无法打开'));
  const bytes = new Uint8Array(await file.arrayBuffer());
  const text=documentText(bytes,file.name);
  return { Path: '', Name: file.name, Text: text, Size: file.size };
}

// Retain the file control in the document until the browser delivers
// change or cancel. A detached picker has no owner during a long dialog.
let cancelBrowserPick=null;
function browserSelection(filters,multiple){
  return new Promise((resolve,reject)=>{
    cancelBrowserPick?.();
    const input=document.createElement('input');
    input.type='file';input.hidden=true;input.multiple=multiple;
    input.accept=filters.flatMap(f=>f.Pattern.split(';').map(p=>p.replace('*',''))).join(',');
    const clear=()=>{
      input.oncancel=input.onchange=null;
      input.remove();
      if(cancelBrowserPick===cancel)cancelBrowserPick=null;
    };
    const cancel=()=>{clear();resolve([]);};
    input.oncancel=cancel;
    input.onchange=()=>{
      const files=Array.from(input.files||[]);
      clear();
      resolve(files);
    };
    document.body.append(input);
    cancelBrowserPick=cancel;
    try{input.click();}catch(e){clear();reject(e);}
  });
}

// Browser and desktop import the very same bytes.
const unpacked = (f) => (f?.Data ? { ...f, Text: documentText(base64ToUint8(f.Data),f.Name), Data: '' } : f);

export const backend = {
  get desktop() { return !!goApp(); },
  // Only the locale ID is sent. The host owns the prompts and default actions
  // even when WebView2 is no longer available.
  setDialogLanguage(code) {
    const host=goApp();
    if(!host?.SetDialogLanguage)return;
    dialogSync=dialogSync.then(()=>host.SetDialogLanguage(code)).catch(()=>{});
    return dialogSync;
  },
  async updateStatus() { return goApp()?.UpdateStatus?.(); },
  async checkUpdate() { return goApp()?.CheckUpdate(); },
  async prepareUpdate(version) { return goApp()?.PrepareUpdate(version); },
  async cancelUpdate() { return goApp()?.CancelUpdate(); },
  async openReleases() {
    const host=goApp();
    if(host)return host.OpenReleases();
    window.open('https://github.com/Nanamiwww/OpenDraw/releases','_blank','noopener,noreferrer');
  },

  async ready(timeout = 1500) {
    const t0 = Date.now();
    while (!goApp() && Date.now() - t0 < timeout) await new Promise((r) => setTimeout(r, 30));
    return !!goApp();
  },

  async openFile(filters) {
    if (goApp()) return unpacked(await goApp().OpenFile(tr('打开'), filters));
    const [file]=await browserSelection(filters,false);
    return file?readBrowserFile(file):null;
  },

  async confirmImport(file, openPaths) {
    const host = goApp();
    const denied = () => new Error(tr('请通过“打开文件”重新选择此文件，以授权读取'));
    if (!host?.ConfirmImport || !file.ImportID || !file.Path) throw denied();
    const r = await host.ConfirmImport(file.ImportID, file.Path, openPaths);
    if (r?.Existing && openPaths.includes(r.Existing)) return { existing: r.Existing };
    if (r?.Existing || r?.Path !== file.Path || (/\.chemdoc$/i.test(file.Name) && !/^[0-9a-f]{64}$/.test(r.Revision))) throw denied();
    return { file: { ...file, Revision: r.Revision || '', ImportID: '' } };
  },

  async dismissImport(id) {
    if (id) await goApp()?.DismissImport?.(id);
  },

  async openFiles(filters) {
    if (goApp()) return goApp().OpenFiles(tr('打开文件（可多选）'), filters);
    return Promise.all((await browserSelection(filters,true)).map(readBrowserFile));
  },

  async readFile(path) {
    if (goApp()) return unpacked(await goApp().ReadFile(path));
    throw new Error(tr('浏览器模式不支持按路径读取'));
  },

  async clearRecentFiles() {
    const host=goApp();
    if (host) await host.ClearTrustedFiles();
  },

  async matchOpenFile(path, paths) {
    if (goApp()?.MatchOpenFile) return goApp().MatchOpenFile(path, paths);
    return paths.find((p) => p.replace(/\\/g, '/') === path.replace(/\\/g, '/')) || '';
  },

  // A browser can report only dispatch, not whether the file reached disk.
  // Keep the string result for export callers and older desktop bridges.
  async saveFile({ title = tr('保存'), defaultName, filters, data, path = '', blockedPaths = [], expectedRevisions = [], onDocumentSaved, onDownloadStarted }) {
    const isBin = data instanceof Uint8Array;
    if (onDocumentSaved || /\.chemdoc$/i.test(defaultName || '') || /\.chemdoc$/i.test(path)) checkDocumentSize(data);
    else checkExportSize(defaultName || path, data);
    if (goApp()) {
      const request = { Title: title, DefaultName: defaultName, Filters: filters, Data: isBin ? uint8ToBase64(data) : data, Base64: isBin,
        Path: path || '', BlockedPaths: blockedPaths, ExpectedRevisions: expectedRevisions };
      if (onDocumentSaved && goApp().SaveDocument) {
        const receipt = await goApp().SaveDocument(request);
        if (receipt?.Path) onDocumentSaved(receipt);
        return receipt?.Path || '';
      }
      return goApp().SaveFile(request);
    }
    const blob = new Blob([data], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = defaultName;
    try { a.click(); }
    finally { setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    onDownloadStarted?.();
    return defaultName;
  },

  // png/emf/cdx: Uint8Array; fragment: JSON string; text: plain text
  async copy({ png = null, emf = null, cdx = null, fragment = null, text = null, allowLocal = false }) {
    checkClipboardSize({ png, emf, cdx, fragment, text });
    if (goApp()) {
      return goApp().CopyToClipboard({
        PNG: png ? uint8ToBase64(png) : '', EMF: emf ? uint8ToBase64(emf) : '', CDX: cdx ? uint8ToBase64(cdx) : '', Fragment: fragment || '', Text: text || '',
      });
    }
    watchBrowserCopies();
    const request = ++clipboardRequest;
    try {
      if (png && window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]);
      } else if (text != null && navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else throw new Error();
    } catch {
      if (allowLocal && request === clipboardRequest && (fragment || text)) {
        pageCopy={fragment,text};
        memClipboard=null;
        return {localOnly:true};
      }
      throw new Error(tr('无法写入系统剪贴板。请检查浏览器的剪贴板权限'));
    }
    // Only replace the editable copy after the system write was confirmed.
    // A failed write must never authorize deletion of a cut selection.
    // A newer copy or focus change can supersede a delayed system write.
    // Its late success must not authorize cutting the older selection.
    if (request !== clipboardRequest) throw new Error(tr('复制失败，请重试'));
    memClipboard = { fragment, text };
    pageCopy = null;
    return '';
  },

  async paste() {
    if (goApp()) {
      const r = await goApp().ReadClipboard();
      const out = { fragment: r?.Fragment || null, text: r?.Text || null, cdxml: null };
      // (text beside a ChemDraw block that cannot be read is still of use)
      if (r?.CDX) try { out.cdxml = cdxToCdxml(base64ToUint8(r.CDX)); } catch (e) { if (!out.fragment && !out.text) throw e; out.damaged = true; }
      return out;
    }
    if (pageCopy) return { ...pageCopy };
    const request = clipboardRequest;
    let text = null;
    try { text = await navigator.clipboard.readText(); } catch { /* ignore */ }
    if (request !== clipboardRequest) throw new Error(tr('无法读取剪贴板内容'));
    if (memClipboard && (!text || text === memClipboard.text)) return { ...memClipboard };
    return { fragment: null, text };
  },

  async copyText(text, {systemOnly=false}={}) {
    return backend.copy({text,allowLocal:!systemOnly});
  },

  async startupFile() {
    if (goApp()) { try { return unpacked(await goApp().GetStartupFile()); } catch { return null; } }
    return null;
  },

  async fetchText(url, signal) {
    signal?.throwIfAborted();
    const host = goApp();
    if (host) {
      if (!signal) return host.FetchText(url);
      const id = await host.BeginNameLookup();
      const cancel = () => host.CancelNameLookup(id).catch(() => {});
      if (signal.aborted) { await cancel(); signal.throwIfAborted(); }
      signal.addEventListener('abort',cancel,{once:true});
      try { return await host.FetchNameLookup(id,url); }
      finally { signal.removeEventListener('abort',cancel); }
    }
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort',abort,{once:true});
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const r = await fetch(url, { signal: controller.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } finally { clearTimeout(timer); signal?.removeEventListener('abort',abort); }
  },

  // Fonts of this computer, for PDF files: null where none can be read.
  fonts() {
    const host = goApp();
    if (host?.FindFont) {
      return { async find(family, bold, italic) {
        const f = await host.FindFont(family, bold, italic);
        return f?.ID ? { key: f.ID, bold: f.Bold, italic: f.Italic, read: async (offset, length) => base64ToUint8(await host.ReadFont(f.ID, offset, length)) } : null;
      } };
    }
    if (!window.queryLocalFonts) return null;
    const list = window.queryLocalFonts().catch(() => []); // (the browser asks the user)
    return { async find(family, bold, italic) {
      // Font Access can group Black and Narrow under the Arial family.
      // Choose regular or the requested variant explicitly.
      const of = (await list).filter(f=>f.family.toLowerCase()===family.toLowerCase());
      let f=null,best=-1;
      const is=(x,re)=>re.test(x.style);
      for(const candidate of of){
        const b=is(candidate,/bold/i),i=is(candidate,/italic|oblique/i);
        if(b&&!bold||i&&!italic)continue;
        const name=candidate.style.replace(/bold|italic|oblique/gi,'').trim().toLowerCase();
        if(!['','regular','normal','book','roman','常规','普通','標準'].includes(name))continue;
        const score=2*Number(b===bold)+Number(i===italic);
        if(score>best){best=score;f=candidate;}
      }
      if (!f) return null;
      const blob = await f.blob();
      return { key: f.postscriptName, bold: is(f, /bold/i), italic: is(f, /italic|oblique/i), read: async (offset, length) => new Uint8Array(await blob.slice(offset, offset + length).arrayBuffer()) };
    } };
  },

  // ---- errors nothing handled (kept on this computer only)
  async logError(text) { return goApp()?.LogError?.(text); },
  async errorLog() { return (await goApp()?.ErrorLog?.()) || ''; },
  async clearErrorLog() { return goApp()?.ClearErrorLog?.(); },

  setDirty(d) { try { goApp()?.SetDirty(!!d); } catch { /* ignore */ } },
  forceQuit() { try { goApp()?.ForceQuit(); } catch { window.close(); } },
  ackClose() { try { goApp()?.AckClose()?.catch?.(() => {}); } catch { /* ignore */ } },
  setWindowTheme(dark) {
    // Wails controls the title bar. The browser preview has no native frame.
    try {
      if (dark) rt()?.WindowSetDarkTheme?.();
      else rt()?.WindowSetLightTheme?.();
    } catch { /* the web content can still follow the chosen appearance */ }
  },
  setTitle(t) { document.title = t; try { rt()?.WindowSetTitle(t); } catch { /* ignore */ } },
  on(name, cb) { try { rt()?.EventsOn(name, cb); } catch { /* ignore */ } },
  // (x, y): where the files were dropped, in CSS pixels of the window
  onFileDrop(cb) {
    try {
      const host = rt();
      if (!host) return false;
      host.EventsOn('opendraw:files-chosen', (x, y, paths) => cb(paths, x, y));
      host.OnFileDrop(() => {}, false); // enable native drag tracking
      return true;
    } catch { return false; }
  },
  async appInfo() { if (goApp()) { try { return await goApp().AppInfo(); } catch { return null; } } return null; },
  async registerFileType() { if (goApp()) return goApp().RegisterFileType(); throw new Error(tr('仅桌面版可用')); },
  async fileAssociationStatus() { if (goApp()?.FileAssociationStatus) return goApp().FileAssociationStatus(); return { Supported: false, Types: [] }; },
  async configureFileAssociations(extensions, allUsers = false) { if (goApp()) return goApp().ConfigureFileAssociations(extensions, allUsers); throw new Error(tr('仅桌面版可用')); },
  async openFileAssociationSettings(allUsers = false) { if (goApp()) return goApp().OpenFileAssociationSettings(allUsers); throw new Error(tr('仅桌面版可用')); },
  decode: base64ToUint8,

  // ---- Word / PowerPoint objects (Windows desktop)
  // Ctrl+J: doc is the object's drawing (JSON text), emf its picture
  async copyOle({ doc, emf, fragment = '' }) {
    if (!goApp()) throw new Error(tr('浏览器版不能复制为可编辑对象'));
    if (payloadBytes(doc, 32 * MiB) > 32 * MiB) throw new Error(tr('绘图太大'));
    checkClipboardSize({ emf, fragment, text: doc });
    return goApp().CopyOle({ Doc: doc, EMF: uint8ToBase64(emf), Fragment: fragment });
  },
  async oleStatus() { if (goApp()) { try { return await goApp().OleStatus(); } catch (e) { return { Supported: true, ReadError: String(e?.message || e) }; } } return null; },
  async oleRegister(allUsers = false) { if (goApp()) return allUsers === true ? goApp().OleRegisterAllUsers() : goApp().OleRegister(); throw new Error(tr('仅桌面版可用')); },
  async oleRegisterCurrentUser() { if (goApp()) return goApp().OleRegisterCurrentUser(); throw new Error(tr('仅桌面版可用')); },
  async oleUnregister() { if (goApp()) return goApp().OleUnregister(); throw new Error(tr('仅桌面版可用')); },
  // what a double-click in Word / PPT really starts: { State, Probes: [{ Bits, OK, Exe, Version, Current, Error }] }
  // a check that could not be made has no probes (not a failed one)
  async oleCheck() { if (goApp()) { try { return await goApp().OleCheck(); } catch (e) { return { Probes: [], Error: e.message || String(e) }; } } return null; },
  // removes the registration for all users of the computer (Windows asks for administrator rights)
  async oleRemoveMachine() { if (goApp()) return goApp().OleRemoveMachine(); throw new Error(tr('仅桌面版可用')); },
  // started by Word / PowerPoint to edit an object: { Active, HostApp, HostDoc, Doc, IsNew, Orphaned, Ended }
  async embedState() { if (goApp()) { try { return await goApp().EmbedState(); } catch { return null; } } return null; },
  embedReady() { try { goApp()?.EmbedReady()?.catch?.(() => {}); } catch { /* ignore */ } },
  embedDone() { try { goApp()?.EmbedDone()?.catch?.(() => {}); } catch { /* ignore */ } },
  // No drawing data crosses the bridge until normal approval succeeds.
  // Announce the revision immediately so a host save cannot use an older
  // working copy while a preview, a dialog or a name check is pending.
  embedAdvance(session, seq) {
    try { goApp()?.EmbedAdvance?.(session, seq)?.catch?.(() => {}); } catch { /* final receipt and recovery still checked */ }
  },
  async embedSync(doc, emf, session, seq) { return goApp()?.EmbedSync({ Doc: doc, EMF: emf ? uint8ToBase64(emf) : '', Session: session, EditSeq: seq }); },
  async embedUpdate(doc, emf, session, seq) { return goApp()?.EmbedUpdate({ Doc: doc, EMF: emf ? uint8ToBase64(emf) : '', Session: session, EditSeq: seq }); },
  async embedClose(save) { return goApp()?.EmbedClose(!!save); },

  // ---- Word / PowerPoint diagnosis (runs in the background)
  // state: { RunID, Running, Stopping, Done, Stage, Dir, Items, Counts, Result, Notice }
  async officeDiagStart() { if (goApp()) return goApp().OfficeDiagStart(); throw new Error(tr('仅 Windows 桌面版可用')); },
  async officeDiagState() { if (goApp()) { try { return await goApp().OfficeDiagState(); } catch { return null; } } return null; },
  async officeDiagStopRun(runID) {
    if (!runID || typeof runID !== 'string') throw new Error(tr('无法读取诊断结果，请刷新后重试'));
    if (goApp()) return goApp().OfficeDiagStopRun(runID);
    throw new Error(tr('仅 Windows 桌面版可用'));
  },
  async officeDiagOpenFolder() { if (goApp()) return goApp().OfficeDiagOpenFolder(); throw new Error(tr('仅 Windows 桌面版可用')); },
  async officeDiagOpenFolderRun(runID) {
    if (!runID || typeof runID !== 'string') throw new Error(tr('无法读取诊断报告，请重新打开诊断窗口'));
    if (goApp()) return goApp().OfficeDiagOpenFolderRun(runID);
    throw new Error(tr('仅 Windows 桌面版可用'));
  },
};
