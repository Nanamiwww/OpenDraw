import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runTool} from '../mcp/chemistry.mjs';
import {ANALYSIS_BATCH,INVERSE_BATCH,PHOTO_BATCH,RXN_BATCH,ANALYZE,FROM_NAME,tasks} from '../mcp/tools.mjs';
import {emission,parseObserver} from '../frontend/dist/js/photometry.js';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const cmf=parseObserver(read('../frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv'));
const smi=structure=>({format:'smiles',structure});
let calls=0;
const call=async(tool,args,ok=true)=>{
  ++calls;
  const {reusable,result:r}=await runTool(tool,args);
  assert.equal(reusable,true,JSON.stringify(args).slice(0,100));
  assert.equal(!r.isError,ok,r.content[0].text.slice(0,250));
  assert.deepEqual(JSON.parse(r.content[0].text),r.structuredContent);
  assert(Buffer.byteLength(JSON.stringify(r))<2*1024*1024);
  return r.structuredContent;
};
const valid=smi('CCO');
const trace={emission:[500,0,510,1,520,0]};
for(const [tool,values] of [
  [ANALYSIS_BATCH,[{records:[]},{records:Array(17).fill(valid)},{records:[valid],tasks:['nmr','nmr']},
    {records:[valid],tasks:['mass']},{records:[valid],solvent:'D2O'},{records:[valid],resolvingPower:999.99},
    {records:[valid],path:'not-a-path'},{records:[{...valid,path:'not-a-path'}]},
    {records:[smi(' '.repeat(65537)),smi(' '.repeat(65536))]}]],
  [INVERSE_BATCH,[{names:[]},{names:['苯',2]},{names:['x'.repeat(513)]},{names:Array(17).fill('苯')}]],
  [PHOTO_BATCH,[{records:[{emission:[1,2]}]},{records:[{...trace,baseline:'0'}]},
    {records:[{...trace,unit:'photons'}]},{records:[{emission:[1,1,2,Infinity]}]},
    {records:Array(3).fill({emission:Array(30000).fill(1)})}]],
  [RXN_BATCH,[{records:[{format:'sdf',reaction:'C>>O'}]},{records:[{format:'rxn',reaction:'C',file:'x'}]}]],
])for(const args of values)await call(tool,args,false);
const named=await call(INVERSE_BATCH,{names:['乙醇','50-78-2','benzene','a\nb','1,4-二溴苯']});
assert.deepEqual(named.rows.map(r=>r.ok),[true,false,true,false,true]);
const twoRings=await call(INVERSE_BATCH,{names:[
  '二呋喃并[3,2-b:3′,4′-e]吡啶','二呋喃并[3,2-b:3′,4′,4′-e]吡啶',
  '2-bromopyrazolo[1,5-a]pyridine','2-bromopyrazolo[1,5,5-a]pyridine'
]});
assert.deepEqual(twoRings.rows.map(r=>r.ok),[true,false,true,false]);
for(const r of twoRings.rows.filter(r=>!r.ok))assert.ok(!r.smiles&&!r.mol);
const mol=named.rows[0].mol;
const sdf=mol.replace(/^[^\n]*/,'PrivateTitle').trimEnd()+'\n>  <Confidential>\nPrivateValue\n\n$$$$\n';
const batch=await call(ANALYSIS_BATCH,{records:[smi('C1'),{format:'sdf',structure:sdf},smi('[Na+].[Cl-]'),
  smi('CC(=O)O'),smi('C[C@H](O)CO'),smi('[13CH3][NH3+]')],tasks,solvent:'CDCl3'});
const [,alc,salt,acid,asym,charged]=batch.rows;
assert.equal(batch.failed,1);
assert.ok(!alc.partial&&salt.partial&&salt.results.properties.formula==='ClNa'&&salt.errors.descriptors);
assert(!/PrivateTitle|Confidential|PrivateValue/.test(JSON.stringify(batch)));
assert.deepEqual(alc.results.properties,await call(ANALYZE,valid));
assert.deepEqual(alc.results.names.names,{zh:'乙醇',en:'ethanol'});
assert.equal(alc.results.hrms[0].mz,alc.results.isotopes.peaks[0].mz);
assert.equal(alc.results.nmr['1H'].length,3);
assert.equal(alc.results.nmr['13C'].length,2);
assert(alc.results.nmr.notice.includes('nmrshiftdb2'));
assert(alc.results.nmr['1H'].every(r=>r.radius90>0&&!r.generic));
assert(alc.results.descriptors.tpsa>20&&alc.results.descriptors.tpsa<21);
assert(alc.results.svg.startsWith('<?xml')&&!/<script|onload=|href=/i.test(alc.results.svg));
const est=acid.results.aqueous.acidPka;
assert(est.lower<est.value&&est.value<est.upper&&est.value>3&&est.value<6);
assert.equal(asym.results.nmr['1H'].filter(r=>r.part).length,2);
assert.equal(charged.results.isotopes.z,1);assert.equal(charged.results.hrms.length,1);
assert(Math.abs(charged.results.isotopes.peaks[0].mz-charged.results.hrms[0].mz)<1e-8);
const inverse=await call(FROM_NAME,{name:'乙酸·苯甲酸共晶(1/2)'});
const claimed=await call(ANALYSIS_BATCH,{records:[{format:'sdf',structure:inverse.sdf}],tasks:['properties','nmr','descriptors']});
assert(claimed.partial===1&&claimed.rows[0].errors.nmr&&claimed.rows[0].results.properties.smiles===null);
const spectra=await call(PHOTO_BATCH,{records:[trace,{emission:[530,0,520,1,510,2,500,1,490,0],unit:'photon'},
  {emission:[500,0,500,1,520,0]},{emission:[500,1,510,1,520,0]},{...trace,baseline:1},
  {...trace,absorption:[410,0,400,1,390,0]},{emission:[900,0,910,1,920,0]},{emission:[400,0,410,1,420]}]});
assert.deepEqual(spectra.rows.map(r=>r.ok),[true,true,false,true,false,true,true,false]);
const calc=emission(trace.emission,cmf);
assert.deepEqual(spectra.rows[0].cie1931,{x:calc.chroma[0],y:calc.chroma[1]});
assert.equal(spectra.rows[1].emission.width,20);
assert.equal(spectra.rows[3].emission.peak,null);
assert.equal(spectra.rows[5].stokes.nm,110);assert.equal(spectra.rows[5].absorption.width,10);
assert.equal(spectra.rows[6].cie1931,null);
const rxn=read('../examples/reaction-worksheet.rxn').replace(/^(\$RXN[^\n]*\n)[^\n]*/,'$1PrivateCaption');
const reactions=await call(RXN_BATCH,{records:[{format:'rxn',reaction:rxn},
  ...['C>>CO>>CCO','[CH3:27]CO>>[CH3:27]C=O','C>>O title','[CH3:1]C>>[OH:1]','bad text'].map(reaction=>({format:'rsmi',reaction}))]});
assert.deepEqual(reactions.rows.map(r=>r.ok),[true,true,true,false,false,false]);
assert(!JSON.stringify(reactions).includes('PrivateCaption'));
assert.equal(reactions.rows[1].steps.length,2);
assert.deepEqual(reactions.rows[2].steps[0].mapping,{matched:1,complete:false,changes:[]});
assert.equal((await call(ANALYZE,valid)).formula,'C2H6O');
console.log(calls+' MCP research calls OK: schemas, privacy, partial rows, isotope, NMR, aqueous, CIE and sparse mapping.');
