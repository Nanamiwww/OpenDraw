// Native save semantics, research rows and the documented bilingual example.
// Synthetic, inline structures only. No registration, files or GUI required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runTool} from '../mcp/chemistry.mjs';
import {research,InputError} from '../mcp/research.mjs';
import {ANALYSIS_BATCH,BATCH,CREATE,FROM_NAME,INVERSE_BATCH,RXN_BATCH,PHOTO_BATCH,tasks} from '../mcp/tools.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,parseDrawingText,openEnvelope,minimumReader,PROTECTED,clipboardText} from '../frontend/dist/js/native-file.js';
import {officeData,officeWriteText} from '../frontend/dist/js/office-copy.js';
import {rdkit} from '../frontend/dist/js/rdkit.js';
import {mappedMol} from '../frontend/dist/js/mapped-smiles.js';
import {parseRxn} from '../frontend/dist/js/rxn.js';

const run=async(tool,args,ok=true)=>{
  const {result:r}=await runTool(tool,args);
  assert.equal(!r.isError,ok,r.content[0].text.slice(0,160));
  assert.deepEqual(JSON.parse(r.content[0].text),r.structuredContent);
  return r.structuredContent;
};
const smi=structure=>({format:'smiles',structure});
const output='chemdoc';
{
  const make=x=>Doc.fromJSON(parseDrawingText(x.chemdoc));
  const peptide=make(await run(FROM_NAME,{name:'L-alanyl-DL-threonine',output}));
  const centers=[...peptide.atoms.values()].filter(a=>a.mdlRelative);
  assert.equal(centers.length,2);
  assert.equal(centers[0].mdlRelative,centers[1].mdlRelative);
  const key=centers[1].mdlRelative,stable=centers[1].id;
  peptide.editRules={pins:[[...peptide.atoms.keys()][0]]};
  assert(peptide.setStereoGroup([centers[0].id],0));
  const retained=text=>{
    const restored=Doc.fromJSON(JSON.parse(text));
    assert.equal(restored.atoms.get(stable).mdlRelative,Math.sign(key)*stable);
    assert(!restored.atoms.get(centers[0].id).mdlRelative);
    assert.equal(centers[1].mdlRelative,key);
  };
  retained(nativeText(peptide,Doc.fromJSON));retained(nativeText(peptide));retained(officeWriteText(peptide));
  peptide.editRules=null;
  const whole=d=>d.extract({atoms:[...d.atoms.keys()]});
  peptide.insertFragment(whole(make(await run(CREATE,{...smi('[PH5]'),output}))),50,0);
  retained(nativeText(peptide,Doc.fromJSON));
  retained(officeData(peptide,whole(peptide),{}).doc);
  retained(clipboardText(whole(peptide),Doc.fromJSON,true));
}
const initial=await run(CREATE,smi('CCO'));
assert.equal(initial.document.atoms.length,3);
for(const bad of [null,0,'text','file','__proto__']){
  await run(CREATE,{...smi('CO'),output:bad},false);
  await run(FROM_NAME,{name:'ethanol',output:bad},false);
  await run(INVERSE_BATCH,{names:['ethanol'],output:bad},false);
}
await run(CREATE,{...smi('CCO'),path:'not-a-path',output},false);
function mol(s){
  const q=rdkit().get_mol(s,JSON.stringify({removeHs:false}));
  try{q.set_new_coords();return q.get_molblock();}
  finally{q.delete();}
}
const sdf=(field,value)=>({format:'sdf',
  structure:mol('CC.O').trimEnd()+'\n>  <'+field+'>\n'+value+'\n\n$$$$\n'});
