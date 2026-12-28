import { tr } from './locale-core.js';
import {graphBudget, GraphLimitError} from './graph-limits.js';
import {readAtomData,checkDataCount,graphAtomData} from './atom-data.js';
import {cdxQueryReason,hasQuery,keptElements,queryOrder} from './cdx-details.js';
import { graphRepeats,readRepeatUnits,MAX_SRU,withRepeats } from './repeat-units.js';
// Conversions between the drawing and chemical file formats.

import { parseRxn, isRxn } from './rxn.js';
import { smilesLines } from './smiles-record.js';
import { parseMolfile, normalizeMol, writeMolfile, isCountsLine, isV3000, v2000ChiralFlag, splitSdfNumbered, sdfMeta, MolfileError } from './molfile.js';
import { parseLabel, plainScripts, typedLabel, resolveAbbr } from './abbrev.js';
import { abbrCoords } from './abbrcoords.js';
import { findNickname } from './nicknames.js';
import { unlocatedAnchorReason, analyze, atomKind } from './chem.js';
import { bondValenceSums } from './bond-valence.js';
import { touchesPtGeometry, geometryExportReason } from './pt-geometry.js';
import { declaredScopes, declarationExportReason, chemicalField } from './record-declarations.js';
import { recordSolvate } from './solvate.js';
import { valenceList, hydrideLambda, writeSmiles } from './smiles.js';
import * as RDK from './rdkit.js';
import { unreadableWedges, wedgeNote } from './stereo-export.js';
import { chelateLayout, coordinationStar, starLength, spiroLayout } from './junction-layout.js';
import { depictionQuality } from './depiction.js';
import { inkQuality, ligandSpans, orient } from './depiction-ink.js';
import { viewIndex } from './perspective.js';
import { frameworkLayout } from './framework-layout.js';
import { cleanCoordinates } from './cleanup-core.js';
import { conventionalPose, poseCoordinates } from './diagram-conventions.js';
import { Doc, MAX_KEY, MAX_VALUE, MAX_RECORDS, MAX_FIELDS, MAX_RECORD_NAME, MAX_ATOM_LABEL, CHECK_KINDS, remapStereoGroup, fieldKey, fieldValue } from './model.js';
import { v, median } from './util.js';
import { MAX_ISO, MAX_ATOM_H, MAX_ATOM_CHARGE, isotopeMass } from './elements.js';
import { buildScene, labelRunsLeft } from './render.js';
import { endPlace, forgetEnds } from './label-ends.js';
import { labelPlaces, hidesNeighbours, sideHidden } from './label-places.js';

// ------------------------------------------------------------------
// Keep the representation supplied by a fixed valence or a file H
// count. A manually typed label still writes individual H atoms where
// required by the original export policy.
export function setImportedH(atom,h) {
  atom.hc=h;
  if(h>0&&h<=6&&['S','Se','Te','P','As','Sb','Bi'].includes(atom.el)&&!atom.label)atom.valenceH=h;
  else delete atom.valenceH;
}

// label editing
// outwards: the text is known to start at the bond (read from a file)
export function applyLabel(doc, atom, text, options) {
  applyLabels(doc,[atom],text,options);
}

// Resolve the nickname once. A label edit can clear bond-end metadata, but
// never changes adjacency. Evaluate implicit hydrogens on the final graph.
export function applyLabels(doc, atoms, text, { outwards = false } = {}) {
  if(!atoms.length)return;
  if (typeof text === 'string' && text.trim().length > MAX_ATOM_LABEL)
    throw new Error(tr('原子标签最多 {0} 个字符。较长的说明可用独立文字标注', MAX_ATOM_LABEL));
  if (typeof text === 'string') text = outwards ? plainScripts(text) : typedLabel(text);
  // a nickname of the user's own (or one this drawing already defines) wins
  const nick = findNickname(doc, text);
  const p = nick ? { kind: 'nick' } : parseLabel(text);
  for(const atom of atoms)setLabel(doc,atom,text,p,nick,outwards);
  doc.touch();
  if(p?.kind==='element'&&p.hc!=null){
    const info=analyze(doc).info;
    let changed=false;
    for(const atom of atoms)if(info.get(atom.id)?.h!==p.hc){
      atom.hc=p.hc;
      changed=true;
    }
    if(changed)doc.touch();
  }
}

function setLabel(doc,atom,text,p,nick,outwards){
  atom.hc = null;
  delete atom.cshow;
  delete atom.cdElements;
  delete atom.cdAutoH;
  delete atom.valenceH;
  delete atom.nick;
  forgetEnds(doc, atom.id);
  if (nick) {
    Object.assign(atom, { el: 'C', charge: 0, iso: 0, label: nick.name, nick: nick.def });
    return;
  }
  if (!p) {
    atom.el = 'C'; atom.label = null; atom.charge = 0; atom.iso = 0;
    return;
  }
  if (p.kind === 'element') {
    atom.el = p.el; atom.iso = p.iso || 0; atom.charge = p.charge || 0; atom.label = null;
    if (p.el === 'C' && p.explicit) atom.cshow = true;
    return;
  }
  atom.el = 'C'; atom.charge = 0; atom.iso = 0;
  if (p.kind === 'abbr') {
    // SCN and OCN on the left of a structure are read as drawn there, with the
    // nitrogen attached: isothiocyanate and isocyanate
    const mirror = !outwards && { SCN: 'NCS', OCN: 'NCO' }[p.key];
    const ab = resolveAbbr(mirror && facesLeft(doc, atom) ? mirror : p.key);
    atom.label = p.charge || p.loose || mirror || text === ab.left && text !== ab.key ? ab.key : text.trim();
    atom.charge = p.charge || 0;
  } else {
    atom.label = p.kind === 'generic' && /[a-z]{3}/.test(text) ? text.trim().replace(/\s+/g, ' ') : p.text; // (C1-C6 alkyl)
  }
}

function facesLeft(doc, atom) {
  const dirs = doc.neighbors(atom.id).map((n) => v.norm(v.sub(n.atom, atom)));
  return dirs.length > 0 && labelRunsLeft(doc, atom, dirs);
}

