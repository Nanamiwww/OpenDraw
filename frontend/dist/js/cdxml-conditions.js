// A standard ReactionStep references the visible captions. OpenDraw can
// also keep the field boundaries of a caption it wrote itself. Never
// store a second copy of its text, hidden notes, yield links or measures.
import { conditionKeys, conditionNormal, readParts } from './condition-parts.js';
import { textRuns } from './caption-layout.js';
import { crc32 } from './util.js';

// CDX defines the tracks of a steep arrow as left and right. The
// native document keeps its original anchor convention and field types.
// Swap just the standard step references on both write and read. Allow
// a little numerical noise at 45° after coordinate translation.
export function swapStepSides(r) {
  const dx=Math.abs(r.x2-r.x1),dy=Math.abs(r.y2-r.y1);
  return dy>dx+1e-8 && conditionNormal(r).x<0;
}

// Keep the same axis in XML and binary CDX. The CDX reader resolves
// 1/10000 pt (coarser than one binary 16.16 step). Rounding endpoints
// independently can tip a diagonal over 45°, or zero the horizontal
// component of a near-vertical arrow and reverse its caption normal.
export function stepShaft(r,ox,oy) {
  const scale=10000;
  const delta=d=>Math.sign(d)*Math.max(1,Math.round(Math.abs(d)*scale));
  const x=Math.round((r.x1+ox)*scale),y=Math.round((r.y1+oy)*scale);
  const dx=delta(r.x2-r.x1),dy=delta(r.y2-r.y1);
  const swap=swapStepSides({x1:0,y1:0,x2:dx/scale,y2:dy/scale});
  // The two axes may start on different fractions of one 16.16 step.
  // Preserve an exact 45° tie even for readers comparing the raw CDX
  // integers. The resulting points still round to the same XML grid.
  if(dx&&Math.abs(dx)===Math.abs(dy)){
    const fixed=n=>Math.round(n*65536/scale);
    const point=(x,y)=>(x/65536)+' '+(y/65536);
    const a=fixed(x),b=fixed(y);
    return {tail:point(a,b),head:point(a+fixed(dx),b+fixed(dy)),swap};
  }
  const number=n=>(n/scale).toFixed(n%100 ? 4 : 2);
  const point=(a,b)=>number(a)+' '+number(b);
  return {tail:point(x,y),head:point(x+dx,y+dy),swap};
}

export const CONDITION_TAG='/OpenDraw/ConditionV1';
const encode=new TextEncoder();
function marker(side,chem,parts,text) {
  const fields=side+'/'+Number(chem)+'/'+parts.join(',');
  // Detect stale offsets after an edit, even one of the same length.
  // This is an integrity check, not authentication of external data.
  return fields+'/'+crc32(encode.encode(fields+'\n'+text));
}

export function visibleConditionLengths(t,text,fields=readParts(t)) {
  if(!fields)return null;
  const side=t.arrowAnchor.side;
  // Source markup such as H_{2}SO_{4} becomes styled CDX characters.
  // Keep only offsets into those characters, counted in UTF-16 as in
  // the editor. Reject markup spanning a field boundary.
  let parts=t.parts;
  if(t.text!==text){
    const visible=s=>s.split('\n').map(line=>textRuns(line,t.chem!==false).map(r=>r.s).join('')).join('\n');
    const keys=conditionKeys(side),values=keys.map(k=>visible(fields[k]||''));
    parts=values.map(v=>v.length);
    const decoded=readParts({text,parts,arrowAnchor:t.arrowAnchor});
    if(!decoded||keys.some((k,i)=>(decoded[k]||'')!==values[i]))return null;
  }
  return parts;
}

export function conditionTag(t,lines,nid) {
  const text=lines.map(line=>line.runs.map(r=>r.s).join('')).join('\n');
  const parts=visibleConditionLengths(t,text);
  if(!parts)return '';
  const side=t.arrowAnchor.side;
  const chem=t.chem!==false&&!/[\\_^]/.test(text);
  const value=marker(side,chem,parts,text);
  return `<objecttag id="${nid()}" Name="${CONDITION_TAG}" TagType="String" Visible="no" Persistent="yes" Value="${value}"/>`;
}

// Called only after the step has an unambiguous text/arrow association.
// An untrusted or stale tag cannot insert any text or create a link.
export function restoreCondition(t,value) {
  if(typeof value!=='string'||value.length>64||
     !/^(above|below)\/[01]\/\d{1,6}(?:,\d{1,6}){2,4}\/\d{1,10}$/.test(value))return false;
  const [side,flag,lengths]=value.split('/'),parts=lengths.split(',').map(Number),chem=flag==='1';
  if(side!==t.arrowAnchor?.side||chem&&/[\\_^]/.test(t.text)||
      marker(side,chem,parts,t.text)!==value||!readParts({...t,parts}))return false;
  t.parts=parts;
  t.chem=chem;
  return true;
}
