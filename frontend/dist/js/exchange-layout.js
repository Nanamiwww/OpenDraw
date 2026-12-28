// Compare placed ink, independent of the translation used to fit a CDXML
// page. Never infer that atom coordinates in a coordinate-free format were
// intended to fix the position of a caption.
import {layoutText} from './caption-layout.js';
import {cjkGlyph,documentFontFace} from './styles.js';
import {readParts} from './condition-parts.js';
import {visibleConditionLengths} from './cdxml-conditions.js';
import {buildScene} from './render.js';
import {crossingLevel,crossingPairs} from './bond-crossings.js';

function centroid(points){
  let x=0,y=0;
  for(const p of points){x+=p.x;y+=p.y;}
  return {x:x/points.length,y:y/points.length};
}
export function captionInventory(doc,texts,atoms,arrows,graphics){
  if(!texts.length)return {captions:[],positions:[],typography:[],conditions:[]};
  const lines=arrows.flatMap(a=>[{x:a.x1,y:a.y1},{x:a.x2,y:a.y2}]);
  const shapes=graphics.filter(g=>Number.isFinite(g.x1)&&Number.isFinite(g.y1))
    .map(g=>({x:g.x1,y:g.y1}));
  const anchors=atoms.length?atoms:lines.length?lines:shapes;
  const ref=centroid(anchors.length?anchors:texts);
  const captions=[],positions=[],typography=[],conditions=[];
  const shafts=new Map(arrows.map(a=>[a.id,a]));
  for(const t of texts){
    const layout=layoutText(doc,t),text=layout.lines.map(l=>l.runs.map(r=>r.s).join('')).join('\n');
    const styles=[];
    for(const r of layout.items){
      // Compare the effective face, including the CJK runs emitted when
      // one CSS family needs multiple font records in the drawing file.
      function append(font,s){
        const key=JSON.stringify([font,!!r.bold,!!r.italic,r.script||'',Math.round(r.size*10),
          (r.c||'#000000').toLowerCase().replace(/^#000$/,'#000000')]);
        if(styles.at(-1)?.[0]===key)styles.at(-1)[1]+=s;
        else styles.push([key,s]);
      }
      if(!cjkGlyph.test(r.s))append(r.font,r.s);
      else {
        let start=0,i=0,face;
        for(const ch of r.s){
          const next=documentFontFace(r.font,ch);
          if(i&&next!==face){append(face,r.s.slice(start,i));start=i;}
          i+=ch.length;face=next;
        }
        append(face,r.s.slice(start));
      }
    }
    captions.push(text);typography.push([text,styles]);
    // Track the actual alignment point and bounding lines. Line height in
    // CDX is an integral number of points. A per-line 0.5 pt rounding is OK.
    positions.push({text,x:t.x-ref.x,y:t.y-ref.y,align:t.align||'left',angle:t.rotation||0,
      line:layout.lines.length>1?layout.lineH:0});
    // A visible caption can survive in the right place but lose its
    // association to a step, its side, or its editable field boundaries.
    const a=shafts.get(t.arrowAnchor?.id);
    if(a){
      const fields=readParts(t);
      const raw=fields&&t.maxWidth?layoutText(doc,{...t,maxWidth:0}).lines
        .map(l=>l.runs.map(r=>r.s).join('')).join('\n'):text;
      conditions.push({text,side:t.arrowAnchor.side,kind:a.kind,
        x:t.x-ref.x,y:t.y-ref.y,x1:a.x1-ref.x,y1:a.y1-ref.y,x2:a.x2-ref.x,y2:a.y2-ref.y,
        fields:fields?JSON.stringify(visibleConditionLengths(t,raw,fields)||t.parts):''});
    }
  }
  return {captions,positions,typography,conditions};
}

export function samePositions(a,b){
  return matchByKey(a,b,(p,q)=>q.align===p.align&&Math.abs(q.line-p.line)<=.51&&
    Math.hypot(p.x-q.x,p.y-q.y)<=.25&&Math.abs(((p.angle-q.angle)%360+540)%360-180)<.02);
}
export function sameConditions(a,b){
  return matchByKey(a,b,(p,q)=>q.side===p.side&&q.kind===p.kind&&q.fields===p.fields&&
    Math.hypot(p.x-q.x,p.y-q.y)<=.25&&Math.hypot(p.x1-q.x1,p.y1-q.y1)<=.25&&
    Math.hypot(p.x2-q.x2,p.y2-q.y2)<=.25);
}

// A crossing level is only a relative priority. Compare the actual
// visible foreground and interrupted rear segment, independent of
// object IDs, bond direction, rank compression and page translation.
export function crossingInventory(doc,only,atoms,bonds){
  if(!atoms.length||!bonds.some(crossingLevel))return [];
  const ref=centroid(atoms),point=p=>[p.x-ref.x,p.y-ref.y];
  const scene=buildScene(doc,only?{only:{...only,arrows:new Set(only.arrows),texts:new Set(only.texts)}}:{});
  const segment=b=>[point(doc.atoms.get(b.a)),point(doc.atoms.get(b.b))];
  const result=[];
  for(const pair of crossingPairs(scene)){
    const front=doc.bonds.get(pair.front),rear=doc.bonds.get(pair.rear);
    if(crossingLevel(front)===crossingLevel(rear))continue;
    result.push({kind:front.order+'/'+rear.order,front:segment(front),rear:segment(rear)});
  }
  return result;
}
export function sameCrossings(a,b){
  if(a.length!==b.length)return false;
  // Bound ambiguous one-to-one searches on heavily overlaid drawings
  // by the same budget used for repeated captions in the comparison.
  if(a.length>1500)return null;
  const near=([x,y],[u,v])=>Math.hypot(x-u,y-v)<=.03;
  const line=([p,q],[r,s])=>near(p,r)&&near(q,s)||near(p,s)&&near(q,r);
  return matchByKey(a,b,(p,q)=>line(p.front,q.front)&&line(p.rear,q.rear),p=>p.kind);
}

// Duplicated yields, + signs, and labels must match one-to-one even after
// z ordering changes. Use an augmenting path only for ambiguous neighbours.
function matchByKey(a,b,matching,keyOf=p=>p.text){
  if(a.length!==b.length)return false;
  const buckets=new Map();
  for(let i=0;i<b.length;i++){
    const key=keyOf(b[i]);
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(i);
  }
  const owners=new Int32Array(b.length).fill(-1);
  function assign(i,seen){
    const p=a[i],candidates=buckets.get(keyOf(p));
    if(!candidates)return false;
    for(const j of candidates)if(owners[j]===-1&&matching(p,b[j])){owners[j]=i;return true;}
    for(const j of candidates)if(!seen.has(j)&&matching(p,b[j])){
      seen.add(j);
      if(assign(owners[j],seen)){owners[j]=i;return true;}
    }
    return false;
  }
  return a.every((_,i)=>assign(i,new Set()));
}
