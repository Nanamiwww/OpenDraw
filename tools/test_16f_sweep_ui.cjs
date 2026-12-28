// Live rectangular/freehand selection through real mouse and keyboard events.
// Do not seed editor selection via application methods.
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises');
const output=process.env.OD16F_PROOF;
probe(async({p,frame})=>{
 const press=async k=>{await p.keyboard.press(k);await frame();};
 const shot=async label=>{if(output)await p.screenshot({path:path.join(output,label+'.png')});};
 async function open(name){
   const file=p.waitForEvent('filechooser');
   await p.keyboard.press('Control+o');
   await(await file).setFiles(path.resolve('examples',name+'.chemdoc'));
   await probe.until(p,()=>!!a.doc.atoms.size&&a.tabs.available()&&!a.history.pending);
   await press('Control+0');await press('Escape');await press('v');
 }
 const counts=()=>p.evaluate(()=>{
   const ed=a.editor,tree=document.querySelector('.sweep-preview');
   const r=ed.svg.getBoundingClientRect();
   const at=atom=>{const t=ed.toScreen(atom);return [t.x+r.x,t.y+r.y];};
   return {pos:Object.fromEntries([...a.doc.atoms.values()].map(n=>[n.id,at(n)])),
     preview:tree&&Object.fromEntries(Object.entries(tree.dataset).map(([k,v])=>[k,+v])),
     painted:tree&&tree.childElementCount,
     s:Object.fromEntries(Object.entries(ed.sel).map(([k,v])=>[k,v.size])),
     box:[r.x,r.y,r.right,r.bottom],kind:ed.drag?.kind,mode:ed.tool.variant,
     history:[a.history.position(),a.history.undoStack.length,!!a.history.pending],
     anchors:[...ed.sel.atoms]};
 });
 const move=async q=>{await p.mouse.move(...q,{steps:6});await frame();};
 const down=async q=>{await p.mouse.move(...q);await p.mouse.down();};
 const up=async()=>{await p.mouse.up();await frame();return counts();};
 async function checkRelease(x){
   const scene=await p.evaluateHandle(()=>a.editor.scene);
   const y=await up();
   assert(await p.evaluate(s=>s===a.editor.scene,scene),'A pure sweep must not rebuild the drawing');
   await scene.dispose();
   assert.deepEqual(y.s,x.preview);assert.deepEqual(y.history,x.history);
   assert.equal(y.preview,null);assert.deepEqual(y.pos,x.pos);return y;
 }
 const record=[];
 await open('esterification');
 const orig=await counts(),[x,y,r,b]=orig.box;
 const rect=(ids,margin=21)=>{
   const x=ids.map(i=>orig.pos[i][0]),y=ids.map(i=>orig.pos[i][1]);
   return [[Math.min(...x)-margin,Math.min(...y)-margin],[Math.max(...x)+margin,Math.max(...y)+margin]];
 };
 const [u,v]=rect([1,2,3,4]);
 await down(u);await move(v);
 let first=await counts();
 assert.equal(first.kind,'rubber');assert.equal(first.preview.atoms,4);assert.equal(first.preview.bonds,3);
 assert.equal(first.painted,7);assert.equal(first.s.atoms,0);
 await shot('rect');record.push(first.preview);
 await p.keyboard.down('Space');
 const w=[v[0]+orig.pos[9][0]-orig.pos[2][0],v[1]+orig.pos[9][1]-orig.pos[2][1]+6];
 await move(w);await p.keyboard.up('Space');
 let moved=await counts();
 assert.equal(moved.preview.atoms,3);assert.deepEqual(moved.pos,orig.pos);
 record.push(moved.preview);await shot('translated');
 const keep=await checkRelease(moved);assert.deepEqual(keep.anchors,[8,9,10]);
 // Cancel a replacement and preserve a nonempty selection.
 await down(u);await move(v);await press('Escape');assert.deepEqual((await up()).anchors,keep.anchors);
 await p.keyboard.down('Shift');await down(u);await move(v);const add=await counts();
 assert.equal(add.preview.atoms,7);assert.deepEqual(add.s,keep.s);
 const selected=await checkRelease(add);await p.keyboard.up('Shift');
 assert.deepEqual(selected.anchors.sort((a,b)=>a-b),[1,2,3,4,8,9,10]);record.push(add.preview);
 await press('Escape');
 await down([x+7,y+12]);await move([r-11,b-13]);
 let all=await counts();assert.equal(all.preview.atoms,14);assert.equal(all.preview.arrows,1);assert(all.preview.texts>0);
 record.push(all.preview);await checkRelease(all);await press('Escape');
 await press('Control+Shift+p');await p.locator('.cmd-query input').fill('套索选择');await press('Enter');
 assert.equal((await counts()).mode,'lasso');
 const outline=async (t,z)=>{
   await down(t);
   for(const pt of [[z[0],t[1]],z,[t[0],z[1]],t])await move(pt);
   return counts();
 };
 const lasso=await outline(u,v);assert.equal(lasso.kind,'lasso');
 assert.deepEqual(lasso.preview,first.preview);assert.equal(lasso.s.atoms,0);await shot('lasso');
 await p.keyboard.down('Space');await move([u[0]+w[0]-v[0],u[1]+w[1]-v[1]]);await p.keyboard.up('Space');
 const live=await counts();assert.deepEqual(live.preview,moved.preview);
 const second=await checkRelease(live);assert.deepEqual(second.anchors,keep.anchors);
 await outline(u,v);await press('Escape');const rollback=await up();
 assert.deepEqual(rollback.anchors,second.anchors);assert.deepEqual(rollback.history,orig.history);
 record.push(lasso.preview);
 // A wheel step is often the last event before release. The pointer can
 // stay perfectly still while the paper moves under the open lasso.
 for(const moveOutline of [false,true]){
   await press('Escape');await press('Control+0');await outline(u,v);
   const before=await p.evaluate(()=>a.editor.pan.y);
   if(moveOutline)await p.keyboard.down('Space');
   await p.mouse.wheel(0,83);await probe.until(p,y=>a.editor.pan.y!==y,before);await frame();
   const miss=await p.evaluate(()=>{
     const e=a.editor,q=e.toScreen(e.drag.pts.at(-1)),r=e.svg.getBoundingClientRect();
     return Math.hypot(q.x+r.x-e.cursor.clientX,q.y+r.y-e.cursor.clientY);
   });
   assert(miss<3.01,'Lasso endpoint after scroll '+miss);
   await checkRelease(await counts());
   if(moveOutline)await p.keyboard.up('Space');
 }
 await press('Control+n');await open('objects');
 const obj=await counts(),[mx,my]=obj.pos[3],m=Math.min(11,(obj.pos[2][0]-mx)*.425);
 const expanded=await outline([mx-m,my+m],[mx+m,my-m]);
 assert.equal(expanded.preview?.atoms,10,JSON.stringify([m,expanded.kind,expanded.preview]));
 assert.equal(expanded.preview.graphics,1);record.push(expanded.preview);
 await p.keyboard.down('Alt');await frame();const single=await counts();
 assert.equal(single.preview.atoms,1);assert.equal(single.preview.graphics,0);
 await p.keyboard.up('Alt');await frame();assert.deepEqual((await counts()).preview,expanded.preview);
 await p.keyboard.down('Alt');await frame();const unique=await checkRelease(single);
 assert.deepEqual(unique.anchors,[3]);await p.keyboard.up('Alt');
 assert.deepEqual(unique.history,obj.history);record.push(single.preview);
 if(output)await fs.writeFile(path.join(output,'sweep.json'),JSON.stringify(record,null,1)+'\n');
 console.log('Real marquee, lasso, Space, Shift, Alt, Escape, group, arrow and labels',JSON.stringify(record));
},{width:1440,height:900,scale:1.25});
