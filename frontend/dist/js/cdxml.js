// ChemDraw CDXML export (structures, captions, arrows) with the document's
// style written as ChemDraw document settings.

import { analyze, atomKind, eitherPlainReason, unlocatedAnchorReason } from './chem.js';
import { atomicNumber } from './elements.js';
import { ABBR_COORDS } from './abbrcoords.js';
import { arrowControl, arrowGeometry, fishhookHeadRight, itemsBBox, doublePlacement, layoutText, textRuns, labelFacesLeft } from './render.js';
import { reverseLabel } from './abbrev.js';
import { escapeXml, v } from './util.js';
import { cjkGlyph, documentFontFace, safeFontName } from './styles.js';
import { ASCENT } from './textmetrics.js';
import { touchesPtGeometry, geometryExportReason } from './pt-geometry.js';
import { declaredScopes, declarationExportReason } from './record-declarations.js';

const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);

// Older ChemDraw readers use the font table's charset when converting to CDX.
// Keep GB2312 for its repertoire; use Unicode for all other glyphs.
let gb2312;
function legacyCjkChar(ch) {
  if (!gb2312) {
    gb2312 = new Set();
    try {
      const bytes = [];
      for (let lead = 0xa1; lead <= 0xf7; lead++) {
        for (let trail = 0xa1; trail <= 0xfe; trail++) bytes.push(lead,trail);
      }
      gb2312 = new Set(new TextDecoder('gbk').decode(Uint8Array.from(bytes)));
      gb2312.delete('\ufffd');
    } catch { /* UTF-8 works without the optional ICU legacy decoder. */ }
  }
  return gb2312.has(ch);
}

// InDraw reads native elliptical arrows but ignores CDXML Bézier curves.
// A 60° ellipse segment matches both ends and the midpoint of the parabola.
function arcAttributes(start, end, control, point3D) {
  const mid = v.mid(start, end);
  const sag = v.mul(v.sub(control, mid), 0.5);
  if (v.len(sag) < 0.01) return ''; // below the exported coordinate resolution
  const chord = v.sub(end, start);
  const cos30 = Math.sqrt(3) / 2;
  const radius = v.mul(sag, 1 / (1 - cos30));
  const center = v.sub(mid, v.mul(radius, cos30));
  const side = Math.sign(v.cross(chord, sag));
  // The half-chord divided by sin(30°) is the chord length. Keep the
  // winding of the two axes fixed when the user flips the bend or endpoints.
  const along = v.add(center, chord);
  const across = v.sub(center, v.mul(radius, side));
  return ` AngularSize="${-side * 60}" Center3D="${point3D(center)}" MajorAxisEnd3D="${point3D(along)}" MinorAxisEnd3D="${point3D(across)}"`;
}

