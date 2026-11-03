import fs from 'node:fs';import path from 'node:path';import {spawnSync}from'node:child_process';import{createHash}from'node:crypto';import{fileURLToPath,pathToFileURL}from'node:url';
import{productHashes,sourceChanges}from'./source-hashes.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),arg=(k,d)=>{const i=process.argv.indexOf(k);return i<0?d:process.argv[i+1];};
const src=path.resolve(arg('--src',path.join(here,'../..'))),workspace=path.resolve(src,'../../../..'),out=path.resolve(arg('--out','chem-isotope-opsin'));
const sourceBefore=productHashes(src);
const baseline=process.argv.includes('--baseline'),java=arg('--java',path.join(workspace,'work/toolchain/opsin-2.9.0/jre/jdk-17.0.20.1+1-jre/bin/java.exe')),jar=arg('--jar',path.join(workspace,'work/toolchain/opsin-2.9.0/opsin-cli-2.9.0-jar-with-dependencies.jar'));
const simple=JSON.parse(fs.readFileSync(path.join(here,'chem-cases.json'),'utf8')).isotopeSilicon.map(([id,smiles])=>({id,smiles}));
const cross=JSON.parse(fs.readFileSync(path.join(here,'isotope-ring-cross-cases.json'),'utf8')).cases;
const {createRuntime,permuteInput}=await import(pathToFileURL(path.join(src,'tools/naming-major-acceptance/runtime.mjs'))),rt=await createRuntime(src);
const rows=[],checks=[];for(const row of [...simple,...cross]){
 const raw=rt.input(row.smiles);if(!raw.input)throw Error('Invalid independent input '+row.id);
 const actual=rt.nameStructure(raw.input,'en');if(!actual.ok)throw Error('Actual candidate name unavailable '+row.id+': '+actual.reason);
 let permutationDifferences=0;for(let seed=1;seed<=12;seed++)for(const lang of ['en','zh']){const original=rt.nameStructure(raw.input,lang),r=rt.nameStructure(permuteInput(raw.input,seed),lang);if(JSON.stringify([r.ok,r.name,r.reason])!==JSON.stringify([original.ok,original.name,original.reason]))permutationDifferences++;}
 rows.push({id:row.id,smiles:row.smiles,kind:'actual-candidate-output',name:actual.name,canonical:rt.canonical(row.smiles),permutationDifferences});
}
for(const ext of['.json','.names.txt','.smiles.txt','.stderr.txt'])if(fs.existsSync(out+ext))throw Error('Existing result protected '+out+ext);
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out+'.names.txt',rows.map(r=>r.name).join('\n')+'\n');
const proc=spawnSync(java,['-Xmx256m','-Dfile.encoding=UTF-8','-jar',jar,'-n','-o','smi',out+'.names.txt',out+'.smiles.txt'],{windowsHide:true,timeout:120000,encoding:'utf8',maxBuffer:4*1024*1024});
fs.writeFileSync(out+'.stderr.txt',proc.stderr||'');if(proc.error||proc.status!==0)throw Error('Offline OPSIN failed '+(proc.error?.message||proc.stderr));
const parsed=fs.readFileSync(out+'.smiles.txt','utf8').trimEnd().split(/\r?\n/);if(parsed.length!==rows.length)throw Error('OPSIN line count differs');
rows.forEach((r,i)=>{const parts=parsed[i].split('\t');if(parts[1]&&parts[1]!==r.name)throw Error('OPSIN line name differs');r.parsedSmiles=parts[0];try{r.parsedCanonical=parts[0]?rt.canonical(parts[0]):null;}catch{r.parsedCanonical=null;}r.graphExact=r.parsedCanonical===r.canonical;});
const sourceAfter=productHashes(src),sourceChanged=sourceChanges(sourceBefore,sourceAfter);
const report={scope:'Actual current names only (no independent-expected candidate substitution); offline structure correspondence preserves nuclei/charge/stereo, not PIN or Chinese certification',baseline,source:src,sourceBefore,sourceAfter,sourceChanged,java,jar,jarSHA256:createHash('sha256').update(fs.readFileSync(jar)).digest('hex'),inputGraphs:rows.length,actualNameRows:rows.length,exactGraph:rows.filter(r=>r.graphExact).length,graphDifferences:rows.filter(r=>!r.graphExact).length,permutationComparisons:rows.length*12*2,permutationDifferences:rows.reduce((n,r)=>n+r.permutationDifferences,0),stderr:proc.stderr||'',rows};
fs.writeFileSync(out+'.json',JSON.stringify(report,null,2));console.log(JSON.stringify({inputGraphs:report.inputGraphs,actualNameRows:report.actualNameRows,exactGraph:report.exactGraph,graphDifferences:report.graphDifferences,permutationDifferences:report.permutationDifferences,baseline},null,2));
if(sourceChanged.length||!baseline&&(report.graphDifferences||report.permutationDifferences))process.exitCode=1;
