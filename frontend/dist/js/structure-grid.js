// Print layout is a translation of complete structures. Never scale bonds,
// split an SDF record or a group, or infer a relationship from nearby free text.
import { tr } from './locale-core.js';
import { arrowBox, atomsBox, textBox, graphicBox, ownGraphics, movedGraphic, placeGraphics } from './arrange.js';
import { rigidUnits, frameMargins, framed } from './rigid-units.js';
import { unionBox } from './util.js';
import { textWidth } from './textmetrics.js';
import { panelTag } from './model.js';

const width = b => b.x2 - b.x1, height = b => b.y2 - b.y1;
const cx = b => (b.x1 + b.x2) / 2, cy = b => (b.y1 + b.y2) / 2;
const coordinatesOK = p => Number.isFinite(p) && Math.abs(p) < 1e7;
const incomplete = () => new Error(tr('请选择完整结构，同一记录中的组分需一起排版。'));

export function gridSource(doc, scene, selection = null) {
  if (doc.arrows.size && (!selection || selection.arrows?.size || !selection.atoms?.size))
    throw new Error(tr('画布中有箭头，请单独选择要排版的结构。'));
  const source = layoutBlocks(doc,scene,selection), {only} = source;
  // what is grouped, linked or held by one bracket is laid out as one block
  const {units,frames} = rigidUnits(doc,scene,source.blocks,doc.style.bondLength,(o,kind) => kind==='graphics');
  const blocks = units.map(u => {
    const labels = u.blocks.flatMap(b => b.labels), texts = u.closed ? [...u.texts,...u.names] : u.texts;
    const box = texts.reduce((b,id) => unionBox(b,textBox(doc,scene,id)),u.box), own = labels.filter(l => !texts.includes(l.id));
    for (const id of u.graphics) only.graphics.add(id);
    for (const id of texts) only.texts.add(id);
    return { ids:u.atoms, graphics:u.graphics, texts, labels:own, box, width:Math.max(width(box),...own.map(l => l.width)) };
  });
  if (blocks.length < 2) throw tooFew();
  const taken = new Set(units.flatMap(u => [...u.texts,...u.graphics]));
  const owner=new Map(blocks.flatMap(block=>block.ids.map(id=>[id,block])));
  for(const t of doc.texts.values()){
    const block=owner.get(t.panelFor);
    if(!block||block.panel||taken.has(t.id)||!panelTag(t))continue;
    block.panel=t;taken.add(t.id);only.texts.add(t.id);
  }
  for (const id of frames) only.graphics.add(id);
  const old = blocks.reduce((b,x) => unionBox(unionBox(b,x.box),x.panel?{...scene.textGeom.get(x.panel.id).box,y1:x.panel.y}:null),source.old);
  return { ...source, blocks, old, frames:frames.map(id => ({id,margins:frameMargins(doc,id,old,3)})), fixed:source.fixed.filter(f => !taken.has(f.id)) };
}
const tooFew = () => new Error(tr('请至少选择两个独立结构，或清空选区后对整幅图排版。'));

// The reaction arranger and the grid share the same structural boundaries.
export function layoutBlocks(doc,scene,selection,least=2) {
  const groups = doc.recordGroups().map(g => g.frags.flat());
  const parent = groups.map((_,i) => i), byAtom = new Map();
  groups.forEach((atoms,i) => { for (const id of atoms) byAtom.set(id, i); });
  const root = i => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  const captions = [], fixed = [];
  const keep = (box,id) => { if (box) fixed.push({...box,id}); };
  for (const t of doc.texts.values()) {
    const bound = t.gen?.atoms;
    if (!bound?.length || bound.some(id => !byAtom.has(id))) {
      if (bound?.some(id => byAtom.has(id) && (!selection || selection.atoms.has(id)))) throw incomplete();
      keep(textBox(doc,scene,t.id),t.id); continue;
    }
    // A multi-fragment name can also span more than one record. Merge
    // transitively so an atom or caption never receives two translations.
    const first = root(byAtom.get(bound[0]));
    for (const id of bound) parent[root(byAtom.get(id))] = first;
    captions.push(t);
  }
  const byRoot = new Map();
  groups.forEach((atoms,i) => {
    const key = root(i);
    if (!byRoot.has(key)) byRoot.set(key, { ids:[], labels:[] });
    const b = byRoot.get(key);
    for (const id of atoms) b.ids.push(id);
  });
  for (const t of captions) byRoot.get(root(byAtom.get(t.gen.atoms[0]))).labels.push(t);

  const blocks = [], atoms = new Set(), texts = new Set(), graphics = new Set();
  let old = null;
  const all = [...byRoot.values()], bodies = all.map(b => atomsBox(doc,scene,b.ids));
  const objects = ownGraphics(doc,scene,bodies);
  for (const id of objects.apart) keep(graphicBox(doc,scene,id),id);
  for (const [k,block] of all.entries()) {
    const {ids, labels} = block;
    block.graphics = objects.own[k];
    const box = block.graphics.reduce((b,id) => unionBox(b,graphicBox(doc,scene,id)), bodies[k]);
    if (selection && !ids.some(id => selection.atoms.has(id))) {
      keep(box);
      for (const t of labels) keep(textBox(doc,scene,t.id),t.id);
      continue;
    }
    if (selection && !ids.every(id => selection.atoms.has(id))) throw incomplete();
    for (const id of ids) atoms.add(id);
    for (const id of block.graphics) graphics.add(id);
    old = unionBox(old, box);
    block.box = box; block.width = width(box);
    const priority = t => (t.gen.mode === 'biochemical' ? 2 : 0) + (t.gen.lang === 'zh' ? 0 : 1);
    block.labels = labels.sort((a,b) => priority(a) - priority(b) || a.id - b.id).map(t => {
      const bb = scene.textGeom.get(t.id).box;
      old = unionBox(old,bb); texts.add(t.id);
      block.width = Math.max(block.width, width(bb));
      return { id:t.id, dx:cx(bb)-t.x, top:bb.y1-t.y, bottom:bb.y2-t.y, width:width(bb) };
    });
    blocks.push(block);
  }
  if (blocks.length < least) throw tooFew();
  for (const id of doc.arrows.keys()) keep(arrowBox(doc,scene,id),id);
  const bonds = new Set(doc.bondsWithin(atoms).map(b=>b.id));
  return { doc, version:doc.version, blocks, old, fixed,
    only:{atoms,bonds,texts,arrows:new Set(),graphics} };
}

