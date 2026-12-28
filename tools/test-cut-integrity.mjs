// Source deletion and fragment extraction deliberately have different scopes.
// Exercise both against the editor, without a renderer or clipboard.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Doc,History} from '../frontend/dist/js/model.js';
import {Editor} from '../frontend/dist/js/editor.js';
import {referenceSets} from '../frontend/dist/js/edit-rules.js';
import {cutProblem,selectionDeletion} from '../frontend/dist/js/cut-integrity.js';
import {exportScope} from '../frontend/dist/js/exporter.js';
import {clipboardText,nativeText} from '../frontend/dist/js/native-file.js';
import {commitLayout,rememberLayout} from '../frontend/dist/js/live-route.js';
import {beginWorksheet} from '../frontend/dist/js/worksheet-data.js';
import {newRecord} from '../frontend/dist/js/compound-records.js';

const sample=name=>Doc.fromJSON(JSON.parse(readFileSync(new URL('../examples/'+name+'.chemdoc',import.meta.url),'utf8')));
const full=doc=>Object.fromEntries(Object.keys(referenceSets()).map(k=>[k,[...doc[k].keys()]]));
function setup(doc,selection){
  const app={doc,replaceDoc(d){this.doc=d;},checkEdit(p){return commitLayout(this,p);},ui:{toast(){}}};
  const history=app.history=new History(app);
  const editor=app.editor=Object.assign(Object.create(Editor.prototype),{
    app,sel:referenceSets(selection),selectionChanged(){},requestRender(){},clearTiltMode(){}
  });
  return {app,history,editor};
}
let inspected=0;
function verify(doc,selection,expected='',prepare=()=>{}){
  const {app,history,editor}=setup(doc,selection);
  prepare(app);
  const before=history.snapshot(),version=doc.version;
  const only=exportScope(app,true);
  const fragment=doc.extract(Object.fromEntries(Object.keys(editor.sel).map(k=>[k,[...only[k]]])));
  for(const c of fragment.checks)c.src='';
  const plan=selectionDeletion(doc,{...editor.sel,texts:only.texts});
  const message=cutProblem(doc,history,plan,fragment);
  if(expected)assert.match(message,expected);
  else{
    assert.equal(message,'');
    const text=clipboardText(fragment,Doc.fromJSON,true);
    assert.doesNotMatch(text,/"(?:measurements|routePlans|yieldLinks|notebook|dataGroups|regions|editRules)":/);
  }
  assert.equal(history.snapshot(),before);assert.equal(doc.version,version);
  assert.deepEqual(editor.sel,referenceSets(selection));
  assert.equal(history.pending,null);assert(!history.canUndo()&&!history.canRedo());
  inspected++;
  return {plan,fragment,message};
}

