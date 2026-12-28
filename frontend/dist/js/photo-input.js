import {parseOptical,emissionData,intensityLabel} from './uv-file.js';
import {axisDeclaration,axisText,commentedAxis} from './research-values.js';
import {signalSuffix,signalUnits,normalizedSignal,relativeSignal} from './optical-units.js';

export function photoNumber(raw,optional=false){
  const s=String(raw??'').trim();
  if(!s&&optional)return undefined;
  if(!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(s))throw RangeError('number');
  const v=Number(s.replace(',','.'));
  if(!Number.isFinite(v)||Math.abs(v)>=1e30)throw RangeError('number');
  return v;
}
// Preserve case in SI prefixes. NFKC maps the micro sign to Greek mu.
const nativeUnits={'皮秒':'ps','纳秒':'ns','納秒':'ns','微秒':'µs','毫秒':'ms','秒':'s','纳摩尔升':'nM','微摩尔升':'µM','毫摩尔升':'mM'};
const compact=t=>axisText(t)
  .replace(/([fpnμum]?)mol\s*(?:\/\s*[lL]|[·⋅* ]\s*[lL]\s*\^?[-−]1)(?=\s*[)\]]?\s*$)/u,'$1M')
  .replace(/[\s/()[\]_\-]/g,'').replace(/[μu]([sM])$/,'µ$1')
  .replace(/(?:[皮纳納微毫]?秒|[纳微毫]摩尔升)$/u,u=>nativeUnits[u]);
