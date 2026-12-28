// Conservative tracer for one clean, unlabelled line-angle drawing. Thin
// the original ink, build chains between endpoints/junctions, split at
// corners, then pair parallel strokes. Unexplained ink rejects the result.
const fail=code=>{throw Error(code);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
function thin(ink,w){
  const initial=[];
  for(let i=0;i<ink.length;i++)if(ink[i])initial.push(i);
  if(initial.length<24||initial.length>480000)fail('contrast');
  for(let pass=0;pass<54;pass++){
    let changed=false;
    for(let part=0;part<2;part++){
      const remove=[];
      for(const i of initial){
        if(!ink[i])continue;
        const a=ink[i-w],b=ink[i-w+1],c=ink[i+1],d=ink[i+w+1],e=ink[i+w],f=ink[i+w-1],g=ink[i-1],h=ink[i-w-1];
        // Guo–Hall thinning. Count adjacent pairs, so the endpoints of
        // a two-pixel diagonal survive both directional passes.
        const groups=(!a&&(b|c))+(!c&&(d|e))+(!e&&(f|g))+(!g&&(h|a));
        if(groups!==1)continue;
        const grouped=Math.min((a|b)+(c|d)+(e|f)+(g|h),(h|a)+(b|c)+(d|e)+(f|g));
        const keep=part?c&&(a||b||!d):g&&(e||f||!h);
        if(!keep&&grouped>=2&&grouped<=3)remove.push(i);
      }
      if(remove.length)changed=true;
      for(const i of remove)ink[i]=0;
    }
    if(!changed)break;
    if(pass===53)fail('heavy');
  }
  const pixels=initial.filter(i=>ink[i]);
  if(pixels.length>32000||pixels.length<12)fail('contrast');
  const stroke=initial.length/pixels.length;
  // A graph can still look chemically plausible if a complete branch
  // disappeared while thinning. Reject when the original ink extends
  // beyond the neighbourhood of the retained centre lines. A summed
  // area table keeps this linear even for very wide strokes.
  const radius=Math.max(2,Math.ceil(stroke*1.25));
  const sum=new Uint32Array(ink.length);
  for(let row=w;row<ink.length-w;row+=w){
    let count=0;
    for(let i=row;i<row+w;i++){count+=ink[i];sum[i]=sum[i-w]+count;}
  }
  for(const k of initial){
    if(ink[k])continue;
    const x=k%w,y=(k-x)/w;
    const left=Math.max(0,x-radius-1),right=Math.min(w-1,x+radius);
    const top=w*Math.max(0,y-radius-1),bottom=w*Math.min(ink.length/w-2,y+radius);
    if(sum[bottom+right]+sum[top+left]===sum[bottom+left]+sum[top+right])fail('detached');
  }
  return {pixels,stroke};
}
function network(ink,w,pixels,stroke){
  const links=new Map();
  for(const i of pixels){
    const s=[];
    for(const a of [1,-1,w,-w])if(ink[i+a])s.push(i+a);
    for(const a of [1,-1])for(const b of [w,-w])if(ink[i+a+b]&&!ink[i+a]&&!ink[i+b])s.push(i+a+b);
    links.set(i,s);
  }
  const clusters=new Map(),ends=[],seen=new Set(),traces=[];
  for(const i of pixels){
    if(seen.has(i)||links.get(i).length===2)continue;
    const group=[i];seen.add(i);
    if(links.get(i).length>=3)for(const v of group)for(const q of links.get(v)){
      if(links.get(q).length>=3&&!seen.has(q)){seen.add(q);group.push(q);}
    }
    const id=ends.length;
    for(const v of group)clusters.set(v,id);
    ends.push(group);
  }
  const visited=new Set(),unused=new Set(pixels);
  const mark=(i,j)=>Math.min(i,j)*ink.length+Math.max(i,j);
  const walk=(from,next)=>{
    const path=[from];
    let i=from,j=next;
    while(!visited.has(mark(i,j))){
      visited.add(mark(i,j));unused.delete(i);unused.delete(j);
      path.push(j);
      if(clusters.has(j)||j===from)break;
      const k=links.get(j).find(k=>k!==i);
      if(k==null)break;
      i=j;j=k;
    }
    // Tiny end spurs arise at pointed line joins. Both endpoints of
    // a genuine detached mark must remain visible to the validator.
    const a=links.get(from).length,b=links.get(j).length;
    if(path.length<=Math.max(2,Math.floor(stroke*.85))&&Math.min(a,b)===1&&Math.max(a,b)>=3)return;
    if(path.length>1)traces.push(path);
  };
  for(const [i,id] of clusters){
    unused.delete(i);
    if(!links.get(i).length)fail('detached');
    for(const j of links.get(i))if(clusters.get(j)!==id&&!visited.has(mark(i,j)))walk(i,j);
  }
  for(const i of unused){
    const j=links.get(i).find(n=>!visited.has(mark(i,n)));
    if(j!=null)walk(i,j);
  }
  if(!traces.length||traces.length>500||ends.length>340)fail('heavy');
  const point=k=>({x:k%w,y:Math.floor(k/w)});
  const points=ends.map(g=>({x:g.reduce((s,k)=>s+point(k).x,0)/g.length,y:g.reduce((s,k)=>s+point(k).y,0)/g.length}));
  const at=i=>{
    if(!clusters.has(i)){clusters.set(i,points.length);points.push(point(i));}
    return clusters.get(i);
  };
  return {points,at,traces,point,branch:i=>links.get(i).length>=3};
}
function simplify(net,stroke){
  const {points,at,traces,point}=net,lines=[];
  const eps=Math.max(1.65,stroke*.83);
  const cut=(path,first,last,depth)=>{
    if(depth>28||lines.length>480)fail('heavy');
    const a=point(path[first]),b=point(path[last]),span=dist(a,b);
    let split=-1,worst=eps;
    for(let i=first+1;i<last;i++){
      const p=point(path[i]);
      const e=span?Math.abs((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x))/span:dist(a,p);
      if(e>worst){worst=e;split=i;}
    }
    if(split<0){
      if(path[first]!==path[last])lines.push([at(path[first]),at(path[last])]);
      else fail('detached');
    }else{
      cut(path,first,split,depth+1);cut(path,split,last,depth+1);
    }
  };
  for(let path of traces){
    if(path.length<3)fail('detached');
    // A closed walk may start at a genuine substituent junction. Moving
    // its origin can detach that branch during line simplification.
    if(path[0]===path.at(-1)&&!net.branch(path[0])){
      // Choose a genuine corner, not the first pixel of a horizontal edge.
      const a=point(path[0]);
      let j=0,far=0;
      for(let i=1;i<path.length;i++){
        const s=dist(a,point(path[i]));
        if(s>far){j=i;far=s;}
      }
      path=path.slice(j,-1).concat(path.slice(0,j+1));
    }
    cut(path,0,path.length-1,0);
  }
  return {points,lines};
}
// Raster joins sometimes leave a small chamfer instead of a single
// corner. Intersect its flanking centre lines, keeping real junctions intact.
function corners(points,lines){
  const other=(edge,i)=>edge[0]===i?edge[1]:edge[0];
  for(let pass=0;pass<lines.length;pass++){
    const adj=points.map(()=>[]);
    for(const line of lines)for(const i of line)adj[i].push(line);
    let change=false;
    for(const edge of lines){
      const [i,j]=edge;
      if(adj[i].length!==2||adj[j].length!==2)continue;
      const before=adj[i].find(e=>e!==edge),after=adj[j].find(e=>e!==edge);
      if(!before||!after||before===after)continue;
      const a=points[other(before,i)],b=points[i],c=points[j],d=points[other(after,j)];
      const short=dist(b,c);
      if(!short||short>.55*Math.min(dist(a,b),dist(c,d))||a===d)continue;
      const ux=b.x-a.x,uy=b.y-a.y,vx=d.x-c.x,vy=d.y-c.y;
      const det=ux*vy-uy*vx;
      if(Math.abs(det)<.28*dist(a,b)*dist(c,d)||ux*vx+uy*vy<-.45*dist(a,b)*dist(c,d))continue;
      const scale=((c.x-a.x)*vy-(c.y-a.y)*vx)/det;
      const corner={x:a.x+ux*scale,y:a.y+uy*scale};
      if(dist(corner,b)>short*1.3||dist(corner,c)>short*1.3)continue;
      points[i]=corner;
      after[after.indexOf(j)]=i;
      lines.splice(lines.indexOf(edge),1);
      change=true;break;
    }
    if(!change)break;
  }
}
// In an alkyne the spine and its single bonds are collinear. Only
// infer extra vertices for two opposing rails with matching extent and
// a common bond spacing. A plain long line is never split on its own.
function splitTripleSpines(points,lines){
  if(lines.length<3||lines.length>260)return;
  const degree=Array(points.length).fill(0);
  const spans=lines.map(([a,b])=>{
    degree[a]++;degree[b]++;
    return dist(points[a],points[b]);
  });
  const rails=lines.filter(([a,b])=>degree[a]===1&&degree[b]===1);
  if(rails.length<2)return;
  for(let i=lines.length-1;i>=0;i--){
    const [a,b]=lines[i],p=points[a],q=points[b],length=spans[i];
    const ux=(q.x-p.x)/length,uy=(q.y-p.y)/length;
    const along=r=>(r.x-p.x)*ux+(r.y-p.y)*uy;
    const across=r=>(r.y-p.y)*ux-(r.x-p.x)*uy;
    const tracks=[];
    for(const [c,d] of rails){
      const u=points[c],v=points[d],width=dist(u,v);
      const units=Math.round(length/width);
      if(units<2||units>6||Math.abs(length/width-units)>.24)continue;
      const step=length/units,middle=(along(u)+along(v))/(2*step),gap=(across(u)+across(v))/(2*step);
      if(Math.abs(across(u)-across(v))>.11*step||Math.abs(gap)<.08||Math.abs(gap)>.27||
         middle<.3||middle>units-.3||Math.abs(middle%1-.5)>.13)continue;
      tracks.push({units,middle,gap});
    }
    const counts=new Set();
    for(const t of tracks)if(tracks.some(s=>s.units===t.units&&s.gap*t.gap<0&&
      Math.abs(s.gap+t.gap)<.075&&Math.abs(s.middle-t.middle)<.11))counts.add(t.units);
    if(counts.size>1)fail('parallel');
    if(!counts.size)continue;
    const [n]=counts,segments=[];
    let from=a;
    for(let j=1;j<n;j++){
      const next=points.length;
      points.push({x:p.x+(q.x-p.x)*j/n,y:p.y+(q.y-p.y)*j/n});
      segments.push([from,next]);from=next;
    }
    segments.push([from,b]);
    lines.splice(i,1,...segments);
  }
}
function assemble(points,lines,stroke){
  corners(points,lines);
  splitTripleSpines(points,lines);
  const degree=Array(points.length).fill(0);
  for(const [a,b] of lines){degree[a]++;degree[b]++;}
  const edges=lines.map(([a,b])=>{
    const p=points[a],q=points[b],length=dist(p,q);
    return {a,b,p,q,length,ux:(q.x-p.x)/length,uy:(q.y-p.y)/length,order:1};
  });
  if(!edges.length||edges.length>260)fail('heavy');
  const detached=e=>degree[e.a]===1&&degree[e.b]===1;
  const sorted=edges.slice().sort((a,b)=>Number(detached(a))-Number(detached(b))||b.length-a.length);
  for(const e of sorted){
    if(e.drop)continue;
    for(const f of sorted){
      if(e===f||f.drop||!detached(f)||!e.length||!f.length||f.order>1)continue;
      const ratio=f.length/e.length;
      if(ratio<.52||ratio>1.15||Math.abs(e.ux*f.uy-e.uy*f.ux)>.13)continue;
      const proj=p=>(p.x-e.p.x)*e.ux+(p.y-e.p.y)*e.uy;
      const gap=p=>(p.x-e.p.x)*e.uy-(p.y-e.p.y)*e.ux;
      const sep=Math.abs(gap(f.p)+gap(f.q))/2;
      if(sep<Math.max(1.4,stroke*.8,e.length*.045)||sep>e.length*.30||
        Math.abs(proj(f.p)+proj(f.q)-e.length)>e.length*.32)continue;
      if(++e.order>3)fail('parallel');
      f.drop=true;
    }
  }
  const bonds=edges.filter(e=>!e.drop),length=median(bonds.map(e=>e.length));
  if(length<Math.max(8,stroke*3.5))fail('small');
  if(bonds.some(e=>e.a===e.b||e.length<length*.53||e.length>length*1.55))fail('irregular');
  const map=new Map(),atoms=[],used=new Set();
  const ensure=i=>{if(!map.has(i)){map.set(i,atoms.length);atoms.push({...points[i],index:i,neighbors:[],valence:0});}return map.get(i);};
  const connected=[];
  const joins=points.map(()=>new Set());
  for(const {a,b} of bonds){joins[a].add(b);joins[b].add(a);}
  for(const e of bonds){
    const a=ensure(e.a),b=ensure(e.b),key=Math.min(a,b)+','+Math.max(a,b);
    if(used.has(key))fail('irregular');used.add(key);
    for(const [i,j] of [[a,b],[b,a]]){
      const p=atoms[i],q=atoms[j];
      p.valence+=e.order;
      if(p.valence>4)fail('irregular');
      for(const k of p.neighbors){
        const r=atoms[k];
        const limit=joins[q.index].has(r.index) ? .68 : .48;
        if(((r.x-p.x)*(q.x-p.x)+(r.y-p.y)*(q.y-p.y))>dist(p,q)*dist(p,r)*limit)fail('irregular');
      }
      p.neighbors.push(j);
    }
    connected.push([a,b,e.order]);
  }
  const reach=new Set([0]);
  for(const i of reach)for(const j of atoms[i].neighbors)reach.add(j);
  if(reach.size!==atoms.length)fail('detached');
  if(atoms.length<3||atoms.length>180)fail('small');
  for(let i=0;i<atoms.length;i++)for(let j=i+1;j<atoms.length;j++)
    if(dist(atoms[i],atoms[j])<length*.4)fail('irregular');
  return {points:atoms.map(({x,y})=>[x,y]),bonds:connected,length,stroke};
}
// A filled wedge sometimes thins to the same centre line as a single
// bond. Compare ink per unit length at either end, including grey edge
// pixels. Do not transfer a taper as an ordinary, achiral bond.
function checkStrokeWidths(graph,width,height,rgba){
  const weights=[];
  for(const [i,j,order] of graph.bonds){
    if(order!==1)continue;
    const [x,y]=graph.points[i],[u,v]=graph.points[j],len=Math.hypot(u-x,v-y);
    const dx=(u-x)/len,dy=(v-y)/len;
    const margin=Math.max(2.5,Math.min(graph.stroke*2.3,len*.14));
    const x0=Math.max(0,Math.floor(Math.min(x,u)-margin)),x1=Math.min(width-1,Math.ceil(Math.max(x,u)+margin));
    const y0=Math.max(0,Math.floor(Math.min(y,v)-margin)),y1=Math.min(height-1,Math.ceil(Math.max(y,v)+margin));
    let first=0,last=0;
    for(let r=y0;r<=y1;r++)for(let c=x0;c<=x1;c++){
      const along=((c-x)*dx+(r-y)*dy)/len;
      if(along<.17||along>.83||(along>.39&&along<.61)||Math.abs((c-x)*dy-(r-y)*dx)>margin)continue;
      const k=4*(c+r*width),gray=.299*rgba[k]+.587*rgba[k+1]+.114*rgba[k+2];
      const weight=(255-gray)*rgba[k+3]/65025;
      if(along<.5)first+=weight;else last+=weight;
    }
    first/=.22*len;last/=.22*len;
    if(Math.abs(first-last)>Math.max(.65,.55*Math.min(first,last)))fail('taper');
    weights.push((first+last)/2);
  }
  if(weights.length>=3){
    const typical=median(weights);
    if(weights.some(n=>n>typical*1.55+.15))fail('taper');
  }
}
function traceLines(width,height,rgba,threshold){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<10||height<10||width*height>1600000||
     rgba.length!==width*height*4||threshold<40||threshold>225)fail('size');
  const w=width+4,ink=new Uint8Array(w*(height+4));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=4*(x+y*width);
    const grey=(rgba[i]*.299+rgba[i+1]*.587+rgba[i+2]*.114);
    if((255-grey)*rgba[i+3]/255>255-threshold){
      if(!x||!y||x===width-1||y===height-1)fail('clipped');
      ink[(y+2)*w+x+2]=1;
    }
  }
  const {pixels,stroke}=thin(ink,w);
  const graph=network(ink,w,pixels,stroke),{points,lines}=simplify(graph,stroke);
  return {points,lines,stroke};
}
export function labelStrokes(width,height,rgba,threshold){
  const {points,lines,stroke}=traceLines(width,height,rgba,threshold);
  corners(points,lines);
  splitTripleSpines(points,lines);
  return {points:points.map(p=>[p.x-2,p.y-2]),lines,stroke};
}
export function traceBonds(width,height,rgba,threshold=165){
  const {points,lines,stroke}=traceLines(width,height,rgba,threshold);
  const result=assemble(points,lines,stroke);
  result.points=result.points.map(([x,y])=>[x-2,y-2]);
  checkInk(result,width,height,rgba,threshold);
  return result;
}
export function checkInk(result,width,height,rgba,threshold){
  const {stroke}=result;
  // Reject broad tapers, blobs and glyphs that a centreline cannot describe.
  const sampled=[];
  for(const [i,j] of result.bonds){
    const [x,y]=result.points[i],[u,v]=result.points[j],l=Math.hypot(u-x,v-y);
    for(const ratio of [.24,.43,.57,.76]){
      const cx=x+ratio*(u-x),cy=y+ratio*(v-y);
      let n=0;
      for(let s=-Math.ceil(stroke*1.65);s<=Math.ceil(stroke*1.65);s++){
        const ix=Math.round(cx+s*(v-y)/l),iy=Math.round(cy-s*(u-x)/l);
        if(ix<0||iy<0||ix>=width||iy>=height)continue;
        const k=4*(ix+iy*width),g=(rgba[k]*.299+rgba[k+1]*.587+rgba[k+2]*.114);
        if((255-g)*rgba[k+3]/255>255-threshold)n++;
      }
      sampled.push(n);
    }
  }
  const typical=median(sampled);
  if(typical<1||sampled.some(n=>n>typical*2.1+1||!n)||stroke>typical*1.85+1)fail('heavy');
  checkStrokeWidths(result,width,height,rgba);
}
