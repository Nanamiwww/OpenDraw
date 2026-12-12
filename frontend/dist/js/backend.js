// Bridge to the Go host (Wails). In a plain browser the same API falls back
// to file inputs, downloads and the async clipboard.

import { uint8ToBase64, base64ToUint8 } from './util.js';

const goApp = () => (window.go && window.go.main && window.go.main.App) || null;
const rt = () => window.runtime || null;

let memClipboard = null;

export const MAX_DOCUMENT_BYTES = 64 * 1024 * 1024;

export function checkDocumentSize(data) {
  if (typeof data !== 'string') throw new Error('OpenDraw 文档必须使用 UTF-8 文本');
  // A UTF-16 code unit occupies at most three bytes in UTF-8.
  if (data.length > MAX_DOCUMENT_BYTES / 3 && new Blob([data]).size > MAX_DOCUMENT_BYTES) {
    throw new Error('文档超过 64 MiB，无法保存。请分成多个文档后重试');
  }
}

export async function readBrowserFile(file) {
  if (file.size > MAX_DOCUMENT_BYTES) throw new Error('文件超过 64 MiB，无法打开');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const enc = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
    : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  let text;
  try { text = new TextDecoder(enc, { fatal: true }).decode(bytes); }
  catch { throw new Error('无法识别文件编码。请另存为 UTF-8 或带 BOM 的 UTF-16 后重试'); }
  return { Path: '', Name: file.name, Text: text, Size: file.size };
}

