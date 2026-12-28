// Optional data are read only in the checked final job/geometry. Preserve
// line numbers, not the input route, titles, filenames or arbitrary log text.
import {knownBasis,methods,thermalConsistent,energyConflict,dipoleFactor,vibrationSummary,reviewRevision} from './calculation-evidence.js';
import {orcaBalance} from './calculation-thermal.js';
import {orcaScfEvidence} from './calculation-scf.js';

const number=x=>typeof x==='string'&&x.length<=44&&/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[DE][-+]?\d+)?$/i.test(x)?
  Number(x.replace(/d/i,'E'))+0:NaN;
const bounded=(x,max=1e9)=>Number.isFinite(x)&&Math.abs(x)<max;
const canonical=s=>s?.replace(/-/g,'').toUpperCase();
const methodName=s=>methods.find(m=>canonical(m)===canonical(s?.replace(/^PBE1PBE$/i,'PBE0')));
const basisName=s=>{
  const name=s?.replace(/^def2-?/i,'def2-').replace(/G\*\*$/i,'G(d,p)').replace(/G\*$/i,'G(d)');
  return knownBasis(name)?name.toUpperCase().replace(/^DEF2-/,'def2-'):undefined;
};
const solvents={WATER:'water',H2O:'water',CHCL3:'chcl3',CHLOROFORM:'chcl3',ACETONITRILE:'acetonitrile',
  DMSO:'dmso',DIMETHYLSULFOXIDE:'dmso',TOLUENE:'toluene',THF:'thf',TETRAHYDROFURAN:'thf'};
const medium=s=>Object.hasOwn(solvents,s?.toUpperCase())?solvents[s.toUpperCase()]:undefined;
const routeG=/^\s*#[pnt]?\s*(.+)$/i;
const routeO=/^\s*\|\s*\d+>\s*!\s*(.+)$/;
const gVersion=/^\s*Gaussian\s+(\d{1,2}),\s*Revision\s+([A-Z]\.\d{1,3})\b/i;
const oVersion=/^\s*Program Version\s+(\d{1,2}(?:\.\d{1,3}){1,3}(?:-f\.\d{1,3})?)(?:\s+-\s*RELEASE\s*-)?\s*$/i;

// Read the program's echoed input only. A requested root count is not
// evidence of convergence or of that number of reported transitions.
function responseBlock(lines,start,end){
  let states,statesLine,type,line;
  for(let i=start+1;i<Math.min(end,start+65);i++){
    const m=lines[i].match(/^\s*\|\s*\d+>\s*(.*?)\s*$/);
    if(!m||m[1].length>512)return;
    if(/^end$/i.test(m[1]))return type&&states?{type,line,states,statesLine}:undefined;
    const root=m[1].match(/^NRoots\s+([1-9]\d{0,3})$/i),tda=m[1].match(/^TDA\s+(true|false)$/i);
    if(root){if(states)return;states=+root[1];statesLine=i+1;}
    else if(tda){if(type)return;type=/^true$/i.test(tda[1])?'TDA':'TD';line=i+1;}
    else if(/^(?:TDA|NRoots|SF_TDA|SpinFlip|DoSF)\b/i.test(m[1]))return;
  }
}

function gaussianResponse(token,line){
  const match=token.match(/^(TD|TDA)=?\(([^()]{1,256})\)$/i);
  if(!match)return;
  let states,spin,root;
  for(const arg of match[2].split(',')){
    const n=arg.match(/^NStates=([1-9]\d{0,3})$/i),r=arg.match(/^Root=([1-9]\d{0,3})$/i);
    if(n&&!states)states=+n[1];
    else if(r&&!root)root=+r[1];
    else if(!spin&&/^(?:Singlets|Triplets|50-50)$/i.test(arg))spin=true;
    else return;
  }
  if(states&&(!root||root<=states))return {type:match[1].toUpperCase(),states,line,statesLine:line};
}

