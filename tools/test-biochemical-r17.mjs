// Independent bilingual expectations. ChEBI reference structures include
// 15903, 18147, 18167, 16551, 17992. Numbered regioisomers, stereo inversions
// and anomer changes are tested as separate molecules through the worker input.
import assert from 'node:assert/strict';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, smilesToMol } from '../frontend/dist/js/io.js';
import { makeSdf } from '../frontend/dist/js/exporter.js';
import { parseMolfile } from '../frontend/dist/js/molfile.js';
import { namingGroups, namingInputGroup, namingSnapshot } from '../frontend/dist/js/namer.js';
import { biochemicalName } from '../frontend/dist/js/naming-biochemical.js';
import { extendedSugar } from '../frontend/dist/js/naming-carbohydrates.js';
import { rdkit, setRDKit } from '../frontend/dist/js/rdkit.js';
const runtime=await createRuntime(), cases=[];
function row(s,en,zh){cases.push({s,en,zh});}

const beta='OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O';
const donor='[C@H]2O[C@H](CO)[C@@H](O)[C@H](O)[C@H]2O';
const second=donor.replaceAll('2','3'), malt=beta+donor;
const alphaG='α-D-glucopyranosyl',betaG='β-D-glucopyranose';
const zhG='α-D-吡喃葡萄糖基',zhB='β-D-吡喃葡萄糖';
row(beta.replace('[C@H](O)','[C@H](N)'),'2-amino-2-deoxy-β-D-glucopyranose','2-氨基-2-脱氧-β-D-吡喃葡萄糖');
row(beta.replace('[C@H](O)','[C@H](NC(C)=O)'),'2-acetamido-2-deoxy-β-D-glucopyranose','2-乙酰氨基-2-脱氧-β-D-吡喃葡萄糖');
row(beta.replace('[C@H](O)','C'),'2-deoxy-β-D-glucopyranose','2-脱氧-β-D-吡喃葡萄糖');
row(beta.replace('[C@H](O)','[C@H](OC)'),'2-O-methyl-β-D-glucopyranose','2-O-甲基-β-D-吡喃葡萄糖');
row(beta.replace('[C@@H](O)[C@@H]1O','[C@@H](OC)[C@@H]1O'),'3-O-methyl-β-D-glucopyranose','3-O-甲基-β-D-吡喃葡萄糖');
row(('O=P(O)(O)'+beta).replace(/@@?/g,t=>t==='@'?'@@':'@'),'β-L-glucopyranose 6-phosphate','β-L-吡喃葡萄糖-6-磷酸酯');
row('O=C(O)'+beta.slice(2),'β-D-glucopyranuronic acid','β-D-吡喃葡萄糖醛酸');
row('OC[C@H](O)[C@@H](O)[C@H](O)[C@H](O)CO','D-glucitol','D-葡萄糖醇');
row('O=C[C@H](N)[C@@H](O)[C@H](O)[C@H](O)CO','2-amino-2-deoxy-aldehydo-D-glucose','2-氨基-2-脱氧-D-葡萄糖（开链醛式）');
row(malt,'β-maltose','β-麦芽糖');
row(malt.replace('O[C@@H](O)','O[C@H](O)'),'α-maltose','α-麦芽糖');
row(malt.replace('O[C@@H](O)','OC(O)'),'maltose','麦芽糖');
row(beta+donor.replace('[C@H]2','[C@@H]2'),'β-cellobiose','β-纤维二糖');
row(beta+donor.replace('[C@H]2','[C@@H]2').replace('[C@@H](O)','[C@H](O)'),'β-lactose','β-乳糖');
row('O('+donor+')'+beta.slice(1),'β-isomaltose','β-异麦芽糖');
row('OC[C@H]1O[C@H](O[C@H]2O[C@H](CO)[C@@H](O)[C@H](O)[C@H]2O)[C@H](O)[C@@H](O)[C@@H]1O','α,α-trehalose','α,α-海藻糖');
row('OC[C@H]1O[C@@](CO)(O[C@H]2O[C@H](CO)[C@@H](O)[C@H](O)[C@H]2O)[C@@H](O)[C@@H]1O','sucrose','蔗糖');
row(malt.replace('O[C@@H](O)','O[C@@H](OC)'),'methyl '+alphaG+'-(1→4)-β-D-glucopyranoside',zhG+'-(1→4)-β-D-吡喃葡萄糖甲苷');
row(beta+donor.replace('[C@@H](O)','[C@@H](O'+second+')'),alphaG+'-(1→4)-'+alphaG+'-(1→4)-'+betaG,zhG+'-(1→4)-'+zhG+'-(1→4)-'+zhB);
row('O('+second+')'+malt.slice(1),alphaG+'-(1→4)-['+alphaG+'-(1→6)]-'+betaG,zhG+'-(1→4)-['+zhG+'-(1→6)]-'+zhB);

