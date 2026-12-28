// Round trip a connected host, several ions, nonintegral solvent ratios
// and 2–4 neutral components through record identity and SDF, both ways.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {readName} from '../frontend/dist/js/opsin.js';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {namingGroups,namingInputGroup} from '../frontend/dist/js/namer.js';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {parseSolvate,crystalRatio} from '../frontend/dist/js/solvate.js';
const rt=await createRuntime(),bytes=async file=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
const co='OPENDRAW_COCRYSTAL',sol='OPENDRAW_SOLVATE',issues=[],unique=new Set();
let count=0,attempts=0;
function names(doc){
  const g=namingGroups(doc,[...doc.atoms.keys()]);
  assert.equal(g.length,1);
  const p=namingInputGroup(doc,g[0]);
  return ['zh','en'].map(l=>{const v=namePreparedStructure(p,l);return v.name||'!'+v.reason;});
}
function from(mol){
  const doc=new Doc();addMolToDoc(doc,mol);return doc;
}
function input(s,field){
  const mol=smilesToMol(s);
  assert(mol,s);mol.name='sample';mol.props=field?[field]:[];
  return from(mol);
}
async function check(s,field,z){
  const doc=input(s,field);
  const terms=names(doc);
  if(terms.some(x=>x.startsWith('!'))){issues.push(['naming',s,field,terms]);return;}
  if(z)assert.equal(terms[0],z);
  const canon=rt.canonical(s);
  unique.add(canon);count++;
  for(const name of terms){
    const answer=await readName(name,bytes);
    attempts++;
    if(!answer.smiles||answer.ambiguous||field&&answer.formulaField?.[0]!==field[0]||rt.canonical(answer.smiles)!==canon){
      issues.push([s,name,answer.formulaField||'',answer.smiles]);continue;
    }
    const back=input(answer.smiles,answer.formulaField);
    assert.deepEqual(names(Doc.fromJSON(back.toJSON())),terms);
    assert.deepEqual(names(from(parseMolfile(makeSdf(back)))),terms);
  }
}
for(const [code,s] of Object.entries({water:'O',h218o:'[18OH2]',d2o:'[2H]O[2H]',methanol:'OC',ethanol:'OCC',acetone:'CC(=O)C',
  thf:'O1CCCC1',acetonitrile:'CC#N',dmf:'O=CN(C)C',dmso:'O=S(C)C',etoac:'CC(=O)OCC',ipa:'CC(O)C',toluene:'Cc1ccccc1',
  dcm:'ClCCl',hexane:'CCCCCC',dioxane:'C1COCCO1',diethylether:'CCOCC'})){
  for(const [a,b,n] of [[1,1,1],[1,2,2],[2,1,0.5],[2,3,1.5]]){
    const structure=[...Array(a).fill('OC(=O)c1ccccc1'),...Array(b).fill(s)].join('.');
    await check(structure,[sol,code+' '+n]);
  }
}
await check('CC(=O)[O-].[Na+].O.CCO',[sol,'ethanol 1; water 1'],'乙酸钠·乙醇·水(1/1/1)');
await check('CC.CC.O.CCO.CCO.CCO.CO',[sol,'ethanol 1.5; water 1/2; methanol 0.5']);
const acid=['CC(=O)O','O=C(O)c1ccccc1','CCCCCC','CCC'];
for(const counts of [[1,1],[1,2],[2,3],[1,2,1],[3,2,1],[1,2,1,1]]){
  const s=counts.flatMap((x,i)=>Array(x).fill(acid[i])).join('.');
  const inputRatio=counts.map(n=>n/2).join(':');
  await check(s,[co,inputRatio]);
}
for(const anion of ['[Cl-].[Cl-]','[Cl-].[Br-]','[O-]S(=O)(=O)[O-]','[O-]P(=O)(O)[O-]',
  'O=C([O-])C(=O)[O-]','O=C([O-])CCC(=O)[O-]','O=C([O-])C(O)C(O)C(=O)[O-]']){
  for(const cat of ['[K+].[Na+]','[Li+].[Na+]','[K+].[Li+]'])await check(cat+'.'+anion);
}
await check('[K+].[Mg+2].[Cl-].[Cl-].[Cl-]');
const alum='[K+].[Al+3].[O-]S(=O)(=O)[O-].[O-]S(=O)(=O)[O-]';
await check(alum,null,'硫酸铝钾');
await check(alum+'.O'.repeat(12),[sol,'water 12'],'硫酸铝钾十二水合物');
for(const [q,v] of [['0.5000','1/2'],['0.0625','1/16'],['1.25','5/4'],['0.2','1/5']])assert.deepEqual(parseSolvate('dmso '+q),parseSolvate('dmso '+v));
for(const bad of ['water 0.3333','water 01','water 0.5/2','water 2/4','water 0','water 1.2e1','water 0.00001','water 3/2;water 1/2'])assert.equal(parseSolvate(bad),null,bad);
for(const bad of ['0:1','1:0.3333','1:5:11','1:1:2:3:4','1/2:3','3.0:'])assert(!crystalRatio(bad),bad);
const fine=await readName('乙酸·苯甲酸共晶(1:1.5)',bytes);
assert.deepEqual(fine.formulaField,[co,'2/3']);
for(const bad of ['乙酸·乙酸共晶(1/2)','乙酸·乙酸钠共晶(1/1)','乙酸钠·乙醇·水(1/1/0)','乙酸·乙醇溶剂合物(99/1)','乙酸·乙醇溶剂合物(10/20)'])
  assert(!(await readName(bad,bytes)).smiles,bad);
console.log({count,unique:unique.size,attempts,issues:issues.length});
for(const row of issues)console.log(JSON.stringify(row));
assert.equal(issues.length,0);
