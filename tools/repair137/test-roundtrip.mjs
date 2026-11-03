import fs from 'node:fs';import {createRuntime} from '../naming-major-acceptance/runtime.mjs';import {Doc} from '../../frontend/dist/js/model.js';import {addMolToDoc,smilesToMol} from '../../frontend/dist/js/io.js';import {parseMolfile} from '../../frontend/dist/js/molfile.js';import {makeMol} from '../../frontend/dist/js/exporter.js';import {namingGroups,namingInputGroup} from '../../frontend/dist/js/namer.js';
const R=await createRuntime(),mat=['naming-matrix-frozen.json','naming-supplement-frozen.json'].flatMap(f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url))).cases),checks=[],failures=[],outputs=[];
const check=(id,actual,expected)=>{const x={id,ok:actual===expected,actual,expected};checks.push(x);if(!x.ok)failures.push(x);};
for(const r of mat.filter(x=>x.expected==='name')){
 const d=new Doc();addMolToDoc(d,smilesToMol(r.smiles),{});const original=JSON.stringify(d.toJSON());
 for(const version of ['V2000','V3000']){
  try{
   const text=makeMol(d,null,{version}),after=R.canonical(text);check(r.id+'/'+version+'/graph',after,R.canonical(r.smiles));
   const d2=new Doc();addMolToDoc(d2,parseMolfile(text),{});const restored=Doc.fromJSON(JSON.parse(JSON.stringify(d2.toJSON()))),again=makeMol(restored,null,{version});check(r.id+'/'+version+'/reopen',R.canonical(again),R.canonical(r.smiles));
   const groups=namingGroups(restored,[...restored.atoms.keys()]);check(r.id+'/'+version+'/record',groups.length,1);
   const inp=namingInputGroup(restored,groups[0]);for(const lang of ['en','zh']){const n=inp.input?R.nameStructure(inp.input,lang):{reason:inp.reason};check(r.id+'/'+version+'/'+lang,n.name,R.name(r.smiles,lang).name);}
   outputs.push({id:r.id,version,mol:text});
  }catch(e){failures.push({id:r.id+'/'+version,error:e.stack});}
 }
 check(r.id+'/unmodified',JSON.stringify(d.toJSON()),original);
}
fs.writeFileSync(process.argv[2],JSON.stringify({rows:mat.filter(x=>x.expected==='name').length,checks,failures,outputs},null,2),{flag:'wx'});console.log(JSON.stringify({checks:checks.length,failures:failures.map(x=>({id:x.id,actual:x.actual,expected:x.expected,error:x.error}))}));process.exitCode=failures.length?1:0;