const polymer=await run(FROM_NAME,{name:'poly(styrene)',output});
const repeat={format:'mol',structure:polymer.mol};
const helix=sdf('OPENDRAW_HELICITY','P');
const planar=sdf('OPENDRAW_PLANAR_STEREO','Rp');
for(const [input,required] of [[smi('CCO')],[repeat,'polymers'],[helix,'stereochemistry'],
  [planar,'stereochemistry'],[smi('[PH5]'),'valenceH']]){
  const api=await run(CREATE,input);
  const file=await run(CREATE,{...input,output});
  assert(Array.isArray(api.document.atoms)&&!api.chemdoc);
  assert.equal(typeof file.chemdoc,'string');
  assert(!file.document);
  const raw=parseDrawingText(file.chemdoc);
  assert.deepEqual(openEnvelope(raw),api.document);
  const reread=Doc.fromJSON(raw);
  const second=parseDrawingText(nativeText(reread,Doc.fromJSON));
  assert.deepEqual(minimumReader(openEnvelope(second)),minimumReader(api.document));
  assert.deepEqual(openEnvelope(second).repeatUnits,api.document.repeatUnits);
  assert.deepEqual(openEnvelope(second).records.map(r=>r.props),api.document.records.map(r=>r.props));
  if(!required){
    assert.equal(raw.format,'StructureStudio');
    assert(!api.documentHeader);
  }else if(required==='valenceH'){
    assert.equal(api.document.version,2);
    assert.equal(raw.format,PROTECTED);
    assert(raw.requires.includes('explicitValence'));
    assert.deepEqual({...api.documentHeader,drawing:api.document},raw);
    assert.equal(openEnvelope(second).atoms[0].valenceH,5);
  }else{
    assert.equal(raw.format,PROTECTED);
    assert.equal(raw.minimumReader,'1.0.44.2201');
    assert(raw.requires.includes(required));
    assert.deepEqual({...api.documentHeader,drawing:api.document},raw);
    assert(!('atoms' in raw));
    assert.throws(()=>Doc.fromJSON({...raw,requires:[]}));
    assert.throws(()=>Doc.fromJSON({...raw,minimumReader:'1.0.43'}));
  }
}
const inverse=await run(INVERSE_BATCH,{names:['乙醇','poly(styrene)','二氯苯'],output});
assert.deepEqual(inverse.rows.map(r=>r.ok),[true,true,false]);
assert.equal(Doc.fromJSON(parseDrawingText(inverse.rows[0].chemdoc)).atoms.size,3);
assert.equal(Doc.fromJSON(parseDrawingText(inverse.rows[1].chemdoc)).repeatUnits.length,1);
assert.equal(Doc.fromJSON(parseDrawingText(polymer.chemdoc)).repeatUnits.length,1);

// Each side has 25 heavy atoms, with 59 or 60 explicit unlabelled H atoms.
// Only the methane carbon has a supplied correspondence. The same comparison
// must be reported in both cases and on a second RXN import.
const methane=mappedMol(mol('C'),new Map([[0,1]]));
const full=mol('[H]C([H])([H])C([H])([H])C([H])([H])C([H])([H])[H]');
const folded=mol('[H]C([H])([H])C([H])([H])C([H])([H])C([H])[H]');
const rxn=blocks=>{
  const n=String(blocks.length).padStart(3);
  return '$RXN\n\n\n\n'+n+n+'\n'+[...blocks,...blocks].map(b=>'$MOL\n'+b.trimEnd()+'\n').join('');
};
const check=async reaction=>(await run(RXN_BATCH,{records:[{format:'rxn',reaction}]})).rows[0].steps[0];
let prior;
for(const [n,last] of [[84,folded],[85,full]]){
  const text=rxn([methane,...Array(5).fill(full),last]);
  const atoms=parseRxn(text).reactants.flatMap(m=>m.atoms);
  assert.equal(atoms.length,n);
  assert.equal(atoms.filter(a=>a.el!=='H').length,25);
  const step=await check(text);
  assert.equal(step.mappingStatus,'compared');
  assert.deepEqual(step.mapping,{matched:1,complete:false,changes:[]});
  assert(parseRxn(step.rxn).reactants.some(m=>m.atoms.some(a=>a.rxnMap===1)));
  assert.deepEqual((await check(step.rxn)).mapping,step.mapping);
  if(prior)assert.equal(step.equation,prior.equation);
  prior=step;
}
for(const n of [84,85]){
  const step=await check(rxn([methane,...Array(6).fill(mol('C'.repeat(12))),mol('C'.repeat(n-73))]));
  assert.equal(step.mappingStatus,n===84?'compared':'over_limit');
  if(n===85)assert.equal(step.mapping,null);
  assert(parseRxn(step.rxn).reactants.some(m=>m.atoms.some(a=>a.rxnMap===1)));
}
const rx=await run(RXN_BATCH,{records:['C>>CO','[CH3:1]O>>[CH3:2]C','[1H:2][CH3:1]>>[1H:2][CH3:1]',
  '[2H:2][CH3:1]>>[2H:2][CH3:1]','[H:2][CH3:1]>>[H:2][CH3:1]','[CH3:1]>>[CH3:1]',
  '[CH3:1]C>>[OH:1]'].map(reaction=>({format:'rsmi',reaction}))});
assert.deepEqual(rx.rows.map(r=>r.mappingStatus||r.steps[0].mappingStatus),
  ['unmapped','no_match','compared','compared','parse_error','unsupported','parse_error']);
for(const r of rx.rows.slice(2,4))assert.deepEqual(r.steps[0].mapping,{matched:2,complete:true,changes:[]});

