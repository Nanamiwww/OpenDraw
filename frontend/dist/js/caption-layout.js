// Shared layout for annotations and generated names. Indices refer to the
// original UTF-16 string, including markup, so selection survives formatting.
import { isElement } from './elements.js';
import { textWidth, ASCENT, DESCENT } from './textmetrics.js';

export function nameItalics(text) {
  const spans = [];
  const add = (start,end) => spans.push({start,end,italic:true});
  for (const m of text.matchAll(/(?<![A-Za-z])(?:cis|trans|fac|mer|rel|rac|tert|sec|ortho|meta|para|[omp])(?=-)/g)) add(m.index,m.index+m[0].length);
  for (const m of text.matchAll(/\((?:[\d′″‴,RSrsEZ*]+)\)(?=-)/g))
    for (const d of m[0].matchAll(/[RSrsEZ]/g)) add(m.index+d.index,m.index+d.index+1);
  for (const m of text.matchAll(/(?<![A-Za-z\d¹²³⁴⁵⁶⁷⁸⁹⁰])(?:As|Se|Si|[NOSPB])(?=[′″‴⁰¹²³⁴⁵⁶⁷⁸⁹]*(?:[-,]))/g)) add(m.index,m.index+m[0].length);
  for (const m of text.matchAll(/κ[⁰¹²³⁴⁵⁶⁷⁸⁹]*(?:[A-Z][a-z]?[′″‴⁰¹²³⁴⁵⁶⁷⁸⁹]*)(?:,[A-Z][a-z]?[′″‴⁰¹²³⁴⁵⁶⁷⁸⁹]*)*/g))
    for (const d of m[0].matchAll(/[A-Z][a-z]?/g)) add(m.index+d.index,m.index+d.index+d[0].length);
  for (const m of text.matchAll(/(?<=\d)H(?=[-),])/g)) add(m.index,m.index+1);
  return spans.sort((a,b)=>a.start-b.start||a.end-b.end);
}

function formulaDigits(line) {
  const digits = new Set();
  for (const m of line.matchAll(/[A-Za-z0-9()[\]]+/g)) {
    const token=m[0];
    if (!/\d/.test(token) || !/[A-Z]/.test(token) || /^[A-Z][a-z]?1$/.test(token)) continue;
    const parts=[...token.matchAll(/[A-Z][a-z]?|\d+|[()[\]]/g)];
    if (parts.map(p=>p[0]).join('')!==token || parts.some(p=>/^[A-Z]/.test(p[0])&&!isElement(p[0])&&!['Ph','Me','Et','Bu','Bn','Tf','Ts'].includes(p[0]))) continue;
    for (const p of parts) if (/^\d/.test(p[0]) && p.index>0 && /[A-Za-z)\]]/.test(token[p.index-1]))
      for (let k=0;k<p[0].length;k++) digits.add(m.index+p.index+k);
  }
  return digits;
}

function characters(line,chem,offset=0) {
  const out=[], digits=chem ? formulaDigits(line) : new Set();
  const emit=(s,i,script='normal')=>out.push({s,at:offset+i,script});
  let i=0;
  while (i<line.length) {
    const c=String.fromCodePoint(line.codePointAt(i));
    if (chem && c==='\\' && /[\\^_{}]/.test(line[i+1]||' ')) {
      emit(line[i+1],i+1); i+=2; continue;
    }
    if (chem && (c==='^'||c==='_')) {
      const script=c==='^'?'super':'sub', start=i+1;
      let a=start,b=start,next=start;
      if (line[start]==='{') {
        const end=line.indexOf('}',start+1);
        if(end>start+1){a=start+1;b=end;next=end+1;}
      } else {
        const tail=line.slice(start);
        const m=tail.match(script==='super'?/^(?:\d+[+−-]?|[+−-]|[A-Za-z])/ : /^(?:\d+|[a-z]+|[A-Z])/);
        if(m){b=start+m[0].length;next=b;}
      }
      if(b>a){
        for(let j=a;j<b;){const ch=String.fromCodePoint(line.codePointAt(j));emit(script==='super'&&ch==='-'?'−':ch,j,script);j+=ch.length;}
        i=next;continue;
      }
    }
    emit(c,i,digits.has(i)?'sub':'normal');i+=c.length;
  }
  return out;
}

export function textRuns(line,chem) {
  const out=[];
  for(const {s,script} of characters(line,chem)){
    const last=out.at(-1),sub=script==='sub',sup=script==='super';
    if(last && !!last.sub===sub && !!last.sup===sup)last.s+=s;
    else out.push({s,...(sub?{sub:true}:sup?{sup:true}:{})});
  }
  return out;
}

