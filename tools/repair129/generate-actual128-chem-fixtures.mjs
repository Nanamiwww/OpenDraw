import fs from'node:fs';import path from'node:path';import{fileURLToPath,pathToFileURL}from'node:url';
import{productHashes,sourceChanges}from'./source-hashes.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),base=path.resolve(args[0]||'MISSING_OLD_BASELINE'),out=path.resolve(args[1]||path.join(here,'../fixtures/actual128-audit-chem'));
if(fs.existsSync(out))throw Error('Existing fixtures protected');
const sourceBefore=productHashes(base),{createRuntime}=await import(pathToFileURL(path.join(base,'tools/naming-major-acceptance/runtime.mjs'))),rt=await createRuntime(base),{Doc}=await import(pathToFileURL(path.join(base,'frontend/dist/js/model.js'))),io=await import(pathToFileURL(path.join(base,'frontend/dist/js/io.js'))),identity=await import(pathToFileURL(path.join(base,'frontend/dist/js/identity.js'))),{namingInputGroup}=await import(pathToFileURL(path.join(base,'frontend/dist/js/namer.js')));
const macro='O1CCOCCOCCOCCOCCOCCOCCOCCOCCOCCOCC1';
const cases=[
 ['si-isotope-wrong','[13CH3][SiH2]OC','en','methoxy(¹³C)methylsilane','rules'],
 ['si-isotope-other-connectivity-correct','CO[13CH2][SiH3]','en','[methoxy(¹³C)methyl]silane',null],
 ['sulfate-numeric-wrong','CCCCCCCCCCCCOS(=O)(=O)OCCCCCCCCCCCC','zh','硫酸二十二酯','rules'],
 ['sulfate-short-correct','CCOS(=O)(=O)OCC','zh','硫酸二乙酯',null],
 ['macro-placeholder-en',macro,'en',null,'rules'],
 ['macro-placeholder-zh',macro,'zh',null,'rules'],
];
fs.mkdirSync(out,{recursive:true});const rows=[];
for(const [id,smiles,lang,observed,expectedStale]of cases){
 const doc=new Doc();io.addMolToDoc(doc,io.smilesToMol(smiles),{});const ids=[...doc.atoms.keys()],prepared=namingInputGroup(doc,{frags:doc.fragments()});if(!prepared.input)throw Error('Old input rejected '+id);const result=rt.nameStructure(prepared.input,lang);
 if(!result.ok||result.version!==7||result.engine!=='OpenDraw 1.0.28'||observed&&result.name!==observed||id.startsWith('macro-')&&!result.name.includes('undefined'))throw Error('Old observation differs '+id+JSON.stringify(result));
 const text=doc.addText(0,80,result.name,{chem:false,gen:{lang,atoms:ids,src:identity.nameSrc(doc,ids),ver:result.version,eng:result.engine}}),file=id+'.chemdoc';
 fs.writeFileSync(path.join(out,file),JSON.stringify(doc.toJSON(),null,2)+'\n');rows.push({id,file,smiles,lang,expectedStale,oldResult:result,oldBinding:structuredClone(text.gen),textId:text.id});
}
const sourceAfter=productHashes(base),sourceChanged=sourceChanges(sourceBefore,sourceAfter);if(sourceChanged.length)throw Error('Old baseline changed');
const report={scope:'Synthetic structures run on actual verified1.0.28 product modules and bound with that old public nameSrc API; serialized through old Doc.toJSON. Not old native EXE/GUI generation or a research file.',baseline:base,sourceBefore,sourceAfter,sourceChanged,rows};
fs.writeFileSync(path.join(out,'provenance.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({fixtures:rows.length,engine:'OpenDraw 1.0.28',version:7,sourceChanged}));
