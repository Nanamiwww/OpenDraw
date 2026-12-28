import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {moleculeGraph} from '../frontend/dist/js/research-graph.js';
import {seriesCore,cluster,tanimoto} from '../frontend/dist/js/series-core.js';
import {reactionSide,reactionChanges,proposeMapping,mappingSize} from '../frontend/dist/js/reaction-map.js';
const rd=await createRequire(import.meta.url)('../frontend/dist/lib/RDKit_minimal.js')();
let id=1;
function graph(s){
  const m=rd.get_mol(s);
  try{
    const g=moleculeGraph(m);
    g.nodes.forEach(n=>n.id=id++);g.edges.forEach(b=>b.id=id++);return g;
  }finally{m.delete();}
}
const core=(...smiles)=>seriesCore(smiles.map(graph));
for(const probes of [['c1ccccc1','Fc1ccccc1','Clc1ccccc1'],['Fc1ccccc1','c1ccc(F)cc1','Oc1ccccc1']]) {
  const found=core(...probes);
  assert.equal(found.size,6);assert.equal(found.anchors.length,1);
}
assert.equal(core('CCO','OCC','OCCC').size,3);
assert.equal(core('[13CH3]CO','CCO').size,2);
for(const [left,right] of [['[1H]CCO','CCO'],['[2H]CCO','[3H]CCO'],['[2H]C([2H])CO','[2H]C([3H])CO']]){
  for(const pair of [[left,right],[right,left]]) {
    const found=core(...pair);
    assert.equal(found.size,2,pair.join(' vs '));
    assert.equal(found.anchors.length,1);
  }
}
assert.equal(core('[2H]Oc1ccccc1','[3H]Oc1ccccc1').size,6);
assert.equal(core('[H]CCO','CCO').size,3);
assert.equal(core('[2H]C([3H])CO','OCC([2H])[3H]').size,3);
assert.equal(core('C1CCCCC1','CCCCC').reason,'noCore');
assert.equal(core('c1ccccc1','C1CCCCC1').reason,'noCore');
assert.equal(core('c1ccccc1','c1ccc2ccccc2c1').reason,'noCore');
assert.equal(core('CC1CCCCC1','CC1CCCCC1').size,7);
assert.equal(core('[NH3+]C','NC').reason,'noCore');
const rings=['C1CCCCC1','C1CCCCC1'].map(graph);
assert.equal(seriesCore(rings,{index:0,atoms:[0,1]}).reason,'manual');
assert.equal(seriesCore(rings,null,{steps:1}).reason,'timeout');
const chain=['CCCCO','CCCCN'].map(graph);
assert.equal(seriesCore(chain,{index:0,atoms:[1,3]}).reason,'manual');
assert.equal(seriesCore(chain,{index:0,atoms:[1,2,3]}).size,3);
assert.equal(tanimoto([3,1],[7,0]),.5);assert.throws(()=>tanimoto([1],[]));
const fp=[[1],[3],[2],[8]];
assert.deepEqual(cluster(fp,.5).clusters,[[1,0,2],[3]]);
assert.equal(cluster(fp,.51).clusters.length,4);
assert.throws(()=>cluster(fp,0));
const side=ss=>reactionSide(ss.map((s,i)=>({graph:graph(s),index:i})));
for (const iso of [1,2,3]) {
  const labelled='['+iso+'H]CO',g=graph(labelled);
  assert.equal(mappingSize([{graph:g}]),3);
  assert.equal(side([labelled]).atoms.find(a=>a.z===6).h,2);
  assert.equal(proposeMapping(side([labelled]),side(['CO'])).reason,'balance');
  assert.deepEqual(reaction([labelled],['OC['+iso+'H]']).kinds,[]);
}
assert.equal(mappingSize([{graph:{nodes:[{z:6},...Array(4).fill({z:1,iso:0})]}}]),1);
function reaction(a,b){
  const A=side(a),B=side(b),r=proposeMapping(A,B);
  assert(r.results?.length);
  const m=reactionChanges(A,B,r.results[0]);
  assert.equal(m.left.size,A.atoms.length);assert.equal(m.right.size,B.atoms.length);
  return {A,B,r,m,kinds:m.changes.map(c=>c.type).sort()};
}
assert.deepEqual(reaction(['CC=O'],['CCO']).kinds,['h','h','order']);
assert.deepEqual(reaction(['C[NH3+]'],['CN']).kinds,['h','q']);
assert.deepEqual(reaction(['[13CH3]CO'],['OC[13CH3]']).kinds,[]);
const {A,B,r,kinds}=reaction(['CCO','CC(=O)O'],['O','CCOC(=O)C']);
assert.equal(r.matched,7);assert.deepEqual(kinds.filter(k=>k!=='h'),['break','form']);
assert.equal(proposeMapping(A,B,[[A.atoms[0].id,B.atoms[0].id]]).reason,'anchors');
assert.equal(proposeMapping(A,B,[],false,0).reason,'timeout');
assert.equal(proposeMapping(side(['[13CH3]CO']),side(['OCC'])).reason,'balance');
const X=side(['CCO']),Y=side(['CC']);
assert.equal(proposeMapping(X,Y).reason,'balance');
const partial=proposeMapping(X,Y,[],true);
assert.equal(partial.matched,2);assert.equal(reactionChanges(X,Y,partial.results[0]).changes[0].type,'partial');
const ethane=reaction(['CC'],['CC']);assert.equal(ethane.r.results.length,2);
const fixed=proposeMapping(ethane.A,ethane.B,[[ethane.A.atoms[0].id,ethane.B.atoms[1].id]]);
assert.deepEqual(fixed.results,[[1,0]]);
console.log('Reaction mapping and pins, heavy-atom core, intact rings, symmetry, partial matches and Butina passed');
