// Ticks that fall inside the measured range. Axis formatting is entirely
// separate from the raw data, fitted model and exported numeric tables.
export function ticks(lo,hi,target=5){
  const span=hi-lo;
  if(!(span>0&&Number.isFinite(span)))return [];
  const unit=10**Math.floor(Math.log10(span/target));
  if(!(unit>0)||Math.abs(lo/unit)>1e14)return [lo,hi];
  const raw=span/(unit*target);
  const factor=[1,2,2.5,5,10].reduce((a,b)=>Math.abs(b-raw)<Math.abs(a-raw)?b:a);
  const step=unit*factor,start=Math.ceil(lo/step-1e-10);
  const values=[];
  for(let i=0;i<20;i++){
    const value=Number(((i+start)*step).toPrecision(14));
    if(value>hi+span*1e-10)break;
    if(value>=lo-span*1e-10&&value!==values.at(-1))values.push(value);
  }
  return values.length>=2?values:[lo,hi];
}

let ctx;
export function labelWidth(s){
  if(!ctx&&typeof document!=='undefined'){
    ctx=document.createElement('canvas').getContext('2d');
    if(ctx)ctx.font='12px Arial, sans-serif';
  }
  return ctx?ctx.measureText(String(s)).width:7*String(s).length;
}

export function plotName(s,width){
  if(labelWidth(s)<=width)return s;
  // Keep both the sample code and the filename suffix when the legend is narrow.
  const chars=Array.from(s);
  let lo=0,hi=chars.length;
  const middle=n=>chars.slice(0,Math.ceil(n*.55)).join('')+'…'+chars.slice(chars.length-Math.floor(n*.45)).join('');
  while(hi-lo>1){
    const m=Math.floor((lo+hi)/2);
    if(labelWidth(middle(m))<=width)lo=m;else hi=m;
  }
  return middle(lo);
}

export function axisLabel(v,space){
  const plain=String(v);
  if(labelWidth(plain)<=space)return plain;
  for(let n=4;n>=0;n--){
    const sci=v.toExponential(n).replace('e+','e');
    if(labelWidth(sci)<=space)return sci;
  }
  return plain;
}
