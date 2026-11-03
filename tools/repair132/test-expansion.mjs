// Rule-derived bilingual gold, independent OPSIN reverse parsing, atom/bond
// permutations and deliberately bad answers. No network or desktop actions.
import fs from'node:fs';import path from'node:path';import{fileURLToPath}from'node:url';import{spawnSync}from'node:child_process';import{createRuntime,permuteInput}from'../naming-major-acceptance/runtime.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),args=process.argv.slice(2),arg=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const out=path.resolve(arg('--out','expansion-results.json')),java=arg('--java'),opsin=arg('--opsin');if(!java||!opsin||fs.existsSync(out))throw Error('Supply --java, --opsin and a new --out file');
const rt=await createRuntime(root),rows=JSON.parse(fs.readFileSync(path.join(here,'fixtures/fluorescein-matrix.json'))),checks=[],calls=[];
const check=(id,ok,detail)=>checks.push({id,ok,detail});const canonical=new Set();let comparisons=0;
// Preserve the 1.0.32 fixture; upgrade only graph-identical references frozen for 1.0.35.
const refs135=JSON.parse(fs.readFileSync(path.join(here,'../repair135/naming-reference-current.json'),'utf8')).cases;
const explicitUpgrades=[];for(const row of rows){if(row.expected!=='refuse')continue;const ref=refs135.find(r=>r.expected==='name'&&rt.canonical(r.smiles)===rt.canonical(row.smiles));if(ref){explicitUpgrades.push({id:row.id,reference:ref.id,oldExpected:row.expected});row.expected='name';row.en=ref.en;row.zh=ref.zh;}}
for(const r of rows){
 const c=rt.canonical(r.smiles);check(r.id+'/unique',!canonical.has(c));canonical.add(c);
 const p=rt.input(r.smiles);check(r.id+'/input',!!p.input);if(!p.input)continue;
 for(const lang of['en','zh']){
  const result=rt.nameStructure(p.input,lang);calls.push({id:r.id,lang,smiles:r.smiles,result});
  check(r.id+'/'+lang+'/gold',!result.error&&(r.expected==='refuse'?!result.ok:result.ok&&result.name===r[lang]),{expected:r[lang]||r.expected,actual:result});
  for(let seed=1;seed<=32;seed++){
   const z=rt.nameStructure(permuteInput(p.input,seed),lang);comparisons++;
   check(r.id+'/'+lang+'/shuffle'+seed,!z.error&&(result.ok?z.ok&&z.name===result.name:!z.ok&&z.reason===result.reason),z);
  }
 }
}
const successful=calls.filter(c=>c.lang==='en'&&c.result.ok),base=rows.find(r=>r.id==='fluorescein'),wrong=[
 {id:'lost-OH',name:rows.find(r=>r.id==='oh-3′').en,smiles:base.smiles},
 {id:'both-OH-lost',name:rows[0].en,smiles:base.smiles},
 {id:'wrong-carboxy-position',name:rows.find(r=>r.id==='carboxy5').en,smiles:rows.find(r=>r.id==='carboxy6').smiles},
 {id:'13C-moved',name:rows.find(r=>r.id==='13C5').en,smiles:rows.find(r=>r.id==='13C3').smiles},
 {id:'prime-lost',name:rows.find(r=>r.id==='13C3′').en.replace('3′-¹³C','3-¹³C'),smiles:rows.find(r=>r.id==='13C3′').smiles},
 {id:'18O-wrong-role',name:rows.find(r=>r.id==='carbonyl18O').en,smiles:rows.find(r=>r.id==='lactone18O').smiles},
 {id:'open-as-closed',name:base.en,smiles:rows.find(r=>r.id==='open-quinone').smiles},
 {id:'charge-lost',name:base.en,smiles:rows.find(r=>r.id==='phenoxide').smiles},
 {id:'counterion-lost',name:base.en,smiles:rows.find(r=>r.id==='phenoxide-Na').smiles},
 {id:'ring-O-lost-as-fluorene',name:'spiro[fluorene-9,9′-xanthene]',smiles:rows.find(r=>r.id==='core').smiles},
 {id:'carbonyl-lost',name:'3′,6′-dihydroxy-3H-spiro[[2]benzofuran-1,9′-xanthene]',smiles:base.smiles},
];
const all=[...successful.map(c=>({id:c.id,name:c.result.name,smiles:c.smiles,expected:true})),...wrong.map(w=>({...w,expected:false}))],names=out+'.names.txt',parsed=out+'.opsin.smi';
fs.writeFileSync(names,all.map(x=>x.name).join('\n')+'\n',{flag:'wx'});
const p=spawnSync(java,['-jar',opsin,'-osmi',names,parsed],{encoding:'utf8',timeout:120000,windowsHide:true});fs.writeFileSync(out+'.opsin.log',(p.stdout||'')+(p.stderr||''));check('opsin-exit',p.status===0,p.error?.message);
const lines=fs.existsSync(parsed)?fs.readFileSync(parsed,'utf8').split(/\r?\n/):[];
const reverse=all.map((x,i)=>{let same=false,error=null;try{same=!!lines[i]&&rt.canonical(lines[i])===rt.canonical(x.smiles);}catch(e){error=e.message;}check('reverse/'+x.id,same===x.expected,{same,error,parsed:lines[i]});return{...x,parsed:lines[i],same,error};});
const result={explicitUpgrades,scope:'Product naming engine; Historical 1.0.32 49-graph regression; exact graph-matched 1.0.35 upgrades are separately listed. 32 permutations per graph/language. OPSIN supports structure correspondence, not PIN certification.',structures:rows.length,newPositive:rows.filter(r=>r.expected==='name').length,refusals:rows.filter(r=>r.expected==='refuse').length,comparisons,calls,reverse,checks,failed:checks.filter(c=>!c.ok)};
fs.writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({structures:rows.length,comparisons,reverse:reverse.length,failed:result.failed.length}));if(result.failed.length)process.exitCode=1;