for(const name of ['aspirin','figure-text','repeat-unit','objects','name-links','route','rule-22']){
  const doc=sample(name);verify(doc,full(doc));
}
for(const [name,why] of [['linked-yield',/计量表.*收率关联/],['reaction-worksheet',/计量表/],
    ['allocation',/计量表.*用量分配/],['stepwise',/计量表.*用量分配/],['synthetic-record',/实验档案/],['ndi-series',/实验档案/]]){
  const doc=sample(name);
  assert.match(verify(doc,full(doc),why).message,/拖动.*方向键/);
  if(doc.notebook.length){
    const rec=doc.notebook[0];
    verify(doc,{texts:[rec.caption]},why);
    verify(doc,{atoms:[rec.ids[0]]},why);
    if(rec.design)verify(doc,{atoms:[rec.design.ids[0]]},why);
  }else{
    const [step]=doc.arrows.keys(),[b]=doc.bonds.keys();
    verify(doc,{arrows:[step]},why);
    verify(doc,{bonds:[b]},why);
    if(doc.yieldLinks.length)verify(doc,{texts:[doc.yieldLinks[0].id]},/收率关联/);
  }
  const free=doc.addText(0,100,'Free');
  verify(doc,{texts:[free.id]});
}
{
  const d=sample('figure-text'),[step]=d.arrows.keys(),[caption]=d.arrowCaptions;
  verify(d,{texts:[caption]},/反应条件/);
  const {plan,fragment}=verify(d,{arrows:[step]});
  assert.equal(plan.gone.texts.size,2);
  assert(fragment.texts.every(t=>t.arrowAnchor.id===step));
  verify(d,{arrows:[step]},/锁定或隐藏/,a=>{a.history.hidden={texts:[caption]};});
  d.editRules={locks:{texts:[caption]}};
  verify(d,{arrows:[step]},/锁定或隐藏/);
}
{
  const d=sample('reaction-worksheet'),[r]=d.arrows.values();
  d.measurements.clear();
  verify(d,{arrows:[r.id]},/反应映射/);
  verify(d,{atoms:[r.rxn[0][0][0]]},/反应映射/);
  verify(d,full(d));
}
{
  const d=sample('name-links');
  verify(d,{atoms:[...d.atoms.keys()]},/名称/);
}
{
  const d=sample('esterification');
  rememberLayout(d,referenceSets(full(d)),{gap:9,length:null,width:240,wrap:'keep',align:'left',
    parallel:'stack',fill:false,fold:false,compact:false});
  verify(d,{arrows:[[...d.arrows.keys()][0]]},/自动排版/);
  const free=d.addGraphic('rect',{x:120,y:160,w:35,h:15});
  verify(d,{graphics:[free.id]});
}
{
  const d=new Doc(),a=d.addAtom(0,0),b=d.addAtom(20,0,{el:'O'}),bond=d.addBond(a.id,b.id);
  const c=d.addAtom(50,0),t=d.addText(60,0,'a',{panelFor:c.id});
  verify(d,{atoms:[c.id]},/编号/);verify(d,{texts:[t.id]},/编号/);
  verify(d,{atoms:[c.id],texts:[t.id]});
  d.dataGroups=[{atoms:[a.id,c.id],name:'Site',value:'private'}];
  verify(d,{bonds:[bond.id]},/原子数据/);
  const {plan}=verify(d,{atoms:[b.id]},/原子数据/);
  assert.deepEqual([...plan.gone.atoms],[b.id,a.id]);
  d.dataGroups=[{atoms:[b.id],name:'Site',value:'retained'}];
  verify(d,{atoms:[a.id]}); // the labelled neighbour remains
  d.dataGroups=[];d.editRules={pins:[a.id]};
  verify(d,{atoms:[b.id]},/锁定位置/);verify(d,{bonds:[bond.id]},/锁定位置/);
  d.editRules={pins:[b.id]};verify(d,{atoms:[a.id]});
  d.editRules={locks:{atoms:[b.id]}};
  verify(d,{atoms:[a.id]},/锁定或隐藏/);
  d.editRules={locks:{bonds:[bond.id]}};
  verify(d,{atoms:[b.id]},/锁定或隐藏/);
  d.editRules=null;
  verify(d,{atoms:[b.id]},/锁定或隐藏/,a=>{a.history.hidden={bonds:[bond.id]};});
  const row={atoms:[a.id,b.id],role:'in',amount:'1',unit:'mmol',purity:'',strength:'',coeff:'1'};
  verify(d,{atoms:[b.id]},/计量表/,app=>{
    const sheet=beginWorksheet(app);
    sheet.restore(row,row);sheet.update([row]);sheet.commit();
    assert.equal(d.measurements.size,0);assert.equal(app.history.worksheetDrafts.size,1);
  });
  verify(d,{atoms:[b.id]},/计量表/,app=>{
    app.history.worksheetScopes=new Map([['test',new Map([['entry',{step:0,ids:[a.id]}]])]]);
  });
  const record=newRecord(d,[c.id],'Sample',t.id);
  record.assignments={stamp:'old',rows:[{key:'1H',part:'',text:'key',ids:[a.id]}]};
  d.notebook=[record];
  verify(d,{atoms:[b.id]},/实验档案/);
  d.notebook=[];
  d.regions=[{name:'figure',width:null,format:'svg',dpi:300,white:true,atoms:[a.id],texts:[],arrows:[],graphics:[]}];
  verify(d,{atoms:[b.id]},/出图区域/);
  d.regions=[];
  const r=d.addRecord('Sample',[['Key','X']]);a.rec=r.id;
  verify(d,{atoms:[b.id]},/分子信息与分组/);
  verify(d,{atoms:[a.id,b.id]});
  a.chk=d.addCheck('input.mol',[{kind:'3d',text:'review'}],[a.id]).id;
  verify(d,{atoms:[a.id,b.id]},/导入检查/);
  verify(d,{atoms:[c.id],texts:[t.id]});
}
{
  const d=new Doc(),edges=[0,1,2].map(i=>d.addAtom(i*20,i===1?20:0).id);
  const bs=edges.map((id,i)=>d.addBond(id,edges[(i+1)%3]).id);
  const circle=d.addGraphic('ring',{atoms:edges,circle:true});
  verify(d,{bonds:[bs[0]]},/图形/);
  verify(d,{atoms:[edges[0]]},/图形/);
  verify(d,full(d));
  const broken=d.clone();
  broken.removeBond(bs[0]);
  assert(broken.graphics.size&&!broken.toJSON().graphics);
  verify(broken,full(broken));
  d.graphics.clear();
  const tag=d.addText(0,60,'tag');
  const g=d.addGraphic('link',{a:[edges[0]],b:[edges[1]],style:'dash'});
  verify(d,{graphics:[g.id],texts:[tag.id]},/图形/);
  d.graphics.clear();
  const line=d.addGraphic('line',{x1:0,y1:0,x2:20,y2:20});
  tag.grp=line.grp=100;
  verify(d,{graphics:[line.id]},/组合/);
  verify(d,{graphics:[line.id],texts:[tag.id]});
  d.atoms.get(edges[0]).mdlRelative=1;
  d.bonds.get(bs[0]).stereo='wedge';
  verify(d,{bonds:[bs[0]]},/立体分组/);
  verify(d,full(d));
  assert(circle);
}

