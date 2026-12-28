import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import{createRequire}from'node:module';import{fileURLToPath}from'node:url';
import{Doc}from'../../frontend/dist/js/model.js';
import*as IO from'../../frontend/dist/js/io.js';
import*as R from'../../frontend/dist/js/rdkit.js';
import{parseMolfile}from'../../frontend/dist/js/molfile.js';
import{cleanDocument,cleanupGroups}from'../../frontend/dist/js/cleanup.js';
import{depictionQuality}from'../../frontend/dist/js/depiction.js';
import{buildScene}from'../../frontend/dist/js/render.js';
import{atomsBox}from'../../frontend/dist/js/arrange.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),lib=path.join(root,'frontend/dist/lib');
const RD=await createRequire(import.meta.url)(path.join(lib,'RDKit_minimal.js'))({locateFile:()=>path.join(lib,'RDKit_minimal.wasm')});R.setRDKit(RD);
const results=[];function test(name,fn){try{results.push({name,pass:true,detail:fn()});}catch(e){results.push({name,pass:false,error:e.stack});}}
const mb=d=>IO.docToMolfile(d,null,{expand:false}).molblock;
const identity=d=>R.depictionIdentity(mb(d))||R.depictionIdentity(mb(d),true);
const chem=d=>({atoms:[...d.atoms.values()].map(({x,y,...a})=>a),bonds:[...d.bonds.values()].map(({stereo,a,b,...e})=>({...e,ends:[a,b].sort((a,b)=>a-b)})),texts:d.toJSON().texts,records:d.toJSON().records,checks:d.toJSON().checks});
const make=s=>{const d=new Doc();IO.addMolToDoc(d,IO.smilesToMol(s),{});return d;};
const distort=d=>{for(const a of d.atoms.values()){a.x*=1.7;a.y*=.64;}d.touch();};
const compounds=[
['sodium-spiro','O=C1OC2(c3ccc([O-])cc3Oc3cc(O)ccc32)c2ccccc21.[Na+]'],
['potassium-spiro','O=C1OC2(c3ccc([O-])cc3Oc3cc([O-])ccc32)c2ccccc21.[K+].[K+]'],
['lactic-R','C[C@H](O)C(=O)O'],['lactic-S','C[C@@H](O)C(=O)O'],['explicit-H-stereo','[H][C@](F)(Cl)Br'],
['isotope-H-stereo','[2H][C@](F)(Cl)Br'],['isotope-O','C(=[18O])O'],['radical','[CH2]C'],
['unknown-double','CC=CC'],['trans','C/C=C/C'],['cis','C/C=C\\C'],['conjugated-macrocycle','C1=CC=CC=CC=CC=CC=C1'],
['isolated-ring-double','C1=CCCCCCC1'],['benzene','c1ccccc1'],['fused-aromatic','c1ccc2ccccc2c1'],
['bridged','C1CC2CCC1C2'],['cage','C1C2CC3CC1CC(C2)C3'],['spiro','C1CCC2(CC1)CCCC2'],
['macrocycle','C1CCCCCCCCCCCCCCC1'],['tetrazole','c1nnn[nH]1'],['zwitterion','[NH3+]CC(=O)[O-]'],
['acetate-sodium','CC(=O)[O-].[Na+]'],['quaternary','C[N+](C)(C)C.[Cl-]'],['phosphate-calcium','COP(=O)([O-])OC.COP(=O)([O-])OC.[Ca+2]'],
['borate','C[B-](C)(C)C.[Na+]'],['disconnected-isotopes','[13CH4].[2H]O[2H]'],['branched','CC(C)(CC)C(CC)CCC'],
['long-chain','C'.repeat(120)]
];
for(const[name,s]of compounds)test(name,()=>{
 const d=make(s);distort(d);const before=identity(d), props=JSON.stringify(chem(d)),q0=depictionQuality(parseMolfile(mb(d)));assert(before);
 const r=cleanDocument(d,d.fragments());assert.equal(r.failed.length,0,JSON.stringify(r));assert.equal(identity(d),before);assert.equal(JSON.stringify(chem(d)),props);
 const q1=depictionQuality(parseMolfile(mb(d)));assert(q1<=q0+.05);const snap=JSON.stringify(d.toJSON()),r2=cleanDocument(d,d.fragments());assert.equal(r2.changed,0,'second cleanup changed again: '+JSON.stringify(r2));assert.equal(JSON.stringify(d.toJSON()),snap);
 return{...r,qualityBefore:q0,qualityAfter:q1};
});
// Exercise the original compressed drawing even when SMILES import already
// corrects its geometry before committing it to the canvas.
test('screenshot-spiro-algorithm-fix',()=>{
 const s=compounds[0][1],d=new Doc();
 IO.addMolToDoc(d,parseMolfile(R.smilesToMolblock(s),{smilesDepiction:true}));
 const q0=depictionQuality(parseMolfile(mb(d)));const r=cleanDocument(d,d.fragments()),m=parseMolfile(mb(d)),q1=depictionQuality(m);assert.equal(r.changed,1);assert(r.methods.includes('CoordGen'));assert(q1<q0);const lengths=m.bonds.map(b=>Math.hypot(m.atoms[b.a].x-m.atoms[b.b].x,m.atoms[b.a].y-m.atoms[b.b].y));assert(Math.max(...lengths)/Math.min(...lengths)<1.02,'the original compressed benzene must have uniform bond lengths');const fresh=make(s);
 assert.equal(identity(fresh),identity(d));
 assert(depictionQuality(parseMolfile(mb(fresh)))<=q1+.001);
 assert.equal(cleanDocument(fresh,fresh.fragments()).changed,0);
 return{...r,q0,q1,bondLengthRatio:Math.max(...lengths)/Math.min(...lengths)};});
