// TrueType quadratic contours (OpenType 'glyf'). No font programs run.
// https://learn.microsoft.com/typography/opentype/spec/glyf
const invalid=()=>{throw Error('glyf');};
function decode(bytes){
  if(!bytes?.length)return {points:[],ends:[]};
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let at=10;
  const s16=()=>{at+=2;return v.getInt16(at-2);};
  const u16=()=>{at+=2;return v.getUint16(at-2);};
  const byte=()=>v.getUint8(at++);
  const n=v.getInt16(0);
  if(n<0){
    const parts=[];
    let more=true;
    while(more){
      const f=u16(),id=u16(),xy=!!(f&2),arg=(f&1)?(xy?s16:u16):(xy?()=>v.getInt8(at++):byte);
      const tx=arg(),ty=arg();
      const factor=()=>s16()/16384;
      let a=1,b=0,c=0,d=1;
      if(f&8)a=d=factor();
      else if(f&64){a=factor();d=factor();}
      else if(f&128){a=factor();b=factor();c=factor();d=factor();}
      parts.push({id,a,b,c,d,tx,ty,xy,scale:(f&0x1800)===0x800});
      if(parts.length>1024)invalid();
      more=!!(f&32);
    }
    return {parts};
  }
  if(!n)return {points:[],ends:[]};
  const ends=[];
  for(let i=0;i<n;i++){
    const end=u16();
    if(i&&end<=ends[i-1])invalid();
    ends.push(end);
  }
  const instructions=u16();at+=instructions;
  const count=ends[n-1]+1,flags=new Uint8Array(count);
  for(let i=0;i<count;){
    const f=byte(),times=(f&8)?byte()+1:1;
    if(i+times>count)invalid();
    flags.fill(f,i,i+times);i+=times;
  }
  const points=Array.from(flags,f=>({on:!!(f&1)}));
  for(const [key,short,same] of [['x',2,16],['y',4,32]]){
    let x=0;
    for(let i=0;i<count;i++){
      const f=flags[i];
      x+=(f&short)?(f&same?1:-1)*byte():(f&same)?0:s16();
      if(Math.abs(x)>131072)invalid();
      points[i][key]=x;
    }
  }
  return {points,ends};
}

// Read each range once, including dependencies outside the requested subset.
export async function glyphShapes(font,list){
  if(!(font.unitsPerEm>0)||!font.embeddable)invalid();
  let pending=new Set(list),budget=1800000;
  const raw=new Map(),cache=new Map();
  for(let depth=0;pending.size;depth++){
    if(depth>24||raw.size+pending.size>32768)invalid();
    const outlines=await font.outlines([...pending]),next=new Set();
    for(const g of pending){
      if(!g||g>=font.count)invalid();
      const shape=decode(outlines.get(g));
      if((budget-=shape.points?.length||0)<0)invalid();
      raw.set(g,shape);
      for(const part of shape.parts||[])if(!raw.has(part.id)&&!pending.has(part.id))next.add(part.id);
    }
    pending=next;
  }
  function get(id,depth=0){
    const s=raw.get(id);
    if(!s||depth>24)invalid();
    if(!s.parts)return s;
    if(cache.has(id))return cache.get(id);
    const points=[],ends=[];
    for(const part of s.parts){
      const sub=get(part.id,depth+1),offset=points.length;
      if((budget-=sub.points.length)<0||offset+sub.points.length>65536)invalid();
      const {a,b,c,d,tx,ty,xy,scale}=part;
      const mapped=sub.points.map(({x,y,on})=>({x:a*x+c*y,y:b*x+d*y,on}));
      let x=tx,y=ty;
      if(!xy){
        if(!points[tx]||!mapped[ty])invalid();
        x=points[tx].x-mapped[ty].x;y=points[tx].y-mapped[ty].y;
      }else if(scale){x=a*tx+c*ty;y=b*tx+d*ty;}
      for(const p of mapped){
        p.x+=x;p.y+=y;if(Math.abs(p.x)>131072||Math.abs(p.y)>131072)invalid();
        points.push(p);
      }
      for(const end of sub.ends)ends.push(end+offset);
    }
    const result={points,ends};cache.set(id,result);
    return result;
  }
  return get;
}

const halfway=(a,b)=>({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5});
// Consecutive off-curve points imply an on-curve midpoint, including across
// the closure of a contour. Preserve winding and Béziers for editable paths.
export function contourPath({points,ends},transform){
  const path=[];
  let start=0;
  for(const end of ends){
    const first=points[start],last=points[end];
    const origin=first.on?first:last.on?last:halfway(last,first);
    path.push(['M',...transform(origin)]);
    let prev=null;
    for(let i=start+Number(first.on);i<=end-Number(!first.on&&last.on);i++){
      const p=points[i];
      if(prev)path.push(['Q',...transform(prev),...transform(p.on?p:halfway(prev,p))]);
      else if(p.on)path.push(['L',...transform(p)]);
      prev=p.on?null:p;
    }
    if(prev)path.push(['Q',...transform(prev),...transform(origin)]);
    path.push(['Z']);start=end+1;
  }
  return path;
}