function settings(lines,c,warn){
  const {start,end,gaussian,energyAt,levelAt,method}=c;
  const s={},routePattern=gaussian?routeG:routeO;
  const versionPattern=gaussian?gVersion:oVersion;
  let route='',extra=false,printed,physicalSolvent=false,responses=0,model;
  let notedSolvent,custom=false,solventConflict=false,smdInput=false,smdOutput=false,cosmoInput=false,cosmoOutput=false,block=false;
  const noteSolvent=token=>{
    const code=medium(token);
    if(!code||notedSolvent&&notedSolvent!==code)solventConflict=true;
    else notedSolvent=code;
  };
  for(let i=start;i<Math.min(start+1200,end);i++){
    const v=lines[i].match(versionPattern);
    if(v){s.version=v.slice(1).join(' ');break;}
  }
  // Only an internally linked, independently matched optimization and
  // frequency pair can share a program banner. No route settings cross
  // that boundary, even when the geometry happens to be identical.
  if(gaussian&&!s.version&&c.previousStart!==undefined){
    const banners=new Set();
    for(let i=c.previousStart;i<Math.min(c.previousStart+1200,start);i++){
      const v=lines[i].match(gVersion);
      if(v)banners.add(v.slice(1).join(' '));
    }
    if(banners.size===1)s.version=[...banners][0];
  }
  if(!gaussian&&!s.version&&start>0){
    let version,main=false,count=0;
    for(let i=0;i<start;i++){
      const v=lines[i].match(oVersion);
      if(v){version=v[1];count++;}
      if(/^\s*COMPOUND JOB\s+MainJOB\s*$/i.test(lines[i])&&version)main=true;
    }
    if(main&&count===1)s.version=version;
  }
  for(let i=start;i<Math.min(end,gaussian?energyAt:levelAt);i++){
    const line=lines[i];
    if(line.length>8192){extra=true;continue;}
    if(!gaussian&&/^\s*\|\s*\d+>\s*%(?:tddft|cis)\s*$/i.test(line)){
      const spec=responseBlock(lines,i,levelAt);
      if(++responses===1&&spec)s.response=spec;
      else {delete s.response;warn.add('settings');}
    }
    const entry=line.match(routePattern);
    if(entry){
      if(route)extra=true;
      else{
        s.routeLine=i+1;
        route=entry[1];
        if(gaussian){
          let j=i+1;
          for(;j<Math.min(end,i+20)&&!/^\s*-{4,}\s*$/.test(lines[j]);j++){
            if(lines[j].length>512){extra=true;break;}
            // Gaussian breaks long route tokens at the print width.
            route+=lines[j].replace(/^ /,'');
          }
          if(j>=end||!/^\s*-{4,}\s*$/.test(lines[j]??''))extra=true;
        }
      }
    }
    if(gaussian){
      const standard=line.match(/^\s*Standard basis:\s+(\S+)/i);
      if(standard){
        const next=basisName(standard[1]);
        // Multiple identical optimization prints are normal. Only this
        // job is in scope, not a separate, normally terminated precursor.
        if(printed&&next!==printed){warn.add('basis');extra=true;}
        printed=next;
        if(!printed)extra=true;
      }
      if(/Polarizable Continuum Model|Solvent\s*:|Solvent\s+=|^ *PCM results/i.test(line))physicalSolvent=true;
      const pcm=line.match(/^\s*Model\s*:\s*(C-PCM|PCM)\.\s*$/i);
      if(pcm){
        if(model&&model!==canonical(pcm[1]))solventConflict=true;
        model=canonical(pcm[1]);
      }
      const solvent=line.match(/^\s*Solvent\s*:\s*([A-Za-z0-9-]+)\s*,\s*Eps=/i);
      if(solvent)noteSolvent(solvent[1]);
    }else{
      if(/^\s*\|\s*\d+>\s*%(?!PAL\s+NPROCS\s+\d+\s+end\s*$|MAXCORE\s+\d+\s*$)/i.test(line))extra=true;
      const echo=line.match(/^\s*\|\s*\d+>\s*(.*?)\s*$/)?.[1];
      if(echo===undefined||/^end\b/i.test(echo))block=false;
      else if(/^%/.test(echo))block=/^%cpcm$/i.test(echo);
      else if(block){
        if(/^smd\s+true$/i.test(echo))smdInput=true;
        if(/^fepstype\s+COSMO$/i.test(echo))cosmoInput=true;
        const label=echo.match(/^smdsolvent\s+"([A-Za-z0-9-]+)"$/i);
        if(label)noteSolvent(label[1]);
      }
      if(/^\s*CPCM SOLVATION MODEL\s*$/i.test(line))physicalSolvent=true;
      if(/^\s*SMD-CDS solvent descriptors:\s*$/i.test(line))smdOutput=true;
      if(/^\s*Epsilon function type\s+\.{2,}\s*COSMO\s*$/i.test(line))cosmoOutput=true;
      const solvent=line.match(/^\s*Solvent:\s+\.{2,}\s*([A-Za-z0-9-]+)\s*$/i);
      if(solvent){
        physicalSolvent=true;
        if(/^CUSTOM$/i.test(solvent[1])){custom=true;extra=true;}
        else noteSolvent(solvent[1]);
      }
    }
  }
  if(route.length>4096){route='';extra=true;}
  if(gaussian)route=route.replace(/\b(SCRF|TDA|TD)\s*(=?)\s*\(([^()]{1,256})\)/gi,
    (_,key,eq,args)=>key+eq+'('+args.trim().replace(/\s*([,=])\s*/g,'$1')+')');
  // The SCF reference and its orbitals do not represent a correlated
  // total, even when an excited-state table uses the same print layout.
  if(gaussian&&/(?:^|\s)(?:RO|R|U)?(?:CIS|EOMCCSD|CCSD|MP[234])\b/i.test(route)){
    extra=true;warn.add('settings');
  }
  let routeMethod,routeBasis,solventSeen=false,dispersionSeen=false;
  const entries=route.trim().split(/\s+/);
  for(const token of entries){
    if(!token)continue;
    if(gaussian&&/^(?:TD|TDA)\b/i.test(token)){
      const td=gaussianResponse(token,s.routeLine);
      if(++responses===1&&td)s.response=td;
      else {delete s.response;warn.add('settings');}
      continue;
    }
    if(gaussian&&token.includes('/')){
      const m=token.match(/^([a-z0-9-]+)\/([a-z0-9+(),*-]+)$/i);
      if(!m||routeMethod){extra=true;continue;}
      routeMethod=methodName(m[1]);routeBasis=basisName(m[2]);
      // A leading R may belong to the method. Parse an explicit reference
      // only after trying the complete name, and check it against SCF Done.
      if(!routeMethod){
        const ref=m[1].match(/^(RO|U|R)(.+)$/i);
        if(ref){
          routeMethod=methodName(ref[2]);
          if(ref[1].toUpperCase()!==c.wave){warn.add('settings');extra=true;}
        }
      }
      if(!routeMethod||!routeBasis)extra=true;
      continue;
    }
    if(!gaussian&&methodName(token)){
      if(routeMethod)extra=true;
      routeMethod=methodName(token);continue;
    }
    if(!gaussian&&basisName(token)){
      if(routeBasis)extra=true;
      routeBasis=basisName(token);continue;
    }
    const spin=token.match(/^(RO|U|R)(?:HF|KS)$/i);
    if(spin){
      if(spin[1].toUpperCase()!==c.wave){warn.add('settings');extra=true;}
      continue;
    }
    if(/^(?:SP|Opt|Freq|NumFreq|TightSCF|SCF=Tight|NoAutoStart)$/i.test(token))continue;
    if(/^(?:EmpiricalDispersion=G)?D3BJ$/i.test(token)){
      if(dispersionSeen)extra=true;
      s.dispersion='D3(BJ)';dispersionSeen=true;continue;
    }
    if(!gaussian&&/^D4$/i.test(token)){
      // Show a stand-alone D4 correction only when the final electronic
      // step corroborates the request. Parameter details are not archived,
      // so do not use these records for automatic relative energies.
      extra=true;
      if(dispersionSeen){warn.add('settings');continue;}
      let modelLine=0,correction=0;
      for(let i=levelAt+1;i<energyAt;i++){
        if(/^\s*DFTD4\s+V\d{1,3}\.\d{1,3}\.\d{1,3}\s*$/i.test(lines[i]))modelLine=i;
        if(/^\s*Dispersion correction\s+[+-]?\d+\.\d+\s*$/i.test(lines[i]))correction=i;
      }
      if(modelLine&&correction>modelLine)s.dispersion='D4';
      else warn.add('settings');
      dispersionSeen=true;continue;
    }
    const solvent=token.match(gaussian?/^SCRF=\((SMD|CPCM|PCM),Solvent=([a-z0-9-]+)\)$/i:/^(CPCM|SMD)\(([a-z0-9-]+)\)$/i);
    const implicit=gaussian&&token.match(/^SCRF=\(Solvent=([a-z0-9-]+)\)$/i);
    if(implicit&&model&&notedSolvent&&medium(implicit[1])===notedSolvent){
      if(solventSeen)solventConflict=true;
      s.medium=model;s.solvent=notedSolvent;solventSeen=true;extra=true;continue;
    }
    if(solvent){
      if(solventSeen)solventConflict=true;
      s.medium=solvent[1].toUpperCase();
      if(model&&model!==(s.medium==='SMD'?'PCM':s.medium))solventConflict=true;
      const code=medium(solvent[2]);
      if(code)s.solvent=code;else extra=true;
      solventSeen=true;continue;
    }
    if(/^(?:SCRF|CPCM|SMD|ALPB|COSMO)\b/i.test(token)){
      if(solventSeen)solventConflict=true;
      s.medium=/^CPCM$/i.test(token)?'CPCM':'unknown';solventSeen=true;
      delete s.solvent;
    }
    // A checkpoint can carry unprinted settings. Do not silently equate
    // SCRF=Check with gas, even when the dielectric line is missing.
    extra=true;
  }
  // ORCA prints the CPCM model header for SMD as well. Require both
  // the requested option and its output evidence for a block override.
  if(!gaussian&&(smdInput||smdOutput||cosmoInput||cosmoOutput)){
    extra=true;
    if((smdInput||s.medium==='SMD')&&smdOutput&&!cosmoInput&&!cosmoOutput){
      s.medium='SMD';solventSeen=true;
      if(notedSolvent&&!s.solvent)s.solvent=notedSolvent;
    }else if(cosmoInput&&cosmoOutput&&!smdInput&&!smdOutput&&s.medium==='CPCM'){
      s.medium='CPCM/COSMO';delete s.solvent;
    }else solventConflict=true;
  }
  if(solventConflict||custom&&(s.solvent||notedSolvent)||s.solvent&&notedSolvent&&s.solvent!==notedSolvent){
    warn.add('settings');s.medium='unknown';delete s.solvent;extra=true;
  }
  if(physicalSolvent&&!solventSeen){s.medium='unknown';extra=true;}
  if(!s.medium)s.medium=route?'gas':'unknown';
  const actual=gaussian?methodName(method):routeMethod;
  if(actual)s.method=actual;
  if(printed||routeBasis)s.basis=printed??routeBasis;
  if(printed&&routeBasis&&printed!==routeBasis){warn.add('basis');extra=true;}
  if(routeMethod&&actual&&routeMethod!==actual){warn.add('settings');extra=true;}
  if(['wB97X-D','r2SCAN-3c'].includes(actual)){
    if(s.dispersion)extra=true;
    s.dispersion='intrinsic';
    if(actual==='r2SCAN-3c'&&!routeBasis)s.basis='def2-mTZVPP';
  }else if(!s.dispersion&&route&&!extra)s.dispersion='default';
  if(!extra&&routeMethod&&routeMethod===actual&&s.version&&s.basis&&s.dispersion&&
     (s.medium==='gas'||s.solvent)&&!responses)s.checked=true;
  return s;
}