export function panelCode(i,mode){
  if(mode==='1')return String(i+1);
  let s='';
  do{s=String.fromCharCode(mode.charCodeAt(0)+i%26)+s;i=Math.floor(i/26)-1;}while(i>=0);
  return s;
}
// A panel label is a free, editable text object with a soft link to one
// atom. An older reader keeps the lettering even if it drops the link.
export function panelGrid(source,mode){
  if(!['a','A','1','keep','off'].includes(mode))throw Error(tr('请选择完整结构，同一记录中的组分需一起排版。'));
  if(mode!=='keep'&&mode!=='off'&&source.blocks.length>9999)throw Error(tr('排版范围过大，请减少结构数量或间距。'));
  const st=source.doc.style;
  const size=st.id==='nature'?8:Math.min(12,Math.max(8,st.captionSize));
  const blocks=source.blocks.map((b,i)=>{
    const tag=mode==='keep'?b.panel?.text:mode==='off'?null:panelCode(i,mode);
    if(!tag)return b;
    const w=textWidth(tag,size,{family:st.captionFont,bold:true});
    return {...b,tag,size,width:Math.max(b.width,w+2)};
  });
  return {...source,blocks,tagMode:mode};
}
function columnWidths(blocks,n) {
  const widths = Array(n).fill(0);
  blocks.forEach((b,i) => { const j = i%n; widths[j] = Math.max(widths[j],b.width); });
  return widths;
}

// Largest number of columns that actually fits; widths need not increase
// monotonically when labels move to different columns.
export function fitGridColumns(source,gap,limit) {
  if (!(gap > 0 && Number.isFinite(limit))) return 0;
  limit -= Math.max(0,...source.frames.map(({margins:m}) => m.left+m.right+m.line));
  const max = Math.min(source.blocks.length,Math.floor(limit/gap)+1);
  for (let n=max;n>=1;n--) {
    if (columnWidths(source.blocks,n).reduce((w,v)=>w+v,gap*(n-1)) <= limit + 1e-7) return n;
  }
  return 0;
}

// Move the grid as one rectangle past fixed artwork. The smallest of the
// four axis-aligned displacements keeps the result close to its old centre.
export function avoid(box, fixed, gap) {
  const xs = [], ys = [];
  for (const f of fixed) {
    const x = [f.x1-box.x2-gap, f.x2-box.x1+gap];
    const y = [f.y1-box.y2-gap, f.y2-box.y1+gap];
    if (y[0] < 0 && y[1] > 0) xs.push(x);
    if (x[0] < 0 && x[1] > 0) ys.push(y);
  }
  const shift = spans => {
    let lo=0,hi=0;
    for (const [a,b] of spans.sort((u,v)=>u[0]-v[0])) if (a < hi && b > hi) hi=b;
    for (const [a,b] of spans.sort((u,v)=>v[1]-u[1])) if (b > lo && a < lo) lo=a;
    return Math.abs(lo)<hi ? lo : hi;
  };
  const dx=shift(xs), dy=shift(ys);
  return Math.abs(dx)<=Math.abs(dy) ? [dx,0] : [0,dy];
}

