import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Doc } from '../frontend/dist/js/model.js';
import { docToMolfile, smilesToMol, addMolToDoc } from '../frontend/dist/js/io.js';
import { setRDKit } from '../frontend/dist/js/rdkit.js';
import { tabular } from '../frontend/dist/js/analysis.js';
import { makeQuery, compute } from '../frontend/dist/js/analysis-rdkit.js';
import { matchSelection } from '../frontend/dist/js/analysis-jobs.js';
import { balance, evaluate, roleAt, reactionArrow, enteredAmount, material, analysisGroups } from '../frontend/dist/js/stoichiometry.js';

const rd=await createRequire(import.meta.url)('../frontend/dist/lib/RDKit_minimal.js')();
setRDKit(rd);
const add=(d,s,x=0)=>addMolToDoc(d,smilesToMol(s),{center:{x,y:0}});
const equation=(a,b)=>[...a,...b].map((counts,i)=>({counts,role:i<a.length?'in':'out',mass:1,coeff:1,unit:'mmol',amount:i<a.length?'1':''}));
const H={H:2},O={O:2},W={H:2,O:1};
for(const [a,b,expected] of [
 [[H,O],[W],[2,1,2]],
 [[{C:3,H:8},O],[{C:1,O:2},W],[1,5,3,4]],
 [[{N:2},H],[{N:1,H:3}],[1,3,2]],
 [[{Al:1},{O:2}],[{Al:2,O:3}],[4,3,2]],
 [[{Ag:1,charge:1},{Cl:1,charge:-1}],[{Ag:1,Cl:1}],[1,1,1]],
 [[{C:1,O:2},W],[{C:6,H:12,O:6},O],[6,6,1,6]],
 [[{Fe:1,charge:2},{Mn:1,O:4,charge:-1},{H:1,charge:1}],[{Fe:1,charge:3},{Mn:1,charge:2},W],[5,1,8,5,1,4]],
 [[{'13C':1,H:4},O],[{'13C':1,O:2},W],[1,2,1,2]],
 [[{D:2},O],[{D:2,O:1}],[2,1,2]],
 [[{C:1,H:4},O],[{'13C':1,O:2},W],null],
 [[{D:2},O],[W],null],
 [[{Fe:1,charge:2}],[{Fe:1,charge:3}],null],
 [[H,O],[W,W],null],
 [[H,O],[W,{H:2,O:2}],null],
 [[H,O],[H],null],
 [[H],[H,O],null],
 [[H],[],null],
]) {
  const rows=equation(a,b);
  assert.deepEqual(balance(rows),expected);
  if (expected) {
    rows.forEach((r,i)=>r.coeff=expected[i]);
    assert.equal(evaluate(rows).state,'ok');
    assert.deepEqual(balance(rows.reverse()),expected.slice().reverse());
  }
}
const rows=equation([H,O],[W]);
assert.equal(evaluate(rows).state,'unbalanced');
rows[0].coeff=rows[2].coeff='2';
rows[0].amount=3;
rows[2].mass=18.015;rows[2].amount=1;
const result=evaluate(rows);
assert.deepEqual(result.limiting,[rows[1]]);
assert.equal(result.byRow.get(rows[2]).yield,50);
assert.equal(result.byRow.get(rows[2]).mg,36.03);
assert.equal(result.byRow.get(rows[1]).equiv,1);
rows[1].amount=2;
assert.equal(evaluate(rows).byRow.get(rows[0]).equiv,1);
rows[0].amount='';
assert.equal(evaluate(rows).state,'amount');
rows[0].amount='0';assert.equal(evaluate(rows).state,'number');
rows[0].amount=3;rows[2].amount='0';assert.equal(evaluate(rows).byRow.get(rows[2]).yield,0);
rows[0].coeff='1.5';assert.equal(evaluate(rows).state,'coeff');
rows[0].counts=undefined;assert.equal(evaluate(rows).state,'unknown');
for(const [unit,amount,purity,strength,value] of [
 ['mg',200,50,null,1],['g','0.2',50,null,1],['mL','2,5',null,0.1,0.25],['mg',20,200,null,NaN],
 ['mmol','',null,null,null],['mmol','-1',null,null,NaN],['g','2*3',100,null,NaN],['mL',3,100,'',NaN],
 ['mg','0x10',100,null,NaN],['mmol','1e-3',null,null,0.001],
]) assert.equal(enteredAmount({unit,amount,purity,strength,mass:100,role:'in'}),value);

const doc=new Doc(), arrow=doc.addArrow(20,20,-20,-20), second=doc.addArrow(20,30,80,30);
assert.equal(reactionArrow(doc,new Set()),null);assert.equal(reactionArrow(doc,new Set([arrow.id])),arrow);
for(const [x,y,role] of [[30,30,'in'],[-20,-30,'out'],[0,0,'omit'],[15,-15,'omit']])assert.equal(roleAt({x,y},arrow),role);
assert.equal(roleAt({x:70,y:0},second),'omit');
add(doc,'[13CH3]CO');add(doc,'CC(=O)Oc1ccccc1C(=O)O',160);
assert.equal(analysisGroups(doc,[...doc.atoms.keys()].slice(0,1))[0].atoms.length,3);
const [isotope,asp]=analysisGroups(doc);
assert.deepEqual(material(doc,isotope).counts,{C:1,'13C':1,H:6,O:1});
assert.equal(material(doc,asp).formula,'C9H8O4');
const {graph,molblock}=docToMolfile(doc,asp.atoms);
const v=compute(rd,molblock);
assert.equal(v.NumHBD,1);assert.equal(v.NumHBA,3);assert.equal(v.NumAromaticRings,1);
for(const mode of ['SMARTS','SMILES']) {
  const q=makeQuery(rd,mode,'c1ccccc1'), sel=matchSelection(graph,compute(rd,molblock,q));
  assert.equal(sel.atoms.length,6);assert.equal(sel.bonds.length,6);
  assert(sel.atoms.every(i=>doc.atoms.get(i).el==='C'));
  assert(sel.bonds.every(i=>sel.atoms.includes(doc.bonds.get(i).a)&&sel.atoms.includes(doc.bonds.get(i).b)));
  q.delete();
}
// A cap on the number of embeddings can silently lose the N at the far end.
for(const [n,pattern] of [[24,'N.C.C.C'],[48,'N.C.C'],[52,'N.CC.CC']]) {
  const chain=new Doc();add(chain,'N'+'C'.repeat(n)+'N');
  const {graph,molblock}=docToMolfile(chain);
  for(const mode of ['SMARTS','SMILES']) {
    const many=makeQuery(rd,mode,pattern),specific=makeQuery(rd,mode,'N');
    const hit=compute(rd,molblock,many);
    assert.deepEqual(hit,{limit:true},mode+' '+pattern);
    assert.equal(matchSelection(graph,hit),null);
    assert.equal(matchSelection(graph,compute(rd,molblock,specific)).atoms.length,2);
    many.delete();specific.delete();
  }
}
for(const s of ['', 'C '.repeat(2),'C'.repeat(513),'C'.repeat(129),'C(','X>Y>Z'])assert.equal(makeQuery(rd,'SMARTS',s),null);
assert.equal(tabular([['=1+2','\n@ABC',-1,'H2O','x\ty','+cmd','-2.3']]),"'=1+2\t'@ABC\t-1\tH2O\tx y\t'+cmd\t-2.3\r\n");
console.log('Analysis: exact balances, charge/isotope conservation, missing quantities, limiting reagent, matches and TSV passed.');
