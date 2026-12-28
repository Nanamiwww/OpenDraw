// Exercise document gestures at normal scale and precision hit testing at
// 1600%. The backend clipboard is local to this browser fixture.
const assert=require('node:assert/strict'),path=require('node:path');
const dir=process.env.QA_DIR;
require('./browser-local.cjs')(async({p,frame})=>{
 await p.evaluate(()=>{
   window.hold={copies:[],office:[],pastes:0};
   be.copy=async data=>{hold.copies.push(data);return {};};
   be.paste=async()=>{hold.pastes++;return {fragment:hold.copies.at(-1).fragment};};
   be.copyOle=async data=>{hold.office.push(data);};
 });
 const near=(x,y,t=1e-5)=>assert.ok(Math.abs(x-y)<=t,x+' vs. '+y);
 const same=(a,b)=>assert.deepEqual([a.atoms,a.texts],[b.atoms,b.texts]);
 const key=async k=>{await p.keyboard.press(k);await frame()};
 const box=await p.locator('.canvas-svg').boundingBox();
 const X=box.x+350,Y=box.y+285;
 const away=async()=>p.mouse.move(X-202,Y-125);
 const tool=async k=>{await away(); await key(k)};
 const begin=async(a,b)=>{await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:8});await frame()};
 const finish=async()=>{await p.mouse.up();await away();await frame()};
 const state=()=>p.evaluate(()=>{
   let e=a.editor,d=a.doc;
   return {selected:[...e.sel.atoms],b:[...e.sel.bonds],tool:e.tool.kind,hist:a.history.position(),groups:d.dataGroups,called:hold.copies.length,pending:!!a.history.pending,rot:e.rotHandle,tilt:e.tiltHandle,atoms:[...d.atoms.values()].map(({id,x,y,el})=>[id,x,y,el]),texts:[...d.texts.values()].map(({text,x,y,rotation})=>[text,x,y,rotation??0]),bounds:e.selectionBox(),channel:e.drag?.kind};
 });
 const at=async id=>p.evaluate(id=>{const e=a.editor,r=e.svg.getBoundingClientRect(),q=e.toScreen(a.doc.atoms.get(id));return [r.left+q.x,r.top+q.y]},id);
 const scene=async()=>{await p.evaluate(()=>{a.replaceDoc(new D());a.editor.svg.focus();a.editor.setZoom(2.5)});await tool('b');await p.mouse.click(X,Y);await tool('t');await p.mouse.click(X+80,Y-21);
 const ta=p.locator('.caption-editor textarea');await ta.fill('1a, 82%');await ta.press('Control+Enter');await tool('v');await key('Control+a')};
 const shot=async name=>{if(!dir)return;await frame();await p.screenshot({path:path.join(dir,name+'.png'),clip:{x:box.x+143,y:box.y+75,width:817,height:501}})};
 const turn=async()=>{
   const [P,Q]=await p.evaluate(()=>{const e=a.editor,r=e.svg.getBoundingClientRect(),b=e.selectionBox(),c=e.toScreen({x:(b.x1+b.x2)/2,y:(b.y1+b.y2)/2}),rot=e.rotHandle;
     return [[r.left+rot.x,r.top+rot.y],[r.left+c.x-(rot.y-c.y),r.top+c.y+(rot.x-c.x)]]});
   await begin(P,Q);await finish();
 };
 await scene();const original=await state();
 await turn();await shot('drag-rotate');const rotated=await state();
 near(rotated.texts[0][3],90);
 await key('Control+z');same(await state(),original);await key('Control+a');
 await p.evaluate(()=>a.editor.rotateSelection(90));await frame();same(rotated,await state());
 await key('Control+z');await key('Control+a');
 const id=original.atoms[0][0],pt=await at(id);
 await p.keyboard.down('Shift');await p.mouse.click(...pt);await p.keyboard.up('Shift');await frame();
 const removed=await state();assert.equal(removed.selected.length,5);assert(!removed.selected.includes(id));
 await key('Control+a');await p.mouse.move(...pt);await key('Delete');
 const deleted=await state();assert.deepEqual([deleted.atoms.length,deleted.texts.length],[0,0]);
 await key('Control+z');same(await state(),original);
 await scene();
 const clone=async (action,offset=322)=>{
   const before=await state(),A=await at(before.selected[0]);
   await p.keyboard.down('Control');await p.keyboard.down('Shift');
   await begin(A,[A[0]+offset,A[1]+35]);const preview=await state();
   assert.equal(preview.called,0);
   if(action!=='partial'){
     assert.equal(preview.atoms.length,2*before.atoms.length);
     assert.equal(preview.texts.length,2*before.texts.length);
     near(preview.texts[0][2],preview.texts[1][2]);
     assert(preview.pending);
   }
   if(action==='escape')await key('Escape');
   if(action==='back')await p.mouse.move(...A);
   await finish();await p.keyboard.up('Shift');await p.keyboard.up('Control');
   const out=await state();assert.equal(out.pending,false);assert.equal(out.called,0);
   if(action!=='commit'){
     same(before,out);assert.equal(out.hist,before.hist);assert.deepEqual(out.selected,before.selected);
   }
   return out;
 };
 await clone('escape');await clone('back');
 const copied=await clone('commit');await shot('after-copy');
 assert.equal(copied.selected.length,6);
 const step=copied.texts[1][1]-copied.texts[0][1];assert.ok(step>copied.bounds.x2-copied.bounds.x1);
 await key('Control+d');const repeated=await state();await shot('repeat');
 assert.equal(repeated.atoms.length,18);assert.equal(repeated.texts.length,3);
 near(repeated.texts[2][1]-repeated.texts[1][1],step);near(repeated.texts[2][2],repeated.texts[0][2]);
 await key('Control+z');same(await state(),copied);
 await key('Control+z');same(await state(),original);
 await key('Control+y');same(await state(),copied);
 await key('Control+y');same(await state(),repeated);
 // Simulate a document loaded from an atom-data file, then use normal
 // pointer and keyboard actions on it. A partial atom-data set must not
 // spread to a second structure. External copies omit the user data.
 await scene();
 await p.evaluate(()=>{
   a.doc.dataGroups=[{name:'Site',value:'internal probe',atoms:[...a.doc.atoms.keys()].slice(0,2)}];
   a.doc.touch();
 });
 const prior=await state();
 const off=await at(prior.selected[1]);
 await p.keyboard.down('Shift');await p.mouse.click(...off);await p.keyboard.up('Shift');await frame();
 assert.equal((await state()).selected.length,5);
 await clone('partial');await key('Control+d');same(prior,await state());
 await key('Control+a');const full=await clone('commit');
 assert.equal(full.groups.length,2);assert(full.groups[1].atoms.every(i=>full.selected.includes(i)));
 await key('Control+d');const trip=await state();
 assert.equal(trip.groups.length,3);assert(trip.groups[2].atoms.every(i=>trip.selected.includes(i)));
 await key('Control+c');await p.waitForFunction(()=>hold.copies.length===1);
 const clip=await p.evaluate(()=>hold.copies[0].fragment);
 assert.equal(JSON.parse(clip).atoms.length,6);assert.doesNotMatch(clip,/internal probe|dataGroups/);
 await key('Control+v');await p.waitForFunction(()=>a.doc.atoms.size===24);
 assert.equal((await state()).groups.length,3);
 await key('Control+z');same(await state(),trip);
 await key('Control+z');same(await state(),full);
 await key('Control+z');same(await state(),prior);assert.deepEqual((await state()).groups,prior.groups);

 // Pan without a mousemove. The next atom hotkey cannot go to the former hover.
 await p.evaluate(()=>{a.replaceDoc(new D());a.editor.svg.focus();a.editor.setZoom(3)});
 await tool('1');await p.mouse.click(X,Y);await tool('v');
 await p.mouse.move(...await at((await state()).atoms[0][0]));await key('n');
 await p.mouse.wheel(0,150);await frame();await frame();
 await p.waitForFunction(()=>!a.editor.hover);
 await key('o');assert.equal((await state()).atoms[0][3],'N');
 // 16x magnification at non-integral device scale. Use both ink and empty
 // gaps, including the outside stroke of a triple, and the two wedge types.
 const hit=async (x,y=0)=>{
   await p.mouse.move(X+x,Y+y);await frame();
   return p.evaluate(()=>a.editor.hover?.type||'-');
 };
 for (const kind of ['1','2','3','w','h']){
   await p.evaluate(()=>{a.replaceDoc(new D());a.editor.svg.focus();a.editor.setZoom(16)});
   await tool(kind);await begin([X,Y],[X+310,Y]);await finish();await tool('v');
   assert.equal(await hit(0),'atom');assert.equal(await hit(58),'bond');await shot('ink-'+kind);
   assert.equal(await hit(248),'bond');assert.equal(await hit(305),'atom');
   assert.equal(await hit(145,76),'-');
   if(kind==='1')assert.equal(await hit(145,18),'-');
   if(kind==='2')assert.equal(await hit(145,18),'bond');
   if(kind==='3'){
     assert.equal(await hit(145,18),'-');
     for(const y of [-48,0,48])assert.equal(await hit(145,y),'bond');
   }
 }
 console.log('Selection and precision UI passed: rotation, Shift, Delete, drag-copy, repeat, DAT, clipboard, wheel, 1600%');
},{width:1460,height:890,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1});
