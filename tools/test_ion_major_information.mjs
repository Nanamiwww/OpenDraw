// Information/identity checks, separate from the independently committed
// normative names in tools/naming-major-acceptance/i01-oracles.json.
import fs from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
const rt=await createRuntime(),rows=[];let checks=0,failures=0;
const test=(ok,label)=>{checks++;if(!ok){failures++;console.error('FAIL '+label);}};
for(const [id,a,b,same]of[
 ['amidine-same-H-resonance','CC(=[NH2+])N(C)C','CC(N)=[N+](C)C',true],
 ['guanidine-same-H-resonance','CN(C)C(N)=[NH2+]','C[N+](C)=C(N)N',true],
 ['hydrazine-H-position','C[NH2+]N','CN[NH3+]',false],
 ['thioate-same-H-resonance','CC(=O)[S-]','CC([O-])=S',true],
])for(const lang of ['en','zh']){
 const x=rt.name(a,lang),y=rt.name(b,lang);test(x.ok&&y.ok,id+' '+lang+' both named');test((x.name===y.name)===same,id+' '+lang+' correct equivalence boundary');rows.push({id,lang,a,b,resultA:x,resultB:y,same});
}
for(const [id,smiles,masses]of[
 ['onium-O18','C[18OH+]C',['¹⁸O']],
 ['onium-D','C[O+]([2H])C',['²H']],
 ['hydrazinium-N15','C[15NH2+]N',['¹⁵N']],
 ['amidine-N15-supported','CC(=[15NH2+])N',['¹⁵N']],
 ['azanide-N15-supported','C[15N-]C(=O)C',['¹⁵N']],
 ['thioate-S34-supported','CC(=O)[34S-]',['³⁴S']],
 ['stereo-sulfanium','C[S@+](CC)c1ccccc1',[]],
 ['stereo-branch','C[C@H](O)C[OH2+]',[]],
 ['EZ-branch','C/C=C/[OH2+]',[]],
]){
 const p=rt.input(smiles);test(!!p.input,id+' application input');if(!p.input)continue;
 const before=JSON.stringify(p.input),specific=[...(p.input.cip?.atoms||[]).map(([,d])=>d),...(p.input.cip?.bonds||[]).map(([, ,d])=>d)];
 for(const lang of ['en','zh']){
  const result=rt.nameStructure(p.input,lang);test(JSON.stringify(p.input)===before,id+' '+lang+' no input mutation');
  if(id.endsWith('-supported'))test(result.ok,id+' '+lang+' implemented nuclear target must name');
  if(result.ok){for(const s of masses)test(result.name.includes(s),id+' '+lang+' isotope '+s);for(const d of specific)test(result.name.includes(d.replace(/[()]/g,'')),id+' '+lang+' stereo '+d);}
  else test(!!result.reason,id+' '+lang+' explicit refusal');
  for(let seed=1;seed<=8;seed++){const r=rt.nameStructure(permuteInput(p.input,seed),lang);test(r.ok===result.ok&&(r.ok?r.name===result.name:r.reason===result.reason),id+' '+lang+' permutation'+seed);}
  rows.push({id,lang,smiles,masses,specific,result});
 }
}
const summary={scope:'Offline information-preservation checks; a safe refusal of an unimplemented isotope target is not a naming success.',checks,failures,rows:rows.length};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({summary,rows},null,2));console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
