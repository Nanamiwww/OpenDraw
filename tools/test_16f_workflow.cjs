// Pointer, keyboard, file chooser and downloaded files exercise the actual
// editor. Model access below is read-only and only locates/compares objects.
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises');
const output=process.env.OD16F_PROOF;
const close=(u,v,t=1e-6)=>Math.abs(u-v)<t;
probe(async({p,frame,closeSavedTab})=>{
 const press=async k=>{await p.keyboard.press(k);await frame();};
 const report={};
 const shot=async(n,el)=>{if(output)await (el||p).screenshot({path:path.join(output,n+'.png')})};
 const input=async f=>{
   const file=p.waitForEvent('filechooser');
   await p.keyboard.press('Control+o');
   await(await file).setFiles(typeof f==='string'?path.resolve('examples',f+'.chemdoc'):f);
   await probe.until(p,()=>!!a.doc.atoms.size&&a.tabs.available()&&!a.history.pending);
   await press('Control+0');await press('Escape');await press('v');
 };
 const save=async(n,svg=false)=>{
   if(svg){await press('Control+e');await p.locator('#export-format').selectOption('svg');await frame();}
   const file=p.waitForEvent('download');
   if(svg)await p.locator('.dialog .dfoot .primary').click();else await p.keyboard.press('Control+Shift+s');
   const buffer=await fs.readFile(await(await file).path());
   const name=n+(svg?'.svg':'.chemdoc');
   if(output)await fs.writeFile(path.join(output,name),buffer);
   await frame();
   return {name,buffer,mimeType:'application/octet-stream'};
 };
 const state=()=>p.evaluate(()=>{
   const ed=a.editor,d=a.doc,r=ed.svg.getBoundingClientRect();
   const at=q=>q&&[r.x+q.x,r.y+q.y],screen=q=>at(ed.toScreen(q));
   const box=ed.selectionBox();
   const atoms=[...d.atoms.values()].map(n=>({id:n.id,x:n.x,y:n.y,pt:screen(n)}));
   const middle=(u,v)=>screen({x:(u.x+v.x)/2,y:(u.y+v.y)/2});
   const bonds=[...d.bonds.values()].map(b=>({id:b.id,a:b.a,b:b.b,pt:middle(d.atoms.get(b.a),d.atoms.get(b.b))}));
   const arrows=[...d.arrows.values()].map(q=>({id:q.id,pt:middle({x:q.x1,y:q.y1},{x:q.x2,y:q.y2})}));
   return {d:d.toJSON(),m:a.history.position(),u:a.history.undoStack.length,redo:a.history.redoStack.length,
     s:Object.fromEntries(Object.entries(ed.sel).map(([k,v])=>[k,[...v]])),pending:!!a.history.pending,dirty:a.dirty,
     center:box&&screen({x:(box.x1+box.x2)/2,y:(box.y1+box.y2)/2}),rot:at(ed.rotHandle),atoms,bonds,arrows,
     smiles:io.identifiers(d).smiles,pivot:ed.customPivot||null,placing:!!ed.pivotMode,blank:[r.x+23,r.y+26],
     active:document.activeElement===ed.svg,editable:!!ed.editing};
 });
 const drag=async(from,to,cancel=false)=>{
   await p.mouse.move(...from);await p.mouse.down();
   await p.mouse.move(...to,{steps:11});await frame();
   if(cancel)await press('Escape');
   await p.mouse.up();await frame();
 };
 const pick=async(pt,twice=false,shift=false)=>{
   if(shift)await p.keyboard.down('Shift');
   await (twice?p.mouse.dblclick(...pt):p.mouse.click(...pt));
   if(shift)await p.keyboard.up('Shift');
   await frame();
 };
 const node=(s,id)=>s.atoms.find(a=>a.id===id);
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const directed=(q,a,angle)=>{const t=angle*Math.PI/180,u=q[0]-a[0],v=q[1]-a[1];return [a[0]+u*Math.cos(t)-v*Math.sin(t),a[1]+v*Math.cos(t)+u*Math.sin(t)]};
 const check=(s,t,angle,from)=>{
   assert.equal(s.smiles,t.smiles);assert.deepEqual(s.d.bonds,t.d.bonds);
   assert.equal(t.pending,false);assert.equal(t.u,s.u+1);
   const center=node(s,from);
   for(const q of s.atoms){
     const u=directed([q.x,q.y],[center.x,center.y],angle);
     assert(dist(node(t,q.id),{x:u[0],y:u[1]})<1e-5,'fixed centre, atom '+q.id);
   }
 };
 const undoRedo=async(s,t)=>{
   await press('Control+z');const back=await state();assert.deepEqual(back.d,s.d);assert.equal(back.m,s.m);
   await press('Control+y');assert.deepEqual((await state()).d,t.d);
 };
 const ok=()=>p.locator('.dialog .dfoot .primary').click();
 const rotation=p.locator('.precise-turn');
 const angle=rotation.locator('input[data-turn-angle]');
 await input('aspirin');
 let raw=await state();
 await pick(raw.bonds[0].pt,true);
 const before=await state();
 assert.equal(before.s.atoms.length,13);
 const spot=node(before,2).pt;
 await p.keyboard.down('Alt');await drag(before.center,spot);await p.keyboard.up('Alt');await frame();
 const set=await state();
 assert.equal(set.pivot?.atom,2);assert.deepEqual(set.d,before.d);
 assert.equal(set.m,before.m);assert.equal(set.dirty,false);
 await shot('atom-pivot');
 await drag(set.rot,directed(set.rot,spot,60),true);
 const reverted=await state();
 assert.deepEqual(reverted.d,before.d);assert.deepEqual(reverted.s,set.s);
 assert.equal(reverted.m,set.m);assert.equal(reverted.pivot?.atom,2);
 await p.mouse.move(...set.rot);await p.mouse.down();
 await p.mouse.move(...directed(set.rot,spot,60),{steps:11});await frame();
 const turning=await p.evaluate(()=>[a.editor.preview?.label?.text,a.editor.preview?.label?.measure,
   document.querySelectorAll('.rotation-pivot').length,document.querySelectorAll('.rot-handle,.scale-handle').length]);
 assert.deepEqual(turning,['60°',true,1,0]);
 await shot('turn-preview');
 await p.mouse.up();await frame();
 const moved=await state();check(before,moved,60,2);await shot('turned');
 report.pointer={angle:60,fixed:2,drift:dist(node(moved,2),node(before,2)),molecule:moved.smiles,changes:moved.u-before.u};
 await undoRedo(before,moved);
 await press('Escape');
 const file=await save('aspirin-pivot');
 const svg=await save('aspirin-pivot',true);
 assert(!/rotation-pivot|pivot-ready/.test(svg.buffer.toString()));
 await closeSavedTab();await input(file);
 const read=await state();assert.deepEqual(read.d,moved.d);assert(!read.pivot);
 assert.deepEqual(svg.buffer,(await save('readback',true)).buffer);
 await press('Control+n');await input('aspirin');
 raw=await state();
 const bond=raw.bonds[0];await pick(bond.pt);
 await press('Control+r');await rotation.waitFor();
 await rotation.locator('[data-pivot="1"]').click();
 await rotation.locator('select').selectOption('turn');await angle.fill('37.5');await frame();
 await shot('fixed-end',p.locator('.dialog'));
 assert.deepEqual((await state()).d,raw.d);await ok();await frame();
 const angled=await state();check(raw,angled,37.5,2);
 report.dialog={angle:37.5,fixed:2,drift:dist(node(angled,2),node(raw,2))};
 await undoRedo(raw,angled);
 await press('Control+n');await input('perspective-after');
 raw=await state();await pick(raw.bonds[0].pt,true);
 const stereo=await state();await pick(stereo.rot);
 assert((await state()).placing);await press('Escape');assert(!(await state()).placing);
 assert.deepEqual((await state()).s,stereo.s);
 await pick(stereo.rot);
 await pick(node(stereo,4).pt);
 assert.equal((await state()).pivot?.atom,4);
 await press('Control+r');await angle.fill('-25');await frame();await ok();await frame();
 const tilted=await state();check(stereo,tilted,-25,4);
 assert(tilted.d.atoms.every(a=>a.tilt),'preserve editable perspective');await undoRedo(stereo,tilted);
 report.stereo={smiles:tilted.smiles,angle:-25,fixed:4,tilted:tilted.d.atoms.length};
 await press('Control+n');await input('stepwise');
 const all=await state();await pick(all.bonds[0].pt,true);
 const a1=await state();assert.deepEqual(a1.s.atoms.sort(),[1,2]);
 const extra=all.bonds.find(b=>b.a===5||b.b===5);
 await pick(extra.pt,true,true);
 const both=await state();assert.equal(both.s.atoms.length,5);assert.equal(both.m,all.m);
 await shot('selection');
 await pick(node(all,1).pt,true,true);
 const a2=await state();
 assert.deepEqual(a2.s.atoms.sort(),[5,6,7]);assert.equal(a2.editable,false);
 await drag(a2.blank,a2.center,true);assert.deepEqual((await state()).s,a2.s);
 await p.keyboard.down('ArrowRight');
 for(let i=0;i<11;i++)await p.keyboard.down('ArrowRight');
 await p.keyboard.up('ArrowRight');await frame();
 const nudge=await state();
 assert.equal(nudge.u,all.u+1);
 for(const q of a2.atoms)assert(close(node(nudge,q.id).x-q.x,a2.s.atoms.includes(q.id)?12:0));
 await undoRedo(a2,nudge);
 await press('Escape');await pick(node(nudge,5).pt,true,true);
 const resel=await state();assert.deepEqual(resel.s.atoms.sort(),[5,6,7]);
 for(let i=0;i<3;i++)await press('ArrowDown');
 assert.equal((await state()).u,resel.u+3);
 report.select={joint:both.s.atoms,subset:a2.s.atoms,heldMoves:12,undo:nudge.u-all.u,separate:3};
 await press('Control+n');await input('stepwise');
 const doc=await state();
 await pick(doc.bonds[0].pt,true);
 await p.mouse.move(...doc.blank);await press('Control+r');
 await rotation.locator('select').selectOption('turn');await angle.fill('30');await ok();await frame();
 const first=await state();
 assert(first.active,'canvas focus after angle dialog');
 await press('Tab');
 let next=await state();
 assert(next.s.atoms.length>0&&!next.s.atoms.includes(1),'next structure');
 for(let i=0;i<4&&next.s.atoms.length<2;i++){await press('Tab');next=await state();}
 assert(next.s.atoms.length>=2);assert.equal(first.m,next.m);
 await press('F4');const second=await state();
 assert.equal(second.u,first.u+1);
 const [i,j]=next.s.atoms;
 const direction=s=>Math.atan2(node(s,j).y-node(s,i).y,node(s,j).x-node(s,i).x);
 assert(close(Math.sin(direction(second)-direction(next)),.5));
 assert.deepEqual(second.d.bonds,first.d.bonds);assert.equal(second.smiles,first.smiles);
 await press('Shift+Tab');const prev=await state();assert(!prev.s.atoms.includes(i));
 report.repeat={first:first.s.atoms,next:next.s.atoms,previous:prev.s.atoms,angle:30};
 await undoRedo(next,second);
 if(output)await fs.writeFile(path.join(output,'operations.json'),JSON.stringify(report,null,1)+'\n');
 console.log(JSON.stringify(report));
},{width:1440,height:900,scale:1.25})
