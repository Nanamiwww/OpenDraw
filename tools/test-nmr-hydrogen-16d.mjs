import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol,addMolToDoc,identifiers} from '../frontend/dist/js/io.js';
import {nativeText} from '../frontend/dist/js/native-file.js';
import {researchGraph} from '../frontend/dist/js/research-graph.js';
import {nmrSiteGraph} from '../frontend/dist/js/nmr-site-classes.js';
import {predictSites} from '../frontend/dist/js/nmr.js';
import {advancedSites,shiftEstimate} from '../frontend/dist/js/nmr-advanced.js';
import {assignmentIndex} from '../frontend/dist/js/nmr-assignment.js';
import {simulateSignals} from '../frontend/dist/js/nmr-pattern.js';

await createRuntime();
const load=k=>JSON.parse(gunzipSync(readFileSync(new URL('../frontend/dist/nmr/'+k+'.json.gz',import.meta.url))));
const models=Object.fromEntries(['1H','13C','environment-1H','environment-13C','19F','31P'].map(k=>[k,load(k)]));
const solvents={ref:load('reference'),diff:load('solvents')};
const ids=d=>[...d.atoms.keys()];
const make=s=>{const d=new Doc();addMolToDoc(d,smilesToMol(s));return d;};
const graph=d=>researchGraph(d,ids(d));
const first=(g,k='1H')=>advancedSites(g,models['environment-'+k]);
const signature=g=>JSON.stringify([g.nodes.map(n=>[n.index,n.id,n.z,n.iso,n.q,n.rad,n.cip,n.h,n.hD,n.rank,n.all]),g.edges,g.rings,g.plane]);
let checks=0;
function compare(v,w,label,keys=Object.keys(models)){
  assert.equal(identifiers(v).inchi,identifiers(w).inchi,label);
  const native=nativeText(w),a=graph(v),b=graph(w),orig=signature(b);
  for(const key of keys){
    const model=models[key];
    for(const solvent of model.version===2?['','CDCl3','DMSO-d6']:['']){
      const sites=g=>{
        const out=model.version===2?shiftEstimate(g,model,solvents,solvent,{pairs:true}):predictSites(g,model);
        for(const s of out)assert.deepEqual(s.ids,s.indices.map(i=>g.nodes[i].id));
        return out.map(s=>[s.label,s.weight,s.delta,s.exchange,s.generic,s.part,s.geminal,s.radius,s.count]);
      };
      assert.deepEqual(sites(a),sites(b),label+' '+key+' '+solvent);
      checks++;
    }
  }
  assert.equal(signature(b),orig,label+' research graph changed');
  assert.equal(nativeText(w),native,label+' document changed');
}
for(const [plain,drawn] of [
  ['CC','[H]CC'],['CCC','CC([H])C'],['CC(=O)C','[H]CC(=O)C'],['C1CCCCC1','[H]C1CCCCC1'],
  ['c1ccccc1','[H]c1ccccc1'],['c1ccccc1','c1c([H])ccc([H])c1'],['Cc1ccc(C)cc1','[H]Cc1ccc(C)cc1'],
  ['c1ccccc1-c1ccccc1','[H]c1ccccc1-c1ccccc1'],['ClCCCl','[H]C(Cl)CCl'],['COC','[H]COC'],
  ['NCCN','[H]NCCN'],['OCCO','[H]OCCO'],['CCO','[H]OCC'],['CCS','[H]SCC'],
  ['C[C@H](O)CO','[H][C@](O)(C)CO'],['C[C@@H](O)CO','[H][C@@](O)(C)CO'],
  ['C=Cc1ccccc1','C=Cc1ccccc1[H]'],['CC(C)=C','[H]CC(C)=C'],['CC(C)=CC','[H]C/C(C)=C/C'],
  ['C/C=C/C','[H]C/C=C/C'],['C/C=C\\C','[H]C/C=C\\C'],['[2H]C([2H])C','[H]C([2H])([2H])C'],
  ['[13CH3]CC','[H][13CH2]CC'],['FCCF','[H]C(F)CF'],['PCCP','[H]PCCP']
]){
  compare(make(plain),make(drawn),drawn);
}
const rows=s=>first(graph(make(s)));
assert.deepEqual(rows('CC(C)=C').map(r=>r.weight),[2,6]);
assert.deepEqual(rows('[H]CC(C)=CC').map(r=>r.weight).sort(),[1,3,3,3]);
assert.deepEqual(rows('[2H]c1ccccc1').map(r=>r.weight).sort(),[1,2,2]);
assert.equal(first(graph(make('[2H]c1ccccc1')),'13C').length,4);
assert.equal(rows('[H]OCC').filter(r=>r.exchange).length,1);
assert.equal(rows('[2H]OCC').filter(r=>r.exchange).length,0);
assert.equal(rows('[3H]OCC').filter(r=>r.exchange).length,0);
assert.equal(rows('[H]CC(C)=C').some(r=>r.geminal),false);
assert.deepEqual(rows('[H]C[C@H](O)CO').map(r=>r.geminal).filter(Boolean),['chiral']);
assert.notDeepEqual(rows('[H]C/C=C/C').map(r=>r.delta),rows('[H]C/C=C\\C').map(r=>r.delta));
const benzene=make('[H]c1ccccc1'),g=graph(benzene),h=first(g);
assert.deepEqual(h[0].ids,[2,3,4,5,6,7]);
assert.equal(h.length,1);assert.equal(h[0].weight,6);
for(const mode of ['first','spin']){
  const simulated=simulateSignals(g,h,'1H',400,mode);
  assert.equal(simulated.primary.length,1);assert.equal(simulated.primary[0].y,6);
  assert.deepEqual(simulated.sites[0].couplings,[]);
}
benzene.notebook=assignmentIndex(benzene,ids(benzene)).update(h[0],'ArH');benzene.touch();
const saved=Doc.fromJSON(JSON.parse(nativeText(benzene)));
assert.equal(assignmentIndex(saved,ids(saved)).label(first(graph(saved))[0]),'ArH');
saved.atoms.get(1).iso=2;saved.touch();
assert.ok(assignmentIndex(saved,ids(saved)).stale);
assert.ok(first(graph(saved)).every(r=>!assignmentIndex(saved,ids(saved)).label(r)));
// Incompatible coordinate/atom mappings must not receive folded ranks.
const mismatch={...g,block:graph(make('[H]c1ccncc1')).block};
assert.equal(nmrSiteGraph(mismatch),mismatch);
for(const s of ['[H]C([1H])([2H])C','[H]C([2H])([3H])C','[H][C@](F)(Cl)Br','[H]/C(F)=C(F)/Cl']){
  const source=graph(make(s)),other=nmrSiteGraph(source);
  assert.deepEqual(source.nodes.map(n=>[n.id,n.iso,n.cip]),other.nodes.map(n=>[n.id,n.iso,n.cip]));
  assert.deepEqual(source.edges,other.edges);
}
console.log(checks,'implicit/explicit H comparisons, 4 nuclei, solvents, isotopes, bond stereo, labels, assignment mapping and spin controls passed.');
