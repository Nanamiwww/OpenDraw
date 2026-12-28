import { tr } from './locale-core.js';
import {keptElements,bondDetails,freeLabel,inhibitionMarker} from './cdx-details.js';
import {checkedCharge,bondDimensions} from './cdxml-root.js';
import { repeatSelection,repeatTree } from './repeat-units.js';
// ChemDraw CDXML export (structures, captions, arrows) with the document's
// style written as ChemDraw document settings.

import { analyze, atomKind, eitherPlainReason, unlocatedAnchorReason } from './chem.js';
import { atomicNumber } from './elements.js';
import { withoutMarks } from './abbrev.js';
import { abbrCoords } from './abbrcoords.js';
import { buildScene, arrowControl, arrowGeometry, fishhookHeadRight, itemsBBox, doublePlacement, layoutText, labelRunsLeft, labelSpans, lonePairSpots } from './render.js';
import { endPlace, startsNear } from './label-ends.js';
import { labelPlaces } from './label-places.js';
import { graphicXml } from './cdxml-objects.js';
import { circledBonds, graphicBehind } from './graphics.js';
import { documentMeasurements } from './worksheet-data.js';
import { yieldAlerts } from './yield-status.js';
import { readReaction } from './reaction-source.js';
import { analysisGroups, directedStep, worksheetConflict } from './stoichiometry.js';
import {recordTags} from './cdxml-records.js';
import {conditionTag,stepShaft} from './cdxml-conditions.js';
import {conditionNormal} from './condition-parts.js';
import {exchangeSelection} from './cdxml-selection.js';
import {crossingAttributes} from './cdxml-crossings.js';
import {isStepArrow} from './rigid-units.js';
import { escapeXml, v } from './util.js';
import { cjkGlyph, documentFontFace, safeFontName, metrics } from './styles.js';
import { ASCENT, CAP_HEIGHT, textWidth } from './textmetrics.js';
import { touchesPtGeometry, geometryExportReason } from './pt-geometry.js';
import { declaredScopes, declarationExportReason } from './record-declarations.js';

const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const lineDimension = x => Math.abs(x - Number(f2(x))) < .00005 ? f2(x) : x.toFixed(4);
// stereo of a single bond as ChemDraw's Display
const DISPLAY = { wedge: 'WedgeBegin', hashw: 'WedgedHashBegin', hash: 'Hash', bold: 'Bold', dash: 'Dash', wavy: 'Wavy' };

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

// Structures joined by a link (hydrogen bond, multi-centre bond) form one
// fragment in CDXML, because the link is written as a bond.
function joinLinked(doc, frags, graphics) {
  const links = graphics.filter((g) => g.kind === 'link');
  if (!links.length) return frags;
  const at = new Map(), parent = frags.map((_, i) => i);
  frags.forEach((f, i) => f.forEach((id) => at.set(id, i)));
  const root = (i) => { while (parent[i] !== i) i = parent[i]; return i; };
  for (const g of links) { const [first, ...rest] = [...g.a, ...g.b].map((id) => root(at.get(id))); for (const r of rest) parent[root(r)] = root(first); }
  const out = new Map();
  frags.forEach((f, i) => { const r = root(i); out.set(r, [...(out.get(r) || []), ...f]); });
  return [...out.values()];
}

// a line between two atoms that is not a bond must not become one in the file
const plainLine = (g) => g.style === 'solid' && g.a.length === 1 && g.b.length === 1;

// Objects in painting order, those of one group inside a <group>.
function stacked(list, nid, stepTargets) {
  const order = list.map((o, i) => ({ ...o, i })).sort((a, b) => a.level - b.level || a.z - b.z || a.i - b.i);
  const groups = new Map();
  const several = new Set(); // one fragment may hold two molecules of a group, joined by hydrogen bonds
  for(const o of order)if(o.grp!=null){
    if(!groups.has(o.grp))groups.set(o.grp,[]);
    groups.get(o.grp).push(o);
    if(o.several)several.add(o.grp);
  }
  // Readers that resolve reaction roles via page groups need *all*
  // participants addressed at the same level. Do not coalesce two
  // different fragments in one role when the user grouped an entire route.
  const wrap=stepTargets&&[...groups].some(([id,items])=>items.length>1||several.has(id));
  const group=(parts,id)=>{
    const members=parts.filter(p=>p.fid);
    if(wrap&&members.length===1)stepTargets.set(members[0].fid,id);
    return '<group id="'+id+'">'+parts.map(p=>p.xml).join('')+'</group>';
  };
  const done = new Set();
  return order.map((o) => {
    if (o.grp == null) return wrap&&o.fid?group([o],nid()):o.xml;
    if (done.has(o.grp)) return '';
    done.add(o.grp);
    const parts = groups.get(o.grp);
    return parts.length>1||several.has(o.grp)||wrap&&o.fid ? group(parts,nid()) : parts[0].xml;
  }).join('');
}

// A manually filled worksheet can supply an explicit reaction even if
// the drawn arrow never had an imported map. Only a complete, current
// set of rows may claim roles. Amounts and plans remain native data.
export function cdxmlWorksheetRoles(doc) {
  const counts=new Map(),groups=new Map();
  for(const row of doc.measurements.values())if(row.role!=='omit')
    counts.set(row.step,(counts.get(row.step)||0)+1);
  if(!counts.size)return groups;
  for(const row of documentMeasurements(doc)){
    if(row.role==='omit')continue;
    if(!groups.has(row.step))groups.set(row.step,{rows:[],reaction:null});
    groups.get(row.step).rows.push(row);
  }
  for(const [step,g] of groups)if(g.rows.length===counts.get(step)){
    const side=role=>g.rows.filter(r=>r.role===role).flatMap(r=>r.ids.map(id=>[id,0]));
    g.reaction=readReaction([side('in'),[],side('out')],doc.atoms);
  }
  return groups;
}

