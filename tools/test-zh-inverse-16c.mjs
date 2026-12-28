import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readName} from '../frontend/dist/js/opsin.js';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
const bytes=async file=>new Uint8Array(fs.readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
const rt=await createRuntime();let ok=0,bad=0,skip=0,total=0;
const out=[];
for(const c of [1,2,3,4,5,6,8,10,12,13,14]){
 const r='C'.repeat(c);
 const forms=[r+'[Hg]Cl',r+'[Hg]Br',r+'[Hg]I',r+'NP(=S)(Cl)Cl',r+'NP(=O)(N'+r+')N'+r,r+'NP(=S)(N'+r+')N'+r,r+'P(N)(N)=O',
 r+'Nc1ccc(-c2ccc(N'+r+')cc2)cc1',r+'OC(=N)c1ccccc1',r+'NN=Nc1ccccc1',r+'N('+r+')N=Nc1ccccc1',
 r+'N=c1ssc(=O)n1'+r,r+'NC(=N)C(=N)N'+r,r+'SC(=NCC)NCC',r+'OOC(=O)c1ccccc1',
 r+'OP(=O)(CCCCP(=O)(O'+r+')O'+r+')O'+r,r+'OC(=O)OCOC(=O)O'+r,r+'[N+](C)(C)C.O=S(=O)([O-])c1ccc(Cl)cc1',
 r+'N('+r+')C(=S)SSC(=S)N('+r+')'+r,r+'N(C#N)'+r];
 for(const [i,s] of forms.entries()){
  total++;const n=rt.name(s,'zh');
  if(!n.ok){skip++;continue;}
  const rev=await readName(n.name,bytes);const got=rev.smiles&&rt.canonical(rev.smiles);
  if(got===rt.canonical(s)){ok++;continue;}
  if(got)bad++;
  out.push([i+1,c,n.name,got,rev.code]);
 }
}
assert.deepEqual(out,[]);
assert.equal(ok,220);assert.equal(bad,0);assert.equal(skip,0);
const invalid=[
 "P,P′-(乙-1,5-叉基)二膦酸四乙酯","P,P′-(己-0,6-叉基)二膦酸四乙酯","P,P′-(丁-1,2-叉基)二膦酸五乙酯",
 "N⁴,N⁴′-四甲基[1,1′-联苯]-4,4′-二胺","N⁴,N⁵′-二苯基[1,1′-联苯]-4,4′-二胺",
 "N,N′,S-二乙基异硫脲","S-辛基-N,N′-三甲基异硫脲","N,N′,N′′-二庚基硫代磷酰三胺",
 "N¹,N³-二乙基乙二脒","3,5-二甲基-1-苯基丙氮-1-烯","8-乙基-5-(乙氨亚基)-1,2,4-二硫氮杂环戊-3-酮",
 "氯化(9-羟基苯基)汞","氯化乙基汞碎片","4-氯苯-1-磺酸十二烷基(四甲基)铵"
];
for(const word of invalid){
 const result=await readName(word,bytes);
 assert(!result.smiles||result.ambiguous,word+' '+result.smiles);
}
console.log({total,ok,negative:invalid.length});
