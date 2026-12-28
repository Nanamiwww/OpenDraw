// Presentation only. Do not feed display strings back into calculations,
// change the original input, or round the numeric columns in exported TSV.
const bound=(n,a,b)=>Math.min(Math.max(a,n),b);
const order=n=>n===0?0:Math.floor(Math.log10(Math.abs(n))+1e-13);
export function decimals(value,places=2){
  if(!Number.isFinite(value))return '—';
  const p=bound(places,-17,16);
  if(Math.abs(value)>=1e16||value!==0&&Math.abs(value)<1e-15)return compact(value,3);
  const [m,e]=value.toExponential().split('e');
  const scaled=Number(m+'e'+(Number(e)+p));
  if(Math.abs(scaled)>=1e15)return value.toFixed(Math.max(p,0));
  const r=Number(String(Math.round(Math.abs(scaled)))+'e'+(-p))*(value<0?-1:1);
  return r.toFixed(Math.max(p,0));
}

export function compact(value,digits=4){
  if(!Number.isFinite(value))return '—';
  if(!value)return '0';
  const repr=value.toPrecision(digits),n=Number(repr);
  if(!Number.isFinite(n))return repr.replace('e+','e');
  return Math.abs(n)>=1e6||Math.abs(n)<.0001?n.toExponential().replace('e+','e'):String(n);
}

// Keep a small, resolved splitting distinct from an exactly degenerate
// pair. Below numerical noise, avoid presenting a sign as a prediction.
export function quantumNumber(value,places=3){
  if(!Number.isFinite(value))return '—';
  if(value&&Math.abs(value)<1e-10)return '≈0';
  const printed=decimals(value,places);
  return displayNumber(value&&Number(printed)===0?compact(value,2):printed);
}

// Apply only to the final, visible numeric token. Keep the precision chosen by
// the caller, including measured trailing zeroes, and never rewrite units,
// user-entered names, saved data or spreadsheet-compatible numeric cells.
export function displayNumber(value){
  const text=String(value);
  const m=/^([<>]?)([+-]?)(\d+(?:\.\d+)?)(?:[eE]([+-]?\d+))?$/.exec(text);
  if(!m)return text;
  const prefix=m[1]+(m[2]==='-'?'−':m[2])+m[3];
  if(!m[4])return prefix;
  const exponent=m[4].replace(/^\+/,'').replace(/[-\d]/g,c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]);
  return prefix+' × 10'+exponent;
}

// Exact/monoisotopic masses remain available at six decimals when
// copying. A short summary should have the same format as calculated HRMS.
export const massDigits=Object.freeze({mw:2,mass:2,exact:4});
export function propertyValue(key,value,d){
  if(!Number.isFinite(value))return '';
  const n=Object.hasOwn(massDigits,key)?massDigits[key]:d;
  return decimals(value,n);
}
export function signedChange(v,places,epsilon=1e-10){
  if(!Number.isFinite(v))return '—';
  if(Math.abs(v)<epsilon)return decimals(0,places);
  // Mass differences subtract two floats. Avoid displaying 16.45499999999998
  // as 16.45 when the two tabulated masses differ by exactly 16.455.
  const s=decimals(Number(v.toPrecision(13)),places);
  return (v>0?'+':'')+(Number(s)===0?compact(v,2):s);
}
// These two labels are the only in-range inequalities written by
// percentage(). They preserve links without rounding to 0% or 100%.
export const boundedYieldLabel=s=>s==='<0.1%'||s==='>99.9%';
export function percentage(value){
  if(!Number.isFinite(value))return '—';
  if(Math.abs(value-100)<=1e-8)return '100.0';
  if(value>0&&value<.05)return '<0.1';
  if(value>100&&value<100.05)return '>100.0';
  if(value<100&&value>=99.95)return '>99.9';
  return decimals(value,1);
}