for(let n=4;n<=16;n++) row('NCC(=O)'.repeat(n)+'O','glycyl'.repeat(n-1)+'glycine','甘氨酰'.repeat(n-1)+'甘氨酸');
row('O=C1NCC(=O)NCC(=O)NC1','cyclo(glycylglycylglycyl)','环-(甘氨酰-甘氨酰-甘氨酰-)');
row('NCC(=O)N[C@@H](C)C(=O)NCC(=O)N[C@@H](CO)C(=O)O','glycyl-L-alanylglycyl-L-serine','甘氨酰丙氨酰甘氨酰丝氨酸');
row('NCC(=O)N[C@H](C)C(=O)NCC(=O)N[C@@H](CO)C(=O)O','glycyl-D-alanylglycyl-L-serine','甘氨酰-D-丙氨酰甘氨酰丝氨酸');
row('N[C@@H](CO)C(=O)NCC(=O)N[C@@H](C)C(=O)NCC(=O)O','L-serylglycyl-L-alanylglycine','丝氨酰甘氨酰丙氨酰甘氨酸');
row('O=C(O)CNC(=O)OCC1c2ccccc2-c2ccccc21','N-[(9H-fluoren-9-yl)methoxycarbonyl]glycine','N-[(9H-芴-9-基)甲氧羰基]甘氨酸');
row('O=C(O)CNC(=O)OCc1ccccc1','N-(benzyloxycarbonyl)glycine','N-(苄氧羰基)甘氨酸');
row('N[C@@H](CCCCNC(=O)OCc1ccccc1)C(=O)O','N⁶-(benzyloxycarbonyl)-L-lysine','N⁶-(苄氧羰基)-L-赖氨酸');
row('c1ccccc1COC(=O)N[C@@H](CCCCN)C(=O)O','N²-(benzyloxycarbonyl)-L-lysine','N²-(苄氧羰基)-L-赖氨酸');
row('NCC(=O)OCc1ccccc1','benzyl glycinate','甘氨酸苄酯');
row('NCC(=O)NC','N¹-methylglycinamide','N¹-甲基甘氨酰胺');
row('N[C@@H](COP(=O)(O)O)C(=O)O','O-phospho-L-serine','O-磷酸-L-丝氨酸');
row('C[C@H](O)[C@H](N)C(O)=O','L-allothreonine','L-别苏氨酸');
row('CC[C@@H](C)[C@@H](C(=O)O)N','L-alloisoleucine','L-别异亮氨酸');
row('N[C@@H](CCC(=O)N[C@@H](CS)C(=O)NCC(=O)O)C(=O)O','L-γ-glutamyl-L-cysteinylglycine','γ-谷氨酰半胱氨酰甘氨酸');
row('N[C@@H](CCC(=O)O)C(=O)N[C@@H](CS)C(=O)NCC(=O)O','L-α-glutamyl-L-cysteinylglycine','α-谷氨酰半胱氨酰甘氨酸');
row('O=C1NCC(=O)NC1','cyclo(glycylglycyl)','环-(甘氨酰-甘氨酰-)');
row('C[C@@H]1NC(=O)CNC1=O','cyclo(glycyl-L-alanyl)','环-(甘氨酰-丙氨酰-)');
row('O=C1CNC(=O)[C@@H](Cc2c[nH]c3ccccc23)N1','cyclo(D-tryptophylglycyl)','环-(D-色氨酰-甘氨酰-)');
row('O=C1CNC(=O)[C@H](Cc2c[nH]c3ccccc23)N1','cyclo(glycyl-L-tryptophyl)','环-(甘氨酰-色氨酰-)');
row('O=C1N[C@@H](Cc2c[nH]c3ccccc23)C(=O)N[C@@H]1Cc2c[nH]c3ccccc23','cyclo(D-tryptophyl-L-tryptophyl)','环-(D-色氨酰-色氨酰-)');
row('N[C@@H](CS1)C(=O)NCC(=O)N[C@@H](CS1)C(=O)O','L-cysteinylglycyl-L-cysteine (1–3 disulfide)','半胱氨酰甘氨酰半胱氨酸（1–3位二硫键）');
row('N[C@@H](CS)C(=O)NCC(=O)N[C@@H](CS)C(=O)O','L-cysteinylglycyl-L-cysteine','半胱氨酰甘氨酰半胱氨酸');
row('N[C@@H](CSSC[C@H](N)C(=O)O)C(=O)O','L-cystine','L-胱氨酸');
const half='N[C@@H](CCC(=O)N[C@@H](CS1)C(=O)NCC(=O)O)C(=O)O';
const gamma='L-γ-glutamyl-L-cysteinylglycine',gammaZh='γ-谷氨酰半胱氨酰甘氨酸';
row(half+'.'+half,gamma+' / '+gamma+' (interchain disulfide, 2–2)',gammaZh+' / '+gammaZh+'（链间二硫键，2–2位）');
row('[Cl-].[NH3+]CC(=O)O','glycine hydrochloride','甘氨酸盐酸盐');
row('NCC(=O)[O-].[Na+]','sodium glycinate','甘氨酸钠');

