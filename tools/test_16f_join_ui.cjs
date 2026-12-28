// Draw both starting rings from scratch. The editor is used to read screen
// coordinates and independently inspect the drawing, never to mutate it.
'use strict';
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises');
const output=process.env.OD16F_PROOF;
probe(async({p,frame,closeSavedTab})=>{
 const key=async s=>{await p.keyboard.press(s);await frame();};
 const shot=async (name,el=p)=>{if(output)await el.screenshot({path:path.join(output,name+'.png')});};
 const blank=async()=>{await key('Control+n');await probe.until(p,()=>a.tabs.available()&&!a.doc.atoms.size);};
 const rect=await p.locator('.canvas-svg').boundingBox();
 const away=async()=>{await p.mouse.move(rect.x+42,rect.y+37);await frame();};
 const click=async(point,add=false)=>{
   if(add)await p.keyboard.down('Shift');
   await p.mouse.click(...point);
   if(add)await p.keyboard.up('Shift');
   await away();
 };
 const state=()=>p.evaluate(()=>{
   const e=a.editor,d=a.doc,r=e.svg.getBoundingClientRect();
   const point=o=>{const t=e.toScreen(o);return [t.x+r.left,t.y+r.top];};
   const atoms=[...d.atoms.values()].map(n=>({id:n.id,x:n.x,y:n.y,p:point(n)}));
   const bonds=[...d.bonds.values()].map(b=>{
     const u=d.atoms.get(b.a),v=d.atoms.get(b.b);
     return {id:b.id,order:b.order,p:point({x:(u.x+v.x)/2,y:(u.y+v.y)/2})};
   });
   return {atoms,bonds,smiles:io.identifiers(d).smiles,pieces:d.fragments().length,
     data:d.toJSON(),history:a.history.undoStack.length,mark:a.history.position(),
     picked:[[...e.sel.atoms],[...e.sel.bonds]],pending:!!a.history.pending};
 });
 const save=async(name,svg=false)=>{
   if(svg){await key('Control+e');await p.locator('#export-format').selectOption('svg');await frame();}
   const ev=p.waitForEvent('download');
   if(svg)await p.locator('.dialog .dfoot .primary').click();else await p.keyboard.press('Control+Shift+s');
   const buffer=await fs.readFile(await(await ev).path());await frame();
   name+=svg?'.svg':'.chemdoc';
   if(output)await fs.writeFile(path.join(output,name),buffer);
   return {name,buffer,mimeType:'application/octet-stream'};
 };
 const pick=async what=>{
   const benz=what==='naphthalene'||what==='overvalent';
   await blank();await away();await key(benz?'b':'6');
   for(const x of [.21,.47])await click([rect.x+rect.width*x,rect.y+rect.height*.48]);
   await key('v');await key('Control+0');
   const d=await state();
   assert.equal(d.pieces,2);assert.equal(d.atoms.length,12);
   const choices=what==='fuse'||benz?d.bonds:d.atoms;
   const visible=q=>!benz||q.order===(what==='overvalent'?1:2);
   const left=choices.slice(0,6).filter(visible).sort((a,b)=>b.p[0]-a.p[0])[0];
   const right=choices.slice(6).filter(visible).sort((a,b)=>a.p[0]-b.p[0])[0];
   await click(left.p);await click(right.p,true);
   const entry=await state();
   assert.deepEqual(d.data,entry.data);
   return entry;
 };
 const cmd=p.locator('.join-action'),modal=p.locator('.fragment-join'),dialog=p.locator('.dialog');
 const apply=p.locator('.dialog .dfoot .primary');
 const getPreview=async()=>{
   await frame();
   const msg=await modal.innerText();
   assert.equal(await apply.isEnabled(),true,msg);
   assert(await modal.locator('img').evaluate(im=>im.complete&&im.naturalWidth>0));
   return (await modal.locator('.join-formula').innerText()).replace(/\s+/g,'');
 };
 const rows=[];
 for(const [mode,n,k,formula,flip]of [['link',12,13,'C12H22',false],['merge',11,12,'C11H20',true],['fuse',10,11,'C10H18',false],['naphthalene',10,11,'C10H8',false]]){
   const base=await pick(mode);
   if(['fuse','naphthalene'].includes(mode)){
     const header=p.locator('.ins-head .ins-title').first();
     await probe.until(p,()=>document.querySelector('.ins-head .ins-title')?.textContent.includes('2 根键'));
     assert.equal(await header.innerText(),'2 根键');
   }
   if(output)await shot(mode+'-picks');
   assert.equal(await cmd.count(),1,JSON.stringify(base.picked));
   if(mode==='link'){
     await cmd.click();await getPreview();await key('Escape');
     const unchanged=await state();assert.deepEqual(unchanged,base);
   }
   if(mode==='fuse'){
     await key('Control+Shift+p');
     await p.locator('.cmd-query input').fill('拼接结构');await key('Enter');
   }else await cmd.click();
   await modal.waitFor();
   if(mode==='merge')await modal.locator('[data-mode=merge]').click();
   if(flip)await modal.locator('.join-origin').click();
   assert.equal(await getPreview(),formula);
   await shot(mode+'-preview',dialog);
   assert.deepEqual((await state()).data,base.data);
   await apply.click();await frame();assert.equal(await modal.count(),0);
   const joined=await state();
   assert.equal(joined.history,base.history+1);assert(!joined.pending);
   assert.equal(joined.atoms.length,n);assert.equal(joined.bonds.length,k);assert.equal(joined.pieces,1);
   assert(!joined.smiles.includes('.'));assert.equal(joined.picked[0].length,n);
   if(mode==='naphthalene'){
     assert.equal(joined.smiles,'c1ccc2ccccc2c1');
     assert.equal(joined.bonds.filter(b=>b.order===2).length,5);
   }
   const fixed=base.atoms.slice(flip?6:0,flip?12:6);
   for(const atom of fixed){
     const kept=joined.atoms.find(v=>v.id===atom.id);
     assert(kept);assert(Math.hypot(kept.x-atom.x,kept.y-atom.y)<1e-7);
   }
   await key('Control+z');const undo=await state();
   assert.deepEqual(undo.data,base.data);assert.equal(undo.mark,base.mark);
   await key('Control+y');assert.deepEqual((await state()).data,joined.data);
   await key('Escape');await key('Control+0');
   const f=await save(mode),s=await save(mode,true);
   await closeSavedTab();const ev=p.waitForEvent('filechooser');await p.keyboard.press('Control+o');
   await(await ev).setFiles(f);await probe.until(p,()=>a.doc.atoms.size>0&&a.tabs.available());
   await key('Escape');await key('Control+0');
   const back=await state();assert.deepEqual(back.data,joined.data);
   assert.deepEqual((await save(mode+'-reopened',true)).buffer,s.buffer);
   assert.equal(back.smiles,joined.smiles);assert(!s.buffer.toString().includes('#397da9'));
   rows.push({mode,atoms:n,bonds:k,formula,smiles:back.smiles,undo:1,fixed:flip?2:1,reopened:true,matchingSVG:true});
 }
 const nope=await pick('overvalent');
 await cmd.click();await modal.waitFor();await frame();
 assert.equal(await apply.isDisabled(),true);assert.match(await modal.innerText(),/价态/);
 await key('Enter');assert.equal(await modal.count(),1);
 await key('Escape');assert.deepEqual(await state(),nope);
 if(output)await fs.writeFile(path.join(output,'join.json'),JSON.stringify(rows,null,1)+'\n');
 console.log(JSON.stringify(rows));
},{width:1440,height:900,scale:1.25});
