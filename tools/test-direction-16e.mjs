// Chemistry, history-independent planning and lossless field updates.
// Pointer, keyboard, inspector and file tests live in test-direction-16e-ui.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {buildScene} from '../frontend/dist/js/render.js';
import * as io from '../frontend/dist/js/io.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {orientationPlan,rotateDrawing} from '../frontend/dist/js/drawing-orientation.js';
import {batchSource,planConditions} from '../frontend/dist/js/condition-batch.js';
import {readParts} from '../frontend/dist/js/condition-parts.js';
import {applyConditions} from '../frontend/dist/js/condition-format.js';
import {stereoSignature} from '../frontend/dist/js/stereo-signature.js';
await createRuntime();
const read=t=>Doc.fromJSON(parseDrawingText(t));
const example=name=>read(fs.readFileSync(new URL('../examples/'+name+'.chemdoc',import.meta.url),'utf8'));
const reopen=d=>read(nativeText(d,Doc.fromJSON));
const sel=(atoms=[],bonds=[])=>({atoms:new Set(atoms),bonds:new Set(bonds),arrows:new Set(),graphics:new Set(),texts:new Set()});
const identify=d=>{
  const {smiles,inchi,rdkitOk}=io.identifiers(d);assert(rdkitOk&&smiles);
  return [smiles,inchi,stereoSignature(d,[...d.bonds.values()])];
};
const coord=(d,ids)=>ids.map(i=>d.atoms.get(i));
const length=(d,a,b)=>{const [p,q]=coord(d,[a,b]);return Math.hypot(p.x-q.x,p.y-q.y);};
const vector=(d,[a,b])=>{const [p,q]=coord(d,[a,b]);return [q.x-p.x,q.y-p.y];};
const close=(x,y,eps=1e-7)=>assert(Math.abs(x-y)<eps,'Expected '+x+' near '+y);
const aligned=(d,ids,deg)=>{const [x,y]=vector(d,ids),r=deg*Math.PI/180;close(y*Math.cos(r)-x*Math.sin(r),0);};
function unchangedChemistry(d,initial){
  assert.deepEqual(identify(d),identify(initial));
  assert.deepEqual([...d.bonds.values()],[...initial.bonds.values()]);
  for(const b of d.bonds.values())close(length(d,b.a,b.b),length(initial,b.a,b.b));
}
for(const file of ['perspective-before','perspective-after']){
  const d=example(file),before=d.clone(),plan=orientationPlan(d,sel([5,13],[14]));
  assert(plan.axis);
  assert(rotateDrawing(d,plan,'axis',0));aligned(d,[5,13],0);
  unchangedChemistry(d,before);
  const version=d.version;
  assert.equal(rotateDrawing(d,plan,'axis',180),false);assert.equal(d.version,version);
  const name=d.texts.get(17);
  assert.deepEqual(name.gen,before.texts.get(17).gen);
  assert.equal(name.text,before.texts.get(17).text);assert(!name.rotation);
  const data=reopen(d);assert.deepEqual(identify(data),identify(before));aligned(data,[5,13],0);
  const pair=orientationPlan(data,sel([2,5]));
  assert(pair.axis);assert(rotateDrawing(data,pair,'axis',37.5));aligned(data,[2,5],37.5);
  unchangedChemistry(data,before);
  assert.equal(orientationPlan(d,sel([1,2,3],[7,8])),null);
  const mixed=sel([],[14]);mixed.arrows.add(998);assert.equal(orientationPlan(d,mixed),null);
  const whole=orientationPlan(d,sel([...d.atoms.keys()],[...d.bonds.keys()]));
  assert(!whole.axis);assert(rotateDrawing(d,whole,'turn',-21));unchangedChemistry(d,before);
  assert.throws(()=>rotateDrawing(d,whole,'turn',NaN));
  assert.throws(()=>rotateDrawing(d,whole,'axis',10));
  assert.throws(()=>rotateDrawing(d,whole,'turn',361));
}
{
  const d=example('aspirin'),b=[...d.bonds.values()][0],ids=[b.a,b.b],s=sel([], [b.id]);
  const q=d.atoms.get(b.a),p={x:q.x,y:q.y};
  d.editRules={pins:[b.a]};
  const plan=orientationPlan(d,s);
  assert(rotateDrawing(d,plan,'axis',25.5));aligned(d,ids,25.5);close(p.x,q.x);close(p.y,q.y);
  d.editRules.pins.push(b.b);
  assert.throws(()=>rotateDrawing(d,plan,'axis',90),/锁定/);aligned(d,ids,25.5);
  d.editRules=null;
  // A perpendicular tie must be independent of which endpoint came first.
  const t=d.clone(),u=d.clone();
  [u.bonds.get(b.id).a,u.bonds.get(b.id).b]=[b.b,b.a];
  for(const w of [t,u])rotateDrawing(w,orientationPlan(w,s),'axis',115.5);
  for(const [i,a] of t.atoms){close(a.x,u.atoms.get(i).x);close(a.y,u.atoms.get(i).y);}
}
{
  // The right arm here starts at the displayed O, well to the right of
  // the stored C. Measure the actual endpoints on the paper. The spelling
  // stays horizontal and a pinned terminal atom may not drift.
  const d=new Doc(),n=d.style.bondLength;
  const a=d.addAtom(-n,0),b=d.addAtom(0,0,{label:'CH2CH2O',nick:{
    atoms:[['C',0,0,1,0],['C',0,0,1.5,.866],['O',0,0,2.5,.866]],
    bonds:[[0,1,1],[1,2,1]],left:'OH2CH2C',links:[0,2]}}),c=d.addAtom(3*n,0);
  const left=d.addBond(a.id,b.id),right=d.addBond(b.id,c.id,{ends:[[b.id,2,0]]});
  const chemistry=identify(d),pos={x:c.x,y:c.y};assert.equal(chemistry[0],'CCCOC');
  const arm=(doc,id)=>{const g=buildScene(doc).bondGeom.get(id);assert(g?.main);
    return [g.b.x-g.a.x,g.b.y-g.a.y];};
  const refs=[left.id,right.id],before=refs.map(id=>Math.hypot(...arm(d,id)));
  d.editRules={pins:[c.id]};
  const plan=orientationPlan(d,sel([],[right.id]));
  for(const deg of [30,45,90,-34,0]){
    assert(rotateDrawing(d,plan,'axis',deg));
    close(c.x,pos.x);close(c.y,pos.y);
    for(const [i,id] of refs.entries()){
      const [x,y]=arm(d,id),q=deg*Math.PI/180;
      close(y*Math.cos(q)-x*Math.sin(q),0);close(Math.hypot(x,y),before[i]);
    }
    assert.deepEqual(identify(reopen(d)),chemistry);
    const v=d.version;
    assert.equal(rotateDrawing(d,plan,'axis',deg+180),false);assert.equal(v,d.version);
  }
}
for(const smi of ['F/C=C/F','F/C=C\\F','C[C@@H](O)C(=O)O']){
  const d=new Doc();io.addMolToDoc(d,io.smilesToMol(smi));
  const b=[...d.bonds.values()].find(b=>b.order===2||b.stereo);
  const p=orientationPlan(d,sel([],[b.id])),before=d.clone();
  assert(rotateDrawing(d,p,'axis',17.5));aligned(d,[b.a,b.b],17.5);unchangedChemistry(d,before);
  assert.deepEqual(identify(reopen(d)),identify(before));
}
{
  // A later selected bond follows the first, without disturbing a third group.
  const d=example('stepwise'),[a,b,c]=d.fragments().filter(x=>x.length>1);
  const anchor=ids=>d.bondsWithin(new Set(ids))[0].id;
  const refs=[anchor(c),anchor(a)];
  rotateDrawing(d,orientationPlan(d,sel([],[anchor(a)])),'turn',31);
  const plan=orientationPlan(d,sel([],refs));
  assert(plan.axis);const before=d.clone();
  const first=vector(d,plan.fragments[0].refs);
  assert(rotateDrawing(d,plan,'parallel'));
  const other=vector(d,plan.fragments[1].refs);
  close(first[0]*other[1]-first[1]*other[0],0);
  assert.deepEqual(coord(d,[...b,...c]),coord(before,[...b,...c]));
  unchangedChemistry(d,before);
}
{
  const d=example('linked-yield'),base=d.texts.get(29),before=structuredClone(d.yieldLinks);
  const first=d.arrows.get(27),second=d.addArrow(220,0,300,0);
  const old=d.addText(0,0,'AgNO3',{arrowAnchor:{id:second.id,side:'above'},runs:[{start:0,end:5,color:'#772222'}]});
  base.runs=[{start:0,end:5,bold:true},{start:base.text.indexOf('85.1%'),end:base.text.length,italic:true}];
  const entries=()=>batchSource(d,[first,second]);
  const current=entries(),p=planConditions(d,current,{temperature:'30',time:'4',yield:'90',solvent:'EtOH',catalyst:'HCl',note:'abc'});
  assert.equal(p.length,2);applyConditions(d,p);
  assert.deepEqual(readParts(base),{solvent:'EtOH',temperature:'60 °C',time:'2 h',yield:'85.1%'});
  assert.equal(base.text.slice(base.runs[0].start,base.runs[0].end),'60 °C');
  assert.equal(base.text.slice(base.runs[1].start,base.runs[1].end),'85.1%');
  assert.equal(old.text,'HCl\nAgNO3');assert.equal(old.text.slice(old.runs[0].start,old.runs[0].end),'AgNO3');
  assert.equal(readParts(d.texts.get(28)).catalyst,'H2SO4');
  assert.equal(planConditions(d,entries(),{time:'2',temperature:'18'}).length,0);
  const q=planConditions(d,entries(),{time:'6',solvent:'MeCN'},false,false);applyConditions(d,q);
  assert.deepEqual(readParts(base),{solvent:'MeCN',temperature:'60 °C',time:'6 h',yield:'85.1%'});
  assert.deepEqual(base.runs.map(x=>base.text.slice(x.start,x.end)),['60 °C','85.1%']);
  assert.deepEqual(reopen(d).yieldLinks,before);
  assert.deepEqual(reopen(d).texts.get(29).runs,base.runs);
  d.addText(0,0,'duplicate',{arrowAnchor:{id:second.id,side:'above'}});
  assert.throws(entries,/逐步编辑/);
}
{
  const d=new Doc(),arrows=Array.from({length:100},(_,i)=>d.addArrow(0,i*70,120,i*70));
  const plans=planConditions(d,batchSource(d,arrows),{solvent:'MeOH',temperature:'−20',time:'45 min',reagent:'NaBH4'});
  let layouts=0;const sync=d.syncArrowCaptions.bind(d);
  d.syncArrowCaptions=()=>{layouts++;sync();};
  applyConditions(d,plans);
  assert.equal(layouts,1);assert.equal(d.texts.size,200);assert([...d.texts.values()].every(t=>readParts(t)));
}
console.log('Orientation, perspective and stereochemistry. Field-level edits, linked yield, rich text, ambiguity guard and one layout for 100 steps passed.');
