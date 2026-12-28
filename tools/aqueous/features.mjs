// Generate only feature rows. Targets and identifiers stay in the split file.
import {createRuntime} from '../naming-major-acceptance/runtime.mjs';
import {rdkit} from '../../frontend/dist/js/rdkit.js';
import {aqueousFeatures} from '../../frontend/dist/js/aqueous-features.js';
import fs from 'node:fs';
import path from 'node:path';
await createRuntime();
const rd=rdkit();
for(const split of process.argv.slice(3)){
  if(!['fit','calibration','holdout'].includes(split))throw Error('split');
  const file=path.join(process.argv[2],split);
  const records=JSON.parse(fs.readFileSync(file+'.json'));
  const fd=fs.openSync(file+'.vectors','w'),meta=[];
  let width,accepted=0;
  try{
    for(const [s] of records){
      let mol;
      try{
        mol=rd.get_mol(s);
        const r=aqueousFeatures(mol);
        if(!r){meta.push(null);continue;}
        if(!width)width=r.vector.length;
        if(r.vector.length!==width||!r.vector.every(Number.isFinite))throw Error(s);
        fs.writeSync(fd,Buffer.from(new Float32Array(r.vector).buffer));
        meta.push({i:accepted++,acid:r.sites.acid.map(x=>x.kind),base:r.sites.base.map(x=>x.kind),n:r.heavy,lp:r.logP});
      }finally{mol?.delete();}
    }
  }finally{fs.closeSync(fd);}
  fs.writeFileSync(file+'.meta',JSON.stringify({width,meta}));
  console.log({split,accepted,width});
}
