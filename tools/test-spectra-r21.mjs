import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {moleculeGraph} from '../frontend/dist/js/research-graph.js';
import {predictSites,correlations,NMR_NOTICE} from '../frontend/dist/js/nmr.js';
import {inSolvent,predictInSolvent,compareSites,solventAllowed,media,solvents} from '../frontend/dist/js/nmr-solvents.js';
import {ions,fineStructure,envelope} from '../frontend/dist/js/isotope-spectrum.js';
import {hrmsIons,ELECTRON_MASS} from '../frontend/dist/js/chem.js';
import {isotopeMass} from '../frontend/dist/js/elements.js';
const rd=await createRequire(import.meta.url)('../frontend/dist/lib/RDKit_minimal.js')();
const hashes={
 '13C':'8af36aacd737d1b6b270608aa690b7653ce0c34a505f929dc0b490b51c2cdc84',
 '1H':'032fd625924bcd06dc18d3e7344de9a686618130cecfc820dcc639c0e3449a27',
 '19F':'218b8b7b0eaabbb88b1cf1dcb9026aedae9cbf007a55f027164c4ada537f3fc8',
 '31P':'a59d2dc607ae3a393511534765759fab00bc122aaf2961e290dbb4d00444c02a',
};
const models={};
for(const [k,hash] of Object.entries(hashes)){
  const bin=readFileSync('frontend/dist/nmr/'+k+'.json.gz');
  assert.equal(createHash('sha256').update(bin).digest('hex'),hash);
  const m=models[k]=JSON.parse(gunzipSync(bin));assert.equal(m.key,k);assert(m.notice.startsWith(NMR_NOTICE));
}
function graph(s){
  const mol=rd.get_mol(s,JSON.stringify({removeHs:false}));
  try{const g=moleculeGraph(mol);g.nodes.forEach(a=>a.id=a.index+7);return g;}finally{mol.delete();}
}
function numeric(s,k){return predictSites(graph(s),models[k]).map(a=>a.delta);}
for(const [a,b] of [['CC(=O)OCC','CCOC(C)=O'],['Oc1ccccc1','c1(O)ccccc1'],['CCO','[H]OCC'],['C1=CC=CC=C1','c1ccccc1']])
 for(const k of ['1H','13C'])assert.deepEqual(numeric(a,k),numeric(b,k));
