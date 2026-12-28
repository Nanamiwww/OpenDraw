// Two independent sides of a tetrahedral carbon, saturated, unsaturated,
// carbonyl-substituted, and heterocyclic. CCS 2017 §§3.7.2.1–2.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {readName} from '../frontend/dist/js/opsin.js';
const {values}=parseArgs({options:{opsin:{type:'string'}}});
const rt=await createRuntime();
const bytes=async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const basecores=[
'c3ccccc3-c3ccccc3','c3ccccc3Oc3ccccc3','c3ccccc3Sc3ccccc3','c3ccccc3Nc3ccccc3',
'c3ccccc3C(=O)c3ccccc3','c3ccccc3N(C)c3ccccc3','c3ccccc3C=C','c3ccccc3CC','c3ccccc3OC',
'c3ccccc3CO','c3ccccc3CS','c3ccccc3NC','c3ccccc3CN','c3ccccc3NC(=O)','c3ccccc3OC(=O)',
'c3ccccc3C(=O)O','c3ccccc3C(=O)N','c3ccccc3C(=O)S','c3ccccc3C(=O)C(=O)','C(=O)c3ccccc3C(=O)',
'c3ccccc3N(C)C(=O)','c3ccccc3NC(=O)N','c3ccccc3N(C)C=C','c3ccccc3CCO','c3ccccc3OCC','c3ccccc3CCS',
'c3ccccc3CCN','c3ccccc3CCC','c3ccccc3C=CC','c3ccccc3CC=C','c3ccccc3C(=O)CC','c3ccccc3N=CC',
'c3ccccc3C(=O)CO','c3ccccc3CC(=O)O','c3ccccc3OC=C','c3ccccc3N=CN','c3ccccc3NCC','c3ccccc3CC(=O)N'
];
const misc=['CC','CCC','CCCC','CCCCC','CCCCCC','CCCCCCC','CCCCCCCC','CCCCCCCCC','C=C','C=CC','C=CCC','CC=CC','C=CC=C','C=CCCC','C=CCCCC','CC=CC=C',
'NC=CN','OC=CN','OC=CC','CC=CO','NC(=O)C=C','OC(=O)C=C','N=C(C)C=CO','OCCC','CCNCC','CCOCC','CCOCCO','CC3CCC3C','CC3CCC(C3)C'];
const seen=new Set(),words=[],originals=[];
for(const [i,a] of basecores.entries())for(const b of basecores.slice(i).concat(misc)){
  for(const sub of ['','Br','CC#N']){
    const x=sub?a.replace('cccc','cc('+sub+')cc'):a;
    const s=rt.canonical('C12('+x+'1)'+b+'2');
    if(seen.has(s))continue;
    seen.add(s);
    const p=rt.input(s);
    assert(p.input,s);
    const perm={...p,input:permuteInput(p.input,395177)};
    for(const lang of ['zh','en']){
      const r=namePreparedStructure(p,lang);
      assert(r.name,s+' '+r.reason);
      assert.equal(namePreparedStructure(perm,lang).name,r.name,s);
      const v=await readName(r.name,bytes);
      assert(v.smiles,r.name);
      assert.equal(rt.canonical(v.smiles),s,r.name);
      if(lang==='en'){words.push(r.name);originals.push(s);}
    }
  }
}
assert.equal(seen.size,5415);
let exact=0,bracketed=0;
if(values.opsin){
  const proc=spawnSync('java',['-Dfile.encoding=UTF-8','-jar',values.opsin,'-o','smi'],{
    input:words.join('\n')+'\n',encoding:'utf8',maxBuffer:64*1024*1024});
  assert.equal(proc.status,0,proc.stderr?.slice(-440));
  const lines=proc.stdout.replace(/\r/g,'').split('\n');
  assert.equal(lines.length,words.length+1);
  for(const [i,name] of words.entries()){
    if(!lines[i]){
      assert.match(name,/cyclo[a-z]+\[[\d,]+\](?:di)?ene?\]/,name);
      bracketed++;
    }else{
      assert.equal(rt.canonical(lines[i]),originals[i],name);
      exact++;
    }
  }
  assert(exact>=5055&&bracketed<=360);
}
console.log({different:seen.size,roundTrips:seen.size*2,external:values.opsin?{exact,bracketed}:null});