function sameUnit(declared,unit){
  if(!declared||declared===unit)return true;
  if(!/^(?:ps|ns|µs|ms|s|M|mM|µM|nM)$/.test(declared))return false;
  throw Object.assign(new RangeError('pairs'),{declaredUnit:declared});
}
function heading(x,kind,unit){
  const a=compact(x).replace(/^conc\./iu,'Conc');
  if(kind==='time'){
    const m=/^(t|time|delay|delaytime|timedelay|decaytime|延[迟遲][时時][间間]|延[时時]|时间|時間|시간|zeit|temps|tiempo|tempo|время)(ps|ns|µs|ms|s)?$/iu.exec(a);
    return !!m&&sameUnit(m[2],unit);
  }
  if(kind==='sv'){
    const m=/^(?:Q|C|(?:(?:quencher|titrant)?conc\.?(?:entration)?)|quencher|(?:(?:[猝淬][灭滅][剂劑]|滴定[剂劑])(?:的)?)?[浓濃]度)(M|mM|µM|nM)?$/iu.exec(a);
    return !!m&&sameUnit(m[1],unit);
  }
  return /^(?:a|abs|absorbance|aex|吸光度)$/iu.test(a);
}
// Spectrometer exports may put a tab BETWEEN the quantity and
// its unit. Join only a recognised unit, and only in a candidate
// header. A unit must never be swallowed as the start of a Y label.
function joinUnit(raw){
  if(raw.length>2048)throw RangeError('pairs');
  const s=axisText(raw).replace(/"([^"]*)"/g,'$1');
  return s.replace(/^([^,;\t]{1,128})[,;\t] *([[(]? *(?:[fpnμum]?s|[pnμum]?M) *[\])]?)(?=[\s,;]|$)/u,'$1 $2');
}
// Keep the identity of an explicitly named detector. Unitless Y and S
// are placeholders; an intensity and a measured lifetime are not.
function signalClass(raw,kind){
  const name=compact(raw).toLowerCase().replace(/[\s.·]/g,'');
  if(/^(?:y\d*|s|signal|value|[信訊][号號]|detector(?:\d+|[a-z])?|au|arbunits?|arbitraryunits?)$/u.test(name))return '';
  if(/^(?:(?:emission|fluorescence|phosphorescence|luminescence|[荧螢]光|[发發]光|磷光|pl|fl)?(?:τ|tau|lifetime|decaytime|[寿壽]命|衰[减減][时時][间間]))(?:[fpnμµum]?s|[飞皮纳微毫飛納]?秒)?$/u.test(name))return 'τ';
  if(kind==='qy'&&/^(?:area|auc|integral|∫idλ|∫fdλ|(?:integrated|integral)(?:emission|fluorescence|luminescence|pl|intensity|signal)(?:intensity)?|(?:emission|fluorescence|luminescence|pl|intensity|signal)(?:integral|area)|(?:校正)?(?:[发發]光|[发發]射|[荧螢]光|光子)?[积積]分)(?:au|counts?)?$/u.test(name))return 'I';
  if(/^(?:irf|instrument(?:al)?response(?:function)?|[仪儀]器[响響][应應](?:函[数數])?)(?:irf|counts?s?|cps|signal|intensity|au)?$/u.test(name))return 'IRF';
  if(/^(?:i|f|i[tλ]|f[tλ]|rfu|countss|intensityau|photons?s?|光子[数數])$/u.test(name)||intensityLabel(raw))return 'I';
  return 'other';
}
function checkSignal(raw,kind,selected){
  const label=raw.trim();
  let type=signalClass(label,kind);
  // A wavelength integral may carry a detector unit of its own. Strip
  // only a known suffix from a complete integral label. A lifetime, IRF
  // or excitation signal cannot become a sample by adding a unit.
  if(type==='other'&&(kind==='qy'||kind==='time')){
    const {base,unit}=signalSuffix(label);
    if(base&&unit&&signalClass(base,kind)==='I')type='I';
  }
  const response=kind==='time'&&selected==='IRF';
  const expected=kind==='sv'?selected:'I';
  // A dedicated IRF trace may also use a plain counts/intensity
  // header. An explicitly named IRF is never a sample measurement.
  if(type==='IRF'&&response)return;
  if(!label||label.length>256||type==='other'||type==='IRF'||(type&&expected&&type!==expected))
    throw Object.assign(new RangeError('pairs'),{declaredSignal:label.slice(0,60),response});
}
function pairHeading(line,kind,unit,declare){
  const s=joinUnit(line);
  const sep=/[\t;]/.test(s)?/[\t;]/:s.includes(',')?',':null;
  const cols=s.split(sep||/\s+/,12).map(v=>v.trim());
  if(cols.length<2||sep&&cols.length!==2)return false;
  let i=cols.length-1;
  if(!sep&&i>=2&&/^[([（【]/u.test(cols[i]))i--;
  if(!sep&&i>=2&&/^(?:intensity|counts?|signal)$/i.test(cols[i])&&
     /^(?:relative|emission|fluorescence|pl|photon)$/i.test(cols[i-1]))i--;
  if(!sep&&i>=2&&/^(?:\d+|[A-Z])$/i.test(cols[i])&&/^detector$/i.test(cols[i-1]))i--;
  // A lone unit after the axis is not a Y column ("Time ps", "[Q] µM").
  const y=cols[i];
  const valid=heading(cols.slice(0,i).join(' '),kind,unit)&&/[\p{L}Φ]/u.test(y)&&
    (y==='S'||!/^(?:NaN|Inf(?:inity)?|[fpnµμum]?s|[pnµμum]?M|nm|eV|ppm|Hz)$/i.test(compact(y)))&&
    !/^(?:[[(]\s*)?(?:[fpnμum]?s|[pnμum]?M)(?:[\])\s]|$)/u.test(y);
  if(valid)declare(cols.slice(i).join(' '));
  return valid;
}

export function photoPairs(text,kind,unit='',signal=''){
  if(typeof text!=='string'||text.length>8*1024*1024)throw RangeError('pairs');
  if(kind==='em')return emissionData(parseOptical(text));
  const rows=[];
  let head=false,signalUnit='';
  function declare(label){
    checkSignal(label,kind,signal);
    if(kind!=='time'&&kind!=='qy')return;
    if(kind==='qy'&&normalizedSignal(label))throw RangeError('yieldNormalized');
    const stated=signalUnits([label],kind);
    if(!stated)throw RangeError('pairs');
    const u=stated.signalUnit;
    if(u&&signalUnit&&signalUnit!==u)throw RangeError('pairs');
    if(u)signalUnit=u;
    // Scaling a count series changes its Poisson likelihood and SE even
    // when all entries happen to be integers. The separately normalised
    // instrument response is not part of that observation likelihood.
    if(kind==='time'&&signal==='counts'&&(
      u&&!['counts','photons'].includes(u)||
      relativeSignal(label)||/(?:corrected|校正|修正|補正)/iu.test(label)))
      throw Object.assign(RangeError('countUnits'),{signalUnit:u});
  }
  for(const raw of text.replace(/^\ufeff/,'').split(/\r\n?|\n/)){
    const line=raw.trim();
    if(!line)continue;
    const comment=line.startsWith('#');
    const s=comment?line.replace(/^#+/,'').trim():line;
    if(!rows.length&&!/^[+\-.\d]/.test(s)){
      const field=axisDeclaration(s);
      if(field){
        if(field.role!=='x'){
          declare(field.value);
          continue;
        }
        if(!field.value||!unit)throw RangeError('pairs');
        const name=joinUnit(field.value),declared=compact(name);
        const bare=kind==='time'?/^(?:ps|ns|µs|ms|s)$/:/^(?:M|mM|µM|nM)$/;
        if(bare.test(declared)?sameUnit(declared,unit):heading(name,kind,unit))continue;
        throw RangeError('pairs');
      }
    }
    if(comment&&!commentedAxis(s))continue;
    if(!rows.length&&!/^[+\-.\d]/.test(s)){
      if(comment&&heading(joinUnit(s),kind,unit))continue;
      if(!head&&pairHeading(s,kind,unit,declare)){head=true;continue;}
    }
    if(comment&&!rows.length){
      const bare=axisDeclaration(s,true);
      if(bare&&bare.role==='y'){declare(bare.value);continue;}
    }
    if(comment)throw RangeError('pairs');
    const sep=/[\t;]/.test(s)?/[\t;]/:s.includes(',')?',':null;
    const cols=s.split(sep||/\s+/,3).map(v=>v.trim().replace(/^"([^"]*)"$/,'$1'));
    if(cols.length!==2||rows.length>=(kind==='time'?50000:10000))throw RangeError('pairs');
    rows.push(cols.map(v=>photoNumber(v)));
  }
  if(!rows.length)throw RangeError('pairs');
  if(signalUnit)Object.defineProperty(rows,'signalUnit',{value:signalUnit});
  return rows;
}
