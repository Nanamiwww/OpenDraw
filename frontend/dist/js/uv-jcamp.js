// Optical, continuous, wavelength-resolved blocks only. A peak list is
// not a curve. Check counts, axes and redundant ordinates before returning
// any member of a linked file. JCAMP-DX 4.24 / 5.01, IUPAC section 5.
import {tr} from './locale-core.js';
import {axisDeclaration,nanoMolarAxis} from './research-values.js';

const fail=()=>{throw Error(tr('请核对 JCAMP-DX 的波长单位、点数和数据块。'));};
function rowError(line) {
  const e=Error(tr('请核对 JCAMP-DX 第 {0} 行的数值、采样位置和检查点。',line));
  e.line=line;
  return e;
}
// Resolution in encoded units, before XFACTOR or YFACTOR. A decimal
// intensity is not quantized to the nearest integer code.
function resolution(token){
  const [digits,exponent='0']=token.split(/[Ee]/);
  const places=digits.includes('.')?digits.length-1-digits.indexOf('.'):0;
  return Math.min(1,10**(Number(exponent)-places));
}
function close(a,b,f,unit,anchor=false){
  if(!Number.isFinite(a)||!Number.isFinite(b))return false;
  const difference=Math.abs(a-b),step=f*unit;
  // Keep legacy header rounding for sub-unit scale factors. Only an
  // interior X anchor can include independent rounding of both endpoints.
  const quantized=f<1?(anchor?(step+f)/2:step/2):0;
  const rounding=Math.min(Math.max(1e-8,Math.abs(b)*1e-7),step/8);
  const arithmetic=8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
  return difference<=Math.max(rounding,quantized+arithmetic);
}
function sameCheckpoint(next,previous,precision){
  if(next===previous)return true;
  if(!precision||Number.isSafeInteger(next)&&Number.isSafeInteger(previous))return false;
  // The bound includes each actual DIF/DUP addition, capped below one
  // quarter of the least encoded step. Never use endpoint tolerance here.
  return Math.abs(next-previous)<=Math.min(precision.unit/4,
    precision.error+Number.EPSILON*Math.abs(next));
}
const number=v=>{
  if(typeof v!=='string'||v.length>48||!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(v)||!Number.isFinite(+v))fail();
  return +v;
};
const lineDigits=/[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]\d+)?|[A-Za-z@%]\d*\.?\d*/y;
function unpack(line,capacity){
  let i=0,delta=false,unit=1,error=0,xUnit,firstUnit;
  const data=[];
  function add(n,d,step){
    if(data.length>capacity||d&&data.length<2)fail();
    const value=d?n+data.at(-1):n;
    if(!Number.isFinite(value)||Number.isInteger(value)&&!Number.isSafeInteger(value))fail();
    if(!data.length)xUnit=step;
    else if(data.length===1)firstUnit=step;
    unit=d?Math.min(unit,step):step;
    if(d)error+=Number.EPSILON*(Math.abs(value)+Math.abs(n));
    else error=Number.isInteger(value)?0:Number.EPSILON*Math.abs(value);
    data.push(value);
    delta=d;
  }
  let last,lastUnit;
  while(i<line.length){
    if(/[,\s;]/.test(line[i])){i++;continue;}
    lineDigits.lastIndex=i;
    const match=lineDigits.exec(line);
    if(!match||match[0].length>48)fail();
    const v=match[0],c=v[0],tail=v.slice(1);
    i=lineDigits.lastIndex;
    const dup='STUVWXYZs'.indexOf(c)+1;
    if(dup){
      const n=number(dup+tail);
      if(last===undefined||data.length<2||n<1||!Number.isInteger(n)||n>capacity+2-data.length)fail();
      for(let j=1;j<n;j++)add(last,delta,lastUnit);
      last=undefined;continue;
    }
    const encoded='@ABCDEFGHIabcdefghi%JKLMNOPQRjklmnopqr'.indexOf(c);
    const prefix=encoded%19,d=encoded>=19;
    const token=encoded<0?v:(prefix>9?'-'+(prefix-9):String(prefix))+tail;
    last=number(token);lastUnit=resolution(token);
    add(last,d,lastUnit);
  }
  if(data.length<2)fail();
  return {x:data[0],y:data.slice(1),delta,xUnit,firstUnit,precision:{unit,error}};
}
function decode(h,lines,max,location){
  if(nanoMolarAxis(h.XUNITS))fail();
  const xUnit=h.XUNITS?.replace(/[()[\]\s_.-]/g,'').toLowerCase();
  if(!/^(?:wavelength)?(?:nm|nanomet(?:er|re)s?)$/.test(xUnit))fail();
  if(!h.JCAMPDX||!h.YUNITS||!/^(?:uv|vis|ultra.?violet|optical|emission|fluorescen|lumin|absorption)/i.test(h.DATATYPE))fail();
  const count=number(h.NPOINTS);
  if(!(count>=2&&count<=max&&Number.isInteger(count)))fail();
  const x0=number(h.FIRSTX),xn=number(h.LASTX);
  const dx=(xn-x0)/(count-1),xf=number(h.XFACTOR??'1'),yf=number(h.YFACTOR??'1');
  if(!dx||!Number.isFinite(dx)||xf<=0||yf<=0)fail();
  const format=(h.XYPOINTS??h.XYDATA)?.replace(/\s/g,'').toUpperCase();
  const xy=[];
  let firstX=1,lastX=1,firstY=1,lastY=1;
  if(format==='(XY..XY)'){
    for(const {line,at} of lines){
      location.at=at;
      const fields=line.trim().split(/[\s,;]+/);
      if(fields.length%2||xy.length+fields.length>count*2)fail();
      if(!xy.length){firstX=resolution(fields[0]);firstY=resolution(fields[1]);}
      lastX=resolution(fields.at(-2));lastY=resolution(fields.at(-1));
      for(let i=0;i<fields.length;i+=2)xy.push(number(fields[i])*xf,number(fields[i+1])*yf);
    }
  }else if(format==='(X++(Y..Y))'&&!h.XYPOINTS){
    if(h.DELTAX!=null&&Math.abs(number(h.DELTAX)-dx)>Math.max(1e-7,Math.abs(dx)*.00001))fail();
    let checkpoint=false,previous=null,previousPrecision;
    for(const {line,at} of lines){
      location.at=at;
      // AFFN exponents without an explicit sign must not be confused
      // with a squeezed positive first digit in ASDF.
      let parsed=/[a-df-z@%]|[Ee](?![+-])/i.test(line)&&!/^[-+.\dEe,;\s]+$/.test(line)?
        unpack(line,count):null;
      if(!parsed){
        const f=line.split(/[\s,;]+/);
        if(f.length<2||f.slice(1).some(v=>!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(v))){
          parsed=unpack(line,count);
        }else parsed={x:number(f[0]),y:f.slice(1).map(number),delta:false,xUnit:resolution(f[0]),
          firstUnit:resolution(f[1]),precision:{unit:resolution(f.at(-1)),error:0}};
      }
      const {x:xs,y:ys,delta,precision}=parsed;
      if(!xy.length)firstY=parsed.firstUnit;
      const start=xy.length/2-Number(checkpoint);
      const expected=x0+start*dx;
      // Both endpoints and each row's x anchor may be quantized independently.
      if(!close(xs*xf,expected,xf,parsed.xUnit,start>0&&start<count-1)||
        Math.abs(xs*xf-expected)>Math.abs(dx)*.46)fail();
      if(checkpoint){
        if(!sameCheckpoint(ys[0],previous,previousPrecision))fail();
        ys.shift();
        if(!ys.length&&xy.length!==count*2)fail();
      }
      for(const y of ys){
        if(xy.length>=count*2)fail();
        xy.push(x0+dx*(xy.length/2),y*yf);previous=y;
      }
      if(ys.length){lastY=precision.unit;previousPrecision=precision;}
      checkpoint=delta;
    }
    if(checkpoint)fail();
  }else fail();
  if(xy.length!==count*2||!close(xy.at(-2),xn,xf,lastX)||
     h.LASTY!=null&&!close(xy.at(-1),number(h.LASTY),yf,lastY))fail();
  location.at=lines[0].at;
  if(!close(xy[0],x0,xf,firstX)||h.FIRSTY!=null&&!close(xy[1],number(h.FIRSTY),yf,firstY))fail();
  return {xy,axis:h.YUNITS,type:h.DATATYPE};
}

