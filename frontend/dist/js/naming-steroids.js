// CCS 2017 §8.3, pp.381–386. Enumerate bounded combinations in the
// natural absolute series. An exact stereochemical graph comparison, not
// ring count or a similarity threshold, selects a semi-systematic name.
import {canonicalSmiles} from './rdkit.js';

const parents={
  estr:['雌甾','estr',18],andr:['雄甾','androst',19],preg:['孕甾','pregn',21],
  chol:['胆','chol',24],ster:['胆甾','cholest',27],erg:['麦角甾','ergost',28],stig:['豆甾','stigmast',29]
};
const enN=['','','di','tri','tetra','penta'],zhN=['','','二','三','四','五'];
const zloc=loc=>loc.replace(/a$/,'α').replace(/b$/,'β');
const locs=arr=>arr.map(zloc).join(',');
function make(p,unsat,face,mods,tail,config=''){
  const [root,stem,carbon]=parents[p], acid=p==='chol';
  const arom=p==='estr', m=Object.fromEntries(mods.map(x=>[parseInt(x),x.replace(/^\d+/,'')]));
  const on=n=>unsat.includes(n);
  const ket=[],oh=[];
  for(const [n,x] of Object.entries(m)){
    if(x==='k')ket.push(n);
    else oh.push(n+x);
  }
  // SMILES path 1-2-3-4-5-6-7-8-9(-10)-11-12-13(-18)-14-15-16-17.
  // At C17 the ring closure appears before the substituent. At C11
  // and C12 the two bonds of ring C run in the opposite sense to A.
  const site=n=>!m[n]?'C':m[n]==='k'?'C(=O)':
    (m[n]==='b')===([11,12].includes(n))?'[C@@H](O)':'[C@H](O)';
  const c17=tail?(m[17]==='a'?'[C@]1(O)':'[C@@H]1')+tail:
    ({k:'C1=O',a:'[C@H]1O',b:'[C@@H]1O'})[m[17]]||'C1';
  const c10=arom?'c12':'[C@@]12C';
  const c5=face?(face==='a'?'[C@@H]2':'[C@H]2'):on(4)?'=C2':'C2=';
  const a=arom?'c1cc(O)cc2':'C1'+(on(1)?'=':'')+'C'+site(3)+(on(3)?'=':'')+'C'+c5;
  const b=site(6)+site(7)+(on(7)?'=C3':'[C@@H]3')+'[C@@H]('+c10+')';
  const smiles=a+b+site(11)+site(12)+'[C@@]1(C)[C@H]3C'+site(16)+c17;
  const hydroxyl=oh.length&&(acid||ket.length), sat=unsat.length===0;
  const middle=face?zloc('5'+face)+'-':'';
  const pre=config?'('+config+')-':'';
  const base=acid?['24','酸','oic acid']:ket.length?
    [locs(ket),zhN[ket.length]+'酮',enN[ket.length]+'one']:oh.length?
    [locs(oh),zhN[oh.length]+'醇',enN[oh.length]+'ol']:null;
  const bonds=unsat.join(',')+'-';
  const zhStem=root+(sat?(acid?'':'烷'):'-'+bonds+zhN[unsat.length]+'烯');
  const enStem=stem+(sat?'an':(unsat.length>1?'a':'')+'-'+bonds+enN[unsat.length]+'en')+
    (!base||!/^[ao]/.test(base[2])?'e':'');
  const zh=pre+(hydroxyl?locs(oh)+'-'+zhN[oh.length]+'羟基'+(middle?'-':''):'')+middle+
    zhStem+(base?'-'+base[0]+'-'+base[1]:'');
  const en=pre+(hydroxyl?locs(oh)+'-'+enN[oh.length]+'hydroxy'+(middle?'-':''):'')+middle+
    enStem+(base?'-'+base[0]+'-'+base[2]:'');
  return {smiles,zh,en,carbon,oxygen:oh.length+ket.length+(acid?2:0)};
}
const patterns=[
  ['a',[]],['b',[]],['',[4]],['',[5]],['',[1,4]],['',[5,7]],['a',[7]],['b',[7]],
];
const common=[
  ['雌酮','estrone','3-羟基雌甾-1,3,5(10)-三烯-17-酮'],
  ['雌二醇','17β-estradiol','雌甾-1,3,5(10)-三烯-3,17β-二醇'],
  ['雌三醇','estriol','雌甾-1,3,5(10)-三烯-3,16α,17β-三醇'],
  ['睾酮','testosterone','17β-羟基雄甾-4-烯-3-酮'],
  ['脱氢表雄酮','dehydroepiandrosterone','3β-羟基雄甾-5-烯-17-酮'],
  ['双氢睾酮','5α-dihydrotestosterone','17β-羟基-5α-雄甾烷-3-酮'],
  ['黄体酮','progesterone','孕甾-4-烯-3,20-二酮'],
  ['孕烯醇酮','pregnenolone','3β-羟基孕甾-5-烯-20-酮'],
  ['皮质醇','cortisol','11β,17α,21-三羟基孕甾-4-烯-3,20-二酮'],
  ['可的松','cortisone','17α,21-二羟基孕甾-4-烯-3,11,20-三酮'],
  ['泼尼松龙','prednisolone','11β,17α,21-三羟基孕甾-1,4-二烯-3,20-二酮'],
  ['泼尼松','prednisone','17α,21-二羟基孕甾-1,4-二烯-3,11,20-三酮'],
  ['胆酸','cholic acid','3α,7α,12α-三羟基-5β-胆-24-酸'],
  ['鹅去氧胆酸','chenodeoxycholic acid','3α,7α-二羟基-5β-胆-24-酸'],
  ['去氧胆酸','deoxycholic acid','3α,12α-二羟基-5β-胆-24-酸'],
  ['熊去氧胆酸','ursodeoxycholic acid','3α,7β-二羟基-5β-胆-24-酸'],
  ['石胆酸','lithocholic acid','3α-羟基-5β-胆-24-酸'],
  ['胆固醇','cholesterol','胆甾-5-烯-3β-醇'],
  ['麦角固醇','ergosterol','(22E)-麦角甾-5,7,22-三烯-3β-醇'],
  ['β-谷甾醇','β-sitosterol','(24R)-豆甾-5-烯-3β-醇'],
  ['豆甾醇','stigmasterol','(22E,24S)-豆甾-5,22-二烯-3β-醇'],
];
const choices=(n,k=true)=>['',n+'a',n+'b',...(k?[n+'k']:[])];
export function* steroidSeries(){
  for(const x of choices(16))for(const y of choices(17))
    yield make('estr',[1,3,'5(10)'],'',['3',x,y].filter(Boolean),'');
  for(const [f,d] of patterns){
    for(const x of choices(3))for(const y of choices(17))for(const z of choices(11))
      yield make('andr',d,f,[x,y,z].filter(Boolean),'');
    for(const x of choices(3))for(const z of choices(11))
      for(const t of [[],['20k'],['20k','21'],['17a','20k'],['17a','20k','21']]){
        yield make('preg',d,f,[x,z,...t].filter(Boolean),t.length?'C(=O)C'+(t.includes('21')?'O':''):'CC');
      }
    for(const x of choices(3))for(const y of d.includes(7)?['']:choices(7)){
      const mods=[x,y].filter(Boolean);
      yield make('ster',d,f,mods,'[C@H](C)CCCC(C)C');
      yield make('stig',d,f,mods,'[C@H](C)CC[C@@H](CC)C(C)C','24R');
      for(const p of ['erg','stig']){
        const t=p==='erg'?'[C@H](C)C(C)C':'[C@@H](CC)C(C)C';
        yield make(p,[...d,22],f,mods,'[C@H](C)/C=C/'+t,p==='erg'?'22E':'22E,24S');
      }
    }
  }
  yield make('stig',[3,5],'',['7k'],'[C@H](C)CC[C@@H](CC)C(C)C','24R');
  for(const f of ['a','b'])for(const x of choices(3,false))for(const y of choices(7,false))
    for(const z of choices(12,false))
      yield make('chol',[],f,[x,y,z].filter(Boolean),'[C@H](C)CCC(=O)O');
}
const byCount=new Map(),byName=new Map(),resolved=new Map();
const compact=s=>s.replace(/\s/g,'').replace(/alpha/gi,'α').replace(/beta/gi,'β');
function prepare(){
  if(byName.size)return;
  for(const row of steroidSeries()){
    const n=row.carbon*100+row.oxygen;
    if(!byCount.has(n))byCount.set(n,[]);
    byCount.get(n).push(row);
    byName.set(compact(row.zh),row.smiles);byName.set(compact(row.en),row.smiles);
  }
  for(const [z,e,sys] of common){
    const s=byName.get(compact(sys));
    if(s){byName.set(z,s);byName.set(compact(e),s);}
  }
  for(const [x,y] of [['孕酮','黄体酮'],['氢化可的松','皮质醇'],['胆甾醇','胆固醇'],['麦角甾醇','麦角固醇'],
    ['17β-雌二醇','雌二醇']])byName.set(x,byName.get(y));
}
export function steroidStructure(name){
  prepare();
  return byName.get(compact(name));
}
export function steroidName(input,smiles){
  if(input.atoms.some(a=>!['C','O','H'].includes(a.el)||a.charge)||
    input.bonds.length-input.atoms.length!==3||!smiles.includes('@'))return;
  const carbon=input.atoms.filter(a=>a.el==='C').length;
  if(carbon<18)return;
  const n=100*carbon+input.atoms.filter(a=>a.el==='O').length;
  prepare();
  const rows=byCount.get(n);
  if(!rows)return;
  if(!resolved.has(n)){
    const exact=new Map();
    for(const row of rows){
      const key=canonicalSmiles(row.smiles);
      if(key)exact.set(key,{en:row.en,zh:row.zh});
    }
    resolved.set(n,exact);
  }
  return resolved.get(n).get(canonicalSmiles(smiles));
}
