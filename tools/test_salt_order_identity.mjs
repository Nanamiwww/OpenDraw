import fs from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {legacySaltOrderIssue} from '../frontend/dist/js/naming.js';
const rt=await createRuntime(),rows=[];let checks=0,failures=0;
const check=(ok,s)=>{checks++;if(!ok){failures++;console.error('FAIL '+s);}};
for(const [id,s,lang,text,expected]of[
 ['Na-TMA','[Na+].C[N+](C)(C)C.[Br-].[Cl-]','en','N,N,N-trimethylmethanaminium sodium bromide chloride',true],
 ['K-TMA-family','[K+].C[N+](C)(C)C.[Br-].[Cl-]','en','N,N,N-trimethylmethanaminium potassium bromide chloride',true],
 ['already-correct','[Na+].C[N+](C)(C)C.[Br-].[Cl-]','en','sodium N,N,N-trimethylmethanaminium bromide chloride',false],
 ['different-text','[Na+].C[N+](C)(C)C.[Br-].[Cl-]','en','reviewer annotation',false],
 ['Chinese-not-migrated','[Na+].C[N+](C)(C)C.[Br-].[Cl-]','zh','溴化氯化钠四甲基铵',false],
 ['one-cation-kind','C[N+](C)(C)C.C[N+](C)(C)C.[Br-].[Cl-]','en','bis(N,N,N-trimethylmethanaminium) bromide chloride',false],
 ['two-cations-old-correct','[K+].[Na+].[Cl-].[Cl-]','en','potassium sodium dichloride',false],
 ['nuclide-no-drop','[22Na+].C[N+](C)(C)C.[Br-].[Cl-]','en','N,N,N-trimethylmethanaminium sodium bromide chloride',false],
 ['different-H-q','[Na+].CN(C)C.[Br-].[Cl-]','en','N,N,N-trimethylmethanaminium sodium bromide chloride',false],
 ['Chinese-numeric-separator','CCn1cc[n+](C)c1.F[B-](F)(F)F','zh','四氟硼酸 1-乙基-3-甲基-1H-咪唑-3-正离子',true],
 ['Chinese-correct-hyphen','CCn1cc[n+](C)c1.F[B-](F)(F)F','zh','四氟硼酸-1-乙基-3-甲基-1H-咪唑-3-正离子',false],
 ['Chinese-numeric-neighbor','C[NH+](C)CCF.[Br-]','zh','溴化 2-氟-N,N-二甲基乙-1-铵',true],
 ['Chinese-no-fake-text','C[NH+](C)CCF.[Br-]','zh','溴化 3-氟-N,N-二甲基丙-1-铵',false],
 ['Chinese-letter-hyphen-stays-valid','CNC[NH3+].[Cl-]','zh','氯化-N-甲基乙铵',false],
]){
 const p=rt.input(s),before=JSON.stringify(p.input),actual=legacySaltOrderIssue(p.input,lang,text);check(actual===expected,id);check(JSON.stringify(p.input)===before,id+' input unchanged');
 const permutations=[];for(let seed=1;seed<=8;seed++){const x=legacySaltOrderIssue(permuteInput(p.input,seed),lang,text);check(x===expected,id+' permutation'+seed);permutations.push({seed,actual:x});}rows.push({id,s,lang,text,expected,actual,permutations});
}
const summary={checks,failures};if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({summary,rows},null,2));console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