function styled(line,offset,t,font,size,auto) {
  const result=[], manual=t.runs||[];
  let ai=0,mi=0;
  for(const ch of characters(line,t.chem!==false,offset)){
    while(ai<auto.length&&auto[ai].end<=ch.at)ai++;
    while(mi<manual.length&&manual[mi].end<=ch.at)mi++;
    const style=manual[mi]?.start<=ch.at ? manual[mi] : {};
    const script=style.script||ch.script;
    const item={s:ch.s,script,font:style.font||font,bold:style.bold??!!t.bold,
      italic:style.italic??(!!t.italic || auto[ai]?.start<=ch.at),c:style.color||t.color||'#000000',
      size:size*(script==='normal'?1:0.72)};
    result.push(item);
  }
  return result;
}

function measure(r,s=r.s) { return textWidth(s,r.size,{family:r.font,bold:r.bold,italic:r.italic}); }
function sameRun(a,b) {return a && a.script===b.script && a.font===b.font && a.bold===b.bold && a.italic===b.italic && a.c===b.c;}
function lineGeometry(chars) {
  const runs=[];
  for(const c of chars){
    const last=runs.at(-1);
    if(sameRun(last,c))last.s+=c.s;
    else runs.push({...c});
  }
  let width=0,scriptStart=0;
  for(let i=0;i<runs.length;i++){
    const r=runs[i],prev=runs[i-1];
    if(r.script==='super'&&prev?.script==='sub') r.x=scriptStart;
    else {r.x=width;if(r.script==='sub'&&prev?.script!=='sub')scriptStart=width;}
    width=Math.max(width,r.x+measure(r));
  }
  return {runs,width};
}
function wrap(chars,limit) {
  if(!(limit>0) || !chars.length)return [lineGeometry(chars)];
  const lines=[];
  for(let start=0;start<chars.length;){
    let end=start, lastBreak=start, estimate=0;
    while(end<chars.length) {
      const ch=chars[end], next=estimate+measure(ch);
      if(end>start && next>limit)break;
      end++; estimate=next;
      if(/[\s‐‑–-]/u.test(ch.s))lastBreak=end;
    }
    const cut=end<chars.length && lastBreak>start ? lastBreak : end;
    lines.push(lineGeometry(chars.slice(start,cut)));
    start=cut;
  }
  return lines;
}

export function rotatedBox(box,degrees,ox,oy) {
  if(!degrees)return box;
  const angle=degrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const corners=[[box.x1,box.y1],[box.x2,box.y1],[box.x2,box.y2],[box.x1,box.y2]].map(([x,y])=>[ox+(x-ox)*c-(y-oy)*s,oy+(x-ox)*s+(y-oy)*c]);
  return {x1:Math.min(...corners.map(p=>p[0])),x2:Math.max(...corners.map(p=>p[0])),y1:Math.min(...corners.map(p=>p[1])),y2:Math.max(...corners.map(p=>p[1]))};
}

export function layoutText(doc,t) {
  const style=doc.styleOf(t),size=t.size||style.captionSize,font=t.font||style.captionFont;
  const text=String(t.text), auto=t.gen?.lang==='en'?nameItalics(text):[];
  const lineH=size*(t.lineHeight||1.22),lines=[],items=[];
  let offset=0;
  for(const line of text.split('\n')) {
    for(const row of wrap(styled(line,offset,t,font,size,auto),t.maxWidth))lines.push(row);
    offset+=line.length+1;
  }
  let box={x1:t.x,x2:t.x,y1:t.y,y2:t.y+(lines.length-1)*lineH+(ASCENT+DESCENT)*size};
  for(let i=0;i<lines.length;i++){
    const {runs,width}=lines[i],yb=t.y+ASCENT*size+i*lineH;
    const x0=t.align==='center'?t.x-width/2:t.align==='right'?t.x-width:t.x;
    box.x1=Math.min(box.x1,x0);box.x2=Math.max(box.x2,x0+Math.max(width,size*0.3));
    for(const r of runs){
      const y=yb+(r.script==='sub'?0.24:r.script==='super'?-0.42:0)*size;
      const item={t:'text',x:x0+r.x,y,s:r.s,size:r.size,font:r.font,italic:r.italic,bold:r.bold,c:r.c,
          textLine:'caption:'+t.id+':'+i,script:r.script==='super'?'sup':r.script};
      if(t.rotation)Object.assign(item,{rotation:t.rotation,originX:t.x,originY:t.y});
      if(r.s.length)items.push(item);
      box.y1=Math.min(box.y1,y-ASCENT*r.size);box.y2=Math.max(box.y2,y+DESCENT*r.size);
    }
  }
  return {items,box:rotatedBox(box,t.rotation,t.x,t.y),size,lineH,lines};
}
