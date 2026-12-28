// Text input only. Read the final complete orbital table belonging to
// the reported geometry. No commands, paths or comments are retained.
import {symbolOf,isElement} from './elements.js';
import {tr} from './locale-core.js';
import {calculationRecord,stateCheck} from './calculation-data.js';
import {externalDetails} from './calculation-log-details.js';
import {jobMass} from './calculation-mass.js';

export const auEV=27.211386245988;
const fail=()=>{throw Error(tr('请检查计算是否收敛，以及坐标和轨道表是否完整。'));};
const scalar=s=>{
  if(typeof s!=='string'||s.length>44||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[DE][-+]?\d+)?$/i.test(s))fail();
  const x=Number(s.replace(/d/i,'E'));
  if(!Number.isFinite(x))fail();
  // JSON serializes both signs of zero as 0. Normalize once, at import.
  return x===0?0:x;
};
function linesFrom(text){
  if(typeof text!=='string'||text.length>24*1024*1024||text.includes('\0')||!text.trim())fail();
  const lines=text.replace(/^\ufeff/,'').trimEnd().split(/\r\n?|\n/,550001);
  if(lines.length>550000||lines.some(x=>x.length>160000))fail();
  // Some Gaussian runs append this exact four-line formchk receipt. Do
  // not look for a termination marker in an arbitrary mixed-job trailer.
  if(lines.length>=5&&termG.test(lines.at(-5))&&
     /^\s*Read checkpoint file [^\x00-\x1f]{1,512}\.chk\s*$/i.test(lines.at(-4))&&
     /^\s*Write formatted file [^\x00-\x1f]{1,512}\.fchk\s*$/i.test(lines.at(-3))&&
     /^\s*FChkPn:\s+Coordinates translated and rotated\.\s*$/i.test(lines.at(-2))&&
     /^\s*FChkPn:\s+Coordinates match \/B\/ after translation and rotation\.\s*$/i.test(lines.at(-1)))lines.length-=4;
  return lines;
}
function frontier(occ,virt,orcaRO=false){
  const all=occ.concat(virt);
  // ORCA ROHF/ROKS can print higher virtuals out of energy order, with
  // or without irreps. Still require ordered occupied levels and the
  // first printed virtual to be a global minimum of the virtual block.
  if(!occ.length||!virt.length||all.length>40000||
     all.some((n,i)=>!Number.isFinite(n)||Math.abs(n)>1e6||
       (orcaRO&&i>occ.length?n<virt[0]:i>0&&n<all[i-1]-.0001))||
     occ.at(-1)>virt[0])fail();
  return [occ.length,occ.at(-1),virt[0]];
}
function element(s){
  if(typeof s!=='string'||!s)fail();
  const e=s[0].toUpperCase()+s.slice(1).toLowerCase();
  if(!isElement(e))fail();
  return e;
}
const point=line=>{
  const f=line.trim().split(/\s+/);
  if(f.length!==4)fail();
  return [element(f[0]),...f.slice(1).map(scalar)];
};
// Both the orbital window and the notebook read this single-frame subset.
// A candidate label and an explicit length unit must survive either route.
export function xyzData(text){
  if(typeof text!=='string'||text.length>24*1024*1024||text.includes('\0'))fail();
  const lines=text.replace(/^\ufeff/,'').trimEnd().split(/\r\n?|\n/,323);
  if(!/^\s*\d{1,3}\s*$/.test(lines[0]))fail();
  const n=Number(lines[0]);
  if(n<1||n>320||lines.length!==n+2||lines.some(l=>l.length>160000))fail();
  const title=lines[1],centres=lines.slice(2).map(point);
  // Only disambiguate an actual gold centre with a chemical title *and*
  // explicit angstrom units. A bare AU, units=Au or any Bohr label still wins.
  // Parse only explicit units, not arbitrary words in the comment. A time
  // such as "5 pm", PM6 or a wavelength "510 nm" is not a length header.
  // NFKC folds the subscript in a₀, full-width brackets and unit symbols.
  let units=title.normalize('NFKC').trim();
  if(centres.some(p=>p[0]==='Au')&&/(?:\bangstroms?\b|(?:^|[^\p{L}])(?:Å|ångströms?)(?!\p{L}))/iu.test(units)){
    units=units.replace(/(^|[|,;]\s*)Au(?=\s*(?:\(\s*(?:I{1,3}|IV|V)\s*\)|\b(?:complex(?:es)?|cluster|atom|ion|ligand|surface)\b))/g,'$1gold');
  }
  units=units.replace(/\b(coord(?:inate)?s?|xyz|lengths?|positions?)[_-]?units?\b/gi,'$1 unit');
  // Require a length or unit declaration, not a loose substring such as
  // "PM" in a time or the unit of a spectral peak. The unit can also
  // precede the noun, e.g. "以 pm 为单位" or "in pm units".
  units=units.replace(/\bunits?\s*[(\[]\s*(?:xyz|coord(?:inate)?s?|lengths?)\s*[)\]]/gi,'units')
    .replace(/([单單]位|坐[标標]|座標|[长長]度)\s*(?:由|[从從])\s*(?:Å|angstroms?)\s*(?:更?改|[转轉][换換]|[换換]算|切[换換])[为為成至]/gi,'$1为');
  const declared=/(?:\b(?:units?|lengths?|distances?|coord(?:inate)?s?|xyz|positions?|in)\b|单位|單位|长度|長度|坐标|座標|坐標)\s*(?:(?:is\b|are\b|of\b|(?:set|converted|changed|switched)\s+to\b|expressed\s+in\b|given\s+in\b|[设設定标標](?:定|置|记|記)?[为為]|(?:切[换換]|[转轉][换換]|更?改|[换換]算)[为為成至]|用的是|[统統]一[为為]|[为為是以用按]|[采採]用)\s*)?(?:[:=/–—-]\s*)?(?:["'“‘「({\[]\s*)?(?:[fpnumcμ]m|m|a[_ ]?0)\b/i;
  const coordinateUnit=/(?:^|[\s:;=|,以用按])(?:[fpnumcμ]m|m|a[_ ]?0)(?:[\s_-]+(?:cartesian\s+)?(?:coord(?:inate)?s?|xyz|positions?|distances?)\b|\s*(?:坐标|座標|坐標))/i;
  const preceding=/(?:^|[\s:;=|\[(,{"'“‘「以用按])(?:[fpnumcμ]m|m|a[_ ]?0)["'”’」)\]}]?\s*(?:(?:作?[为為]|作|是)\s*(?:[长長]度|坐[标標]|座標)?[单單]位|units?\b)/i;
  const bracket=/[([{]\s*(?:[fpnumcμ]m|a[_ ]?0)\s*[)\]},;|/]/i;
  const column=/(?:^|[|,;·/])\s*(?:[fpnumcμ]m|a[_ ]?0)\s*(?=$|[|,;·/])/i;
  // A remark can be a short sentence, with intervening modifiers rather
  // than an assignment. Bind the unit to a nearby length/position noun.
  // Stop at a clause break, a quantity (510 nm, 5 pm) or a model (PM6).
  const prose=/(?:坐[标標]|座標|(?:原子|核)位置|[长長]度|[间間]距|[单單]位|位置[数數][据據]|\b(?:units?|lengths?|distances?|coord(?:inate)?s?|xyz|positions?|geometry)\b)[\p{L}\p{Zs}\t'"“”‘’「」:=→-]{0,28}(?<![a-z])(?:[fpnumcμ]m|a[_ ]?0)(?![a-z0-9])/iu;
  if(declared.test(units)||preceding.test(units)||coordinateUnit.test(units)||bracket.test(units)||column.test(units)||prose.test(units)||
     /\b(?:bohrs?\b|a\.\s*u\b\.?|atomic\s+units?\b|au\b|(?:femto|pico|nano|micro|milli|centi)met(?:re|er)s?|microns?\b)|原子(?:单位|單位)|玻[尔爾]|纳米|奈米|皮米|微米|毫米|厘米|公分|飞米|飛米|\bIncomplete hydrogen coordinates\b/i.test(units))
    throw Error(tr('请确认坐标以 Å 表示并已包含全部氢原子。'));
  return {centres,candidate:/\bUnassigned candidate geometry\b/i.test(title)};
}
export const readXyz=text=>xyzData(text).centres;
// The nearest pair is a scale check, not a perceived bond. Both callers
// supply the same bounded (1..320 centres), unscaled Cartesian input.
export function xyzScaleHint(centres){
  if(centres.length<2)return tr('请确认坐标以 Å 表示并已包含全部氢原子。');
  let min=Infinity,pair;
  for(let i=0;i<centres.length;i++){
    const [a,x,y,z]=centres[i];
    for(let k=0;k<i;k++){
      const [b,u,v,w]=centres[k],sq=(x-u)**2+(y-v)**2+(z-w)**2;
      if(sq<min){min=sq;pair=b+(k+1)+'–'+a+(i+1);}
    }
  }
  const d=Math.sqrt(min);
  return tr('最近原子对 {0}，间距 {1} Å。请核对原文件单位。',pair,d&&d<.001?d.toExponential(2):d.toFixed(3));
}
function lastIndex(lines,pattern,start=0,end=lines.length){
  for(let i=end-1;i>=start;i--)if(pattern.test(lines[i]))return i;
  return -1;
}
function near(lines,start,pattern,span){
  for(let i=start;i<Math.min(start+span,lines.length);i++)if(pattern.test(lines[i]))return i;
  return -1;
}
function gaussianCoordinates(lines,start,end){
  const pos=lastIndex(lines,/^\s*(?:Standard|Input|Z-Matrix) orientation:\s*$/i,start,end);
  if(pos<0)throw Error(tr('未找到可核对的坐标。轨道能级只供比较。'));
  if(!/\bCoordinates\s*\(Angstroms\)/i.test(lines[pos+2])||!/^ *-{4,}/.test(lines[pos+4]))fail();
  const atoms=[];
  for(let i=pos+5;i<end;i++){
    if(/^ *-{4,}/.test(lines[i])&&atoms.length)return {atoms,pos};
    const f=lines[i].trim().split(/\s+/);
    if(f.length!==6||atoms.length>=320||scalar(f[0])!==atoms.length+1)fail();
    if(scalar(f[2])!==0)throw Error(tr('此输出含有尚不支持的原子类型，请核对真实中心与坐标。'));
    const el=symbolOf(scalar(f[1]));
    if(!isElement(el))fail();
    atoms.push([el,...f.slice(3).map(scalar)]);
  }
  fail();
}
function samePositions(a,b){
  if(a.length!==b.length||a.some((row,i)=>row[0]!==b[i][0]))return false;
  const dist=(p,q)=>Math.hypot(p[1]-q[1],p[2]-q[2],p[3]-q[3]);
  for(let i=0;i<a.length;i++)for(let j=0;j<i;j++)
    if(Math.abs(dist(a[i],a[j])-dist(b[i],b[j]))>.0001)return false;
  // Distances alone also match a reflected stereoisomer. Find a
  // non-collinear frame and check the signed distances from its plane.
  const sub=(p,o)=>[p[1]-o[1],p[2]-o[2],p[3]-o[3]];
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  let ia=0,ib=0,max=0;
  for(let i=1;i<a.length;i++)if(dist(a[i],a[0])>max){ia=i;max=dist(a[i],a[0]);}
  const normal=(v,j)=>cross(sub(v[ia],v[0]),sub(v[j],v[0]));
  max=0;
  for(let j=1;j<a.length;j++){
    const n=Math.hypot(...normal(a,j));
    if(n>max){ib=j;max=n;}
  }
  if(max<1e-5)return true;
  const height=v=>{
    const n=normal(v,ib),length=Math.hypot(...n);
    return v.map(p=>sub(p,v[0]).reduce((s,x,i)=>s+n[i]*x,0)/length);
  };
  const x=height(a),y=height(b);
  return x.every((h,i)=>Math.abs(h-y[i])<.0005);
}
function gaussianOpt(lines,start,end){
  const route=near(lines,start,/^\s*#/,Math.min(1200,end-start));
  if(route<0)return false;
  const until=near(lines,route+1,/^\s*-{4,}/,20);
  if(until<0||until>=end)return false;
  const input=lines.slice(route,until).join(' ');
  return /(?:^|[\s#])opt(?:\s|[=(]|$)/i.test(input)&&
    lastIndex(lines,/^\s*Optimization completed\./i,route,end)>=0;
}
// Removing the last occupied or first virtual row leaves a sorted table
// with very plausible, but wrong, frontier energies. Check both spin blocks
// against the final job before allowing even the energy-only import.
function checkGaussianCounts(lines,start,scf,first,sets,two,ro){
  const find=(pattern,from,to)=>lines[lastIndex(lines,pattern,from,to)]?.match(pattern);
  const state=/^\s*Charge\s*=\s*-?\d+\s+Multiplicity\s*=\s*(\d+)\s*$/i;
  const segment=Math.max(start,lastIndex(lines,state,start,scf));
  const spin=lines[segment].match(state);
  const explicit=find(/^\s*(\d+)\s+alpha electrons?\s+(\d+)\s+beta electrons?\b/i,segment,scf);
  const recap=find(/^\s*NBasis\s*=\s*(\d+)\s+NAE\s*=\s*(\d+)\s+NBE\s*=\s*(\d+)\b/i,scf+1,first);
  if(ro&&(!spin||+spin[1]<=1||+spin[1]>21||!explicit&&!recap))fail();
  const a=sets[0].length,b=two?sets[2].length:ro?a-(+spin[1]-1):a;
  if(b<0)fail();
  if((spin&&a-b!==+spin[1]-1)||(explicit&&(a!==+explicit[1]||b!==+explicit[2]))||
     (recap&&(a!==+recap[2]||b!==+recap[3])))fail();
  // A closed pseudopotential core is absent from the alpha/beta counts.
  // Linear dependence can also reduce the independent functions (NBsUse).
  // Do not infer the level count from the atoms or a correlated active space.
  const header=lastIndex(lines,/^\s*\d+\s+basis functions?,/i,segment,scf);
  const from=Math.max(header,segment);
  const basis=find(/^\s*NBasis\s*=\s*(\d+)\b/i,from,scf);
  const printed=header<0?undefined:+lines[header].trim().split(/\s+/)[0];
  const size=+(basis?.[1]??recap?.[1]??printed??0);
  const use=find(/\bNB(?:s|F)Use\s*=\s*(\d+)\b/i,from,first);
  const width=use?+use[1]:size;
  if((basis&&printed!==undefined&&size!==printed)||(recap&&+recap[1]!==size)||
     (use&&size&&width>size)||((use||basis||recap||header>=0)&&width<1))fail();
  const alpha=a+sets[1].length,beta=b+sets[3].length;
  if((two&&alpha!==beta)||(width&&alpha!==width))fail();
  if(ro&&two){
    const f=sets[2].concat(sets[3]);
    if(sets[0].concat(sets[1]).some((v,i)=>Math.abs(f[i]-v)>1e-7))fail();
  }
  return ro?sets[0].slice(b):undefined;
}
const termG=/^\s*Normal termination of Gaussian\b/i;
// Match the complete primary line. Never treat a quantity printed in a
// different unit as Eh, or fall back to a prior step if the last is broken.
const scfG=/^\s*SCF\s+Done\s*:\s*E\((RO|R|U)([^)]+)\)\s*=\s*(\S+)(?:\s+(?:A\.U\.|Eh|E_h|Hartrees?)(?:\s+after\s+\d{1,9}\s+cycles?)?)?\s*$/i;
const finalO=/^\s*FINAL\s+SINGLE\s+POINT\s+ENERGY\b/i;
const orcaTotal=line=>scalar(line?.match(/^\s*FINAL\s+SINGLE\s+POINT\s+ENERGY\s+(\S+)(?:\s+(?:Eh|E_h|Hartrees?|A\.U\.))?\s*$/i)?.[1]);
const chargeG=/^\s*Charge\s*=\s*(-?\d+)\s+Multiplicity\s*=\s*(\d+)\s*$/i;
const nonconverged=/Convergence failure|Error termination|Optimization stopped|Number of steps exceeded/i;
const tableG=/^\s*(Alpha|Beta)\s+(occ|virt)\.\s+eigenvalues\s+--\s*(.*)$/i;
const lastSCF=(lines,start,end)=>lastIndex(lines,/^\s*SCF\s+Done\s*:/i,start,end);
function gaussianJob(lines){
  const end=lines.length-1,prior=lastIndex(lines,termG,0,end),start=prior+1;
  const scf=lastSCF(lines,start,end),match=lines[scf]?.match(scfG);
  if(!match||lastIndex(lines,nonconverged,start,end)>=0||
     lastIndex(lines,/^\s*(?:--Link1--|Link1:\s+Proceeding to internal job step)/i,scf+1,end)>=0)fail();
  // An optimization step updates the geometry. If a subsequent SCF
  // lacks its own orientation, a previous step is not a safe substitute.
  // Fixed-geometry calculations (e.g. IPCM) may repeat SCF without steps.
  const step=lastIndex(lines,/^\s*Step number\s+\d+\b/i,start,scf);
  if(step>=0&&lastIndex(lines,/^\s*(?:Standard|Input|Z-Matrix) orientation:\s*$/i,step+1,scf)<0)fail();
  const stateAt=lastIndex(lines,chargeG,start,scf),state=lines[stateAt]?.match(chargeG);
  if(lastIndex(lines,chargeG,scf+1,end)>=0)fail();
  return {start,end,prior,scf,match,stateAt,state,energy:scalar(match[3])};
}
const internalContinuation=/^\s*Link1:\s+Proceeding to internal job step/i;
function gaussianMass(lines,job,atoms,review=false){
  // A Gaussian internal continuation can inherit the optimization input,
  // including isotope declarations not repeated in the frequency step.
  // Independent, normally terminated jobs do not share this scope.
  const {start,end,scf}=job;
  let prior=job.prior,stop=scf;
  while(prior>=0&&lastIndex(lines,internalContinuation,prior+1,stop)>=0){
    const from=lastIndex(lines,termG,0,prior)+1;
    jobMass(lines,{gaussian:true,start:from,end:prior,atoms});
    stop=prior;prior=from-1;
  }
  return jobMass(lines,{gaussian:true,start,end,atoms},review);
}
// A final same-job frequency SCF may omit the orbital print. Reuse the
// preceding print only with an unchanged state, level, energy and geometry,
// no intervening job, and no partial final table. Never cross Link1.
function repeatedFrequency(lines,job){
  const {start,scf,end,match,stateAt}=job,before=lastSCF(lines,start,scf);
  const previous=lines[before]?.match(scfG);
  if(!previous||stateAt<0||before<=stateAt||previous[1]!==match[1]||previous[2]!==match[2]||
    scalar(previous[3])!==job.energy||lastIndex(lines,/^\s*Frequencies\s+--\s+/i,scf+1,end)<0||
    !gaussianOpt(lines,start,scf)||lastIndex(lines,/^\s*#.*\bfreq\b/i,start,before)<0||
    lastIndex(lines,/^\s*(?:#|--Link1--|Link1:|Charge\s*=.*Multiplicity|(?:Alpha|Beta).*eigenvalues)/i,scf+1,end)>=0||
    lastIndex(lines,/^\s*(?:#|--Link1--|Link1:|Standard basis:|NBasis\s*=.*RedAO|Charge\s*=.*Multiplicity)/i,before+1,scf)>=0)fail();
  const original=gaussianCoordinates(lines,start,before),final=gaussianCoordinates(lines,start,scf);
  if(!samePositions(original.atoms,final.atoms))fail();
  return before;
}
function gaussian(lines,full){
  const job=gaussianJob(lines);
  const {start,end,prior,match,stateAt,state,energy}=job;
  const wave=match[1].toUpperCase(),two=wave==='U',ro=wave==='RO';
  let scf=job.scf,tableEnd=end,first=near(lines,scf+1,tableG,end-scf-1);
  if(first<0){
    tableEnd=scf;scf=repeatedFrequency(lines,job);
    first=near(lines,scf+1,tableG,tableEnd-scf-1);
  }
  if(first<0)fail();
  const sets=[[],[],[],[]],tableLines=[first+1];
  let prev=-1,cursor=first;
  for(;cursor<tableEnd;cursor++){
    const m=lines[cursor].match(tableG);
    if(!m)break;
    const index=(/^beta/i.test(m[1])?2:0)+Number(/^virt/i.test(m[2]));
    if(index<prev||index>prev+1||!m[3].trim()||index>1&&!two&&!ro)fail();
    if(two&&index===2&&prev!==2)tableLines.push(cursor+1);
    prev=index;
    // Gaussian prints adjacent fixed-width negatives with no delimiter.
    const values=m[3].trim().replace(/(\d)(?=-\d+\.)/g,'$1 ').split(/\s+/);
    if(!values.every(v=>/^[-+]?\d+\.\d+$/.test(v)))fail();
    for(const x of values)sets[index].push(scalar(x)*auEV);
    if(sets[index].length>40000)fail();
  }
  if(lastIndex(lines,/^\s*(?:Alpha|Beta)\s+(?:occ|virt)\.\s+eigenvalues/i,cursor,end)>=0)fail();
  const somo=checkGaussianCounts(lines,start,scf,first,sets,two||!!sets[2].length,ro);
  const frontiers=[frontier(sets[0],sets[1])];
  if(two)frontiers.push(frontier(sets[2],sets[3]));
  const ret={engine:'Gaussian',frontiers,tableLines};
  if(!full&&ro)ret.somo=somo;
  if(!full){
    const hasMass=lastIndex(lines,/^\s*(?:IAtWgt\b|AtmWgt\b|Atom\s+\d+\s+has atomic number\b)/i,start,end)>=0||
      prior>=0&&lastIndex(lines,internalContinuation,start,job.scf)>=0;
    gaussianMass(lines,job,hasMass?gaussianCoordinates(lines,start,end).atoms:undefined);
    return ret;
  }
  if(!state)fail();
  const {atoms,pos}=gaussianCoordinates(lines,start,end);
  const mass=gaussianMass(lines,job,atoms);
  // A final standard-orientation reprint is allowed. Reject any changed
  // coordinates printed after the orbital table without their own SCF.
  if(pos>scf&&!samePositions(atoms,gaussianCoordinates(lines,start,scf).atoms))fail();
  const usesOpt=gaussianOpt(lines,start,end);
  const previous=prior>=0?lastIndex(lines,termG,0,prior)+1:0;
  let optAt=usesOpt?lastIndex(lines,/^\s*Optimization completed\./i,start,end):-1;
  if(!usesOpt&&prior>=0&&near(lines,start,/^\s*Link1:\s+Proceeding to internal job step/i,Math.min(5,job.scf-start))>=0&&
    gaussianOpt(lines,previous,prior)&&lastIndex(lines,nonconverged,previous,prior)<0){
    const ix=lastSCF(lines,previous,prior),m=lines[ix]?.match(scfG);
    const earlier=lines[lastIndex(lines,chargeG,previous,ix)]?.match(chargeG);
    if(m&&earlier&&m[1]===match[1]&&m[2]===match[2]&&earlier[1]===state[1]&&earlier[2]===state[2]&&
       Math.abs(scalar(m[3])-energy)<1e-6){
      try{
        if(samePositions(atoms,gaussianCoordinates(lines,previous,prior).atoms)&&
           samePositions(atoms,gaussianCoordinates(lines,previous,ix).atoms))
          optAt=lastIndex(lines,/^\s*Optimization completed\./i,previous,prior);
      }catch{/* A missing earlier print cannot establish optimization. */}
    }
  }
  let ordinal=1;
  for(let i=0;i<start;i++)if(termG.test(lines[i]))ordinal++;
  const analysis=externalDetails(lines,{gaussian:true,start,end,job:ordinal,energyAt:job.scf,energy,levelAt:first,geomAt:pos,
    stateAt,wave,somo,optAt,method:match[2],atoms,mass,repeatAt:scf===job.scf?-1:job.scf,
    previousStart:optAt>=0&&optAt<start?previous:undefined});
  return {...ret,charge:+state[1],multiplicity:+state[2],centres:atoms,geometry:optAt>=0?'opt':'final',analysis};
}

function orcaTable(lines,start,end,weight,ro=false){
  const header=near(lines,start,/^\s*NO\s+OCC\s+E\(Eh\)\s+E\(eV\)(?:\s+Irrep)?\s*$/i,8);
  if(header<0||header>=end)fail();
  const irrep=/\bIrrep\s*$/i.test(lines[header]);
  let n=0;
  const occ=[],virt=[],somo=[];
  for(let i=header+1;i<end;i++){
    const f=lines[i].trim().split(/\s+/);
    if(!/^\d+$/.test(f[0])){
      if(n===0&&f.length===1&&!f[0])continue;
      if(/^\s*\*Only the first \d+ virtual orbitals were printed\./i.test(lines[i])&&virt.length)break;
      if(f[0]&&/^[*+.\d-]/.test(f[0])&&!/^[-.]+$/.test(f[0]))fail();
      break;
    }
    if(f.length!==(irrep?5:4)||Number(f[0])!==n++||n>40000||
       irrep&&!/^(?:[1-9]\d{0,5}-)?[A-Za-z][A-Za-z0-9'"]{0,11}$/.test(f[4]))fail();
    const [,v,eh,ev]=f.slice(0,4).map(scalar);
    if(![0,weight].includes(v)&&!(ro&&v===1)||v&&virt.length||Math.abs(eh*auEV-ev)>.002||
       ro&&v===2&&somo.length)fail();
    if(ro&&v===1)somo.push(ev);
    (v?occ:virt).push(ev);
  }
  return {row:frontier(occ,virt,ro),somo,header};
}
function orcaEnd(lines){
  const end=lastIndex(lines,/^\s*\*+\s*ORCA TERMINATED NORMALLY\s*\*+\s*$/i);
  if(end<0||end<lines.length-6||lastIndex(lines,/^\s*\*+\s*ORCA TERMINATED NORMALLY/i,0,end)>=0)fail();
  // A short partial job after this marker must not make the previous
  // energy look current. Accept only the observed timing summaries.
  const tail=lines.slice(end+1).map(s=>s.trim()).filter(Boolean);
  if(tail.length&&!/^TOTAL RUN TIME:\s*(?:\d{1,10}\s+days?\s+\d{1,3}\s+hours?\s+\d{1,3}\s+minutes?\s+\d{1,3}\s+seconds?\s+\d{1,5}\s+msec|\d{1,12}(?:\.\d{1,6})?\s+s)$/i.test(tail[0]))fail();
  // A wrapper can print a single date after the program's timing line.
  // No free-form suffix, status message or second job is accepted.
  if(tail.length===2&&/^Finished at (?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)  ?(?:0?[1-9]|[12]\d|3[01]) (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d [A-Z]{2,5} \d{4}$/.test(tail[1]))return end;
  if(tail.length>1&&(tail.length!==3||!/^slurmID:\s*\d{1,20}$/i.test(tail[1])||
     !/^totalRuntime\[s\]:\s*\d{1,12}(?:\.\d{1,9})?$/i.test(tail[2])))fail();
  return end;
}
// ORCA may retain a complete geometry in the preceding optimization
// cycle even if the final coordinates are missing. Never pair those
// centres with a later energy, including in coordinate-only previews.
function orcaGeometry(lines,start,end,energy){
  // A FlipSpin run starts from a high-spin reference, then reoptimizes
  // the density at another Ms. Neither the initial multiplicity nor
  // 2*Ms+1 identifies the spin of that broken-symmetry determinant.
  // The coordinate-only path can seed a new input deck, so guard it too.
  if(lastIndex(lines,/^\s*(?:FLIP-SPIN BROKEN SYMMETRY|After flipping the spin we have:|Broken Symmetry SCF calculation|BROKEN SYMMETRY MAGNETIC COUPLING ANALYSIS)\s*$/i,start,end)>=0)
    throw Error(tr('此输出含破缺对称计算，不能把初始多重度用于最终结果。请单独导入坐标并核对电子态。'));
  const pos=lastIndex(lines,/^\s*CARTESIAN COORDINATES \(ANGSTROEM\)\s*$/i,start,end);
  const stage=/^\s*[*#=|+-]*\s*(?:THE OPTIMIZATION HAS CONVERGED\b|FINAL ENERGY EVALUATION\b|GEOMETRY OPTIMIZATION CYCLE\s+\d+\b)/i;
  if(pos>=0&&(pos>=energy||lastIndex(lines,finalO,pos+1,energy)>=0||
      lastIndex(lines,stage,pos+1,energy)>=0))fail();
  return pos;
}
function orca(lines,full){
  const end=orcaEnd(lines);
  if(lastIndex(lines,/SCF NOT CONVERGED|SCF DID NOT CONVERGE|Error termination|The optimization did not converge|^\s*CASSCF RESULTS|^\s*ORCA finished by error/i)>=0)fail();
  const table=lastIndex(lines,/^\s*ORBITAL ENERGIES\s*$/,0,end),energy=lastIndex(lines,finalO,0,end);
  if(table<0||energy<=table)fail();
  const total=orcaTotal(lines[energy]);
  const segment=lastIndex(lines,/^\s*COMPOUND JOB\s+\d+\s*$/i,0,end),start=Math.max(0,segment);
  if(segment>table||lastIndex(lines,finalO,table,energy)>=0)fail();
  const pos=orcaGeometry(lines,start,end,energy);
  const up=lastIndex(lines,/^\s*SPIN UP ORBITALS\s*$/,table,energy);
  const down=lastIndex(lines,/^\s*SPIN DOWN ORBITALS\s*$/,table,energy);
  if((up<0)!==(down<0)||up>=0&&(up>table+5||up>=down))fail();
  const ro=up<0&&lastIndex(lines,/^\s*(?:Hartree-Fock type\s+HFTyp\s+\.{2,}\s*RO(?:HF|KS)\b|\|\s*\d+>\s*![^!]*\bRO(?:HF|KS)\b)/i,start,table)>=0;
  const tables=up<0?[orcaTable(lines,table+1,energy,2,ro)]:
    [orcaTable(lines,up+1,down,1),orcaTable(lines,down+1,energy,1)];
  const frontiers=tables.map(t=>t.row),somo=ro?tables[0].somo:undefined;
  const electrons=/^\s*Number of Electrons\s+NEL\s+\.{2,}\s*(\d+)\s*$/i;
  const electronsAt=lastIndex(lines,electrons,start,table),nel=lines[electronsAt]?.match(electrons);
  const mult=/^\s*Multiplicity\s+Mult\s+\.{2,}\s*(\d+)\s*$/i;
  const spin=lines[lastIndex(lines,mult,Math.max(0,segment),table)]?.match(mult);
  const a=frontiers[0][0],b=frontiers[1]?.[0]??(ro?a-somo.length:a);
  if(ro&&(!nel||!spin||!somo.length||somo.length>20)||(nel&&+nel[1]!==a+b)||(spin&&a-b!==+spin[1]-1))fail();
  const ret={engine:'ORCA',frontiers,tableLines:tables.map(t=>t.header+1)};
  if(pos>table||lastIndex(lines,/^\s*The optimization has not yet converged/i,energy,end)>=0)fail();
  if(!full){
    jobMass(lines,{gaussian:false,start,end,energyAt:energy,geomAt:pos});
    return ro?{...ret,somo}:ret;
  }
  if(pos<0)throw Error(tr('未找到可核对的坐标。轨道能级只供比较。'));
  if(!/^\s*-{4,}/.test(lines[pos+1]))fail();
  const centres=[];
  for(let i=pos+2;i<table&&lines[i].trim();i++){
    if(centres.length>=320)fail();
    centres.push(point(lines[i]));
  }
  const value=re=>{
    const m=lines[lastIndex(lines,re,Math.max(segment,0),table)]?.match(re);
    if(!m)fail();
    return scalar(m[1]);
  };
  const totalCharge=/^\s*Total Charge\s+Charge\s+\.{2,}\s*(-?\d+)\s*$/;
  const charge=value(totalCharge),chargeAt=lastIndex(lines,totalCharge,start,table);
  const multiplicity=value(mult);
  const opt=lastIndex(lines,/THE OPTIMIZATION HAS CONVERGED/i,Math.max(segment,0),end);
  const optAt=pos>opt?opt:-1;
  const ordinal=segment>=0?Number(lines[segment].trim().split(/\s+/).at(-1)):1;
  const mass=jobMass(lines,{gaussian:false,start,end,atoms:centres,energyAt:energy,geomAt:pos});
  const analysis=externalDetails(lines,{gaussian:false,start,end,job:ordinal,energyAt:energy,energy:total,
    levelAt:tables[0].header,geomAt:pos,stateAt:lastIndex(lines,mult,start,table),wave:ro?'RO':up<0?'R':'U',
    somo,optAt,atoms:centres,mass,charge,multiplicity,chargeAt,electrons:a+b,electronsAt});
  return {...ret,centres,charge,multiplicity,geometry:optAt>=0?'opt':'final',analysis};
}

function parse(text,full){
  const lines=linesFrom(text);
  if(termG.test(lines.at(-1)))return gaussian(lines,full);
  return orca(lines,full);
}
function fullCalculation(text,digest){
  const {tableLines,...raw}=parse(text,true);
  return {item:calculationRecord({...raw,digest,label:''}),tableLines};
}
export function readCalculation(text,digest=''){
  return fullCalculation(text,digest).item;
}
// The archive records the start of the whole orbital block. The quick
// comparison has one row per spin and can retain each print's own line
// without extending the document format or storing any raw input.
export function readOrbitalTables(text,digest=''){
  try{return fullCalculation(text,digest);}
  catch(err){if(err?.massIssue)throw err;}
  const raw=parse(text,false);
  return {levels:energyLog(text,raw),tableLines:raw.tableLines};
}
// Deliberate, read-only fallback. The object does not satisfy the archive
// schema and contains no presumed optimization, orbitals or total energy.
function coordinates(text,digest,review){
  const lines=linesFrom(text);
  let engine,centres,geometryLine,charge,multiplicity,mass;
  if(termG.test(lines.at(-1))){
    const job=gaussianJob(lines),{start,end,state,scf}=job;
    if(!state)fail();
    const {atoms,pos}=gaussianCoordinates(lines,start,end);
    mass=gaussianMass(lines,job,atoms,review);
    if(pos>scf&&!samePositions(atoms,gaussianCoordinates(lines,start,scf).atoms))fail();
    engine='Gaussian';centres=atoms;geometryLine=pos+1;charge=+state[1];multiplicity=+state[2];
  }else{
    const end=orcaEnd(lines);
    const start=Math.max(0,lastIndex(lines,/^\s*COMPOUND JOB\s+\d+\s*$/i,0,end));
    if(lastIndex(lines,/SCF NOT CONVERGED|SCF DID NOT CONVERGE|Error termination|The optimization did not converge|ORCA finished by error/i,start,end)>=0)fail();
    const energy=lastIndex(lines,finalO,start,end);
    const pos=orcaGeometry(lines,start,end,energy);
    if(pos<0||energy<=pos||!/^\s*-{4,}/.test(lines[pos+1]))fail();
    orcaTotal(lines[energy]);
    // Unlike the full reader, this preview has no orbital counts or
    // discrepancy record. Do not carry a stale charge or spin through
    // a new SCF section. Older trajectories can share one header.
    const block=lastIndex(lines,/^\s*SCF SETTINGS\s*$/i,start,energy);
    const from=Math.max(start,block,lastIndex(lines,/FINAL ENERGY EVALUATION AT THE STATIONARY POINT/i,start,energy));
    const read=(label,re)=>{
      let value;
      for(let i=from;i<energy;i++)if(label.test(lines[i])){
        const v=scalar(lines[i].match(re)?.[1]);
        if(value!==undefined&&v!==value)fail();
        value=v;
      }
      if(value===undefined)fail();
      return value;
    };
    charge=read(/^\s*Total Charge\s+Charge\b/i,/^\s*Total Charge\s+Charge\s+\.{2,}\s*(-?\d+)\s*$/i);
    multiplicity=read(/^\s*Multiplicity\s+Mult\b/i,/^\s*Multiplicity\s+Mult\s+\.{2,}\s*(\d+)\s*$/i);
    engine='ORCA';centres=[];geometryLine=pos+1;
    for(let i=pos+2;i<energy&&lines[i].trim();i++){
      if(centres.length>=320)fail();
      centres.push(point(lines[i]));
    }
    mass=jobMass(lines,{gaussian:false,start,end,atoms:centres,energyAt:energy,geomAt:pos},review);
  }
  stateCheck(centres,charge,multiplicity);
  return {engine,centres,charge,multiplicity,geometry:'final',geometryLine,frontiers:[],digest,label:'',
    ...(mass.review?{massReview:mass.review}:{mass})};
}
export function readLogCoordinates(text,digest=''){
  return coordinates(text,digest,false);
}
// Only the explicit independent viewer may request a mass-labelled preview.
// Its shape is rejected by the archive schema and the ordinary export path.
export function readIndependentLog(text,digest='',coordinatesOnly=false){
  if(!coordinatesOnly){
    try{return readCalculation(text,digest);}
    catch(e){if(!e.massIssue)throw e;}
  }
  return coordinates(text,digest,true);
}
export function readEnergyLog(text){
  return energyLog(text,parse(text,false));
}
function energyLog(text,{engine:source,frontiers,somo}){
  const scope=/\bOpenDraw - Unassigned candidate geometry\b/i.test(text)?{candidate:true}:{};
  if(frontiers.length===2)return {source,...scope,spins:frontiers.map(([,homo,lumo],i)=>({spin:i?'β':'α',homo,lumo,gap:lumo-homo}))};
  const [,homo,lumo]=frontiers[0];
  return {source,...scope,homo,lumo,gap:lumo-homo,...(somo?{somo}:{})};
}
