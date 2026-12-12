// Inline SVG icons (24×24, currentColor).

const S = (body, extra = '') => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;

function poly(n, r = 8, cx = 12, cy = 12.5, start = -90) {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = ((start + (360 * k) / n) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export const ICONS = {
  naming: S('<path d="M3 8.5 8.5 5l5.5 3.5V15l-5.5 3.5L3 15zM5.7 10v3.6M14 8.5l4-2.4M17.5 12H22m-4.5 4H22m-8 4H22"/>'),
  select: S('<path d="M6 4l11 8.2-5 1 2.9 5.6-2.2 1.1-2.9-5.6-3.8 3.4z" fill="currentColor" stroke-width="1.2"/>'),
  erase: S('<path d="M8.5 19h11M5.2 14.6l8.6-8.6a1.6 1.6 0 0 1 2.3 0l3 3a1.6 1.6 0 0 1 0 2.3L12 18.4a2 2 0 0 1-1.4.6H8.8a2 2 0 0 1-1.4-.6l-2.2-2.2a1.1 1.1 0 0 1 0-1.6z"/><path d="M9.5 10.4l5.2 5.2"/>'),
  single: S('<path d="M5 18.5L19 5.5"/>', 'stroke-width="1.9"'),
  dative: S('<path d="M5 19L19 5m-7 1 7-1-1 7"/>', 'stroke-width="1.7"'),
  double: S('<path d="M4.5 16.5L17 4.9M7.2 19.4L19.7 7.8"/>', 'stroke-width="1.7"'),
  either: S('<path d="M4.5 16.5L19.7 7.8M7.2 19.4L17 4.9"/>', 'stroke-width="1.7"'),
  triple: S('<path d="M3.8 15.7L16.3 4.1M5.9 18.1L18.4 6.5M8.1 20.4L20.6 8.8"/>', 'stroke-width="1.5"'),
  wedge: S('<path d="M5 19.2L17.4 4.2 20.1 6.6z" fill="currentColor" stroke-width="1"/>'),
  hashw: S('<path d="M7 16.9l.6.5M9.2 14.2l1.4 1.2M11.5 11.6l2 1.7M13.7 9l2.7 2.3M15.9 6.4l3.5 2.9"/>', 'stroke-width="1.5"'),
  hash: S('<path d="M6.5 15.1l2 1.7M9.1 12l2 1.7M11.7 8.9l2 1.7M14.3 5.8l2 1.7M16.9 2.7l2 1.7"/>', 'stroke-width="1.5" transform="translate(0 1.5)"'),
  wavy: S('<path d="M4.5 19c1.5.4 2.8-.6 2.6-2.1-.2-1.5 1-2.7 2.5-2.5s2.7-1 2.5-2.5 1-2.7 2.5-2.5 2.7-1 2.5-2.5 1-2.6 2.5-2.4"/>'),
  bold: S('<path d="M5.5 18.5L18.5 5.5"/>', 'stroke-width="4.2" stroke-linecap="butt"'),
  dash: S('<path d="M5 19l14-14"/>', 'stroke-width="1.9" stroke-dasharray="2.6 2.4" stroke-linecap="butt"'),
  chain: S('<path d="M3 15l4.5-6 4.5 6 4.5-6 4.5 6"/>'),
  ring3: S(`<polygon points="${poly(3, 8.5, 12, 13.5)}"/>`),
  ring4: S(`<polygon points="${poly(4, 8.4, 12, 12, -45)}"/>`),
  ring5: S(`<polygon points="${poly(5, 8.3)}"/>`),
  ring6: S(`<polygon points="${poly(6, 8.3, 12, 12)}"/>`),
  ring7: S(`<polygon points="${poly(7, 8.5)}"/>`),
  ring8: S(`<polygon points="${poly(8, 8.6, 12, 12, -67.5)}"/>`),
  benzene: S(`<polygon points="${poly(6, 8.6, 12, 12)}"/><path d="M8.6 8.7l3.4-1.95M15.4 10.05v3.9M12 17.25l-3.4-1.95"/>`, 'stroke-width="1.5"'),
  templates: S('<rect x="3.5" y="3.5" width="7" height="7" rx="1.4"/><polygon points="17,3.6 20.6,5.7 20.6,9.8 17,11.9 13.4,9.8 13.4,5.7"/><circle cx="7" cy="17" r="3.6"/><path d="M14 14h6.5M14 17h6.5M14 20h4"/>', 'stroke-width="1.4"'),
  plus: S('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>'),
  minus: S('<circle cx="12" cy="12" r="8"/><path d="M8 12h8"/>'),
  radical: S('<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="8" stroke-dasharray="2 2.6" stroke-width="1.2"/>'),
  text: S('<path d="M5.5 6.5V5h13v1.5M12 5v14M9.2 19h5.6"/>', 'stroke-width="1.8"'),
  arrow: S('<path d="M3.5 12h15.5"/><path d="M15.5 8.2l4.2 3.8-4.2 3.8z" fill="currentColor" stroke-width="1"/>'),
  reverseArrow: S('<path d="M3 8h17l-4-4M21 16H4l4 4"/>', 'stroke-width="1.8"'),
  conditionAbove: S('<path d="M2 16h19l-4-4m4 4-4 4"/><path d="M6 5h12M6 9h8" stroke-width="2"/>'),
  conditionBelow: S('<path d="M2 8h19l-4-4m4 4-4 4"/><path d="M6 15h12M6 19h8" stroke-width="2"/>'),
  equil: S('<path d="M3.5 9.6h16M20 9.6l-4.2-3.2M20.5 14.4h-16M4 14.4l4.2 3.2"/>', 'stroke-width="1.5"'),
  resonance: S('<path d="M6 12h12"/><path d="M17 8.4l4 3.6-4 3.6zM7 8.4L3 12l4 3.6z" fill="currentColor" stroke-width="1"/>'),
  retro: S('<path d="M3.5 9.8h13.7M3.5 14.2h13.7M14.8 6.3l5.6 5.7-5.6 5.7"/>', 'stroke-width="1.5"'),
  curved: S('<path d="M4.5 17.5C6 9.5 15 7 19 11.5"/><path d="M15.4 11.2l4.6 1.3-1-4.7z" fill="currentColor" stroke-width="1"/>'),
  fishhook: S('<path d="M4.5 17.5C6 9.5 15 7 19 11.5"/><path d="M19.6 12.4l-5.1-1 1.8-3.4z" fill="currentColor" stroke-width="1"/>'),
  noreact: S('<path d="M3.5 12h15.5"/><path d="M15.5 8.2l4.2 3.8-4.2 3.8z" fill="currentColor" stroke-width="1"/><path d="M8.5 8.5l4 7M12.5 8.5l-4 7"/>', 'stroke-width="1.5"'),
  dashedArrow: S('<path d="M3.5 12h13" stroke-dasharray="3 2.2"/><path d="M15.5 8.2l4.2 3.8-4.2 3.8z" fill="currentColor" stroke-width="1"/>'),
  periodic: S('<rect x="3" y="5" width="4" height="4" rx=".6"/><rect x="17" y="5" width="4" height="4" rx=".6"/><rect x="3" y="10" width="4" height="4" rx=".6"/><rect x="8" y="10" width="4" height="4" rx=".6"/><rect x="13" y="10" width="4" height="4" rx=".6"/><rect x="17" y="10" width="4" height="4" rx=".6"/><rect x="5" y="16" width="14" height="3" rx=".6"/>', 'stroke-width="1.2"'),
  newDoc: S('<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5M12 11v6M9 14h6"/>'),
  tabFile: S('<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5M9 12h6M9 15.5h4"/>'),
  tabClose: S('<path d="m6.5 6.5 11 11m0-11-11 11"/>', 'stroke-width="2"'),
  tabAdd: S('<path d="M12 5v14M5 12h14"/>', 'stroke-width="1.8"'),
  open: S('<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5V17a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17z"/>'),
  save: S('<path d="M5 3.5h11.3L20.5 7.7V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M7.5 3.5v5h8v-5M7.5 20.5v-6.5h9v6.5"/>'),
  // a return arrow: the head on the line it comes back along; redo is undo mirrored
  undo: S('<path d="M8.5 4.5L4 9l4.5 4.5"/><path d="M4.5 9H14a5 5 0 0 1 0 10h-3.5"/>'),
  redo: S('<path d="M15.5 4.5L20 9l-4.5 4.5"/><path d="M19.5 9H10a5 5 0 0 0 0 10h3.5"/>'),
  copyImage: S('<rect x="8" y="8" width="12.5" height="12.5" rx="1.6"/><path d="M5.5 15.5H5A1.5 1.5 0 0 1 3.5 14V5A1.5 1.5 0 0 1 5 3.5h9A1.5 1.5 0 0 1 15.5 5v.5"/><path d="M10.5 17.5l2.6-3.2 2 2.2 1.6-1.8 2.3 2.8"/>', 'stroke-width="1.4"'),
  export: S('<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M5 12.5v6A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-6"/>'),
  zoomIn: S('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5M10.5 8v5"/>'),
  zoomOut: S('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5h5"/>'),
  fit: S('<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>'),
  // (a ring laid out again: not sparkles, which read as "AI")
  clean: S('<path d="M3.5 8V3.5H8M16 3.5h4.5V8M3.5 16v4.5H8M16 20.5h4.5V16" stroke-opacity=".6"/><path d="m5.5 14 4.3-4 4.3 4 4.4-4"/>', 'stroke-width="1.65"'),
  flipH: S('<path d="M12 3v18" stroke-dasharray="2 2"/><path d="m3.5 17.5 5-11v11zM20.5 17.5l-5-11v11z"/>', 'stroke-width="1.65"'),
  flipV: S('<path d="M3 12h18" stroke-dasharray="2 2"/><path d="m6.5 3.5 11 5h-11zM6.5 20.5l11-5h-11z"/>', 'stroke-width="1.65"'),
  rotate: S('<path d="M9 3.5A11.5 11.5 0 0 1 20.5 15M17.1 12.5l3.4 2.5 1.5-3.8"/><rect x="3.5" y="12.5" width="6.5" height="6.5" rx=".5"/>', 'stroke-width="1.65"'),
  copy: S('<rect x="8" y="8" width="12.5" height="12.5" rx="1.6"/><path d="M5.5 15.5H5A1.5 1.5 0 0 1 3.5 14V5A1.5 1.5 0 0 1 5 3.5h9A1.5 1.5 0 0 1 15.5 5v.5"/>', 'stroke-width="1.4"'),
  check: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'stroke-width="2"'),
  chevron: S('<path d="M8 10l4 4 4-4"/>', 'width="14" height="14"'),
  close: S('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  lasso: S('<path d="M16.8 4.2C12.2 1.6 5.2 3.7 3.7 8.1c-1.8 5.4 3.9 10.2 10 9.2 5.2-.8 8.3-5.5 6.2-9.6-.7-1.4-1.8-2.5-3.1-3.5Z" stroke-dasharray="2.8 2"/><path d="M14 17.3c1.8 3.4-2.9 5-4.9 2.7"/>', 'stroke-width="1.65"'),
  gridLines: S('<path d="M4 3.5v17M12 3.5v17M20 3.5v17M3.5 4h17M3.5 12h17M3.5 20h17"/>', 'stroke-width="1.65"'),
  journal: S('<path d="M6 3.5h10.5A1.5 1.5 0 0 1 18 5v15.5H7.5A1.5 1.5 0 0 1 6 19z"/><path d="M6 17.5h12M9.5 7.5h5M9.5 10.5h5"/>', 'stroke-width="1.5"'),
  info: S('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.4"/>'),
  warn: S('<path d="M12 4l9 15.5H3z"/><path d="M12 10v4.5M12 17v.3"/>'),
  sidebar: S('<rect x="3.5" y="4.5" width="17" height="15" rx="1.6"/><path d="M14.5 4.5v15"/><path d="M16.8 8.5h1.6M16.8 11h1.6M16.8 13.5h1.6" stroke-width="1.3"/>'),
  more: S('<circle cx="6" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18" cy="12" r="1.3" fill="currentColor"/>'),
  star: S('<path d="M12 4.2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.6l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/>', 'stroke-width="1.4"'),
  starOn: S('<path d="M12 4.2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.6l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z" fill="currentColor"/>', 'stroke-width="1.4"'),
  search: S('<circle cx="10.5" cy="10.5" r="5.5"/><path d="M14.6 14.6l4.9 4.9"/>'),
  alignLeft: S('<path d="M4.5 3.5v17"/><rect x="7" y="6" width="11" height="4" rx="1"/><rect x="7" y="14" width="7" height="4" rx="1"/>', 'stroke-width="1.5"'),
  alignHCenter: S('<path d="M12 3.5v17"/><rect x="5.5" y="6" width="13" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/>', 'stroke-width="1.5"'),
  alignRight: S('<path d="M19.5 3.5v17"/><rect x="6" y="6" width="11" height="4" rx="1"/><rect x="10" y="14" width="7" height="4" rx="1"/>', 'stroke-width="1.5"'),
  alignTop: S('<path d="M3.5 4.5h17"/><rect x="6" y="7" width="4" height="11" rx="1"/><rect x="14" y="7" width="4" height="7" rx="1"/>', 'stroke-width="1.5"'),
  alignVCenter: S('<path d="M3.5 12h17"/><rect x="6" y="5.5" width="4" height="13" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>', 'stroke-width="1.5"'),
  alignBottom: S('<path d="M3.5 19.5h17"/><rect x="6" y="6" width="4" height="11" rx="1"/><rect x="14" y="10" width="4" height="7" rx="1"/>', 'stroke-width="1.5"'),
  distH: S('<path d="M3.5 4v16M20.5 4v16"/><rect x="9.5" y="7" width="5" height="10" rx="1"/>', 'stroke-width="1.5"'),
  distV: S('<path d="M4 3.5h16M4 20.5h16"/><rect x="7" y="9.5" width="10" height="5" rx="1"/>', 'stroke-width="1.5"'),
};

export function icon(name) { return ICONS[name] || ''; }
