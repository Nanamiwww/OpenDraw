// Independent combinatorial checks on a numbered fused skeleton and
// three different spin hosts. Exercise the same offline reader as the UI.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {readName} from '../frontend/dist/js/opsin.js';
const {values}=parseArgs({options:{baseline:{type:'string'},opsin:{type:'string'}}});
const rt=await createRuntime(),base=values.baseline?await createRuntime(values.baseline):null;
const bytes=async file=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
const seen=new Set(),issues=[],external=[],stats={};
async function check(k,s,alias='',z=''){
  const key=rt.canonical(s);
  assert(key,s);
  if(seen.has(key)&&!alias)return;
  if(alias){
    const res=await readName(alias,bytes);
    if(!res.smiles||res.ambiguous||rt.canonical(res.smiles)!==key)issues.push([alias,s,res]);
  }
  if(seen.has(key))return;
  seen.add(key);
  const p=rt.input(s);
  assert(p.input,s);
  const alt={...p,input:permuteInput(p.input,131415+seen.size)};
  const stat=stats[k]??={n:0,base:0,matched:0};stat.n++;
  if(base?.name(s,'zh')?.name&&base.name(s,'en')?.name)stat.base++;
  let good=true;
  for(const lang of ['zh','en']){
    const r=namePreparedStructure(p,lang,true);
    if(!r.name){issues.push(['name',k,s,r.reason]);return;}
    if(lang==='zh'&&z)assert.equal(r.name,z);
    if(namePreparedStructure(alt,lang).name!==r.name)issues.push(['order',k,s,r.name]);
    const id=await readName(r.name,bytes);
    if(!id.smiles||id.ambiguous||rt.canonical(id.smiles)!==key){
      issues.push([k,lang,s,r.name,id.smiles||id.rest]);good=false;
    }
    if(lang==='en'&&k==='emitter')external.push([r.name,key]);
  }
  if(good)stat.matched++;
}
const bridge=['O','S','[Se]','[Te]','N','N(C)','N(c6ccccc6)'];
for(const [i,x] of bridge.entries())for(const y of bridge.slice(i))for(const g of ['','F','Cl','Br','C','CO','N#C','CC(C)(C)','c6ccccc6-','CN(C)']){
  for(const [a,b] of [[g,''],['',g]]){
    const s=a+'C1=CC=CC=2'+x+'C=3C=CC=C4'+y+'C=5C=CC=C'+(b?'('+b.replace(/-$/,'').replace('CO','OC').replace('N#C','C#N').replace('CN(C)','N(C)C').replace('CC(C)(C)','C(C)(C)C')+')':'')+'C5B(C34)C12';
    await check('emitter',s,!a&&!b&&x==='O'&&y==='O'?'DOBNA':!a&&!b&&x===y&&x.startsWith('N(c')?'DABNA-1':'');
  }
}
await check('TADF','N#Cc1c(-n2c3ccccc3c3ccccc32)c(C#N)c(-n2c3ccccc3c3ccccc32)c(-n2c3ccccc3c3ccccc32)c1-n1c2ccccc2c2ccccc21','4CzIPN');
await check('DPP','O=C1NC(c2ccccc2)=C2C1=C(c1ccccc1)NC2=O');
const arms=['c1ccccc1','c1ccc(F)cc1','c1ccc(Cl)cc1','c1ccc(Br)cc1','c1ccc(C)cc1','c1ccc(OC)cc1','c1ccc(C#N)cc1','c1c(Cl)cc(Cl)cc1Cl','c1c(Cl)c(Cl)c(Cl)c(Cl)c1Cl'];
for(const [i,a] of arms.entries()){
  await check('aryl','[O]'+a);
  await check('aryl','[S]'+a);
  for(const [j,b] of arms.entries())if(j>=i){
    await check('aryl','[N]('+b+')'+a);
    await check('aryl','[CH]('+a+')'+b);
    for(const [l,c] of arms.entries())if(l>=j)
      await check('aryl','[C]('+c+')('+b+')'+a,i===l&&i===7?'TTM':i===l&&i===8?'PTM':'');
  }
}
await check('aryl','[C](c1c(Cl)cc(-n2c3ccccc3c3ccccc32)cc1Cl)(c1c(Cl)cc(Cl)cc1Cl)c1c(Cl)cc(Cl)cc1Cl','TTM-1Cz');
for(const n of ['N','[15N]']){
  for(const [g,alias] of [['','TEMPO'],['(O)','4-OH-TEMPO'],['(=O)','4-oxo-TEMPO'],['(F)'],['(Cl)'],['(Br)'],['(I)'],['(N)'],['(OC)'],['(OCC)']])
    await check('tempo','CC1(C)CC'+g+'CC(C)(C)'+n+'1[O]',n==='N'?alias:'');
  for(const g of ['','(=O)','(O)','(OC)','(N)','(F)','(Cl)','(Br)'])
    for(const c of !g||g==='(=O)'?['C']:['C','[C@H]','[C@@H]'])
      await check('proxyl','CC1(C)C'+c+g+'C(C)(C)'+n+'1[O]',!g&&n==='N'?'PROXYL':'');
}
for(const name of ['(3R)-2,2,5,5-四甲基吡咯烷-1-基氧基自由基','4-羟基TEMPOabc','(2S)-PROXYL','TTM-2Cz-xxx','2,8-二溴苯氧自由基'])
  assert(!(await readName(name,bytes)).smiles,name);
if(values.opsin){
  const run=spawnSync('java',['-Dfile.encoding=UTF-8','-jar',values.opsin,'-o','smi'],{
    input:external.map(r=>r[0]).join('\n')+'\n',encoding:'utf8',maxBuffer:8*1024*1024});
  assert.equal(run.status,0);
  const back=run.stdout.trimEnd().split(/\r?\n/);
  for(const [i,[n,key]] of external.entries())if(!back[i]||rt.canonical(back[i])!==key)issues.push(['opsin',n,back[i]]);
}
console.log(JSON.stringify({stats,unique:seen.size,external:values.opsin?external.length:null,fail:issues.length}));
if(issues.length)for(const fail of issues)console.log(JSON.stringify(fail));
assert.equal(issues.length,0);