// Inspect only echoed lines in the selected job. Comments end at the
// second # or EOL. A name after xyzfile is never read, stored or resolved.
function echoedState(line){
  const echo=line.match(/^\s*\|\s*\d+>\s*(.*)$/);
  if(!echo)return;
  if(echo[1].length>8192)return /^\s*(?:\*|%coords\b)/i.test(echo[1])?null:undefined;
  // Some outputs append ORCA's end banner to the last echoed input
  // line. Drop only that complete trailing marker, never extra settings.
  const input=echo[1].replace(/[ \t]+\*\*[ \t]+\*{4}END OF INPUT\*{4}[ \t]*$/,'')
    .replace(/#[^#]*(?:#|$)/g,' ').trim();
  if(/^%coords\b/i.test(input))return null; // values may span a parameter block
  const head=input.match(/^\*\s*(xyzfile|xyz|int|internal|gzmt|intfile|gzmtfile|pdbfile)\b/i);
  if(!head)return;
  const m=input.slice(head[0].length).trim().match(/^([+-]?\d{1,5})\s+(\+?\d{1,5})(?:\s+(.+))?$/);
  if(!m||Math.abs(+m[1])>9999||+m[2]<1||+m[2]>9999)return null;
  if(m[3]&&(!/file$/i.test(head[1])||!/^(?:"[^"]+"|[^\s"()]+)$/.test(m[3])))return null;
  return [+m[1]+0,+m[2]];
}
// Components corroborate a requested method, but cannot identify it.
// BLYP and B3LYP can both print B88 + LYP. Only check the known component
// spellings for these methods. Never infer a functional or a spin state.
const orcaComponents={
  B3LYP:['B88','LYP'],BLYP:['B88','LYP'],BP86:['B88','P86'],
  PBE0:['PBE','PBE'],PBE:['PBE','PBE'],'M06-2X':['M062X','M062X']
};
// Corroborated only for the printed M06-2X settings in pinned ORCA
// 6.1.0 outputs (s014, s015, phno2, ts1b). Do not infer a mixing fraction from the
// method's name or reuse these coefficients for a different release.
const printedScaleProfiles={'6.1.0/M06-2X':{SCALHFX:.54,SCALDFX:.46,SCALDFC:1,SCALLDAC:1}};
function checkOrcaSCF(lines,c,s,mark,review){
  // The final SCF block can differ from a guess or an intermediate step.
  const lower=Math.max(c.start,c.geomAt);
  let start=c.levelAt;
  while(start>c.start&&!/^\s*SCF SETTINGS\s*$/i.test(lines[start]))start--;
  const found=/^\s*SCF SETTINGS\s*$/i.test(lines[start]),hasBlock=found&&start>=lower;
  if(!hasBlock)start=lower;
  // A complete earlier block can survive truncation of a later geometry.
  // Keep the printed results, but do not inherit its comparison evidence.
  // A compact single-point transcript can omit the heading. Its state
  // must still follow its geometry; a prior SCF step is never a fallback.
  const corroborate=s.method==='M06-2X'||s.method==='r2SCAN-3c';
  if(!hasBlock&&s.checked&&(corroborate||c.optAt>=0||found))mark('settings');
  const components=orcaComponents[s.method];
  const fields={'total charge':['charge',c.charge,c.chargeAt],multiplicity:['multiplicity',c.multiplicity,c.stateAt],
    'number of electrons':['electrons',c.electrons,c.electronsAt]};
  const profile=printedScaleProfiles[s.version+'/'+s.method],scales=new Set(),settingsLines=new Set(),stateRows=new Map();
  const terms=new Set();
  let reference=false;
  const mismatch=i=>{
    mark('settings');
    if(settingsLines.size<8)settingsLines.add(i+1);
  };
  // A missing declaration in the last SCF section cannot be checked by
  // borrowing a value from a previous optimization step.
  if(c.chargeAt<start||c.stateAt<start||c.electronsAt<start&&(hasBlock||c.electronsAt>=0))mark('output-state');
  // Include explicit state declarations between the orbital print and
  // the reported final energy, but never a mode or a subsequent job.
  for(let i=start;i<c.energyAt;i++){
    const line=lines[i];
    if(i>=c.levelAt&&!/^\s*(?:Total Charge|Multiplicity|Number of Electrons)\s+/i.test(line))continue;
    if(line.length>8192){mismatch(i);continue;}
    const wave=line.match(/^\s*Hartree-Fock type\s+HFTyp\s+\.{2,}\s*(.*?)\s*$/i);
    if(wave){
      reference=true;
      if(wave[1].match(/^(RO|U|R)(?:HF|KS)$/i)?.[1].toUpperCase()!==c.wave)mismatch(i);
    }
    const value=line.match(/^\s*(Total Charge|Multiplicity|Number of Electrons)\s+(?:Charge|Mult|NEL)\s+\.{2,}\s*(.*?)\s*$/i);
    if(value){
      const [key,expected,other]=fields[value[1].toLowerCase()];
      if(!/^[+-]?\d{1,8}$/.test(value[2]))mark('output-state');
      else if(+value[2]!==expected){
        mark(other>=start?'state':'output-state');
        if(other>=start&&!stateRows.has(key))stateRows.set(key,[key,i+1,+value[2]+0,other+1]);
      }
    }
    const scale=line.match(/\b(Scal(?:HFX|DFX|DFC|LDAC))\b\s*(.*)$/i);
    if(scale){
      const key=scale[1].toUpperCase(),v=number(scale[2].match(/^\.{2,}\s*(\S+)\s*$/)?.[1]);
      // Unsupported profiles cannot validate a route for automatic energy
      // comparison. Do not flag ordinary prints of an already unverified
      // method as a contradiction just because they use different scales.
      if((!profile&&s.checked)||scales.has(key)||!Number.isFinite(v)||profile&&v!==profile[key])mismatch(i);
      scales.add(key);
    }
    const term=line.match(/^\s*(Exchange|Correlation) Functional\s+\1\s+\.{2,}\s*(.*?)\s*$/i);
    if(term){
      const part=canonical(term[2]);
      if(components)terms.add(term[1].toLowerCase());
      if(s.method==='HF'||components&&part!==components[/^exchange$/i.test(term[1])?0:1])mismatch(i);
    }
    if(s.method==='r2SCAN-3c'&&/^\s*Functional name\s+\.{2,}/i.test(line)){
      const part=line.match(/^\s*Functional name\s+\.{2,}\s*Re-regularized SCAN (exchange|correlation)\b/i);
      if(!part)mismatch(i);
      else terms.add(part[1].toLowerCase());
    }
  }
  if(s.checked&&(hasBlock&&!reference||s.method==='M06-2X'&&!profile||
      corroborate&&terms.size!==2))mark('settings');
  if(profile&&Object.keys(profile).some(key=>!scales.has(key)))mark('settings');
  if(settingsLines.size)review.settingsLines=[...settingsLines];
  if(stateRows.size)review.outputState=[...stateRows.values()];
}

