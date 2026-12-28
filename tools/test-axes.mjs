// CCS 2017 p.288 and p.289. Read the drawing and field in both directions
// for each enantiomer. Never count a plain connectivity round trip as stereo.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {officeData,officeWriteText} from '../frontend/dist/js/office-copy.js';
import {nativeText,parseDrawingText,legacyDrawing} from '../frontend/dist/js/native-file.js';
import {smilesToMol,addMolToDoc,parseChemText,identifiers} from '../frontend/dist/js/io.js';
import {makeMol,makeSdf,makeSmiles,makeCdxml,makeSvg} from '../frontend/dist/js/exporter.js';
import {namingInputGroup,namingGroups} from '../frontend/dist/js/namer.js';
import {stereoTarget} from '../frontend/dist/js/naming.js';
import {stereoPair,codeText} from '../frontend/dist/js/stereo-axes.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {drawingAxes} from '../frontend/dist/js/axis-paint.js';
import {analyze} from '../frontend/dist/js/chem.js';

const rt=await createRuntime(),read=async file=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
const structures=[
 ['CC=C=CC','Ra','戊-2,3-二烯'],
 ['CCC=C=C(C)CC','Ra','3-甲基庚-3,4-二烯'],
 ['FC(Cl)=C=C(Br)I','Ra','1-溴-3-氯-3-氟-1-碘丙-1,2-二烯'],
 ['Oc1ccc2ccccc2c1-c1c(O)ccc2ccccc12','Ra','1,1′-联萘-2,2′-二酚'],
 ['O=C(O)c1cccc(Br)c1-c1c(Br)cccc1C(=O)O','Ra','6,6′-二溴[1,1′-联苯]-2,2′-二甲酸'],
 ['Brc1cc2ccc1CCc1ccc(cc1)CC2','Rp','1²-溴-1,4(1,4)-二苯杂环六蕃'],
 ['COc1cc2ccc1CCc1ccc(cc1)CC2','Rp','1²-甲氧基-1,4(1,4)-二苯杂环六蕃'],
 ['Nc1cc2ccc1CCc1ccc(cc1)CC2','Rp','1,4(1,4)-二苯杂环六蕃-1²-胺'],
 ['c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12','P','六螺旋烃'],
 ['Brc1ccc2ccc3ccc4ccc5ccc6ccccc6c5c4c3c2c1','P','2-溴六螺旋烃']
];
const docOf=m=>{const d=new Doc();addMolToDoc(d,m);return d;};
const prepared=d=>namingInputGroup(d,namingGroups(d,[...d.atoms.keys()])[0]);
let tests=0,inverse=0,trials=0;
for(const [s,code0,zh] of structures){
  for(const code of [code0,code0==='P'?'M':'S'+code0[1]]){
    const d=docOf({...smilesToMol(s),props:[stereoPair(code)]});
    const {input}=prepared(d),prefix='('+codeText(code)+')-';
    assert.ok(stereoTarget(input),s);
    const expected=[prefix+zh,rt.nameStructure(input,'en').name];
    assert.ok(expected[1]?.startsWith(prefix),s);
    for(const [i,name] of expected.entries()){
      const answer=await readName(name,read);
      assert.equal(answer.axis,code,name);
      assert.equal(rt.canonical(answer.smiles),rt.canonical(s),name);inverse++;
      for(let n=1;n<=20;n++){
        const out=rt.nameStructure(permuteInput(input,n*517),['zh','en'][i]);
        assert.equal(out.name,name,s+' '+out.reason);trials++;
      }
    }
    for(const fn of [makeSmiles,makeMol,makeCdxml])assert.throws(()=>fn(d),/构型|声明/);
    const copy=new Doc();copy.insertFragment(d.extract({atoms:[...d.atoms.keys()]}));
    const payload=officeData(d,d.extract({atoms:[...d.atoms.keys()]}),{records:false,table:false});
    const embedded=Doc.fromJSON(parseDrawingText(payload.doc));
    const clones=[d,copy,Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON))),embedded,
      Doc.fromJSON(parseDrawingText(officeWriteText(embedded)))];
    if(!code.endsWith('a')){
      assert.throws(()=>legacyDrawing(d.toJSON()),/手性/);
      assert.ok(JSON.parse(payload.doc).requires.includes('stereochemistry'));
    }
    for(const version of ['V2000','V3000']){
      const sdf=makeSdf(d,null,{version});assert.ok(sdf.includes(version)&&sdf.includes(stereoPair(code)[0]));
      clones.push(docOf(parseChemText(sdf).mols[0]));
    }
    for(const t of clones){
      assert.equal(rt.nameStructure(prepared(t).input,'zh').name,expected[0]);
      const sc=buildScene(t);
      assert.equal(sc.items.find(i=>i.axis)?.axis,code);
      assert.equal(sc.items.filter(i=>i.axis).map(i=>i.s).join(''),'('+code+')');
      const svg=makeSvg(t);
      assert.ok(svg.includes('('+code[0]),s);
      assert.equal(identifiers(t,[...t.atoms.keys()]).smiles,null);
      if(code.endsWith('p')){
        const near=()=>[...drawingAxes(t,analyze(t)).weights.keys()].sort().join(',');
        const ids=near();
        assert.equal(ids.split(',').length,6);
        for(const a of t.atoms.values())a.x=-a.x;
        t.touchGeometry();assert.notEqual(near(),ids);assert.equal(rt.nameStructure(prepared(t).input,'zh').name,expected[0]);
      }
      tests++;
    }
  }
}
for(const s of ['C=C=C','CC(C)=C=CC','CC=C=C=C=CC','c1ccccc1-c1ccccc1','Cc1ccccc1-c1ccccc1C',
 'Oc1cccc(O)c1-c1c(O)cccc1O','c1cc2ccc1CCc1ccc(cc1)CC2','Brc1cc2ccc1CCc1ccc(cc1Br)CC2','c1ccc2cc3cc4cc5cc6ccccc6cc5cc4cc3cc2c1']){
   const result=rt.input(s);
   assert.ok(result.input,s);assert.equal(stereoTarget(result.input),null,s);
}
for(const name of ['(Ra)-丙二烯','(Sa)-甲苯','(M)-萘','(Sp)-2-溴苯','(Sp)-[2.2]对环芳烷','(P)-戊-2,3-二烯','(Rp)-六螺旋烃'])
  assert.ok(!(await readName(name,read)).smiles,name);
for(const [name,code] of [['(Rₚ)-1²-溴-1,4(1,4)-二苯杂环己蕃','Rp'],['(Sp)-4-溴[2.2]对环芳烷','Sp'],['(Sa)-6,6′-二溴联苯-2,2′-二甲酸','Sa'],['(Sa)-戊-2,3-二烯','Sa']])
  assert.equal((await readName(name,read)).axis,code,name);
console.log({graphs:structures.length,stereoCases:2*structures.length,tests,inverse,trials,negative:16,aliases:4});
