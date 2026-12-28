// Original ordinates remain in the file's units. Use a finite vocabulary
// for notebook data rather than preserving free-form instrument headers.
const known=new Set(['AU','mAU','a.u.','RFU','counts','counts/s','counts/s/nm',
  'photons','photons/s','photons/s/nm','photons/nm','W','W/nm','mW','mW/nm',
  'μW','μW/nm','nW','nW/nm']);
export const validSignalUnit=u=>known.has(u);
// Inspect the declared signal, never the sample or filename. Preserve
// relative readings across text and native round trips using the existing
// a.u. type. A physical unit carried over from a pre-normalisation column
// must not turn the normalised spectrum into absolute photon flux.
export const normalizedSignal=s=>/(?:normali[sz]ed|[归歸]一化|正規化|정규화)/iu.test(s);
export const relativeSignal=s=>normalizedSignal(s)||/(?:relative|scaled|相[对對])/iu.test(s);
export function signalBasis(unit){
  if(!known.has(unit))return '';
  if(unit.startsWith('photons'))return 'photon';
  if(unit.includes('W'))return 'energy';
  return '';
}
const token=/(?:^|[(\[\s_:/-])([mμun]?W(?:\s*\/\s*nm)?|photons?(?:\s*\/\s*s)?(?:\s*\/\s*nm)?|counts?(?:\s*\/\s*s(?:\s*\/\s*nm)?)?|cps|rfu|m\.?\s*a\.?\s*u\.?|a\.?\s*u\.?|arb(?:itrary)?\.?\s*units?)\s*[\])]?\s*$/iu;
function canonical(raw){
  raw=raw.replace(/\s+/g,'');
  const v=raw.toLowerCase();
  // SI prefixes are case-sensitive. A time denominator alone (counts/s)
  // does not say what quantity the detector counts.
  if(raw.endsWith('/nM'))return null;
  let unit=raw.replace(/^uW/,'μW').replace(/\/N[Mm]$/,'/nm');
  if(/^photons?/.test(v))unit=v.replace(/^photons?/,'photons');
  if(/^counts?/.test(v))unit=v.replace(/^counts?/,'counts');
  if(v==='cps')unit='counts/s';
  if(v==='rfu')unit='RFU';
  if(v.replaceAll('.','')==='mau'&&raw[0]==='m')unit='mAU';
  if(/^a(?:rb|\.?u)/.test(v)&&raw!=='AU')unit='a.u.';
  return known.has(unit)?unit:null;
}
export function signalSuffix(label){
  const s=String(label??'').normalize('NFKC').trim();
  const match=token.exec(s),unit=match&&canonical(match[1]);
  return unit?{base:s.slice(0,match.index).trim(),unit}:{base:s,unit:''};
}
export function signalUnits(labels,kind){
  const found=new Set();
  for(const label of labels){
    const s=String(label??'').normalize('NFKC').trim();
    if(s.length>2048)return null;
    // A second unit cannot silently replace an earlier one. Check both
    // bracketed declarations and consecutive suffixes, including I/W/nm.
    const parts=[s,...Array.from(s.matchAll(/[(\[]([^()[\]]{1,80})[)\]]/gu),m=>m[1].trim())];
    for(let part of parts){
      for(let depth=0;part;depth++){
        const m=token.exec(part);
        if(!m)break;
        if(depth>8)return null;
        // In "Photon counts (counts/s)" the unqualified words are a
        // quantity name, not independent claims about the denominator.
        if(depth&&/^(?:photons?|counts?)$/i.test(m[1])&&!/^[([]/.test(m[0]))break;
        const unit=canonical(m[1]);
        if(!unit)return null;
        found.add(unit);
        part=part.slice(0,m.index).trim();
      }
    }
  }
  if(!found.size)return {};
  // A.U. on an emitted-light trace is not an absorbance declaration.
  if(kind!=='abs'&&found.delete('AU'))found.add('a.u.');
  const [signalUnit]=found;
  if(found.size!==1||['em','time','qy'].includes(kind)&&signalUnit==='mAU'||kind==='abs'&&signalBasis(signalUnit))return null;
  if(kind!=='time'&&kind!=='qy'&&kind!=='abs'&&labels.some(relativeSignal)&&signalBasis(signalUnit))return {signalUnit:'a.u.'};
  return {signalUnit};
}
export function analysisUnit(s){
  return s.kind==='abs'&&s.signalUnit==='mAU'?'AU':s.signalUnit||'';
}
export const signalDivisor=s=>s.kind==='abs'&&s.signalUnit==='mAU'?1000:1;
export function analysisXY(s){
  const d=signalDivisor(s);
  return d===1?s.xy:s.xy.map((v,i)=>i%2?v/d:v);
}
export function sameCurve(a,b){
  if(a.xy.length!==b.xy.length||analysisUnit(a)!==analysisUnit(b))return false;
  const da=signalDivisor(a),db=signalDivisor(b);
  return a.xy.every((x,i)=>{
    const y=b.xy[i];
    if(!(i%2)||da===db)return x===y;
    const u=x/da,v=y/db;
    // Only absorb binary rounding at the decimal conversion boundary.
    return u===v||Math.abs(u-v)<=2*Number.EPSILON*Math.max(Math.abs(u),Math.abs(v));
  });
}