// text that represents the atom when editing its label
export function labelEditText(doc, atom) {
  if (atom.label === 'PPh3' && atom.charge === 1) return 'PPh3+';
  if (atom.label) return atom.label;
  const h = analyze(doc).info.get(atom.id)?.h || 0;
  let s = '';
  if (atom.iso && !(atom.el === 'H' && (atom.iso === 2 || atom.iso === 3))) s += atom.iso;
  s += atom.el === 'H' && atom.iso === 2 ? 'D' : atom.el === 'H' && atom.iso === 3 ? 'T' : atom.el;
  if (atom.el !== 'C' || atom.cshow) { if (h) s += 'H' + (h > 1 ? h : ''); }
  if (atom.charge) s += (Math.abs(atom.charge) > 1 ? Math.abs(atom.charge) : '') + (atom.charge > 0 ? '+' : '-');
  return s;
}

// ------------------------------------------------------------------
// molfile → document
export class SdfFieldLoss extends Error {
  constructor(dropped,adjusted) {
    super(tr('将省略 {0} 个字段，另有 {1} 个字段的名称或内容会被截短或调整。每条记录最多保留 {2} 个字段。请保留原文件。',dropped,adjusted,MAX_FIELDS));
    this.dropped=dropped;
    this.adjusted=adjusted;
  }
}
// Count fields as the record reader will keep them, including repeated names.
// Never turn a clipped chemical declaration into a different statement.
export function checkSdfFields(mols,approved=false) {
  let dropped=0,adjusted=0;
  for(const m of mols){
    let count=0;
    for(const [k,v] of m.props||[]){
      const key=fieldKey(k);
      const skip=!key||count>=MAX_FIELDS;
      const changed=!skip&&(k!==key||fieldValue(v)!==v);
      if((skip||changed)&&(chemicalField(k)||chemicalField(key)))
        throw Error(tr('化学声明无效或重复，请先核对记录中的 OPENDRAW_ 字段。'));
      if(skip)dropped++;
      else{count++;if(changed)adjusted++;}
    }
  }
  if((dropped||adjusted)&&!approved)throw new SdfFieldLoss(dropped,adjusted);
}

export function addMolToDoc(doc, mol, opts = {}) {
  // Even an approved reduction of ordinary SD metadata must never clip
  // a chemical statement. Check before mutating coordinates or the drawing.
  if(mol.props?.length&&opts.record!==false){
    checkSdfFields([mol],true);
    if(doc.records.size>=MAX_RECORDS&&mol.props.some(([k])=>chemicalField(k)))throw new GraphLimitError('records');
  }
  if(mol.dataGroups!==undefined){
    const rows=readAtomData(mol.dataGroups,mol.atoms);
    checkDataCount(rows.length+doc.dataGroups.length);
  }
  if(mol.repeatUnits?.length&&doc.repeatUnits.length+mol.repeatUnits.length>MAX_SRU)
    throw new Error(tr('重复单元数量超出上限'));
  const bl = opts.bondLength || doc.style.bondLength;
  // Preserve spacing added to prevent clipped labels on SMILES input.
  // A fresh median fit would undo that on very small molecules.
  const size=mol.viewScale?bl*mol.viewScale:starLength(mol,bl,doc.style.labelSize);
  // A generated chelate or cluster uses a fixed 1.5-unit reference.
  // Reusing its parsed molecule for another preview must not scale an
  // already scaled copy again. Keep the source coordinates untouched.
  if (mol.radial) mol = {...mol, atoms:mol.atoms.map(a=>({...a}))};
  normalizeMol(mol, size, opts.center || { x: 0, y: 0 });
  const ids = [];
  const res = { atoms: [], bonds: [] };
  const stereoGroups = new Map();
  for (const a of mol.atoms) {
    const at = doc.addAtom(a.x, a.y, { el: a.el, charge: a.charge || 0, iso: a.iso || 0, rad: a.rad || 0 });
    if (a.mdlRelative) at.mdlRelative = remapStereoGroup(stereoGroups, a.mdlRelative, at.id);
    if (a.mdlChiral) at.mdlChiral = true;
    if (opts.sid) at.sid = opts.sid;
    if (a.label) {
      applyLabel(doc, at, a.label);
      if (a.iso) at.iso = a.iso;
      if (a.charge) at.charge = a.charge;
      doc.touch();
    }
    if (a.hc != null) setImportedH(at,a.hc);
    ids.push(at.id);
    res.atoms.push(at.id);
  }
  for (const b of mol.bonds) {
    const bd = doc.addBond(ids[b.a], ids[b.b], { order: b.order, stereo: b.stereo || '' });
    if (bd) {
      if (bd.a !== ids[b.a]) { bd.a = ids[b.a]; bd.b = ids[b.b]; }
      if (opts.sid) bd.sid = opts.sid;
      res.bonds.push(bd.id);
    }
  }
  doc.touch();
  // one file record = one molecule record, so a salt or a named entry keeps its
  // name, data fields and its pieces together when written back to SDF
  if(mol.dataGroups?.length){
    doc.dataGroups.push(...readAtomData(mol.dataGroups,doc.atoms,new Map(ids.map((id,i)=>[i,id]))));
  }
  if(mol.repeatUnits?.length){
    const map=new Map(ids.map((id,i)=>[i,id]));
    doc.repeatUnits.push(...readRepeatUnits(mol.repeatUnits,doc.atoms,map));
  }
  const name = (mol.name || '').trim();
  if (opts.record !== false && res.atoms.length && (name || mol.props?.length || doc.fragments(res.atoms).length > 1)) {
    // Import callers either reviewed the loss before placement or consume
    // the explicit truncation flags below (including the rejecting MCP path).
    const rec = doc.addRecord(name, mol.props || [], {allowFieldLoss:true});
    if (rec) {
      for (const id of res.atoms) doc.atoms.get(id).rec = rec.id;
      res.record = rec.id;
      if (name.length > MAX_RECORD_NAME) res.nameTruncated = true;
      else if (rec.name !== name) res.nameAdjusted = true;
      if ((mol.props || []).some(([k, val]) => String(k).length > MAX_KEY || String(val ?? '').length > MAX_VALUE)) res.fieldsTruncated = true;
      if (res.nameTruncated || res.fieldsTruncated) res.truncated = true;
      if ((mol.props || []).length > rec.props.length) res.fieldsDropped = mol.props.length - rec.props.length;
    } else if(opts.requireAttachments)throw new GraphLimitError('records');
    else res.recordDropped = true;
  }
  // what the import could only guess or had to leave out stays with the
  // structure until the user marks it checked (结构 → 导入检查)
  const kinds = (mol.notes || []).filter((k) => CHECK_KINDS.includes(k));
  if (opts.checks !== false && kinds.length && res.atoms.length) {
    const items = kinds.map(kind => {
      if (kind === '3d' && mol.source3d) return {kind,text:'',source3d:{ids:ids.slice(),block:mol.source3d}};
      if (kind === 'stereo-groups') return { kind, text: '', retained: true };
      const text = kind === 'sgroups' ? (mol.lostSgroups || []).join(', ')
        : kind === 'nh-guess' ? String(mol.atoms.filter(a => a.nhGuess).length) : '';
      return { kind, text };
    });
    const focus = [];
    mol.atoms.forEach((a, i) => { if ((a.nhGuess && kinds.includes('nh-guess')) || (a.sgLost && kinds.includes('sgroups')) || (a.mdlRelative && kinds.includes('stereo-groups'))) focus.push(ids[i]); });
    const ck = doc.addCheck(opts.source || '', items, focus);
    if(!ck&&opts.requireAttachments)throw new GraphLimitError('entities');
    if (ck) {
      for (const id of res.atoms) doc.atoms.get(id).chk = ck.id;
      res.check = ck.id;
    }
  }
  if (opts.fromName) showSingleMethylIons(doc,res.atoms);
  if (opts.separate !== false) separateFragments(doc, res.atoms, opts.bondLength || doc.style.bondLength);
  return res;
}

