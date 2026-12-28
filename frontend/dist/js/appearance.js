// Display preferences never modify the drawing, an undo record or an export.
import { backend } from './backend.js';

export function applyAppearance(app, save = false) {
  const dark = app.settings.darkMode === true;
  const root = document.documentElement;
  if (dark) root.dataset.theme = 'dark';
  else delete root.dataset.theme;
  if (dark && app.settings.whiteCanvas === true) root.dataset.paper = 'white';
  else delete root.dataset.paper;
  app.editor?.requestRender();
  if (save) {
    app.saveSettings();
    backend.setWindowTheme(dark);
  }
}

// Adapt only the editor's SVG display list. The semantic scene retains the
// document colors for printing, copy, hit testing and all export formats.
const mapped = new Map();
export function screenInk(value) {
  if (!value || value === '#000000' || value === '#000' || value === 'black') return '#e5ebf1';
  if (value === '#ffffff' || value === '#fff' || value === 'white') return '#191e24';
  if (mapped.has(value)) return mapped.get(value);
  const hex = /^#([\da-f]{6}|[\da-f]{3})$/i.exec(value)?.[1];
  if (!hex) return value;
  const full = hex.length === 3 ? [...hex].map(x => x + x).join('') : hex;
  const rgb = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
  const luma = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  // Preserve hue and channel ordering when lifting low-contrast inks.
  const mix = Math.max(0, (0.63 - luma) / (1 - luma || 1));
  const result = mix ? '#' + rgb.map(x => Math.round(x + mix * (255 - x)).toString(16).padStart(2,'0')).join('') : value;
  if (mapped.size >= 512) mapped.clear();
  mapped.set(value, result);
  return result;
}

// Small element labels are controls, not drawing ink. Preserve their hue
// while meeting 4.5:1 on the selected backgrounds in both themes.
const toolColors = new Map();
export function elementToolInk(value, dark = false) {
  if (!value) return '';
  const key = (dark ? 'd' : 'l') + value;
  if (toolColors.has(key)) return toolColors.get(key);
  const source = dark ? screenInk(value) : value;
  if (!/^#[a-f\d]{6}$/i.test(source)) return source;
  const pixels = source.slice(1).match(/../g).map(c => parseInt(c,16));
  const linear = c => {
    const x = c/255;
    return x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
  };
  // --accent-wash is #e7eef4 in light mode and #344454 in dark mode.
  const limit = dark ? .43 : .145;
  for (let step=0; step<=50; step++) {
    const rgb = pixels.map(c => Math.round(c + ((dark ? 255 : 0) - c) * step / 50));
    const [r,g,b] = rgb.map(linear);
    const y = .2126*r + .7152*g + .0722*b;
    if (dark ? y < limit : y > limit) continue;
    const ink = '#' + rgb.map(c => c.toString(16).padStart(2,'0')).join('');
    toolColors.set(key,ink);
    return ink;
  }
  return source;
}
