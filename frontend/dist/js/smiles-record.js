// One naming convention across the editor and the library. The part between
// vertical bars belongs to the structure, never to a plain SMILES title.
import { tr } from './locale-core.js';

// Use the same record boundaries for file detection, canvas insertion,
// exchange readback and the compound library. A lone CR must not swallow
// the next structure into a title. Cap physical lines before filtering.
export function smilesLines(text,limit){
  const rows=text.split(/\r\n?|[\n\u2028\u2029]/,limit==null?undefined:limit+1);
  if(limit!=null&&rows.length>limit)return null;
  return rows.map(s=>s.trim()).filter(s=>s&&!s.startsWith('#'));
}

export function smilesRecord(line) {
  const [,base,cx='',title='']=line.match(/^(\S+)(?:\s+(\|[^|]*\|))?\s*([\s\S]*)$/)||[null,line];
  return {base,smiles:cx?base+' '+cx:base,name:title.trim()};
}

export function smilesFileLine(smiles,name='') {
  const title=String(name||'').replace(/[\u0000-\u001f\u007f\u2028\u2029]/g,' ').trim();
  if(!smiles.includes(' |')&&title.startsWith('|'))
    throw Error(tr('记录名以竖线开头，可能被识别为 CXSMILES 字段。请修改记录名或改用 SDF。'));
  return smiles+(title?' '+title:'');
}

// A coordinate bond is written "->". Only the first token is a reaction
// candidate; a CX extension or a record title can itself contain ">".
export const reactionFields=s=>s.split(/(?<!-)>/);
export const containsReaction=lines=>lines.some(l=>reactionFields(l.split(/\s+/,1)[0]).length>1);