// A lone skeletal dash in a small ion such as CH3BF3− may point
// straight at its counterion. Make this carbon explicit before spacing
// fragments. Keep existing drawings and coordinate imports untouched.
function showSingleMethylIons(doc,ids){
  const parts=doc.fragments(ids);
  if(parts.length<2)return;
  let changed=false;
  for(const part of parts){
    if(part.length<2||part.length>8)continue;
    const atoms=part.map(id=>doc.atoms.get(id));
    if(!atoms.reduce((q,a)=>q+(a.charge||0),0))continue;
    const carbons=atoms.filter(a=>a.el==='C');
    if(carbons.length!==1)continue;
    const c=carbons[0];
    if(c.label||c.iso||c.charge||c.rad||doc.degree(c.id)!==1)continue;
    if(doc.neighbors(c.id)[0].bond.order!==1||analyze(doc).info.get(c.id)?.h!==3)continue;
    c.cshow=true;changed=true;
  }
  if(changed)doc.touch();
}

// Lay out fragments of an imported molecule in a row when they overlap
// (salts, counter-ions, mixtures).
export function separateFragments(doc, atomIds, bl) {
  const frags = doc.fragments(atomIds);
  if (frags.length < 2) return;
  const boxes = frags.map((f) => {
    const fs = new Set(f);
    const bs = new Set(doc.bondsWithin(fs).map((b) => b.id));
    const sc = buildScene(doc, { only: { atoms: fs, bonds: bs, texts: new Set(), arrows: new Set() } });
    return sc.bbox || doc.atomBox(f);
  });
  const gap = bl * 0.5;
  let overlap = false;
  for (let i = 0; i < boxes.length && !overlap; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.x1 - gap < b.x2 && a.x2 + gap > b.x1 && a.y1 - gap < b.y2 && a.y2 + gap > b.y1) { overlap = true; break; }
  }
  if (!overlap) return;
  const order = frags.map((f, i) => i).sort((i, j) => (boxes[i].x1 + boxes[i].x2) - (boxes[j].x1 + boxes[j].x2));
  const total = order.reduce((s, i) => s + (boxes[i].x2 - boxes[i].x1), 0) + gap * (order.length - 1);
  const cx = boxes.reduce((s, b) => s + (b.x1 + b.x2) / 2, 0) / boxes.length;
  const cy = boxes.reduce((s, b) => s + (b.y1 + b.y2) / 2, 0) / boxes.length;
  let x = cx - total / 2;
  for (const i of order) {
    const b = boxes[i];
    const dx = x - b.x1, dy = cy - (b.y1 + b.y2) / 2;
    for (const id of frags[i]) { const a = doc.atoms.get(id); a.x += dx; a.y += dy; }
    x += b.x2 - b.x1 + gap;
  }
  doc.touch();
}

// Large multi-record imports can be prepared outside the document/undo
// transaction. Only this module can mark a file as prepared, and a result
// is consumed once (placement changes the parsed coordinates in place).
const prepared = new WeakMap();
export async function prepareSdfFile(file, signal) {
  if (file.Text.length >= 128 * 1024 && /^\$\$\$\$[ \t]*$/m.test(file.Text)) {
    const text = file.Text;
    const cancel = !signal && globalThis.document ? new AbortController() : null;
    const escape = e => {
      if (e.key==='Escape' && !e.defaultPrevented && !e.isComposing) cancel.abort();
    };
    if (cancel) document.addEventListener('keydown',escape);
    try {
      const parsed = await parseChemTextAsync(text, {signal:signal??cancel?.signal});
      prepared.set(file, {text, parsed});
    } finally {
      if (cancel) document.removeEventListener('keydown',escape);
    }
  }
  return file;
}

export function parseChemText(text, options = {}) {
  const ready = prepared.get(options.file);
  if (ready) {
    prepared.delete(options.file);
    if (ready.text === text && !options.rxn && !options.limits && !options.signal) return ready.parsed;
  }
  const it = readChemText(text, options);
  let step;
  do { step = it.next(); } while (!step.done);
  return step.value;
}

