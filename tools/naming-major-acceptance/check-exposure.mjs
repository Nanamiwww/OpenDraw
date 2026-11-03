// Structure-only exposure screen. Never imports a product naming engine,
// returns existing molecules, expected names, or observed product outputs.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),major=path.resolve(root,'../..'),req=createRequire(import.meta.url);
const input=process.argv[2];
if(!input)throw Error('Usage: node check-exposure.mjs <author-candidate-json> [new-report-json]');
const RD=await req(path.join(root,'frontend/dist/lib/RDKit_minimal.js'))({locateFile:()=>path.join(root,'frontend/dist/lib/RDKit_minimal.wasm')});
const canonical=s=>{let m;try{m=RD.get_mol(s);return m?m.get_smiles():null;}catch{return null;}finally{m?.delete();}};
const known=new Map(),knownFiles=[];
function scan(o,fn,context='?'){
 if(Array.isArray(o)){for(const r of o)scan(r,fn,context);return;}
 if(!o||typeof o!=='object')return;
 const id=typeof o.id==='string'?o.id:context;
 if(typeof o.smiles==='string')fn(id,o.smiles);
 else if(typeof o.input?.smiles==='string')fn(id,o.input.smiles);
 for(const[k,v]of Object.entries(o))if(k!=='input'&&v&&typeof v==='object')scan(v,fn,id);
}
const paths=[path.join(major,'planning-baseline/候选种子与当前输出.json'),...fs.readdirSync(here).filter(f=>f==='cases-dev.json'||f==='first-oracles.json'||f==='remaining-pbsi.json'||/oracles.*\.json$/.test(f)).map(f=>path.join(here,f))];
for(const file of paths)if(fs.existsSync(file)){
 const setID=path.basename(file);knownFiles.push(setID);
 scan(JSON.parse(fs.readFileSync(file,'utf8')),(id,s)=>{const c=canonical(s);if(c){if(!known.has(c))known.set(c,new Set());known.get(c).add(setID+':'+id);}});
}
const rows=[],inside=new Map();
scan(JSON.parse(fs.readFileSync(path.resolve(input),'utf8')),(id,s)=>{
 const c=canonical(s),sources=c?[...known.get(c)||[]]:[],previous=c?inside.get(c):null;
 rows.push({id,valid:!!c,duplicate:sources.length>0||!!previous,exposureSets:sources,...(previous?{duplicateCandidateID:previous}:{})});
 if(c&&!previous)inside.set(c,id);
});
const report={scope:'Structure-only screen of explicitly authored development pools; no product naming calls or chemical names in this report. This is not a claim to enumerate every dynamically constructed legacy regression input.',knownPoolIDs:knownFiles,rows};
if(process.argv[3]){const out=path.resolve(process.argv[3]);if(fs.existsSync(out))throw Error('Existing output protected');fs.writeFileSync(out,JSON.stringify(report,null,2));}
console.log(JSON.stringify(report));
