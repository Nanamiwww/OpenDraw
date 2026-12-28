import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,parseDrawingText,sameStereoPartition} from '../frontend/dist/js/native-file.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {addMolToDoc} from '../frontend/dist/js/io.js';
import {sourceItems,originalBlock,projectionReview,projectionNotices} from '../frontend/dist/js/projection-review.js';
import {mappedDepictionIdentity} from '../frontend/dist/js/rdkit.js';
await createRuntime();
const header='SECRET_NAME\n  Test              3D\nSECRET_USER\n';
const v3=header+'  0  0  0     0  0            999 V3000\n'+
 ['BEGIN CTAB','COUNTS 3 2 0 0 0','BEGIN ATOM','1 O 0 0 0 0','2 H 1 0 -0.00001 0','3 H 0 1 0.345678901 0',
  'END ATOM','BEGIN BOND','1 1 1 2','2 1 1 3','END BOND','END CTAB'].map(v=>'M  V30 '+v).join('\n')+
 '\nM  END\n>  <DATA>\nSECRET_FIELD\n\n';
const count={read:0,plain:0,kept:0,identified:0,stereo:0,unknown:0,changed:0,same:0};
function check(text,fixture=false){
 const d=new Doc(),mol=parseMolfile(text);
 // Record properties on the drawing itself are deliberate, the source CTAB
 // must be free of all SD property content and identifying header strings.
 const original=text.replace(/\r/g,'').split('\n').slice(3).join('\n').split(/\nM  END */)[0];
 addMolToDoc(d,mol);
 const items=sourceItems(d);
 if(!fixture)count.read++;
 if(!mol.notes?.includes('3d')){
   assert.equal(items.length,0);count.plain++;return;
 }
 assert.equal(items.length,1);
 const source=originalBlock(items[0].item);
 assert(!source.includes('SECRET'));assert.equal(source.split('\n').slice(3).join('\n'),original+'\nM  END\n');
 const released=nativeText(d,Doc.fromJSON),raw=JSON.parse(released);
 assert(raw.requires.includes('source3d'));
 const reopened=Doc.fromJSON(parseDrawingText(released));const [{check:note,item}]=sourceItems(reopened);
 assert.equal(originalBlock(item),source);
 const full=reopened.extract({atoms:[...reopened.atoms.keys()]});
 assert(!JSON.stringify(full).includes('source3d'));assert(full.checks[0].items.some(x=>x.kind==='3d'));
 const partial=reopened.extract({atoms:[...reopened.atoms.keys()].slice(0,1)});
 assert(!JSON.stringify(partial).includes('source3d'));
 const report=projectionReview(reopened,note,item);
 if(fixture){
   assert.equal(report.state,'same');
   const ref=raw.drawing.checks[0].items.find(v=>v.source3d).source3d;
   ref.block=ref.block.replace('M  END','M  END\n>  <PRIVATE>\nvalue\n');
   assert.throws(()=>Doc.fromJSON(parseDrawingText(JSON.stringify(raw))));
   assert.equal(projectionReview(reopened,note,item,{atoms:new Set([1])}).state,'partial');
   reopened.atoms.delete(item.source3d.ids[0]);
   assert.equal(projectionReview(reopened,note,item).state,'changed');
   return;
 }
 count.kept++;count[report.state]++;
 const identity=mappedDepictionIdentity(source);if(identity)count.identified++;
 assert.equal(identity,mappedDepictionIdentity(text.split(/\nM  END */)[0]+'\nM  END\n'));
 if(report.state==='stereo')assert(report.changes.length);
}
check(v3,true);
{
 // Chiral flag 0 with a wedge describes a mixed group. This synthetic
 // projection has the same CIP as the input, even after changing that group.
 const block=header+[
   '  6  5  0  0  0  0  0  0  0  0999 V2000',
   '   -1.9485   -0.3750    1.0123 C   0  0  0  0  0  0  0  0  0  0  0  0',
   '   -0.6495    0.3750    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0',
   '   -0.6495    1.8750    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0',
   '    0.6495   -0.3750    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0',
   '    0.6495   -1.8750    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0',
   '    1.9485    0.3750    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0',
   '  2  1  1  1','  2  3  1  0','  2  4  1  0','  4  5  2  0','  4  6  1  0','M  END','',
 ].join('\n');
 const d=new Doc();addMolToDoc(d,parseMolfile(block));
 const initial=sourceItems(d)[0];initial.check.done=true;
 const original=originalBlock(initial.item);
 assert.equal(projectionReview(d,initial.check,initial.item).state,'same');
 assert.deepEqual(projectionNotices(d),[]);
 for(const sign of [-1,0,1]){
   assert(d.setStereoGroup([2],sign));
   const reopened=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
   const [{check,item}]=sourceItems(reopened),notices=projectionNotices(reopened);
   assert.equal(originalBlock(item),original);
   assert.equal(check.done,true);
   if(sign===1)assert.deepEqual(notices,[]);
   else{
     assert.equal(notices.length,1);assert.equal(notices[0].state,'stereo');
     assert.deepEqual(notices[0].changes,['混合 / 相对立体分组']);
   }
 }
 const atoms=(...ids)=>ids.map(mdlRelative=>({mdlRelative}));
 const before=atoms(2,2,-3,4);
 assert(sameStereoPartition(before,atoms(77,77,-33,13)));
 for(const changed of [atoms(2,5,-3,4),atoms(2,2,-3,2),atoms(2,2,3,4),atoms(2,2,-3)])
   assert(!sameStereoPartition(before,changed));
}
if(process.env.OPENDRAW_TEST_3D){
 const root=process.env.OPENDRAW_TEST_3D;
 for(const file of fs.readdirSync(root,{recursive:true}).filter(s=>/(?:cdk2|cmet_ligands|egfr|first_200\.props)\.sdf$/.test(s))){
   for(const rec of fs.readFileSync(path.join(root,file),'utf8').split(/\$\$\$\$[ \t]*\r?\n/))if(rec.trim())check(rec);
 }
 assert.equal(count.read,636);assert.equal(count.kept,436);assert.equal(count.plain,200);assert(count.stereo>=100);
}
console.log(JSON.stringify(count));
