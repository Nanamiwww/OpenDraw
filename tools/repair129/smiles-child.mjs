import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const [src,mode]=process.argv.slice(2),mod=f=>import(pathToFileURL(path.join(src,'frontend/dist/js',f)).href);
let parse;
if(mode==='product-import'){
 const req=createRequire(import.meta.url),RD=await req(path.join(src,'frontend/dist/lib/RDKit_minimal.js'))({locateFile:()=>path.join(src,'frontend/dist/lib/RDKit_minimal.wasm')});
 (await mod('rdkit.js')).setRDKit(RD);parse=(await mod('io.js')).smilesToMol;
}else parse=(await mod('smiles.js')).parseSmiles;
process.on('message',({smiles})=>{
 try{const m=parse(smiles);process.send({kind:'result',accepted:!!m,atoms:m?.atoms?.length,bonds:m?.bonds?.length});}
 catch(e){process.send({kind:'result',accepted:false,error:{name:e.constructor.name,message:e.message}});}
 process.disconnect();
});
process.send({kind:'ready'});
