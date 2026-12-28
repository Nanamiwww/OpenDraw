import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,parseChemText,smilesToMol} from '../frontend/dist/js/io.js';
import {exportScope,makeMol,makeSdf} from '../frontend/dist/js/exporter.js';
import {prepareExchangeCheck,verifyExchange,chemicalLoss,exportConcern} from '../frontend/dist/js/exchange.js';
import {defineUnit} from '../frontend/dist/js/polymer.js';
import {nameSrc,nameStale} from '../frontend/dist/js/identity.js';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {reactionDrawing} from '../frontend/dist/js/reaction-input.js';
import {balance,evaluate,enteredAmount,roleAt} from '../frontend/dist/js/stoichiometry.js';
import {callTool} from '../mcp/chemistry.mjs';
const rt=await createRuntime();
const bytes=async file=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
const draw=(s,meta={},d=new Doc())=>{addMolToDoc(d,{...smilesToMol(s),...meta});return d;};
const scope=doc=>exportScope({doc},false);
const state=(r,k)=>r.rows.find(x=>x.key===k)?.state;
const create=s=>callTool('opendraw_create_document',{format:'sdf',structure:s});
for(const version of ['V2000','V3000']){
  // BIOVIA CTfile Formats 2020, ch. 10, p.75. Synthetic values.
  const head=makeMol(draw('CCO'),null,{version});
  const tail='> 55(MD-08974)<BOILING_POINT>DT12\nA\n\n> (MD-0894)<BOILING_POINT>FROM ARCHIVES\nB\n\n> DT1255\n>0.01\n> 5 mg/L\n\n$$$$\n';
  const props=[['BOILING_POINT','A'],['BOILING_POINT','B'],['DT1255','>0.01\n> 5 mg/L']];
  for(const raw of [head+tail,(head+tail).replaceAll('\n','\r\n')]){
    const imported=parseChemText(raw).mols[0];
    assert.deepEqual(imported.props,props);
    assert.deepEqual((await create(raw)).structuredContent.document.records[0].props,props);
    const d=new Doc();
    addMolToDoc(d,imported);
    const out=makeSdf(d,null,{version});
    assert.deepEqual(parseChemText(out).mols[0].props,props);
    assert.equal(state(prepareExchangeCheck(d,scope(d),'sdf')(out),'fields'),'same');
  }
  const numbered=head+'> 55(MD-08974)DT12\nP\n\n$$$$\n';
  assert.deepEqual(parseChemText(numbered).mols[0].props,[['DT12','P']]);
  assert.deepEqual((await create(numbered)).structuredContent.document.records[0].props,[['DT12','P']]);
  const unnamed=head+'> <  >DT42\nT\n\n$$$$\n';
  assert.throws(()=>parseChemText(unnamed),/SDF/);
  assert.equal((await create(unnamed)).isError,true);
  for(const marker of ['> <OPENDRAW_SPIN_MULTIPLICITY>','> (A)<OPENDRAW_SOLVATE>','> DT42','> 55(MD-08974)DT12']){
    const corrupt=head+'> <NOTE>\nA\n'+marker+'\n3\n\n$$$$\n';
    assert.throws(()=>parseChemText(corrupt),/SDF/);
    assert.equal((await create(corrupt)).isError,true);
    const mixed=parseChemText(head+tail+corrupt+head+tail);
    assert.deepEqual(mixed.skipped.map(s=>s.n),[2]);
    assert.deepEqual(mixed.mols.map(m=>m.props),[props,props]);
  }
  const d=draw('CCO',{name:'ethanol',props:[['Batch','A'],['Batch','A2']]});
  draw('CC=O',{name:'acetaldehyde',props:[['Batch','B']]},d);
  const check=prepareExchangeCheck(d,scope(d),'sdf');
  const sdf=makeSdf(d,null,{version});
  const swapped=(a,b)=>sdf.replace(a,'_temporary_').replace(b,a).replace('_temporary_',b);
  const reordered=sdf.split('$$$$\n').filter(Boolean).reverse().map(s=>s+'$$$$\n').join('');
  d.records.get(1).props[0][1]='edited after snapshot';
  for(const raw of [sdf,reordered]){
    assert.equal(state(check(raw),'fields'),'same');
    assert.equal(state(check(raw),'names'),'same');
  }
  for(const [raw,k] of [[swapped('\nA\n','\nB\n'),'fields'],[swapped('ethanol','acetaldehyde'),'names'],
    [swapped('\nA\n','\nA2\n'),'fields']]){
    const result=check(raw);
    assert.equal(state(result,k),'changed');
    assert(chemicalLoss(result,'sdf')&&exportConcern(result));
    assert.equal(result.rows.find(r=>r.key==='fields').before,3);
  }
  const blank=draw('CO',{props:[['notes','one\n\ntwo']]});
  assert(chemicalLoss(verifyExchange(blank,scope(blank),'sdf'),'sdf'));
  const p=draw('OCCOCCOCCO',{name:'chain',props:[['Batch','X']]}),ids=[...p.atoms.keys()];
  p.repeatUnits.push(defineUnit(p,ids.slice(1,4),'n','HT'));
  const read=prepareExchangeCheck(p,scope(p),'mol');
  const readRecord=prepareExchangeCheck(p,scope(p),'sdf');
  assert.equal(state(read(makeMol(p,null,{version})),'units'),'same');
  p.repeatUnits=[];
  const noSites=makeSdf(p,null,{version});
  const loss=readRecord(noSites);
  assert.equal(state(loss,'units'),'changed');
  for(const field of ['names','fields'])assert.equal(state(loss,field),'unknown');
  assert.equal(state(readRecord(noSites.replace('\nX\n','\nY\n')),'fields'),'changed');
  p.repeatUnits.push(defineUnit(p,ids.slice(2,5),'n','HT'));
  const moved=read(makeMol(p,null,{version}));
  assert.equal(state(moved,'units'),'changed');
  assert(chemicalLoss(moved,'mol'));
}
// IUPAC Blue Book P-65.5.1. A named prefix cannot also contribute to
// the halide multiplier of the parent. Include PubChem CID 8484.
for(const s of ['ClS(=O)(=O)c1ccc(Oc2ccc(S(=O)(=O)Cl)cc2)cc1',
  'ClC(=O)c1ccc(Oc2ccc(C(=O)Cl)cc2)cc1','ClS(=O)(=O)c1ccc(Cc2ccc(S(=O)(=O)Cl)cc2)cc1',
  'O=C(Cl)c1ccc(Oc2ccc(C(=O)Cl)cc2)c(C(=O)Cl)c1']){
  const d=draw(s),atoms=[...d.atoms.keys()],src=nameSrc(d,atoms);
  const tri=(s.match(/Cl/g)||[]).length===3;
  const prepared=rt.input(s);
  for(const lang of ['en','zh']){
    const {name,version:ver,engine:eng}=namePreparedStructure(prepared,lang);
    assert.match(name,lang==='en'?(tri?/ dichloride$/:/ chloride$/):(tri?/酰二氯$/:/酰氯$/));
    const hit=await readName(name,bytes);
    assert(hit.smiles&&!hit.ambiguous,name);
    assert.equal(rt.canonical(hit.smiles),rt.canonical(s),name);
    for(let seed=1;seed<=12;seed++)assert.equal(namePreparedStructure({...prepared,
      input:permuteInput(prepared.input,seed)},lang).name,name);
    const former=tri?name.replace(/ dichloride$/,' trichloride').replace(/酰二氯$/,'酰三氯'):
      name.replace(/ chloride$/,' dichloride').replace(/酰氯$/,'酰二氯');
    const link={lang,ver,eng,atoms,src};
    for(const [text,gen,expected] of [[former,link,'rules'],[name,link,null],[former,null,null],
      [former+' (note)',link,null],[former,{...link,eng:'Other'},null],[former,{...link,mode:'biochemical'},null]]){
      const t=d.addText(0,0,text,gen?{gen}:{});
      const snapshot=JSON.stringify(t);
      assert.equal(nameStale(d,t),expected,text);
      assert.equal(JSON.stringify(t),snapshot);
    }
  }
}
for(const [s,word]of [['ClS(=O)(=O)c1ccc(S(=O)(=O)Cl)cc1','benzene-1,4-disulfonyl dichloride'],
  ['ClC(=O)C(=O)Cl','oxalyl dichloride'],['ClS(=O)(=O)c1ccccc1','benzenesulfonyl chloride']]){
  assert.equal(rt.name(s,'en').name,word);
}
for(const [s,labels] of [
  ['ClS(=O)(=O)c1ccc(S(=O)(=O)Cl)cc1',['苯-1,4-二磺酰二氯']],
  ['O=C(O)COc1c(Cl)c(Cl)c(Cl)c(Cl)c1Cl',['(五氯苯氧基)乙酸','(pentachlorophenoxy)acetic acid']],
  ['CCOC(=O)N=NC(=O)OCC',['diethyl diazenedicarboxylate','乙氮烯二甲酸二乙酯']],
  ['COC(=O)N=NC(=O)OC',['dimethyl diazenedicarboxylate','乙氮烯二甲酸二甲酯']],
  ['CC(=NO)C(C)=NO',['丁-2,3-二酮二肟']],['ON=C1C(=NO)CCCC1',['环己-1,2-二酮二肟']]]){
  for(const word of labels){
    const hit=await readName(word,bytes);
    assert(!hit.ambiguous&&hit.smiles,word);
    assert.equal(rt.canonical(hit.smiles),rt.canonical(s),word);
  }
}
for(const word of ['二氯苯氧乙酸','(dichlorophenoxy)acetic acid','(tetrachlorophenoxy)acetic acid',
  '苯-1,4-二磺酰三氯','苯-1-二磺酰二氯','丙-2,2-二酮二肟']){
  const hit=await readName(word,bytes);
  assert(!hit.smiles||hit.ambiguous,word);
}
// Distinguish the reference molar ratio from the stoichiometric excess.
let seed=230116;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
const near=(x,y)=>assert(Math.abs(x-y)<1e-10*Math.max(1,Math.abs(y)),x+' vs '+y);
for(let i=0;i<1000;i++){
  const a=1+Math.floor(random()*20),b=1+Math.floor(random()*20),scale=1+random()*4,factor=1+random()*8;
  const x={role:'in',mass:12,counts:{C:1},coeff:a,amount:scale*a,unit:'mmol'};
  const y={role:'in',mass:1,counts:{H:1},coeff:b,amount:scale*b*factor,unit:'mmol'};
  const product={role:'out',mass:12*a+b,counts:{C:a,H:b},coeff:1,amount:scale*.83,unit:'mmol'};
  const rows=i%2?[x,y,product]:[y,product,x];
  assert.deepEqual(balance(rows),rows.map(r=>r.coeff));
  const result=evaluate(rows);
  assert.equal(result.state,'ok');assert.equal(result.referenceRow,x);
  near(result.byRow.get(y).equiv,b*factor/a);near(result.byRow.get(y).multiple,factor);
  near(result.byRow.get(product).yield,83);near(result.byRow.get(product).mg,scale*(12*a+b));
  product.counts.H++;
  assert.equal(evaluate(rows).state,'unbalanced');
}
assert.equal(roleAt({x:0,y:0},{x1:0,y1:0,x2:0,y2:0}),'omit');
near(enteredAmount({amount:'1,25',strength:2,unit:'mL'}),2.5);
near(enteredAmount({amount:'0.10',purity:98,mass:49,unit:'g'}),2);
assert(Number.isNaN(enteredAmount({amount:'1',purity:101,mass:49,unit:'g'})));
assert.equal(balance([{role:'in',counts:{'13C':1}},{role:'out',counts:{C:1}}]),null);
for(const v of ['V2000','V3000'])for(const id of [1,9,10,99,100,999]){
  const rxn=reactionDrawing(['[13CH3:'+id+'][OH:2]>>[13CH2:'+id+']=[O:2]']).doc;
  const report=verifyExchange(rxn,scope(rxn),'rxn',{molVersion:v});
  for(const key of ['graph','isotopes','participants','mapped','assigned'])assert.equal(state(report,key),'same',v+' '+id+' '+key);
}
console.log('SDF owner/order and ambiguity, SRU membership, bilingual acyl counts, linked provenance, 1000 numerical balances and 12 RXN map boundaries passed.');