const from=m=>{const d=new Doc();addMolToDoc(d,m);return d;};
function actual(d) {
  const groups=namingGroups(d,[...d.atoms.keys()]);
  if(groups.length!==1) return {ok:false};
  const snap=namingSnapshot(d,groups[0]);
  if(!snap.snapshot)return {ok:false,reason:snap.reason};
  const req=namingInputGroup(Doc.fromJSON(snap.snapshot),snap.group,{biochemical:true});
  return req.input?biochemicalName(req):{ok:false,reason:req.reason};
}
// Fail after one reference was built. The next request must rebuild the
// whole amino-sugar library using the restored engine.
const first=cases[0], input=runtime.input(first.s).input, target=runtime.canonical(first.s);
const healthy=rdkit();
let calls=0;
const transient=Object.create(healthy);
transient.get_mol=(...args)=>++calls===3 ? null : healthy.get_mol(...args);
try {
  setRDKit(transient);
  assert.equal(extendedSugar(input,target),null);
} finally { setRDKit(healthy); }
assert.ok(calls>=3);
assert.deepEqual(extendedSugar(input,target),{en:first.en,zh:first.zh});
const seen=new Set();
import { readName } from '../frontend/dist/js/opsin.js';
import { readFile as bytesForReader } from 'node:fs/promises';
const fromChinese=name=>readName(name,file=>bytesForReader(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
for(const {s,en,zh} of cases){
  assert.equal(runtime.canonical((await fromChinese(zh)).smiles),runtime.canonical(s),zh);
  const d=from(smilesToMol(s)),json=d.toJSON();
  json.atoms.reverse();json.bonds.reverse();
  const sdf=makeSdf(d);
  for(const doc of [d,Doc.fromJSON(json),from(parseMolfile(sdf.split('$$$$')[0]))]) {
    assert.deepEqual(actual(doc),{ok:true,en,zh},s);
  }
  seen.add(runtime.canonical(s));
}
assert.equal(seen.size,cases.length);
const guards=[
  beta+donor.replace('[C@H]2','C2'),beta.replace('[C@H](O)','C(OC)'),
  beta.replace('[C@H](O)','[C@H](NCC)'), 'NCC(=O)'.repeat(17)+'O',
  'NCC(=O)NC(C)C(=O)NCC(=O)NCC(=O)O','O=C1'+'NCC(=O)'.repeat(12)+'NC1',
  'C1SSCC1','N[C@@H](CC(=O)NCC(=O)O)C(=O)O','[Cl-].[NH3+]CCCC[C@H](N)C(O)=O',
  '[Na+].N[C@@H](CC([O-])=O)C(O)=O','[Na+].NCC(=O)O','[Na+].[Na+].NCC(=O)[O-]',
  '[37Cl-].[NH3+]CC(=O)O','O=C1CNC(=O)C(Cc2c[nH]c3ccccc23)N1',
];
for(const s of guards) assert.equal(actual(from(smilesToMol(s))).ok,false,s);
const stray=from(smilesToMol('[Cl-].[NH3+]CC(=O)O'));
const other=stray.addRecord('other',[]);
[...stray.atoms.values()].find(a=>a.el==='N').rec=other.id;
stray.touch();
assert.equal(actual(stray).ok,false,'conflicting raw record owners');
console.log(cases.length+' distinct bilingual sugar, peptide and salt structures; reversed/native/SDF for each; '+guards.length+' refusal controls.');
