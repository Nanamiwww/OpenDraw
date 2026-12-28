// Errors nothing handled: told once, kept in a local file (帮助 → 错误记录)
// and never sent anywhere. The text holds the message and where in the program
// it happened, nothing of the drawing.
import { tr } from './i18n.js';
import { backend } from './backend.js';

const MAX = 40, recent = [];
let app = null, told = 0;

const where = (stack) => String(stack || '').split('\n').map((l) => l.trim().replace(/https?:\/\/[^/\s)]+\//g, '')).filter((l) => /:\d+:\d+/.test(l)).slice(0, 12);
function noteError(error, at = '') {
  const text = String(error?.message || error || 'Error').slice(0, 600);
  // (a browser notice without consequences)
  if (/^ResizeObserver loop/.test(text) || error?.name === 'AbortError') return;
  const lines = where(error?.stack), entry = [`${error?.name || 'Error'}: ${text}`, ...(lines.length ? lines : at ? [at] : [])].join('\n    '), old = recent.find((e) => e.text === entry);
  if (old) { old.count++; return; }
  recent.push({ text: entry, time: new Date(), count: 1 });
  if (recent.length > MAX) recent.shift();
  backend.logError(`${entry}\n    ${navigator.userAgent}`)?.catch?.(() => {});
  if (Date.now() - told < 60000 || !app?.ui || app.ui.editLocked) return;
  told = Date.now();
  app.ui.toast(tr('程序内部出错，刚才的操作可能没有完成。请检查画布并保存。'), 'err', { label: tr('查看…'), run: () => app.ui.showErrors() }, 12000);
}

export function watchErrors(owner) {
  app = owner;
  addEventListener('error', (e) => { if (e.error || e.message) noteError(e.error || e.message, e.filename ? `${e.filename.replace(/^https?:\/\/[^/]+\//, '')}:${e.lineno}:${e.colno}` : ''); });
  addEventListener('unhandledrejection', (e) => noteError(e.reason));
}

export async function showErrors(ui, h) {
  let kept = '';
  try { kept = await backend.errorLog(); } catch { /* this session's are listed below */ }
  const session = recent.map((e) => `${e.time.toLocaleString()}${e.count > 1 ? ` (×${e.count})` : ''}\n${e.text}`).join('\n\n');
  const text = (kept || session).trim();
  const area = h('textarea', { class: 'error-log', readonly: true, rows: 14, spellcheck: 'false', 'aria-label': tr('错误记录') });
  area.value = text;
  const body = h('div', {}, h('p', {}, text ? tr('程序内部错误的信息，只保存在这台电脑上，不会自动发送。反馈问题时可以复制给开发者。') : tr('没有记录到错误。')), ...(text ? [area] : []));
  const buttons = [{ label: tr('关闭'), defaultAction: !text }];
  if (text) buttons.unshift(
    { label: tr('清空记录'), run: async () => { await backend.clearErrorLog(); recent.length = 0; } },
    { label: tr('复制'), run: async () => { await backend.copyText(text, { systemOnly: true }); ui.toast(tr('已复制错误记录'), 'ok'); return false; } });
  const shown = ui.openModal(tr('错误记录'), body, buttons, { wide: !!text });
  if (text) setTimeout(() => { area.scrollTop = area.scrollHeight; }, 0);
  return shown;
}
