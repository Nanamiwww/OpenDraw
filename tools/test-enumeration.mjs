import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {applyLabel,smilesToMol,addMolToDoc,docToMolfile} from '../frontend/dist/js/io.js';
import {Doc} from '../frontend/dist/js/model.js';
import {designLibrary,combinations,catalogSdf,catalogTable,seedColumns,substitutions} from '../frontend/dist/js/enumeration.js';
import {parseMolfile,splitSdf} from '../frontend/dist/js/molfile.js';
import {seriesProducts} from '../frontend/dist/js/substituents.js';
const runtime=await createRuntime();
const load=(s,labels)=>{
  const d=new Doc();
  addMolToDoc(d,smilesToMol(s));
  for(const x of d.atoms.values())if(labels[x.el])applyLabel(d,x,labels[x.el]);
  d.touch();return d;
};
const d=load('Fc1cncc(Cl)c1',{F:'R1',Cl:'R2'}),ids=[...d.atoms.keys()];
const columns=seedColumns(d,ids),values=['H F Cl Br','H F Me OMe'];
const run=(settings={})=>designLibrary(d,ids,{columns,values,...settings});
for(const version of ['V2000','V3000']){
  const {molblock}=docToMolfile(d,null,{version});
  assert.match(molblock,/R#/);assert.match(molblock,version==='V2000'?/M  RGP/:/RGROUPS=\(1 2\)/);
  const seed=new Doc();addMolToDoc(seed,parseMolfile(molblock));
  assert.deepEqual(seedColumns(seed,[...seed.atoms.keys()]),['R1','R2']);
  assert.equal(seriesProducts(seed,[...seed.atoms.keys()],'X H Cl')[0].formula,'C5H4ClN');
}
assert.equal(combinations(columns,['H H  F', 'Cl;OH，NH2']).rows.length,6);
for(const v of [['x'],['   ','H'],[Array.from({length:2050},(_,i)=>i).join(' '),'H F']])assert.throws(()=>combinations(columns,v));
for(const stem of ['A\t','@X','=E1','../../','0'])assert.throws(()=>combinations(columns,values,stem));
assert.throws(()=>run({smarts:'['}));
assert.throws(()=>run({values:['OC','OH']}));
const {products,duplicates,total}=run();
assert.equal(total,16);assert.equal(products.length,15);assert.equal(duplicates.length,1);
assert.equal(products[0].zh,'吡啶');assert.equal(products[0].formula,'C5H5N');
assert.equal(new Set(products.map(p=>runtime.canonical(p.smiles))).size,15);
assert.equal(catalogTable(columns,products).length,16);
const reread=splitSdf(catalogSdf(columns,products));
assert.equal(reread.length,15);
for(const [i,block] of reread.entries()){
  const r=parseMolfile(block),p=products[i],fields=new Map(r.props);
  assert.equal(r.name,p.code);assert.equal(fields.get('NAME_ZH'),p.zh);
  assert.equal(fields.get('R2'),p.values[1]);
  assert.equal(fields.get('SMILES'),p.smiles);
}
for(const exclude of [true,false]){
  const r=run({smarts:'[Br]',exclude});
  assert.equal(r.products.length,exclude?11:4);
  assert.ok(r.products.every(p=>p.formula.includes('Br')!==exclude));
}
for(const atom of ['Br','F']){
  const pairs=substitutions(columns,products,0,'H',atom,'mw',duplicates);
  assert.equal(pairs.length,4);
  assert.ok(pairs.every(p=>Math.abs(p.delta-(atom==='F'?17.990:78.896))<.01));
}
const t=load('Fc1cc(Br)c(Cl)nc1',{F:'R1',Cl:'R2',Br:'R3'});
const set=[...t.atoms.keys()];
const opts='H F Cl Br I Me Et iPr OH OMe OEt NH2 CN CF3 NO2 Ph';
const full=process.argv.includes('--full');
const v=full?opts:'H F Cl Br';
const big=designLibrary(t,set,{columns:seedColumns(t,set),values:[v,v,v],names:full});
assert.equal(big.total,full?4096:64);
assert.equal(big.products.length+big.duplicates.length,big.total);
assert.ok(big.products.every(p=>p.mw>0&&Number.isFinite(p.CrippenClogP)));
console.log({total:big.total,unique:big.products.length,bilingual:big.products.filter(p=>p.en&&p.zh).length});

const {saveDesign,savedDesign}=await import('../frontend/dist/js/markush.js');
const {makeSdf}=await import('../frontend/dist/js/exporter.js');
const rule=(op,left='R1',right='R2',when='Br',then='CN')=>({op,left,right,when,then});
const markush={columns,values:['H F Br Me','H F CN *C'],stem:'D-',names:true,smarts:'',exclude:false,rules:[rule('different'),rule('excludes')]};
const design=opt=>designLibrary(d,ids,{...markush,...opt});
const restricted=design();
assert.deepEqual(restricted.products.map(p=>p.code),['D-002','D-003','D-004','D-007','D-008','D-009','D-010','D-012','D-015']);
assert.deepEqual([restricted.total,restricted.excluded,restricted.duplicates.length],[12,4,3]);
assert.equal(design({rules:[rule('same')]}).total,3);
assert.equal(design({rules:[rule('requires')]}).total,13);
assert.equal(design({rules:[rule('requires'),rule('excludes')]}).total,12);
assert.equal(design({rules:[{op:'min',count:2}]}).total,9);
assert.equal(design({rules:[{op:'max',count:0}]}).total,1);
assert.equal(design({rules:[{op:'min',count:2},{op:'max',count:1}]}).total,0);
assert.equal(design({rules:[rule('excludes','R1','R2','Me','*C')]}).total,15);
assert.equal(design({rules:[rule('excludes','R1','R2','Me','CN')],values:['*C Me *OC','CN *OC']}).total,4);
assert.equal(design({rules:[rule('same')],values:['*CO *OC *CC','OMe Et']}).total,2);
const tri=combinations(['R1','R2','R3'],['H Me Cl','H Me F','CF3 OH'],undefined,[rule('same'),
  rule('excludes','R1','R3','H','OH'),{op:'max',count:2}]);
assert.deepEqual(tri.rows,[['S001','H','H','CF3']]);
for(const rules of [null,3,[null],[rule('eval')],[rule('requires','R1','R1')],[rule('different','R1','R3')],
  [rule('requires','R1','R2','Cf','CN')],[{op:'min',count:4}],[{op:'min',count:1.3}],Array(25).fill(rule('same'))])
  assert.throws(()=>design({rules}));
assert.equal(savedDesign(d,ids,columns,combinations),null);
saveDesign(d,ids,markush,combinations);
for(const source of [d,Doc.fromJSON(d.toJSON()),(()=>{const x=new Doc();addMolToDoc(x,parseMolfile(makeSdf(d)));return x;})()]){
  const all=[...source.atoms.keys()],restored=savedDesign(source,all,columns,combinations);
  assert.deepEqual(restored.rules,markush.rules);
  assert.deepEqual(designLibrary(source,all,restored).products.map(p=>p.smiles),restricted.products.map(p=>p.smiles));
}
const rec=d.records.get(d.atoms.get(ids[0]).rec);
assert.ok(rec);
rec.props.push(['EXPERIMENT','retain']);
saveDesign(d,ids,{...markush,stem:'T'},combinations);
assert.equal(rec.props.filter(([k])=>k==='OPENDRAW_MARKUSH').length,1);
assert.deepEqual(rec.props.at(-1),['EXPERIMENT','retain']);
assert.throws(()=>savedDesign(d,ids,['R1','R3'],combinations));
rec.props.push(['opendraw_markush','{}']);
assert.throws(()=>savedDesign(d,ids,columns,combinations));
assert.throws(()=>saveDesign(d,ids,markush,combinations));
assert.throws(()=>saveDesign(d,ids.slice(1),markush,combinations));
console.log('Conditional assignments, canonical attachment keys, invalid inputs and native/SDF rules passed');
