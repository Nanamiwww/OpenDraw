// CCS 2017 p.125. Construct each benzene starting from the opposite
// rim, without calling the reverse parser to synthesize a test input.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {phaneStructure} from '../frontend/dist/js/naming-phanes.js';
const rt=await createRuntime();
const bytes=async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const input=(k,groups)=>{
  let next='1';
  for(let i=groups.length-1;i>=0;i--){
    const [a,b]=groups[i],p=i<8?i+2:'%'+(i+2);
    next=(i===0?'C1':'C')+'c'+p+'cc'+(b?'('+b+')':'')+(k===3?'cc':'c')+
         (next==='1'?next:'('+next+')')+(k===3?'c':'cc')+p+a;
  }
  return next;
};
const seen=new Set();
let cases=0,aliases=0,old=0;
const base=process.argv[2]?await createRuntime(process.argv[2]):null;
async function check(s,expected,other=[]){
  const key=rt.canonical(s);
  if(!seen.has(key)){
    seen.add(key);
    if(base?.name(s,'zh').name&&base.name(s,'en').name)old++;
  }
  const p=rt.input(s);
  assert(p.input,s);
  const alt={...p,input:permuteInput(p.input,1338125)};
  const reverse=async name=>{
    const r=await readName(name,bytes);
    assert(r.smiles&&!r.ambiguous,name);
    assert.equal(rt.canonical(r.smiles),key,name);
  };
  for(const lang of ['zh','en']){
    const r=namePreparedStructure(p,lang,true);
    assert(r.name,s+' '+r.reason);
    if(expected?.[lang])assert.equal(r.name,expected[lang]);
    assert.equal(r.name,namePreparedStructure(alt,lang).name);
    if(expected?.map){
      const {parent,branches}=r.meta.assignment;
      assert.equal(new Set(parent.map(([id])=>id)).size,parent.length);
      assert.equal(parent.length,expected.map);
      assert.equal(parent.length+branches.reduce((a,b)=>a+b.ids.length,0),p.input.atoms.length);
    }
    await reverse(r.name);
  }
  for(const x of other){await reverse(x);aliases++;}
  cases++;
}
for(const n of [4,5,6,7,8,9,10]){
  const all=pair=>Array(n).fill(pair);
  const word='['+n+']';
  for(const [b,z,e] of [['','',''],['C(C)(C)C','对叔丁基','p-tert-butyl'],['Br','对溴','p-bromo'],['C','对甲基','p-methyl']]){
    const sample=input(3,all(['O',b]));
    const book=n===4&&!b?{zh:'1,3,5,7(1,3)-四苯杂环八蕃-1²,3²,5²,7²-四醇',
      en:'1,3,5,7(1,3)-tetrabenzenacyclooctaphane-1²,3²,5²,7²-tetraol'}:{};
    await check(sample,{...book,map:n*7},[z+'杯'+word+'芳烃',e+'calix'+word+'arene']);
  }
  for(const a of ['O','OC','OCC','OCCC'])for(const b of ['Cl','Br','F','I','CC','N','C']){
    const panel=all([a,b]);
    panel[0]=['O','C(C)(C)C'];
    panel[2]=['OC','Cl'];
    await check(input(3,panel),{map:n*7});
  }
  if(n<5)continue;
  for(const [a,z,e] of [['O','全羟基','perhydroxy'],['OC','全甲氧基','permethoxy'],['OCC','全乙氧基','perethoxy']])
    await check(input(4,all([a,a])),{map:n*7},[z+'柱'+word+'芳烃',e+'pillar'+word+'arene']);
  for(const a of ['O','OC','OCC'])for(const b of ['OC','OCC','OCCC']){
    const panel=all([a,b]);panel[2]=['O','OCCC'];
    await check(input(4,panel),{map:n*7});
  }
}
for(const n of [4,5,6,7,8]){
  const word=3*n+'-';
  await check('C1CO'+'CCO'.repeat(n-1)+'1',null,[word+'冠-'+n,word+'crown-'+n]);
  if(n<=6)await check('c1ccc2c(c1)O'+'CCO'.repeat(n-1)+'2',null,['苯并-'+word+'冠-'+n,'benzo-'+word+'crown-'+n]);
}
await check('c1ccc2c(c1)OCCOCCOc1ccccc1OCCOCCO2',null,['二苯并-18-冠-6','dibenzo-18-crown-6']);
for(const text of ['柱[5]芳烃','杯[400]芳烃','18-冠-5','18-crown-5','p-bromocalix[4]arenex',
    '1,3,5,7(1,3)-四苯杂环八蕃-12,32,52,72-四醇','1,3,5,7(1,3)-四苯杂环八蕃-1²,1²,5²,7²-四醇']){
  assert(!phaneStructure(text),text);
}
const cap=input(3,Array(4).fill(['O','Br']));
for(const variant of [cap.replace('C1','[13CH2]1'),cap.replace('C1','[NH]1'),cap.replace('Br','C#N')]){
  assert(!rt.name(variant,'zh').name?.includes('四苯杂环八蕃'),variant);
}
console.log({cases,unique:seen.size,aliases,...(base?{baseline:old}:{})});