export const backend = {
  get desktop() { return !!goApp(); },

  async ready(timeout = 1500) {
    const t0 = Date.now();
    while (!goApp() && Date.now() - t0 < timeout) await new Promise((r) => setTimeout(r, 30));
    return !!goApp();
  },

  async openFile(filters) {
    if (goApp()) return goApp().OpenFile('打开', filters);
    return new Promise((resolve) => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = filters.map((f) => f.Pattern.split(';').map((p) => p.replace('*', '')).join(',')).join(',');
      inp.oncancel = () => resolve(null);
      inp.onchange = () => resolve(inp.files[0] ? readBrowserFile(inp.files[0]) : null);
      inp.click();
    });
  },

  async openFiles(filters) {
    if (goApp()) return goApp().OpenFiles('打开文件（可多选）', filters);
    return new Promise((resolve, reject) => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true;
      inp.accept = filters.map((f) => f.Pattern.split(';').map((p) => p.replace('*', '')).join(',')).join(',');
      inp.oncancel = () => resolve([]);
      inp.onchange = async () => {
        try { resolve(await Promise.all([...inp.files].map(readBrowserFile))); }
        catch (e) { reject(e); }
      };
      inp.click();
    });
  },

  async readFile(path) {
    if (goApp()) return goApp().ReadFile(path);
    throw new Error('浏览器模式不支持按路径读取');
  },

  async matchOpenFile(path, paths) {
    if (goApp()?.MatchOpenFile) return goApp().MatchOpenFile(path, paths);
    return paths.find((p) => p.replace(/\\/g, '/') === path.replace(/\\/g, '/')) || '';
  },

  // data: string or Uint8Array; returns saved path ('' when cancelled)
  async saveFile({ title = '保存', defaultName, filters, data, path = '', blockedPaths = [], expectedRevisions = [], onDocumentSaved }) {
    const isBin = data instanceof Uint8Array;
    if (onDocumentSaved || /\.chemdoc$/i.test(defaultName || '') || /\.chemdoc$/i.test(path)) checkDocumentSize(data);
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
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return defaultName;
  },

  // png/emf: Uint8Array; fragment: JSON string; text: plain text
  async copy({ png = null, emf = null, fragment = null, text = null, allowLocal = false }) {
    if (goApp()) {
      return goApp().CopyToClipboard({
        PNG: png ? uint8ToBase64(png) : '', EMF: emf ? uint8ToBase64(emf) : '', Fragment: fragment || '', Text: text || '',
      });
    }
    try {
      if (png && window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]);
      } else if (text != null && navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else throw new Error();
    } catch {
      if (allowLocal && (fragment || text)) {
        memClipboard={fragment,text};
        return {localOnly:true};
      }
      throw new Error('无法写入系统剪贴板。请检查浏览器的剪贴板权限');
    }
    // Only replace the editable copy after the system write was confirmed.
    // A failed write must never authorize deletion of a cut selection.
    memClipboard = { fragment, text };
    return '';
  },

  async paste() {
    if (goApp()) {
      const r = await goApp().ReadClipboard();
      return { fragment: r?.Fragment || null, text: r?.Text || null };
    }
    let text = null;
    try { text = await navigator.clipboard.readText(); } catch { /* ignore */ }
    if (memClipboard && (!text || text === memClipboard.text)) return { ...memClipboard };
    return { fragment: null, text };
  },

  async copyText(text, {systemOnly=false}={}) {
    return backend.copy({text,allowLocal:!systemOnly});
  },

  async startupFile() {
    if (goApp()) { try { return await goApp().GetStartupFile(); } catch { return null; } }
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

  setDirty(d) { try { goApp()?.SetDirty(!!d); } catch { /* ignore */ } },
  forceQuit() { try { goApp()?.ForceQuit(); } catch { window.close(); } },
  ackClose() { try { goApp()?.AckClose()?.catch?.(() => {}); } catch { /* ignore */ } },
  setTitle(t) { document.title = t; try { rt()?.WindowSetTitle(t); } catch { /* ignore */ } },
  openURL(u) { if (rt()?.BrowserOpenURL) rt().BrowserOpenURL(u); else window.open(u, '_blank'); },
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
  async registerFileType() { if (goApp()) return goApp().RegisterFileType(); throw new Error('仅桌面版可用'); },
  async fileAssociationStatus() { if (goApp()?.FileAssociationStatus) return goApp().FileAssociationStatus(); return { Supported: false, Types: [] }; },
  async configureFileAssociations(extensions, allUsers = false) { if (goApp()) return goApp().ConfigureFileAssociations(extensions, allUsers); throw new Error('仅桌面版可用'); },
  async openFileAssociationSettings(allUsers = false) { if (goApp()) return goApp().OpenFileAssociationSettings(allUsers); throw new Error('仅桌面版可用'); },
  decode: base64ToUint8,

  // ---- Word / PowerPoint objects (Windows desktop)
  // Ctrl+J: doc is the object's drawing (JSON text), emf its picture
  async copyOle({ doc, emf, fragment = '' }) {
    if (!goApp()) throw new Error('浏览器版不能复制为可编辑对象');
    return goApp().CopyOle({ Doc: doc, EMF: uint8ToBase64(emf), Fragment: fragment });
  },
  async oleStatus() { if (goApp()) { try { return await goApp().OleStatus(); } catch (e) { return { Supported: true, ReadError: String(e?.message || e) }; } } return null; },
  async oleRegister() { if (goApp()) return goApp().OleRegister(); throw new Error('仅桌面版可用'); },
  async oleRegisterCurrentUser() { if (goApp()) return goApp().OleRegisterCurrentUser(); throw new Error('仅桌面版可用'); },
  async oleUnregister() { if (goApp()) return goApp().OleUnregister(); throw new Error('仅桌面版可用'); },
  // what a double-click in Word / PPT really starts: { State, Probes: [{ Bits, OK, Exe, Version, Current, Error }] }
  // a check that could not be made has no probes (not a failed one)
  async oleCheck() { if (goApp()) { try { return await goApp().OleCheck(); } catch (e) { return { Probes: [], Error: e.message || String(e) }; } } return null; },
  // removes the registration for all users of the computer (Windows asks for administrator rights)
  async oleRemoveMachine() { if (goApp()) return goApp().OleRemoveMachine(); throw new Error('仅桌面版可用'); },
  // started by Word / PowerPoint to edit an object: { Active, HostApp, HostDoc, Doc, IsNew, Orphaned, Ended }
  async embedState() { if (goApp()) { try { return await goApp().EmbedState(); } catch { return null; } } return null; },
  embedReady() { try { goApp()?.EmbedReady()?.catch?.(() => {}); } catch { /* ignore */ } },
  embedDone() { try { goApp()?.EmbedDone()?.catch?.(() => {}); } catch { /* ignore */ } },
  async embedSync(doc, emf, session, seq) { return goApp()?.EmbedSync({ Doc: doc, EMF: emf ? uint8ToBase64(emf) : '', Session: session, EditSeq: seq }); },
  async embedUpdate(doc, emf, session, seq) { return goApp()?.EmbedUpdate({ Doc: doc, EMF: emf ? uint8ToBase64(emf) : '', Session: session, EditSeq: seq }); },
  async embedClose(save) { return goApp()?.EmbedClose(!!save); },

  // ---- Word / PowerPoint diagnosis (runs in the background)
  // state: { RunID, Running, Stopping, Done, Stage, Dir, Items, Counts, Result, Notice }
  async officeDiagStart() { if (goApp()) return goApp().OfficeDiagStart(); throw new Error('仅 Windows 桌面版可用'); },
  async officeDiagState() { if (goApp()) { try { return await goApp().OfficeDiagState(); } catch { return null; } } return null; },
  async officeDiagStopRun(runID) {
    if (!runID || typeof runID !== 'string') throw new Error('无法读取诊断结果，请刷新后重试');
    if (goApp()) return goApp().OfficeDiagStopRun(runID);
    throw new Error('仅 Windows 桌面版可用');
  },
  async officeDiagOpenFolder() { if (goApp()) return goApp().OfficeDiagOpenFolder(); throw new Error('仅 Windows 桌面版可用'); },
  async officeDiagOpenFolderRun(runID) {
    if (!runID || typeof runID !== 'string') throw new Error('无法读取诊断报告，请重新打开诊断窗口');
    if (goApp()) return goApp().OfficeDiagOpenFolderRun(runID);
    throw new Error('仅 Windows 桌面版可用');
  },
};
