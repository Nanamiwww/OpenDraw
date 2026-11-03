// Baseline observations only; never turns engine output into an oracle.
// Holdout rows are excluded before constructing any runtime input.
import fs from'node:fs';import path from'node:path';import crypto from'node:crypto';import{fileURLToPath}from'node:url';import{createRuntime}from'./runtime.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),baselineRoot=process.env.NAMING_BASELINE_ROOT||fileURLToPath(new URL('../../../../baseline127/OpenDraw/',import.meta.url));
if(!process.argv[2])throw Error('Provide an evidence JSON output path');
if(fs.existsSync(process.argv[2]))throw Error('Existing baseline evidence protected');
const o=JSON.parse(fs.readFileSync(path.join(here,'cases-dev.json'),'utf8')),cases=o.cases.filter(c=>c.split==='dev');
const rt=await createRuntime(baselineRoot),rows=[];
for(const c of cases){const observed={};let imported=null;
 try{if(c.input.document)imported=rt.inputDocument(c.input.document);for(const l of ['en','zh'])observed[l]=imported?(imported.input?rt.nameStructure(imported.input,l):{ok:false,reason:imported.reason}):rt.name(c.input.smiles,l);}catch(e){for(const l of ['en','zh'])observed[l]={ok:false,reason:e.message,error:true};}
 rows.push({id:c.id,package:c.package,canonical:rt.canonical(c.input.smiles),...(c.input.document?{inputKind:'document',documentSHA256:c.input.documentSHA256,importEvidence:imported?.importEvidence}:{}),observed});
}
const hash=crypto.createHash('sha256').update(fs.readFileSync(path.join(baselineRoot,'frontend/dist/js/naming.js'))).digest('hex');
const report={scope:'isolated offline independently unpacked 1.0.27 baseline observations, no current engine/oracle generation; no holdout engine exposure',baselineRoot,baselineNamingSHA256:hash,holdoutRowsExcluded:o.cases.filter(c=>c.split==='holdout').length,rows};
fs.mkdirSync(path.dirname(path.resolve(process.argv[2])),{recursive:true});fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));console.log(JSON.stringify({structures:rows.length,holdoutRowsExcluded:report.holdoutRowsExcluded,baselineNamingSHA256:hash,languages:Object.fromEntries(['en','zh'].map(l=>[l,{named:rows.filter(r=>r.observed[l].ok).length,refused:rows.filter(r=>!r.observed[l].ok&&!r.observed[l].error).length,errors:rows.filter(r=>r.observed[l].error).length}]))}));
