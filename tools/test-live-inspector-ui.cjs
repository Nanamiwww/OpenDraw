const assert=require('node:assert/strict'),probe=require('./browser-local.cjs'),fs=require('node:fs');
probe(async({p,frame})=>{
 const ready=async()=>p.waitForFunction(()=>document.querySelector('.live-panel:not([data-pending]) [data-action=copy]:enabled'));
 const panel=p.locator('.live-panel');
 const file=fs.readFileSync('examples/esterification.chemdoc','utf8');
 await p.evaluate(f=>{
   if(!a.loadFileData({Name:'x.chemdoc',Text:f}))throw Error('fixture');
   a.editor.clearSelection();a.editor.fit();a.ui.refresh();
   window.orig=JSON.stringify(a.doc.toJSON());
   a.ui.menuActions().find(it=>it.label==='实时分子性质').run();
 },file);
 await ready();
 assert.equal(await panel.locator('[data-value=formula]').textContent(),'C2H4O2');
 assert.equal(await panel.locator('[data-value=NumHBD]').textContent(),'1');
 await panel.locator('[data-action=pin]').click();await ready();
 await panel.locator('[data-action=move1]').click();await ready();
 const formulas=()=>panel.locator('[data-value=formula]').allTextContents();
 assert.deepEqual(await formulas(),['C2H6O','C2H4O2']);
 assert.match(await panel.locator('.live-delta').innerText(),/\+H2 −O/);
 assert.equal(await panel.locator('.live-delta sub').first().textContent(),'2');
 assert.match(await panel.locator('.live-delta').innerText(),/−?-[0-9.]+ Da/);
 assert(await p.evaluate(()=>!a.dirty&&a.editor.sel.atoms.size===3&&JSON.stringify(a.doc.toJSON())===orig&&!a.ui.modal));
 await p.evaluate(()=>{be.copyText=async t=>{window.copied=t;return true;}});
 await panel.locator('[data-action=copy]').click();
 assert.match(await p.evaluate(()=>window.copied),/C2H6O\tC2H4O2/);
 for(const [width,height] of [[960,600],[1440,900],[1280,720]]){
   await p.setViewportSize({width,height});await frame();
   assert(await p.evaluate(()=>{
     const e=document.querySelector('.live-panel');
     return e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().left>=document.querySelector('.document-area').getBoundingClientRect().right;
   }));
 }
 // A short live review occupies the same single column as a long
 // table. No outer gutter or second workspace reservation is allowed.
 const checkDock=async(side,width,height,dark)=>{
   await p.setViewportSize({width,height});
   await p.evaluate(({side,dark})=>{
     const page=document.documentElement,app=document.getElementById('app');
     app.dataset.dock=side;
     if(dark)page.dataset.theme='dark';else delete page.dataset.theme;
   },{side,dark});
   await frame();
   const state=await p.evaluate(()=>{
     const $=s=>document.querySelector(s),outer=$('#inspectorFloat'),inner=$('#inspector');
     const box=outer.getBoundingClientRect(),host=$('.workspace').getBoundingClientRect(),
       page=$('.document-area').getBoundingClientRect(),grip=$('.ins-grip').getBoundingClientRect();
     const css=getComputedStyle(outer),rule=getComputedStyle(inner),left=page.left>=box.right-1;
     return {seam:left?box.right-page.left:page.right-box.left,left,
       grip:grip.left+grip.width/2-(left?box.right:box.left),
       fill:[host.top-box.top,host.bottom-box.bottom],corners:[css.borderRadius,rule.borderRadius],
       shadow:css.boxShadow,rule:[rule.borderLeftWidth,rule.borderRightWidth],
       over:inner.scrollWidth-inner.clientWidth,scroll:document.body.scrollWidth-innerWidth};
   });
   const left=side==='left'&&width>=830;
   assert.equal(state.left,left);assert(Math.abs(state.seam)<1&&Math.abs(state.grip)<1,JSON.stringify(state));
   assert(state.fill.every(x=>Math.abs(x)<1));assert.equal(state.shadow,'none');
   assert.deepEqual(state.corners,['0px','0px']);assert.deepEqual(state.rule,left?['0px','1px']:['1px','0px']);
   assert(state.over<=1&&state.scroll<=1);
 };
 const saved=await p.evaluate(()=>[document.getElementById('app').dataset.dock,document.documentElement.dataset.theme]);
 for(const side of ['float','right','left'])for(const dark of [false,true])
   for(const [w,h]of [[1280,720],[960,600],[780,620],[580,480]])await checkDock(side,w,h,dark);
 for(const side of ['left','right']){
   await checkDock(side,1280,720,false);
   const grip=p.locator('.ins-grip'),box=await grip.boundingBox();
   const width=async()=>Math.round((await p.locator('#inspectorFloat').boundingBox()).width);
   const old=await width(),x=box.x+box.width/2,y=box.y+box.height/2;
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+(side==='left'?38:-38),y);await p.mouse.up();await frame();
   assert.equal(await width(),old+38);await grip.focus();
   await p.keyboard.press(side==='left'?'ArrowRight':'ArrowLeft');await frame();assert.equal(await width(),old+54);
   await p.keyboard.press('Home');await frame();assert.equal(await width(),old);
 }
 // Resizing the viewport can change the allowable maximum without
 // resizing the panel. Key, pointer and ARIA must use the same range.
 const grip=p.locator('.ins-grip');
 const limits=async()=>grip.evaluate(el=>{
   const bound=k=>Number(el.getAttribute('aria-value'+k));
   return {min:bound('min'),now:bound('now'),max:bound('max'),
     width:Math.round(document.getElementById('inspector').getBoundingClientRect().width)};
 });
 for(const w of [900,830,829,730,680,580,512,460]){
   await checkDock('float',w,574,false);
   const before=await limits();
   assert(before.min<=before.now&&before.now<=before.max&&before.now===before.width,JSON.stringify(before));
   if(w>=830)assert.equal(before.max,Math.floor(w*.36));
   await grip.focus();await p.keyboard.press('ArrowLeft');await frame();
   assert.equal((await limits()).now,Math.min(before.max,before.now+16));
   await p.keyboard.press('Home');await frame();
   const box=await grip.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-12,y,{steps:3});await p.mouse.up();await frame();
   assert.equal((await limits()).now,Math.min(before.max,before.now+12));
   await grip.dblclick();await frame();
   assert.deepEqual(await limits(),before);
 }
 await p.setViewportSize({width:1280,height:720});await frame();
 console.log('Inspector: eight viewport caps, pointer and keyboard direction, reset and ARIA passed.');
 await p.evaluate(([dock,theme])=>{
   const root=document.getElementById('app');if(dock)root.dataset.dock=dock;else delete root.dataset.dock;
   if(theme)document.documentElement.dataset.theme=theme;else delete document.documentElement.dataset.theme;
   a.editor.svg.focus();
 },saved);await frame();
 console.log('Live dock: 24 layouts, one full-height column, dark and light, both grip directions and Home passed.');
 // Live edits, rapid changes while the analysis worker is pending, undo.
 await p.evaluate(()=>{
   const atom=[...a.editor.sel.atoms].find(i=>a.doc.atoms.get(i).el==='O');
   for(const el of ['N','S','N'])a.history.run(()=>{a.doc.atoms.get(atom).el=el;a.doc.touch()});
 });
 await ready();assert.deepEqual(await formulas(),['C2H7N','C2H4O2']);
 await p.evaluate(()=>a.history.undo());await ready();
 assert.deepEqual(await formulas(),['C2H6S','C2H4O2']);
 await p.evaluate(()=>{a.ui.setInspectorHidden(true);a.ui.setInspectorHidden(false);});
 await ready();await p.evaluate(()=>a.newDoc());await frame();
 await panel.getByText('请先绘制或导入结构').waitFor();
 await p.evaluate(()=>a.history.run(()=>{a.doc.addAtom(0,0,{el:'O'})}));
 await ready();assert.deepEqual(await formulas(),['H2O']);
 await panel.locator('.ins-tab').nth(1).click();
 await panel.getByText('未发现明显问题').waitFor();
 assert.doesNotMatch(await panel.innerText(),/单击条目|距离和角度/);
 await p.evaluate(()=>a.history.run(()=>{
   const d=a.doc,c=d.addAtom(0,0);
   for(const [x,y] of [[3,0],[22,3],[0,24],[0,-24],[-24,0]])d.addBond(c.id,d.addAtom(x,y).id);
   d.addText(8,70,'Test');d.addText(8,70,'Test');
 }));
 await panel.locator('[data-kind=valence]').first().waitFor();
 assert.match(await panel.innerText(),/单击条目定位。距离和角度仅供核对。/);
 for(const kind of ['valence','overlap','length','angle','ink']){
   const b=panel.locator('[data-kind='+kind+']').first();
   assert(await b.count(),kind);
   await b.click();await frame();
   assert(await p.evaluate(()=>Object.values(a.editor.sel).some(s=>s.size>0)));
 }
 await p.evaluate(()=>a.history.undo());
 await panel.getByText('未发现明显问题').waitFor();
 await panel.locator('.live-close').click();
 assert(await p.evaluate(()=>!a.ui.pProps.hidden&&!document.querySelector('#app.reviewing')&&!a.ui.modal));
 // Verify the manual's fluorine/chlorine pair and the unrounded copy.
 await p.evaluate(f=>{
   if(!a.loadFileData({Name:'series.chemdoc',Text:f}))throw Error('series');
   a.editor.clearSelection();a.editor.fit();a.ui.refresh();
   a.ui.menuActions().find(it=>it.label==='实时分子性质').run();
 },fs.readFileSync('examples/series.chemdoc','utf8'));
 await ready();await panel.locator('[data-action=pin]').click();await ready();
 await panel.locator('[data-action=move1]').click();await ready();
 const diffs=panel.locator('.live-delta');assert.match(await diffs.innerText(),/\+16\.46 g\/mol[\s\S]*\+15\.9704 Da/);
 assert.equal(await diffs.locator('[title="+16.455 g/mol"]').count(),1);
 await panel.locator('[data-action=copy]').click();
 assert.match(await p.evaluate(()=>window.copied),/\+16\.455 g\/mol[\s\S]*\+15\.970449 Da/);
 console.log('Live properties, pin, navigation, copy, rapid edits, undo, tab isolation, responsive canvas and five check locations passed.');
 // A candidate correction is scoped to its document, current history and
 // exact bond. A displayed number is not an internal ID or a click target.
 const checks=async variant=>{
   await p.evaluate(variant=>{
     const d=new D();
     const first=d.addAtom(-20,0),last=d.addAtom(20,0);
     const b=d.addBond(first.id,last.id,{order:9});
     if(variant==='locked')d.editRules={locks:{bonds:[b.id]}};
     if(variant==='pin')d.editRules={pins:[first.id]};
     if(variant==='metal')last.el='Pt';
     if(variant==='label')d.addText(30,30,'Caption').panelFor=last.id;
     if(variant==='linked')d.addArrow(-40,20,0,20,{rxn:[[[first.id,0]],[],[[last.id,0]]]});
     if(variant==='hidden')d.addAtom(100,50,{el:'O'});
     a.replaceDoc(d);a.editor.clearSelection();a.ui.live.open('checks');a.ui.refresh();
   },variant);
   await panel.locator(':scope > .live-content .live-status').waitFor();
 };
 const offer=panel.locator('.live-correction button.btn'),issue=panel.locator('[data-kind=dative]');
 for(const variant of ['locked','pin','label','linked','metal']){
   await checks(variant);
   assert.equal(await issue.count(),variant==='metal'?0:1,variant);
   assert.equal(await panel.getByText('改为反应箭头',{exact:true}).count(),0,variant);
 }
 await checks('hidden');
 await issue.click();
 await p.evaluate(async()=>{(await import('./js/object-guards.js')).viewObjects(a.ui,'hide')});
 await panel.locator('.live-correction').waitFor({state:'detached'});
 assert.equal(await p.evaluate(()=>a.doc.bonds.size),1);
 await p.evaluate(async()=>{(await import('./js/object-guards.js')).viewObjects(a.ui,'all')});
 await offer.waitFor();
 await p.evaluate(()=>{
   const doc=new D();
   for(const y of [0,60])doc.addBond(doc.addAtom(-20,y).id,doc.addAtom(20,y).id,{order:9});
   a.replaceDoc(doc);a.ui.live.open('checks');
 });
 assert.deepEqual(await issue.locator('small').allTextContents(),['键 1','键 2']);
 await offer.nth(1).click();
 assert.deepEqual(await p.evaluate(()=>[[...a.doc.bonds.keys()],a.doc.arrows.values().next().value.y1]),[[3],60]);
 await p.evaluate(()=>a.history.undo());
 assert.deepEqual(await p.evaluate(()=>[...a.doc.bonds.keys()]),[3,6]);
 await checks('plain');
 assert.equal(await issue.locator('small').innerText(),'键 1');
 assert.equal(await offer.getAttribute('aria-describedby'),await issue.getAttribute('id'));
 assert.match(await panel.innerText(),/单击条目定位。/);
 assert.doesNotMatch(await panel.innerText(),/键 3|距离和角度/);
 await issue.click();
 assert.deepEqual(await p.evaluate(()=>[...a.editor.sel.bonds]),[3]);
 const before=await p.evaluate(()=>a.doc.toJSON());
 await p.evaluate(()=>{
   const fix=document.querySelector('.live-correction button.btn');
   a.history.begin();fix.click();a.history.cancel();
   a.ui.live.open('properties');fix.click();
 });
 assert.deepEqual(await p.evaluate(()=>a.doc.toJSON()),before);
 await panel.locator('[data-action=checks]').focus();
 await p.keyboard.press('Enter');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.action),'checks');
 await p.keyboard.press('Tab');await p.keyboard.press('Tab');
 assert(await offer.evaluate(b=>b===document.activeElement&&b.matches(':focus-visible')));
 const visibleFocus=await offer.evaluate(b=>{
   const root=document.documentElement,old=root.dataset.theme;
   const check=['light','dark'].map(theme=>{
     root.dataset.theme=theme;
     const css=getComputedStyle(b);
     return css.outlineStyle!=='none'&&parseFloat(css.outlineWidth)>=2&&css.outlineColor!==css.backgroundColor;
   });
   if(old)root.dataset.theme=old;else delete root.dataset.theme;
   return check;
 });
 assert.deepEqual(visibleFocus,[true,true]);
 await p.keyboard.press('Enter');await frame();
 const state=()=>p.evaluate(()=>[a.doc.atoms.size,a.doc.bonds.size,a.doc.arrows.size,a.editor.sel.arrows.size]);
 assert.deepEqual(await state(),[0,0,1,1]);
 await panel.getByText('未发现明显问题').waitFor();
 assert.doesNotMatch(await panel.innerText(),/配位键|单击条目|距离和角度|反应物和产物/);
 await panel.locator('[data-action=properties]').click();
 const props=p.locator('#pProps');
 await props.locator('.arrow-kind').waitFor();
 assert.equal(await panel.locator('.ins-name').innerText(),'对象属性');
 assert.equal(await panel.locator('.ins-tab.on,.ins-tab[aria-pressed=true]').count(),0);
 assert.equal(await panel.locator('[data-action=properties]').isDisabled(),true);
 assert.match(await panel.innerText(),/取消选择后返回性质对照/);
 assert.doesNotMatch(await panel.innerText(),/实时分子性质/);
 const back=panel.getByRole('button',{name:'返回属性面板',exact:true});
 assert(await back.evaluate(b=>b.getBoundingClientRect().right<=b.nextElementSibling.getBoundingClientRect().left));
 await p.evaluate(()=>a.editor.clearSelection());
 await panel.locator('[data-action=properties][aria-pressed=true]').waitFor();
 assert.equal(await panel.locator('.ins-name').innerText(),'实时分子性质');
 await p.evaluate(()=>a.history.undo());await frame();
 assert.deepEqual(await p.evaluate(()=>a.doc.toJSON()),before);
 await panel.getByText('改为反应箭头',{exact:true}).waitFor();
 await p.evaluate(()=>a.history.redo());await frame();
 assert.deepEqual((await state()).slice(0,3),[0,0,1]);
 await back.focus();await p.keyboard.press('Enter');
 assert(await p.evaluate(()=>document.activeElement===a.editor.svg));
 console.log('Dative review: display numbering, keyboard action, hidden/locked/stale guards, undo/redo and object-mode return passed.');
 // Unselected annotations never need a header-only card over the canvas.
 // A real dock stays put, and a live review can still open over an idle card.
 const floating=p.locator('#inspectorFloat');
 for(const kind of ['arrows','texts','graphics']){
   const id=await p.evaluate(kind=>{
     const d=new D(),item=kind==='arrows'?d.addArrow(-20,0,20,0):
       kind==='texts'?d.addText(0,0,'note'):d.addGraphic('rect',{x:0,y:0,w:20,h:12});
     document.getElementById('app').dataset.dock='float';
     a.replaceDoc(d);a.editor.clearSelection();a.ui.refresh();return item.id;
   },kind);
   await frame();
   assert(await floating.isHidden(),kind);
   assert(await p.evaluate(()=>!a.settings.inspectorHidden&&a.editor.viewRectScreen().width===a.editor.svg.getBoundingClientRect().width));
   await p.evaluate(([kind,id])=>{a.editor.sel[kind].add(id);a.editor.selectionChanged()},[kind,id]);
   await props.waitFor();
   assert(await p.evaluate(([kind,id])=>a.editor.sel[kind].has(id),[kind,id]));
   await p.evaluate(()=>{a.ui.live.open('properties')});
   assert.equal(await panel.locator('.ins-name').innerText(),'对象属性');
   await back.click();await props.waitFor();
   assert(await p.evaluate(([kind,id])=>a.editor.sel[kind].has(id),[kind,id]));
   await p.evaluate(()=>a.editor.clearSelection());await frame();
   assert(await floating.isHidden(),kind);
   await p.evaluate(()=>a.ui.live.open('checks'));await panel.waitFor();
   assert.equal(await panel.locator('[data-kind=dative],[data-kind=step]').count(),0);
   await back.click();await frame();
   assert(await floating.isHidden(),kind);
 }
 await p.evaluate(()=>{document.getElementById('app').dataset.dock='left'});
 await props.getByText('选中对象查看和编辑属性。').waitFor();
 await p.setViewportSize({width:800,height:620});await frame();
 assert(await floating.isHidden());
 await p.setViewportSize({width:1280,height:720});await frame();
 assert(await floating.isVisible());
 await p.evaluate(()=>{
   document.getElementById('app').dataset.dock='float';
   a.history.run(()=>a.doc.addAtom(80,80,{el:'N'}));
 });
 await props.locator('.ins-formula').waitFor();
 console.log('Idle float, arrow/text/shape selection, dock reservation, narrow layout and live review visibility passed.');
 // When an empty floating inspector wakes up, the first fit and the first
 // paste must use the final clear area, not the old full-width canvas.
 for (const width of [1280, 780]) {
   await p.setViewportSize({width,height:720});await frame();
   for (const hidden of [false,true]) {
     const actual=await p.evaluate(hidden=>{
       const ed=a.editor,card=document.getElementById('inspectorFloat');
       a.ui.setInspectorHidden(hidden,false);
       const reset=()=>{
         a.replaceDoc(new D());ed.clearSelection();a.ui.refresh();ed.zoom=1.5;ed.centerOn({x:0,y:0});
         if(card.getBoundingClientRect().width)throw Error('unexpected blank inspector');
       };
       reset();
       io.addMolToDoc(a.doc,io.smilesToMol('CCCCCCO'),{});
       ed.fit();a.ui.refresh();
       const b=ed.currentScene().bbox,r=ed.viewRectScreen(),svg=ed.svg.getBoundingClientRect();
       const offset=ed.toScreen({x:(b.x1+b.x2)/2,y:0}).x-r.width/2;
       reset();
       const arrow=new D();arrow.addArrow(0,0,60,0);
       const target=ed.toDoc(ed.viewRectScreen().width-20,180);
       a.history.run(()=>a.pasteFragment(arrow.toJSON(),target));
       const item=[...a.doc.arrows.values()][0],right=ed.toScreen({x:item.x2,y:item.y2}).x;
       return {offset,free:r.width,full:svg.width,shown:!!card.getBoundingClientRect().width,
         selected:ed.sel.arrows.has(item.id),margin:ed.viewRectScreen().width-right};
     },hidden);
     assert(Math.abs(actual.offset)<1,JSON.stringify(actual));
     assert.equal(actual.shown,!hidden);
     assert.equal(actual.free===actual.full,hidden);
     assert(actual.selected&&actual.margin>=16,JSON.stringify(actual));
   }
 }
 await p.setViewportSize({width:1280,height:720});await frame();
 await p.evaluate(()=>{a.ui.setInspectorHidden(false,false);a.ui.refresh()});
 console.log('First fit and pasted arrows stay clear of the floating inspector in both widths and visibility states.');
 const reaction=await p.evaluate(async text=>{
   const {reviewStructure}=await import('./js/structure-checks.js'),{buildScene}=await import('./js/render.js');
   const review=d=>reviewStructure(d,buildScene(d)).items.map(i=>i.code);
   const d=new D();d.addGraphic('rect',{x:0,y:0,w:20,h:12});d.addArrow(-20,40,20,40);
   const plain=review(d);d.addText(60,0,'note');d.addText(60,0,'note');
   const overlap=review(d);d.addAtom(-65,40,{el:'N'});const partial=review(d);
   const route=D.fromJSON(JSON.parse(text).drawing);
   const current=review(route);
   [...route.measurements.values()].find(r=>r.amount==='75').amount='70';route.touch();
   const altered=review(route);
   // Simulate stale links before document normalization removes them.
   route.atoms.clear();route.bonds.clear();route.touch();
   const stale=review(route);
   return {plain,overlap,partial,current,altered,stale};
 },fs.readFileSync('examples/linked-yield.chemdoc','utf8'));
 assert.deepEqual(reaction.plain,[]);
 assert(reaction.overlap.includes('ink')&&!reaction.overlap.includes('step'));
 assert(reaction.partial.includes('step'));
 assert(!reaction.current.includes('yield')&&reaction.altered.includes('yield'));
 assert(reaction.stale.includes('step')&&reaction.stale.includes('yield'));
 console.log('Illustration-only arrows, overlapping labels, incomplete reactions and stale worksheet/yield checks passed.');
}).catch(e=>{console.error(e);process.exitCode=1});
