// Exercise the actual handlers from the data tab, menus, and keyboard.
// No installed profile, shell clipboard or desktop settings are involved.
const assert=require('node:assert/strict'),probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
 await p.evaluate(()=>{
   io.addMolToDoc(a.doc,io.smilesToMol('CCO.CN'));
   const rec=a.doc.addRecord('Group A',[['batch','B11']]);
   window.testID=rec.id;
   for(const atom of a.doc.atoms.values())atom.rec=rec.id;
   a.doc.touch();a.editor.fit();a.editor.sel.atoms=new Set([...a.doc.atoms.keys()].slice(0,3));
   a.settings.inspectorHidden=false;a.ui.refresh();a.ui.buildProps();
 });
 const state=()=>p.evaluate(()=>[a.doc.atoms.size,a.doc.bonds.size,a.doc.recordAtoms(testID).length,
   JSON.stringify(a.doc.toJSON()).includes('Group A'),a.doc.records.get(testID)?.props?.[0]?.[1]]);
 const original=await state();assert.deepEqual(original,[5,3,5,true,'B11']);
 const dlg=p.locator('.dialog'),button=(s)=>dlg.getByRole('button',{name:s,exact:true});
 const key=async k=>{await p.keyboard.press(k);await frame()};
 const close=async()=>{await dlg.waitFor({state:'hidden'});await frame()};
 const tab=p.locator('#ins-tab-data');
 const fromSide=async()=>{await tab.click();await p.locator('#ins-pane').getByRole('button',{name:'移除记录（保留结构）…',exact:true}).click()};
 const fromMenu=async()=>{
   await p.locator('#menubar button').getByText('结构',{exact:true}).click();
   await p.locator('#popups .mi-label').getByText('分子信息与分组',{exact:true}).hover();
   await p.locator('#popups .mi-label').getByText('移除记录（保留结构）…',{exact:true}).click();
 };
 const check=async()=>{await dlg.waitFor();await frame();assert.match(await dlg.innerText(),/1 条记录.*2 个结构/);
   assert.equal(await p.evaluate(()=>document.activeElement.innerText),'取消')};
 await fromSide();await check();
 await key('Enter');await close();assert.deepEqual(await state(),original);
 await fromMenu();await check();await key('Shift+Tab');await key('Tab');await key('Escape');await close();
 assert.deepEqual(await state(),original);
 await fromSide();await check();await p.evaluate(()=>a.doc.touch());await button('移除记录').click();await close();
 assert.deepEqual(await state(),original);
 await fromMenu();await check();await button('移除记录').click();await close();
 const cleared=await state();assert.deepEqual(cleared.slice(0,4),[5,3,0,false]);
 await key('Control+z');assert.deepEqual(await state(),original);
 await key('Control+y');assert.deepEqual((await state()).slice(0,4),[5,3,0,false]);
 await key('Control+z');assert.deepEqual(await state(),original);
 // The O atom of CCO still belongs to the same record as CN. The
 // dialog must count both structures, even though CCO is mainly B.
 await p.evaluate(()=>{
   const other=a.doc.addRecord('Group B',[['batch','B12']]);
   const atoms=[...a.doc.atoms.values()];
   for(const atom of atoms.slice(0,2))atom.rec=other.id;
   a.doc.touch();a.editor.sel.atoms=new Set(atoms.slice(3).map(t=>t.id));
   a.editor.selectionChanged();a.ui.refresh();a.ui.buildProps();
 });
 const members=()=>p.evaluate(()=>[...a.doc.atoms.values()].map(t=>a.doc.records.get(t.rec)?.name||'-'));
 const mixed=await members();assert.deepEqual(mixed,['Group B','Group B','Group A','Group A','Group A']);
 await fromMenu();await check();await button('移除记录').click();await close();
 assert.deepEqual(await members(),['Group B','Group B','-','-','-']);
 await key('Control+z');assert.deepEqual(await members(),mixed);
 // A single harmless information action remains the default. The destructive
 // button is intentionally first to exercise the initial focus fallback.
 await p.evaluate(()=>{
   window.danger=0;a.ui.openModal('测试',document.createElement('div'),[
    {label:'删除其余备份',run(){window.danger++}},{label:'关闭',defaultAction:true}]);
 });await frame();
 assert.equal(await p.evaluate(()=>document.activeElement.textContent),'关闭');
 await p.evaluate(()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,isComposing:true})));
 assert(await dlg.isVisible());await key('Enter');await close();assert.equal(await p.evaluate(()=>danger),0);
 const languages=await p.evaluate(async()=>{
   const {languages,useLanguage,tr}=await import('./js/i18n.js');
   const {menuCommands,findCommands}=await import('./js/command-search.js');
   const old=['归为一组','合并为一条记录…','拆为独立组','选择这一组','清除名称与字段','清空名称和数据（保留结构）'];
   const hits=[];
   for(const code of Object.keys(languages)){
     await useLanguage(code,false);
     const items=menuCommands(a.ui.menuDefs()),records=a.ui.recordItems().filter(v=>v!=='-');
     for(const [i,name] of old.entries()){
       const current=records[[0,0,1,2,3,3][i]];
       const match=findCommands(items,tr(name)).find(c=>c.item.label===current.label);
       if(!match||i>=4&&!match.item.explicitPick)throw Error(code+' '+name);
       hits.push([code,name]);
     }
   }
   await useLanguage('zh-CN',false);return hits.length;
 });
 assert.equal(languages,60);
 console.log('All 60 localized C14G record aliases, including explicit removal choice, passed.');
 await key('F1');await dlg.waitFor();await frame();
 assert(await button('关闭').isVisible());assert(!await button('关闭').evaluate(x=>x.classList.contains('primary')));
 await key('Escape');await close();
 console.log('Record members, selection scope, both entries, cancel, stale guard, undo/redo, keyboard default, IME and F1 passed.');
},{secure:true,width:1330,height:810}).catch(e=>{console.error(e);process.exitCode=1});
