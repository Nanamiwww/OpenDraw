// Geometry and edit-history contracts. Companion UI cases send real keyboard
// and pointer input and compare the user's files before and after reopening.
import assert from 'node:assert/strict';
import {Doc,History} from '../frontend/dist/js/model.js';
import {Editor} from '../frontend/dist/js/editor.js';
import {DEG,v,normAngle} from '../frontend/dist/js/util.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {bondAngle,straightConnection,automaticBond,placementAngles,axisOccupied} from '../frontend/dist/js/bond-placement.js';
import {chainLength,rememberChain,recallChain,planChain} from '../frontend/dist/js/chain-path.js';
import {chairVertices} from '../frontend/dist/js/ring-directions.js';

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y);
const point=(deg,base={x:0,y:0},n=1)=>({x:base.x+n*Math.cos(deg*DEG),y:base.y+n*Math.sin(deg*DEG)});
function canvas(zoom=2){
  const doc=new Doc(),app={doc,replaceDoc(d){this.doc=d;}};
  const history=app.history=new History(app);
  const ed=Object.assign(Object.create(Editor.prototype),{app,zoom});
  const add=({x,y},props)=>doc.addAtom(x*ed.bl,y*ed.bl,props);
  return {ed,doc,history,add};
}

// Activated only after a committed action in the active tab. Undo must
// recover the earlier choice, redo can restore it, a new branch cannot.
{
  const {history,ed}=canvas();
  const append=n=>{
    assert.ok(history.run(()=>ed.doc.addAtom(n,0)));
    rememberChain(history,{added:n});
  };
  append(12);append(7);assert.equal(chainLength(history),'7');
  assert.equal(chainLength(canvas().history),'');
  history.undo();assert.equal(chainLength(history),'12');
  history.redo();assert.equal(chainLength(history),'7');
  history.undo();append(5);assert.equal(history.canRedo(),false);
  const d={moved:false};
  assert.ok(recallChain(history,d,{altKey:true}));
  assert.equal(d.digits,'5');
  assert.ok(!recallChain(history,d,{altKey:true,ctrlKey:true}));
  assert.equal(d.digits,'');
  assert.ok(recallChain(history,d,{altKey:true}));
  d.moved=true;assert.ok(!recallChain(history,d,{altKey:true}));
  assert.equal(d.digits,'');
  const exact={digits:'15'};
  assert.equal(recallChain(history,exact,{altKey:true}),false);
  assert.equal(exact.digits,'15');
  history.clear();assert.equal(chainLength(history),'');
}

// A genuine substituted chair gets projection directions. The axes are
// only guides: querying them cannot create stereobonds or change atoms.
for(const form of ['chairL','chairR']){
  const {ed,doc,add}=canvas();
  const ids=chairVertices(form).map(p=>add(v.rot(p,23*DEG)).id);
  ids.forEach((id,i)=>doc.addBond(id,ids[(i+1)%6]));
  const before=doc.toJSON();
  for(const from of ids){
    const axes=placementAngles(doc,from);
    assert.equal(axes.length,2);
    for(const [k,angle] of axes.entries()){
      const u=doc.atoms.get(from);
      const choice=planChain(ed,{from,digits:'3',moved:false},u,{shiftKey:k===1});
      near(normAngle(v.angle(v.sub(choice.pts[0],u))-angle),0);
      near(normAngle(bondAngle(doc,from,angle+2*DEG,1)-angle),0);
    }
  }
  assert.deepEqual(doc.toJSON(),before);
}

