// The caption and its structure remain ordinary drawing objects. Only the
// live overlay sees the correspondence. Recompute from the current graph,
// never from stored locants or a similarly spelt free-text annotation.
import {Namer,namingGroups} from './namer.js';
import {textRanges} from './name-ranges.js';
import {nameStale} from './identity.js';
import {textWidth,ASCENT,DESCENT} from './textmetrics.js';

const states=new WeakMap();
function current(ed){
  let state=states.get(ed);
  const doc=ed.doc;
  if(!state||state.doc!==doc||state.version!==doc.version||state.epoch!==ed.app.docEpoch){
    if(state){
      clearTimeout(state.timer);clearTimeout(state.cleanup);
      state.worker?.stop();
    }
    state={doc,version:doc.version,epoch:ed.app.docEpoch,cache:new Map()};
    states.set(ed,state);
  }
  return state;
}
function matches(ed,s){
  return states.get(ed)===s&&s.doc===ed.doc&&s.version===ed.doc.version&&s.epoch===ed.app.docEpoch;
}
function stopWaiting(s){
  if(s?.timer)clearTimeout(s.timer);
  if(s)s.timer=s.next=null;
}
// A low-priority hover cannot interrupt an explicit request with a timeout
// or a stopped worker. Keep at most one graph in flight. Both languages
// share an entry. No network lookup, saves or changes to undo history.
function fetchLinks(ed,s,key,ids,editing){
  if(s.busy||s.next===key)return;
  stopWaiting(s);
  s.next=key;
  s.timer=setTimeout(async()=>{
    s.timer=s.next=null;
    if(!matches(ed,s)||ed.drag)return;
    s.busy=true;
    clearTimeout(s.cleanup);
    let entry=null;
    try{
      const groups=namingGroups(s.doc,ids);
      if(groups.length===1&&groups[0].frags.flat().slice().sort((a,b)=>a-b).join(',')===key){
        const worker=s.worker??=new Namer();
        worker.retry();
        const r=await worker.nameGroup(s.doc,groups[0],'both');
        if(r.ok&&r.assignments){
          entry={};
          for(const lang of ['zh','en']){
            const name=r.names[lang],map=r.assignments[lang];
            if(name&&map)entry[lang]={name,ranges:textRanges(name,map,lang)};
          }
        }
      }
    }catch{/* Keep the original caption usable even without the local worker. */}
    if(!matches(ed,s)){s.worker?.stop();return;}
    s.busy=false;
    if(s.cache.size>=32)s.cache.delete(s.cache.keys().next().value);
    s.cache.set(key,entry);
    s.cleanup=setTimeout(()=>{s.worker?.stop();s.worker=null;},12000);
    ed.requestOverlay();
  },editing?0:135);
}

