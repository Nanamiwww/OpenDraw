// CCS 2017, Table 4-1 p.145 and §§6.5.4.2, 6.5.8.4. Compare
// independent structures and full Chinese outputs, including site swaps.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {readName} from '../frontend/dist/js/opsin.js';
const {input,canonical}=await createRuntime();
const parse=n=>readName(n,async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url))));
const both=[
 ['CC(=O)NC(N)=N','N-甲脒基乙酰胺'],
 ['N=C(N)NC(=O)c1cccnc1','N-甲脒基吡啶-3-甲酰胺'],
 ['NNC(=O)C1CCCCC1','环己烷甲酰肼'],
 ['O=C(NN)c1cnccn1','吡嗪-2-甲酰肼'],
 ['NNC(=O)c1ccccc1','苯甲酰肼'],
 ['NNC(=O)c1ccc(C(=O)NN)cc1','苯-1,4-二甲酰肼'],
 ['NNC(=O)C=CC(=O)NN','丁-2-烯二酰肼'],
 ['CC(=O)NNC(=O)c1ccc(O)cc1','1-乙酰基-2-(4-羟基苯甲酰基)肼'],
 ['CC(=O)NNC(=O)c1ccncc1','1-乙酰基-2-(吡啶-4-甲酰基)肼'],
 ['CC(=O)N(N)C(=O)c1ccncc1','1-乙酰基-1-(吡啶-4-甲酰基)肼'],
 ['CC(=O)NN(C(C)=O)C(C)=O','1,1,2-三乙酰基肼'],
 ['CCOC(=O)CC(=O)OC','丙二酸乙甲酯'],
 ['CC(C)COC(=O)c1cccc(C(=O)OCCc2ccccc2)n1','吡啶-2,6-二甲酸-2-(2-甲基丙基)-6-(2-苯基乙基)酯'],
 ['COC(=O)C(C(=O)OC/C=C/c1ccccc1)S(=O)(=O)c1ccc(C)cc1','2-[(4-甲基苯基)磺酰基]丙二酸-1-甲基-3-[(2E)-3-苯基丙-2-烯-1-基]酯'],
 ['CCOC(=O)C(CC(C)C(=O)OC)C(=O)OCC','丁-1,1,3-三甲酸-1,1-二乙-3-甲酯'],
 ['CCOC(=O)C(C)CC(=O)OC','2-甲基丁二酸-1-乙-4-甲酯'],
 ['COC(=O)C(C)CC(=O)OCC','2-甲基丁二酸-4-乙-1-甲酯'],
 ['CCOC(=O)c1ccccc1C(=O)OC','苯-1,2-二甲酸乙甲酯'],
 ['COC(=O)c1cc(Br)ccc1C(=O)OCC','4-溴苯-1,2-二甲酸-1-乙-2-甲酯'],
 ['CC(=O)OCCOC(=O)CCC(=O)OC','丁二酸[2-(乙酰氧基)乙基]甲基酯'],
 ['CC(=O)OCCCOC(C)=O','丙-1,3-二醇二乙酸酯'],
 ['CC(=O)OC(COC(C)=O)COC(C)=O','丙-1,2,3-三醇三乙酸酯'],
 ['CCOC(=O)C1=C(COCCN)NC(C)=C(C(=O)OC)[C@H]1c1ccccc1Cl','(R)-2-[(2-氨基乙氧基)甲基]-4-(2-氯苯基)-6-甲基-1,4-二氢吡啶-3,5-二甲酸-3-乙-5-甲酯'],
 ['CCOC(=O)C1=C(COCCN)NC(C)=C(C(=O)OC)[C@@H]1c1ccccc1Cl','(S)-2-[(2-氨基乙氧基)甲基]-4-(2-氯苯基)-6-甲基-1,4-二氢吡啶-3,5-二甲酸-3-乙-5-甲酯']
];
for(const [s,expected] of both){
  const r=input(s);
  for(const lang of ['zh','en']){
    const name=namePreparedStructure(r,lang).name;
    assert.ok(name,s);
    if(lang==='zh')assert.equal(name,expected,s);
    for(let seed=1;seed<=8;seed++)
      assert.equal(namePreparedStructure({...r,input:permuteInput(r.input,seed)},lang).name,name,s);
    const p=await parse(name);
    assert(p.smiles&&!p.ambiguous,name);
    assert.equal(canonical(p.smiles),canonical(s),name);
  }
}
const extra=[
 ['3-氯-邻苯二甲酸氢-1-乙酯','CCOC(=O)c1cccc(Cl)c1C(=O)O'],
 ['邻苯二甲酸单甲酯','COC(=O)c1ccccc1C(=O)O'],
 ['丁二酸钠乙酯','CCOC(=O)CCC(=O)[O-].[Na+]'],
 ['2-甲基丁二酸氢-1-甲酯','COC(=O)C(C)CC(=O)O'],
 ['2-甲基丁二酸氢-4-甲酯','COC(=O)CC(C)C(=O)O'],
 ['环己基异氰化物','C1CCCCC1[N+]#[C-]'],
 ['苯甲酸苯甲酯','O=C(OCc1ccccc1)c1ccccc1'],
 ['(甲基过氧基)甲烷','COOC'],
 ['甲基硅三醇','C[Si](O)(O)O'],
 ['环十一碳炔','C1CCCCCCCC#CC1']
];
for(const [name,s] of extra)assert.equal(canonical((await parse(name)).smiles),canonical(s),name);
const invalid=['丙-1,3-二醇二草酸酯','丙-1,3-二醇二丁二酸酯','丁二酸甲酯','苯-1,2-二甲酸甲酯','2-甲基丁二酸氢甲酯','2-甲基丁二酸氢-2-甲酯','2-甲基丁二酸-1-乙-1-甲酯','丁-1,1,3-三甲酸-1,1-乙-3-甲酯','丁-1,1,3-三甲酸-1-二乙-3-甲酯','2-甲基丁二酸乙甲酯','2-甲基丁二酸-1-乙酯','丙-1,3-二醇三乙酸酯','吡啶-9-甲酰肼'];
for(const n of invalid)assert.equal((await parse(n)).smiles,'',n);
console.log({pairs:both.length,permutations:both.length*8*2,extra:extra.length,refused:invalid.length});
