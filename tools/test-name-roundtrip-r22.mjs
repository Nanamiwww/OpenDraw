// Test the shipped, offline name entry point against previous independent
// structural fixtures. Do not synthesize test names with the forward reader.
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { readName } from '../frontend/dist/js/opsin.js';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';

const rt=await createRuntime();
const load=file=>readFile(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url));
const seen=new Map(),fail=[];
let total=0;
for(const group of ['inorganic','reagents','ureas','chalcogens','rings','materials','coordination','lipids','biochemical']) {
  const {cases}=await import('./rule21/'+group+'.mjs');
  const before=seen.size;
  for(const [structure,,name] of cases){
    total++;
    const ref=rt.canonical(structure);
    if(seen.has(name)){
      assert.equal(seen.get(name),ref,group+' homonym '+name);
      continue;
    }
    const parsed=await readName(name,load);
    const answer=parsed.smiles&&!parsed.ambiguous&&rt.canonical(parsed.smiles);
    if(!answer||answer!==ref)fail.push({group,name,answer,ref});
    seen.set(name,ref);
  }
  console.log(group,seen.size-before,'distinct names');
}
assert.equal(total,17046);
assert.equal(fail.length,0,JSON.stringify(fail.slice(0,5)));
assert.equal(seen.size,17046);
console.log('Independent rule 21 structures from Chinese names:',seen.size);
