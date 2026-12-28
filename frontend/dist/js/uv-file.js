// Read the wavelength axis and the named signal only. Never infer a signal
// from miscellaneous numeric settings, time scans or calibration tables.
import {tr} from './locale-core.js';
import {wavelengthTable,commentedAxis,spectrumText,axisDeclaration,wavelengthSignal,nanoMolarAxis} from './research-values.js';
import {signalSuffix,signalUnits,signalBasis} from './optical-units.js';
import {jcampTraces} from './uv-jcamp.js';

export const uvExtensions='.txt,.csv,.tsv,.dat,.asc,.dx,.jdx,.jaz,.jazIrrad,.OVIrrad,.SSIrrad';
const bad=()=>{throw Error(tr('请核对波长单位、数据列和采样点数。'));};
const limit=()=>{throw Error(tr('档案数据无效或超出范围，请保留原件。'));};
const numeric=s=>{
  if(typeof s!=='string'||s.length>52||!/^[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][-+]?\d+)?$/.test(s))bad();
  const n=Number(s.replace(',','.'));
  if(!(Math.abs(n)<1e30))bad();
  return n;
};
function push(xy,x,y){
  if(xy.length>=200000)limit();
  if(!(x>0&&x<1e7&&Math.abs(y)<1e30)||xy.length&&
     (x===xy.at(-2)||xy.length>=4&&Math.sign(x-xy.at(-2))!==Math.sign(xy[2]-xy[0])))bad();
  xy.push(x,y);
}
const clean=s=>s.trim().normalize('NFKC').replace(/[\s_\[\]().:/-]/g,'').toLowerCase();
const nm=s=>!nanoMolarAxis(s)&&/^(?:nm|(?:x|wave(?:lengths?)?|wl|lambda|λ|波[长長]|wellenlänge)(?:nm|nanometers?|nanometres?|纳米|奈米))$/.test(clean(s));
const matrix=(line,sep,capacity=130)=>{
  if(!line.includes('"'))return line.split(sep,capacity+1).map(v=>v.trim());
  const out=[];
  let quoted=false,v='';
  for(let i=0;i<line.length;i++){
    const c=line[i];
    if(c==='"'){
      if(quoted&&line[i+1]==='"'){v+='"';i++;}else quoted=!quoted;
    }else if(c===sep&&!quoted){
      if(out.push(v.trim())>capacity)limit();
      v='';
    }else v+=c;
  }
  if(quoted)bad();
  out.push(v.trim());
  return out;
};
const columns=(s,sep,n)=>{
  const row=matrix(s,sep);
  if(row.length===n+1&&row.at(-1)==='')row.pop();
  if(row.length!==n)bad();
  return row;
};
const separator=line=>line.includes('\t')?'\t':line.includes(';')?';':',';
// Explicit channel labels take precedence over filenames or a selected
// import type. Token boundaries matter for abbreviations such as OD and
// Abs. A modifier or a trailing unit does not turn absorption into light.
// A channel is a spectrum of emitted light only when the entire label
// describes that signal. "Fluorescence lifetime" and "PL Exc." are different
// measurements. Do not guess their meaning from the first word.
const lightName=/^(?:photoluminescence|electroluminescence|chemiluminescence|phosphorescence|fluorescence|luminescence|emission|fluorescencia|fluorescência|fluoreszenz|lumineszenz|émission|emisión|emissão|люминесценция|флуоресценция|излучение|фосфоресценция|发射|發射|発光|发光|發光|荧光|螢光|蛍光|磷光|りん光|형광|발광|인광|pl|fl|em)/u;
const measure=/^(?:intensity|spectrum|spectra|signal|counts?s?|cps|rfu|au|arb(?:itrary)?units?|photons?s?|intensität|intensité|intensidad|intensidade|интенсивность|强度|強度|光[谱譜]|スペクトル|计数|計數|강도|스펙트럼)/u;
const qualifier=/^(?:baselinecorrected|corrected|scaled|relative|normali[sz]ed|raw|spectral|total|delayed|prompt|timeresolved|steadystate|相对|相對|归一化|歸一化|校正|修正|補正|延迟|延遲|遅延|正規化|정규화)/u;
function emittedLight(tag){
  let light=false,rest=tag;
  if(tag.length>256)return false;
  while(rest){
    const name=lightName.exec(rest);
    const token=name||measure.exec(rest)||qualifier.exec(rest);
    if(!token)return false;
    if(name)light=true;
    rest=rest.slice(token[0].length);
  }
  return light;
}
// An absorption-derived quantity is not itself an absorption spectrum.
// Require the entire label to describe the signal, as for emission. Keep
// an unknown channel in the review table without assigning a peak type.
const absorbName=/^(?:absorbance|absorption|absorbancia|absorbância|absorción|absorbanz|opticaldensity|extinktion|поглощение|оптическаяплотность|光[学學]密度|吸[收収]|吸光度|흡광도|log1t|od\d*|abs\d*)/u;
function absorptionSignal(tag){
  if(tag.length>256)return false;
  let rest=tag.replace(/^uvvis(?:ible)?/,'').replace(/^a(?=abs|od)/,''),found=false;
  while(rest){
    const name=absorbName.exec(rest);
    const token=name||qualifier.exec(rest)||measure.exec(rest)||/^(?:mau|a$|спектр)/u.exec(rest);
    if(!token)return false;
    if(name)found=true;
    rest=rest.slice(token[0].length);
  }
  return found;
}
function units(labels,kind){
  const data=signalUnits(labels,kind);
  if(!data)bad();
  return data;
}
const mode=s=>{
  const {base,unit}=signalSuffix(s);
  // A detector's per-nm denominator is not a second X axis. Keep
  // testing the entire remaining quantity (including lifetime etc.).
  if(base&&unit&&(signalBasis(unit)||unit.endsWith('/nm')||unit==='mAU'))s=base;
  else if(!base&&signalBasis(unit))return '';
  const tag=clean(s);
  const words=s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]+/gu,' ');
  if(/(?:raman|wavenumber|massspec|timedecay|ir(?:spectrum|spectroscopy)|nmr|拉曼|波数|波數)/.test(tag))bad();
  if(/(?:%t|transmitt|transmission|reflect|%r|r%|t%|logeps|透[过過]|反射|excitation|激[发發]|励起|irradiance|radiance|辐照|輻照|透射)/.test(tag)||
     /(?:^| )ex(?: |$)/.test(words))return 'other';
  const absorb=/(?:absorbance|absorption|opticaldensity|光[学學]密度|吸[收収]|吸光度|흡광도|absorbancia|absorbância|absorbanz|extinktion|поглощен|оптическаяплотность|log1t)/.test(tag)||
    /(?:^| )(?:abs|od|absau|odau)\d*(?: |$)/.test(words)||/^(?:od|abs)(?:\d+|au|intensity)?$/.test(tag);
  const namedLight=/(?:emission|fluorescence|luminescence|phosphorescence|[发發]射|[发發発]光|[荧螢蛍]光|磷光|발광|형광|emisión|émission|emissão|fluorescencia|fluorescência|fluoreszenz|люминесценц|флуоресценц)/.test(tag)||
    /(?:^| )(?:em|pl|fl)(?: |$)/.test(words);
  if(absorb&&namedLight)bad();
  if(absorb)return absorptionSignal(tag)?'abs':'other';
  if(emittedLight(tag))return 'em';
  // A bare intensity column remains useful for pasted numerical data.
  // An unfamiliar named channel is reviewable as Other, never implicitly
  // eligible for an emission peak, integral or colour coordinate.
  if(!tag)return '';
  const generic=/^(?:(?:relative|corrected|normali[sz]ed|raw|photon|relativephoton|相对|相對|归一化|歸一化|補正|校正|修正))?(?:i|y|s|intensity|counts?|cps|signal|detector\d*|intensität|intensité|intensidad|intensidade|интенсивность|[强強]度|计数|計數|信号|訊號|강도)(?:au|arb(?:itrary)?units?|counts?s?|cps|s|photons?s?)?$/u;
  return generic.test(tag)?'':'other';
};
// Used by two-column lifetime, yield and quenching inputs as well as
// wavelength tables. Unknown named quantities need an explicit review.
export function intensityLabel(name){
  try{
    const kind=mode(name);
    return kind===''||kind==='em';
  }catch{return false;}
}
function instrumentMode(axis,type){
  // A method can supply a missing signal type for plain intensity units.
  // A named quantity on the Y axis must not inherit the scan's technique.
  const y=mode(axis);
  if(!type)return y;
  const label=clean(type);
  if(/^(?:uvvis(?:ible)?|uv|vis|optical|xy|spectrum)(?:spectrum|spectra|scan)?$/.test(label))
    return detectorUnit(axis)?'':y;
  const method=mode(type)||'other';
  if(method==='other')return 'other';
  if(!y||detectorUnit(axis))return method;
  if(y!==method)bad();
  return y;
}
const detectorUnit=s=>/^(?:au|mau|arbitraryunits?|arbunits?|rfu|photons?s?)$/.test(clean(s));
function headingMode(labels,known=''){
  // Units qualify a stated technique but cannot establish it. In
  // particular RFU alone is not proof of an emission spectrum.
  let kind='',unit=false;
  for(const label of labels){
    if(detectorUnit(label)){unit=true;continue;}
    const next=mode(label);
    if(next&&kind&&kind!==next)bad();
    if(next)kind=next;
  }
  return kind||(unit?known||'other':'');
}
// Instrument exports can declare a Y label in addition to a Y unit or
// technique. Check every independent declaration before accepting the trace.
function confirmSignals(lines,kind,primary,consumed=[]){
  const labels=[];
  for(const line of lines){
    if(line.length>2048)bad();
    const field=axisDeclaration(line,false,true);
    if(!field||consumed.includes(field.key))continue;
    const {role,value}=field;
    if(!value||value.length>256||labels.length>=64)bad();
    if(role==='x'){
      const signal=wavelengthSignal(value);
      if(signal==null)bad();
      if(signal)labels.push(signal);
    }else if(role!=='method'||!/^wavelength[ _-]*scan$/i.test(value))labels.push(value);
  }
  const declared=headingMode(labels,kind);
  if(kind&&declared&&kind!==declared)bad();
  kind=declared||kind||'other';
  // A separate Y label can supply the only unit, or contradict YUNITS.
  // Carry all independent declarations to the same check used for XY.
  return {kind,...units([...primary,...labels],kind)};
}
function oneSetting(lines,name){
  const found=lines.filter(s=>s.trimStart().toLowerCase().startsWith(name));
  if(found.length>1)bad();
  return found[0]?.trim()||'';
}
function count(points,n){if(n!=null&&(!Number.isInteger(n)||n*2!==points.length))bad();}
function limits(points,x0,xn){
  if(x0!=null&&Math.abs(x0-points[0])>.00001||xn!=null&&Math.abs(xn-points.at(-2))>.00001)bad();
}
function hitachi(text){
  const {xy,labels,scanSettings}=wavelengthTable(text,s=>mode(s)==='em'?'em':'ex');
  const scan=scanSettings?.get('scanmode')||'',model=scanSettings?.get('model')||'';
  // F-7000 and F-7100 use the literal heading "nm  Data" for a
  // fluorescence wavelength scan. Trust only the validated settings,
  // never a matching substring of a header with conflicting fields.
  const emissionTable=/^f-7[01]00 fl spectrophotometer$/.test(model)
    &&scanSettings.get('measurementtype')==='wavelength scan'
    &&scan==='emission'
    &&scanSettings.get('datamode')==='fluorescence'
    &&/^[ \t]*\[?Data [Pp]oints\]?[ \t]*:?[ \t]*\n(?:[ \t]*\n)*[ \t]*nm[ \t]+Data[ \t]*$/m.test(text)
    &&labels.at(-1)==='Data';
  const signal=headingMode(emissionTable?labels.slice(0,-1):labels),kind=scan?mode(scan)||'other':signal;
  if(signal&&kind!==signal)bad();
  return {format:/^f-\d{4} fl\b/.test(model)?'Hitachi FL':'Data points',traces:[{xy,kind,...units(labels,kind)}]};
}
function jasco(lines,mark){
  const meta=new Map();
  for(const line of lines.slice(0,mark)){
    const p=line.search(/[\t,;]/);
    if(p<0)continue;
    const key=clean(line.slice(0,p).replace(/"/g,''));
    if(!['xunits','yunits','datatype','npoints','firstx','lastx','deltax'].includes(key))continue;
    if(meta.has(key))bad();
    meta.set(key,line.slice(p+1).trim().replace(/^"([^"]*)"$/,'$1'));
  }
  if(nanoMolarAxis(meta.get('xunits'))||!/^(?:nanometers?|nanometres?|nm)$/i.test(meta.get('xunits'))||!meta.has('yunits')||
     /raman|infrared|mass|NMR/i.test(meta.get('datatype')))bad();
  const xy=[],get=k=>meta.has(k)?numeric(meta.get(k)):null;
  let footer=false;
  const sep=separator(lines[mark+1]||'');
  for(const line of lines.slice(mark+1)){
    if(!line.trim()){if(xy.length)footer=true;continue;}
    if(footer||line.trimStart().startsWith('[')){
      if(/^[-+."\d]/.test(line.trim()))bad();
      footer=true;continue;
    }
    const [x,y]=columns(line,sep,2).map(numeric);
    if(y<0&&Math.abs(y+1.18e-38)<1e-40)bad();
    push(xy,x,y);
  }
  count(xy,get('npoints'));limits(xy,get('firstx'),get('lastx'));
  const step=get('deltax');
  if(step!=null&&xy.some((x,i)=>!(i%2)&&Math.abs(x-xy[0]-i/2*step)>Math.max(.00001,Math.abs(step)*.001)))bad();
  const detected=instrumentMode(meta.get('yunits'),meta.get('datatype'));
  const signal=confirmSignals(lines.slice(0,mark),detected,[meta.get('yunits'),meta.get('datatype')],['xunits','yunits','datatype']);
  return {format:'JASCO XYDATA',traces:[{xy,...signal}]};
}
function ocean(lines,mark){
  const head=lines.slice(0,mark).join('\n');
  const n=head.match(/^Number of Pixels in (?:Processed )?Spectrum:\s*(\d+)\s*$/im)?.[1];
  const axis=head.match(/^X[ -]?Axis mode:\s*(.+)$/im)?.[1];
  if(!n||nanoMolarAxis(axis)||axis&&!/^wavelengths?(?:\s*\(nm\))?$/i.test(axis.trim())||
     !axis&&!/^(?:SpectraSuite Data File|Jaz (?:Data|Absolute Irradiance) File|OOIBase32)/im.test(head))bad();
  const xy=[];
  let at=mark+1;
  const header=lines[at]?.trim();
  const jaz=/^W\s+D\s+(?:R\s+)?S\s+P$/.test(header);
  const cols=jaz?lines[at++].trim().split(/\s+/).length:2;
  for(;at<lines.length;at++){
    const line=lines[at].trim();
    if(!line)continue;
    if(/^>{3,}End (?:Processed )?Spectral Data<{3,}$/i.test(line)){at++;break;}
    const row=line.split(/\s+/,8);
    if(row.length!==cols)bad();
    push(xy,numeric(row[0]),numeric(row.at(-1)));
  }
  count(xy,Number(n));
  const rest=lines.slice(at).filter(v=>v.trim());
  if(rest.length&&(!/^>{3,}Begin Calibration Data<{3,}/.test(rest[0])||
     !/^>{3,}End Calibration Data<{3,}/.test(rest.at(-1))||rest.slice(1,-1).some(v=>v.includes('>>>'))))bad();
  return {format:jaz?'Ocean Optics Jaz':axis?'OceanView':'SpectraSuite',traces:[{xy,kind:'other'}]};
}
function enlighten(lines){
  const table=lines.findIndex(s=>/^(?:Pixel,)?Wavelength,Processed(?:,|$)/i.test(s));
  if(table<0)bad();
  const headers=matrix(lines[table],',').map(clean);
  const y=headers.indexOf('processed'),x=headers.indexOf('wavelength');
  const metadata=lines.slice(0,table);
  const technique=oneSetting(metadata,'technique,').split(',')[1]||'';
  const size=oneSetting(metadata,'pixel count,').split(',')[1];
  const xy=[];
  for(const line of lines.slice(table+1)){
    if(!line.trim())continue;
    const row=columns(line,',',headers.length);
    push(xy,numeric(row[x]),numeric(row[y]));
  }
  if(size)count(xy,numeric(size));
  const signal=confirmSignals(metadata,mode(technique)||'other',[technique],['technique']);
  return {format:'Wasatch ENLIGHTEN',traces:[{xy,...signal}]};
}
function spectravue(lines){
  const head=matrix(lines[0],',',100020),at=head.findIndex(nm)+1;
  if(at<3||head[1]!=='Mode')bad();
  const traces=[];
  if(!head.at(-1))head.pop();
  const xs=head.slice(at).map(numeric);
  if(xs.length>100000)limit();
  for(const line of lines.slice(1)){
    if(!line.trim())continue;
    if(traces.length>=64||(traces.length+1)*xs.length>400000)limit();
    const row=matrix(line,',',100020),xy=[];
    if(!row.at(-1))row.pop();
    if(row.length!==head.length)bad();
    xs.forEach((x,i)=>push(xy,x,numeric(row[at+i])));
    const kind=mode(row[1])||'other';
    traces.push({xy,kind,...units([row[1]],kind),label:row[1]});
  }
  return {format:'CID SpectraVue',traces};
}

function penTraces(lines){
  const traces=[];
  const starts=[];
  let total=0;
  for(const [i,line] of lines.entries())if(/^Irradiance\b/i.test(line))starts.push(i);
  if(starts.length>64)limit();
  for(const [j,start] of starts.entries()){
    const block=lines.slice(start,starts[j+1]).filter(s=>s.trim());
    const unit=block[0].split('[')[1]?.split(']')[0]?.trim();
    if(!unit||unit.length>60||!block[2]?.startsWith('Index,')||block[5]?.trim()!=='[nm],')bad();
    const channels=matrix(block[2],',').slice(1);
    if(channels.at(-1)==='')channels.pop();
    if(!channels.length||traces.length+channels.length>64)limit();
    const items=channels.map(v=>({xy:[],kind:'other',label:v+'  '+unit}));
    for(const line of block.slice(6)){
      const v=columns(line,',',items.length+1);
      const x=numeric(v[0]);
      for(const [i,r] of items.entries()){
        if(++total>400000)limit();
        push(r.xy,x,numeric(v[i+1]));
      }
    }
    traces.push(...items);
  }
  return {format:'PSI SpectraPen',traces};
}
// A Cary 60 multi-scan absorbance export can pad every metadata row,
// including the separator, to the width of its paired columns. Only switch
// out of data mode if all remaining blocks follow this instrument profile.
function caryAbsorbanceFooter(lines,from,width){
  const settings=[/^Scan Version\s+[\d.]+$/i,/^Parameter List\s*:$/i,
    /^Instrument\s+Cary 60$/i,/^X Mode\s+Nanometers$/i,/^Y Mode\s+Abs$/i];
  let next=0;
  for(let i=from;i<lines.length;i++){
    const line=lines[i].trim();
    if(!line)continue;
    if(line.length>4096)bad();
    const cells=matrix(line,',');
    if(cells.length!==width)bad();
    const [name,...rest]=cells;
    if(!name){
      if(rest.some(Boolean)||next!==settings.length+1)bad();
      next=0;continue;
    }
    if(next>settings.length||/^(?:[-+.\d]|nan\b|inf(?:inity)?\b)/i.test(name)||nm(name))bad();
    if(/^<Current Wavelength>$/i.test(name)){
      if(next!==settings.length||rest.slice(1).some(Boolean)||!(numeric(rest[0])>0))bad();
      next++;continue;
    }
    if(rest.some(Boolean)){
      if(next!==settings.length||!/ Changed:/i.test(name)||!/^Old:/i.test(rest[0])||
         !/^New:/i.test(rest[1])||rest.slice(2).some(Boolean))bad();
    }
    if(settings[next]?.test(name))next++;
    else if(/^(?:Scan Version|Parameter List|Instrument\s+Cary|[XY] Mode|<Current Wavelength)/i.test(name))bad();
  }
  if(next!==settings.length+1)bad();
}
function tabulated(lines){
  const start=lines.findIndex(s=>s.trim()&&!s.trim().startsWith('#'));
  if(start<0)return;
  const avantes=lines[start].startsWith('Filename-->')&&lines.slice(start,start+12).some(s=>s.startsWith('Mode/Unit-->'));
  if(!avantes&&start>0)return;
  const end=Math.min(lines.length,start+(avantes?24:2));
  let head,sep,at;
  for(let i=start;i<end;i++){
    const code=separator(lines[i]),hx=matrix(lines[i],code);
    if(!nm(hx[0]))continue;
    if(!avantes&&i>start){
      const prev=matrix(lines[start],code);
      // A real first heading is not a row of sample names. Do not
      // bypass it by accepting only a second, conflicting wavelength row.
      if(prev.length<2||axisDeclaration(lines[start],true,true)||prev[0]&&prev[1]&&commentedAxis(prev[0])||prev.some(s=>s&&/^(?:[-+.\d]|time|energy|raman|wavenumber|wave|lambda|m\/z|x$|波[長长数數])/i.test(s)))return;
    }
    if(hx.at(-1)==='')hx.pop();
    head=hx;sep=code;at=i;break;
  }
  if(!head)return;
  const n=head.length;
  if(n<2||n>128||head.slice(1).some(v=>!v||v.length>256))bad();
  if(head.some(nanoMolarAxis))bad();
  const pair=n>2&&nm(head[2]);
  if(pair&&n%2||!pair&&n>65)bad();
  const traces=[];
  const sample=at===start+1?matrix(lines[start],sep):[];
  const metadata=avantes?lines.slice(0,at):[];
  const technique=avantes?oneSetting(metadata,'mode/unit-->').split(sep)[1]||'':'';
  for(let i=1;i<n;i+=pair?2:1){
    if(nm(head[i])||pair&&!nm(head[i-1]))bad();
    const kind=avantes?instrumentMode(head[i],technique):mode(head[i]);
    const signal=avantes?confirmSignals(metadata,kind,[head[i],technique],['modeunit>']):{kind,...units([head[i]],kind)};
    traces.push({...signal,xy:[],label:[sample[i-1],head[i]].filter(Boolean).join(' ')});
  }
  let footer=false,cary=false,tail=false,points=0;
  for(let row=at+1;row<lines.length;row++){
    const raw=lines[row];
    const line=raw.trim();
    if(!line){if(points)footer=true;continue;}
    if(points&&!tail&&!avantes&&pair&&sep===','&&line===','.repeat(n-1)&&traces.every(t=>t.kind==='abs')){
      caryAbsorbanceFooter(lines,row+1,n);
      cary=true;break;
    }
    if(footer&&/^(?:[^\d+-]|$)/.test(line)&&!/^(?:nan|inf(?:inity)?)\b/i.test(line)){
      if(/^(?:Instrument\s+Cary\b|Scan Version\b|Parameter List\s*:)/i.test(line))cary=true;
      if(nm(matrix(raw,sep)[0]))bad();
      tail=true;continue;
    }
    if(tail)bad();
    const v=columns(raw,sep,n);
    for(const [i,t] of traces.entries()){
      push(t.xy,numeric(v[pair?2*i:0]),numeric(v[pair?2*i+1:i+1]));
      if(++points>400000)limit();
    }
    footer=false;
  }
  if(tail&&!cary)bad();
  return {format:avantes?'AvaSoft':cary?'Cary Scan':pair?'XY / XY':'X / Y',traces};
}

export function parseOptical(text){
  if(typeof text!=='string'||text.includes('\0')||text.length>12*1024*1024)bad();
  text=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
  const lines=text.split('\n',410001);
  if(lines.length>410000)limit();
  let parsed;
  if(/^\s*##(?:TITLE|JCAMP-DX)\s*=/im.test(text)){
    const records=jcampTraces(lines);
    const traces=records.map(({xy,axis,type,axes})=>{
      const signal=confirmSignals(axes,instrumentMode(axis,type),[axis,type]);
      return {xy,...signal};
    });
    parsed={format:'JCAMP-DX',traces};
  }else if(/^[ \t]*\[?Data points\]?[ \t]*:?[ \t]*$/im.test(text))parsed=hitachi(text);
  else{
    const oceanAt=lines.findIndex(s=>/^>{3,}Begin (?:Processed )?Spectral Data<{3,}$/i.test(s.trim()));
    const mark=lines.findIndex(s=>/^"?XYDATA"?[,;\t ]*$/i.test(s.trim()));
    if(oceanAt>0)parsed=ocean(lines,oceanAt);
    else if(mark>0)parsed=jasco(lines,mark);
    else if(/^ENLIGHTEN Version,/i.test(lines[0]))parsed=enlighten(lines);
    else if(/^Irradiance\b/i.test(lines[0])&&lines.slice(0,7).some(s=>s.startsWith('Index,')))parsed=penTraces(lines);
    else if(/^Date,Mode,IntegrationTime/i.test(lines[0]))parsed=spectravue(lines);
    else{
      let table;
      try{table=wavelengthTable(text);}
      catch(e){parsed=tabulated(lines);if(!parsed)throw e;}
      if(table){
        const kind=headingMode(table.labels);
        parsed={format:'XY',traces:[{xy:table.xy,kind,...units(table.labels,kind)}]};
      }
    }
  }
  const {format,traces}=parsed;
  if(!traces.length||traces.length>64)bad();
  let total=0;
  for(const [j,r] of traces.entries()){
    if(!r.xy||r.xy.length<4||r.xy.length%2)bad();
    if(r.xy.length>200000||(total+=r.xy.length/2)>400000)limit();
    if(format==='JCAMP-DX'){
      const a=r.xy;r.xy=[];
      for(let i=0;i<a.length;i+=2)push(r.xy,a[i],a[i+1]);
    }
    r.index=j+1;
  }
  return parsed;
}
export function opticalFile(buffer){
  let text;
  try{text=spectrumText(buffer);}
  catch(e){
    const head=new TextDecoder().decode(new Uint8Array(buffer).subarray(0,2048));
    const legacy=/JASCO/i.test(head)?'shift_jis':/F-\d{4} FL Spectrophotometer/i.test(head)?'gb18030':'';
    if(!legacy)throw e;
    try{text=new TextDecoder(legacy,{fatal:true}).decode(buffer);}catch{throw e;}
  }
  return parseOptical(text);
}
export function emissionData({traces}){
  if(traces.length!==1||traces[0].kind&&traces[0].kind!=='em'||traces[0].signalUnit==='mAU')
    throw Error(tr('请选择单条发射光谱，或在“实测光谱”中分配数据列。'));
  const {xy,signalUnit}=traces[0];
  // Keep the flat numeric API compatible. Capture the unit for callers
  // that immediately compute a colour from the returned sequence.
  if(!signalUnit)return xy;
  return Object.defineProperty(xy.slice(),'signalUnit',{value:signalUnit});
}
export function emissionText(buffer){
  const xy=emissionData(opticalFile(buffer));
  const rows=['Wavelength_nm\t'+(xy.signalUnit?'Emission ('+xy.signalUnit+')':'Intensity')];
  for(let i=0;i<xy.length;i+=2)rows.push(xy[i]+'\t'+xy[i+1]);
  return rows.join('\n');
}