// A bad composition is a local deterministic failure. It does not poison
// the worker or establish whether a graph may be rendered.
let count=0;
const bad={read:()=>({doc:{},warnings:[]}),properties:()=>{count++;throw new InputError('invalid test composition');}};
const input={records:[{},{}],tasks:tasks.filter(k=>k!=='names'&&k!=='svg')};
const failed=await research(ANALYSIS_BATCH,input,bad);
assert.equal(count,2);
assert(failed.rows.every(r=>!r.ok&&Object.keys(r.errors).length===6));
await assert.rejects(research(ANALYSIS_BATCH,input,{...bad,properties:()=>{throw Error('engine');}}),/engine/);
const occupancy=sdf('OPENDRAW_OCCUPANCY','variable');
const partial=await run(ANALYSIS_BATCH,{records:[occupancy,smi('CCO')],tasks});
const [a,b]=partial.rows;
assert(a.ok&&a.partial&&a.results.svg&&Object.keys(a.errors).length===7);
assert.deepEqual(a.svgStatus,{declaration:'indeterminate',composition:'unavailable'});
assert.deepEqual(b.svgStatus,{declaration:'none',composition:'computed'});
const only=await run(ANALYSIS_BATCH,{records:[occupancy,sdf('OPENDRAW_PLANAR_STEREO','pR'),helix],tasks:['svg']});
assert.deepEqual(only.rows.map(r=>r.svgStatus.declaration),['indeterminate','invalid','present']);
assert(only.rows.every(r=>r.ok&&r.results.svg&&r.svgStatus.composition==='not_requested'));

const isotopeRecords=['OC(=O)C(F)(F)F','[1H]OC(=O)C(F)(F)F','[1H]OC','[2H]OC(=O)C(F)(F)F',
  '[3H]OC(=O)C(F)(F)F','O=C=O','[NH4+]'].map(smi);
const requested={records:isotopeRecords,tasks:['hrms','isotopes']};
const original=await run(ANALYSIS_BATCH,requested);
assert.deepEqual(original,await run(ANALYSIS_BATCH,{...requested,isotopeIon:'default'}));
assert.equal(original.rows[1].results.isotopes.ion,'[M + H]⁺');
assert.equal(original.rows.at(-1).results.isotopes.z,1);
for(const bad of [null,0,'[M-D]-','__proto__'])await run(ANALYSIS_BATCH,{...requested,isotopeIon:bad},false);
const negative=await run(ANALYSIS_BATCH,{...requested,isotopeIon:'[M-H]-'});
for(const [i,r] of negative.rows.entries()){
  assert.deepEqual(r.results.hrms,original.rows[i].results.hrms);
  const ion=r.results.hrms.find(q=>q.label==='[M − H]−');
  if(i>=3){
    assert(r.ok&&r.partial&&r.errors.isotopes&&!r.results.isotopes&&!ion);
    continue;
  }
  const spectrum=r.results.isotopes;
  assert(r.ok&&!r.partial&&spectrum.ion==='[M − H]⁻'&&spectrum.z===-1);
  assert(Math.abs(spectrum.peaks[0].mz-ion.mz)<1e-8);
  if(i<2)assert(Math.abs(ion.mz-112.98558748)<1e-8);
  else assert(ion.formula.includes('¹H'));
}
assert.deepEqual(negative.rows[0].results.isotopes,negative.rows[1].results.isotopes);
const spectra=await run(PHOTO_BATCH,{records:[{emission:[495,-1e-12,500,1,505,0]},
  {emission:[495,-2,500,-1,505,0]},{emission:[495,0,500,1,505,0]}]});
assert.deepEqual(spectra.rows[0].emission.negativeDetails,{count:1,total:3,minimum:-1e-12,minimumAt:495,first:495,last:495});
assert.equal(spectra.rows[0].cie1931,null);
assert(!spectra.rows[1].ok&&spectra.rows[1].negativeDetails.count===2);
assert(spectra.rows[2].cie1931&&spectra.rows[2].emission.negativeDetails===null);
console.log('MCP HRMS and envelope agree for unlabelled and explicit 1H. D/T, no H, net charge, optional ion and signed emission diagnostics verified.');

const doc=readFileSync(new URL('../docs/MCP.md',import.meta.url),'utf8');
const example=doc.split('## 批量命名')[1].split('### ')[0];
const args=JSON.parse(example.match(/\x60{3}json\s*([\s\S]*?)\x60{3}/)[1]);
const data=await run(BATCH,args);
assert.deepEqual([data.total,data.succeeded,data.failed],[3,2,1]);
assert.deepEqual(data.rows[0].names,{zh:'氯化苯基镁',en:'phenylmagnesium chloride'});
assert.deepEqual(data.rows[1].names,{zh:'甘氨酰甘氨酸',en:'glycylglycine'});
assert(!data.rows[2].ok&&data.rows[2].error);
assert(example.includes(data.rows[0].names.zh)&&example.includes(data.rows[1].names.zh));
console.log('MCP fidelity OK. Desktop native text, polymer and stereo protection, valenceH, ordinary/isotopic H and 84/85 mapping, per-row failure cache, SVG status and documented names.');
