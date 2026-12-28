// Segmentation for a single 2-D diagram. A template is an individual
// glyph rendered by this browser. No system OCR, fonts or files are uploaded.
import {checkInk,labelStrokes,traceBonds} from './ink-reader.js';
const fail=(code='label')=>{throw Error(code);};
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const dist=([x,y],[u,v])=>Math.hypot(x-u,y-v);
const W=18,H=22;
let templates;
function components(mask,w,h){
  const blobs=[];
  for(let k=0;k<w*h;k++){
    if(!mask[k])continue;
    const pixels=[k];mask[k]=0;
    let x=w,y=h,right=0,bottom=0;
    for(const i of pixels){
      const u=i%w,v=(i-u)/w;
      if(!u||!v||u===w-1||v===h-1)fail('clipped');
      x=Math.min(x,u);y=Math.min(y,v);right=Math.max(right,u);bottom=Math.max(bottom,v);
      for(const j of [i-w-1,i-w,i-w+1,i-1,i+1,i+w-1,i+w,i+w+1]){
        if(mask[j]){mask[j]=0;pixels.push(j);}
      }
    }
    const box={x,y,cx:(x+right)/2,cy:(y+bottom)/2,w:right-x+1,h:bottom-y+1,pixels};
    blobs.push(box);
    if(blobs.length>420)fail('heavy');
  }
  return blobs;
}
function normalized(b,w){
  const bins=new Float32Array(W*H),dx=W/b.w,dy=H/b.h;
  for(const p of b.pixels){
    const left=(p%w-b.x)*dx,top=(Math.floor(p/w)-b.y)*dy;
    for(let y=Math.floor(top);y<Math.min(H,top+dy);y++){
      const a=Math.min(y+1,top+dy)-Math.max(y,top);
      for(let x=Math.floor(left);x<Math.min(W,left+dx);x++)
        bins[y*W+x]+=a*(Math.min(x+1,left+dx)-Math.max(x,left));
    }
  }
  const norm=Math.sqrt(bins.reduce((s,x)=>s+x*x,0));
  return {bins:bins.map(t=>t/norm),ratio:b.w/b.h};
}
function alphabet(){
  if(templates)return templates;
  const c=document.createElement('canvas');c.width=c.height=80;
  const ctx=c.getContext('2d',{willReadFrequently:true}),letters=[];
  for(const face of ['Arial','Arial Narrow','Times New Roman']){
    for(const size of [18,48])for(const letter of 'ONHCFSPBr23'){
      ctx.clearRect(0,0,80,80);
      ctx.font=size+'px '+face;ctx.fillText(letter,5,60);
      const a=ctx.getImageData(0,0,80,80).data;
      const mask=new Uint8Array(6400);
      for(let i=0;i<6400;i++)mask[i]=+(a[i*4+3]>=90);
      const b=components(mask,80,80);
      if(b.length===1)letters.push({...normalized(b[0],80),letter});
    }
  }
  return templates=letters;
}
function recognize(b,w){
  if(b.h<8||b.h>190||b.w/b.h<.29||b.w/b.h>1.39)return;
  const fill=b.pixels.length/(b.w*b.h);
  if(fill<.115||fill>.73)return;
  const {bins,ratio}=normalized(b,w),best={};
  for(const glyph of alphabet()){
    const d=Math.abs(Math.log(ratio/glyph.ratio));
    if(d>.48)continue;
    let score=-d*.22;
    for(let i=0;i<bins.length;i++)score+=glyph.bins[i]*bins[i];
    best[glyph.letter]=Math.max(best[glyph.letter]||0,score);
  }
  const [[letter,score]=[],[,next=0]=[]]=Object.entries(best).sort((a,b)=>b[1]-a[1]);
  if(score>=.67&&score-next>.016)return {letter,score};
}
function groups(blobs){
  const anchors=[],used=new Set();
  const marks=blobs.filter(t=>t.letter);
  const find=(b,fn,range=.66)=>{
    let best=range*b.h,r=null;
    for(const t of blobs){
      if(b===t||used.has(t)||!fn(t))continue;
      const gap=Math.hypot(Math.max(0,Math.abs(t.cx-b.cx)-(b.w+t.w)/2),
        Math.max(0,Math.abs(t.cy-b.cy)-(b.h+t.h)/2));
      if(gap<best){best=gap;r=t;}
    }
    return r;
  };
  for(const b of marks.filter(t=>'BC'.includes(t.letter))){
    const l=find(b,t=>t.cx>b.cx&&t.x>b.cx&&Math.abs(t.y+t.h-b.y-b.h)<b.h*.21&&
      (b.letter==='B'?t.letter==='r'&&t.h<b.h:t.h>=.83*b.h&&t.h<=1.2*b.h&&t.w<=.3*b.h&&
        t.pixels.length>.68*t.h*t.w),.33);
    if(l){used.add(l);b.letter=b.letter==='B'?'Br':'Cl';}
  }
  for(const b of marks){
    const el=b.letter;
    if(used.has(b)||['H','r','2','3'].includes(el))continue;
    let hydrogens=0;
    used.add(b);
    const h=find(b,t=>t.letter==='H'&&Math.abs(t.h-b.h)<=.23*b.h&&
      (Math.abs(t.cy-b.cy)<b.h*.24||Math.abs(t.cx-b.cx)<b.h*.34),1.05);
    if(h&&['N','C','S','O','P','B'].includes(el)){
      hydrogens=1;used.add(h);
      const n=find(h,t=>['2','3'].includes(t.letter)&&t.cx>h.cx&&t.cy>h.cy+.24*h.h&&t.h<.92*h.h,.29);
      if(n){hydrogens=Number(n.letter);used.add(n);}
    }
    if(el==='C'&&!hydrogens)fail();
    anchors.push({el,hydrogens,at:[b.cx,b.cy],height:b.h,width:b.w});
  }
  if(!anchors.length||marks.some(b=>!used.has(b))||anchors.length>64)fail();
  const size=median(anchors.map(a=>a.height));
  if(anchors.some(a=>Math.abs(a.height-size)>size*.27))fail();
  return {anchors,used};
}