// ChemSpectra can append a copy of the original XY pairs after its two
// peak lists, before the outer END. This is not another spectrum. Support
// only the observed single UV/Vis absorbance profile and verify every pair.
function chemSpectraCopy(lines,from,source,xy){
  const n=xy.length/2;
  if(source.DATATYPE!=='UV/VIS SPECTRUM'||source.DATACLASS!=='XYDATA'||source.$CSCATEGORY!=='SPECTRUM'||
     number(source.JCAMPDX)!==5||
     source.XUNITS!=='NANOMETERS'||source.YUNITS!=='ABSORBANCE'||
     source.XYDATA?.replace(/\s/g,'')!=='(XY..XY)'||
     number(source.XFACTOR)!==1||number(source.YFACTOR)!==1)fail();
  const values={LASTX:xy.at(-2),MINX:Infinity,MAXX:-Infinity,MINY:Infinity,MAXY:-Infinity};
  for(let i=0;i<xy.length;i+=2){
    values.MINX=Math.min(values.MINX,xy[i]);values.MAXX=Math.max(values.MAXX,xy[i]);
    values.MINY=Math.min(values.MINY,xy[i+1]);values.MAXY=Math.max(values.MAXY,xy[i+1]);
  }
  if(number(source.FIRSTX)!==xy[0]||Object.entries(values).some(([k,v])=>number(source[k])!==v))fail();
  const required=new Set(['TITLE','JCAMPDX','XUNITS','YUNITS','NPOINTS',...Object.keys(values)]);
  let fields=0,offset=0,reading=false,ended=false;
  for(let i=from;i<lines.length;i++){
    const s=lines[i].trim();
    if(!s)continue;
    if(ended||s.length>2048)fail();
    if(reading){
      if(s==='##END='){ended=true;continue;}
      const pair=s.split(',');
      try{
        if(pair.length!==2||offset>=xy.length||number(pair[0].trim())!==xy[offset]||
           number(pair[1].trim())!==xy[offset+1])fail();
      }catch{throw rowError(i+1);}
      offset+=2;
      continue;
    }
    const m=/^###([\w$]+)=\s*(.*)$/.exec(s);
    if(!m||++fields>64)fail();
    const [,key,raw]=m;
    required.delete(key);
    if(key==='XYPOINTS'){
      if(raw!=='(XY..XY)'||required.size)fail();
      reading=true;
    }else if(key==='TITLE'||['$OBSERVEDINTEGRALS','$CSTHRESHOLD','$CSSOLVENTVALUE','$CSSOLVENTX'].includes(key)){
      continue;
    }else if(key==='$CSCATEGORY'){
      if(raw!=='SPECTRUM, EDIT_PEAK, AUTO_PEAK')fail();
    }else{
      const list=raw.split(',').map(v=>v.trim());
      if(key==='NPOINTS'){
        // Edited exports also retain the original peak counts between
        // the point counts of the current and original spectra.
        const a=list.map(number);
        if(![1,3,4].includes(a.length)||a[0]!==n||a.length===4&&a[3]!==n||
           a.some(v=>!Number.isInteger(v)||v<0||v>n))fail();
      }else if(key==='XUNITS'||key==='YUNITS'){
        if(list.some(v=>v!==source[key]))fail();
      }else{
        const expected=key==='JCAMPDX'?5:key==='BLOCKS'?1:Object.hasOwn(values,key)?values[key]:null;
        if(expected===null||list.some(v=>number(v)!==expected))fail();
      }
    }
  }
  if(!ended||offset!==xy.length)fail();
}

