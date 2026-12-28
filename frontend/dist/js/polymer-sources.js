// Source names describe an idealised sequence. Variable ends stay as
// explicit R groups. A bracketed chain never has a finite molar mass.
import {Doc} from './model.js';
import {tr} from './locale-core.js';
import {inspectUnits,validRepeatLabel} from './repeat-units.js';
import {analyze} from './chem.js';

const catalogue=[
  ['PS','苯乙烯','styrene','CC','Ph'],
  ['PMMA','甲基丙烯酸甲酯','methyl methacrylate','CC','COOMe','Me'],
  ['PE','乙烯','ethene','CC'],
  ['PP','丙烯','propene','CC','Me'],
  ['PIB','异丁烯','isobutene','CC','Me','Me'],
  ['PVC','氯乙烯','vinyl chloride','CC','Cl'],
  ['PVDC','偏二氯乙烯','vinylidene chloride','CC','Cl','Cl'],
  ['PVF','氟乙烯','vinyl fluoride','CC','F'],
  ['PVDF','偏二氟乙烯','vinylidene fluoride','CC','F','F'],
  ['PTFE','四氟乙烯','tetrafluoroethene','CC','F','F','CF2'],
  ['PAN','丙烯腈','acrylonitrile','CC','CN'],
  ['PAM','丙烯酰胺','acrylamide','CC','CONH2'],
  ['PAA','丙烯酸','acrylic acid','CC','COOH'],
  ['PMAA','甲基丙烯酸','methacrylic acid','CC','COOH','Me'],
  ['PMA','丙烯酸甲酯','methyl acrylate','CC','COOMe'],
  ['PEA','丙烯酸乙酯','ethyl acrylate','CC','COOEt'],
  ['PEMA','甲基丙烯酸乙酯','ethyl methacrylate','CC','COOEt','Me'],
  ['PVAc','乙酸乙烯酯','vinyl acetate','CC','OAc'],
  ['PVA','乙烯醇','vinyl alcohol','CC','OH'],
  ['PVME','甲基乙烯基醚','methyl vinyl ether','CC','OMe'],
  ['P4VP','4-乙烯基吡啶','4-vinylpyridine','CC','4Py'],
  ['P2VP','2-乙烯基吡啶','2-vinylpyridine','CC','2Py'],
  ['PMS','α-甲基苯乙烯','α-methylstyrene','CC','Ph','Me'],
  ['MAH','马来酸酐','maleic anhydride','CC',null,null,'MAH'],
  ['PEO','环氧乙烷','oxirane','OCC'],
  ['PPO','环氧丙烷','methyloxirane','OCC','Me'],
  ['POM','甲醛','formaldehyde','OC'],
  ['PTHF','四氢呋喃','tetrahydrofuran','OCCCC'],
  ['PCL','ε-己内酯','ε-caprolactone','OCCCCCC','oxo'],
  ['PGA','乙醇酸','glycolic acid','OCC','oxo'],
  ['PLA','乳酸','lactic acid','OCC','oxo',null,'methyl'],
  ['PA6','ε-己内酰胺','ε-caprolactam','NCCCCCC','oxo'],
  ['PEC','碳酸乙烯酯','ethylene carbonate','OCCOC','oxo'],
  ['PPC','碳酸丙烯酯','propylene carbonate','OCCOC','oxo',null,'methyl'],
  ['PTMC','碳酸三亚甲酯','trimethylene carbonate','OCCCOC','oxo'],
  ['PVCA','碳酸亚乙烯酯','vinylene carbonate','CC',null,null,'vinylene'],
];
export const polymerUnits=catalogue.map(([code,zh,en,spine,arm,other,flag])=>({code,zh,en,spine,arm,other,flag}));
export const polymerEnds=[
  ['R','R','R'],['H','氢','hydro'],['Me','甲基','methyl'],['Et','乙基','ethyl'],
  ['Cl','氯','chloro'],['Br','溴','bromo'],['F','氟','fluoro'],['I','碘','iodo'],
  ['OH','羟基','hydroxy'],['NH2','氨基','amino'],['SH','巯基','sulfanyl'],
  ['OMe','甲氧基','methoxy'],['OEt','乙氧基','ethoxy'],['CN','氰基','cyano'],
  ['COOH','羧基','carboxy'],['Ph','苯基','phenyl']
].map(([code,zh,en])=>({code,zh,en}));
const lookup=list=>new Map(list.map(x=>[x.code,x]));
const units=lookup(polymerUnits),ends=lookup(polymerEnds);
const markers=['n','m','p','q','r','s'];
export function chainSpec(input){
  const {mode,codes,left,right}=input||{};
  if(!Array.isArray(codes)||!codes.every(k=>units.has(k))||!ends.has(left)||!ends.has(right)||
    !(mode==='homo'&&codes.length===1||mode==='alt'&&codes.length===2||mode==='block'&&codes.length>=2&&codes.length<=6))
    throw Error(tr('请选择单体和端基'));
  if(codes.some((c,i)=>i&&codes[i-1]===c))throw Error(tr('相邻单体相同，请合并为一个链段'));
  const n=mode==='alt'?1:codes.length,labels=input.labels??markers.slice(0,n);
  if(!Array.isArray(labels)||labels.length!==n||!labels.every(validRepeatLabel))
    throw Error(tr('标注可用字母或正整数，如 n、m、12'));
  return {mode,codes:[...codes],labels:[...labels],left,right};
}
function sourceName(spec,lang){
  const {mode,codes,left,right}=spec,zh=lang==='zh',poly=zh?'聚':'poly';
  const parts=codes.map(code=>units.get(code)[lang]);
  const prefix=left==='R'&&right==='R'?'':'α-'+ends.get(left)[lang]+'-ω-'+ends.get(right)[lang]+'-';
  if(mode==='alt'){
    const term=t=>!zh&&/[ -]/.test(t)?'('+t+')':t;
    return prefix+poly+'['+parts.map(term).join('-alt-')+']';
  }
  return prefix+parts.map(t=>poly+'('+t+')').join(zh?'-嵌段-':'-block-');
}
export const polymerNames=spec=>({zh:sourceName(spec,'zh'),en:sourceName(spec,'en')});
function clean(s){
  return s.normalize('NFKC').replace(/[‐‑−–]/g,'-').replace(/\s+/g,' ').trim().toLowerCase();
}
function token(s){
  return /^\([^()]*\)$/.test(s)?s.slice(1,-1):s;
}
export function parsePolymer(text){
  if(typeof text!=='string'||text.length>512)return;
  let s=clean(text),left='R',right='R';
  const cap=/^α-([a-z\u4e00-\u9fff]+)-ω-([a-z\u4e00-\u9fff]+)-/.exec(s);
  if(cap){
    const get=t=>polymerEnds.find(x=>x.en.toLowerCase()===t||x.zh===t)?.code;
    left=get(cap[1]);right=get(cap[2]);if(!left||!right)return;
    s=s.slice(cap[0].length);
  }
  const codes=[],alt=/^(?:聚|poly)\[([^\[\]]+)\]$/.exec(s);
  const parts=alt?alt[1].split(/-(?:alt|交替)-/):s.split(/-(?:block|b|嵌段)-/);
  if(alt&&parts.length!==2||parts.length>6)return;
  for(let p of parts){
    if(!alt){
      if(!/^(?:聚|poly)/.test(p))return;
      p=p.replace(/^(?:聚|poly)/,'').trim();
    }
    const word=token(p);
    const code=polymerUnits.find(x=>x.zh===word||x.en===word)?.code||
      ({ethylene:'PE',propylene:'PP','ethylene oxide':'PEO','propylene oxide':'PPO',
        '亚乙基碳酸酯':'PEC','碳酸亚乙酯':'PEC',
        '亚丙基碳酸酯':'PPC','碳酸亚丙酯':'PPC','三亚甲基碳酸酯':'PTMC','碳酸三亚甲基酯':'PTMC',
        '亚乙烯碳酸酯':'PVCA','亚乙烯基碳酸酯':'PVCA',
        '氧化乙烯':'PEO','氧化丙烯':'PPO','醋酸乙烯酯':'PVAc'})[word];
    if(!units.has(code))return;
    codes.push(code);
  }
  try{return chainSpec({codes,left,right,mode:alt?'alt':parts.length>1?'block':'homo'});}catch{return;}
}