export function readGlyphs(width,height,rgba,threshold=165){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<10||height<10||width*height>1600000||
    rgba.length!==width*height*4||!(threshold>=40&&threshold<=225))fail('size');
  const mask=new Uint8Array(width*height),mono=new Uint8ClampedArray(rgba.length);
  for(let i=0;i<mask.length;i++){
    const k=i*4,r=rgba[k],g=rgba[k+1],b=rgba[k+2];
    const gray=(Math.min(r,g,b)*.75+(r*.299+g*.587+b*.114)*.25);
    mono[k]=mono[k+1]=mono[k+2]=gray;mono[k+3]=rgba[k+3];
    if((255-gray)*rgba[k+3]/255>255-threshold)mask[i]=1;
  }
  const blobs=components(mask,width,height);
  for(const b of blobs)Object.assign(b,recognize(b,width));
  return {blobs,mono};
}
export function traceStructure(width,height,rgba,threshold=165){
  const {blobs,mono}=readGlyphs(width,height,rgba,threshold);
  if(!blobs.some(t=>t.letter))return traceBonds(width,height,rgba,threshold);
  const {anchors,used}=groups(blobs);
  // A detached superscript minus must never become a methyl group.
  for(const b of blobs){
    if(used.has(b))continue;
    for(const a of anchors){
      const size=a.height,dx=Math.abs(b.cx-a.at[0])/size,dy=(a.at[1]-b.cy)/size;
      if(dy>.28&&dy<1.04&&dx>.31&&dx<1.42&&b.w<.86*size&&b.w>1.8*b.h&&b.h<.26*size)fail('charge');
    }
  }
  for(const b of used)for(const i of b.pixels)mono[4*i+3]=0;
  const draft=labelStrokes(width,height,mono,threshold);
  return joinLabels(draft,anchors,width,height,mono,threshold);
}

