import assert from 'node:assert/strict';
import { setRDKit } from '../frontend/dist/js/rdkit.js';
import { callTool, runTool, toolDefinitions } from '../mcp/chemistry.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, docToMolfile, smilesToMol } from '../frontend/dist/js/io.js';
import { makeSdf } from '../frontend/dist/js/exporter.js';

const NAME = 'opendraw_name_structure', ANALYZE = 'opendraw_analyze_structure', CREATE = 'opendraw_create_document';
assert.deepEqual(toolDefinitions.map(t => t.name),[NAME,ANALYZE,CREATE,'opendraw_name_batch']);
let calls = 0;
async function call(tool,args,ok = true) {
  const response = await callTool(tool,args);
  calls++;
  assert.deepEqual(JSON.parse(response.content[0].text),response.structuredContent);
  assert.equal(!response.isError,ok,JSON.stringify(response.structuredContent).slice(0,230));
  return response.structuredContent;
}
const smiles = structure => ({format:'smiles',structure});
function sdf(structure, props, name = '') {
  const m = smilesToMol(structure);
  m.props = props;
  m.name = name;
  const d = new Doc();
  addMolToDoc(d,m);
  return {format:'sdf',structure:makeSdf(d)};
}
const ethanol = smiles('CCO');
const unsupported = await runTool(NAME, {...ethanol, mode:'unknown'});
assert.equal(unsupported.result.isError,true);
assert.equal(unsupported.reusable,true);
await call(NAME,ethanol);
setRDKit(null);
assert.equal((await call(ANALYZE,ethanol)).formula,'C2H6O');
for (const [structure,en,zh] of [
  ['Cl[Mg]c1ccccc1','phenylmagnesium chloride','苯基氯化镁'],
  ['N=1[Se]N=C2C1C=CC=C2','2,1,3-benzoselenadiazole','2,1,3-苯并硒二唑'],
  ['[Fe+2]123456.N#[C-]->1.N#[C-]->2.N#[C-]->3.N#[C-]->4.N#[C-]->5.N#[C-]->6.[K+].[K+].[K+].[K+]','tetrapotassium hexacyanidoferrate(II)','六氰合铁(II)酸钾'],
]) assert.deepEqual((await call(NAME,smiles(structure))).names,{en,zh});
const atp = smiles('Nc1ncnc2c1ncn2[C@@H]1O[C@H](COP(=O)(O)OP(=O)(O)OP(=O)(O)O)[C@@H](O)[C@H]1O');
assert.deepEqual((await call(NAME,{...atp,mode:'biochemical'})).names,{
  en:'adenosine 5′-(tetrahydrogen triphosphate)',zh:'腺苷-5′-(三磷酸四氢酯)'});
assert.match((await call(NAME,atp)).names.en,/tetrahydrogen triphosphate$/);
const names = await call(NAME,ethanol);
assert.deepEqual(names.names,{en:'ethanol',zh:'乙醇'});
assert.equal(names.ruleVersion,20);
assert.equal(names.engine,'OpenDraw 1.0.43');
const analysis = await call(ANALYZE,ethanol);
assert.equal(analysis.formula,'C2H6O');
assert.equal(analysis.charge,0);
assert.equal(analysis.averageMolarMass,46.069);
assert.ok(Math.abs(analysis.monoisotopicMass-46.041864812)<1e-8);
assert.equal(analysis.smiles,'CCO');
assert.equal(analysis.inchi,'InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3');
assert.equal(analysis.inchiKey,'LFQSCWFLJHTTHZ-UHFFFAOYSA-N');
assert.deepEqual((await call(NAME,{...smiles('NCC(=O)NCC(=O)O'),mode:'biochemical'})).names,
  {en:'glycylglycine',zh:'甘氨酰甘氨酸'});
await call(NAME,{...ethanol,mode:'biochemical'},false);
const salt = await call(NAME,smiles('[Na+].[Cl-]'));
assert.equal(salt.names.en,'sodium chloride');
assert.equal(salt.names.zh,'氯化钠');
assert.ok(salt.warnings.length);
const partial = await call(NAME,smiles('CC(=O)NC(N)=N'));
assert.deepEqual(partial.names,{en:'N-carbamimidoylacetamide',zh:null});
assert.ok(partial.reasons.zh);
const docs = await call(CREATE,ethanol);
const d = Doc.fromJSON(docs.document);
assert.equal(d.atoms.size,3);
assert.equal(d.bonds.size,2);
for (const version of ['V2000','V3000']) {
  const mol = {format:'mol',structure:docToMolfile(d,null,{version}).molblock};
  assert.deepEqual((await call(NAME,mol)).names,names.names);
  assert.equal((await call(ANALYZE,mol)).inchiKey,analysis.inchiKey);
  assert.equal(Doc.fromJSON((await call(CREATE,mol)).document).atoms.size,3);
}
const threeD = docToMolfile(d,null,{version:'V2000'}).molblock.split('\n');
threeD[4]=threeD[4].slice(0,20)+'    1.0000'+threeD[4].slice(30);
const projected = {format:'mol',structure:threeD.join('\n')};
const flat = await call(ANALYZE,projected);
assert.equal(flat.formula,'C2H6O');
assert.equal(flat.smiles,null);
assert.ok(flat.warnings.includes('3d'));
assert.ok((await call(CREATE,projected)).document.checks[0].items.some(i=>i.kind==='3d'));
await call(NAME,projected,false);
const isotope = await call(ANALYZE,smiles('[13CH3]CO'));
assert.equal(isotope.formula,'C¹³CH6O');
assert.ok(Math.abs(isotope.monoisotopicMass-47.045219652)<1e-8);
const exotic = await call(ANALYZE,smiles('[400C]'));
assert.equal(exotic.formula,'⁴⁰⁰C');
assert.equal(exotic.monoisotopicMass,null);
assert.equal(exotic.inchi,null);
const cu = await call(ANALYZE,smiles('N->[Cu+2](<-N)(<-N)<-N'));
assert.equal(cu.charge,2);
assert.ok(cu.smiles.includes('>'));
assert.equal(cu.inchiKey,null);
for (const structure of ['Cl[Zn-2](Cl)(Br)Br','C[Mg]Br']) {
  const metal = await call(ANALYZE,smiles(structure));
  assert.ok(metal.smiles && !metal.smiles.includes('.'));
  assert.equal(metal.inchi,null);
  assert.equal(metal.inchiKey,null);
  assert.ok(metal.warnings.some(w => w.includes('断开')));
}
const sodiumChloride = await call(ANALYZE,smiles('[Na+].[Cl-]'));
assert.ok(sodiumChloride.inchiKey);