test('salt-label-gap',()=>{const d=make(compounds[0][1]);cleanDocument(d,d.fragments());const scene=buildScene(d),boxes=d.fragments().map(f=>atomsBox(d,scene,f));for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert(a.x2+3<b.x1||b.x2+3<a.x1||a.y2+3<b.y1||b.y2+3<a.y1);}return boxes;});
test('unrelated-selection-protected',()=>{const d=make('CCCC.CC'),fr=d.fragments();for(const a of d.atoms.values())delete a.rec;distort(d);const untouched=JSON.stringify(fr[1].map(id=>d.atoms.get(id)));const r=cleanDocument(d,[fr[0]]);assert.equal(JSON.stringify(fr[1].map(id=>d.atoms.get(id))),untouched);assert.equal(cleanupGroups(d,[fr[0]]).length,1);return r;});
test('salt-selection-joins-record',()=>{const d=make(compounds[0][1]);assert.equal(cleanupGroups(d,[d.fragments()[0]])[0].length,d.atoms.size);});
test('abbreviations-and-user-metadata',()=>{const d=make('CCO');const a=[...d.atoms.values()].at(-1);IO.applyLabel(d,a,'Boc');d.addText(0,60,'手写名称');const rec=d.addRecord('原记录',[['CAS','original']]);for(const a of d.atoms.values())a.rec=rec.id;distort(d);const before=JSON.stringify(chem(d)),r=cleanDocument(d,d.fragments());assert.equal(r.failed.length,0,JSON.stringify(r));assert.equal(JSON.stringify(chem(d)),before);return r;});
test('invalid-valence-layout-without-repairing-chemistry',()=>{const d=new Doc(),c=d.addAtom(0,0,{el:'C'});for(let i=0;i<5;i++){const a=d.addAtom(i+1,i*i,{el:'F'});d.addBond(c.id,a.id,{order:1});}const before=JSON.stringify(chem(d)),r=cleanDocument(d,d.fragments());assert.equal(r.failed.length,0,JSON.stringify(r));assert.equal(r.changed,1);assert.equal(JSON.stringify(chem(d)),before);return r;});
test('unconnected-atoms-and-empty',()=>{const d=new Doc();assert.equal(cleanDocument(d,[]).changed,0);d.addAtom(0,0,{el:'Na',charge:1});const r=cleanDocument(d,d.fragments());assert.equal(r.single,1);assert.equal(r.changed,0);});
test('large-structure-preserved',()=>{const d=new Doc();let last;for(let i=0;i<450;i++){const a=d.addAtom(i,0,{el:'C'});if(last)d.addBond(last,a.id,{order:1});last=a.id;}const before=JSON.stringify(d.toJSON()),r=cleanDocument(d,d.fragments());assert.equal(r.failed.length,1);assert.match(r.failed[0].reason,/结构过大/);assert.equal(JSON.stringify(d.toJSON()),before);});
const output={scope:'Real bundled RDKit with product cleanup; synthetic graphs, no native UI or Office',tests:results,counts:{pass:results.filter(x=>x.pass).length,fail:results.filter(x=>!x.pass).length}};
const out=process.argv[process.argv.indexOf('--out')+1];if(process.argv.includes('--out'))fs.writeFileSync(out,JSON.stringify(output,null,2),{flag:'wx'});console.log(JSON.stringify(output));if(output.counts.fail)process.exitCode=1;
