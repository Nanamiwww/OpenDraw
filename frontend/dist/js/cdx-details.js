// The interchange attributes below are part of the drawing. Never retain
// arbitrary XML attributes, node IDs, hidden text, paths or source bytes.
import {symbolOf,MAX_ATOM_CHARGE} from './elements.js';
import {cleanNick} from './abbrev.js';
import {ENUMS} from './cdx-tables.js';

// CDX and CDXML both retain group names. The two visible lines remain
// usable in readers that do not recognise an OpenDraw inhibition arrow.
export const inhibitionGroupName='OpenDraw.Inhibition';
export function inhibitionMarker(style) {
  return style
    ? `${inhibitionGroupName}/${+style.bondLength.toFixed(4)}/${+style.lineWidth.toFixed(4)}`
    : inhibitionGroupName;
}

const values=key=>new Set(ENUMS[key].map(([,v])=>v));
const orders=values('BondOrder'),topologies=values('BondTopology'),reactions=values('BondReactionParticipation'),displays=values('BondDisplay');
export const cdxQueryReason='请将查询条件或特殊键级改为确定的元素和键级';
export function elementList(raw){
  if(typeof raw!=='string'||raw.length>512)return;
  const tokens=raw.trim().split(/\s+/),not=tokens[0]==='NOT';
  if(not)tokens.shift();
  if(!tokens.length||tokens.length>118||tokens.some(s=>!/^[1-9]\d{0,2}$/.test(s)||+s>118)||new Set(tokens).size!==tokens.length)return;
  const prefix=not?'NOT ':'',label=prefix+'['+tokens.map(x=>symbolOf(+x)).join(',')+']';
  if(label.length<=200)return {list:prefix+tokens.join(' '),label};
}
export function keptElements(a){
  const form=a?.cdElements&&elementList(a.cdElements);
  // Formal charge is an independent restriction on the listed site.
  // Retain the query when adding or removing charge in the inspector.
  if(form&&a.label===form.label&&!a.nick&&!a.iso&&!a.rad&&
     (a.charge==null||Number.isInteger(a.charge)&&Math.abs(a.charge)<=MAX_ATOM_CHARGE))return form.list;
}
function oddOrder(raw){
  if(raw==='any')return raw;
  if(typeof raw!=='string'||raw.length>150)return;
  const tokens=raw.trim().split(/\s+/);
  if(tokens.length<2&& !/^(?:[1-5]\.5|[456])$/.test(raw))return;
  if(tokens.every(s=>orders.has(s))&&new Set(tokens).size===tokens.length)return tokens.join(' ');
}
// A drawing fallback may be an integer single/double/triple bond. Invalidate
// the extra attributes when that representation is changed by a bond tool.
export function bondDetails(b,d=b?.cdBond){
  if(!d||d.base!==b.order||d.line!==(b.stereo||''))return;
  const result={};
  if(oddOrder(d.order))result.order=oddOrder(d.order);
  if(topologies.has(d.topology)&&d.topology!=='Unspecified')result.topology=d.topology;
  if(reactions.has(d.reaction)&&d.reaction!=='Unspecified')result.reaction=d.reaction;
  if(displays.has(d.display)&&d.display!=='Solid')result.display=d.display;
  if(displays.has(d.second)&&d.second!=='Solid')result.second=d.second;
  if(Object.keys(result).length)return {...result,base:b.order,line:b.stereo||''};
}
// A geometric reflection changes the ink on a wedge, never the query it
// expresses. Do not let a stale display override the new stereo direction,
// or revalidate a previously discarded query after another edit.
export function setDepictionStereo(b,stereo){
  const detail=bondDetails(b);
  b.stereo=stereo;
  if(!b.cdBond)return;
  const next=detail&&bondDetails(b,{...detail,line:stereo,display:null});
  if(next)b.cdBond=next;
  else delete b.cdBond;
}
export function mirrorWedge(b){
  if(b.stereo==='wedge'||b.stereo==='hashw')setDepictionStereo(b,b.stereo==='wedge'?'hashw':'wedge');
}
export function queryOrder(b){
  const d=b?.cdBond&&bondDetails(b);
  return !!(d?.order||d?.topology);
}
export function queryAt(doc,id){
  if(keptElements(doc.atoms.get(id)))return true;
  return doc.bondIdsOf(id).some(b=>queryOrder(doc.bonds.get(b)));
}
export function hasQuery(doc,ids){
  for(const id of ids||doc.atoms.keys())if(queryAt(doc,id))return true;
  return false;
}
export function freeLabel(t){
  const d=t?.cdLabel;
  if(!d||d.label!==t.text||typeof t.text!=='string'||!t.text.trim()||t.text.length>200||
     /[\r\n]/.test(t.text)||t.rotation||t.maxWidth||t.arrowAnchor||t.gen)return;
  if(d.kind==='GenericNickname'||d.kind==='Unspecified'&&!d.def)return {label:t.text,kind:d.kind};
  if(!['Nickname','Fragment','Unspecified'].includes(d.kind))return;
  const def=cleanNick(d.def);
  if(!def||def.atoms.some(a=>Math.abs(a[3])>64||Math.abs(a[4])>64))return;
  const hc=d.hc;
  if(!Array.isArray(hc)||hc.length!==def.atoms.length||hc.some(n=>n!==null&&(!Number.isInteger(n)||n<0||n>99)))return;
  const names=d.names;
  if(names&&(!Array.isArray(names)||names.length!==def.atoms.length||
    names.some(n=>n!==null&&(typeof n!=='string'||!/^[A-Za-z*][A-Za-z0-9]{0,9}$/.test(n)))))return;
  return {label:t.text,kind:d.kind,def:{atoms:def.atoms,bonds:def.bonds},hc:[...hc],...(names?{names:[...names]}:{})};
}