export function planGrid(source,columns,gap) {
  const {doc,version,blocks,old,fixed} = source;
  if (doc.version !== version) throw new Error(tr('文档已变化，请重新打开'));
  if (!Number.isSafeInteger(columns) || columns < 1 || columns > blocks.length ||
      !Number.isFinite(gap) || gap < 1 || gap > 500)
    throw new Error(tr('列数须为 1 至 {0} 的整数，间距范围为 1–500 pt。',blocks.length));
  const widths=columnWidths(blocks,columns), centers=[],tags=[];
  let x=0,y=0;
  for (const w of widths) { centers.push(x+w/2); x+=w+gap; }
  const atoms=[], texts=[], objects=[], loose=[], rows=Math.ceil(blocks.length/columns);
  const padding=Math.max(3,doc.style.bondLength*.55);
  for (let start=0;start<blocks.length;start+=columns) {
    const row=blocks.slice(start,start+columns);
    const h=row.reduce((v,b)=>Math.max(v,height(b.box)),0);
    const tracks=[];
    const tagH=Math.max(0,...row.map(b=>b.size||0));
    if(source.tagMode)row.forEach((b,j)=>{
      if(b.tag)tags.push({id:b.panel?.id,atom:b.ids[0],text:b.tag,size:b.size,x:centers[j]-widths[j]/2,y});
      else if(b.panel)tags.push({id:b.panel.id,remove:true});
    });
    if(tagH)y+=tagH*1.55;
    row.forEach((b,j)=>{
      const dx=centers[j]-cx(b.box), dy=y+h/2-cy(b.box);
      for (const id of b.ids) {
        const a=doc.atoms.get(id);
        atoms.push({id,x:a.x+dx,y:a.y+dy});
      }
      for (const id of b.graphics) objects.push({id,dx,dy});
      for (const id of b.texts) loose.push({id,dx,dy});
      b.labels.forEach((label,i)=>{
        const track=tracks[i] ||= {top:0,bottom:0,labels:[]};
        track.top=Math.min(track.top,label.top);
        track.bottom=Math.max(track.bottom,label.bottom);
        track.labels.push({id:label.id,x:centers[j]-label.dx});
      });
    });
    y+=h;
    tracks.forEach((track,i)=>{
      y+=(i ? padding*.5 : padding)-track.top;
      for (const label of track.labels) texts.push({...label,y});
      y+=track.bottom;
    });
    y+=gap;
  }
  const w=x-gap,h=y-gap;
  let x1=cx(old)-w/2,y1=cy(old)-h/2;
  const rim=k=>Math.max(0,...source.frames.map(f=>f.margins[k]));
  const [dx,dy]=avoid({x1:x1-rim('left'),y1:y1-rim('top'),x2:x1+w+rim('right'),y2:y1+h+rim('bottom')},fixed,Math.min(padding,gap));
  x1+=dx; y1+=dy;
  if (![x1,y1,x1+w,y1+h].every(coordinatesOK)) throw new Error(tr('排版范围过大，请减少结构数量或间距。'));
  for (const {id,dx,dy} of loose) { const t=doc.texts.get(id); texts.push({id,x:t.x+dx,y:t.y+dy}); }
  for (const list of [atoms,texts,tags.filter(t=>!t.remove)]) for (const p of list) {
    p.x+=x1; p.y+=y1;
    if (!coordinatesOK(p.x) || !coordinatesOK(p.y)) throw new Error(tr('排版范围过大，请减少结构数量或间距。'));
  }
  const graphics=objects.map(g=>movedGraphic(doc,g.id,g.dx+x1,g.dy+y1)), box={x1,y1,x2:x1+w,y2:y1+h};
  let all=box;
  for (const {id,margins:m} of source.frames) { // a frame around everything follows it
    const g=framed(doc,id,box,m);
    graphics.push(g);
    all=unionBox(all,{x1:box.x1-m.left,y1:box.y1-m.top,x2:box.x2+m.right,y2:box.y2+m.bottom});
  }
  return {rows,columns,atoms,texts,graphics,tags,box:all,w:width(all),h:height(all)};
}

// Absolute targets are also used on a private preview copy. Reapplying the
// same geometry does not create an undo entry or invalidate chemical data.
export function applyGrid(doc, plan) {
  const layers=['atoms','texts'];
  let retag=false;
  for(const tag of plan.tags||[]){
    if(tag.remove){retag=doc.texts.delete(tag.id)||retag;continue;}
    const props={panelFor:tag.atom,chem:false,align:'left',bold:true,italic:false,size:tag.size};
    const old=doc.texts.get(tag.id);
    if(!old){doc.addText(tag.x,tag.y,tag.text,props);retag=true;continue;}
    if(old.text!==tag.text||Math.abs(old.x-tag.x)>1e-7||Math.abs(old.y-tag.y)>1e-7||
      Object.keys(props).some(k=>old[k]!==props[k])){
      Object.assign(old,props,{x:tag.x,y:tag.y,text:tag.text});delete old.runs;retag=true;
    }
  }
  if (!retag&&!layers.some(key=>plan[key].some(({id,x,y})=>{
    const p=doc[key].get(id);
    return Math.abs(p.x-x)>=1e-7 || Math.abs(p.y-y)>=1e-7;
  }))) return false;
  placeGraphics(doc,plan.graphics);
  for (const key of layers) for (const {id,x,y} of plan[key]) {
    const p=doc[key].get(id);
    p.x=x; p.y=y;
  }
  doc.touchGeometry();
  return true;
}