export function jcampTraces(lines){
  const traces=[];
  let current=null,outer=null,done=false,tables=0,blocks=0,total=0,source,peakProfile=true;
  for(const [index,raw] of lines.entries()){
    if(outer&&!current&&!done&&raw.trim()==='$$ === CHEMSPECTRA ORIGINAL METADATA ==='){
      if(traces.length!==1||tables!==2||!peakProfile||number(outer.meta.BLOCKS)!==1||number(outer.meta.JCAMPDX)!==5)fail();
      chemSpectraCopy(lines,index+1,source,traces[0].xy);
      done=true;break;
    }
    const line=raw.split('$$',1)[0].trim();
    if(!line)continue;
    if(done||line.length>131072)fail();
    if(!line.startsWith('##')){
      if(!current)fail();
      if(current.table&&!current.annotation){
        if(/^[,;]|[,;]\s*[,;]|[,;]$/.test(line))throw rowError(index+1);
        current.rows.push({line,at:index+1});
      }
      continue;
    }
    const eq=line.indexOf('='),k=line.slice(2,eq<0?line.length:eq).replace(/[\s_-]/g,'').toUpperCase();
    const value=eq<0?'':line.slice(eq+1).trim();
    if(k==='TITLE'){
      if(current){
        if(outer||current.meta.DATATYPE?.toUpperCase()!=='LINK'||current.table)fail();
        outer=current;
      }
      if(++blocks>256)fail();
      current={meta:Object.create(null),rows:[]};
    }
    if(!current&&k==='END'&&outer){done=true;continue;}
    if(!current||eq<0&&k!=='END')fail();
    if(k==='END'){
      const {meta:h,table,rows}=current;
      if(!table)fail();
      if(table==='PEAKTABLE'){
        peakProfile&&=h.DATATYPE==='UVVISPEAKTABLE'&&h.DATACLASS==='PEAKTABLE'&&
          h.$CSCATEGORY===(tables?'AUTO_PEAK':'EDIT_PEAK')&&
          String(rows.length)===h.NPOINTS;
        tables++;
      }
      else{
        if(traces.length>=64)fail();
        let entry;
        const location={};
        try{entry=decode(h,rows,Math.min(100000,400000-total),location);}
        catch(e){if(location.at)throw rowError(location.at);throw e;}
        entry.axes=[...(outer?.axes||[]),...(current.axes||[])];
        source=h;total+=entry.xy.length/2;traces.push(entry);
      }
      if(!outer)done=true;
      current=null;continue;
    }
    if(!current.table&&['MINX','MAXX','MINY','MAXY','$CSCATEGORY','DATACLASS'].includes(k)){
      // Additional cross-checks for the ChemSpectra profile only.
      current.meta[k]=Object.hasOwn(current.meta,k)?null:value;
    }
    if(['JCAMPDX','DATATYPE','BLOCKS','FIRSTX','LASTX','DELTAX','FIRSTY','LASTY','NPOINTS','XUNITS','YUNITS',
      'XFACTOR','YFACTOR','XYDATA','XYPOINTS','PEAKTABLE'].includes(k)){
      if(current.table||Object.hasOwn(current.meta,k))fail();
      current.meta[k]=value;
      if(['XYDATA','XYPOINTS','PEAKTABLE'].includes(k))current.table=k;
    }else if(!current.table&&axisDeclaration(line)){
      const fields=current.axes??=[];
      if(fields.length>=64||line.length>1024)fail();
      fields.push(line);
    }else if(current.table&&k.startsWith('$'))current.annotation=true;
    else if(current.table)fail();
  }
  if(!done||current||!traces.length)fail();
  if(outer&&(!outer.meta.JCAMPDX||![blocks,blocks-1,blocks-1-tables].includes(number(outer.meta.BLOCKS))))fail();
  return traces;
}