// Only the interactive importer may authorize a mismatched extension. A
// damaged connection table must never be retried as loose SMILES lines.
export function fileFormatChoice(text,name=''){
  if(typeof text!=='string'||!/\.(?:mol|mdl|sdf?|smi|smiles)$/i.test(name))return null;
  const declaredMol=/\.(?:mol|mdl|sdf?)$/i.test(name);
  const head=text.slice(0,16384).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const counts=head.split('\n',12).some(isCountsLine);
  const choice=(format,source)=>({source,message:tr('文件扩展名与内容不符。请核对 {0} 的格式。',name),
    accept:tr('按 {0} 读取',format)});
  if(!declaredMol)return counts&&/^M  END[ \t]*$/m.test(text)?choice('MOL / SDF','verified.mol'):null;
  if(counts||text.length>1024*1024||/^[ \t]*(?:M  |V30 |\$|>|\d|[+-]\d|\.\d)|\bV[23]000[ \t]*$/mi.test(text))return null;
  const lines=smilesLines(text,2048);
  if(!lines?.length)return null;
  for(const l of lines){
    const token=l.split(/\s+/,1)[0];
    if(!token||token.length>4096||!/^(?:[BCNOFPSIcbnosp*]|\[)/.test(token)||
        !/^[a-zA-Z0-9.+%@=:()\[\]#\\/*<>-]+$/.test(token)||/(?<!-)>/.test(token))return null;
  }
  return choice('SMILES','verified.smi');
}

export async function parseChemTextAsync(text, options = {}) {
  const it = readChemText(text, options);
  for (;;) {
    const step = it.next();
    if (step.done) return step.value;
    await new Promise(resolve => setTimeout(resolve, 0));
  }
}

function* readChemText(text, { rxn = false, limits, signal, source='', numbered=false } = {}) {
  // returns {mols:[parsed], kind}
  const work = graphBudget({limits, signal});
  work.fit('chars', text.length);
  // Preserve the (often empty) MOL name and trailing tabs in SD values.
  const t = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (rxn || isRxn(t)) return { kind: 'rxn', mols: [], reaction: parseRxn(t) };
  const hasSeparator = /^\$\$\$\$[ \t]*$/m.test(t);
  // A SMILES title can be "V2000-001" or contain "M  END". Use the
  // record framing, not arbitrary substrings. Malformed declared CTfiles
  // must still reach the MOL reader and cannot fall back to SMILES.
  if (hasSeparator || /\.(?:mol|mdl|sdf?)$/i.test(source) ||
      /^M {2}(?:END[ \t]*$|V30 BEGIN CTAB\b)/m.test(t) || t.split('\n',12).some(isCountsLine)) {
    const recs = hasSeparator ? splitSdfNumbered(t, {graphBudget:work}) : [{ text: t, n: 1 }];
    if (!hasSeparator) work.take('records');
    const mols = [];
    // records that cannot be read as they are (a hydrogen bond, a query
    // bond, an R-group definition…) are left out, each with its reason; the
    // others of an SD file are read
    const skipped = [],numbers = numbered ? [] : null;
    let slice = Date.now(), count = 0;
    for (const { text: r, n: recNo } of recs) {
      if (count && (count >= 128 || Date.now() - slice >= 16)) {
        yield;
        slice = Date.now(); count = 0;
      }
      count++;
      work.check();
      const mb = r;
      let m;
      try {
        try {
          // V2000 and V3000 are both read here (V3000 with coordinates, charges,
          // isotopes, radicals, wedges and abbreviations as written)
          m = parseMolfile(mb, {graphBudget:work});
        } catch (e) {
          if (e instanceof GraphLimitError) throw e;
          // aromatic bonds we cannot resolve: let RDKit try before giving up. RDKit takes
          // any Kekulé structure it finds, so its N–H placement is not checked: flag it.
          // A V3000 record our reader cannot parse goes to RDKit as well; one it
          // understood but cannot hold (e.unsupported) does not.
          const v3 = isV3000(mb);
          const wantsRdkit = !e.integrity && !e.unsupported && (e.aromatic || v3);
          if (wantsRdkit && !RDK.rdkitReady()) {
            // not this record's fault: the whole file waits for RDKit
            const err = new Error(tr('{0}（化学引擎尚未就绪，请稍后再打开）', e.message));
            err.rdkitPending = true;
            throw err;
          }
          // Converting an unreadable enhanced collection through V2000 loses
          // its atom membership before the native reader can record it.
          const conv = wantsRdkit && !(v3 && /BEGIN (?:COLLECTION|SGROUP)/i.test(mb)) && !/^M  STY\b.*\bDAT\b/m.test(mb) ? RDK.toV2000(mb) : null;
          if (!conv) throw e;
          // Conversion drops SD fields. Validate record boundaries on the
          // original input before assigning its metadata to the new graph.
          const meta = sdfMeta(r, true);
          m = parseMolfile(conv, { graphBudget:work, sourceChiralFlag: v3 ? 1 : v2000ChiralFlag(mb) });
          delete m.source3d; // The converted depiction is not the input CTAB.
          Object.assign(m, meta);
          if (e.aromatic) m.notes = [...(m.notes || []), 'rdkit-kekule'];
        }
        // Quarantine an incomplete chemical declaration at its own record
        // boundary. Other metadata reductions still require the caller's
        // loss decision. Never make a bad record look like plain chemistry.
        if(recs.length>1&&m.props?.length)checkSdfFields([m],true);
      } catch (e) {
        if (recs.length === 1 || e.rdkitPending || e instanceof GraphLimitError) throw e;
        // a format problem gives its reason; anything else is this program's
        // failure on that record, and is said to be
        const reason = e instanceof MolfileError ? e.message : tr('记录解析失败（{0}）。请核对文件格式', e.message || e);
        skipped.push({ n: recNo, name: sdfMeta(r).name, reason });
        continue;
      }
      mols.push(m);numbers?.push(recNo);
    }
    work.check();
    if (!mols.length && skipped.length) throw new Error(skipped.length > 1 ? tr('{0} 条记录均未导入。首条错误：{1}', skipped.length, skipped[0].reason) : skipped[0].reason);
    return { mols, kind: 'mol', skipped, ...(numbers?{numbers}:{}) };
  }
  return { mols: [], kind: 'smiles' };
}

// Read the literal numbers before RDKit stores them in fixed-width fields.
// Comparing to the already parsed molecule cannot detect wraparound.
function checkSmilesAtoms(smiles) {
  const base = smiles.trim().split(/\s+/)[0];
  const fail = message => {
    const e = new MolfileError(message);
    e.unsupported = true;
    throw e;
  };
  for (const [,atom] of base.matchAll(/\[([^\[\]\s]+)\]/g)) {
    const isotope=/^\d+/.exec(atom)?.[0];
    if (isotope && Number(isotope)>MAX_ISO)
      fail(tr('质量数 {0} 无效（可读入 1–{1}），未导入该结构', isotope.length>12 ? isotope.slice(0,12)+'…' : isotope, MAX_ISO));
    // H in hydrogen, Hg and the TH/OH stereo descriptors is not an H count.
    const h=/^\d*(?:[A-Z][a-z]?|se|as|[a-z]|\*)(?:@(?:TH|AL|SP|TB|OH)\d+|@@?)?H(\d+)/.exec(atom);
    if (h && Number(h[1]) > MAX_ATOM_H) fail(tr('单个原子的显式氢数超过 {0}，未导入该结构', MAX_ATOM_H));
    const charge=/([+-])(\d+)|(\++|-+)/.exec(atom);
    if (charge && (charge[2] ? Number(charge[2]) : charge[3].length) > MAX_ATOM_CHARGE)
      fail(tr('原子形式电荷超出 −{0} 至 +{1} 的范围，未导入该结构', MAX_ATOM_CHARGE, MAX_ATOM_CHARGE));
  }
}

export function smilesToMol(smiles) {
  checkSmilesAtoms(smiles);
  let original, originalDrawing;
  const verify = (parsed, identity, inspect) => {
    const scratch = new Doc();
    addMolToDoc(scratch, parsed, { separate: false, record: false });
    const graph = buildGraph(scratch);
    // Check the actual native-model route as well as RDKit's own MOL. Use
    // the naming writer and both export formats; atom order is unchanged.
    const valid=['auto', 'V3000'].every(version => RDK.mappedDepictionIdentity(
      writeMolfile(graph, { bondLength: scratch.style.bondLength, version })
    ) === identity);
    if(valid)inspect?.(scratch);
    return valid;
  };
  const mb = RDK.smilesToMolblock(smiles.trim(), (candidate, identity) => {
    original=identity;
    return verify(parseMolfile(candidate, { smilesDepiction: true }),identity,d=>{originalDrawing=d;});
  });
  if (!mb) return null;
  const mol=parseMolfile(mb, { smilesDepiction:true });
  const chosen=initialView(mol,original,originalDrawing,verify);
  if(mol.atoms.length<2||mol.atoms.length>180)return chosen;
  // Only SMILES requires us to supply a drawing. Never run an implicit
  // cleanup over authored MOL/SDF coordinates or other document objects.
  try{
    const scratch=new Doc();
    const ids=addMolToDoc(scratch,{...chosen,atoms:chosen.atoms.map(a=>({...a}))});
    const bl=scratch.style.bondLength,before=inkQuality(scratch,bl);
    const spiro=!chosen.framework&&spiroLayout(chosen);
    if(!before.hidden&&!before.collisions&&!before.short&&!before.cramped&&!spiro)return chosen;
    const result=cleanCoordinates(scratch,scratch.fragments(),docToMolfile);
    if(result.failed.length)return chosen;
    // A good skeleton may still have a terminal bond clipped by two
    // labels. Try a different orientation on this scratch copy only.
    // The trial must still pass both indexed CTfile identity checks below.
    if(!result.changed){
      if(!(before.short||before.cramped)||before.hidden||before.collisions||spiro)return chosen;
      const trial=orient(scratch,bl,true,false);
      if(trial.ink.short||trial.ink.hidden||trial.ink.collisions)return chosen;
    }
    const index=new Map(ids.atoms.map((id,i)=>[id,i]));
    const atoms=ids.atoms.map((id,i)=>{
      const {x,y}=scratch.atoms.get(id);
      return {...chosen.atoms[i],x:x/bl,y:y/bl};
    });
    const bonds=ids.bonds.map((id,i)=>{
      const {a,b,stereo}=scratch.bonds.get(id);
      return {...chosen.bonds[i],a:index.get(a),b:index.get(b),stereo};
    });
    const viewScale=median(bonds.map(b=>v.dist(atoms[b.a],atoms[b.b])));
    if(!(viewScale>.75&&viewScale<4))return chosen;
    const trial={...chosen,atoms,bonds,viewScale};
    let keep=false;
    verify({...trial,atoms:atoms.map(a=>({...a}))},original,doc=>{
      const q=inkQuality(doc,bl);
      keep=q.hidden<=before.hidden&&q.collisions<=before.collisions&&
        (q.score<before.score-.001||(spiro&&q.score<=before.score+.01));
    });
    if(keep)return trial;
  }catch{/* fall back to the independently verified SMILES view */}
  return chosen;
}

function initialView(mol,original,originalDrawing,verify){
  try{
    const readable=candidate=>{
      const bl=originalDrawing.style.bondLength,before=inkQuality(originalDrawing,bl);
      let keep=false;
      verify({...candidate,atoms:candidate.atoms.map(a=>({...a}))},original,doc=>{
        const after=inkQuality(doc,bl);
        keep=after.hidden<=before.hidden&&after.collisions<=before.collisions&&
          after.short<=before.short&&after.score<=before.score+1;
      });
      return keep;
    };
    const frame=frameworkLayout(mol);
    if(frame&&readable(frame))return frame;
    const pose=conventionalPose(originalDrawing);
    if(pose&&(pose.flip||Math.abs(pose.angle)>.001)){
      const aligned=poseCoordinates(mol,pose);
      if(readable(aligned))return aligned;
    }
  }catch{/* retain the verified import on an unsupported scaffold */}
  const radial=coordinationStar(mol)||chelateLayout(mol);
  if(radial){
    try {
      const bl=originalDrawing.style.bondLength;
      let choice=mol,ink=inkQuality(originalDrawing,bl),cost=depictionQuality(mol)+ink.score;
      const trials=[radial];
      for(const m of trials){
        // The normalizer in addMolToDoc mutates coordinates. Verify a copy.
        verify({...m,atoms:m.atoms.map(a=>({...a}))},original,doc=>{
          const scene=buildScene(doc),next=inkQuality(doc,bl,scene);
          if(m===radial&&!m.star&&next.collisions){
            const expanded=chelateLayout(mol,ligandSpans(doc,[...doc.atoms.keys()],bl,scene));
            if(expanded)trials.push(expanded);
          }
          const score=depictionQuality(m)+next.score;
          if(next.hidden<=ink.hidden&&next.collisions<=ink.collisions&&(score<=cost+.01||m.star)){
            choice=m;ink=next;cost=score;
          }
        });
      }
      return choice;
    }catch{/* keep the verified original */}
  }
  return mol;
}

// ------------------------------------------------------------------
// document → chemical graph (abbreviations expanded)
export function buildGraph(doc, atomIds = null, opts = {}) {
  // Chemistry, stereochemistry, names and CTfiles use the front view. Vector
  // and raster illustration exports use the actual projected editable ink.
  const views = viewIndex(doc);
  const ids = atomIds ? [...atomIds] : [...doc.atoms.keys()];
  const set = new Set(ids);
  const an = analyze(doc);
  const atoms = [];
  const bonds = [];
  const map = new Map();
  const warnings = [];
  const fixedH = new Set();
  let query=false;
  const kinds = new Map(ids.filter((id) => doc.atoms.has(id)).map((id) => [id, atomKind(doc.atoms.get(id))]));
  const expansion = (id) => (kinds.get(id).kind === 'abbr' && opts.expand !== false ? abbrCoords(kinds.get(id).abbr) : null);
  // opts.tell: labels that mean different groups differ by a mass number, so that
  // a centre between an OMe and an OEt stays one when labels are only points
  const told = new Map();
  if (opts.tell) for (const [id, { kind }] of kinds) if (kind !== 'element') { const { label, nick, charge, iso } = doc.atoms.get(id), k = JSON.stringify([label, nick, charge, iso]); told.set(k, [...(told.get(k) || []), id]); }
  const mass = new Map(told.size > 1 ? [...told.values()].flatMap((list, k) => list.map((id) => [id, Math.min(k + 1, 400)])) : []);
  const { inner, shift } = labelPlaces(doc, kinds.keys(), { def: expansion, at: (id) => views.get(id) || doc.atoms.get(id), room: true });
  for (const id of ids) {
    const raw = doc.atoms.get(id);
    if (!raw) continue;
    const at = inner.get(id)?.[0] || v.add(views.get(id) || raw, shift.get(id) || { x: 0, y: 0 });
    const a = {...raw, x: at.x, y: at.y};
    const kind = kinds.get(id);
    if(keptElements(a))query=true;
    if (kind.kind === 'element') {
      map.set(id, atoms.length);
      fixedH.add(atoms.length);
      atoms.push({ el: a.el, charge: a.charge || 0, iso: a.iso || 0, rad: a.rad || 0, h: an.info.get(id)?.h || 0, hFixed: a.hc != null,
        ...(a.hc>0&&a.valenceH===a.hc?{fromValence:true}:{}), x: a.x, y: a.y, docId: id });
    } else if (expansion(id)) {
      // the attachment atom sits on the label, the group points away from the
      // parent atom (see label-places.js for labels with several bonds)
      const coords = expansion(id), base = atoms.length;
      coords.atoms.forEach(([el, charge, iso], i) => {
        const { x, y } = inner.get(id)[i];
        const node = { el, charge, iso, rad: 0, h: null, x, y, docId: i === 0 ? id : null };
        if (i === 0) {
          const { anchor, h } = an.info.get(id);
          Object.assign(node, {charge: anchor.charge, iso: anchor.iso, rad: anchor.rad, h, hFixed: anchor.hc != null});
          fixedH.add(base);
        }
        atoms.push(node);
      });
      map.set(id, base);
      for (const [i, j, o, stereo] of coords.bonds) bonds.push({ a: base + i, b: base + j, order: o, stereo: stereo || '' });
    } else {
      map.set(id, atoms.length);
      fixedH.add(atoms.length);
      atoms.push({ el: '*', dummy: true, alias: a.label || '*', charge: 0, iso: mass.get(id) || 0, rad: 0, h: 0, x: a.x, y: a.y, docId: id });
      if (an.info.get(id).unlocated) atoms[atoms.length - 1].unlocated = true;
      warnings.push(a.label || '?');
    }
    const node = atoms[map.get(id)];
    const group = doc.relativeGroupIn(a, set);
    if (group) node.mdlRelative = group;
    if (a.mdlChiral) node.mdlChiral = true;
  }
  // the atom a bond leads to: within a drawn-out label maybe a later one
  const placed = (b, id) => { const k = map.get(id); return k != null && b.ends && opts.expand !== false ? k + endPlace(b, doc.atoms.get(id)) : k; };
  // A per-record index must include bonds crossing the selection boundary.
  for (const b of opts.incidentBonds ?? doc.bonds.values()) {
    if (set.has(b.a) !== set.has(b.b)) {
      // a bond to outside the part: that atom's open valence is left to the
      // reader (no valence written for it)
      const k = placed(b, set.has(b.a) ? b.a : b.b);
      if (k != null) atoms[k].cut = true;
      continue;
    }
    if (!set.has(b.a)) continue;
    if(queryOrder(b))query=true;
    const ia = placed(b, b.a), ib = placed(b, b.b);
    if (ia == null || ib == null) continue;
    // what stands inside a label tells nothing of cis and trans outside it, nor
    // of a centre whose wedge starts at the label
    const wedge = b.stereo === 'wedge' || b.stereo === 'hashw';
    const stereo = opts.expand === false ? b.stereo : sideHidden(doc, b, an) ? 'either' : wedge && hidesNeighbours(doc, b, b.a) ? '' : b.stereo;
    bonds.push({ a: ia, b: ib, order: b.order, stereo: stereo || '', docBond: b.id });
  }
  // implicit hydrogens for expanded atoms
  const sum = bondValenceSums({ atoms, bonds });
  atoms.forEach((a, i) => {
    if (fixedH.has(i) || a.dummy) return;
    a.h = defaultHydrogens(a, sum[i]);
  });
  if(query)warnings.push(tr(cdxQueryReason));
  return { atoms, bonds, map, warnings, ...(query?{query:true}:{}), ...graphRepeats(doc,set,atoms,map) };
}

// explicit hydrogen counts that differ from the default are written as
// bracket atoms in SMILES; for the molfile, add explicit H via valence (RDKit
// recomputes implicit H, so non-default counts get an explicit count field).
export function graphToMolfile(graph, opts = {}) {
  if(graph.query)throw new MolfileError(tr(cdxQueryReason));
  if (graph.atoms.some(a => a.unlocated)) throw new MolfileError(tr(unlocatedAnchorReason));
  return writeMolfile(graph, opts);
}

// A printable formula can be chemically meaningful even when its
// connectivity is unknown. Never index a dummy atom as a real molecule.
export function completeGraph(graph) {
  return !!graph?.atoms.length&&!graph.repeatUnits?.length&&!graph.partialRepeat&&!graph.warnings.length&&
    !graph.atoms.some(a=>a.dummy||a.cut||a.unlocated);
}

export function docToMolfile(doc, atomIds = null, opts = {}) {
  if (!opts.geometryInRecord && touchesPtGeometry(doc, atomIds)) throw new MolfileError(tr(geometryExportReason));
  if (!opts.geometryInRecord && declaredScopes(doc,atomIds).length) throw new MolfileError(tr(declarationExportReason));
  const g = buildGraph(doc, atomIds, opts);
  if(opts.atomData&&doc.dataGroups?.length)g.dataGroups=graphAtomData(doc,g);
  const mb = graphToMolfile(addExplicitHydrogens(g), { bondLength: doc.style.bondLength, name: opts.name || '', version: opts.version || 'auto', reactionMap:opts.reactionMap });
  return { molblock: mb, graph: g };
}

function defaultHydrogens(atom, bondOrderSum) {
  const radicalElectrons = atom.rad === 1 || atom.rad === 2 ? atom.rad : 0;
  const occupied = bondOrderSum + radicalElectrons;
  const valence = valenceList(atom.el, atom.charge || 0)?.find((v) => v >= occupied);
  return valence == null ? 0 : valence - occupied;
}

// Atoms whose drawn H count differs from what a reader would infer (radicals
// aside) get explicit H atoms so the chemistry round-trips exactly.
function addExplicitHydrogens(g) {
  const out = { atoms: g.atoms.map((a) => ({ ...a })), bonds: g.bonds.map((b) => ({ ...b })) };
  if(g.partialRepeat)out.partialRepeat=true;
  if(g.dataGroups?.length)out.dataGroups=g.dataGroups;
  if(g.query)out.query=true;
  const unitAt=new Map();
  if(g.repeatUnits?.length){
    out.repeatUnits=g.repeatUnits.map(u=>({...u,atoms:[...u.atoms]}));
    for(const u of out.repeatUnits)for(const i of u.atoms){
      if(!unitAt.has(i))unitAt.set(i,[]);
      unitAt.get(i).push(u);
    }
  }
  const sum = bondValenceSums(out);
  const n = out.atoms.length;
  for (let i = 0; i < n; i++) {
    const a = out.atoms[i];
    if (a.dummy || a.h == null) continue;
    if (a.h > defaultHydrogens(a, sum[i])) {
      // The fixed valence (vvv / VAL) already carries a neutral λ
      // centre's full H count. Drawing a new fan of hydrogen atoms on
      // every export changes atom numbering and the stored depiction.
      if(a.fromValence&&a.hFixed&&!a.cut&&!a.charge&&!a.rad&&hydrideLambda(a.el,sum[i]+a.h))continue;
      // add the missing hydrogens explicitly
      for (let k = 0; k < a.h; k++) {
        const ang = (k / a.h) * Math.PI * 2 + 0.3;
        out.atoms.push({ el: 'H', charge: 0, iso: 0, rad: 0, h: 0, x: a.x + Math.cos(ang) * 8, y: a.y + Math.sin(ang) * 8 });
        out.bonds.push({ a: i, b: out.atoms.length - 1, order: 1, stereo: '' });
        for(const u of unitAt.get(i)||[])u.atoms.push(out.atoms.length-1);
      }
      // no implicit ones left: the writer gives it a valence of its bond total
      // (else a reader tops P with 4 H up to PH5)
      a.h = 0;
      a.hExplicit = true;
    }
  }
  return out;
}

// This writer has no tetrahedral or double-bond stereo notation. A double
// bond with substituents on both ends can carry E/Z through its coordinates.
export function graphSmilesFallback(g, doc = null) {
  if (g.atoms.some((a) => a.mdlRelative || a.unlocated) || g.bonds.some((b) => b.order === 9 || b.stereo === 'wedge' || b.stereo === 'hashw')) return null;
  const degree = g.atoms.map(() => 0), orderSum = g.atoms.map(() => 0);
  for (const b of g.bonds) {
    degree[b.a]++; degree[b.b]++;
    orderSum[b.a] += b.order; orderSum[b.b] += b.order;
  }
  for (const b of g.bonds) {
    if (b.order !== 2 || b.stereo === 'either' || degree[b.a] < 2 || degree[b.b] < 2) continue;
    const rings = doc && analyze(doc).rings;
    const small = rings?.byBond.get(b.docBond)?.some((i) => {
      const ring = rings.list[i];
      return ring.size < 8 && ring.atoms.every((id) => g.map.has(id));
    });
    if (!small) return null;
  }
  // (a very long chain that RDKit did not take would overrun the recursive
  // writer: no SMILES then, rather than an error in the panel)
  try {
    const atoms = g.atoms.map((a, i) => {
      if (!a.cut) return a;
      // MOL leaves a cut bond's open valence to the reader.
      return { ...a, h: defaultHydrogens(a, orderSum[i]) };
    });
    return writeSmiles({ atoms, bonds: g.bonds });
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}

// SMILES / InChI for a set of atoms (RDKit when available); opts.lite: SMILES
// and the RDKit check only
const inchiBondElements = new Set('H B C N O F Si P S Cl Ge As Se Br Te I'.split(' '));
function inchiOmission(graph) {
  if (graph.bonds.some(({a,b,order}) => order === 9 || !inchiBondElements.has(graph.atoms[a].el) ||
      !inchiBondElements.has(graph.atoms[b].el)) || graph.atoms.some(a => a.h > 0 && !inchiBondElements.has(a.el)))
    return tr('标准 InChI 可能断开绘制的金属或配位连接，此处省略 InChI 和 InChIKey。');
  if (graph.atoms.some(a => a.rad || (a.iso && isotopeMass(a.el,a.iso) == null)))
    return tr('未核实标准 InChI 是否能保留该电子态或特殊核素，此处省略 InChI 和 InChIKey。');
  return '';
}

export function identifiers(doc, atomIds = null, opts = {}) {
  if (atomIds) atomIds = [...atomIds];
  if(hasQuery(doc,atomIds))return {smiles:null,inchi:null,key:null,stereo:null,desc:null,molblock:null,graph:buildGraph(doc,atomIds),
    rdkit:RDK.rdkitReady(),rdkitOk:false,reason:tr(cdxQueryReason)};
  if(doc.repeatUnits?.length&&withRepeats(doc,atomIds||doc.atoms.keys()))
    return {smiles:null,inchi:null,key:null,stereo:null,desc:null,molblock:null,graph:buildGraph(doc,atomIds),
      rdkit:RDK.rdkitReady(),rdkitOk:false,reason:tr('请先将重复单元展开为确定的链长')};
  const analysis = analyze(doc);
  if ([...(atomIds || doc.atoms.keys())].some(id => analysis.info.get(id)?.unlocated)) {
    return {smiles:null,inchi:null,key:null,stereo:null,desc:null,molblock:null,graph:buildGraph(doc,atomIds),
      rdkit:RDK.rdkitReady(),rdkitOk:false,reason:tr(unlocatedAnchorReason)};
  }
  const squarePlanar = touchesPtGeometry(doc, atomIds);
  const declared = declaredScopes(doc,atomIds).length > 0;
  const owners = new Set((atomIds || [...doc.atoms.keys()]).map(id => doc.atoms.get(id)?.rec));
  // Internal name revision checks compare the drawn graph and the solvate
  // declaration separately. Public identifiers must represent the whole record.
  if (!opts.forIdentity && [...owners].some(id => recordSolvate(doc.records.get(id))))
    return {smiles:null,inchi:null,key:null,stereo:null,desc:null,molblock:null,graph:buildGraph(doc,atomIds),
      rdkit:RDK.rdkitReady(),rdkitOk:false,declared:true,reason:tr('普通结构标识符无法保留结晶溶剂声明。请使用原生文档或整条记录的 SDF。')};
  const { molblock, graph } = docToMolfile(doc, atomIds, {geometryInRecord: squarePlanar || declared});
  if (!graph.atoms.length) return null;
  if (declared) return {smiles:null,inchi:null,key:null,stereo:null,desc:null,molblock:null,graph,rdkit:RDK.rdkitReady(),rdkitOk:false,declared:true};
  const coordination = graph.bonds.some(b => b.order === 9);
  const inchiReason = inchiOmission(graph);
  let smiles = null, inchi = null, key = null, stereo = null, desc = null, rdkitOk = false;
  // too large for RDKit's recursion (rdkit.js): not handed to it at all
  const large = RDK.rdkitReady() && RDK.tooLarge(molblock);
  if (squarePlanar) return { smiles, inchi, key, stereo, desc, molblock: null, graph, rdkit: RDK.rdkitReady(), rdkitOk: false, large, squarePlanar: true };
  if (graph.atoms.some(a => a.mdlRelative)) {
    // Plain SMILES, standard InChI and CIP labels would identify one member
    // of the group. Formula and mass remain meaningful for all members.
    desc = !opts.lite && RDK.rdkitReady() && !large ? RDK.descriptors(molblock) : null;
    rdkitOk = opts.lite ? RDK.rdkitReady() && !large && RDK.readableMol(molblock) : !!desc;
    return { smiles, inchi, key, stereo, desc, molblock, graph, rdkit: RDK.rdkitReady(), rdkitOk, large, relativeStereo: true };
  }
  if (RDK.rdkitReady() && !large) {
    smiles = RDK.canonicalSmiles(molblock);
    rdkitOk = !!smiles; // false: RDKit rejected the structure (valence/charge it cannot accept)
    // Do not silently replace contradictory stereobonds with an unspecified
    // identity, even in the text-only export path. Keep the graph and mass.
    if(rdkitOk&&unreadableWedges(graph,molblock)?.length){
      return {smiles:null,inchi:null,key:null,stereo:opts.lite?null:RDK.stereoTags(molblock),
        desc:opts.lite?null:RDK.descriptors(molblock),molblock,graph,rdkit:true,rdkitOk,large,coordination,
        unreadableWedge:true,reason:wedgeNote()};
    }
    if (!opts.lite) {
      if (!graph.warnings.length && !inchiReason) {
        const ii = RDK.inchiInfo(molblock);
        if (ii) { inchi = ii.inchi; key = ii.key; }
      }
      stereo = RDK.stereoTags(molblock);
      desc = RDK.descriptors(molblock);
    }
  }
  if (!smiles) smiles = graphSmilesFallback(graph, doc);
  return { smiles, inchi, key, stereo, desc, molblock, graph, rdkit: RDK.rdkitReady(), rdkitOk, large, coordination, inchiReason };
}

// R/S and E/Z labels of drawn structures: {atoms: Map(atom id → label),
// bonds: Map(bond id → label)}. Structures RDKit cannot label are left out.
export function cipLabels(doc, frags = doc.fragments(), { drawn = false } = {}) {
  const atoms = new Map(), bonds = new Map();
  for (const frag of frags) {
    let g, st;
    try {
      g = buildGraph(doc, frag);
      if (g.atoms.some(a => a.mdlRelative)) {
        if (!drawn) continue;
        // Overlay only: label the drawn representative beside &n / orn.
        // Never supply these descriptors as an absolute chemical identity.
        for (const a of g.atoms) delete a.mdlRelative;
      }
      st = RDK.stereoTags(writeMolfile(g, { bondLength: doc.style.bondLength }));
    } catch { continue; } // unsupported fragments cannot supply absolute descriptors
    if (!st) continue;
    for (const [i, lab] of st.atoms) { const id = g.atoms[i]?.docId; if (id != null) atoms.set(id, lab.replace(/[()]/g, '')); }
    for (const [i, j, lab] of st.bonds) {
      const A = g.atoms[i]?.docId, B = g.atoms[j]?.docId;
      const bd = A != null && B != null ? doc.bondBetween(A, B) : null;
      if (bd) bonds.set(bd.id, lab.replace(/[()]/g, ''));
    }
  }
  return { atoms, bonds };
}
