// CCS 2017 §§7.3.2.5 and 7.5, Blue Book P-93.1.2.2.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {namingGroups,namingInputGroup} from '../frontend/dist/js/namer.js';
import {makeMol} from '../frontend/dist/js/exporter.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {cxSmiles} from '../frontend/dist/js/cxsmiles.js';
import {readName} from '../frontend/dist/js/opsin.js';
const rt=await createRuntime();
const read=s=>readName(s,async f=>readFile(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
function docOf(m){const d=new Doc();addMolToDoc(d,m,{});return d;}
const test=[
  ['(1S*,3R*)-1-溴-3-氯代环己烷','rel-(1R,3S)-1-溴-3-氯环己烷',2],
  ['(1R*,3S*)-1-溴-3-氯代环己烷','rel-(1R,3S)-1-溴-3-氯环己烷',2],
  ['rel-(1S,3S,5S)-1-溴-3-氯-5-硝基环己烷','rel-(1R,3R,5R)-1-溴-3-氯-5-硝基环己烷',3],
  ['(1R,3S)-1-溴-3-氯环己烷','(1R,3S)-1-溴-3-氯环己烷',0],
  ['顺-1,2-二氯环戊烷','cis-1,2-二氯环戊烷',2],
  ['反-1,2-二氯环戊烷','rel-(1R,2R)-1,2-二氯环戊烷',2],
  ['trans-1,4-dichlorocyclohexane','trans-1,4-二氯环己烷',2],
  ['cis-1,4-dichlorocyclohexane','cis-1,4-二氯环己烷',2],
  ['cis-1,3-dimethylcyclohexane','cis-1,3-二甲基环己烷',2],
  ['cis-1-bromo-3-chlorocyclohexane','rel-(1R,3S)-1-溴-3-氯环己烷',2],
  ['trans-2-氯环己-1-醇','rel-(1R,2R)-2-氯环己-1-醇',2],
  ['rel-(1R,2R)-1,2-二氯环戊烷-1-甲酸','rel-(1R,2R)-1,2-二氯环戊烷-1-甲酸',2],
  ['rel-(2E,4R,5S)-4,5-二氯己-2-烯','rel-(2E,4R,5S)-4,5-二氯己-2-烯',2],
  ['rel-(2Z,4S,5R)-4,5-二氯己-2-烯','rel-(2Z,4R,5S)-4,5-二氯己-2-烯',2],
  ['(2R,3R*,4S*)-2-溴-3-氯-4-氟己烷','(2R,3R*,4S*)-2-溴-3-氯-4-氟己烷',2],
  ['(2S,3S*,4R*)-2-溴-3-氯-4-氟己烷','(2S,3R*,4S*)-2-溴-3-氯-4-氟己烷',2],
  ['trans-but-2-ene','(E)-丁-2-烯',0],
  ['cis-but-2-ene','(Z)-丁-2-烯',0],
];
let checks=0;
for(const [text,expected,count] of test){
  const {smiles,ambiguous}=await read(text);
  assert.ok(smiles&&!ambiguous,text);
  const d=docOf(smilesToMol(smiles)),ids=[...d.atoms.keys()];
  const cx=cxSmiles(d,ids);
  const v3=makeMol(d,null,{version:'V3000'});
  for(const doc of [d,Doc.fromJSON(d.toJSON()),docOf(parseMolfile(v3)),docOf(smilesToMol(cx))]){
    const atoms=[...doc.atoms.keys()];
    assert.equal([...doc.atoms.values()].filter(a=>a.mdlRelative<0).length,count,text);
    const r=namingInputGroup(doc,namingGroups(doc,atoms)[0]);
    assert.ok(r.input,text+': '+r.reason);
    for(const input of [r.input,permuteInput(r.input,1203)]){
      const zh=rt.nameStructure(input,'zh'),en=rt.nameStructure(input,'en');
      assert.equal(zh.name,expected,text+' '+zh.reason);
      assert.ok(en.name,text+' '+en.reason);
      if(doc===d&&input===r.input)for(const full of [zh.name,en.name]){
        const parsed=await read(full);
        assert.ok(parsed.smiles&&!parsed.ambiguous,full);
        const back=docOf(smilesToMol(parsed.smiles));
        assert.equal(cxSmiles(back,[...back.atoms.keys()]),cx,full);
      }
      checks+=2;
    }
  }
}
for(const s of ['rac-(1R,3S)-1-溴-3-氯环己烷','rac-(R)-2-羟基丙酸']){
  const a=await read(s);assert.match(a.smiles,/\|&1:/);assert.ok(!rt.input(a.smiles).input);
}
for(const s of ['(1R,3S*)-1-溴-3-氯环己烷','(1R*,3S)-1-溴-3-氯环己烷'])assert.ok(!(await read(s)).smiles);
console.log({stereo:test.length,checks,negatives:4});