// Exhaust all 511 non-empty selections of five atoms and four bonds. An
// independent deletion uses the *post*-edit graph to detect orphan carbons.
let combinations=0;
for(let mask=1;mask<512;mask++){
  const d=new Doc(),atoms=['C','O','C','C','N'].map((el,i)=>d.addAtom(i*20,0,{el}).id);
  const bonds=atoms.slice(1).map((id,i)=>d.addBond(atoms[i],id).id);
  const lone=d.addAtom(10,30).id;
  const s={atoms:atoms.filter((_,i)=>mask&(1<<i)),bonds:bonds.filter((_,i)=>mask&(32<<i))};
  const ref=d.clone();
  for(const bid of s.bonds)ref.removeBond(bid);
  for(const aid of s.atoms)ref.removeAtom(aid);
  for(const id of atoms)if(ref.atoms.get(id)?.el==='C'&&!ref.degree(id))ref.removeAtom(id);
  const {app,editor,history}=setup(d,s);
  const before=history.snapshot(),plan=selectionDeletion(d,editor.sel);
  assert.deepEqual(plan.gone.atoms,new Set(atoms.filter(id=>!ref.atoms.has(id))));
  assert.deepEqual(plan.gone.bonds,new Set(bonds.filter(id=>!ref.bonds.has(id))));
  assert(editor.deleteSelection(plan));assert(app.doc.atoms.has(lone));
  assert.deepEqual(app.doc.toJSON(),ref.toJSON());
  history.undo();assert.deepEqual(app.doc.toJSON(),JSON.parse(before));
  history.redo();assert.equal(nativeText(app.doc,Doc.fromJSON),nativeText(ref,Doc.fromJSON));
  combinations++;
}
console.log('Cut checks passed:',inspected,'association/guard and positive controls,',combinations,'selection/deletion, undo and redo combinations.');
