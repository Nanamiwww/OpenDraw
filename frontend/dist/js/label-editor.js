import { clamp } from './util.js';

// Single-line atom / bracket editing. All measurements are CSS pixels and
// belong only to this input. They must not change the document's font metrics.
export function startLabelEdit(editor, { type, id, key, value, maxLength, point, size, name, placeholder = '' }) {
  const mark = type === 'mark';
  const input = document.createElement('input');
  input.className = 'inplace-edit label-edit' + (mark ? ' mark-edit' : '');
  input.setAttribute('aria-label', name);
  input.maxLength = maxLength;
  input.value = value;
  input.placeholder = placeholder;
  input.autocomplete = 'off';
  input.spellcheck = false;
  editor.host.append(input);

  // Keep the entire field on the visible part of the sheet, including when
  // the inspector floats over just its upper corner or the view is panned.
  const measure = document.createElement('canvas').getContext('2d');
  function position() {
    const rect = editor.svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const anchor = editor.toScreen(point);
    const pad = 5, min = editor.host.classList.contains('with-rulers') ? 23 : pad;
    const font = clamp(size * editor.zpx, 14, 36);
    const height = Math.min(Math.ceil(font * 1.32) + 8, Math.max(1, rect.height - min - pad));
    const top = clamp(anchor.y - height / 2, min, Math.max(min, rect.height - height - pad));
    let left = min, right = rect.width - pad;
    const panel = document.getElementById('inspectorFloat')?.getBoundingClientRect();
    if (panel?.width && panel.bottom > rect.top + top - pad && panel.top < rect.top + top + height + pad &&
        panel.left < rect.right && panel.right > rect.left) {
      if (panel.left - rect.left >= rect.right - panel.right) right = Math.min(right, panel.left - rect.left - 10);
      else left = Math.max(left, panel.right - rect.left + 10);
    }
    if (measure) measure.font = font + 'px Arial, sans-serif';
    const text = input.value || placeholder;
    const content = measure ? measure.measureText(text).width : text.length * font;
    const width = Math.min(Math.max(1, right - left), clamp(Math.ceil(content) + 30, 110, 420));
    const x = clamp(anchor.x + (mark ? 10 : 0) - width / 2, left, Math.max(left, right - width));
    Object.assign(input.style, { fontSize: font + 'px', width: width + 'px', height: height + 'px',
      left: x + 'px', top: top + 'px' });
  }

  let composing = false;
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; });
  input.addEventListener('input', position);
  input.addEventListener('keydown', e => {
    // App-level Save / tab change / close own ordinary chords. Never send
    // uncommitted IME text to them or consume the candidate picker's keys.
    const appKey = (e.ctrlKey || e.metaKey) && !e.altKey && ['s', 'tab', 'w'].includes(e.key.toLowerCase());
    if (composing || e.isComposing || e.keyCode === 229) {
      if (appKey) e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (appKey) return;
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      editor.finishEditing(e.key === 'Enter');
    }
  });
  input.addEventListener('blur', () => setTimeout(() => {
    if (editor.editing?.input === input && document.activeElement !== input) editor.finishEditing(true);
  }, 0));
  editor.editing = { type, id, key, input, position };
  if (!mark) editor.render();
  position();
  input.focus({ preventScroll: true });
  input.select();
}