// Estimated coefficient and model standard error in the same units.
// Align their final reported place. Suppress residual solver noise.
export function withError(value,se,digits=4){
  if(!(se>0&&Number.isFinite(se)&&Number.isFinite(value)))return [compact(value,digits),'—'];
  const shift=order(se);
  const places=(se/10**shift<3?1:0)-shift;
  const cap=Math.max(0,digits-1-order(value));
  if(order(value)<-3||order(value)>5)return [compact(value,digits),compact(se,2)];
  // The extra digit for an SE starting with 1 or 2 can exceed the
  // display budget even when the SE is *larger* than the last place.
  const unit=Number('1e-'+cap);
  if(se<unit)return [decimals(value,cap),'<'+decimals(unit,cap)];
  const p=Math.min(places,cap);
  return [decimals(value,p),decimals(se,p)];
}

// Do not let a rounded score imply an exact match or no overlap.
export function similarity(value,places=3){
  if(!Number.isFinite(value)||value<0||value>1)return '—';
  const s=decimals(value,places),unit=10**(-places);
  if(value>0&&Number(s)===0)return '<'+decimals(unit,places);
  if(value<1&&Number(s)===1)return '>'+decimals(1-unit,places);
  return s;
}
export function goodness(value,residual=0,places=4){
  if(!Number.isFinite(value))return '—';
  // 1 - SSE/SST may itself be exactly 1 in double precision even
  // though a fit has positive residual error. Keep the distinction.
  const limit=1-10**(-places);
  if(value<=1&&value>limit&&(value<1||residual>0))return '>'+decimals(limit,places);
  return value< -100||value!==0&&Math.abs(value)<.5*10**(-places)?compact(value,3):decimals(value,places);
}

// An optical record may contain manually typed decimal commas,
// scientific notation or a peak taken from the original wavelength grid.
// Keep the input verbatim. For a difference use the coarser final place.
export function wavelengthDifference(value,a,b){
  if(!Number.isFinite(value))return '—';
  const places=v=>{
    const [num,e]=String(v).trim().toLowerCase().split('e');
    return (num.split(/[.,]/)[1]||'').length-Number(e||0);
  };
  const pa=places(a),pb=places(b),p=bound(Math.min(pa,pb),0,2);
  // Recover the original grid before changing the last reported place.
  // For example, 400.015 - 400.000 is just below 0.015 in binary.
  const fine=Math.max(pa,pb,p);
  return interval(fine<=12?Number(decimals(value,fine)):value,p);
}
export function interval(value,p=0){
  if(!Number.isFinite(value))return '—';
  const s=decimals(Number(value.toPrecision(13)),p);
  return value!==0&&Number(s)===0?(value>0?'<':'>−')+decimals(10**(-p),p):s;
}

// Match a sampled maximum to its neighbouring wavelength grid. A
// fractional starting wavelength is informative even with integer steps.
// Use original samples, including the neighbours outside a cropped
// interval. Without a distinct peak use the grid near the centroid.
export function wavelengthScale(xy,peak,centroid=null){
  const ref=peak??centroid;
  let i=0,distance=Infinity;
  if(Number.isFinite(ref))for(let j=0;j<xy.length;j+=2){
    const d=Math.abs(xy[j]-ref);
    if(d<distance||d===distance&&xy[j]<xy[i]){distance=d;i=j;}
    if(!d)break;
  }
  const grid=[xy[i-2],xy[i],xy[i+2]].filter(Number.isFinite);
  let p=0;
  while(p<4&&grid.some(x=>Math.abs(x*10**p-Math.round(x*10**p))>1e-6))p++;
  const step=grid.length<2?1:Math.max(...grid.slice(1).map((x,j)=>Math.abs(x-grid[j])));
  // Subtracting adjacent decimal wavelengths may put 0.01 just below
  // its own power of ten. Normalise the interval, never the source data.
  const derived=bound(-order(Number(step.toPrecision(9)))+1,0,4);
  return {peak:decimals(peak,p),derived};
}

// Typeset only fixed scientific labels. Accessible names, TSV headers and
// editable text keep their original searchable and machine-readable spelling.
export function scientificLabel(h,label){
  if(typeof label!=='string')return label;
  const m=/^(λ(?:abs|em|min|max|ex|c)|Φref|τ[AI]|KSV|kq|Rf)(?=\s|$)/.exec(label);
  if(!m)return label;
  return h('span',{class:'scientific-symbol'},m[0][0],h('sub',{},m[0].slice(1)),label.slice(m[0].length));
}
