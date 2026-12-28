import {propertyRows} from './quantum-properties.js';
import {tr,listSep,paren,colon} from './locale-core.js';
import {tabular} from './analysis.js';
import {thermalNames,vibrationSummary,relativeEnergies,comparisonDetails,hartreeKcal,energyConflict,currentReview,outputStateValues} from './calculation-evidence.js';
import {solventSymbol} from './calculation-deck.js';
import {matchCoordinates} from './calculation-match.js';
import {massNotice,oldMass} from './calculation-mass.js';
import {displayNumber as minus} from './display-precision.js';

export const spatialOpen=r=>r.analysis?.wave==='RO'||r.local?.unpaired>0&&!r.local.beta;
export const frontierSpin=(r,i)=>r.frontiers.length===2?(i?'β':'α'):spatialOpen(r)?'SOMO':'';
const energyName=a=>a.energyKind==='SCF'?'SCF':a.energyKind==='excited'?'CIS / TD-DFT'+(a.root?' #'+a.root:''):'FINAL SINGLE POINT';
const spindata=r=>r.analysis?.somo??(r.local?.unpaired&&!r.local.beta?r.local.levels.slice(r.frontiers[0][0]-r.local.unpaired,r.frontiers[0][0]):[]);
const spinLabel=s=>({singlet:'S',triplet:'T',doublet:'D',quartet:'Q',other:'—'})[s];
const sourceText=a=>[a.settings.version,a.wave,a.settings.method,a.settings.basis,a.settings.dispersion==='default'?'':a.settings.dispersion,
  a.settings.medium==='unknown'?tr('介质待核对'):a.settings.medium==='gas'?tr('气相'):a.settings.medium,solventSymbol(a.settings.solvent)].filter(Boolean).join(' / ');