export function docToCdxml(doc, only = null) {
  if (touchesPtGeometry(doc, only?.atoms)) throw new Error(geometryExportReason);
  if (declaredScopes(doc,only?.atoms).length) throw new Error(declarationExportReason);
  const st = doc.style;
  const an = analyze(doc);
  let id = 1000;
  const nid = () => ++id;
  const atomIds = only ? [...only.atoms] : [...doc.atoms.keys()];
  const atomSet = new Set(atomIds);
  const stereoGroups = new Map();
  const frags = doc.fragments(atomIds);
  const nodeId = new Map();
  const out = [];
  // translate everything onto the page (ChemDraw expects positive coordinates)
  let bx = Infinity, by = Infinity;
  for (const aid of atomIds) { const a = doc.atoms.get(aid); if (a) { bx = Math.min(bx, a.x); by = Math.min(by, a.y); } }
  const texts = only ? doc.outputTextIds(atomSet, only.texts) : [...doc.texts.keys()];
  const textLayouts = new Map();
  for (const tid of texts) {
    const t = doc.texts.get(tid);
    if (!t) continue;
    const g = layoutText(doc, t);
    textLayouts.set(tid, g);
    bx = Math.min(bx, g.box.x1); by = Math.min(by, g.box.y1);
  }
  const arrows = only ? [...only.arrows] : [...doc.arrows.keys()];
  for (const rid of arrows) {
    const r = doc.arrows.get(rid);
    if (!r) continue;
    bx = Math.min(bx, r.x1, r.x2); by = Math.min(by, r.y1, r.y2);
    if (r.kind === 'curved' || r.kind === 'fishhook') {
      const c = arrowControl(r);
      bx = Math.min(bx, c.x); by = Math.min(by, c.y);
    }
  }
  if (!isFinite(bx)) { bx = 0; by = 0; }
  const OX = 60 - bx, OY = 60 - by;
  const X = (x) => f2(x + OX), Y = (y) => f2(y + OY);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const grow = (x, y) => { minX = Math.min(minX, x + OX); minY = Math.min(minY, y + OY); maxX = Math.max(maxX, x + OX); maxY = Math.max(maxY, y + OY); };

  const fonts = new Map(), colors = new Map();
  function fontId(name, charset) {
    const key = name + '|' + charset;
    if (!fonts.has(key)) fonts.set(key, {id:3 + fonts.size, name, charset});
    return fonts.get(key).id;
  }
  const labelFont = safeFontName(st.labelFont);
  const labelFontId = fontId(labelFont, 'utf-8');
  const captionFontId = fontId(safeFontName(st.captionFont), 'utf-8');

  function colorId(value) {
    let hex = (value || '').toLowerCase();
    if (/^#[\da-f]{3}$/.test(hex)) hex = '#' + [...hex.slice(1)].map(ch => ch+ch).join('');
    if (!/^#[\da-f]{6}$/.test(hex) || hex === '#000000') return 3;
    if (hex === '#ffffff') return 2;
    if (!colors.has(hex)) colors.set(hex, colors.size + 4);
    return colors.get(hex);
  }
  function textSpan(text, size, face, family, color) {
    const spans = [];
    for (const ch of text) {
      const name = documentFontFace(family, ch);
      const charset = cjkGlyph.test(ch) && legacyCjkChar(ch) ? 'gb2312' : 'utf-8';
      const font = fontId(name, charset), last = spans.at(-1);
      if (last && last.font === font) last.text += ch;
      else spans.push({font,text:ch});
    }
    const ink = colorId(color);
    return spans.map(r => '<s font="' + r.font + '" size="' + f2(size) + '" face="' + face + '"' +
      (ink === 3 ? '' : ' color="' + ink + '"') + '>' + escapeXml(r.text) + '</s>').join('');
  }
  const labelXml = (a, text, left) => {
    const label = doc.styleOf(a);
    const runs = textRuns(text, true);
    const s = runs.map(r => textSpan(r.s, label.labelSize, r.sub ? 32 : r.sup ? 64 : 96,
      safeFontName(label.labelFont), a.color)).join('');
    return `<t p="${X(a.x - label.labelSize * 0.3)} ${Y(a.y + label.labelSize * 0.35)}" LabelJustification="${left ? 'Right' : 'Left'}" LabelAlignment="${left ? 'Right' : 'Left'}">${s}</t>`;
  };

  for (const frag of frags) {
    const fid = nid();
    const parts = [];
    for (const aid of frag) {
      const a = doc.atoms.get(aid);
      const k = atomKind(a);
      if (an.info.get(aid).unlocated) throw new Error(unlocatedAnchorReason);
      const n = nid();
      nodeId.set(aid, n);
      grow(a.x, a.y);
      const dirs = doc.neighbors(aid).map(({ atom }) => v.norm(v.sub(atom, a)));
      const left = dirs.length > 0 && labelFacesLeft(dirs, 'C');
      const group = doc.relativeGroupIn(a, atomSet);
      if (group && k.kind !== 'element') throw new Error('CDXML 无法为缩写或未定义原子保存立体分组，请使用 V3000 MOL 或 SDF');
      if (k.kind === 'element') {
        let attrs = `id="${n}" p="${X(a.x)} ${Y(a.y)}" Z="${n}"`;
        if (group) {
          if (!stereoGroups.has(group)) stereoGroups.set(group, stereoGroups.size + 1);
          attrs += ` ShowAtomEnhancedStereo="yes" EnhancedStereoType="${group > 0 ? 'And' : 'Or'}" EnhancedStereoGroupNum="${stereoGroups.get(group)}"`;
        }
        if (a.el !== 'C') attrs += ` Element="${atomicNumber(a.el)}"`;
        const h = an.info.get(aid)?.h || 0;
        if (a.el !== 'C' || a.cshow || a.hc != null) attrs += ` NumHydrogens="${h}"`;
        if (a.charge) attrs += ` Charge="${a.charge}"`;
        if (a.iso) attrs += ` Isotope="${a.iso}"`;
        if (a.rad) attrs += ` Radical="${a.rad === 1 ? 'Doublet' : 'Triplet'}"`;
        attrs += ' NeedsClean="yes"';
        const shown = a.el !== 'C' || a.cshow || a.iso || doc.degree(aid) === 0;
        if (shown) {
          let txt = a.el === 'H' && a.iso === 2 ? 'D' : a.el === 'H' && a.iso === 3 ? 'T' : a.el;
          if (h) txt = left && a.el !== 'C' ? `H${h > 1 ? h : ''}${txt}` : `${txt}H${h > 1 ? h : ''}`;
          parts.push(`<n ${attrs}>${labelXml(a, txt, left && h > 0)}</n>`);
        } else parts.push(`<n ${attrs}/>`);
      } else if (k.kind === 'abbr' && ABBR_COORDS[k.abbr.key]) {
        // contracted label: inner fragment + external connection point
        const coords = ABBR_COORDS[k.abbr.key];
        const nb = doc.neighbors(aid)[0]?.atom;
        const ang = nb ? Math.atan2(a.y - nb.y, a.x - nb.x) : 0;
        const bl = st.bondLength;
        const inner = [];
        const innerIds = coords.atoms.map(() => nid());
        coords.atoms.forEach(([el, charge, iso, x, y], i) => {
          const anchor = i === 0 && an.info.get(aid).anchor;
          if (anchor) { charge = anchor.charge; iso = anchor.iso; }
          const rel = v.rot({ x: x - 1, y }, ang);
          let at = `id="${innerIds[i]}" p="${X(a.x + rel.x * bl)} ${Y(a.y + rel.y * bl)}"`;
          if (el !== 'C') at += ` Element="${atomicNumber(el)}"`;
          if (anchor) at += ` NumHydrogens="${an.info.get(aid).h}"`;
          if (anchor?.rad) at += ` Radical="${anchor.rad === 1 ? 'Doublet' : 'Triplet'}"`;
          if (charge) at += ` Charge="${charge}"`;
          if (iso) at += ` Isotope="${iso}"`;
          inner.push(`<n ${at}/>`);
        });
        const ext = nid();
        const pp = nb ? { x: nb.x, y: nb.y } : { x: a.x - bl, y: a.y };
        inner.push(`<n id="${ext}" p="${X(pp.x)} ${Y(pp.y)}" NodeType="ExternalConnectionPoint"/>`);
        inner.push(`<b id="${nid()}" B="${ext}" E="${innerIds[0]}"/>`);
        for (const [i, j, o] of coords.bonds) inner.push(`<b id="${nid()}" B="${innerIds[i]}" E="${innerIds[j]}"${o > 1 ? ` Order="${o}"` : ''}/>`);
        const shownText = left ? (a.label === k.abbr.key ? k.abbr.left : reverseLabel(a.label)) : a.label;
        parts.push(`<n id="${n}" p="${X(a.x)} ${Y(a.y)}" NodeType="Fragment" NeedsClean="yes"><fragment id="${nid()}">${inner.join('')}</fragment>${labelXml(a, shownText, left)}</n>`);
      } else {
        const generic = k.kind === 'generic';
        parts.push(`<n id="${n}" p="${X(a.x)} ${Y(a.y)}" NodeType="${generic ? 'GenericNickname' : 'Unspecified'}"${generic ? ` GenericNickname="${escapeXml(a.label)}"` : ''}>${labelXml(a, a.label, left)}</n>`);
      }
    }
    const fs = new Set(frag);
    for (const b of doc.bondsWithin(fs)) {
      if (!atomSet.has(b.a) || !atomSet.has(b.b)) continue;
      let at = `id="${nid()}" B="${nodeId.get(b.a)}" E="${nodeId.get(b.b)}"`;
      if (b.order === 9) at += ' Order="dative"';
      else if (b.order > 1) at += ` Order="${b.order}"`;
      // (a double bond's Wavy is ChemDraw's crossed, cis / trans unknown one;
      // one in a small ring can only be cis: written as drawn, plain)
      const either = b.stereo === 'either' && b.order === 2 && eitherPlainReason(doc, b, an) !== 'small';
      const disp = { wedge: 'WedgeBegin', hashw: 'WedgedHashBegin', hash: 'Hash', bold: 'Bold', dash: 'Dash', wavy: 'Wavy' }[b.stereo || ''] || (either ? 'Wavy' : '');
      if (disp) at += ` Display="${disp}"`;
      if (either) at += ' DoublePosition="Center"'; // (drawn crossed about the bond line)
      else if (b.order === 2) {
        const pl = doublePlacement(doc, b, an);
        at += ` DoublePosition="${pl.mode === 'center' ? 'Center' : pl.side > 0 ? 'Right' : 'Left'}"`;
      }
      parts.push(`<b ${at}/>`);
    }
    out.push(`<fragment id="${fid}">${parts.join('')}</fragment>`);
  }
  for (const tid of texts) {
    const t = doc.texts.get(tid);
    if (!t) continue;
    const g = textLayouts.get(tid);
    grow(g.box.x1, g.box.y1); grow(g.box.x2, g.box.y2);
    const {size, lineH} = g;
    // CDXML represents soft wrapping with WordWrapWidth, leaving source
    // newlines editable. Do not turn visual breaks into hard paragraphs.
    const lines = t.maxWidth ? layoutText(doc,{...t,maxWidth:0}).lines : g.lines;
    const spans = [];
    for (const [i,line] of lines.entries()) {
      if (i) spans.push(textSpan('\n',size,0,t.font || st.captionFont,t.color));
      for (const r of line.runs) {
        const face = (r.bold ? 1 : 0) | (r.italic ? 2 : 0) | (r.script === 'sub' ? 32 : r.script === 'super' ? 64 : 0);
        spans.push(textSpan(r.s,size,face,r.font,r.c));
      }
    }
    const rad = (t.rotation || 0) * Math.PI / 180;
    const x = t.x - ASCENT * size * Math.sin(rad), y = t.y + ASCENT * size * Math.cos(rad);
    const just = t.align === 'center' ? 'Center' : t.align === 'right' ? 'Right' : 'Left';
    const props = [];
    if (t.rotation) props.push('RotationAngle="' + Math.round(t.rotation * 65536) + '"');
    if (t.maxWidth) props.push('WordWrapWidth="' + Math.min(32767,Math.max(1,Math.round(t.maxWidth))) + '"');
    if (t.lineHeight) props.push('CaptionLineHeight="' + Math.max(2,Math.round(lineH)) + '"');
    const attrs = props.length ? ' ' + props.join(' ') : '';
    out.push('<t id="' + nid() + '" p="' + X(x) + ' ' + Y(y) + '" BoundingBox="' +
      [X(g.box.x1),Y(g.box.y1),X(g.box.x2),Y(g.box.y2)].join(' ') + '" Justification="' + just +
      '" LineHeight="' + (t.lineHeight ? Math.max(2,Math.round(lineH)) : 'auto') + '"' + attrs + '>' +
      (spans.join('') || '<s font="' + captionFontId + '"></s>') + '</t>');
  }
  for (const rid of arrows) {
    const r = doc.arrows.get(rid);
    if (!r) continue;
    grow(r.x1, r.y1); grow(r.x2, r.y2);
    const curved = r.kind === 'curved' || r.kind === 'fishhook';
    if (curved || r.kind === 'noreact') {
      const geom = arrowGeometry(doc, r);
      const box = itemsBBox(geom.items);
      if (!box) continue;
      grow(box.x1, box.y1); grow(box.x2, box.y2);
      const bounds = `${X(box.x1)} ${Y(box.y1)} ${X(box.x2)} ${Y(box.y2)}`;
      const point3D = (p) => `${X(p.x)} ${Y(p.y)} 0`;
      const start = { x: r.x1, y: r.y1 }, end = { x: r.x2, y: r.y2 };
      const half = r.kind === 'fishhook';
      const head = !half ? 'Full' : fishhookHeadRight(r) ? 'HalfRight' : 'HalfLeft';
      const common = `BoundingBox="${bounds}" Head3D="${point3D(end)}" Tail3D="${point3D(start)}" ArrowheadType="Solid" ArrowheadHead="${head}" ArrowheadTail="None" LineType="Solid" HeadSize="1000" ArrowheadCenterSize="750" ArrowheadWidth="250"`;
      if (!curved) {
        out.push(`<arrow id="${nid()}" ${common} NoGo="Cross"/>`);
        continue;
      }
      // CDXML uses incoming handle, anchor, outgoing handle triplets. Convert
      // the editor's quadratic exactly to one editable cubic Bézier segment.
      const c = geom.ctrl;
      const pts = [start, start, v.lerp(start, c, 2 / 3), v.lerp(end, c, 2 / 3), end, end];
      const coords = pts.map((p) => { grow(p.x, p.y); return X(p.x) + ' ' + Y(p.y); }).join(' ');
      const curveId = nid();
      out.push(`<curve id="${curveId}" CurvePoints="${coords}" CurveType="${half ? 32 : 8}" ArrowheadHead="${head}" HeadSize="1000"/>`);
      out.push(`<arrow id="${nid()}" ${common}${arcAttributes(start, end, c, point3D)} SupersededBy="${curveId}"/>`);
      continue;
    }
    const type = { equil: 'Equilibrium', resonance: 'Resonance', retro: 'RetroSynthetic' }[r.kind] || 'FullHead';
    const line = r.kind === 'dashed' ? ' LineType="Dashed"' : '';
    out.push(`<graphic id="${nid()}" BoundingBox="${X(r.x2)} ${Y(r.y2)} ${X(r.x1)} ${Y(r.y1)}" GraphicType="Line" ArrowType="${type}"${line} HeadSize="1000"/>`);
  }
  if (!isFinite(minX)) { minX = minY = 0; maxX = maxY = 10; }
  const bb = `${f2(minX - 10)} ${f2(minY - 10)} ${f2(maxX + 10)} ${f2(maxY + 10)}`;
  const pageW = Math.max(540, Math.ceil(maxX + 60)), pageH = Math.max(720, Math.ceil(maxY + 60));
  const fontTable = [...fonts.values()].map(f => '<font id="' + f.id + '" charset="' + f.charset +
    '" name="' + escapeXml(f.name) + '"/>').join('');
  const colorTable = [...colors.keys()].map(hex => {
    const channels = [1,3,5].map(i => (parseInt(hex.slice(i,i+2),16)/255).toFixed(6));
    return '<color r="' + channels[0] + '" g="' + channels[1] + '" b="' + channels[2] + '"/>';
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8" ?>
<!DOCTYPE CDXML SYSTEM "http://www.cambridgesoft.com/xml/cdxml.dtd" >
<CDXML CreationProgram="OpenDraw" Name="${escapeXml(st.name || '')}" BoundingBox="${bb}" WindowPosition="0 0" WindowSize="0 0" FractionalWidths="yes" InterpretChemically="yes" ShowAtomQuery="yes" ShowAtomStereo="no" ShowAtomEnhancedStereo="yes" ShowAtomNumber="no" ShowBondQuery="yes" ShowBondRxn="yes" ShowBondStereo="no" ShowTerminalCarbonLabels="no" ShowNonTerminalCarbonLabels="no" HideImplicitHydrogens="no" LabelFont="${labelFontId}" LabelSize="${f2(st.labelSize)}" LabelFace="96" CaptionFont="${captionFontId}" CaptionSize="${f2(st.captionSize)}" HashSpacing="${f2(st.hashSpacing)}" MarginWidth="${f2(st.marginWidth)}" LineWidth="${f2(st.lineWidth)}" BoldWidth="${f2(st.boldWidth)}" BondLength="${f2(st.bondLength)}" BondSpacing="${f2(st.bondSpacing)}" ChainAngle="120" LabelJustification="Auto" CaptionJustification="Left" AminoAcidTermini="HOH" ShowSequenceTermini="yes" ShowSequenceBonds="yes" PrintMargins="36 36 36 36" color="0" bgcolor="1"><colortable><color r="1" g="1" b="1"/><color r="0" g="0" b="0"/>${colorTable}</colortable><fonttable>${fontTable}</fonttable><page id="${nid()}" BoundingBox="0 0 ${pageW} ${pageH}" HeaderPosition="36" FooterPosition="36" PrintTrimMarks="yes" HeightPages="1" WidthPages="1">${out.join('')}</page></CDXML>
`;
}
