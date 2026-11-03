// Offline OPSIN2.9 CLI cross-check. Correspondence only, never a PIN or
// Chinese-normative oracle. No network, clipboard, GUI or relaxed stereo.
// OPSIN2.9 Cli.interactiveSmilesOutput prints every nonempty result message
// to stderr, including warnings: official source
// https://github.com/dan2097/opsin/blob/2.9.0/opsin-cli/src/main/java/uk/ac/cam/ch/wwmm/opsin/Cli.java
import fs from'node:fs';import path from'node:path';import{spawnSync}from'node:child_process';import{createRequire}from'node:module';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
import {selectOpsinEntries} from './opsin-input.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),workspace=path.resolve(root,'../../../..'),req=createRequire(import.meta.url);
const args=process.argv.slice(2),option=(k,d)=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)||d,pos=args.filter(a=>!a.startsWith('--'));
if(pos.length!==2)throw Error('Usage: node opsin-offline.mjs <oracle/cases/development-result.json> <new-output-prefix> [--java=path] [--jar=path]');
const java=option('java',process.env.JAVA_EXE||path.join(workspace,'work/toolchain/opsin-2.9.0/jre/jdk-17.0.20.1+1-jre/bin/java.exe')),jar=option('jar',process.env.OPSIN_JAR||path.join(workspace,'work/toolchain/opsin-2.9.0/opsin-cli-2.9.0-jar-with-dependencies.jar'));
for(const f of[java,jar])if(!fs.existsSync(f))throw Error('Missing offline tool '+f);
const input=path.resolve(pos[0]),prefix=path.resolve(pos[1]);for(const ext of['.names.txt','.smiles.txt','.stderr.txt','.json'])if(fs.existsSync(prefix+ext))throw Error('Existing output protected '+prefix+ext);
const source=JSON.parse(fs.readFileSync(input,'utf8'));
const extracted=selectOpsinEntries(source),{entries}=extracted;
if(!entries.length)throw Error('No English names');
const names=[...new Set(entries.map(e=>e.name))];if(names.some(n=>/[\r\n\t]/.test(n)))throw Error('Names must be one plain line');
fs.mkdirSync(path.dirname(prefix),{recursive:true});fs.writeFileSync(prefix+'.names.txt',names.join('\n')+'\n');
const start=performance.now(),r=spawnSync(java,['-Xmx256m','-Dfile.encoding=UTF-8','-jar',jar,'-n','-o','smi',prefix+'.names.txt',prefix+'.smiles.txt'],{windowsHide:true,encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024});
fs.writeFileSync(prefix+'.stderr.txt',r.stderr||'');if(r.error||r.status!==0)throw Error('OPSIN process failed '+JSON.stringify({error:r.error?.message,exit:r.status,stderr:r.stderr}));
const lines=fs.readFileSync(prefix+'.smiles.txt','utf8').split(/\r?\n/);if(lines.at(-1)==='')lines.pop();
if(lines.length!==names.length)throw Error('OPSIN output line alignment differs; inspect raw output before comparison');
const parsed=new Map();for(let i=0;i<names.length;i++){const tab=lines[i].indexOf('\t'),p=tab<0?{smiles:lines[i],outputName:null}:{smiles:lines[i].slice(0,tab),outputName:lines[i].slice(tab+1)};if(p.outputName&&p.outputName!==names[i])throw Error('OPSIN returned a different name/line '+i);parsed.set(names[i],p);}
const RD=await req(path.join(root,'frontend/dist/lib/RDKit_minimal.js'))({locateFile:()=>path.join(root,'frontend/dist/lib/RDKit_minimal.wasm')});
function canon(s){if(!s)return null;let m;try{m=RD.get_mol(s);return m?m.get_smiles():null;}catch{return null;}finally{m?.delete();}}
const results=entries.map(e=>{const p=parsed.get(e.name),expectedCanonical=canon(e.smiles),parsedCanonical=canon(p.smiles);return {...e,parsedSmiles:p.smiles,expectedCanonical,parsedCanonical,status:!p.smiles?'unparsed':!parsedCanonical?'invalid-parse':parsedCanonical===expectedCanonical?'exact-graph':'graph-difference'};});
const counts={};for(const e of results)counts[e.status]=(counts[e.status]||0)+1;
const report={scope:'Offline independent English name→structure correspondence only. Exact canonical isomeric SMILES comparison retains isotope, charge and stereo; no tautomer folding or relaxed parsing. Warnings remain in stderr and require review. No PIN or Chinese correctness conclusion.',input,java,jar,jarSHA256:createHash('sha256').update(fs.readFileSync(jar)).digest('hex'),commandFlags:['-Xmx256m','-Dfile.encoding=UTF-8','-n','-o','smi'],elapsedMs:+(performance.now()-start).toFixed(1),uniqueNames:names.length,entries:entries.length,inputSelection:extracted,counts,stderr:r.stderr||'',results};
fs.writeFileSync(prefix+'.json',JSON.stringify(report,null,2));console.log(JSON.stringify({uniqueNames:names.length,entries:entries.length,counts,elapsedMs:report.elapsedMs,stderr:r.stderr||''}));
if(results.some(x=>x.kind!=='baseline-output'&&x.status!=='exact-graph'))process.exitCode=1;
