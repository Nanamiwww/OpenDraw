import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,parseChemText,smilesToMol} from '../frontend/dist/js/io.js';
import {makeSdf,makeSvg,makeMol,makeCdxml,makeSmiles} from '../frontend/dist/js/exporter.js';
import {namingInputGroup,namingGroups} from '../frontend/dist/js/namer.js';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {arrangeEta5} from '../frontend/dist/js/eta5-display.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {callTool} from '../mcp/chemistry.mjs';
await createRuntime();
const parse=name=>readName(name,async f=>readFile(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const claim='OPENDRAW_MULTICENTRE';
function draw(mol) {const d=new Doc();addMolToDoc(d,mol);return d;}
function read(d) {
  const groups=namingGroups(d,[...d.atoms.keys()]);
  assert.equal(groups.length,1);
  return namingInputGroup(d,groups[0]);
}
function sample(s,eta='eta5') {
  const mol=smilesToMol(s);
  if(eta)mol.props=[[claim,eta]];
  const d=draw(mol);
  arrangeEta5(d,[...d.atoms.keys()]);return d;
}
const cp='[CH-]1C=CC=C1';
const metals=[['Fe','ferrocene','二茂铁'],['Ru','ruthenocene','二茂钌'],['Os','osmocene','二茂锇'],['Ni','nickelocene','二茂镍'],
  ['V','vanadocene','二茂钒'],['Cr','chromocene','二茂铬'],['Co','cobaltocene','二茂钴']];
const subs=[['C','methyl','甲基'],['CC','ethyl','乙基'],['CCC','propyl','丙基'],['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘'],
  ['CC(=O)','acetyl','乙酰基'],['CO','methoxy','甲氧基'],['c1ccccc1','phenyl','苯基']];
const cases=[];
for(const [el,en,zh] of metals) {
  const pair='.[%+2]'.replace('%',el);
  cases.push([cp+'.'+cp+pair,en,zh]);
  for(const [s,e,z] of subs){
    const r=s+'[C-]1C=CC=C1';
    cases.push([cp+'.'+r+pair,'1-'+e+en,'1-'+z+zh]);
    cases.push([r+'.'+r+pair,'1,1′-di'+e+en,'1,1′-二'+z+zh]);
  }
  cases.push(['OC(=O)[C-]1C=CC=C1.'+cp+pair,en+'carboxylic acid',zh+'甲酸']);
  cases.push(['[C-]1(C=CC=C1)CCC[C-]1C=CC=C1'+pair,'1,1′-propano'+en,'1,1′-丙桥'+zh]);
}
cases.push(['[C-]1(C(=O)O)C=CC=C1.[C-]1(C(=O)O)C=CC=C1.[Fe+2]','ferrocene-1,1′-dicarboxylic acid','二茂铁-1,1′-二甲酸']);
cases.push(['[C-]1(P(c2ccccc2)c2ccccc2)C=CC=C1.[C-]1(P(c2ccccc2)c2ccccc2)C=CC=C1.[Fe+2]',
  '1,1′-bis(diphenylphosphanyl)ferrocene','1,1′-二(二苯基亚膦基)二茂铁']);
for(const [s,en,zh] of cases){
  const doc=sample(s);
  const copies=[doc,Doc.fromJSON(doc.toJSON()),draw(parseChemText(makeSdf(doc)).mols[0])];
  for(const [key,name] of [['zh',zh],['en',en]]){
    const response=await parse(name);
    assert.ok(response.eta5&&!response.ambiguous&&response.smiles,name+' '+JSON.stringify(response));
    const inverse=sample(response.smiles);
    assert.equal(namePreparedStructure(read(inverse),key).name,name);
    for(const copy of copies) {
      const p=read(copy);
      assert.ok(p.input,p.reason);
      assert.equal(namePreparedStructure(p,key).name,name,s);
      const altered={...p,input:permuteInput(p.input,3267)};
      assert.equal(namePreparedStructure(altered,key).name,name);
      assert.equal((makeSvg(copy).match(/<circle/g)||[]).length,2);
    }
  }
}
const fc=cp+'.'+cp+'.[Fe+2]';
for(const [s,eta] of [[fc,null],[fc,'eta'],[fc,'mu'],[fc,'eta3'],[fc+'.O'],[cp+'.[Fe+]'],[fc.replace('Fe+2','Fe+3')],
  [fc.replace('Fe+2','Cu+2')],[fc.replace('[CH-]','[13CH-]')],[fc.replace('C=CC=C','C=CCC')]]){
  const d=sample(s,eta),p=read(d);
  assert(!p.input||!namePreparedStructure(p,'zh').ok,s);
  assert(!makeSvg(d).includes('<circle'),s);
}
for(const f of [makeMol,makeCdxml,makeSmiles])assert.throws(()=>f(sample(fc)));
const answer=(await callTool('opendraw_structure_from_name',{name:'二茂铁'})).structuredContent;
assert.equal(answer.mol,null);assert.equal(answer.smiles,null);assert.ok(answer.sdf.includes('eta5'));
const again=(await callTool('opendraw_name_structure',{structure:answer.sdf,format:'sdf'})).structuredContent;
assert.equal(again.names.zh,'二茂铁');
console.log(cases.length,'metallocenes with declaration, both languages, inverse, native and SDF, 10 boundaries, SVG and MCP passed.');
