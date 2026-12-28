// Actual canvas, menu, undo, file chooser, export and browser recovery.
// The page-only clipboard replaces all system clipboard readers and writers.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs');
const root=path.resolve(__dirname,'..'),record=process.env.OPENDRAW_INK_OUTPUT;
const evidence=(name,data)=>{if(record) fs.writeFileSync(path.resolve(record,name),data,{flag:'wx'});};
probe(async({p,frame,closeSavedTab,initialize,waitForStartupRecovery})=>{
 p.setDefaultTimeout(12500);
 const key=async k=>{await p.keyboard.press(k);await frame();};
 const ready=async()=>{await probe.until(p,()=>a.tabs.available()&&!a.tabs.active.pendingFileSave&&!a.ui.modal);await frame();};
 const mouse=p.mouse,rect=await p.locator('.canvas-svg').boundingBox();
 const clear=async()=>{await mouse.move(rect.x+14,rect.y+14);await frame();};
 const fit=async()=>{await clear();await key('v');await key('Escape');await key('Control+0');await clear();};
 const shot=async n=>{if(record)evidence(n+'.png',await p.screenshot({clip:rect,animations:'disabled'}));};
 const save=async(name,fmt)=>{
   await ready();
   if(fmt){await key('Control+e');await p.locator('#export-format').selectOption(fmt);await frame();}
   const waiting=p.waitForEvent('download');if(fmt)await p.locator('.dialog .dfoot .primary').click();else await key('Control+Shift+s');
   const d=await waiting,buffer=fs.readFileSync(await d.path());
   await ready();const file=name+'.'+(fmt||'chemdoc');evidence(file,buffer);return {name:file,mimeType:'application/octet-stream',buffer};
 };
 const open=async item=>{
   await ready();const prev=await p.evaluate(()=>a.docEpoch),wait=p.waitForEvent('filechooser');
   await key('Control+o');await(await wait).setFiles(item);
   await probe.until(p,n=>a.docEpoch!==n&&a.doc.atoms.size>0,prev);await ready();await fit();
 };
 const menu=async label=>{await p.locator('#menubar button').getByText(label,{exact:true}).click();await frame();};
 const entry=label=>p.locator('#popups .mi').filter({has:p.locator('.mi-label').getByText(label,{exact:true})});
 const names=['置于顶层','置于底层','恢复默认层次'];
 const order=async(expected,choose=-1)=>{
   await menu('对象');
   const allowed=await Promise.all(names.map(n=>entry(n).isEnabled()));
   assert.deepEqual(allowed,expected);
   if(choose<0)await key('Escape');else {await entry(names[choose]).click();await frame();}
 };
 const state=async()=>p.evaluate(async()=>{
   const e=a.editor,g=e.currentScene().bondGeom;
   const model=a.doc.toJSON(),bonds=model.bonds;
   const front=bonds.filter(b=>g.get(b.id).overpass).map(b=>b.id),rear=bonds.filter(b=>g.get(b.id).cutBands).map(b=>b.id);
   const ids=a.doc.fragments().map(x=>{const r=io.identifiers(a.doc,x);return [r.smiles,r.inchi];});
   const lines=[...document.querySelectorAll('.layer-scene line')].map(l=>['x1','y1','x2','y2'].map(k=>l.getAttribute(k)));
   return {model,ids,front,rear,lines};
 });
 const undoCount=()=>p.evaluate(()=>a.history.undoStack.length);
 const select=async(id,t=.5)=>{
   const pt=await p.evaluate(([id,t])=>{
     const e=a.editor,g=e.currentScene().bondGeom.get(id),r=e.svg.getBoundingClientRect();
     const q=e.toScreen({x:g.a.x*(1-t)+g.b.x*t,y:g.a.y*(1-t)+g.b.y*t});return [r.x+q.x,r.y+q.y];
   },[id,t]);
   await mouse.move(...pt);await frame();await mouse.click(...pt);await frame();
   assert.deepEqual(await p.evaluate(()=>[...a.editor.sel.bonds]),[id]);
   return pt;
 };
 const highZoom=async id=>{
   // The centre belongs to the continuous foreground, even at maximum
   // magnification. The suspended bond remains editable on both sides.
   const [x,y]=await select(id);
   await key('Escape');await mouse.move(x,y);await p.keyboard.down('Control');
   await mouse.wheel(0,-3100);await p.keyboard.up('Control');
   await probe.until(p,()=>a.editor.zoom===16);await frame();
   await select(id);await key('Escape');
   for(const t of [.25,.75]){await select(id===front?rear:front,t);await key('Escape');}
   await fit();
 };
 const guard=async name=>{
   await menu('对象');await entry('锁定与隔离').hover();await entry(name).click();await frame();
 };
 // A single ten-membered ring with a central crossover. Neither stroke
 // is a stereo mark and the crossing is not an atom.
 const pts=[[-32,-13],[-13,-13],[13,13],[32,13],[43,0],[32,-13],[13,-13],[-13,13],[-32,13],[-43,0]];
 const scale=await p.evaluate(()=>a.editor.zpx);
 const xy=([x,y])=>[Math.round(rect.x+rect.width*.5+scale*x),Math.round(rect.y+rect.height*.45+scale*y)];
 await p.locator('#palette .tool[aria-label="单键"]').click();
 const stroke=async(from,to)=>{
   await mouse.move(...from);await frame();await mouse.down();
   await p.keyboard.down('Shift');await p.keyboard.down('Alt');
   await mouse.move(...to,{steps:5});await frame();await mouse.up();
   await p.keyboard.up('Shift');await p.keyboard.up('Alt');await frame();
 };
 for(let i=0;i<pts.length;i++)await stroke(xy(pts[i]),xy(pts[(i+1)%pts.length]));
 await fit();const start=await state();
 assert.equal(start.model.atoms.length,10);assert.equal(start.model.bonds.length,10);assert.equal(start.front.length,1);assert.equal(start.rear.length,1);
 const [front]=start.front,[rear]=start.rear;
 const base=await save('base'),auto=await save('base','svg');
 assert.equal(JSON.parse(base.buffer).version,1);await shot('automatic');
 await highZoom(front);
 const u=await undoCount();
 await select(start.model.bonds[0].id);await order([false,false,false]);await key('Escape');
 await key('Control+a');await order([false,false,false]);await key('Escape');
 assert.equal(await undoCount(),u);
 await select(rear,.25);await order([true,false,false],0);
 const shifted=await state();
 assert.deepEqual(shifted.ids,start.ids);
 assert.deepEqual(shifted.front,[rear]);assert.deepEqual(shifted.rear,[front]);
 const clean=structuredClone(shifted.model);clean.version=1;
 assert.equal(clean.bonds.find(b=>b.id===rear).crossingOrder,1);
 for(const b of clean.bonds)delete b.crossingOrder;
 assert.deepEqual(clean,start.model);assert.equal(await undoCount(),u+1);
 await order([false,true,true]);assert.equal(await undoCount(),u+1);
 await key('Control+z');assert.deepEqual(await state(),start);
 await key('Control+y');assert.deepEqual(await state(),shifted);
 await fit();await shot('moved');await highZoom(rear);
 const changed=await save('changed'),svg=await save('changed','svg');
 const packet=JSON.parse(changed.buffer);
 assert.deepEqual(packet.requires,['bondStacking']);assert.equal(packet.minimumReader,'2.0.0.2301');
 assert.equal(packet.drawing.version,2);assert.notDeepEqual(svg.buffer,auto.buffer);
 if(record)for(const fmt of ['pdf','emf','png','cdxml','cdx'])await save('changed',fmt);
 await closeSavedTab();await initialize();await open(changed);
 assert.deepEqual(await state(),shifted);assert.deepEqual((await save('reopened','svg')).buffer,svg.buffer);
 await select(rear);await order([false,true,true],2);await fit();
 assert.deepEqual(await state(),start);
 assert.deepEqual((await save('auto','svg')).buffer,auto.buffer);
 await key('Control+z');await fit();assert.deepEqual(await state(),shifted);
 await select(rear);await order([false,true,true],1);await fit();
 assert.deepEqual((await state()).front,[front]);
 await key('Control+z');await fit();assert.deepEqual(await state(),shifted);
 await select(front,.25);await guard('锁定选区');
 await key('Escape');await select(rear);await order([false,false,false]);
 await guard('全部解锁');await fit();
 assert.deepEqual(await state(),shifted);
 await select(rear);await guard('隐藏选区');await order([false,false,false]);
 await guard('显示全部对象');await fit();assert.deepEqual(await state(),shifted);
 // An explicit compatibility copy drops the visual override only.
 await menu('文件');await entry('保存兼容副本…').click();
 const dialog=p.locator('.dialog');await dialog.waitFor();
 assert.match(await dialog.innerText(),/交叉键层次/);
 const oldFile=p.waitForEvent('download');await dialog.locator('.dfoot .primary').click();
 const old=fs.readFileSync(await(await oldFile).path());
 assert.deepEqual(JSON.parse(old),start.model);
 evidence('compatible.chemdoc',old);await ready();assert.deepEqual(await state(),shifted);
 // Copy to the same page only, refusing real clipboard I/O.
 await key('Control+a');await key('Control+c');await probe.until(p,()=>window.writes>0);
 await key('Control+v');await probe.until(p,()=>a.doc.atoms.size===20);await frame();
 const copy=await state();assert.deepEqual(copy.ids,[...start.ids,...start.ids]);
 assert.equal(copy.model.bonds.filter(b=>b.crossingOrder===1).length,2);
 assert.equal(copy.front.length,2);assert(copy.front.every(id=>copy.model.bonds.find(b=>b.id===id)?.crossingOrder===1));
 await key('Control+z');await fit();assert.deepEqual(await state(),shifted);
 await select(rear);await order([false,true,true],1);await fit();
 const dirty=await state();assert.deepEqual(dirty.front,[front]);
 // Wait for a real IndexedDB backup, discard the page and use the
 // recovery menu. No call to a private restoration routine.
 await probe.until(p,async()=>{
   const rs=(await import('./js/recovery.js')).recoveryStore;
   if(rs.onDisk||be.desktop)throw Error('Browser test only');
   const item=(await rs.list()).find(t=>t.session===a.recSession&&t.state==='open');
   if(!item||!a.dirty)return false;
   const {parseDrawingText}=await import('./js/native-file.js');
   const raw=parseDrawingText(await rs.readObserved(item));
   return raw.requires?.includes('bondStacking')&&JSON.stringify(D.fromJSON(raw).toJSON())===JSON.stringify(a.doc.toJSON());
 },null,15000);
 const title=await p.evaluate(()=>a.fileName);
 await initialize();await waitForStartupRecovery();await ready();
 await menu('文件');await entry('历史与恢复').hover();await entry('恢复未保存的绘图…').click();
 const row=p.locator('.rv-row').filter({has:p.locator('.rv-name').getByText(title,{exact:true})});
 await row.first().waitFor();assert.equal(await row.count(),1);
 await row.locator('button.primary').click();await probe.until(p,()=>a.doc.atoms.size===10&&a.dirty);await ready();await fit();
 assert.deepEqual(await state(),dirty);
 assert.deepEqual((await save('recovered','svg')).buffer,auto.buffer);
 const stored=await save('recovered');await closeSavedTab();await open(stored);
 assert.deepEqual(await state(),dirty);
 // A protected amine at a 30-degree approach, next to another visible
 // element symbol. Check both ends of the shifted word and the remote rail.
 await closeSavedTab();await initialize();
 const r=await p.locator('.canvas-svg').boundingBox(),k=await p.evaluate(()=>a.editor.zpx);
 const chain=[[0,0],[-16.4,9.6],[-30,-3.2],[-20,-25],[-4,-29],[13,-25],[27.2,-8],[27.2,8],[15.2,19.2]]
   .map(([x,y])=>[Math.round(r.x+r.width*.5+k*x),Math.round(r.y+r.height*.43+k*y)]);
 await p.locator('#palette .tool[aria-label="单键"]').click();
 for(let i=1;i<chain.length;i++)await stroke(chain[i-1],chain[i]);
 const input=p.locator('input.label-edit');
 for(const [index,word] of [[0,'NHBoc'],[4,'O']]){
   await clear();await mouse.move(...chain[index]);await frame();
   await key('F2');await input.fill(word);await key('Enter');
 }
 await fit();const amine=await state();
 const glyphs=()=>p.evaluate(()=>{
   const ed=a.editor,r=ed.svg.getBoundingClientRect();
   const at=[...a.doc.atoms.values()].find(t=>t.label==='NHBoc');
   const l=ed.currentScene().labels.get(at.id);
   const pos=(x,y)=>{const q=ed.toScreen({x,y});return [r.left+q.x,r.top+q.y];};
   const text=[...document.querySelectorAll('.layer-scene tspan')].find(t=>t.textContent==='NHBoc');
   const letter=i=>{const b=text.getExtentOfChar(i);return pos(b.x+b.width/2,b.y+b.height/2);};
   const rail=[...a.doc.bonds.values()].find(b=>a.doc.atoms.get(b.a).x>at.x+25&&a.doc.atoms.get(b.b).x>at.x+25);
   return {fit:!!l.unfitted,id:at.id,anchor:pos(at.x,at.y),rail:rail.id,first:letter(0),mid:letter(2),last:letter(4)};
 });
 const goal=await glyphs();assert(goal.fit);
 await mouse.move(...goal.mid);await p.keyboard.down('Control');
 await mouse.wheel(0,-3100);await p.keyboard.up('Control');await probe.until(p,()=>a.editor.zoom===16);await frame();
 const at=await glyphs();
 await select(at.rail);await key('Escape');
 for(const loc of [at.anchor,at.first,at.last]){
   await mouse.move(...loc);await mouse.click(...loc);await frame();
   assert.deepEqual(await p.evaluate(()=>[...a.editor.sel.atoms]),[goal.id]);await key('Escape');
 }
 await clear();await shot('oblique-1600');
 await mouse.move(...at.last);await frame();await key('F2');assert.equal(await input.inputValue(),'NHBoc');
 await input.fill('OTBDMS');await key('Enter');assert.notDeepEqual((await state()).ids,amine.ids);
 await key('Control+z');assert.deepEqual(await state(),amine);
 // Import one folded chain through the real file picker. Local gaps must
 // survive when a remote extension takes the structure past 1,800 bonds.
 const folded=await p.evaluate(()=>{
   const d=new D();
   const atoms=[[-32,-32],[32,32],[32,-32],[-32,32],[-72,32],[-72,-420]].map(x=>d.addAtom(...x).id);
   const first=d.addBond(atoms[0],atoms[1]);d.addBond(atoms[1],atoms[2]);
   const second=d.addBond(atoms[2],atoms[3]);
   d.addBond(atoms[3],atoms[4]);d.addBond(atoms[4],atoms[5]);
   d.addBond(atoms[2],d.addAtom(190,-32).id);
   let tail=atoms.at(-1);
   for(let i=0;i<2200;i++){
     const row=Math.floor(i/55),col=row%2?54-i%55:i%55;
     const next=d.addAtom(-108-12.47*col,-420+22*row+7.2*(col%2)).id;
     d.addBond(tail,next);tail=next;
   }
   return {first:first.id,second:second.id,n:d.bonds.size,data:JSON.stringify(d.toJSON())};
 });
 const bigState=async()=>p.evaluate(([i,j])=>{
   const geo=a.editor.currentScene().bondGeom;
   return [a.doc.bonds.size,...[i,j].map(id=>geo.get(id).items.length),a.doc.bonds.get(i).crossingOrder||0];
 },[folded.first,folded.second]);
 await open({name:'extended-chain.chemdoc',mimeType:'application/octet-stream',buffer:Buffer.from(folded.data)});
 const original=[folded.n,2,1,0],swapped=[folded.n,1,2,1];
 assert.deepEqual(await bigState(),original);
 const beforeLarge=await save('chain-before','svg');
 const [mx,my]=await select(folded.second);await key('Escape');
 await mouse.move(mx,my);await p.keyboard.down('Control');
 await mouse.wheel(0,-1300);await p.keyboard.up('Control');await frame();
 await probe.until(p,()=>a.editor.zoom>1.25);await frame();await clear();await shot('chain-light');
 await select(folded.first,.25);const lastUndo=await undoCount();
 await order([true,false,false],0);
 assert.deepEqual(await bigState(),swapped);assert.equal(await undoCount(),lastUndo+1);
 await key('Control+z');assert.deepEqual(await bigState(),original);
 await key('Control+y');assert.deepEqual(await bigState(),swapped);
 await key('Escape');await select(folded.first);await key('Escape');await clear();
 const toggleDark=async()=>{await menu('视图');await entry('深色模式').click();await frame();await clear();};
 await toggleDark();assert.equal(await p.evaluate(()=>a.settings.darkMode),true);
 assert.deepEqual(await bigState(),swapped);await shot('chain-dark');
 await select(folded.first);await key('Escape');
 const afterLarge=await save('chain-after','svg'),largeFile=await save('chain-after');
 assert.notDeepEqual(beforeLarge.buffer,afterLarge.buffer);
 assert.equal(afterLarge.buffer.toString().match(/<line\b/g)?.length,folded.n+1);
 assert.doesNotMatch(afterLarge.buffer.toString(),/NaN|undefined|Infinity/);
 await toggleDark();await closeSavedTab();await open(largeFile);
 assert.deepEqual(await bigState(),swapped);
 assert.deepEqual((await save('chain-reopened','svg')).buffer,afterLarge.buffer);
 await select(folded.first);await order([false,true,true],2);await fit();
 assert.deepEqual(await bigState(),original);
 assert.deepEqual((await save('chain-reset','svg')).buffer,beforeLarge.buffer);
 console.log('Extended chain: canvas, dark mode, picking, undo, reset, native save and SVG readback passed for',folded.n,'bonds.');
 evidence('results.json',JSON.stringify({start,shifted,dirty,flags:{lock:true,hide:true,history:true,copy:true,compatible:true,recovery:true,reopen:true,hit1600:true,labelEdit:true}},null,2));
 console.log('Crossings and abbreviations: menu, picking, reset, isolation, clipboard, browser recovery, SVG and file readback passed.');
},{root,width:1440,height:900,scale:1.25,secure:true,init:p=>p.addInitScript(()=>{
 window.writes=0;
 const refuse=async()=>{window.writes++;throw Error('Page clipboard only');};
 Object.defineProperty(navigator,'clipboard',{configurable:false,value:{write:refuse,writeText:refuse,readText:async()=>''}});
})}).catch(e=>{console.error(e.stack?.slice(0,1180)||e);process.exitCode=1;});