// A primary orbital basis and one unambiguous coordinate declaration
// can corroborate the route and final state. Ignore fitting basis names.
function orcaEcho(lines,c,out,warn){
  const s=out.settings,review={};
  let declared,states=0,unchecked=false,inBasis=false,auxiliary=false,basisSeen=false,basisLine,inputLine;
  const mark=key=>{warn.add(key);unchecked=true;};
  checkOrcaSCF(lines,c,s,mark,review);
  for(let i=c.start;i<c.energyAt;i++){
    const line=lines[i];
    if(i<c.levelAt){
      const state=echoedState(line);
      if(state!==undefined){
        if(++states!==1||!state)mark('input-state');
        else if(state[0]!==c.charge||state[1]!==c.multiplicity)declared=[i+1,...state,c.chargeAt+1];
        else inputLine=i+1;
      }
    }
    if(line.length>8192)continue;
    const composite=line.match(/^\s*The\s+(\S{1,48})\s+composite method is recognized\s*\.?\s*$/i);
    if(composite&&canonical(composite[1])!==canonical(s.method))mark('settings');
    if(i>=c.levelAt)continue;
    // A later primary declaration in the same section must not be
    // hidden behind the first match. Never mix in the next AuxJ section.
    const section=line.match(/^\s*(?:-{3,}\s*)?(Orbital|Aux\w*)\s+basis set information\s*(?:-{3,})?\s*$/i);
    if(section||/^\s*(?:-{3,}|={3,})/.test(line)){
      if(inBasis&&!basisSeen)mark('basis');
      inBasis=section?.[1].toLowerCase()==='orbital';
      auxiliary=!!section&&!inBasis;
      basisSeen=false;
    }else if(!auxiliary&&/^\s*Your calculation utilizes the basis\s*:/i.test(line)){
      const item=line.match(/^\s*Your calculation utilizes the basis\s*:\s*(\S{1,64})\s*$/i);
      const name=item&&basisName(item[1]);
      basisSeen=true;
      if(!name||!inBasis&&s.basis&&name.toUpperCase()!==s.basis.toUpperCase())mark('basis');
      else if(s.basis&&s.routeLine&&name.toUpperCase()!==s.basis.toUpperCase()){
        mark('basis');
        review.basis??=[i+1,name];
        }else if(inBasis)basisLine=i+1;
    }
  }
  if(inBasis&&!basisSeen)mark('basis');
  if(states===1&&declared){mark('state');review.state=declared;}
  if(s.method==='r2SCAN-3c'&&s.basis?.toUpperCase()!=='DEF2-MTZVPP')mark('basis');
  if(s.checked&&!unchecked){
    if(!basisLine)mark('basis');
    if(!inputLine)mark('input-state');
    if(!unchecked){
      const scf=orcaScfEvidence(lines,c,out,basisLine,inputLine);
      if(scf)out.scf=scf;
      else mark('scf-total');
    }
  }
  if(unchecked)delete s.checked;
  if(Object.keys(review).length)out.sourceReview=review;
}