// Work with raw strokes until the two rails of each double bond have
// been identified. A carbonyl drawn as two centred rails can end at two
// junctions connected by a very short segment, not a single point.
function joinLabels(draft,anchors,w,h,rgba,threshold){
  const {points,lines,stroke}=draft;
  if(lines.length>260||!lines.length)fail('heavy');
  const degree=points.map(()=>0),linked=points.map(()=>new Set());
  const edges=lines.map(([i,j])=>{
    degree[i]++;degree[j]++;linked[i].add(j);linked[j].add(i);
    const [x,y]=points[i],[u,v]=points[j],len=Math.hypot(u-x,v-y);
    if(len<1)fail();
    return {i,j,x,y,ux:(u-x)/len,uy:(v-y)/len,len,order:1};
  });
  const mark=points.map(()=>null);
  for(const e of edges)for(const [i,j] of [[e.i,e.j],[e.j,e.i]]){
    if(degree[i]!==1)continue;
    const [x,y]=points[i],[u,v]=points[j],dx=(x-u)/e.len,dy=(y-v)/e.len;
    const matches=[];
    for(const a of anchors){
      const [ax,ay]=a.at,d=Math.hypot(x-ax,y-ay)/a.height;
      if(d>1.21||d<.29)continue;
      const proj=(ax-x)*dx+(ay-y)*dy,perp=Math.abs((ax-x)*dy-(ay-y)*dx);
      if(proj<.21*a.height||perp>.59*a.height+1.35||perp>proj*.94)continue;
      matches.push([a,d+perp/a.height]);
    }
    matches.sort((a,b)=>a[1]-b[1]);
    if(matches.length>1&&matches[1][1]-matches[0][1]<.2)fail();
    if(matches.length)mark[i]=matches[0][0];
  }
  // In a terminal nitrile the centre stroke may continue into the
  // adjacent bond. Restore the missing vertex only when both side rails
  // end at the same N and agree on its position and spacing.
  for(const e of edges.slice()){
    let i=e.i,j=e.j;
    if(mark[j]?.el==='N')[i,j]=[j,i];
    if(mark[i]?.el!=='N'||mark[i].hydrogens||mark[j])continue;
    const n=mark[i],dx=(points[j][0]-points[i][0])/e.len,dy=(points[j][1]-points[i][1])/e.len;
    const along=([x,y])=>(x-n.at[0])*dx+(y-n.at[1])*dy;
    const across=([x,y])=>(x-n.at[0])*dy-(y-n.at[1])*dx;
    const rails=[];
    for(const f of edges){
      if(f===e||degree[f.i]!==1||degree[f.j]!==1||Math.abs(f.ux*dy-f.uy*dx)>.12)continue;
      const [a,b]=[f.i,f.j].sort((a,b)=>along(points[a])-along(points[b]));
      if(mark[a]!==n||mark[b])continue;
      const span=along(points[b]),gap=(across(points[a])+across(points[b]))/2;
      if(Math.abs(gap)<span*.07||Math.abs(gap)>span*.29||Math.abs(along(points[j])/span-2)>.2)continue;
      rails.push({span,gap});
    }
    if(rails.length!==2||rails[0].gap*rails[1].gap>=0||
      Math.abs(rails[0].gap+rails[1].gap)>e.len*.04||Math.abs(rails[0].span-rails[1].span)>e.len*.04)continue;
    const mid=points.length,span=(rails[0].span+rails[1].span)/2,pt=[n.at[0]+dx*span,n.at[1]+dy*span];
    points.push(pt);mark.push(null);degree.push(2);linked.push(new Set([i,j]));
    linked[i].delete(j);linked[j].delete(i);linked[i].add(mid);linked[j].add(mid);
    Object.assign(e,{i,j:mid,x:points[i][0],y:points[i][1],ux:dx,uy:dy,len:dist(points[i],pt)});
    edges.push({i:mid,j,x:pt[0],y:pt[1],ux:dx,uy:dy,len:dist(pt,points[j]),order:1});
  }
  const parent=points.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i)i=parent[i];return i;};
  function connect(i,j){if(root(i)!==root(j))parent[root(j)]=root(i);}
  const typical=median(edges.map(e=>e.len));
  for(const e of edges){
    if(degree[e.i]===2&&degree[e.j]===2&&e.len<typical*.115)connect(e.i,e.j);
  }
  const priority=e=>Number(degree[e.i]>1)+Number(degree[e.j]>1);
  edges.sort((e,f)=>priority(f)-priority(e)||f.len-e.len);
  for(const e of edges){
    if(e.skip)continue;
    for(const f of edges){
      if(e===f||f.skip||f.order!==1)continue;
      if(f.len<e.len*.49||f.len>e.len*1.17||Math.abs(e.ux*f.uy-e.uy*f.ux)>.135)continue;
      const proj=([x,y])=>(x-e.x)*e.ux+(y-e.y)*e.uy;
      const gap=([x,y])=>(x-e.x)*e.uy-(y-e.y)*e.ux;
      let c=f.i,d=f.j;
      if(proj(points[c])>proj(points[d]))[c,d]=[d,c];
      const sep=Math.abs(gap(points[c])+gap(points[d]))/2;
      const both=mark[e.i]&&mark[e.j]&&mark[e.i]===mark[c]&&mark[e.j]===mark[d];
      const L=both?Math.max(e.len,dist(mark[e.i].at,mark[e.j].at)):e.len;
      if(sep<Math.max(1.3,stroke*.79,L*.045)||sep>L*.34||
        Math.abs(proj(points[c])+proj(points[d])-e.len)>.34*L||
        Math.abs(proj(points[c]))>.34*L||Math.abs(e.len-proj(points[d]))>.34*L)continue;
      const bridge=(i,j)=>[...linked[i]].find(k=>degree[k]===2&&linked[j].has(k)&&
        dist(points[i],points[k])+dist(points[k],points[j])<L*.41);
      const canPair=(i,j)=>i===j||(!mark[i]||!mark[j]||mark[i]===mark[j])&&
        (degree[i]===1||degree[j]===1||linked[i].has(j)||bridge(i,j)!=null);
      if(!canPair(e.i,c)||!canPair(e.j,d))continue;
      if(++e.order>3)fail('parallel');
      f.skip=true;
      for(const [i,j] of [[e.i,c],[e.j,d]]){
        const k=bridge(i,j);
        if(i!==j&&k!=null)connect(i,k);
        connect(i,j);
      }
    }
  }
  const pos=new Map();
  for(let i=0;i<points.length;i++){
    if(!degree[i])continue;
    const r=root(i);if(!pos.has(r))pos.set(r,{entries:[],label:null});
    const p=pos.get(r);
    if(mark[i]){
      if(p.label&&p.label!==mark[i])fail();
      p.label=mark[i];
    }
    p.entries.push(i);
  }
  const atoms=[],elements=[],hydrogens=[],ids=new Map(),bonds=[],adj=[],raw=[];
  const index=i=>{
    const r=root(i),p=pos.get(r),label=p.label,id=label||r;
    if(ids.has(id))return ids.get(id);
    const chosen=p.entries.filter(v=>degree[v]>1);
    const keep=chosen.length?chosen:p.entries;
    const at=label?.at||[0,1].map(k=>keep.reduce((s,n)=>s+points[n][k],0)/keep.length);
    const n=atoms.length;
    ids.set(id,n);atoms.push(at);adj.push(new Map());
    elements.push(label?.el||'C');hydrogens.push(label?.hydrogens??null);
    return n;
  };
  for(const e of edges){
    if(root(e.i)===root(e.j)){
      if(e.len>Math.max(typical*.4,median(anchors.map(a=>a.height))*1.1))fail();
      continue;
    }
    raw.push([e.i,e.j,e.skip?2:e.order]);
    if(e.skip)continue;
    const i=index(e.i),j=index(e.j);
    if(i===j)fail('junction');
    if(adj[i].has(j))fail('parallel');
    adj[i].set(j,e.order);adj[j].set(i,e.order);
    bonds.push([i,j,e.order]);
  }
  if(!bonds.length||anchors.some(a=>!ids.has(a)))fail('unused');
  checkInk({points,stroke,bonds:raw},w,h,rgba,threshold);
  const reach=new Set([0]);
  for(const i of reach)for(const j of adj[i].keys())reach.add(j);
  if(reach.size!==atoms.length)fail('detached');
  const spans=bonds.map(([i,j])=>dist(atoms[i],atoms[j])),length=median(spans.slice());
  if(atoms.length<2||atoms.length>180||length<Math.max(10,stroke*3.5)||
    spans.some(d=>d<length*.58||d>length*1.52)||anchors.some(a=>a.height>length*.81||a.height<length*.072))fail('irregular');
  for(const [i,a] of atoms.entries()){
    const z=[...adj[i].values()].reduce((s,k)=>s+k,0),hyd=hydrogens[i];
    if(hyd==null?z>4:!allowed[elements[i]]?.includes(z+hyd))fail('valence');
    for(let j=0;j<i;j++)if(dist(a,atoms[j])<length*.4)fail('irregular');
    for(const j of adj[i].keys())for(const k of adj[i].keys()){
      if(j>=k)continue;
      const b=atoms[j],c=atoms[k];
      const cos=((b[0]-a[0])*(c[0]-a[0])+(b[1]-a[1])*(c[1]-a[1]))/(dist(a,b)*dist(a,c));
      if(cos>(adj[k].has(j)?.69:.48))fail('irregular');
    }
  }
  return {points:atoms,bonds,length,stroke,elements};
}
const allowed={B:[3],C:[4],N:[3],O:[2],F:[1],Cl:[1],Br:[1],S:[2,4,6],P:[3,5]};
export const labelElements=Object.keys(allowed);
export function labelLimit(element){
  return allowed[element]?.at(-1)||0;
}