// What each arrow connects, for arrows that know their participants.
// The CDX/CDXML step stores *pairs of atom IDs*, not the original
// RXN mapping numbers. Never derive correspondences from matching labels.
function schemes(doc, arrows, arrowId, fragmentId, textId, nodeId, nid, shafts) {
  // Only a linked yield exported with its own arrow is a claim about
  // this scheme. Never silently pair a stale yield with reversed roles.
  if(doc.yieldLinks?.length){
    const ids=new Set(doc.yieldLinks.filter(r=>arrowId.has(r.step)&&textId.has(r.id)).map(r=>r.id));
    const [warning]=ids.size?yieldAlerts(doc,ids):[];
    if(warning)throw Error(warning.label);
  }
  const steps = [],stored=cdxmlWorksheetRoles(doc),byFragment=new Map(),captions=new Map();
  let allGroups;
  for(const tid of doc.arrowCaptions){
    const a=doc.texts.get(tid)?.arrowAnchor;
    if(!a||!textId.has(tid)||!arrowId.has(a.id))continue;
    if(!captions.has(a.id))captions.set(a.id,{above:[],below:[]});
    if(a.side==='above'||a.side==='below')captions.get(a.id)[a.side].push(textId.get(tid));
  }
  for(const [id,f] of fragmentId){
    if(!byFragment.has(f))byFragment.set(f,[]);
    byFragment.get(f).push(id);
  }
  for (const rid of arrows) {
    const r=doc.arrows.get(rid);
    if(!r||!arrowId.has(rid)||!isStepArrow(r))continue;
    const {above=[],below=[]}=captions.get(rid)||{};
    // A labelled resonance, retrosynthesis or no-reaction arrow is
    // artwork. Do not assert reactants, products or mapping for it.
    const chemical=r.kind==='arrow'||r.kind==='equil';
    let rxn=chemical&&readReaction(r.rxn,doc.atoms),unconfirmed=false;
    if(rxn){
      // The editor keeps the original map when an arrow is reversed. Write
      // the same orientation the worksheet and the mapper currently show.
      allGroups??=analysisGroups(doc);
      const directed=directedStep(doc,r,rxn,allGroups);
      unconfirmed=!directed;
      if(directed)rxn=directed;
    }
    if(chemical&&!rxn&&stored.has(rid)){
      const {rows,reaction}=stored.get(rid);
      if(rows.every(g=>g.ids.every(id=>fragmentId.has(id)))&&worksheetConflict(doc,r,rows))
        throw Error(tr('请核对箭头方向与计量表中的反应物和产物。'));
      rxn=reaction;
    }
    let roles='';
    if(rxn){
      const groups=rxn.map(list=>new Set(list.map(([id])=>id)));
      const fragments=rxn.map(part=>[...new Set(part.map(([id])=>fragmentId.get(id)))]);
      const valid=fragments.every((fs,i)=>fs.every(f=>f!=null&&byFragment.get(f).every(id=>
        groups[i].has(id)&&doc.neighbors(id).every(n=>groups[i].has(n.atom.id)))));
      if(valid){
        // Never present an unverified import order as the current direction.
        // Incomplete selections still carry the selected structures or
        // captions, without a claim about the roles of the whole step.
        if(unconfirmed)throw Error(tr('无法确认反应方向。请核对箭头与两侧结构的位置。'));
        const [left,agents,right]=fragments;
        roles=' ReactionStepReactants="'+left.join(' ')+'" ReactionStepProducts="'+right.join(' ')+'"';
        // Assign each reagent to the side it occupies on the page. A
        // reversed arrow changes the roles, not the physical caption track.
        const normal=conditionNormal(r),top=[],bottom=[];
        for(const f of agents){
          let lo=Infinity,hi=-Infinity;
          for(const id of byFragment.get(f)){
            const a=doc.atoms.get(id),d=(a.x-r.x1)*normal.x+(a.y-r.y1)*normal.y;
            lo=Math.min(lo,d);hi=Math.max(hi,d);
          }
          (lo+hi>1e-7?bottom:top).push(f);
        }
        above.unshift(...top);below.unshift(...bottom);
        const rhs=new Map(rxn[2].filter(([,num])=>num).map(([id,num])=>[num,nodeId.get(id)]));
        const pairs=rxn[0].filter(([id,num])=>num&&rhs.get(num)&&nodeId.has(id)).sort((a,b)=>a[1]-b[1])
          .flatMap(([id,num])=>[nodeId.get(id),rhs.get(num)]);
        if(pairs.length)roles+=' ReactionStepAtomMap="'+pairs.join(' ')+'"';
      }
    }
    if(!roles&&!above.length&&!below.length)continue;
    const [upper,lower]=shafts.get(rid).swap?[below,above]:[above,below];
    if(upper.length)roles+=' ReactionStepObjectsAboveArrow="'+upper.join(' ')+'"';
    if(lower.length)roles+=' ReactionStepObjectsBelowArrow="'+lower.join(' ')+'"';
    steps.push('<step id="'+nid()+'" ReactionStepArrows="'+arrowId.get(rid)+'"'+roles+'/>');
  }
  return steps.length?'<scheme id="'+nid()+'">'+steps.join('')+'</scheme>':'';
}