function calculationRows(r,{independent=false,reference=null}={}){
  if(r.massReview)throw Error(massNotice());
  const rows=[['Source',r.engine],['Geometry',r.geometry],['Charge',r.charge],['Multiplicity',r.multiplicity]];
  if(r.archivedFrom)rows.push(['Scope','Previous structure only']);
  if(independent)rows.push(['Scope','Unassigned candidate only']);
  if(r.geometryLine)rows.push(['Coordinates only, source line',r.geometryLine]);
  if(r.digest)rows.push(['Source SHA-256',r.digest]);
  const assign=r.assignment;
  if(assign){
    rows.push(['State source',assign.source],['Canvas charge',assign.canvasCharge],['Canvas multiplicity',assign.canvasMultiplicity??'unassigned']);
    if(assign.declaredMultiplicity!=null){
      // XYZ carries coordinates, not an authoritative state. Input fields
      // may simply have inherited the current drawing's defaults.
      const label=assign.source==='input'?'Input':'Confirmed';
      rows.push([label+' charge',assign.declaredCharge],[label+' multiplicity',assign.declaredMultiplicity]);
    }
  }else if(r.engine==='XYZ')rows.push(['State source','input']);
  if(r.solvent!=null)rows.push(['Solvent',r.solvent?'ALPB '+r.solvent:'gas'],['Energy (Eh)',r.energy],['Dipole (D)',r.dipole]);
  const a=r.analysis,l=r.local;
  const mass=a?.mass??r.mass;
  if(oldMass(r))rows.push(['Warning','Legacy record: atomic masses not checked. Reimport the original output.']);
  if(mass){
    rows.push(['Mass evidence',mass.kind]);
    if(mass.rows)rows.push(['Atom','Element','Mass (u)','Source line'],
      ...mass.rows.map(([at,m],i)=>[i+1,r.centres[i][0],m,at]));
    if(mass.total)rows.push(['Total mass (u)',mass.total[1],mass.total[0]]);
  }
  if(a){
    const s=a.settings;
    rows.push(['Program version',s.version],['Job',a.job],['Job lines',a.firstLine,a.lastLine],
      ['Coordinates line',a.geometryLine],['State line',a.stateLine],['Orbital table line',a.levelLine],['Reference type',a.wave],
      ['Method',s.method],['Basis',s.basis],['Dispersion',s.dispersion],['Medium',s.medium],['Solvent',s.solvent],
      ['Energy source',energyName(a)],[a.energyLineChecked?'Reported energy (Eh)':'Reported value (unit unverified)',a.energy,a.energyLine]);
    if(!a.energyLineChecked)rows.push(['Warning','Reimport the original output to check the energy unit and input electronic state.']);
    else if(!currentReview(a))rows.push(['Warning','Earlier verification rules. Reimport the original output before comparing energies.']);
    if(a.reviewRevision)rows.push(['Verification revision',a.reviewRevision]);
    if(a.scf){
      const p=a.scf;
      rows.push(['Orbital basis line',p.basisLine],['Input state line',p.inputLine],
        ['Final SCF settings line',p.settingsLine],['SCF convergence line',p.convergedLine],
        ['SCF total (Eh)',p.total[1],p.total[0]],['SCF total (eV, printed)',p.eV,p.total[0]]);
      if(p.integrated)rows.push(['SCF after final integration (Eh)',p.integrated[1],p.integrated[0]]);
      if(p.d4)rows.push(['D4 model line',p.modelLine],['Composite method line',p.compositeLine],
        ['D4 correction (Eh)',p.d4[1],p.d4[0]],['gCP correction (Eh)',p.gcp[1],p.gcp[0]]);
    }
    if(a.sourceReview?.settingsLines)rows.push(['Check final SCF settings at lines',...a.sourceReview.settingsLines]);
    if(a.sourceReview?.outputState){
      const ref=outputStateValues(r);
      for(const [key,at,value,other] of a.sourceReview.outputState)
        rows.push(['Conflicting final SCF output',key,value,at,ref[key],other]);
    }
    if(energyConflict(a))rows.push(['Electronic energy conflict','Check both source lines before comparing energies',a.energyLine,a.thermal.electronic[0]]);
    const basis=a.sourceReview?.basis,state=a.sourceReview?.state;
    if(basis)rows.push(['Basis conflict','Route',s.basis,s.routeLine,'Orbital basis',basis[1],basis[0]]);
    if(state){
      if(state[1]!==r.charge)rows.push(['Charge conflict','Input',state[1],state[0],'Output',r.charge,state[3]]);
      if(state[2]!==r.multiplicity)rows.push(['Multiplicity conflict','Input',state[2],state[0],'Output',r.multiplicity,a.stateLine]);
    }
    if(s.routeLine)rows.push(['Settings line',s.routeLine]);
    if(s.response)rows.push(['Requested response',s.response.type,s.response.line],
      ['Requested roots',s.response.states,s.response.statesLine]);
    if(a.optLine)rows.push(['Optimization convergence line',a.optLine]);
    if(a.repeatLine)rows.push(['Same-job repeated SCF line',a.repeatLine]);
    if(a.warnings)rows.push(['Check original output',...a.warnings]);
    if(a.thermal){
      rows.push([],['Thermochemistry',s.statistical??'model not identified'],['Quantity','Value','Source line']);
      for(const [k,[line,v]] of Object.entries(a.thermal))rows.push([thermalNames[k],v,line]);
      const p=a.protocol;
      if(p)rows.push(['Frequency scale (applied)',p.scale[1],p.scale[0]],
        ['Cut-off (cm^-1)',p.cutoff[1],p.cutoff[0]],['QRRHO reference (cm^-1)',p.reference[1],p.reference[0]],
        ['Quasi RRHO','True',p.quasiLine],['Zero modes in 3N prefix',p.projected,a.modes[0][0]]);
      const b=p?.balance;
      if(b)rows.push(['First vibrational mode (0-based)',b.first[1],b.first[0]],
        ['Vibrations considered',b.count[1],b.count[0]],['Point group',b.symmetry[1],b.symmetry[0]],
        ['Rotational symmetry number',b.symmetry[2],b.symmetry[0]],['H - U (Eh)',b.work[1],b.work[0]],
        ['T*S (Eh)',b.ts[1],b.ts[0]],['-T*S (Eh)',b.minusTS[1],b.minusTS[0]]);
    }
    if(a.modes){
      const v=vibrationSummary(r);
      rows.push([],['Frequency list',v.complete?'complete':'check modes'],['Reported negative modes',v.imaginary],
        ['Lowest reported vibration (cm^-1)',v.minimum],['Mode','Wavenumber (cm^-1)','Source line','Classification'],
        ...a.modes.map(([line,x],i)=>[r.engine==='ORCA'?i:i+1,x,line,i<v.projected?'translation/rotation':'']));
    }
    if(a.dipoles){
      rows.push([],['Density','Origin','Component unit','X','Y','Z','Magnitude (D)','Source line'],
        ...a.dipoles.map(d=>[d.density,d.origin,d.unit,...d.vector,d.debye,d.line]));
      if(r.charge)rows.push(['Dipole reference','Charged system, origin-dependent']);
    }
    if(a.transitions)rows.push([],['Excited state','Spin','Excitation (eV)','Wavelength (nm)','f (electric dipole)','State line','Intensity line'],
      ...a.transitions.map(([line,i,s,e,nm,f,src])=>[i,s,e,nm,f,line,src]));
    const delta=reference&&relativeEnergies(r,reference);
    if(delta){
      rows.push([],['Reference SHA-256',reference.digest],['Reference E (Eh)',reference.analysis.energy],
        ['1 Eh (kcal/mol)',hartreeKcal],['E - E_ref (kcal/mol)',delta.energy]);
      if(delta.gibbs!=null)rows.push(['Reference G (Eh)',reference.analysis.thermal.g[1]],['G - G_ref (kcal/mol)',delta.gibbs]);
    }
  }
  if(l){
    if(l.engineDigest)rows.push(['Engine SHA-256',l.engineDigest]);
    if(l.replayDigest)rows.push(['Replay data SHA-256',l.replayDigest]);
    if(l.source)rows.push(['Initial geometry',l.source]);
    rows.push(...propertyRows(l,r.centres,r.energy,r.frontiers[0][2]-r.frontiers[0][1]));
    if(l.geometry)rows.push(['GFN2-xTB job',l.geometry]);
    if(l.temperature!=null)rows.push(['Electronic temperature (K)',l.temperature]);
    if(l.unpaired!=null)rows.push(['Requested unpaired electrons',l.unpaired]);
    if(l.dipoleAU)rows.push(['Dipole components (a.u.)',...l.dipoleAU]);
    if(l.initialXYZ)rows.push([],['Input atom','Element','Initial X (Å)','Initial Y (Å)','Initial Z (Å)'],
      ...l.initialXYZ.map((p,i)=>[i+1,r.centres[i][0],...p]));
    if(l.levels||l.occupation)for(const [k,b] of (l.beta?[l,l.beta]:[l]).entries()){
      rows.push([],[l.beta?(k?'β MO':'α MO'):'Spatial MO','Energy (eV)','Occupation'],
        ...(b.levels||b.occupation).map((_,i)=>[i+1,b.levels?.[i],b.occupation?.[i]]));
    }
  }
  if(r.frontiers.length)rows.push([],['Spin','Occupied',spatialOpen(r)?'Highest SOMO (eV)':'HOMO (eV)','LUMO (eV)','Gap (eV)'],
    ...r.frontiers.map(([n,a,b],i)=>[frontierSpin(r,i),n,a,b,b-a]));
  const somo=spindata(r);
  if(somo.length)rows.push([],['Singly occupied MO','Energy (eV)'],...somo.map((x,i)=>[r.frontiers[0][0]-somo.length+1+i,x]));
  rows.push([],['Atom','Element','X (Å)','Y (Å)','Z (Å)',...(l?.charges?['Partial charge (e)']:[])],
    ...r.centres.map((row,i)=>[i+1,...row,...(l?.charges?[l.charges[i]]:[])]));
  return rows;
}
export function calculationTable(r,options){
  const text=tabular(calculationRows(r,options));
  if(!options?.csv)return text;
  // tabular() sanitizes formula-like prefixes and embedded line separators.
  const escape=s=>/[",]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
  return '\uFEFF'+text.split('\r\n').map(row=>row.split('\t').map(escape).join(',')).join('\r\n');
}

// Display formatting is deliberately separate from calculationRows().
export const hartreeUnit=h=>h('span',{class:'scientific-symbol'},'E',h('sub',{},'h'));
export function addResultDetails(h,preview,r){
  const a=r.analysis,l=r.local;
  const note=(value,warning=false)=>h('p',{class:warning?'warntext':'hint'},value);
  const details=(caption,...nodes)=>h('details',{class:'method-details'},h('summary',{},caption),...nodes);
  const table=(head,rows,alignValues=false)=>{
    // Line up decimal marks without rounding source values or padding
    // reported integers with spurious trailing zeroes.
    const digits=v=>typeof v==='number'&&/^-?\d+\.\d+$/.test(String(v))?String(v).split('.')[1].length:0;
    const width=alignValues?rows.reduce((n,row)=>Math.max(n,digits(row[1])),0):0;
    const value=(v,i)=>{
      if(typeof v!=='number')return v??'—';
      const s=minus(v);
      if(/e/i.test(String(v)))return h('span',{title:String(v)},s);
      if(!width||i!==1)return s;
      // Keep one uninterrupted text run for copying and screen readers.
      const fraction=digits(v);
      return h('span',{class:fraction?'qc-decimal':'qc-decimal qc-integer',
        style:{paddingInlineEnd:(width-fraction)+'ch'}},s);
    };
    const line=(tag,values)=>h('tr',{},values.map((v,i)=>h(tag,{},value(v,i))));
    return h('div',{class:'qc-table-wrap'},
      h('table',{class:'mo-table'},h('thead',{},line('th',head)),h('tbody',{},rows.map(v=>line('td',v)))));
  };
  const somo=spindata(r);
  if(somo.length)preview.append(note('SOMO  /  eV     '+somo.map(minus).join(' · ')));
  const mass=r.massReview??a?.mass??r.mass;
  if(mass?.rows){
    const view=details(tr('原子质量')+paren('m / u'),table(['#',tr('元素'),tr('同位素'),'m / u',tr('来源行')],
      mass.rows.map(([line,m],i)=>[i+1,r.centres[i][0],mass.isotopes?.[i]||'—',m,line])));
    view.open=!!r.massReview;
    preview.append(view);
  }
  if(l){
    const info=[l.source,l.geometry==='opt'?'GFN2-xTB Opt':l.geometry==='sp'?'SP':'',
      l.temperature!=null?'Tₑ = '+l.temperature+' K':'',l.unpaired!=null?'U = '+l.unpaired:''].filter(Boolean).join(' · ');
    const data=details(tr('来源与计算条件'),note(info));
    if(l.initialPoint){
      const gap=r.frontiers[0][2]-r.frontiers[0][1];
      data.append(table(['', 'Δε / eV','E / Eₕ'],[
        [tr('初始'),l.initialPoint.gap,l.initialPoint.energy],[tr('优化后'),gap,r.energy],
        ['Δ',gap-l.initialPoint.gap,r.energy-l.initialPoint.energy]]));
    }
    if(l.dipoleAU)data.append(note('μ (a.u.)    '+l.dipoleAU.map(minus).join('   ')));
    if(l.charges)data.append(table(['#',tr('元素'),'q / e'],l.charges.map((x,i)=>[i+1,r.centres[i][0],x])));
    if(l.initialXYZ)data.append(details(tr('优化前坐标')+'  /  Å',table(['#',tr('元素'),'X','Y','Z'],
      l.initialXYZ.map((p,i)=>[i+1,r.centres[i][0],...p]))));
    if(l.levels||l.occupation)for(const [k,b] of (l.beta?[l,l.beta]:[l]).entries()){
      data.append(table([l.beta?(k?'β MO':'α MO'):'MO','eV',tr('占据数')],(b.levels||b.occupation).map((_,i)=>[i+1,b.levels?.[i],b.occupation?.[i]])));
    }
    if(l.engineDigest)data.append(note('SHA-256   '+l.engineDigest));
    if(l.replayDigest)data.append(note(tr('复绘数据')+' SHA-256   '+l.replayDigest));
    if(r.charge&&l.dipoleAU)data.append(note(tr('带电体系的偶极矩取决于坐标原点。')));
    preview.append(data);
  }
  if(!a)return;
  // ORCA's final total can include dispersion, gCP or other corrections.
  // Use a specific state label only when the log parser verified the sum.
  const name=a.energyKind==='excited'?tr('激发态总能'):a.energyKind==='SCF'?tr('电子能'):tr('总能量');
  const source=a.energyKind==='final'?'FINAL SINGLE POINT ENERGY':energyName(a);
  if(!a.energyLineChecked)preview.append(note(tr('旧记录缺少能量单位和输入电子态的核对信息。请重新导入原始输出后再比较。'),true));
  else if(!currentReview(a))preview.append(note(tr('这条记录使用旧核对规则。请重新导入原始输出后再比较能量。'),true));
  preview.append(h('div',{class:'hint qc-energy',title:source},name+paren(source)+'  '+minus(a.energy)+' ',
    a.energyLineChecked?hartreeUnit(h):tr('待核对')));
  const src=details(tr('来源与计算条件'),note(sourceText(a)),
    note(tr('作业 {0}，第 {1}–{2} 行',a.job,a.firstLine,a.lastLine)),
    note(tr('坐标 {0} 行，电子态 {1} 行，能量 {2} 行，轨道 {3} 行',a.geometryLine,a.stateLine,a.energyLine,a.levelLine)));
  const response=a.settings.response;
  if(a.scf){
    const p=a.scf;
    src.append(table([tr('项目'),'Eh',tr('来源行')],[['SCF',minus(p.total[1]),p.total[0]],
      ...(p.d4?[['D4',minus(p.d4[1]),p.d4[0]],['gCP',minus(p.gcp[1]),p.gcp[0]]]:[])]));
  }
  if(response)src.append(note(tr('输入请求 {0}，态数 {1}。原文第 {2}、{3} 行。',response.type,response.states,response.line,response.statesLine)));
  if(a.repeatLine)src.append(note(tr('末次自洽计算未重印轨道表，沿用同一作业中几何、方法与能量一致的上一张表。')));
  if(a.optLine)src.append(note(tr('优化收敛见第 {0} 行。仅凭收敛不能确认极小值。',a.optLine)));
  if(a.dipoles){
    src.append(table([tr('来源行'),tr('密度'),'X','Y','Z',tr('单位'),'|μ| / D'],a.dipoles.map(d=>[
      d.line,d.density==='unassigned'?'—':d.density,...d.vector,d.unit,d.debye])));
    if(r.charge)src.append(note(tr('带电体系的偶极矩取决于坐标原点。')));
  }
  if(r.digest)src.append(note('SHA-256   '+r.digest));
  if(a.warnings){
    // Keep stable diagnostic keys in the data export, but use familiar
    // terms for the researcher inspecting the record.
    const labels={vibrations:tr('振动频率'),thermo:tr('热化学'),temperature:tr('温度和压力'),
      dipole:tr('偶极矩'),transitions:tr('电子跃迁'),entropy:tr('转动熵'),basis:tr('基组'),
      settings:tr('来源与计算条件'),state:tr('电子态'),'input-state':tr('输入设置')+' · '+tr('电子态'),
      'output-state':tr('输出值')+' · '+tr('电子态'),multiple:tr('作业范围'),'scf-total':'SCF · '+tr('总能量')};
    src.append(note(tr('部分输出需核对原文。已限制相关比较。')+'   '+a.warnings.map(k=>labels[k]).join(listSep()),true));
  }
  preview.append(src);
  if(a.sourceReview?.basis||a.sourceReview?.state){
    const {basis,state}=a.sourceReview,rows=[];
    const cell=(v,line)=>h('span',{},typeof v==='number'?minus(v):v,h('small',{},tr('第 {0} 行',line)));
    if(basis)rows.push([tr('基组'),cell(a.settings.basis,a.settings.routeLine),cell(basis[1],basis[0])]);
    if(state&&state[1]!==r.charge)rows.push([tr('电荷'),cell(state[1],state[0]),cell(r.charge,state[3])]);
    if(state&&state[2]!==r.multiplicity)rows.push([tr('自旋多重度'),cell(state[2],state[0]),cell(r.multiplicity,a.stateLine)]);
    preview.prepend(h('div',{class:'qc-conflicts'},note(tr('输入与输出不一致。请核对原文，暂不比较 ΔE 和 ΔG。'),true),
      table([tr('项目'),tr('输入设置'),tr('输出值')],rows)));
  }
  if(a.sourceReview?.settingsLines){
    const where=a.sourceReview.settingsLines.map(n=>tr('第 {0} 行',n)).join(listSep());
    preview.prepend(note(tr('请核对末次 SCF 设置（{0}）。暂不比较 ΔE 和 ΔG。',where),true));
  }
  if(a.sourceReview?.outputState){
    const ref=outputStateValues(r),labels={charge:tr('电荷'),multiplicity:tr('自旋多重度'),electrons:'NEL'};
    for(const [key,at,value,other] of a.sourceReview.outputState)
      preview.prepend(note(tr('末次 SCF 的{0}不一致。第 {1} 行为 {2}，第 {3} 行为 {4}。暂不比较 ΔE 和 ΔG。',
        labels[key],at,minus(value),other,minus(ref[key])),true));
  }
  if(energyConflict(a))
    preview.append(note(tr('主结果与热化学表中的电子能不一致。请核对第 {0} 和第 {1} 行，暂不比较 ΔE 和 ΔG。',a.energyLine,a.thermal.electronic[0]),true));
  else if(a.warnings?.includes('thermo'))
    preview.append(note(tr('热化学数据不完整或相互矛盾。已保留可读数值，不计算 ΔG。'),true));
  if(a.modes){
    const {projected,complete,imaginary,minimum}=vibrationSummary(r);
    const head=complete?tr('最低振动频率 {0} cm⁻¹，虚频（负值）{1} 个',minus(minimum),imaginary):tr('振动模式需核对');
    const info=details(head,note(tr('振动模式中的负值均计为虚频，不设阈值。请核对平动、转动、低频及振动方向。虚频个数不足以判定极小值或过渡态。')),
      table(['#','cm⁻¹',tr('来源行')],a.modes.map(([line,v],i)=>[String(r.engine==='ORCA'?i:i+1)+(i<projected?' T/R':''),v,line]),true));
    if(!complete||minimum<=0)info.firstElementChild.className='warntext';
    preview.append(info);
  }
  if(a.thermal){
    const ratio=s=>h('span',{},s+' / ',hartreeUnit(h));
    const tags={temperature:'T / K',pressure:'P / atm',electronic:ratio('E'),zpe:ratio('ZPE'),dU:ratio('(U − E)'),dH:ratio('(H − E)'),
      dG:ratio('(G − E)'),ezpe:ratio('(E + ZPE)'),u:ratio('U'),h:ratio('H'),g:ratio('G')};
    const values=Object.entries(a.thermal).map(([key,[line,v]])=>[tags[key],v,line]),p=a.protocol;
    if(p)values.push(['ν / ν₀',p.scale[1],p.scale[0]],['ν(cut) / cm⁻¹',p.cutoff[1],p.cutoff[0]],
      ['ν(ref) / cm⁻¹',p.reference[1],p.reference[0]],['T/R',p.projected,a.modes[0][0]]);
    const b=p?.balance;
    if(b)values.push(['N(vib)',b.count[1],b.count[0]],['σ(rot) · '+b.symmetry[1],b.symmetry[2],b.symmetry[0]],
      [ratio('(H − U)'),b.work[1],b.work[0]],[ratio('TS'),b.ts[1],b.ts[0]]);
    preview.append(details([tr('热化学'),a.settings.statistical].filter(Boolean).join(' · '),
      table([tr('物理量'),tr('数值'),tr('来源行')],values,true)));
  }
  const measured=(v,places)=>{
    if(v==null)return '—';
    const printed=v.toFixed(places);
    return h('span',{title:String(v)},minus(v!==0&&(v<.001||Number(printed)===0)?v.toExponential(3):printed));
  };
  if(a.transitions)preview.append(details(tr('激发态')+'   ('+a.transitions.length+')',
    note(tr('激发能与轨道能级差含义不同。缺失的振子强度留空。')),
    note(tr('仅列出输出中可核对的激发与电偶极振子强度。不能据此推断发射、SOC 或 NTO。')),
    table(['#',tr('自旋'),'eV','nm','f',tr('来源行'),'f · '+tr('来源行')],
      a.transitions.map(([line,j,s,e,nm,f,source])=>[j,spinLabel(s),measured(e,4),measured(nm,2),measured(f,6),line,source]))));
}

function freeEnergyNotice({issue,side}){
  const reason={
    medium:tr('非气相计算'),optimization:tr('未确认几何优化收敛'),modes:tr('振动模式不完整或需核对'),
    nonpositive:tr('存在虚频或零频振动'),thermal:tr('热化学数据缺失或相互矛盾'),conditions:tr('温度或压力缺失或需核对'),
    protocol:tr('缺少可核验的热化学模型或校正项'),environment:tr('温度或压力不一致'),mass:tr('原子质量证据不一致'),
    model:tr('热化学模型、频率处理或模式投影不一致')
  }[issue];
  const record=side==='current'?tr('当前'):side==='reference'?tr('参照'):'';
  return tr('未比较 ΔG')+(record?paren(record):'')+colon()+reason;
}

// A user must choose a reference. Only revalidated records of the same
// notebook target can participate; neither archived nor draft rows qualify.
export function comparisonPicker(h,preview,r,rows,target,title){
  const none=()=>null;
  if(!r.analysis||!r.assignment||rows.length<2)return none;
  const pairs=rows.flatMap((ref,i)=>{
    if(ref===r||ref.digest===r.digest)return [];
    const comparison=comparisonDetails(r,ref);
    if(!comparison)return [];
    try{matchCoordinates(target,ref);}catch{return [];}
    return [{i,ref,...comparison}];
  });
  if(!pairs.length){
    preview.append(h('div',{class:'hint'},tr('没有可比的参照记录。请核对方法、基组、电子态和介质。')));
    return none;
  }
  const ref=h('select',{'aria-label':tr('相对能参照'),style:{maxWidth:'100%'}},h('option',{value:''},tr('选择参照记录')),
    ...pairs.map(({i,ref},k)=>h('option',{value:k},title(ref,i))));
  const output=h('div',{class:'qc-delta',role:'status'});
  const chosen=()=>ref.value===''?null:pairs[Number(ref.value)];
  ref.onchange=()=>{
    const item=chosen(),d=item?.delta;
    output.replaceChildren();
    if(!d)return;
    const value=(label,x)=>{
      const signed=v=>label+' = '+(x>0?'+':'')+minus(v)+' kcal/mol';
      return h('span',{title:signed(x)},signed(x&&Math.abs(x)<.0001?x.toExponential(2):x.toFixed(4)));
    };
    output.append(value('ΔE',d.energy),d.gibbs!=null?value('ΔG',d.gibbs):
      h('span',{class:'hint'},freeEnergyNotice(item)));
  };
  preview.append(h('div',{class:'qc-comparison'},h('div',{class:'wf-tools'},
    h('label',{},tr('相对能参照'),ref),h('span',{class:'hint'},tr('当前记录 − 参照记录'))),output));
  return ()=>chosen()?.ref??null;
}
