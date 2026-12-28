import { tr } from './locale-core.js';

const literal=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
export const finiteValue=value=>{
  const s=String(value).trim().replace('−','-').replace(',','.');
  return literal.test(s)?Number(s):NaN;
};
// A single equilibrium in the aqueous phase. Only the neutral species
// partitions into the nonaqueous phase in this approximation.
export function speciation(kind,pKa,pH,logP=null){
  if(!['acid','base'].includes(kind)||![pKa,pH].every(Number.isFinite)||Math.abs(pKa)>40||pH< -2||pH>16||
     logP!=null&&(!Number.isFinite(logP)||Math.abs(logP)>40))
    throw Error(tr('请核对 pH、pKₐ 和 log P 的数值。'));
  const power=kind==='acid'?pH-pKa:pKa-pH;
  const neutral=1/(1+10**power),ionized=1/(1+10**(-power));
  return {pH,neutral,ionized,logD:logP==null?null:logP-Math.log1p(10**power)/Math.LN10};
}
// Macroscopic stepwise dissociation starting from the most protonated
// species. Each fraction pools all microstates with that net charge.
export const twoStepCharge=Object.freeze({diacid:0,ampholyte:1,dibase:2});
export function diprotic(kind,k1,k2,pH){
  if(!Object.hasOwn(twoStepCharge,kind)||![k1,k2,pH].every(Number.isFinite)||
    Math.abs(k1)>40||Math.abs(k2)>40||k1>=k2||pH< -2||pH>16)
    throw Error(tr('请核对 pH，并按递增顺序输入两个 pKₐ。'));
  const c=twoStepCharge[kind],ratio=[10**(k1-pH),1,10**(pH-k2)];
  const total=ratio[0]+ratio[1]+ratio[2],fractions=ratio.map(v=>v/total);
  return {pH,charges:[c,c-1,c-2],fractions,meanCharge:c-fractions[1]-2*fractions[2]};
}
export function parseTitration(text){
  const rows=[];
  const invalid=()=>{throw Error(tr('请提供至少 6 个不同 pH 的数据点，每行两列，依次为 pH 和信号。'));};
  if(!text||text.length>150000)invalid();
  let header=false;
  for(const line of text.split(/\r\n?|\n/)){
    const s=line.trim();
    if(!s||s.startsWith('#'))continue;
    const pair=s.split(/[\t;]/.test(s)?/[\t;]/:s.includes(',')?',':/\s+/);
    if(!header&&!rows.length&&pair.length===2&&/^pH$/i.test(pair[0].trim())){header=true;continue;}
    const [x,y]=pair.map(finiteValue);
    if(pair.length!==2||!(x>=-2&&x<=16)||!(Math.abs(y)<1e16)||rows.length>=2048)invalid();
    rows.push([x,y]);
  }
  if(new Set(rows.map(r=>r[0])).size<6)invalid();
  return rows.sort((a,b)=>a[0]-b[0]);
}
export const titrationSignal=(pH,fit)=>fit.low+(fit.high-fit.low)/(1+10**(fit.pKa-pH));
export function fitTitration(text){
  const rows=parseTitration(text),min=rows[0][0],max=rows.at(-1)[0];
  const n=rows.length,mean=rows.reduce((s,[,y])=>s+y/n,0);
  const total=rows.reduce((s,[,y])=>s+(y-mean)**2,0);
  const reject=()=>{throw Error(tr('数据不足以确定单一转变。请检查两端平台、信号变化和异常点。'));};
  if(max-min<2||total<=Number.EPSILON*Math.max(1e-20,mean*mean)*n)reject();
  // For a fixed pKa, solve both unknown endpoint signals by least squares.
  // Scan the interval first, then refine the best local bracket.
  const solve=pKa=>{
    let sx=0,sxx=0,sxy=0;
    for(const [pH,y] of rows){
      const x=1/(1+10**(pKa-pH));
      sx+=x;sxx+=x*x;sxy+=x*(y-mean);
    }
    const slope=sxy/(sxx-sx*sx/n),low=mean-slope*sx/n;
    const fit={pKa,low,high:low+slope};
    const ss=rows.reduce((s,[x,y])=>s+(titrationSignal(x,fit)-y)**2,0);
    return {...fit,ss};
  };
  const step=(max-min)/90;
  let best=solve(min);
  for(let i=1;i<=90;i++){
    const probe=solve(min+i*step);
    if(probe.ss<best.ss)best=probe;
  }
  let a=Math.max(min,best.pKa-step),b=Math.min(max,best.pKa+step);
  for(let i=0;i<45;i++){
    const m=(b-a)/3;
    if(solve(a+m).ss<solve(b-m).ss)b-=m;else a+=m;
  }
  best=solve((a+b)/2);
  const r2=1-best.ss/total;
  if(!Number.isFinite(r2)||r2<.95||best.pKa-min<.95||max-best.pKa<.95||
     new Set(rows.filter(r=>Math.abs(r[0]-best.pKa)<1.2).map(r=>r[0])).size<2)reject();
  return {...best,r2,rmse:Math.sqrt(best.ss/n),rows};
}