export function docToCdxml(doc, only = null,{records=false}={}) {
  if (touchesPtGeometry(doc, only?.atoms)) throw new Error(tr(geometryExportReason));
  if (declaredScopes(doc,only?.atoms).length) throw new Error(tr(declarationExportReason));
  const st = doc.style;
  const an = analyze(doc);
  let id = 1000;
  const nid = () => ++id;
  const atomIds = only ? [...only.atoms] : [...doc.atoms.keys()];
  for (const id of atomIds) {
    const atom = doc.atoms.get(id);
    if (atom && atom.charge !== undefined) checkedCharge(atom.charge, id);
  }
  const atomSet = new Set(atomIds);
  const stereoGroups = new Map();
  const scene = buildScene(doc, only ? { only: { ...only, arrows: new Set(only.arrows), texts: new Set(only.texts) } } : {});
  const clipped = only && exchangeSelection(doc, atomSet, scene);
  const structure = clipped?.part || doc, chemistry = clipped ? analyze(structure) : an;
  const ink = clipped ? buildScene(structure) : scene;
  const graphics = [...scene.graphicGeom.keys()].map((id) => doc.graphics.get(id));
  const circled = circledBonds(doc);
  const frags = joinLinked(doc, doc.fragments(atomIds), graphics);
  const recordData=records?recordTags(doc,atomIds,frags,nid):new Map();
  const nodeId = new Map(), fragmentId = new Map(), bondIds = new Map();
  const bondId = (b) => { if (!bondIds.has(b.id)) bondIds.set(b.id, nid()); return bondIds.get(b.id); };
  const crossing = crossingAttributes(structure,ink,bondId);
  // {xml, z, level, grp}: level 0 under the structures, 1 the structures, 2 over them
  const out = [], pairs = [], put = (xml, o, level) => out.push({ xml, z: o?.z || 0, level, grp: o?.grp, several: o?.several,fid:o?.fid });
  // translate everything onto the page (ChemDraw expects positive coordinates)
  let bx = Infinity, by = Infinity;
  for (const aid of atomIds) { const a = doc.atoms.get(aid); if (a) { bx = Math.min(bx, a.x); by = Math.min(by, a.y); } }
  const texts = only ? doc.outputTextIds(atomSet, only.texts, only.arrows) : [...doc.texts.keys()];
  const textLayouts = new Map();
  for (const tid of texts) {
    const t = doc.texts.get(tid);
    if (!t) continue;
    const g = layoutText(doc, t);
    textLayouts.set(tid, g);
    bx = Math.min(bx, g.box.x1); by = Math.min(by, g.box.y1);
  }
  const arrows = only ? [...only.arrows] : [...doc.arrows.keys()];
  const stepIds = new Set(arrows.filter(id=>doc.arrows.has(id)&&isStepArrow(doc.arrows.get(id))));
  for (const rid of arrows) {
    const r = doc.arrows.get(rid);
    if (!r) continue;
    bx = Math.min(bx, r.x1, r.x2); by = Math.min(by, r.y1, r.y2);
    if (r.kind === 'curved' || r.kind === 'fishhook') {
      const c = arrowControl(r);
      bx = Math.min(bx, c.x); by = Math.min(by, c.y);
    }
  }
  if (scene.bbox && graphics.length) { bx = Math.min(bx, scene.bbox.x1); by = Math.min(by, scene.bbox.y1); }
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
  const colour = (c) => { const i = colorId(c); return i === 3 ? '' : ` color="${i}"`; };
  const pt = (p) => { grow(p.x, p.y); return `${X(p.x)} ${Y(p.y)}`; };
  const looseText = (x, y, s, size, face, font, color) => `<t id="${nid()}" p="${X(x)} ${Y(y)}" Justification="Left" InterpretChemically="no">${textSpan(s, size, face, font, color)}</t>`;
  // the label as it stands on the screen; face 96 sets figures as in a formula,
  // so it is left off where they are to stay on the line (Cy5)
  const labelXml = (a, left, whole = true) => {
    const L = ink.labels.get(a.id), label = doc.styleOf(a);
    if (!L?.runs) return '';
    const { runs, sign } = labelSpans(L);
    const s = (whole && sign ? [...runs, sign] : runs).map((r) => textSpan(r.sign ? r.s.replace('−', '-') : r.s, label.labelSize, (r.kind === 'sub' ? 32 : r.kind === 'sup' ? 64 : /\d/.test(r.s) ? 0 : 96) + (r.italic ? 2 : 0),
      safeFontName(label.labelFont), a.color)).join('');
    // hydrogens above or below the symbol: the text starts with the upper line
    const row = runs.find((r) => r.row)?.row || 0, side = left ? 'Right' : 'Left';
    return `<t p="${X(a.x - label.labelSize * 0.3)} ${Y(a.y + label.labelSize * (row < 0 ? -0.485 : 0.35))}" LabelJustification="${side}" LabelAlignment="${row < 0 ? 'Above' : row > 0 ? 'Below' : side}">${s}</t>`;
  };
  // the charge of an element drawn away from its symbol, or on a carbon without one
  const signXml = (a, n) => {
    const L = ink.labels.get(a.id), q = a.charge || 0;
    const t = L?.runs ? labelSpans(L).sign : Math.abs(q) === 1 ? L?.items?.find((it) => it.t === 'text') : null;
    if (!t || !/^[+−]$/.test(t.s)) return '';
    const w = t.w ?? textWidth(t.s, t.size), c = { x: t.x + w / 2, y: t.y - CAP_HEIGHT * t.size / 2 }, r = doc.styleOf(a).labelSize * 0.75;
    return `<graphic id="${nid()}" BoundingBox="${pt(c)} ${pt({ x: c.x - r, y: c.y })}"${colour(a.color)} GraphicType="Symbol" SymbolType="${t.s === '+' ? 'Plus' : 'Minus'}"><represent attribute="Charge" object="${n}"/></graphic>`;
  };

  // atoms and bonds keep their colour and highlight, and the widths of a
  // structure drawn smaller or larger than the rest
  const lookAttrs = (o, stroke) => {
    const own = doc.styleOf(o);
    // Save the actual weight of a projected stroke as a standard CDX
    // dimension. Bold is a different bond display with stereo semantics.
    // The recipient gets editable paper geometry, not a second camera.
    return colour(o.color) + (o.hl ? ` highlightColor="${colorId(o.hl)}"` : '') +
      (own === st && (stroke == null || stroke === st.lineWidth) ? '' : bondDimensions.map(([name, k]) => {
        if (k === 'bondLength' && o.order == null) return '';
        const line = k === 'lineWidth', value = line && stroke != null ? stroke : own[k];
        if (Math.abs(value - st[k]) < .00005) return '';
        return ` ${name}="${lineDimension(value)}"`;
      }).join(''));
  };
  const textId = new Map(), arrowId = new Map();
  const putArrow = (r, xml) => { const n = nid(); arrowId.set(r.id, n); put(xml(n), r, r.z < 0 ? 1 : 2); };
  const inCircle = new Set();
  for (const g of graphics) if (g.kind === 'ring' && g.circle) g.atoms.forEach((id, i) => { const b = doc.bondBetween(id, g.atoms[(i + 1) % g.atoms.length]); if (b) inCircle.add(b.id); });

  const group = (id) => { const k = atomSet.has(id) && atomKind(structure.atoms.get(id)); return k?.kind === 'abbr' ? abbrCoords(k.abbr) : null; };
  const within = labelPlaces(structure, atomSet, { def: group }).inner;
  for (const frag of frags) {
    const fid = nid();
    const parts = [], marks = [];
    for (const aid of frag) {
      const a = structure.atoms.get(aid);
      const k = atomKind(a);
      if (chemistry.info.get(aid).unlocated) throw new Error(tr(unlocatedAnchorReason));
      const n = nid();
      nodeId.set(aid, n);
      grow(a.x, a.y);
      const dirs = structure.neighbors(aid).map(({ atom }) => v.norm(v.sub(atom, a)));
      const left = dirs.length > 0 && labelRunsLeft(structure, a, dirs);
      const group = doc.relativeGroupIn(a, atomSet);
      if (group && k.kind !== 'element') throw new Error(tr('CDXML 无法为缩写或未定义原子保存立体分组，请使用 V3000 MOL 或 SDF'));
      if (k.kind === 'element') {
        let attrs = `id="${n}" p="${X(a.x)} ${Y(a.y)}" Z="${n}"`;
        if (group) {
          if (!stereoGroups.has(group)) stereoGroups.set(group, stereoGroups.size + 1);
          attrs += ` ShowAtomEnhancedStereo="yes" EnhancedStereoType="${group > 0 ? 'And' : 'Or'}" EnhancedStereoGroupNum="${stereoGroups.get(group)}"`;
        }
        if (a.el !== 'C') attrs += ` Element="${atomicNumber(a.el)}"`;
        const h = chemistry.info.get(aid)?.h || 0;
        if (a.el !== 'C' || a.cshow || a.hc != null) attrs += ` NumHydrogens="${h}"`;
        if (a.charge) attrs += ` Charge="${a.charge}"`;
        if (a.iso) attrs += ` Isotope="${a.iso}"`;
        if (a.rad) attrs += ` Radical="${a.rad === 1 ? 'Doublet' : 'Triplet'}"`;
        // A reader may discard NumHydrogens when asked to recalculate
        // valence. Honour the author's explicit H count, including zero.
        attrs += lookAttrs(a) + (a.hc==null||a.cdAutoH===a.hc?' NeedsClean="yes"':'');
        // Isotope and atom identity are sufficient for ChemDraw to
        // generate the atom label. A redundant rich 13CH3 caption is
        // treated as a pseudoatom by some other CDX readers.
        const text = a.el==='C'&&a.iso?'':labelXml(a, !!ink.labels.get(aid)?.runs?.some((r) => (r.isH || r.sign === 'inline') && !r.row && r.x < a.x), false);
        parts.push(text ? `<n ${attrs}>${text}</n>` : `<n ${attrs}/>`);
        marks.push(signXml(a, n));
      } else if(keptElements(a)){
        const charge = a.charge ? ` Charge="${a.charge}"` : '';
        parts.push(`<n id="${n}" p="${X(a.x)} ${Y(a.y)}" NodeType="ElementList" ElementList="${keptElements(a)}"${charge}${lookAttrs(a)}>${labelXml(a,false)}</n>`);
      } else if (k.kind === 'abbr' && abbrCoords(k.abbr)) {
        // contracted label: inner fragment + external connection point
        const coords = abbrCoords(k.abbr);
        const joined = structure.neighbors(aid).map((n) => ({ ...n, place: endPlace(n.bond, a) }));
        const bl = st.bondLength, places = within.get(aid);
        const inner = [];
        // A label cut away from every parent has no external connection
        // point. Emit its atoms directly, so it cannot turn into plain text
        // or an unconnected pseudoatom in another reader.
        const alone = !joined.length && clipped?.cut.has(aid);
        const innerIds = coords.atoms.map((_, i) => alone && !i ? n : nid());
        coords.atoms.forEach(([el, charge, iso], i) => {
          const anchor = i === 0 && chemistry.info.get(aid).anchor;
          if (anchor) { charge = anchor.charge; iso = anchor.iso; }
          let at = `id="${innerIds[i]}" p="${X(places[i].x)} ${Y(places[i].y)}"`;
          if (el !== 'C') at += ` Element="${atomicNumber(el)}"`;
          if (anchor) at += ` NumHydrogens="${chemistry.info.get(aid).h}"`;
          if (anchor?.rad) at += ` Radical="${anchor.rad === 1 ? 'Doublet' : 'Triplet'}"`;
          if (charge) at += ` Charge="${checkedCharge(charge,aid)}"`;
          if (iso) at += ` Isotope="${iso}"`;
          if (alone) {
            grow(places[i].x, places[i].y);
            at += lookAttrs(a);
            if (anchor && anchor.hc == null) at += ' NeedsClean="yes"';
          }
          inner.push(`<n ${at}/>`);
        });
        // a connection point for each bond, in the order the bonds are listed
        const ends = joined.length || alone ? joined : [{ atom: { x: a.x - bl, y: a.y }, place: 0 }], points = [];
        for (const { atom: p, place } of ends) {
          const ext = nid();
          points.push(ext);
          inner.push(`<n id="${ext}" p="${X(p.x)} ${Y(p.y)}" NodeType="ExternalConnectionPoint"/>`);
          inner.push(`<b id="${nid()}" B="${ext}" E="${innerIds[place]}"/>`);
        }
        const several = joined.length > 1;
        const ordering = several ? ` BondOrdering="${joined.map(({bond}) => bondId(bond)).join(' ')}"` : '', connections = several ? ` ConnectionOrder="${points.join(' ')}"` : '';
        for (const [i, j, o, st] of coords.bonds) inner.push(`<b id="${nid()}" B="${innerIds[i]}" E="${innerIds[j]}"${o > 1 ? ` Order="${o}"` : ''}${st ? ` Display="${DISPLAY[st] || 'Wavy'}"` : ''}${st === 'either' ? ' DoublePosition="Center"' : ''}/>`);
        if (alone) { parts.push(inner.join('')); continue; }
        parts.push(`<n id="${n}" p="${X(a.x)} ${Y(a.y)}" NodeType="Fragment"${lookAttrs(a)}${ordering} NeedsClean="yes"><fragment id="${nid()}"${connections}>${inner.join('')}</fragment>${labelXml(a, left)}</n>`);
      } else {
        const generic = k.kind === 'generic';
        parts.push(`<n id="${n}" p="${X(a.x)} ${Y(a.y)}" NodeType="${generic ? 'GenericNickname' : 'Unspecified'}"${generic ? ` GenericNickname="${escapeXml(withoutMarks(a.label))}"` : ''}${lookAttrs(a)}>${labelXml(a, left)}</n>`);
      }
    }
    const fs = new Set(frag);
    // the character of a label such as CH2CH2O that a bond starts at
    const character = (b, id) => {
      const a = structure.atoms.get(id), geom = ink.bondGeom.get(b.id);
      if (!b.ends || !startsNear(b, a) || !geom) return null;
      const x = (b.a === id ? geom.a : geom.b).x;
      let best = null, off = Infinity, n = 0;
      for (const r of labelSpans(ink.labels.get(id)).runs) for (let i = 0; i < r.s.length; i++, n++) {
        const at = (k) => textWidth(r.s.slice(0, k), r.size, { italic: r.italic, family: r.family }), d = Math.abs(r.x + (at(i) + at(i + 1)) / 2 - x);
        if (d < off - 1e-6) { off = d; best = n; }
      }
      return best;
    };
    for (const b of doc.bondsWithin(fs)) {
      if (!atomSet.has(b.a) || !atomSet.has(b.b)) continue;
      let at = `id="${bondId(b)}" B="${nodeId.get(b.a)}" E="${nodeId.get(b.b)}"`;
      const stroke = !b.stereo && b.order !== 9 ? scene.bondGeom.get(b.id)?.items.find(it => it.t === 'line')?.w : undefined;
      at += lookAttrs(b, stroke) + crossing(b);
      if (b.order === 2 || b.order === 3) {
        const own = doc.styleOf(b);
        // The binary percentage has only one decimal place. Supply the
        // alternate coordinate when that precision would move the rails.
        if (Math.abs(own.bondSpacing * 10 - Math.round(own.bondSpacing * 10)) > 1e-6)
          at += ` BondSpacingAbs="${lineDimension(own.bondSpacing * own.bondLength / 100)}"`;
      }
      for (const [id, name] of [[b.a, 'Begin'], [b.b, 'End']]) { const k = character(structure.bonds.get(b.id), id); if (k != null) at += ` ${name}Attach="${k}"`; }
      if (circled.has(b.id) || (b.order === 1 && !b.stereo && inCircle.has(b.id))) { // a delocalised ring
        parts.push(`<b ${at} Order="1.5" Display="Dash" Display2="Dash"/>`);
        continue;
      }
      const extra=bondDetails(b);
      if(extra?.topology)at+=' Topology="'+extra.topology+'"';
      if(extra?.reaction)at+=' RxnParticipation="'+extra.reaction+'"';
      if(extra?.second)at+=' Display2="'+extra.second+'"';
      if(extra?.order)at+=' Order="'+extra.order+'"';
      else if (b.order === 9) at += ' Order="dative"';
      else if (b.order > 1) at += ` Order="${b.order}"`;
      // (a double bond's Wavy is ChemDraw's crossed, cis / trans unknown one;
      // one in a small ring can only be cis: written as drawn, plain)
      const either = b.stereo === 'either' && b.order === 2 && eitherPlainReason(doc, b, an) !== 'small';
      const disp = extra?.display || DISPLAY[b.stereo || ''] || (either ? 'Wavy' : '');
      if (disp) at += ` Display="${disp}"`;
      if (either) at += ' DoublePosition="Center"'; // (drawn crossed about the bond line)
      else if (b.order === 2) {
        const pl = doublePlacement(doc, b, an);
        at += ` DoublePosition="${pl.mode === 'center' ? 'Center' : pl.side > 0 ? 'Right' : 'Left'}"`;
      }
      parts.push(`<b ${at}/>`);
    }
    // links between atoms or ring centres are bonds here, as ChemDraw draws them
    for (const g of graphics) {
      if (g.kind !== 'link' || plainLine(g) || !fs.has(g.a[0]) || !fs.has(g.b[0])) continue;
      const end = (ids) => {
        if (ids.length === 1) return nodeId.get(ids[0]);
        const c = ids.reduce((s, id) => { const a = doc.atoms.get(id); return { x: s.x + a.x / ids.length, y: s.y + a.y / ids.length }; }, { x: 0, y: 0 }), n = nid();
        parts.push(`<n id="${n}" p="${pt(c)}" NodeType="MultiAttachment" Attachments="${ids.map((id) => nodeId.get(id)).join(' ')}"/>`);
        return n;
      };
      const B = end(g.a), E = end(g.b);
      if(g.style==='dash'&&['ionic','threecenter'].includes(g.cdLink)){
        parts.push(`<b id="${nid()}" B="${B}" E="${E}" Order="${g.cdLink}"${colour(g.color)}/>`);
        continue;
      }
      parts.push(`<b id="${nid()}" B="${B}" E="${E}"${{ hbond: ' Order="hydrogen"', dash: ' Order="0.5" Display="Dash"', solid: '', arrow: ' Order="dative"' }[g.style]}${colour(g.color)}/>`);
    }
    parts.push(...marks);
    for (const aid of frag) {
      const a = doc.atoms.get(aid);
      if (!a.lp) continue;
      const M = metrics(doc.styleOf(a)), dirs = doc.neighbors(aid).map(({ atom }) => v.norm(v.sub(atom, a))), L = scene.labels.get(aid);
      for (const p of lonePairSpots(a, M, dirs, L && !L.hidden ? L.shapes : null)) {
        const [s, t] = p.dots, u = v.norm(v.sub(s, t)), end = v.add(p, v.mul(u, M.size * 0.375));
        parts.push(`<graphic id="${nid()}" BoundingBox="${pt(end)} ${pt(p)}" GraphicType="Symbol" SymbolType="LonePair"${colour(a.color)}><represent attribute="Radical" object="${nodeId.get(aid)}"/></graphic>`);
      }
    }
    for (const id of frag) fragmentId.set(id, fid);
    const own = new Set(frag.map((id) => doc.atoms.get(id).grp));
    put(`<fragment id="${fid}">${parts.join('')}${recordData.get(frag)||''}</fragment>`, { fid, grp: own.size === 1 ? [...own][0] : undefined, several: doc.fragments(frag).length > 1 }, 1);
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
    // Current readers prefer CaptionJustification. Keep the older
    // Justification value beside it for programs still using that field.
    const props = ['CaptionJustification="' + just + '"'];
    if (t.rotation) props.push('RotationAngle="' + Math.round(t.rotation * 65536) + '"');
    if (t.maxWidth) props.push('WordWrapWidth="' + Math.min(32767,Math.max(1,Math.round(t.maxWidth))) + '"');
    if (t.lineHeight) props.push('CaptionLineHeight="' + Math.max(2,Math.round(lineH)) + '"');
    const attrs = props.length ? ' ' + props.join(' ') : '';
    const tId = nid();
    textId.set(tid, tId);
    const caption='<t id="' + tId + '" p="' + X(x) + ' ' + Y(y) + '" BoundingBox="' +
      [X(g.box.x1),Y(g.box.y1),X(g.box.x2),Y(g.box.y2)].join(' ') + '" Justification="' + just +
      '" LineHeight="' + (t.lineHeight ? Math.max(2,Math.round(lineH)) : 'auto') + '"' + attrs + '>' +
      (spans.join('') || '<s font="' + captionFontId + '"></s>') +
      (stepIds.has(t.arrowAnchor?.id)?conditionTag(t,lines,nid):'') + '</t>';
    const label=freeLabel(t);
    if(!label){put(caption,t,t.z<0?1:2);continue;}
    const centre={x:(g.box.x1+g.box.x2)/2,y:(g.box.y1+g.box.y2)/2};
    const n=nid(),fid=nid();
    let details='',inner='';
    if(!label.def)details=label.kind==='GenericNickname'?' GenericNickname="'+escapeXml(label.label)+'" NumHydrogens="0"':'';
    else{
      const ids=label.def.atoms.map(()=>nid());
      const nodes=label.def.atoms.map(([el,ch,iso,dx,dy],i)=>{
        const p=pt({x:centre.x+dx*st.bondLength,y:centre.y+dy*st.bondLength});
        let a=el==='C'?'':' Element="'+atomicNumber(el)+'"';
        if(ch)a+=' Charge="'+checkedCharge(ch,ids[i])+'"';
        if(iso)a+=' Isotope="'+iso+'"';
        if(label.names?.[i])a+=' NodeType="GenericNickname" GenericNickname="'+escapeXml(label.names[i])+'"';
        if(label.hc[i]!=null)a+=' NumHydrogens="'+label.hc[i]+'" NeedsClean="yes"';
        return '<n id="'+ids[i]+'" p="'+p+'"'+a+'/>';
      });
      const edges=label.def.bonds.map(([a,b,o,s])=>'<b id="'+nid()+'" B="'+ids[a]+'" E="'+ids[b]+'" Order="'+o+'"'+(s?' Display="'+(DISPLAY[s]||'Wavy')+'"':'')+'/>');
      inner='<fragment id="'+nid()+'">'+nodes.join('')+edges.join('')+'</fragment>';
    }
    put(`<fragment id="${fid}"><n id="${n}" p="${pt(centre)}" NodeType="${label.kind}"${details} NeedsClean="yes">${inner}${caption}</n></fragment>`,t,t.z<0?1:2);
  }
  const requested=only?repeatSelection(doc,new Set(only.atoms)):doc.repeatUnits;
  if((requested?.length||0)!==scene.repeatGeom.length)throw new Error(tr('请检查重复单元及其两条跨界键'));
  const trees=repeatTree(scene.repeatGeom.map(info=>info.unit));
  const bracketXml=tree=>{
    const {unit,box}=scene.repeatGeom[tree.index];
    const contents=unit.atoms.map(i=>nodeId.get(i));
    if(contents.some(i=>!i))throw new Error(tr('请检查重复单元及其两条跨界键'));
    const pattern=({HT:'HeadToTail',HH:'HeadToHead',EU:'EitherUnknown'})[unit.connect];
    const bracket=({round:'Round',curly:'Curly'})[unit.shape]||'Square';
    const usage=unit.multiple?'BracketUsage="MultipleGroup"':'BracketUsage="SRU"'+
      (unit.connect==='HT'?'':' PolymerRepeatPattern="'+pattern+'"');
    const count=unit.multiple?'RepeatCount="'+escapeXml(unit.label)+'"':'SRULabel="'+escapeXml(unit.label)+'"';
    const tags=box.bars.map(([a,b,c],k)=>{
      const gr=nid(),inner=nodeId.get(c.inside),bond=bondIds.get(c.id);
      if(!inner||!bond)throw new Error(tr('请检查重复单元及其两条跨界键'));
      put(`<graphic id="${gr}" BoundingBox="${pt(k?a:b)} ${pt(k?b:a)}" GraphicType="Bracket" BracketType="${bracket}" LipSize="60" ${usage}/>`,{},2);
      return `<bracketattachment id="${nid()}" GraphicID="${gr}"><crossingbond id="${nid()}" BondID="${bond}" InnerAtomID="${inner}"/></bracketattachment>`;
    });
    return `<bracketedgroup id="${nid()}" ${usage} ${count} BracketedObjectIDs="${contents.join(' ')}">${tree.children.map(bracketXml).join('')}${tags.join('')}</bracketedgroup>`;
  };
  for(const n of trees)if(!n.parent)pairs.push(bracketXml(n));
  for (const g of graphics) {
    if (g.kind === 'link' && !plainLine(g)) continue;
    const before = id, list = graphicXml(doc, g, scene.graphicGeom.get(g.id), { nid, pt, colour, colourId: colorId, text: looseText, node: (id) => nodeId.get(id) });
    for (const xml of list) put(xml, list.length > 1 && !g.grp ? { z: g.z, grp: 'g' + g.id } : g, graphicBehind(g) ? 0 : 2);
    if (g.kind === 'bracket' && !g.side) { // the two brackets and what stands between them
      const a = -(g.rot || 0) * Math.PI / 180;
      const inside = [...nodeId].filter(([aid]) => { const q = v.rot(v.sub(doc.atoms.get(aid), g), a); return Math.abs(q.x) < g.w / 2 && Math.abs(q.y) < g.h / 2; }).map(([, n]) => n);
      pairs.push(`<bracketedgroup id="${nid()}" BracketedObjectIDs="${inside.join(' ')}"><bracketattachment id="${nid()}" GraphicID="${before + 1}"/><bracketattachment id="${nid()}" GraphicID="${before + 2}"/></bracketedgroup>`);
    }
  }
  const shafts = new Map();
  for (const rid of arrows) {
    const r = doc.arrows.get(rid);
    if (!r) continue;
    const shaft = stepShaft(r, OX, OY);
    shafts.set(rid, shaft);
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
      const common = `BoundingBox="${bounds}" Head3D="${curved ? point3D(end) : shaft.head+' 0'}" Tail3D="${curved ? point3D(start) : shaft.tail+' 0'}" ArrowheadType="Solid" ArrowheadHead="${head}" ArrowheadTail="None" LineType="Solid" HeadSize="1000" ArrowheadCenterSize="750" ArrowheadWidth="250"`;
      if (!curved) {
        putArrow(r, (id) => `<arrow id="${id}" ${common}${colour(r.color)} NoGo="Cross"/>`);
        continue;
      }
      // CDXML uses incoming handle, anchor, outgoing handle triplets. Convert
      // the editor's quadratic exactly to one editable cubic Bézier segment.
      const c = geom.ctrl;
      const pts = [start, start, v.lerp(start, c, 2 / 3), v.lerp(end, c, 2 / 3), end, end];
      const coords = pts.map((p) => { grow(p.x, p.y); return X(p.x) + ' ' + Y(p.y); }).join(' ');
      putArrow(r, (curveId) => `<curve id="${curveId}" CurvePoints="${coords}" CurveType="${half ? 32 : 8}" ArrowheadHead="${head}" HeadSize="1000"${colour(r.color)}/>` +
        `<arrow id="${nid()}" ${common}${arcAttributes(start, end, c, point3D)}${colour(r.color)} SupersededBy="${curveId}"/>`);
      continue;
    }
    if (r.kind === 'dipole' || r.kind === 'block' || r.bias) {
      const box = itemsBBox(arrowGeometry(doc, r).items);
      const how = r.bias ? `ArrowheadType="Solid" ArrowheadHead="HalfLeft" ArrowheadTail="HalfLeft" ArrowShaftSpacing="300" ArrowEquilibriumRatio="${r.bias === 'forward' ? 300 : 33}"`
        : r.kind === 'block' ? 'ArrowheadType="Hollow" ArrowheadHead="Full" ArrowShaftSpacing="600"' : 'ArrowheadType="Solid" ArrowheadHead="Full" Dipole="yes"';
      putArrow(r, (id) => `<arrow id="${id}" BoundingBox="${pt({ x: box.x1, y: box.y1 })} ${pt({ x: box.x2, y: box.y2 })}" Head3D="${shaft.head} 0" Tail3D="${shaft.tail} 0" ${how} HeadSize="1000" ArrowheadCenterSize="875" ArrowheadWidth="250"${colour(r.color)}/>`);
      continue;
    }
    if (r.kind === 'inhibit') {
      // Keep the strokes together even when the user grouped the arrow
      // with another object. They can still be drawn as ordinary lines.
      const own = doc.styleOf(r);
      // Preserve overrides even when the shaft is too short for the full
      // cap. Store only its two drawing dimensions, never the style name.
      const local = own !== st || own.bondLength !== +f2(st.bondLength) || own.lineWidth !== +lineDimension(st.lineWidth);
      const name = inhibitionMarker(local ? own : null);
      const lines = arrowGeometry(doc, r).items.map(it =>
        `<graphic id="${nid()}" BoundingBox="${pt({ x: it.x2, y: it.y2 })} ${pt({ x: it.x1, y: it.y1 })}" GraphicType="Line" LineWidth="${+it.w.toFixed(4)}"${colour(r.color)}/>`);
      if (lines.length) put(`<group id="${nid()}" Name="${name}">${lines.join('')}</group>`, r, r.z < 0 ? 1 : 2);
      continue;
    }
    const type = { equil: 'Equilibrium', resonance: 'Resonance', retro: 'RetroSynthetic' }[r.kind] || 'FullHead';
    const line = r.kind === 'dashed' ? ' LineType="Dashed"' : '';
    putArrow(r, (id) => `<graphic id="${id}" BoundingBox="${shaft.head} ${shaft.tail}" GraphicType="Line" ArrowType="${type}"${line}${colour(r.color)} HeadSize="1000"/>`);
  }
  const target=arrows.some(id=>doc.arrows.get(id)?.rxn||doc.measurements.size)?new Map():null;
  const drawing=stacked(out,nid,target);
  if(target?.size)for(const [id,f] of fragmentId)if(target.has(f))fragmentId.set(id,target.get(f));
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
<CDXML CreationProgram="OpenDraw" Name="${escapeXml(st.name || '')}" BoundingBox="${bb}" WindowPosition="0 0" WindowSize="0 0" FractionalWidths="yes" InterpretChemically="yes" ShowAtomQuery="yes" ShowAtomStereo="no" ShowAtomEnhancedStereo="yes" ShowAtomNumber="no" ShowBondQuery="yes" ShowBondRxn="yes" ShowBondStereo="no" ShowTerminalCarbonLabels="no" ShowNonTerminalCarbonLabels="no" HideImplicitHydrogens="no" LabelFont="${labelFontId}" LabelSize="${f2(st.labelSize)}" LabelFace="96" CaptionFont="${captionFontId}" CaptionSize="${f2(st.captionSize)}" HashSpacing="${lineDimension(st.hashSpacing)}" MarginWidth="${lineDimension(st.marginWidth)}" LineWidth="${lineDimension(st.lineWidth)}" BoldWidth="${lineDimension(st.boldWidth)}" BondLength="${lineDimension(st.bondLength)}" BondSpacing="${lineDimension(st.bondSpacing)}" ChainAngle="120" LabelJustification="Auto" CaptionJustification="Left" AminoAcidTermini="HOH" ShowSequenceTermini="yes" ShowSequenceBonds="yes" PrintMargins="36 36 36 36" color="0" bgcolor="1"><colortable><color r="1" g="1" b="1"/><color r="0" g="0" b="0"/>${colorTable}</colortable><fonttable>${fontTable}</fonttable><page id="${nid()}" BoundingBox="0 0 ${pageW} ${pageH}" HeaderPosition="36" FooterPosition="36" PrintTrimMarks="yes" HeightPages="1" WidthPages="1">${drawing}${pairs.join('')}${schemes(doc, arrows, arrowId, fragmentId, textId, nodeId, nid, shafts)}</page></CDXML>
`;
}