// Alkyne extensions and the middle carbon of a cumulene must agree for
// click, drag and connection to an existing endpoint, in either direction.
// Ordinary alkenes, coordination and non-carbon sites remain editable.
for(const [before,order,el,linear] of [[3,1,'C',true],[1,3,'C',true],[2,2,'C',true],
                                     [1,2,'C',false],[1,9,'C',false],[2,2,'S',false]]){
  const {doc,add}=canvas();
  const u=add({x:0,y:0},{el}),back=add(point(197)),front=add(point(17)),bent=add(point(68));
  doc.addBond(back.id,u.id,{order:before});
  near(normAngle(bondAngle(doc,u.id,68*DEG,order)),(linear?17:75)*DEG);
  assert.ok(straightConnection(doc,u,front,order));
  assert.ok(straightConnection(doc,front,u,order));
  assert.equal(straightConnection(doc,u,bent,order),!linear);
  assert.equal(straightConnection(doc,bent,u,order),!linear);
}
{
  // A ring closure approaching an unsaturated end must align with both
  // axes, even if the first site alone is straight.
  const {ed,doc,add}=canvas();
  const u=add({x:0,y:0}),w=add(point(0)),left=add(point(180)),bottom=add({x:1,y:1});
  doc.addBond(u.id,left.id,{order:2});
  doc.addBond(left.id,bottom.id);
  doc.addBond(bottom.id,w.id,{order:2});
  assert.equal(automaticBond(ed,u.id,2,0),null);
}

// The projected tip of a fixed sp extension can land on an atom, a bond
// or the far end of a printed label even though the pointer did not.
for(const mode of ['atom','bond','label','crossing']){
  const {ed,doc,add}=canvas();
  const u=add({x:0,y:0}),p=add(point(180));
  doc.addBond(p.id,u.id);
  if(mode==='atom')add(point(0),{el:'N'});
  else if(mode==='label'){
    const a=add({x:1.75,y:0},{label:'OTBDMS'}),q=add({x:2.75,y:0});
    doc.addBond(q.id,a.id);
  }else{
    const x=mode==='bond'?1:.5;
    doc.addBond(add({x,y:-.8}).id,add({x,y:.8}).id);
  }
  ed.scene=buildScene(doc);
  const tip=point(0,u,ed.bl);
  assert.equal(axisOccupied(ed,u,tip,3,ed.bl),mode!=='crossing',mode);
  assert.equal(axisOccupied(ed,u,tip,1,ed.bl),false);
}

// Test both faces of a rotated aromatic core. The new bond should bisect
// the outside angle, so the two C–C–C angles each measure 120 degrees.
{
  const {ed,doc,add}=canvas(),ring=[];
  for(let i=0;i<6;i++)ring.push(add(point(8+60*i)));
  ring.forEach((u,i)=>doc.addBond(u.id,ring[(i+1)%6].id,{order:i%2+1}));
  const before=doc.toJSON();
  for(const [i,u] of ring.entries()){
    const angle=8+60*i;
    for(const turn of [-32,0,34]){
      const p=point(angle+turn,u,ed.bl*(turn?Math.sqrt(12):1));
      const draft=planChain(ed,{moved:true,from:u.id},p,{});
      assert.ok(!draft.blocked);
      assert.equal(draft.added,turn?4:1);
      const first=v.sub(draft.pts[0],u);
      near(normAngle(v.angle(first)-angle*DEG),0);
      near(v.dist(u,draft.pts[0]),ed.bl);
    }
  }
  assert.deepEqual(doc.toJSON(),before);
}

// A terminal NH2 appearing closed by its own last carbon is unsafe.
// Under exactly the same geometry OH has adequate space. Neither case
// can depend on the zoom level. Stepping back must clear a rejection.
for(const zoom of [0.65,2.4,9])for(const sign of [-1,1])for(const el of ['N','O']){
  const {ed,doc,add}=canvas(zoom),start=add({x:0,y:0},{el});
  ed.scene=buildScene(doc);
  const d={from:start.id,snake:true,moved:true},points=[start],baseline=doc.toJSON();
  let result;
  for(let i=1;i<=5;i++){
    points.push(point(sign*60*i,points.at(-1),ed.bl));
    result=planChain(ed,d,points.at(-1),{});
  }
  assert.equal(result.blocked,el==='N'?'label':undefined);
  if(el==='N')assert.equal(result.at.id,start.id);
  const back=planChain(ed,d,points.at(-2),{});
  assert.equal(back.pts.length,4);assert.ok(!back.blocked);
  const open=planChain(ed,d,point(sign*180,points.at(-2),ed.bl),{});
  assert.equal(open.pts.length,5);assert.ok(!open.blocked);
  assert.deepEqual(doc.toJSON(),baseline);
}

console.log('Chain tests passed: tab history, chain projection, linear axes, rotated ring substituents and folded label clearance.');
