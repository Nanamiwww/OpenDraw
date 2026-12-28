// A display-only rendering of CIE 1931 xy. The measured x,y are never
// gamut mapped. Preserve the exact locus and point as editable SVG paths.
// Compute the background once per loaded observer, at publication scale.
import {svg,ink} from './research-ui.js';

const images=new WeakMap();
const limitX=.80,limitY=.90;

function plane(table,locus){
  if(images.has(table))return images.get(table);
  const canvas=document.createElement('canvas');
  const px=1600,w=canvas.width=limitX*px,h=canvas.height=limitY*px;
  const ctx=canvas.getContext('2d'),data=ctx.createImageData(w,h),bytes=data.data;
  const scale=32768,gamma=new Uint8ClampedArray(scale+1);
  for(let i=0;i<=scale;i++){
    const v=i/scale;
    gamma[i]=255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055);
  }
  for(let j=0;j<h;j++){
    const y=(h-j-.5)/px;
    for(let i=0,k=j*4*w;i<w;i++,k+=4){
      const x=(i+.5)/px,z=1-x-y;
      if(z<-.002)continue;
      // Linear XYZ (X+Y+Z=1) to sRGB. Clip unrepresentable negative
      // primaries. The full-intensity preview has no luminance axis.
      const r=3.24096994*x-1.53738318*y-.49861076*z;
      const g=-.96924364*x+1.8759675*y+.04155506*z;
      const b=.05563008*x-.20397696*y+1.05697151*z;
      const s=scale/Math.max(r,g,b);
      bytes[k]=gamma[Math.round(Math.max(0,r)*s)];
      bytes[k+1]=gamma[Math.round(Math.max(0,g)*s)];
      bytes[k+2]=gamma[Math.round(Math.max(0,b)*s)];
      bytes[k+3]=255;
    }
  }
  ctx.putImageData(data,0,0);
  ctx.globalCompositeOperation='destination-in';
  ctx.beginPath();
  for(const p of locus)ctx.lineTo(p.x*px,h-p.y*px);
  ctx.closePath();ctx.fill();
  const url=canvas.toDataURL('image/png');
  images.set(table,url);
  return url;
}

export function addChromaticity(root,cmf,plot,xy,large=false){
  const {x,y}=plot;
  const locus=cmf.map(([nm,X,Y,Z])=>({nm,x:X/(X+Y+Z),y:Y/(X+Y+Z)}));
  const px=x(limitX)-x(0),py=y(0)-y(limitY);
  // Embedded image, no external dependency or local path.
  const image=svg('image',{x:x(0),y:y(limitY),width:px,height:py,preserveAspectRatio:'none'});
  image.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',plane(cmf,locus));
  const edge=locus.map((p,i)=>(i?'L':'M')+x(p.x).toFixed(3)+' '+y(p.y).toFixed(3)).join('')+'Z';
  root.append(image,svg('path',{d:edge,fill:'none',stroke:'#233347','stroke-opacity':.37,'stroke-width':.65}));
  // Tick labels sit outside the locus. Keep minimum separation at the
  // blue and far-red ends where many wavelengths nearly coincide.
  const marks=large?[[450,-12,-1],[470,-11,-6],[480,-10,-5],[490,9,4],[500,10,4],[510,10,5],
    [520,-8,-9],[530,7,-9],[540,7,-9],[550,7,-9],[560,8,-8],[570,8,-8],
    [580,8,-8],[590,8,-8],[600,8,-8],[620,8,-8],[650,8,-6]]:
    [[460,-8,-3],[490,7,1],[510,7,2],[540,5,-5],[560,5,-5],[580,5,-5],[600,5,-5],[620,5,-3]];
  for(const [nm,dx,dy] of marks){
    const p=locus[nm-360],a=x(p.x),b=y(p.y);
    const inside=nm>=490&&nm<=510;
    const color=inside?'#2a4149':'#536273';
    root.append(svg('path',{d:'M'+a+' '+b+'l'+dx*.6+' '+dy*.65,stroke:color,'stroke-width':.8}));
    root.append(svg('text',{x:a+dx,y:b+dy+2,'font-size':large?11:9.5,fill:color,
      'text-anchor':dx<0?'end':'start'},String(nm)+(nm===540?' nm':'')));
  }
  const cx=x(xy[0]),cy=y(xy[1]),r=large?6.2:4.7;
  const mark=svg('g',{'data-chromaticity':'xy'});
  if(large){
    const d='M'+x(0)+' '+cy+'H'+cx+'V'+y(0);
    mark.append(svg('path',{d,fill:'none',stroke:'#fff','stroke-width':1.7,'stroke-opacity':.7}),
      svg('path',{d,fill:'none',stroke:ink,'stroke-width':.9,'stroke-dasharray':'3 3'}));
  }
  mark.append(svg('circle',{cx,cy,r:r+1.1,fill:'#fff',stroke:ink,'stroke-width':.8}),
    svg('circle',{cx,cy,r:r-1.1,fill:'#172336'}),
    svg('title',{},'x = '+xy[0].toFixed(3)+'   y = '+xy[1].toFixed(3)));
  root.append(mark);
}