// A range may cross font runs, automatic italicisation and soft wraps.
// Keep offsets in the textarea's UTF-16 coordinates. Unmatched markup
// cannot be measured reliably, so omit those links.
function boxes(t,geom,ranges){
  if(!geom||geom.items.map(item=>item.s).join('')!==t.text)return [];
  const result=[];
  let offset=0;
  for(const item of geom.items){
    const len=item.s.length;
    for(const range of ranges){
      const i=Math.max(0,range.start-offset),j=Math.min(len,range.end-offset);
      if(i>=j)continue;
      const x=k=>item.x+textWidth(item.s.slice(0,k),item.size,{family:item.font,bold:item.bold,italic:item.italic});
      result.push({range,x1:x(i),x2:x(j),y1:item.y-item.size*ASCENT,y2:item.y+item.size*DESCENT});
    }
    offset+=len;
  }
  return result;
}
function pick(t,rects,pointer){
  if(!pointer)return [];
  let {x,y}=pointer;
  if(t.rotation){
    const angle=-t.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    [x,y]=[t.x+(x-t.x)*c-(y-t.y)*s,t.y+(x-t.x)*s+(y-t.y)*c];
  }
  const rect=rects.find(b=>x>=b.x1&&x<b.x2&&y>=b.y1&&y<=b.y2);
  return rect?[rect.range]:[];
}
function decoration(t,rects,parts){
  const shapes=rects.filter(b=>parts.includes(b.range)).map(b=>
    '<rect x="'+b.x1+'" y="'+b.y1+'" width="'+(b.x2-b.x1)+'" height="'+(b.y2-b.y1)+'" rx="'+(b.y2-b.y1)*.13+'"/>'
  );
  if(!shapes.length)return '';
  const rotate=t.rotation?' transform="rotate('+t.rotation+' '+t.x+' '+t.y+')"':'';
  return '<g class="caption-fragments" fill="#478cd3" opacity=".25"'+rotate+'>'+shapes.join('')+'</g>';
}
function structure(ed,parts){
  const doc=ed.doc,hidden=ed.history.hidden;
  const ids=new Set(parts.flatMap(p=>p.ids));
  const via=new Set(parts.flatMap(p=>p.via??[]));
  const bonds=new Set(),marks=[];
  const width=Math.max(ed.bl*.30,7/ed.zpx);
  for(const id of ids){
    const a=doc.atoms.get(id);
    if(!a||hidden?.atoms?.includes(id))return '';
    for(const bid of doc.bondIdsOf(id)){
      if(bonds.has(bid)||hidden?.bonds?.includes(bid))continue;
      const b=doc.bonds.get(bid),j=b.a===id?b.b:b.a;
      if(!ids.has(j)&&!via.has(j)||hidden?.atoms?.includes(j))continue;
      if(!via.has(j)&&parts.every(p=>p.kind==='locant'))continue;
      bonds.add(bid);
      const v=doc.atoms.get(j);
      marks.push('<line x1="'+a.x+'" y1="'+a.y+'" x2="'+v.x+'" y2="'+v.y+'"/>');
    }
    const r=a.el==='C'&&!a.charge&&!a.iso?width*.58:Math.max(width*.65,doc.styleOf(a).labelSize*.65);
    marks.push('<circle cx="'+a.x+'" cy="'+a.y+'" r="'+r+'" stroke="none"/>');
  }
  return '<g class="caption-atoms" fill="#4084cc" stroke="#4084cc" stroke-linecap="round" stroke-width="'+width+'" opacity=".30">'+marks.join('')+'</g>';
}

export function captionLinks(ed){
  const {doc,editing,hover,history}=ed;
  const prior=states.get(ed);
  if(prior&&!matches(ed,prior))current(ed);
  const off=()=>{stopWaiting(states.get(ed));return '';};
  if(ed.drag||!doc.texts.size||ed.scene.version!==doc.version||
     (editing?editing.type!=='text':ed.tool?.kind!=='select'||!['atom','text'].includes(hover?.type)))return off();
  const input=editing?.input,reverse=!editing&&hover.type==='atom';
  if(editing&&(!input||input.selectionStart===input.selectionEnd))return off();
  const state=current(ed);
  if(reverse&&!state.byAtom){
    state.byAtom=new Map();
    for(const t of doc.texts.values())if(t.gen&&!t.gen.mode){
      for(const i of t.gen.atoms){
        let group=state.byAtom.get(i);
        if(!group)state.byAtom.set(i,group=[]);
        if(group.length<2)group.push(t);
      }
    }
  }
  const targets=reverse?state.byAtom.get(hover.id)||[]:[doc.texts.get(editing?.id??hover.id)];
  let out='',waiting=false;
  for(const t of targets){
    if(!t?.gen||t.gen.mode||history.hidden?.texts?.includes(t.id)||input&&input.value!==t.text||
       nameStale(doc,t)||t.gen.atoms.some(id=>history.hidden?.atoms?.includes(id)))continue;
    const key=t.gen.atoms.slice().sort((a,b)=>a-b).join(',');
    if(!state.cache.has(key)){fetchLinks(ed,state,key,t.gen.atoms,!!input);waiting=true;continue;}
    const data=state.cache.get(key)?.[t.gen.lang];
    if(!data||data.name!==t.text||!data.ranges.length)continue;
    const ranges=data.ranges,rects=boxes(t,ed.scene.textGeom.get(t.id),ranges);
    let parts;
    if(input){
      parts=ranges.filter(r=>r.start<input.selectionEnd&&r.end>input.selectionStart);
      if(parts.some(p=>p.kind==='sub'))parts=parts.filter(p=>p.kind!=='locant');
    }else if(reverse){
      parts=ranges.filter(r=>r.ids.includes(hover.id));
      if(parts.length>1)parts=parts.filter(r=>r.kind!=='parent');
    }else parts=pick(t,rects,ed.mouseDoc);
    if(!parts.length)continue;
    if(!reverse)out+=structure(ed,parts);
    if(!input)out+=decoration(t,rects,parts);
  }
  if(!waiting)stopWaiting(state);
  return out;
}