const e=graph('CC(=O)OCC'),h=predictSites(e,models['1H']),c=predictSites(e,models['13C']);
assert.deepEqual(h.map(r=>r.weight),[2,3,3]);assert.equal(c.length,4);
assert.deepEqual(h.map(r=>r.delta.toFixed(2)),['4.12','2.06','1.25']);
assert.equal(correlations(e,h,c,'HSQC').length,3);
assert.equal(correlations(e,h,c,'COSY').length,2);
assert(correlations(e,h,c,'HMBC').every(a=>[...a.bonds].every(d=>d===2||d===3)));
assert.equal(predictSites(graph('c1ccccc1'),models['1H'])[0].weight,6);
assert.equal(numeric('Fc1ccccc1','19F')[0].toFixed(1),'-113.1');
assert.equal(numeric('O=P(c1ccccc1)(c1ccccc1)c1ccccc1','31P')[0].toFixed(1),'27.9');
assert.equal(numeric('[2H]C([2H])([2H])C','1H').length,1);
assert.equal(predictSites(graph('[Fe+2]'),models['1H']),null);
assert.equal(numeric('OCC','19F').length,0);
const params=(file,hash)=>{
  const b=readFileSync('frontend/dist/nmr/'+file+'.json.gz');
  assert.equal(createHash('sha256').update(b).digest('hex'),hash);
  return JSON.parse(gunzipSync(b));
};
const data={
  ref:params('reference','d9e8c78be9c37c72efa59b394a78f2bdb2f64657dcd3c5e2f38c181c6a8b455a'),
  diff:params('solvents','e880230576eb0dbd4255f04e8f7e8de57505e73d70668f9c3c25e285aacae1fe'),
};
assert(data.ref.notice.startsWith(NMR_NOTICE));assert(data.diff.notice.includes('CC BY 4.0'));
assert.deepEqual(media,['CDCl3','DMSO-d6']);
assert.deepEqual(solvents.CDCl3['1H'],[7.26]);assert.deepEqual(solvents['DMSO-d6']['13C'],[39.52]);
for(const key of ['1H','13C']){
  assert.deepEqual([...Object.keys(data.ref.models[key]),...Object.keys(data.diff.models[key])],media);
  assert(!solventAllowed(null,key,'CDCl3'));
  assert(!solventAllowed(data,key,'MeOD'));
  for(const s of media){
    assert(solventAllowed(data,key,s));
    assert(!solventAllowed(data,'19F',s)&&!solventAllowed(data,'31P',s));
    const evalSites=smiles=>predictInSolvent(graph(smiles),models[key],data,s).map(x=>x.delta);
    assert.deepEqual(evalSites('CC(=O)OCC'),evalSites('CCOC(C)=O'));
  }
  const primary=predictInSolvent(e,models[key],data,media[0]);
  const comparison=predictInSolvent(e,models[key],data,media[1]);
  const overlays=compareSites(primary,comparison.slice().reverse());
  assert(new Set(overlays.map(r=>r.change)).size>1);
  assert(overlays.every(r=>r.reference===comparison.find(c=>c.indices[0]===r.indices[0]).delta));
}
const alcohol=graph('CCO'),basic=predictSites(alcohol,models['1H']);
assert.equal(inSolvent(alcohol,basic,null,'1H',''),basic);
assert.throws(()=>inSolvent(alcohol,basic,data,'1H','MeOD'),/Unsupported/);
const [cd,dm]=media.map(m=>inSolvent(alcohol,basic,data,'1H',m));
assert(dm.some(r=>r.exchange&&r.generic&&r.delta===basic.find(q=>q.exchange).delta));
for(const [a,b] of [[dm,cd],[cd,dm]]){
  const hydroxyl=compareSites(a,b).find(x=>x.exchange);
  assert.equal(hydroxyl.change,null);assert.equal(hydroxyl.reference,null);
}
const comp={counts:{C:9,H:8,O:4},charge:0};
const old=hrmsIons(comp);
const actualIons=ions(comp);
for(let i=0;i<old.length;i++)assert(Math.abs(fineStructure(actualIons[i]).nominal-old[i].mz)<.0001);
const fixed=fineStructure({atoms:{'13C':1,'2H':3},z:1});
assert.equal(fixed.lines.length,1);
assert(Math.abs(fixed.nominal-isotopeMass('C',13)-3*isotopeMass('H',2)+ELECTRON_MASS)<1e-9);
const bromine=envelope(fineStructure({atoms:{Br:2},z:1})).peaks;
assert.equal(bromine.length,3);assert([bromine[0],bromine[2]].every(v=>Math.abs(v.y-50)<2));
const double=envelope(fineStructure({atoms:{Br:2},z:2})).peaks;
assert(Math.abs(double[1].x-double[0].x-1)<.003);
const platinum=fineStructure({atoms:{Pt:1,N:2,H:6,Cl:2},z:1});
assert(platinum.probability>.999);assert(envelope(platinum).peaks.length>=5);
assert(envelope(platinum,1e6,.01).peaks.length>envelope(platinum,1e4,.01).peaks.length);
assert.equal(fineStructure({atoms:{Bt:1},z:1}),null);
assert.equal(fineStructure({atoms:{C:99999},z:1}),null);
assert.equal(ions({counts:{C:1,charge:1},charge:1,formula:'C⁺'}).length,1);
console.log('NMR model hashes, solvent overlays, permutations, exchange, 2D correlations and HRMS passed');