const gThermal=[
  ['zpe',/^\s*Zero-point correction=\s*(\S+)\s+\(Hartree\/Particle\)/i],
  ['dU',/^\s*Thermal correction to Energy=\s*(\S+)\s*$/i],
  ['dH',/^\s*Thermal correction to Enthalpy=\s*(\S+)\s*$/i],
  ['dG',/^\s*Thermal correction to Gibbs Free Energy=\s*(\S+)\s*$/i],
  ['ezpe',/^\s*Sum of electronic and zero-point Energies=\s*(\S+)\s*$/i],
  ['u',/^\s*Sum of electronic and thermal Energies=\s*(\S+)\s*$/i],
  ['h',/^\s*Sum of electronic and thermal Enthalpies=\s*(\S+)\s*$/i],
  ['g',/^\s*Sum of electronic and thermal Free Energies=\s*(\S+)\s*$/i]
];
const oThermal=[
  ['temperature',/^\s*Temperature\s+\.{2,}\s*(\S+)\s+K\s*$/i],
  ['pressure',/^\s*Pressure\s+\.{2,}\s*(\S+)\s+atm\s*$/i],
  ['zpe',/^\s*Zero point energy\s+\.{2,}\s*(\S+)\s+Eh\b/i],
  ['u',/^\s*Total thermal energy\s+(?:\.{2,}\s*)?(\S+)\s+Eh\b/i],
  ['dU',/^\s*Total correction\s+(?:\.{2,}\s*)?(\S+)\s+Eh\b/i],
  ['h',/^\s*Total Enthalpy\s+\.{2,}\s*(\S+)\s+Eh\b/i],
  ['g',/^\s*Final Gibbs free (?:energy|enthalpy)\s+\.{2,}\s*(\S+)\s+Eh\b/i],
  ['dG',/^\s*G-E\(el\)\s+\.{2,}\s*(\S+)\s+Eh\b/i]
];
function vibrational(lines,c,out,warn){
  const {gaussian,energyAt,end,atoms}=c;
  const modes=[],hp=[],t={};
  let conflict;
  let headers=0,thermalHeaders=0,orcaModes=false,irreps=false,j=0,ambiguous=false;
  const add=(key,at,token)=>{
    const value=number(token);
    if(!bounded(value)||['temperature','pressure'].includes(key)&&value<=0){
      if(key==='electronic')warn.add('settings');
      warn.add('thermo');return;
    }
    // Ambiguous thermochemistry may be discarded as a group. A direct
    // contradiction of the final electronic energy is independent of it.
    if(key==='electronic'&&energyConflict(out,value))conflict??=[at+1,value];
    if(t[key]){
      if(['temperature','pressure'].includes(key)){warn.add('temperature');ambiguous=true;}
      else if(t[key][1]!==value){warn.add('thermo');ambiguous=true;}
      return;
    }
    t[key]=[at+1,value];
  };
  const mode=(i,token,rows=modes)=>{
    const v=number(token);
    if(!bounded(v,1e7)||rows.length>=atoms.length*3)warn.add('vibrations');
    else rows.push([i+1,v]);
  };
  for(let i=energyAt+1;i<end;i++){
    const line=lines[i];
    if(!gaussian&&/^\s*Electronic energy\s+\.{2,}/i.test(line)){
      const m=line.length<=1024&&line.match(/^\s*Electronic energy\s+\.{2,}\s*(\S+)\s+Eh\s*$/i);
      if(m)add('electronic',i,m[1]);
      else {warn.add('thermo');warn.add('settings');}
      continue;
    }
    if(line.length>1024)continue;
    if(gaussian){
      if(/^\s*Harmonic frequencies\b/i.test(line))headers++;
      const freq=line.match(/^\s*Frequencies\s+(---?)\s+(.+)$/i);
      if(freq){
        const high=freq[1]==='---',rows=high?hp:modes,tokens=freq[2].trim().split(/\s+/);
        const indices=lines[i-2]?.trim().split(/\s+/);
        const indexed=indices?.every(v=>/^\d+$/.test(v));
        if(tokens.length>(high?5:3)||high&&(!indexed||headers!==1||modes.length)||hp.length&&!indexed||
           indexed&&(indices.length!==tokens.length||indices.some((v,k)=>+v!==k+rows.length+1)))warn.add('vibrations');
        for(const token of tokens)mode(i,token,rows);
      }
      const tp=line.match(/^\s*Temperature\s+(\S+)\s+Kelvin\.\s+Pressure\s+(\S+)\s+Atm\./i);
      if(tp){add('temperature',i,tp[1]);add('pressure',i,tp[2]);}
    }else{
      if(/^\s*VIBRATIONAL FREQUENCIES\s*$/i.test(line)){headers++;orcaModes=true;irreps=false;continue;}
      if(/^\s*THERMOCHEMISTRY AT\b/i.test(line))thermalHeaders++;
      if(/rotational entropy is not quite correctly treated/i.test(line))warn.add('entropy');
      if(/(?:QRRHO|quasi-RRHO)/i.test(line)&&/entropy|harmonic/i.test(line))out.settings.statistical='QRRHO';
      if(orcaModes){
        if(!j&&/^\s*Irrep\s*$/i.test(line)){irreps=true;continue;}
        const freq=line.match(/^\s*(\d+):\s*(\S+)\s+cm(?:\*\*|\^)?-1(?:\s+([1-9]\d{0,4}-[A-Za-z][A-Za-z0-9'"]{0,11}))?(?:\s+\**\s*imaginary mode\s*\**)?\s*$/i);
        if(freq){
          if(+freq[1]!==j++||!!freq[3]!==irreps)warn.add('vibrations');
          mode(i,freq[2]);
        }else if(/^\s*\d+\s*:/.test(line))warn.add('vibrations');
        else if(/^\s*(?:NORMAL MODES|IR SPECTRUM|THERMOCHEMISTRY AT)\b/i.test(line))orcaModes=false;
      }
    }
    for(const [key,re] of gaussian?gThermal:oThermal){
      const m=line.match(re);
      if(m){add(key,i,m[1]);break;}
    }
  }
  // Gaussian HPModes prints five modes per block, then repeats the same
  // frequencies at the ordinary width. Trust one set only on exact
  // agreement in count, order and signed values.
  if(hp.length&&modes.length){
    if(headers!==2||hp.length!==modes.length||hp.some((p,i)=>p[1]!==modes[i][1]))warn.add('vibrations');
  }else if(headers>1)warn.add('vibrations');
  else if(hp.length)modes.push(...hp);
  if(thermalHeaders>1){ambiguous=true;warn.add('temperature');}
  if(modes.length&&!warn.has('vibrations'))out.modes=modes;
  if(ambiguous&&conflict){
    out.thermal={electronic:conflict};warn.add('thermo');
  }else if(!ambiguous&&Object.keys(t).length){
    out.thermal=t;
    if(gaussian&&t.temperature&&t.pressure&&t.dG&&t.zpe)out.settings.statistical='RRHO';
    if(!thermalConsistent(out))warn.add('thermo');
  }
}

// Automatic free-energy differences use only a positively identified
// frequency/thermochemistry protocol. Printed totals remain visible even
// when the log does not identify all conventions. Do not guess defaults.
function thermalProtocol(lines,c,a,warn){
  const {start,end,energyAt,gaussian,atoms}=c,t=a.thermal;
  if(gaussian||!a.mass?.aligned||!a.mass.total||!a.modes||!t?.g||!t.temperature||!t.pressure||
     a.settings.statistical!=='QRRHO'||!a.settings.checked||!/^6\.1\./.test(a.settings.version))return;
  const echoed=lines[a.settings.routeLine-1]?.match(routeO)?.[1];
  if(!echoed||!/\bopt\b/i.test(echoed)||!/\b(?:num)?freq\b/i.test(echoed))return;
  const {projected,complete}=vibrationSummary({engine:'ORCA',centres:atoms,analysis:a});
  // This is evidence of a zero prefix in the 3N table, not proof that
  // an arbitrary Hessian has physically meaningful low frequencies.
  if(!complete||projected<5)return;
  let scale,cutoff,reference,quasiLine,entropyLine,header;
  for(let i=start;i<end;i++){
    const line=lines[i];
    if(/\b(?:projecttr|scalfreq|cutofffreq|qrrhofreq|readhess|partial hessian|isotope shifts?)\b/i.test(line)||
       /(?:projection|projecting|translations?.{0,96}rotations?).{0,64}(?:off|disabled|false|not projected)/i.test(line))return;
    if(i<=energyAt)continue;
    if(/^\s*Scaling factor for frequencies\b/i.test(line)){
      const m=line.match(/^\s*Scaling factor for frequencies\s*=\s*(\S+)\s*\(already applied!\)\s*$/i);
      if(scale||!m)return;
      scale=[i+1,number(m[1])];
    }
    if(/^\s*THERMOCHEMISTRY AT\b/i.test(line)){
      const m=line.match(/^\s*THERMOCHEMISTRY AT\s+([\d.]+)\s*K\s*$/i);
      if(header||!m||number(m[1])!==t.temperature[1])return;
      header=i+1;
    }
    if(/^\s*Quasi(?:\s+|-)?RRHO\b/i.test(line)){
      if(quasiLine||!/^\s*Quasi RRHO\s+\.{2,}\s*True\s*$/i.test(line))return;
      quasiLine=i+1;
    }
    if(/^\s*Cut[- ]?Off Frequency\b/i.test(line)){
      const m=line.match(/^\s*Cut-Off Frequency\s+\.{2,}\s*(\S+)\s+cm\^-1\s*$/i);
      if(cutoff||!m)return;
      cutoff=[i+1,number(m[1])];
    }
    if(/^\s*Vibrational entropy computed according to the QRRHO\b/i.test(line)){
      if(entropyLine)return;
      entropyLine=i+1;
    }
    if(/\breference frequency\b/i.test(line)){
      const m=line.match(/\busing a reference frequency of\s+(\S+)\s+cm-1\s*$/i);
      if(reference||!m||entropyLine!==i)return;
      reference=[i+1,number(m[1])];
    }
  }
  if(!scale||!cutoff||!reference||!quasiLine||!header||
     ![scale,cutoff,reference].every(([,v])=>v>0&&bounded(v,1e7))||
     !(scale[0]<a.modes[0][0]&&a.modes.at(-1)[0]<header&&header<t.temperature[0]&&
       t.pressure[0]<a.mass.total[0]&&a.mass.total[0]<quasiLine&&quasiLine<cutoff[0]&&
       cutoff[0]<reference[0]&&reference[0]<t.g[0]))return;
  a.protocol={scale,cutoff,reference,quasiLine,projected};
  const balance=orcaBalance(lines,end,a,a.protocol,header);
  if(balance)a.protocol.balance=balance;
  else warn.add('thermo');
}

const gDipole=/^\s*Dipole moment \(field-independent basis, Debye\):\s*$/i;
const oDipole=/^\s*Total Dipole Moment\s*:\s*(\S+)\s+(\S+)\s+(\S+)\s*$/i;
function electric(lines,c,out,warn){
  const {gaussian,energyAt,levelAt,end}=c;
  const dipoles=[];
  let density='unassigned',origin='unknown';
  for(let i=gaussian?energyAt+1:levelAt;i<end;i++){
    const line=lines[i];
    if(line.length>1024)continue;
    if(/^\s*\*+\s*(?:CIS|TD-DFT|TDDFT)\s+RELAXED DENSITY\b/i.test(line))density='excited';
    else if(/^\s*\*+\s*SCF DENSITY\b/i.test(line))density='SCF';
    if(/The origin for moment calculation is the CENTER OF MASS\b/i.test(line))origin='COM';
    const g=gaussian&&gDipole.test(line),o=!gaussian&&line.match(oDipole);
    if(!g&&!o)continue;
    const pair=g?lines[i+1]?.match(/^\s*X=\s*(\S+)\s+Y=\s*(\S+)\s+Z=\s*(\S+)\s+Tot=\s*(\S+)\s*$/i):o;
    if(!pair||dipoles.length>=4){warn.add('dipole');continue;}
    const vector=pair.slice(1,4).map(number);
    let debye=g?number(pair[4]):NaN;
    if(o)for(let k=i+1;k<Math.min(i+6,end);k++){
      const mag=lines[k].match(/^\s*Magnitude \(Debye\)\s*:\s*(\S+)\s*$/i);
      if(mag){debye=number(mag[1]);break;}
    }
    if(!bounded(debye,1e6)||debye<0||vector.some(v=>!bounded(v,1e6))||
       Math.abs(Math.hypot(...vector)*(g?1:dipoleFactor)-debye)>.002+1e-5*debye){
      warn.add('dipole');continue;
    }
    dipoles.push({line:i+(g?2:1),unit:g?'D':'au',vector,debye,density,origin});
    density='unassigned';origin='unknown';
  }
  if(dipoles.length)out.dipoles=dipoles;
}

// Keep excitation energies separate from orbital gaps and SCF totals.
// Never combine length and velocity gauges. Join an ORCA oscillator strength
// to a state only if the state number AND wavenumber agree uniquely.
function excitations(lines,c,out,warn){
  const {gaussian,energyAt,levelAt,end}=c;
  const rows=[],seen=new Set(),wavenumbers=new Map(),symmetries=new Map(),intensities=[];
  let spin='',bad=false,table=0,modern=false,origin='',headers=0,totalAt=-1,attempts=0;
  const add=(at,index,kind,ev,nm=null,f=null,source=null)=>{
    const key=kind+'/'+index;
    if(!Number.isSafeInteger(index)||index<1||index>100000||!bounded(ev,1e6)||ev<=0||
       nm!==null&&(!bounded(nm,1e8)||nm<=0||Math.abs(ev*nm-1239.841984)>.002*nm+.12*ev+.2)||
       f!==null&&(!bounded(f,1e5)||f<0)||seen.has(key)||rows.length>=256){bad=true;return;}
    seen.add(key);rows.push([at+1,index,kind,ev,nm,f,source]);
  };
  for(let i=gaussian?energyAt+1:levelAt;i<end;i++){
    const line=lines[i];
    if(line.length>1024)continue;
    if(gaussian){
      if(/^\s*Excitation energies and oscillator strengths:\s*$/i.test(line))headers++;
      if(!/^\s*Excited State\s+\d+:/i.test(line))continue;
      // TD, CIS and EOM jobs can print the response block before the
      // population analysis. An iteration report is not a state table.
      if(headers>1||i<levelAt&&!headers){bad=true;continue;}
      const m=line.match(/^\s*Excited State\s+(\d+):\s+(\S+)\s+(\S+)\s+eV\s+(\S+)\s+nm(?:\s+f=\s*(\S+)(?:\s|$)|\s*$)/i);
      if(!m){bad=true;continue;}
      const tag=m[2].split('-')[0].toLowerCase();
      add(i,+m[1],['singlet','triplet','doublet','quartet'].includes(tag)?tag:'other',number(m[3]),number(m[4]),
        m[5]===undefined?null:number(m[5]),m[5]===undefined?null:i+1);
      continue;
    }
    if(/^\s*(?:TD-?DFT(?:\/TDA)?|TDA|CIS)\s+EXCITED STATES\b/i.test(line)){
      spin=/\bSINGLETS?\b/i.test(line)?'singlet':/\bTRIPLETS?\b/i.test(line)?'triplet':'other';
    }
    const m=spin&&line.match(/^\s*STATE\s+(\d+):\s*E=\s*(\S+)\s+au\s+(\S+)\s+eV\s+(\S+)\s+cm(?:\*\*|\^)?-1\b/i);
    if(m){
      const ev=number(m[3]),wn=number(m[4]),eh=number(m[2]);
      const sym=line.match(/\bSym:\s*([A-Za-z][A-Za-z0-9'"]{0,11})(?=\s|$)/i);
      const mult=line.match(/\bMult\s+(\d+)\s*$/i);
      if(!bounded(wn)||!bounded(eh)||Math.abs(ev*8065.543937-wn)>8||Math.abs(eh*27.211386245988-ev)>.001){
        bad=true;continue;
      }
      if(/\bSym:/i.test(line)&&!sym||/\bMult\b/i.test(line)&&!mult||
         mult&&spin!=='other'&&+mult[1]!== (spin==='singlet'?1:3)){bad=true;continue;}
      add(i,+m[1],spin,ev);
      if(!bad){
        wavenumbers.set(spin+'/'+(+m[1]),wn);
        if(sym)symmetries.set(rows.at(-1),sym[1]);
      }
    }else if(/^\s*ABSORPTION SPECTRUM VIA TRANSITION ELECTRIC DIPOLE MOMENTS\s*$/i.test(line)){
      if(!rows.length)continue;
      if(++headers>1){warn.add('transitions');intensities.length=0;table=0;continue;}
      table=0;
      modern=/^\s*Transition\s+Energy\s+Energy\s+Wavelength\s+fosc\(D2\)\s+D2\s+DX\s+DY\s+DZ\s*$/i.test(lines[i+2]??'');
      if(modern?/^\s*\(eV\)\s+\(cm-1\)\s+\(nm\)/i.test(lines[i+3]??''):
        /^\s*State\s+Energy\s+Wavelength\s+fosc\b/i.test(lines[i+2]??'')&&
        /^\s*\(cm-1\)\s+\(nm\)/i.test(lines[i+3]??''))table=i+5;
      else warn.add('transitions');
    }else if(table&&i>=table){
      if(++attempts>257){warn.add('transitions');intensities.length=0;table=0;continue;}
      const cols=line.trim().split(/\s+/);
      if(modern){
        if(!line.trim()||/^\s*-{3}/.test(line)){table=0;continue;}
        // ORCA 6 numbers the printed triplet STATE rows globally but
        // restarts at one per multiplicity in the absorption table.
        const m=cols[2]?.match(/^([1-9]\d{0,4})-([13])([A-Za-z][A-Za-z0-9'"]{0,11})$/);
        if(!m||!/^0-1[A-Za-z][A-Za-z0-9'"]{0,11}$/.test(cols[0])||cols[1]!=='->'||cols.length!==11||
           origin&&origin!==cols[0]||intensities.length>=256){
          warn.add('transitions');table=0;continue;
        }
        origin=cols[0];
        const [energy,wn,nm,f]=cols.slice(3,7).map(number);
        const same=rows.filter(p=>p[2]===(m[2]==='1'?'singlet':'triplet'));
        const state=same[+m[1]-1];
        if(!state||state[1]!==+m[1]&&state[1]!==rows.indexOf(state)+1||
           (symmetries.get(state)??'A')!==m[3]||!bounded(energy)||!bounded(wn)||Math.abs(state[3]-energy)>.0006||
           Math.abs(energy*8065.543937-wn)>.2){
          warn.add('transitions');continue;
        }
        intensities.push([i+1,state[1],wn,nm,f,state[2]]);
        continue;
      }
      if(!/^\d+$/.test(cols[0])){table=0;continue;}
      // ORCA 5 can print a prose restriction instead of a measured
      // oscillator strength. Absence must not become a numeric zero.
      if(/^\s*\d+\s+\S+\s+\S+\s+spin forbidden \(mult=\d+\)\s*$/i.test(line))continue;
      if(cols.length!==8||intensities.length>=256){warn.add('transitions');table=0;continue;}
      intensities.push([i+1,...cols.slice(0,4).map(number)]);
    }
    if(/^\s*CIS\/TD-DFT TOTAL ENERGY\s*$/i.test(line)&&i<energyAt)totalAt=i;
    if(/^\s*(?:SOC CORRECTED|SPIN ORBIT CORRECTED)\b/i.test(line))warn.add('state');
  }
  if(totalAt>=0){
    // FINAL SINGLE POINT ENERGY may include separate corrections. Bind
    // it to a root only when all independently printed totals agree.
    let scf,delta,total,root,ambiguous=false;
    for(let j=totalAt+1;j<Math.min(energyAt,totalAt+16);j++){
      const m=lines[j].match(/^\s*E\(SCF\)\s*=\s*(\S+)\s+Eh\s*$/i);
      const d=lines[j].match(/^\s*DE\(CIS\)\s*=\s*(\S+)\s+Eh\s+\((?:(Triplet|Singlet)\s+)?Root\s+(\d+)\)\s*$/i);
      const t=lines[j].match(/^\s*E\(tot\)\s*=\s*(\S+)\s+Eh\s*$/i);
      if(m){if(scf!==undefined)ambiguous=true;scf=number(m[1]);}
      if(t){if(total!==undefined)ambiguous=true;total=number(t[1]);}
      if(d){if(delta!==undefined)ambiguous=true;delta=number(d[1]);if(!d[2])root=+d[3];}
    }
    if(!ambiguous&&[scf,delta,total].every(v=>bounded(v))&&Math.abs(scf+delta-total)<2e-6&&Math.abs(total-out.energy)<2e-6){
      out.energyKind='excited';
      if(root>=1&&root<=100000){
        const matching=rows.filter(p=>p[1]===root&&Math.abs(p[3]-delta*27.211386245988)<.001);
        if(matching.length===1&&!bad)out.root=root;
        else warn.add('state');
      }
    }else warn.add('state');
  }
  if(bad){warn.add('transitions');return;}
  if(!rows.length)return;
  const used=new Set();
  for(const [at,index,wn,nm,f,kind] of intensities){
    const matches=rows.filter(p=>p[1]===index&&(!kind||kind===p[2])&&Math.abs(wavenumbers.get(p[2]+'/'+index)-wn)<.2);
    if(matches.length!==1){warn.add('transitions');continue;}
    const row=matches[0];
    if(used.has(row)||!bounded(f,1e5)||f<0||!bounded(nm,1e8)||nm<=0||Math.abs(1e7/wn-nm)>.12){
      row.splice(4,3,null,null,null);used.add(row);
      warn.add('transitions');continue;
    }
    used.add(row);row.splice(4,3,nm,f,at);
  }
  out.transitions=rows;
}
export function externalDetails(lines,c){
  const warn=new Set(),{start,end,job,energyAt,energy,levelAt,geomAt,stateAt,gaussian,wave,somo,optAt,repeatAt}=c;
  // No raw input is stored. Earlier previews without a complete energy
  // line check cannot be retroactively verified on document load.
  const out={job,energyLineChecked:true,reviewRevision:gaussian?1:reviewRevision,firstLine:start+1,lastLine:end+1,energyLine:energyAt+1,energy,geometryLine:geomAt+1,
    levelLine:levelAt+1,stateLine:stateAt+1,wave,energyKind:gaussian?'SCF':'final',
    settings:settings(lines,c,warn),mass:c.mass};
  if(somo)out.somo=somo;
  if(lines.some(line=>/\bOpenDraw - Unassigned candidate geometry\b/i.test(line)))out.candidate=true;
  if(optAt>=0)out.optLine=optAt+1;
  if(repeatAt>=0)out.repeatLine=repeatAt+1;
  if(!gaussian)orcaEcho(lines,c,out,warn);
  vibrational(lines,c,out,warn);
  thermalProtocol(lines,c,out,warn);
  electric(lines,c,out,warn);
  excitations(lines,c,out,warn);
  if(warn.size)out.warnings=[...warn];
  return out;
}