// Coordinates in bond lengths. Terminals and side groups share the same
// local axes. No shorthand in a repeating group hides its atom list.
const half=Math.sqrt(3)/2;
function vertex(doc,el,x,y,from=null,order=1){
  const len=doc.style.bondLength;
  const a=doc.addAtom(x*len,y*len,el==='R'?{el:'C',label:'R'}:{el});
  if(from)doc.addBond(from.id,a.id,{order});
  return a;
}
function side(d,base,code,ax,ay){
  if(!code)return;
  const x=base.x/d.style.bondLength,y=base.y/d.style.bondLength;
  const node=(e,t,s=0,a=base,o=1)=>vertex(d,e,x+t*ax-s*ay,y+t*ay+s*ax,a,o);
  if(['Ph','4Py','2Py'].includes(code)){
    const ring=[node('C',1)];
    for(let i=1;i<6;i++){
      const a=Math.PI*i/3,hetero=i===1&&code==='2Py'||i===3&&code==='4Py';
      ring.push(node(hetero?'N':'C',2-Math.cos(a),Math.sin(a),ring[i-1],i%2?2:1));
    }
    d.addBond(ring[0].id,ring[5].id);return;
  }
  if(code==='CN'){node('N',2,0,node('C',1),3);return;}
  if(code.startsWith('CO')){
    const first=node('C',1);node('O',1.5,-half,first,2);
    const o=node(code==='CONH2'?'N':'O',1.5,half,first);
    if(code==='COOMe'||code==='COOEt'){
      const c=node('C',2.5,half,o);
      if(code==='COOEt')node('C',3,0,c);
    }
    return;
  }
  if(code==='OMe'||code==='OEt'||code==='OAc'||code==='Et'){
    const a=node(code==='Et'?'C':'O',1);
    const c=node('C',1.5,half,a);
    if(code==='OEt')node('C',2.5,half,c);
    if(code==='OAc'){node('C',1,2*half,c);node('O',2.5,half,c,2);}
    return;
  }
  const tip=node(({Me:'C',OH:'O',NH2:'N',SH:'S',oxo:'O'})[code]||code,1,0,base,code==='oxo'?2:1);
  if(code==='Me'&&ay===0)tip.cshow=true;
}
function addUnit(d,code,start,flip=1){
  const {spine,arm,other,flag}=units.get(code);
  const sign=i=>flip*(i%2?1:-1);
  const atoms=[];
  for(let i=0;i<spine.length;i++)
    atoms.push(vertex(d,spine[i],start+half*i,sign(i)*.25,atoms.at(-1)));
  const last=atoms.at(-1),s=sign(atoms.length-1);
  if(flag==='MAH'||flag==='vinylene'){
    last.y=atoms[0].y;last.x=(start+1)*d.style.bondLength;
    const dx=Math.cos(Math.PI*.4),dy=Math.sin(Math.PI*.4);
    // Addition at the vinylene C=C leaves the five-membered carbonate
    // intact. In contrast, an ethylene carbonate repeat is open-chain.
    const cyclic=flag==='vinylene',link=cyclic?'O':'C';
    const v=vertex(d,link,start-dx,(dy-.25)*flip,atoms[0]);
    const w=vertex(d,link,start+1+dx,(dy-.25)*flip,last);
    const o=vertex(d,cyclic?'C':'O',start+.5,flip*(dy+Math.sin(Math.PI*.2)-.25),v);d.addBond(o.id,w.id);
    if(cyclic)side(d,o,'oxo',0,flip);
    else {side(d,v,'oxo',-dy,dx*flip);side(d,w,'oxo',dy,dx*flip);}
  }else{
    side(d,last,arm,0,s);
    side(d,last,other,0,-s);
    if(flag==='CF2'){side(d,atoms[0],'F',-.5,-s*half);side(d,atoms[0],'F',-.5,s*half);}
    if(flag==='methyl')side(d,atoms[1],'Me',0,-s);
  }
  return {first:atoms[0],last};
}
function cap(d,code,base,dir,distance){
  const bl=d.style.bondLength,x=base.x/bl,y=base.y/bl;
  const via={...base,x:(x+dir*(distance-1))*bl};
  side(d,via,code,dir,0);
}
export function buildPolymer(input,style=null,counts=null){
  const spec=chainSpec(input),d=new Doc();
  if(style)d.style={...style};
  const finite=counts!=null,alternate=spec.mode==='alt';
  if(finite&&(!Array.isArray(counts)||counts.length!==spec.labels.length||
      !counts.every(n=>Number.isInteger(n)&&n>=1&&n<=128)))
    throw Error(tr('链长应为 1 至 128 的整数'));
  if(finite&&(spec.left==='R'||spec.right==='R'))throw Error(tr('请先指定端基'));
  const sequence=[];
  for(const [i,code] of spec.codes.entries()){
    if(alternate&&i)break;
    const repeat=finite?counts[i]:1;
    for(let k=0;k<repeat;k++)sequence.push({codes:alternate?spec.codes:[code],label:spec.labels[i]});
  }
  // Reserve space beside carbonyls and rings before placing the next
  // bracket. Keep ordinary backbone bonds short in the finite copy.
  const ring=k=>k==='MAH'||k==='PVCA';
  const front=k=>ring(k)?2.1:k==='PTFE'||k==='PVAc'?1.42:units.get(k).spine[0]==='C' ? .55 : .84;
  const rear=k=>ring(k)?2.1:k==='PTFE'?.86:units.get(k).arm==='OAc'?2.28:
    /^(Ph|4Py|2Py|CO|OMe)/.test(units.get(k).arm)?1.73:1;
  let last=null,first=null,index=0,previous;
  for(const {codes,label} of sequence){
    const head=d.atoms.size;
    for(const code of codes){
      const boundary=ring(previous)||ring(code);
      const facing=code==='PTFE'&&(previous==='PVA'||boundary)||
        code==='PAM'&&units.get(previous)?.arm==='oxo';
      const gap=!last?0:finite||alternate?
        (facing?2.85:boundary?2.2:finite?1.18:1.3):rear(previous)+.95+front(code);
      const x=last?last.x/d.style.bondLength+gap:0;
      const seg=addUnit(d,code,x,((finite||alternate)&&index%2)?-1:1);
      if(last)d.addBond(last.id,seg.first.id);else first=seg.first;
      last=seg.last;previous=code;index++;
      if(d.atoms.size>1198)throw Error(tr('请缩短链长，将原子数控制在 1200 以内'));
    }
    if(!finite){
      // The same –O(CH2)4– graph can represent an oxolane repeat or
      // two alternating sources. Only the author can choose between them.
      const basis=spec.mode!=='block'&&(codes.join('/')==='PEO/PE'||codes.join('/')==='PTHF');
      d.repeatUnits.push({atoms:[...d.atoms.keys()].slice(head),label,connect:'HT',
        ...(basis?{sourceMode:spec.mode}:{})});
    }
  }
  cap(d,spec.left,first,-1,finite?1.15:front(spec.codes[0])+1.36);
  cap(d,spec.right,last,1,finite?1.15:rear(previous)+1.36);
  if(d.atoms.size>1200)throw Error(tr('请缩短链长，将原子数控制在 1200 以内'));
  d.touch();
  if(inspectUnits(d).some(x=>!x.valid)||[...analyze(d).info.values()].some(x=>x.err))
    throw Error(tr('展开后存在价态异常，请核对端基'));
  return d;
}
