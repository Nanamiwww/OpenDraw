import { tr } from './locale-core.js';
import {binomial} from './spin-system.js';

const real=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/;
// Scalar fields and whitespace-delimited coupling sets also accept a
// decimal comma. Read the delimiter of each XY row before normalizing it.
const number=v=>{
  const s=String(v).trim().replace(/^([+-]?\d*),(\d+)((?:e[+-]?\d+)?)$/i,'$1.$2$3');
  return real.test(s)?Number(s):NaN;
};
// Interpret units on the wavelength axis only. Counts/s and similar
// signal units on the second axis are common. Unknown horizontal axes
// must not silently acquire an nm label.
// Instrument headers often use NM for nanometres. Preserve an exact
// molarity suffix nM both here and in instrument-specific readers.
export function nanoMolarAxis(text){
  return typeof text==='string'&&text.normalize('NFKC').replace(/[\s_\[\](){}:/·.-]/g,'').endsWith('nM');
}
const waveUnit=/(?:nm|nanomet(?:er|re)s?|纳米|奈米|ナノメートル|나노미터|нм)$/u;
const waveKey=x=>x.normalize('NFKC').toLowerCase().replace(/[\s_\[\](){}:/·.-]/g,'');
function wavelengthHeader(x,y){
  if(nanoMolarAxis(x))return false;
  if(!y||/^(?:[+-]?(?:nan|infinity)|[+-]?∞)$/i.test(y)||x.length>180)return false;
  const key=waveKey(x),axis=key.replace(waveUnit,'');
  if(!axis)return !!key;
  return /^(?:x|xaxis|λ(?:ex|em|abs)?|lambda|wave(?:length)?|wl|wlen|wavel|波长|波長|파장|wellenlänge|longueurd['’]onde|longituddeonda|comprimentodeonda|длинаволны)$/u.test(axis);
}
// A whitespace-separated heading can contain an axis unit and a
// separate detector unit. Only group known compound detector labels.
// Otherwise a phrase such as "Wavelength cm-1 Intensity" could be split
// after "Wavelength", discarding the conflicting unit.
const nonWavelengthUnit=/(?:^|[\s/_(\[:])(?:ppm|[fpnμum]?s(?:ec(?:ond)?s?)?|min(?:ute)?s?|hrs?|hours?|[飞皮纳微毫奈飛納]?秒|分钟|分鐘|小时|小時|cm\s*\^?\s*[{(]?\s*[-−]\s*1[)}]?|1\s*\/\s*cm|[kmgt]?hz|[mk]?ev|[μu]m|ångström|å)(?:[\s)\]}]|$)/u;
const detectorLabel=/(?:^|[\s_.:-])(?:i|s|y|f|irf|spectrum|raman|od|a\.?u\.?|intensity|counts?(?:\/s)?|cps|signal|abs(?:orbance)?|em(?:ission)?|transmittance|amplitude|response|current|absorption|(?:photo)?luminescence|fluorescence|phosphorescence|pl|decay|detector[\s_-]*\d*|[\p{L}]*强度|[\p{L}]*強度|荧光|螢光|发光|發光|计数|計數|信号|訊號|吸光度|강도|intensit[äa]t|intensit[ée]|intensidad|intensidade|интенсивность)(?:\s*(?:\([^)]*\)|\[[^\]]*\]))?$/u;
function xyHeading(tokens,delimited){
  if(tokens.length<2||tokens.length>12)return false;
  let n=tokens.length-1;
  if(delimited&&n!==1)return false;
  if(!delimited){
    if(/^[([（【]/u.test(tokens[n]))n--;
    if(n>=2&&/^(?:intensity|counts?|signal|abs(?:orbance|orption)?|od|emission|fluorescence|transmittance|reflectance|irradiance|density)$/i.test(tokens[n])){
      const modifier=/^(?:relative|corrected|normalized|normalised|raw|scaled|baseline[-_]corrected|emission|fluorescence|(?:photo)?luminescence|phosphorescence|pl|em|abs|optical|spectral|photon)$/i;
      while(n>=2&&modifier.test(tokens[n-1]))n--;
    }
    if(n>=2&&/^\d+$/.test(tokens[n])&&/^detector$/i.test(tokens[n-1]))n--;
  }
  if(n<1)return false;
  const x=tokens.slice(0,n).join(' '),y=tokens[n];
  if(y!=='S'&&/^(?:[µμupcm]?m|nm|cm[-^⁻].*|[([（【].*|Å|eV|Hz|[fpnµμum]?s(?:ec(?:ond)?s?)?|ppm|1\/cm)$/iu.test(y))return false;
  return !Number.isFinite(number(x))&&!Number.isFinite(number(y))&&wavelengthHeader(x,y)?n:0;
}
// A separate axis caption is part of the table. Preserve prefix case
// (nM is not nm), even when NFKC normalizes full-width punctuation.
// Normalize field names only. Values retain SI case. Numbered channels
// and left/right axes carry the same constraints as their unnumbered peers.
function axisKey(text){
  return text.toLowerCase()
    .replace(/\s*[(\[]\s*(?:a\.?\s*u\.?|arb\.?\s*units?|arbitrary\s*units?|counts?|cps|rfu|%)\s*[\])]\s*$/u,'')
    .replace(/[\s_./()[\]#-]/g,'')
    .replace(/^(?:left|right|[左右])|(?:left|right|[左右])$/g,'')
    .replace(/\d{1,3}/g,'');
}
const axisName=/^(?:(x|y)(?:axis|[轴軸]|坐[标標]|座[标標])?|(?:axis|[轴軸])([xy])|(abscissa|horizontalaxis|[横橫](?:[轴軸]|[坐座][标標]))|(ordinate|verticalaxis|[纵縱](?:[轴軸]|[坐座][标標])))(?:mode|units?|label|title|name|quantity|data|value|column|col|channel|signal|type|caption|description|列|[单單]位|名[称稱]?|[标標][签籤]|[标標][题題]|[类類]型|[数數][据據]|信[号號]|通道)?$/u;
function axisRole(key){
  const m=axisName.exec(key);
  return m&&(m[1]||m[2]||(m[3]?'x':'y'));
}
const unitKey=/^(?:units?|[单單]位)$/u;
const quantityKey=/^(?:(?:quencher|titrant)?(?:conc(?:entration)?|q|c)|quencher|(?:[猝淬][灭滅][剂劑]|滴定[剂劑])(?:的)?[浓濃]度|[浓濃]度|time|t|delay|delaytime|decaytime|timedelay|[时時][间間]|延[迟遲][时時][间間]|延[时時])(?:axis|[轴軸]|[坐座][标標]|units?|[单單]位|scale)?$/u;
const methodKey=/^(?:signal(?:type|name|label|units?|channel)?|data(?:type|mode)|measurement|measuredquantity|type|technique|mode(?:unit>)?|(?:scan|measurement|spectrum|spectral)(?:mode|type)|(?:[检檢][测測])?[信訊][号號](?:[类類]型|名[称稱])?|(?:数据|數據|[检檢][测測]|[测測]量|[测測][试試]|[扫掃]描|光[谱譜])(?:[类類]型|模式|方式)|[测測]量量|模式)$/u;
const deviceKey=/^(?:spectrum|response(?:value)?|[响響][应應]值?|光[谱譜]|detector|[检檢探偵][测測]器|通道|channel|trace|scan)$/u;
// Descriptive captions often repeat the variable, e.g. "Quencher
// concentration [Q] (nM)". A measured number is not a unit declaration.
function quantityName(key){
  return quantityKey.test(key)||key==='cq'||
    /(?:concentration|[浓濃]度|quencher|[猝淬][灭滅][剂劑]|滴定[剂劑])(?:c|q|cq)?(?:units?|[单單]位|scale)?$/u.test(key)||
    /(?:time|[时時][间間])(?:units?|[单單]位)$/u.test(key);
}
function signalName(key){
  return methodKey.test(key)||/^(?!(?:sample|operator|notes?|comment|description|样品|备注|備註))\p{L}{1,36}(?:signal(?:type|name|label|units?|channel)?|[信訊][号號](?:[类類]型|名[称稱])?|通道[类類]型)$/u.test(key);
}
export function axisText(text){
  return text.normalize('NFKC').replace(/[【〔〖]/g,'[').replace(/[】〕〗]/g,']');
}
// Only a whole unit is metadata. Acquisition parameters such as
// "Time: 12:45" and "Stock concentration: 10 nM" are not axes.
// Concentrations in instrument exports can be spelled out as an amount
// per litre. Keep the slash or negative exponent until after validation.
// Mass fractions and unsupported prefixes must not inherit a selected unit.
const unitBody=String.raw`(?:[fpnμum]?s|[fpnμum]?M|nm|[飞皮纳微毫飛納]?秒|[纳奈]米|[纳微毫]摩[尔爾]?\/[升昇]|[fpnμumk]?(?:mol|g)\s*(?:\/\s*[mμu]?[lL]|[·⋅* ]\s*[mμu]?[lL]\s*\^?[-−]1)|%|ppm|ppb|[wv]\/[wv])`;
const unitAlone=new RegExp('^'+unitBody+'$','u');
const unitCaption=new RegExp(String.raw`^(.{0,100}?)[\s(:/_\[-]*(`+unitBody+String.raw`)[\s)\]]*$`,'u');
function standaloneAxis(s){
  const m=unitCaption.exec(s);
  if(!m)return null;
  const key=axisKey(m[1]),role=axisRole(key);
  if(!key||role==='x'||unitKey.test(key)||quantityName(key))return {role:'x',key:key||'units',value:m[2]};
  // A quantity can be attached to an axis caption, e.g. 横轴 浓度(nM).
  const parts=/^((?:[xX]\d*(?:[- ]?axis|[轴軸])?|[横橫](?:[轴軸]|[坐座][标標])))\s*(.+)$/iu.exec(m[1]);
  if(parts&&quantityName(axisKey(parts[2])))return {role:'x',key:axisKey(parts[1]),value:m[2]};
  // An unrecognised solute followed by an explicit bracketed molarity
  // must not silently inherit the menu unit. Leave sample notes alone.
  if(/(?:M|mol\b|摩[尔爾]?\/)/u.test(m[2])&&/[(\[/]\s*$/u.test(m[1])&&
     !/^(?:samples?|notes?|comment|operator|description|样品|备注|備註)/u.test(key))
    return {role:'x',key,value:m[2]};
  return null;
}
// Match a bare channel name only at its beginning. For example a line
// describing the sample, operator or integration time is not a signal.
const namedSignal=/^(?:(?:corrected|normalized|normalised|relative|raw|spectral|delayed|prompt|total|steady[- ]state|time[- ]resolved|baseline[- ]corrected)[ _-]+)*(?:(?:irf|a|abs|od\d*|pl|ple|plqy|qy|ex|em|fl|rfu|i|f|[τΦφ])(?=$|[ .([/_-])|(?:instrument(?:al)?[ _-]*response(?:[ _-]*function)?|absorbance|absorption|optical[ _-]*(?:density|rotation)|excitation|emission|fluorescen(?:ce|t)|phosphorescen(?:ce|t)|(?:photo|electro|chemi)?luminescen(?:ce|t)|anisotropy|polari[sz]ation|transmittance|transmission|reflectance|reflectivity|irradiance|radiance|quantum[ _-]*(?:yield|efficiency)|intensity[ _-]*ratio|lifetime|decay|raman)\b|%[tr]\b|[tr]%|(?:相[对對]|[归歸]一化|校正|修正|[延遅迟遲]+)?(?:[仪儀]器[响響][应應]|吸光度|吸[收収]|光[学學]密度|透[过過射]|反射|偏振|各向[异異]性|量子|激[发發]|[发發]射|[发發発]光|光致[发發]光|[荧螢蛍]光|磷光|[强強]度|[辐輻]照|[寿壽]命|拉曼|励起|형광|발광|흡광도))/iu;
export function axisDeclaration(raw,bare=false,metadata=false){
  if(raw.length>2048)return null;
  const s=axisText(raw).trim().replace(/^#+\s*/,'').replace(/"/g,'').trimEnd();
  // Some exporters leave an empty value after a complete axis caption.
  if(/[:=,;\t]$/u.test(s)){
    const inline=standaloneAxis(s.slice(0,-1).trimEnd());
    if(inline)return inline;
  }
  const pair=/^([^:=,;\t]{1,55})([:=,;\t])\s*(.*)$/u.exec(s);
  if(pair){
    const key=axisKey(pair[1]),value=pair[3].trim().replace(/:\s*$/u,'').trimEnd();
    const assigned=metadata||/^[:=]$/.test(pair[2]);
    // X,I and X<TAB>Intensity are table headings, not an X declaration.
    if(!assigned&&(/^(?:channel|通道)$/.test(key)||key==='x'&&/^x$/i.test(pair[1].trim())))return null;
    const role=axisRole(key);
    if(role)return {role,value,key};
    if(unitKey.test(key))return {role:'x',value,key};
    if(quantityName(key)){
      // A "unit" field may repeat the quantity ("Time unit: t/ns").
      // Keep it whole for the same label and unit checks as a table.
      if(assigned&&/(?:units?|[单單]位|scale)$/u.test(key)||
         unitAlone.test(value.replace(/[()[\]]/g,'').trim()))
        return {role:'x',value,key};
      return null;
    }
    if(deviceKey.test(key)&&namedSignal.test(value))return {role:'y',value,key};
    if(signalName(key))return {role:'method',value,key};
    return null;
  }
  const unit=standaloneAxis(s);
  if(unit)return unit;
  // Standalone axis captions can put the quantity itself in brackets,
  // with no colon. A later generic "X,Y" table cannot erase it.
  const caption=/^([^()[\]]{1,55}?)\s*(?:\((.+)\)|\[(.+)\])$/u.exec(s);
  if(caption){
    const key=axisKey(caption[1]),role=axisRole(key);
    if(role)return {role,key,value:(caption[2]||caption[3]).trim()};
  }
  // Some exports align their fields with spaces. Require both a known
  // field and a known signal so a note about a sample remains a note.
  const words=s.split(/\s+/,5);
  for(let i=1;i<words.length;i++){
    const key=axisKey(words.slice(0,i).join(' '));
    // Channel and scan can be abscissae in a two-column table.
    const quantity=axisRole(key)==='y'||/^(?:detector|[检檢探偵][测測]器)$/u.test(key);
    if(!quantity&&!signalName(key))continue;
    const value=s.split(/\s+/).slice(i).join(' ');
    if(namedSignal.test(value)||/^(?:intensity|counts?|cps|tau)\b/iu.test(value))
      return {role:quantity?'y':'method',key,value};
  }
  if(/^(?:raman(?:\b|_)|拉曼|[寿壽]命|lifetime\b)/iu.test(s))return null;
  if(!bare||!s||/[,:;=\t]/.test(s))return null;
  if(/[0-9]\s*(?:[fpnμum]?s|nm|[纳奈]米)\s*$/iu.test(s)&&!/[（([]/u.test(s))return null;
  if(/^r\s*[([]\s*(?:fluorescence\s+)?(?:anisotropy|各向[异異]性)\s*[)\]]/iu.test(s))
    return {role:'y',value:s,key:'caption'};
  return namedSignal.test(s)||/^[Δ∆]\s*(?:A|OD|abs(?:orbance)?)(?:$|[\s([/_-])/iu.test(s)?
    {role:'y',value:s,key:'caption'}:null;
}
export function wavelengthSignal(value){
  const x=value.normalize('NFKC').trim();
  if(!x||!wavelengthHeader(x,'I'))return null;
  const name=x.toLowerCase().replace(/[\s_()[\]/.-]/g,'');
  const code=/^λ(abs|em|ex)/u.exec(name)?.[1];
  return code?{abs:'Absorbance',em:'Emission',ex:'Excitation'}[code]:'';
}
// File import, paste, decay fitting and concentration analysis share
// this classification. A # is not permission to discard a column header.
// Group runs of spaces as fields, keeping "Time (ps)" and "[Q] (µM)"
// together. Even with a single space an axis or detector identifies a
// candidate. Each caller then validates X for its own quantity and unit.
export function commentedAxis(s){
  if(s.length>2048)return true;
  const k=s.normalize('NFKC').toLowerCase().replace(/"/g,'').trim();
  if(!k)return false;
  if(axisDeclaration(s,true))return true;
  // Do not discard a concentration axis with an unsupported unit.
  if(/^(?:[^:=,;\t]{0,60}(?:[猝淬][灭滅][剂劑]|滴定[剂劑]|[浓濃]度)|(?:quencher|titrant|(?:[a-z]+[ _-]+){0,4}concentration)\b)/u.test(k)&&
     !/[:=]\s*[+\-.\d]/.test(k)&&!/(?:^|\s)\d+(?:\.\d+)?\s*(?:[fpnμum]?m|[fpnμum]?mol\/l)\s*$/u.test(k)&&
     !/^(?:sample|operator|notes?|comment|description|样品|备注|備註)/u.test(k))return true;
  // The caption preceding our own raw TSV is provenance, not a third axis.
  if(/^opendraw\t[^\t]+(?:\t[0-9a-f]{64})?$/u.test(k))return false;
  const [x,y='']=k.split(/[,;\t|]|\s{2,}/,2).map(v=>v.trim());
  if(!x)return !!y;
  if(/^(?:sample|file(?:name)?|specimen|operator|instrument|notes?|comment|description|样品|备注|備註)\s*[:=]/u.test(x))return false;
  const numeric=/^[+-]?(?:\d|\.\d)/;
  // Preserve acquisition settings, including decimal commas, timestamps
  // and labels with a unit before the value. "1/cm" is a unit, not a value.
  const assigned=x.match(/[:=]\s*(\S.*)$/u)?.[1]||(/[:=]$/.test(x)?y:'');
  if(assigned&&numeric.test(assigned)&&!/^1\s*\/\s*[a-z]/.test(assigned))return false;
  if(/^(?:acquisition|integration|exposure|dwell|scan)(?:\s|$)/.test(x)&&numeric.test(y))return false;
  if(/^(?:date|time|timestamp|acquired|日期|时间|時間)\s*[:=]\s*\p{L}{3,9}\.?\s+(?:\p{L}{3,9}\.?\s+)?\d{1,4}(?:\s|,|$)/u.test(x))return false;
  if(/(?:^|\s)[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?\s*(?:[fpnμum]?s|seconds?|min|minutes?|hours?|nm|[飞皮纳微毫奈飛納]?秒|纳米|奈米)$/u.test(x))return false;
  // First-token recognition must not depend on the name of the detector.
  // Includes tₚₛ, Timeps, CµM, Channel# and mixed tab/space headings.
  const first=k.split(/[\s,;:|=#]+/,1)[0].replace(/[()[\]_\-./]/g,'');
  if(/^(?:tcspc|tac|adc|ph|index|intensity|counts?|cps|intensit[äa]t|intensit[ée]|intensidad|intensidade|интенсивность|[强強]度|计数|計數|信号|訊號|강도)$/u.test(first)&&
     !/^(?:ph|counts?|intensity)\s+[+-]?(?:\d|\.\d)/u.test(k))return true;
  if(/^(?:(?:time|delay|t|zeit|temps|tiempo|tempo|время)(?:[fpnμum]?s(?:ec(?:ond)?s?)?)?|(?:q|c|conc(?:entration)?)(?:[fpnμum]?m)?|(?:tcspc|detector)?(?:time)?(?:pixels?|channels?|bins?|points?|ch|index)(?:s|no|id|index|number|\d+)?|canal|kanal|チャンネル|チャネル|채널|канал|canale|wavelengths?(?:nm)?|wl(?:nm)?|wave|wlen|wavel|lambda|wellenlänge|λ(?:ex|em|abs)?(?:nm)?)$/u.test(first))return true;
  if(y?detectorLabel.test(y):/\s/u.test(k)&&detectorLabel.test(k))return true;
  // A unit is a declaration even for an unfamiliar instrument.
  if(nonWavelengthUnit.test(x))return true;
  if(/(?:\[[^\]]{1,30}\]|\([^)]{1,30}\))\s+\p{L}/u.test(x)||
     y&&/[)\]]$/.test(x)&&!numeric.test(y))return true;
  // Free-form provenance can contain commas and repeated spaces.
  if(/^(?:sample|file(?:name)?|specimen|operator|instrument|notes?|comment|description|样品|备注|備註)(?:$|\s|[:=])/u.test(x))return false;
  if(y&&!numeric.test(y)&&!x.includes('=')&&!x.includes(':'))return true;
  // Standalone axis declarations must not be overridden by a later
  // apparently valid heading. Include compact channel and bin labels.
  if(/^(?:measurement[ _-]*type|scan[ _-]*(?:mode|type)|[mnμ]?m|(?:retention|elapsed|transit|kinetic|decay|acquisition)\s+time|(?:(?:tcspc|detector)[ _-]*)?(?:time)?(?:pixels?|channels?|bins?|points?)(?:s|no|id|index|number)?|delay|lifetime|chemical[\s_-]*shift|raman[\s_-]*(?:shift|wave[\s_-]*number)|shift|t|τ|δt?|f\d+|ν̃?|ṽ|e|v|δν|time|freq(?:uency)?|(?:photon\s+)?energy|mass|m\/z|ev|2(?:theta|θ)|dose|angle|temperature|potential|voltage|(?:x[- ]?)?units?|a|aex|abs(?:orbance)?|\[q\]|q|c|conc(?:entration)?)(?:$|[\s:_(\[/=.-])/u.test(x))return true;
  if(/^(?:拉曼位移|拉曼频移|拉曼頻移|时间|時間|延时|延時|延迟|延遲|寿命|壽命|化学位移|化學位移|波[長长数數]|频率|(?:光子)?能量|通道|像素|道址|[温溫]度|[浓濃]度|[电電][压壓]|吸光度|파장|시간)/u.test(x))return true;
  return /^(?:wave(?:length|number)?|lambda|λ(?:ex|em|abs)?|wl(?:en)?|x(?:[- ]?axis)?|nm|wellenlänge|longueur d['’]onde|longitud de onda|comprimento de onda|длина волны|zeit|temps|tiempo|tempo|время)(?:$|[\s:_(\[/=.-])/u.test(x);
}
// The notebook and series desk must keep the channel type on export.
// Numeric samples stay in source order and retain their original scale.
export function curveTable(s){
  const kind=s.kind==='abs'?'Absorbance':s.kind==='em'?'Emission':'Other';
  const lines=['Wavelength_nm\t'+kind+(s.signalUnit?' ('+s.signalUnit+')':'')];
  for(let i=0;i<s.xy.length;i+=2)lines.push(s.xy[i]+'\t'+s.xy[i+1]);
  return lines.join('\r\n')+'\r\n';
}
export function readXY(text){
  return wavelengthTable(text).xy;
}
// Only named settings in a Data points block are authoritative here. In
// particular, EX WL, slit widths and acquisition intervals are not the X unit
// or the number of observations. Keep SI prefix case in the value.
function scanField(name,value){
  const key=name.toLowerCase().replace(/[\s_.-]/g,'');
  const edge=/^(em(?:ission)?|ex(?:citation)?)(start|end)(?:wl|wavelength)$/.exec(key);
  if(edge)return {key:'bound',id:edge[1].slice(0,2)+edge[2],value};
  if(['scanmode','datamode','measurementtype'].includes(key))return {role:'method',key,value};
  if(/^(?:(?:numberof|noof|n)?(?:data)?points|(?:data)?pointcount)$/.test(key))
    return {key:'points',value};
  if(/^(?:instrument)?model(?:name|no|number)?$/.test(key)||key==='instrument'&&/^f-\d{4}\b/i.test(value))
    return {key:key==='model'?'model':'device',value};
  if(/^(?:wavelength|wl|lambda|λ|波[长長])(?:axis)?(?:units?|[单單]位)?$/u.test(key))
    return {key:/(?:units?|[单單]位)$/.test(key)?'waveUnit':'wavelength',value};
  return null;
}
function scanDeclaration(s){
  // A tab can separate either a field's words or its value, and a comma
  // can be part of an aligned decimal. Match a whole known key first.
  const pair=/^([^:=,;]{1,55})[:=,;]\s*(.*)$/u.exec(s);
  if(pair){
    const field=scanField(pair[1],pair[2].trim());
    if(field)return field;
  }
  // Also accept aligned fields and bracketed units. Do not interpret a
  // standalone "Wavelength scan" or a slit setting as an axis declaration.
  const words=s.replace(/[([]/u,' $&').split(/\s+/);
  for(let i=Math.min(4,words.length);i>0;i--){
    const value=words.slice(i).join(' '),field=scanField(words.slice(0,i).join(''),value);
    if(!field)continue;
    if(field.key==='wavelength'&&!/^[([]/u.test(value)&&!nonWavelengthUnit.test(value.toLowerCase())&&
       !/^(?:nm|nanomet(?:er|re)s?|纳米|奈米)$/iu.test(value))return null;
    return field;
  }
  return null;
}
// Keep the detector from the very split that validated the X axis.
// Re-parsing the unsplit header can lose signal labels like Absorbance.
export function wavelengthTable(text,scanAxis){
  const bad=()=>{throw Error(tr('请使用两列波长（nm）和强度数据，按波长递增或递减排列。'));};
  const conflict=()=>{throw Error(tr('请核对波长单位、数据列和采样点数。'));};
  if(typeof text!=='string'||text.length>12*1024*1024)bad();
  const xy=[],labels=[],scanBounds=new Map(),scanSettings=new Map();
  const remember=(key,value)=>{
    if(value===''||typeof value==='string'&&value.length>256)conflict();
    const old=scanSettings.get(key);
    if(old!=null&&(key==='scanmode'||old!==value))conflict();
    scanSettings.set(key,value);
  };
  const label=v=>{if(!v||labels.length>=64||v.length>256)bad();labels.push(v);};
  const markAxis=x=>{
    const name=wavelengthSignal(x);
    if(name==null)bad();
    if(name)label(name);
  };
  const accept=field=>{
    if(xy.length||!field.value||field.value.length>256)bad();
    // A bare caption can also be a space-delimited pair such as
    // "τ (µs) I". Validate units before the last column, even when
    // the first word would make sense as a detector name on its own.
    if(field.key==='caption'){
      const heading=field.value.toLowerCase().replace(/\s+/gu,' ');
      const split=heading.lastIndexOf(' ');
      if(split>0&&nonWavelengthUnit.test(heading.slice(0,split)))bad();
    }
    if(field.role==='x')markAxis(field.value);
    else if(field.role==='method'&&/^(?:wavelength[ _-]*scan|波[长長][扫掃]描)$/i.test(field.value))return;
    else label(field.value);
  };
  // A spectrometer export may have a settings block above its single
  // numeric table. Remove that block only after validating the following
  // two-column heading and requiring a unique table marker.
  const marker=/^[ \t]*(?:\[Data points\]|Data points)[ \t]*:?[ \t]*\r?$/gim;
  const instrument=marker.test(text);
  if(instrument){
    const tables=text.split(marker);
    if(tables.length!==2)bad();
    const data=tables[1].trimStart(),heading=data.split(/[\r\n]/,1)[0];
    const separator=/[;\t]/.test(heading)?/[;\t]/:heading.includes(',')?',':null;
    const tokens=heading.split(separator||/\s+/,13).map(v=>v.trim().replace(/^"([^"]*)"$/,'$1'));
    if(!xyHeading(tokens,separator)||!/(?:nm|波[长長]|wavelength|lambda|λ)/iu.test(tokens[0]))bad();
    for(const row of tables[0].split(/\r\n?|\n/)){
      if(row.length>2048)bad();
      const s=axisText(row).trim().replace(/^#+\s*/,'').replace(/"/g,'');
      const field=scanDeclaration(s);
      if(field&&!field.role){
        const {key,value}=field;
        if(key==='bound'){
          // Require a complete value and unit. Case matters for nM, and
          // the punctuation around a unit label belongs to the setting.
          const raw=value.replace(/^(?:\(\s*(?:nm|Nm|NM)\s*\)|\[\s*(?:nm|Nm|NM)\s*\])\s*[:=,;]?\s*/u,'');
          const match=/^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?)\s*(?:nm|NM|Nm)?$/.exec(raw);
          const x=match?number(match[1]):NaN;
          if(!(x>0&&x<1e7)||scanBounds.has(field.id))conflict();
          scanBounds.set(field.id,x);
        }else if(key==='points'){
          if(!/^\d{1,12}$/.test(value))conflict();
          remember(key,Number(value));
        }else if(key==='model'||key==='device'){
          const name=value.toLowerCase().replace(/\s+/g,' ');
          const device=name.replace(/^(f-\d{4}) fl spectrophotometer$/,'$1');
          remember('device',device);
          if(key==='model'&&device!==name)remember('model',name);
        }else{
          // A fixed wavelength setting is distinct from a unit declaration.
          if(key==='wavelength'&&/^\d+(?:[.,]\d+)?\s*(?:nm|Nm|NM)$/.test(value))continue;
          if(!waveUnit.test(waveKey(value)))conflict();
          markAxis(value);
        }
        continue;
      }
      const decl=field||axisDeclaration(s,true,true);
      if(decl){
        if(['scanmode','measurementtype','datamode'].includes(decl.key)){
          const value=decl.value.toLowerCase().replace(/\s+/g,' ');
          if(decl.key==='measurementtype'&&!/^(?:wavelength[ _-]*scan|波[长長][扫掃]描)$/.test(value))conflict();
          remember(decl.key,value);
        }
        accept(decl);
      }
    }
    text=data;
  }
  let header=false,afterTable=false,dir=0;
  for(const line of text.replace(/^\ufeff/,'').split(/\r\n?|\n/)){
    let s=line.trim();
    if(!s)continue;
    const comment=s.startsWith('#');
    if(!/^[+\-.\d]/.test(s)){
      const decl=axisDeclaration(s,true);
      if(decl){accept(decl);continue;}
    }
    if(comment){
      s=s.replace(/^#+/,'').trim();
      // A second instrument setting cannot be hidden among data rows.
      if(instrument&&s.length<=2048&&scanDeclaration(axisText(s).replace(/"/g,'')))conflict();
      if(!commentedAxis(s))continue;
      // A trailing heading must not start another trace inside this one.
      if(xy.length){afterTable=true;continue;}
    }
    if(afterTable)bad();
    const delimiter=/[;\t]/.test(s)?/[;\t]/:s.includes(',')?',':null;
    const tokens=s.split(delimiter||/\s+/,13).map(w=>w.trim().replace(/^"([^"]*)"$/,'$1'));
    const yColumn=(comment||!xy.length&&!header)&&xyHeading(tokens,delimiter);
    if(yColumn){
      markAxis(tokens.slice(0,yColumn).join(' '));
      label(tokens.slice(yColumn).join(' '));
      if(!comment)header=true;
      continue;
    }
    if(comment){
      if(wavelengthHeader(s,'I')){markAxis(s);continue;}
      bad();
    }
    const x=number(tokens[0]),y=number(tokens[1]);
    if(tokens.length!==2||!(x>0&&x<1e7)||!(Math.abs(y)<1e30)||xy.length>=200000)bad();
    if(xy.length){
      const sign=Math.sign(x-xy.at(-2));
      if(!sign||dir&&dir!==sign)bad();
      dir=sign;
    }
    xy.push(x,y);
  }
  if(xy.length<4)bad();
  if(scanSettings.has('points')&&scanSettings.get('points')!==xy.length/2)conflict();
  const scan=scanSettings.get('scanmode');
  if(scan&&scanBounds.size){
    // An emission scan can carry independent excitation settings. Compare
    // only the scanned axis, in acquisition order, never by a guessed step.
    const axis=scanAxis?scanAxis(scan):/^(?:em(?:ission)?|ex(?:citation)?)$/.test(scan)?scan.slice(0,2):'';
    const first=scanBounds.get(axis+'start'),last=scanBounds.get(axis+'end');
    if(first!=null&&Math.abs(first-xy[0])>.00001||last!=null&&Math.abs(last-xy.at(-2))>.00001)conflict();
  }
  return {xy,labels,...(scanBounds.size?{scanBounds}:{}),...(scanSettings.size?{scanSettings}:{})};
}
export function curveStats(xy){
  let min=Infinity,max=-Infinity,peak=0;
  for(let i=0;i<xy.length;i+=2){
    const y=xy[i+1];min=Math.min(min,y);
    if(y>max){max=y;peak=xy[i];}
  }
  return {min,max,peak,low:Math.min(xy[0],xy.at(-2)),high:Math.max(xy[0],xy.at(-2))};
}
// UTF byte order is only inferred with a BOM. Keep the digest on the
// original bytes and store the measured numerical samples without smoothing.
export function spectrumText(buffer){
  const bytes=new Uint8Array(buffer);
  const encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
  try{return new TextDecoder(encoding,{fatal:true}).decode(bytes);}
  catch{throw Error(tr('请使用 UTF-8 或带 BOM 的 UTF-16 文本。'));}
}

// Observed maximum at a sampled wavelength; no curve fitting. For a width
// require just one half-height interval with two bounded crossings. A
// flat top, an edge maximum or more than one half-height plateau is
// ambiguous. Do not invent peaks at the boundaries.
export function bandSummary(xy){
  const {max}=curveStats(xy),empty={peak:null,max,width:null};
  if(max<=0)return empty;
  let peakIndex=-1;
  for(let i=0;i<xy.length;i+=2){
    if(xy[i+1]!==max)continue;
    if(peakIndex!==-1||i===0||i===xy.length-2)return empty;
    peakIndex=i;
  }
  if(peakIndex<0)return empty;
  const result={peak:xy[peakIndex],max,width:null},half=max/2;
  if(xy[1]>=half||xy.at(-1)>=half)return result;
  const cross=[];
  for(let i=2;i<xy.length;i+=2){
    const a=xy[i-1],b=xy[i+1];
    if(b===half){
      if(a===half||(a<half)===(xy[i+3]<half)||xy[i+3]===half)return result;
      cross.push(xy[i]);
    }else if(a!==half&&(a<half)!==(b<half)){
      cross.push(xy[i-2]+(xy[i]-xy[i-2])*((half-a)/(b-a)));
    }
  }
  if(cross.length===2&&cross[0]!==cross[1])result.width=Math.abs(cross[1]-cross[0]);
  return result;
}
export const curveName=s=>s.channel?s.name+' #'+s.channel:s.name;
export function opticalPair(entries,rec){
  if(entries.length!==2||!entries.every(e=>e.owner===rec))return null;
  const a=entries.find(e=>e.s.kind==='abs')?.s,b=entries.find(e=>e.s.kind==='em')?.s;
  if(!a||!b||!a.batch.trim()||!a.medium.trim()||a.batch!==b.batch||a.medium!==b.medium)return null;
  const abs=bandSummary(a.xy).peak,em=bandSummary(b.xy).peak;
  if(abs==null||em==null)return null;
  return {batch:a.batch,medium:a.medium,absorption:String(abs),emission:String(em),source:curveName(a)+' + '+curveName(b)};
}
export function curveView(xy,normalized){
  if(!normalized)return xy;
  const {max}=curveStats(xy);
  if(!(max>0))throw Error(tr('最大强度须为正值才能归一化。'));
  return xy.map((n,i)=>i%2?n/max:n);
}
export function stokesShift(a,e){
  const abs=number(a),em=number(e);
  if(!(abs>0&&abs<1e7&&em>0&&em<1e7))return null;
  return {nm:em-abs,wavenumber:1e7*(1/abs-1/em)};
}
export function massDeviation(mz,observed){
  const found=number(observed);
  if(!(found>0&&found<1e9&&mz>0&&Number.isFinite(mz)))return null;
  return 1e6*(found-mz)/mz;
}

// Combine degenerate lines within floating point round-off only. The
// plot sums overlaps across groups too. The TSV keeps groups separate.
export function coincidentLines(peaks){
  const summed=[];
  for(const p of [...peaks].sort((a,b)=>b.x-a.x)){
    const last=summed.at(-1);
    if(last&&Math.abs(p.x-last.x)<=Number.EPSILON*16*Math.max(1,Math.abs(p.x),Math.abs(last.x)))
      last.y+=p.y;
    else summed.push({...p});
  }
  return summed;
}

// Area-preserving, first-order multiplets. Each independent set of n
// equivalent spin-1/2 neighbours yields n+1 binomially weighted lines.
export function multiplets(text,frequency){
  const mhz=number(frequency);
  if(!(mhz>0&&mhz<=5000))throw Error(tr('请填写有效的仪器频率（MHz）。'));
  const lines=text.trim().split(/\r?\n/).filter(v=>v.trim());
  const limits=()=>{throw Error(tr('请输入化学位移、积分和 J 值，如 7.20 2 8.4×2 1.2。'));};
  if(!lines.length||lines.length>96)limits();
  const res=[];
  for(const [group,line] of lines.entries()){
    const [shift,integral,...sets]=line.trim().split(/\s+/);
    const pos=number(shift),area=number(integral);
    if(!(Math.abs(pos)<5000&&area>0&&area<=2000)||sets.length>8)limits();
    let peaks=[{x:pos,y:area}];
    for(const set of sets){
      const [j,n='1',extra]=set.split(/[x×*]/i),hz=number(j),k=number(n);
      if(extra!==undefined||!(hz>0&&hz<1e5&&Number.isInteger(k)&&k>=1&&k<=12)||peaks.length*(k+1)>512)limits();
      peaks=binomial(peaks,hz,k,mhz);
    }
    if(res.length+peaks.length>2048||peaks.some(p=>!Number.isFinite(p.x)||!(p.y>0)))limits();
    res.push(...coincidentLines(peaks).map(p=>({...p,group:group+1})));
  }
  return res.sort((a,b)=>b.x-a.x);
}
export function protonCount(text){
  if(!text?.trim())return null;
  const parts=[...text.matchAll(/(?:^|[(（,，;；\s])(\d+(?:[.,]\d+)?)\s*H(?=\s*[,，;；)）.。]|\s*$)/g)];
  if(!parts.length)return null;
  const total=parts.reduce((s,m)=>s+number(m[1]),0);
  return Number.isFinite(total)?Number(total.toPrecision(12)):null;
}
export function validateBatch(batch){
  for(const k of ['yield','purity']){
    if(batch[k]?.trim()&&!(number(batch[k])>=0&&number(batch[k])<=100))throw Error(tr('百分数应在 0 至 100 之间。'));
  }
  for(const k of ['frequency','carbonMHz','amount','found']){
    if(batch[k]?.trim()&&!(number(batch[k])>0&&number(batch[k])<1e9))throw Error(tr('请输入有效的正数。'));
  }
  if(batch.amount&&!['mg','g','mmol'].includes(batch.unit))throw Error(tr('请选择用量单位。'));
  if(batch.found&&!batch.ion)throw Error(tr('请先选择离子。'));
}
export function validateOptical(row){
  for(const k of ['absorption','emission','lifetime'])if(row[k]?.trim()&&!(number(row[k])>0&&number(row[k])<(k==='lifetime'?1e16:1e7)))throw Error(tr('请输入有效的正数。'));
  if(row.quantum?.trim()&&!(number(row.quantum)>=0&&number(row.quantum)<=100))throw Error(tr('百分数应在 0 至 100 之间。'));
}
export function protonTarget(comp){
  if(!comp||comp.isoMissing?.some(d=>/^\d+H$/.test(d)))return null;
  return (comp.counts.H||0)-(comp.isoMass||[]).filter(i=>i.el==='H'&&i.iso>1).length;
}
