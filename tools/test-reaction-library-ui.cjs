const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
 const target='本机反应库…',library='本机化合物库…',dlg=p.locator('.dialog');
 const btn=name=>dlg.getByRole('button',{name,exact:true});
 const hit=dlg.locator('.rl-card'),arrow=dlg.locator('.rl-preview svg'),query=dlg.getByLabel('搜索反应',{exact:true});
 const add=async(name)=>{
  await p.locator('#menubar button').getByText('文件',{exact:true}).click();
  await p.locator('#popups .mi-label').getByText('本机资料库',{exact:true}).hover();
    await p.locator('#popups .mi-label').getByText(name,{exact:true}).click();await frame();
 };
 const file=async name=>({name:'private-catalog-source.'+name.split('.').at(-1),mimeType:'text/plain',buffer:await fs.readFile('examples/'+name)});
 const open=async()=>{await add(target);await dlg.locator('.reaction-library').waitFor();};
 const close=async()=>{await btn('关闭').click();await dlg.waitFor({state:'hidden'});};
 const snap=async name=>{await frame();if(proof)await dlg.screenshot({path:path.join(proof,'library-'+name+'.png'),scale:'css'});};
 const loaded=async n=>{
   await p.waitForFunction(n=>document.querySelectorAll('.rl-card').length===n&&(!n||document.querySelector('.rl-preview svg')),n,{timeout:9000})
     .catch(async e=>{console.log((await dlg.innerText()).slice(0,540));throw e;});
   await frame();
 };
 const choose=async(name,key,n)=>{
  await dlg.getByLabel('检索方式',{exact:true}).selectOption(name);await query.fill(key);await btn('搜索').click();await loaded(n);
 };
 const read=async()=>p.evaluate(async()=>{const db=await import('./js/reaction-catalog.js');return db.listReactions();});
 const upload=async list=>{await dlg.locator('input[type=file]').setInputFiles(list);await frame();};
 const store=async()=>{await btn('加入反应库').click();await btn('导入文件…').waitFor();await frame();};
 const count=async n=>{await loaded(n);assert.equal((await read()).length,n);};
 const role=async(v,n)=>{await dlg.getByLabel('角色',{exact:true}).selectOption(v);await loaded(n);};
 const targetFile=await file('allocation.chemdoc');
 assert.ok(await p.evaluate(t=>a.loadFileData({Name:'private-catalog-source.chemdoc',Text:t}),targetFile.buffer.toString()));
 const before=await p.evaluate(()=>[a.doc.atoms.size,a.doc.arrows.size,a.doc.measurements.size]);
 await open();
 await btn('加入画布反应').click();await loaded(3);
 assert.equal((await read()).length,0);
 await store();await count(3);await snap('reactions');
 await choose('exact','OCC',3);await role('out',1);await role('in',2);await role('agent',0);
 await role('all',3);await choose('pattern','[#6]=[#8]',2);
 await choose('similar','C=C',3);assert.match(await hit.first().innerText(),/1\.000/);
 await choose('exact','C=C',1);
 const title=dlg.locator('[data-field=title]');
 await title.fill('Hydration');await dlg.locator('[data-field=above]').fill('H2O');
 await dlg.locator('[data-field=yieldText]').fill('120');await btn('保存修改').click();
 assert.match(await dlg.locator('[role=alert]').innerText(),/百分数/);
 await dlg.locator('[data-field=yieldText]').fill('72.5');await btn('保存修改').click();await count(3);
 await query.fill('Hydration');await loaded(1);
 assert.equal(await dlg.locator('[data-field=above]').inputValue(),'H2O');
 await btn('组分加入化合物库').click();await dlg.locator('.rl-linked').first().waitFor();
 assert.equal(await dlg.locator('.rl-linked').count(),3);
 await snap('links');
 await btn('插入反应').click();await dlg.waitFor({state:'hidden'});await frame();
 const check=await p.evaluate(()=>[a.doc.atoms.size,a.doc.arrows.size,a.doc.measurements.size,
   [...a.doc.texts.values()].some(t=>t.arrowAnchor&&t.text==='H2O'),[...a.doc.arrows.values()].at(-1).rxn.length]);
 assert.equal(check[1],before[1]+1);assert.equal(check[2],before[2]+3);assert.deepEqual(check.slice(3),[true,3]);
 await p.keyboard.press('Control+z');await frame();assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,a.doc.arrows.size,a.doc.measurements.size]),before);
 await add(library);
 const text=dlg.getByLabel('搜索化合物',{exact:true});
 await dlg.locator('.library-results option').first().waitFor({state:'attached'});
 await text.fill('C2H6O');await btn('修改记录').click();
 await dlg.locator('.library-change input[type=text]').fill('Ethanol');await btn('保存修改').click();await frame();
 await text.fill('Ethanol');await dlg.locator('.library-results option').first().waitFor({state:'attached'});
 const save=p.waitForEvent('download');await btn('导出 SMILES…').click();
 assert.match(await fs.readFile(await (await save).path(),'utf8'),/^CCO Ethanol/);
 await btn('查找相关反应').click();await loaded(3);assert.equal(await query.inputValue(),'CCO');
 await query.fill('');await loaded(3);
 const smi={name:'demo.rsmi',mimeType:'text/plain',buffer:Buffer.from('[CH3:2][OH:3]>O>[CH2:2]=[O:3]')};
 await upload([await file('reaction-worksheet.rxn'),smi]);await loaded(2);await store();await count(5);
 await choose('exact','O',5);await role('agent',1);
 assert.ok((await hit.innerText()).includes('已映射'));
 await btn('插入反应').click();await dlg.waitFor({state:'hidden'});await frame();
 const map=await p.evaluate(()=>[...a.doc.arrows.values()].at(-1).rxn.map(side=>side.map(([,n])=>n)));
 assert.deepEqual(map,[[2,3],[0],[2,3]]);
 await p.keyboard.press('Control+z');await frame();await open();await count(5);
 const pending=p.waitForEvent('download');await btn('导出结果…').click();const f=await pending;
 if(proof)await f.saveAs(path.join(proof,'library-reactions.zip'));
 const archive=await fs.readFile(await f.path());
 assert.match(archive.toString(),/Reaction-005\.rxn/);
 assert.doesNotMatch(archive.toString(),/private-catalog|measurements|notebook|userName|routePlans/i);
 await btn('移除').click();await btn('确认移除').click();await count(4);
 const bad=Buffer.from(archive);bad[152]^=1;
 await upload([{name:'bad.zip',mimeType:'application/zip',buffer:bad}]);
 await p.waitForFunction(()=>document.querySelector('.reaction-library .warntext')?.textContent);
 assert.equal((await read()).length,4);
 await upload([{name:'backup.zip',mimeType:'application/zip',buffer:archive}]);await loaded(5);await store();await count(5);
 assert.equal((await read()).filter(r=>r.title==='Hydration'&&r.yieldText==='72.5').length,1);
 await close();await p.reload();await p.waitForFunction(()=>window.__app?.tabs.items);await p.evaluate(()=>{window.a=__app;});
 await open();await count(5);
 await close();
 {
 // Load a pre-fix index/value pair, also checked with 16C.
 const legacy=JSON.parse(await fs.readFile('tools/fixtures/wedge-reaction-legacy.json','utf8'));
 const check=await p.evaluate(async old=>{
   const storage=(await import('./js/local-database.js')).localStore('Reactions');
   const {catalogReactions,checkedReaction,saveReactions,listReactions,getReaction}=await import('./js/reaction-catalog.js');
   const id=old.meta.id;
   await storage.mutate((_,ops)=>ops.put(old.meta,old.value));
   const before=(await listReactions()).find(r=>r.id===id);
   const pristine=await storage.get(id);
   const recovered=await checkedReaction(old,{fields:old.meta});
   const duplicate=await saveReactions([recovered]);
   const original=await storage.get(id);
   const [plain]=await catalogReactions(old.value.replace(/ CFG=[13](?=[\s\S]*END REACTANT)/g,''),'rxn');
   if(plain.meta.id!==id)throw Error('Fixture must share the old address');
   // Interrupt the second write. Both the old key and its payload
   // must remain exactly as they were before the attempted migration.
   const put=IDBObjectStore.prototype.put;
   let writes=0,failed=false;
   IDBObjectStore.prototype.put=function(...args){
     const result=put.apply(this,args);
     if(this.transaction.db.name==='OpenDraw.Reactions'&&this.name==='index'&&++writes===2)this.transaction.abort();
     return result;
   };
   try{await saveReactions([plain]);}catch{failed=true;}
   finally{IDBObjectStore.prototype.put=put;}
   const rollback=await storage.get(id),empty=await storage.get(recovered.meta.id);
   const added=await saveReactions([plain,recovered]);
   const twice=await saveReactions([recovered,plain]);
   const distinct=await getReaction(recovered.meta.id),after=await getReaction(id);
   return {before,pristine,duplicate,original,writes,failed,rollback,empty,added,twice,distinct,after};
 },legacy);
 assert.equal(check.before.items[0].smiles,'');
 for(const key of ['pristine','original','rollback'])assert.deepEqual(check[key],legacy,key);
 assert.equal(check.duplicate,0);assert.equal(check.writes,2);assert.equal(check.failed,true);
 assert.equal(check.empty.meta,undefined);assert.equal(check.empty.value,undefined);
 assert.equal(check.added,1);assert.equal(check.twice,0);
 assert.equal(check.distinct.value,legacy.value);assert.notEqual(check.distinct.meta.id,legacy.meta.id);
 assert.equal(check.after.meta.items[0].smiles,legacy.meta.items[0].smiles);
 assert.equal(check.distinct.meta.items[0].smiles,'');
 console.log('Legacy index read-only search, duplicate restore, atomic rollback and collision recovery OK.');
 }
 console.log('IndexedDB, three-step preview, exact and SMARTS by role, similarity, linked compounds, rename, agents, maps, coefficients, backup restore, re-open OK.');
},{width:1180,height:790,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
