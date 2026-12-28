// Use exactly the same WebAssembly graph and descriptors as the app.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createInterface} from 'node:readline';
import {createHash} from 'node:crypto';
import {solventContext} from '../../frontend/dist/js/solvent-context.js';
import {moleculeGraph} from '../../frontend/dist/js/research-graph.js';
import {supportsNMR} from '../../frontend/dist/js/nmr-features.js';
const root=process.argv[2];
const rd=await createRequire(import.meta.url)('../../frontend/dist/lib/RDKit_minimal.js')();
const output=fs.createWriteStream(path.join(root,'context.jsonl'));
const lines=createInterface({input:fs.createReadStream(path.join(root,'pairs.jsonl')),crlfDelay:Infinity});
let prev=null,count=0,seen=0;
for await (const line of lines){
  const [smiles]=JSON.parse(line);
  if(prev===smiles)continue;
  seen++;prev=smiles;
  let mol;
  try{
    mol=rd.get_mol(smiles);
    if(!mol?.is_valid())continue;
    const graph=moleculeGraph(mol);
    if(!supportsNMR(graph))continue;
    const id=rd.get_inchikey_for_inchi(mol.get_inchi()).split('-')[0];
    if(!/^[A-Z]{14}$/.test(id))continue;
    const fold=parseInt(createHash('sha256').update(id).digest('hex').slice(0,8),16)%10;
    const sites=new Set(graph.nodes.filter(a=>a.z===6).map(a=>a.rank??a.index)).size;
    output.write(JSON.stringify({smiles,id,fold,sites,...solventContext(graph)})+'\n');
    count++;
  }catch{}finally{mol?.delete();}
}
output.end();
console.log({seen,count});
if(!count||count<seen*.6)throw Error('Missing canonical InChIKey');