const hydrate = sdf('CC.O',[['OPENDRAW_SOLVATE','water 1'],['SAMPLE','synthetic']],'example');
assert.match((await call(NAME,hydrate)).names.en,/monohydrate$/);
const hydrateAnalysis = await call(ANALYZE,hydrate);
assert.equal(hydrateAnalysis.formula,'C2H8O');
assert.equal(hydrateAnalysis.smiles,null);
const written = Doc.fromJSON((await call(CREATE,hydrate)).document);
const record = [...written.records.values()][0];
assert.deepEqual(record.props,[['OPENDRAW_SOLVATE','water 1'],['SAMPLE','synthetic']]);
assert.equal(record.name,'example');
const replay = await call(NAME,{format:'sdf',structure:makeSdf(written)});
assert.match(replay.names.en,/monohydrate$/);
const crystal = sdf('CC(=O)O.OC(=O)c1ccccc1',[['OPENDRAW_COCRYSTAL','1/1']]);
assert.equal((await call(ANALYZE,crystal)).inchi,null);
assert.ok((await call(NAME,crystal)).names.zh);
const pt = sdf('N->[Pt+2](<-N)(<-[Cl-])<-[Cl-]',[['OPENDRAW_PT_GEOMETRY','trans']]);
assert.match((await call(NAME,pt)).names.en,/^trans-/);
assert.equal((await call(ANALYZE,pt)).smiles,null);
const occupancy = sdf('CC.O',[['OPENDRAW_OCCUPANCY','variable']]);
await call(ANALYZE,occupancy,false);
await call(NAME,occupancy,false);
assert.equal(Doc.fromJSON((await call(CREATE,occupancy)).document).records.size,1);

const invalid = [
  null,{}, {format:'url',structure:'CCO'}, {...ethanol,path:'sample.sdf'}, {...ethanol,mode:'guess'},
  smiles(''), smiles('CCO\nCC'), smiles('CCO ethanol'), smiles('CC |$;;;$|'), smiles('[CH3:1]C'),
  smiles('C1CC'), smiles('C=O>>CO'), smiles('C'.repeat(257)), smiles('C\0O'),
  {format:'mol',structure:'CCO'}, {format:'sdf',structure:'CCO'}, {format:'mol',structure:hydrate.structure},
  {format:'sdf',structure:hydrate.structure.replace(/\$\$\$\$\s*$/,'')},
  {format:'sdf',structure:hydrate.structure+'\n'+hydrate.structure},
  {format:'mol',structure:docToMolfile(d).molblock+'\nignored trailing data'},
];
for (const args of invalid) await call(NAME,args,false);
await call(CREATE,smiles('Q_invalid'),false);
await call(ANALYZE,{...ethanol,mode:'systematic'},false);
await call(CREATE,{...ethanol,path:'sample.chemdoc'},false);
await call(NAME,{format:'sdf',structure:hydrate.structure.replace('>  <SAMPLE>','> broken-field')+'extra'},false);
const withData = tail => ({format:'sdf',structure:docToMolfile(d).molblock.trimEnd()+'\n'+tail+'\n$$$$'});
const goodFields = withData('> <样本编号>\n合成样本\n\n> DT17\n峰高 > 3\n> 2\n');
assert.deepEqual((await call(CREATE,goodFields)).document.records[0].props,
  [['样本编号','合成样本'],['DT17','峰高 > 3\n> 2']]);
for (const malformedFields of ['> <  >\n合成样本\n', '> <BATCH>\nAB-42\n> DT17\n合成样本\n',
  '> DT17\n合成样本\n> <BATCH>\nAB-42\n']) {
  for (const tool of [CREATE,ANALYZE,NAME]) await call(tool,withData(malformedFields),false);
}
console.log(`${calls} MCP chemistry calls verified, including native document and SDF round trips`);
