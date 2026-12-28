import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {rdkit,withMol} from '../frontend/dist/js/rdkit.js';
import {estimateWater,aqueousEstimates,loadAqueous,propertyValues} from '../frontend/dist/js/aqueous.js';
import {aqueousFeatures} from '../frontend/dist/js/aqueous-features.js';
import {compute} from '../frontend/dist/js/analysis-rdkit.js';
import {designFields,productFields,substitutions} from '../frontend/dist/js/enumeration.js';

await createRuntime();
const bytes=fs.readFileSync(new URL('../frontend/dist/models/aqueous.json.gz',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'55f47a0b58dcaabc165bde0cd915fa378d514aa7ef0ee7e256c8a3602f305f01');
await assert.rejects(loadAqueous(()=>new Uint8Array()));
const model=await loadAqueous(()=>bytes);
const get=s=>withMol(s,m=>aqueousEstimates(m,model));
const vals=s=>withMol(s,m=>propertyValues(m,model));
for(const s of ['N','C[N+](C)(C)C','O=P(O)(O)O','CC.CC','[NH3+]CC(=O)[O-]','[13CH3]C(=O)O',
  '[Na+].CC(=O)[O-]','[CH2]CC','C'.repeat(55),'O=Bc1ccccc1','[Cu]'])assert.deepEqual(get(s),{},s);
for(const s of ['CC(=O)NC','c1ccccc1','CCO','CS(=O)(=O)O','OC(=O)c1ccc(O)cc1']){
  assert.deepEqual(Object.keys(get(s)),['logS'],s);
}
assert.deepEqual(vals('CCC.C'),{acidPka:null,basePka:null,logS:null});
const acid='OC(=O)c1ccccc1',base='Nc1ccccc1',gly='NCC(=O)O';
assert.deepEqual(get(acid),get('c1ccccc1C(=O)O'));
assert.deepEqual(get(base),get('c1ccccc1N'));
assert.equal(get('O=C(O)CCC(=O)O').acidPka.sites,2);
assert.equal(get('OC(=O)c1ccc([N+](=O)[O-])cc1').acidPka.kind,'carboxyl');
const check=(n,target)=>assert.ok(Math.abs(n-target)<1e-5,n);
check(get(acid).acidPka.value,3.74537);check(get(acid).logS.value,-1.291847);
check(get(base).basePka.value,4.66983);
assert.equal(get(gly).acidPka.kind,'carboxyl');assert.equal(get(gly).basePka.kind,'amine');
for(const s of [acid,base,gly,'COc1cc(C(F)(F)F)ccc1O','c1ccncc1','CCS','CN(C)CCO','CNC(=N)N','C1CCCCC1']){
  const prop=get(s);assert.ok(prop.logS);
  const input=withMol(s,m=>aqueousFeatures(m));
  assert.equal(input.vector.length,1865);assert.deepEqual(estimateWater(model,input),prop);
  const row=compute(rdkit(),withMol(s,m=>m.get_molblock()),null,model);
  for(const [k,v] of Object.entries(prop)){
    assert.ok(v.lower<v.value&&v.value<v.upper);check(v.value,(v.lower+v.upper)/2);
    check(row[k],v.value);
  }
}
const a={code:'A',values:['COOH'],...vals(acid)},b={code:'B',values:['NH2'],...vals(base)};
assert.deepEqual(substitutions(['R1'],[a,b],0,'COOH','NH2','acidPka'),[]);
assert.deepEqual(substitutions(['R1'],[a,b],0,'COOH','NH2','basePka'),[]);
check(substitutions(['R1'],[a,b],0,'COOH','NH2','logS')[0].delta,.940038);
const record=productFields(a);
assert.equal(record.length,designFields.length);
check(record[designFields.indexOf('PRED_PKA_HA_AQ1')],3.74537);
assert.equal(record[designFields.indexOf('PRED_PKA_BH_AQ1')],null);
console.log('AQ1 digest, parser, domains, acid/base roles, intervals, atom order, MOL, table columns and pair exclusions passed.');
