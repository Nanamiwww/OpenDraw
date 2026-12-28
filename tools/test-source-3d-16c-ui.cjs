const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=process.env.OPENDRAW_TEST_3D,qa=process.env.QA_DIR;
if(!root){console.log('Set OPENDRAW_TEST_3D for the public CDK2 structures.');process.exit(0);}
const data=fs.readFileSync(path.join(root,fs.readdirSync(root,{recursive:true}).find(p=>p.endsWith('cdk2.sdf'))),'utf8');
const samples=data.split(/\$\$\$\$[ \t]*\r?\n/).slice(0,12);
require('./browser-local.cjs')(async({p,frame})=>{
 const selected=await p.evaluate(async samples=>{
   const {sourceItems,projectionReview}=await import('./js/projection-review.js');
   const {parseMolfile}=await import('./js/molfile.js');
   const pick=samples.find(s=>{
     const d=new D();io.addMolToDoc(d,parseMolfile(s));
     const [{check,item}]=sourceItems(d);
     return projectionReview(d,check,item).state==='stereo';
   });
   window.saved=null;
   be.openFile=async()=>({Name:'sample.mol',Text:pick});
   a.queueFileSave=async opts=>{window.saved=opts;return 'saved';};
   return pick;
 },samples);
 assert(selected);
 const shot=async name=>{if(qa)await p.locator('.dialog').screenshot({path:path.join(qa,'projected-'+name+'.png'),scale:'css'});};
 const menu=p.locator('#menubar button'),dlg=p.locator('.dialog'),click=s=>dlg.getByRole('button',{name:s,exact:true}).click();
 const inspect=async()=>{await menu.nth(3).click();await p.locator('#popups .mi').filter({hasText:'导入检查'}).first().click();await frame();};
 await menu.first().click();await p.locator('#popups .mi-label').getByText('导入',{exact:true}).hover();
 await p.locator('#popups .mi').filter({hasText:'导入文件到画布'}).first().click();
 await p.waitForFunction(()=>a.doc.usedChecks().some(c=>c.items.some(x=>x.source3d)));
 await inspect();assert.match(await dlg.locator('.projection-row').innerText(),/\((?:R|S)\) → 未指定/);
 await shot('inspect');await click('原始三维 MOL…');
 await p.waitForFunction(()=>saved);
 const out=await p.evaluate(()=>saved.data);
 assert(!out.includes('> '));assert.equal(out.split('M  END')[0].split('\n').slice(3).join('\n'),
   selected.replace(/\r/g,'').split('M  END')[0].split('\n').slice(3).join('\n'));
 await click('标记为已核对');await click('关闭');await frame();
 await p.evaluate(()=>{window.saved=null;window.exportJob=a.exportAs('mol');});
 await dlg.locator('.projection-row').waitFor();assert.match(await dlg.innerText(),/立体标记变化/);await shot('export');
 await click('导入检查…');await dlg.locator('.projection-row').waitFor();
 assert.equal(await p.evaluate(()=>saved),null);
 await click('移除三维副本');await click('取消');assert.equal(await dlg.locator('.projection-row').count(),1);
 await click('移除三维副本');await click('确认移除');assert.equal(await dlg.locator('.projection-row').count(),0);
 await click('关闭');await p.keyboard.press('Control+z');await frame();
 assert(await p.evaluate(()=>a.doc.usedChecks()[0].items.some(x=>x.source3d)));
 await p.evaluate(()=>{window.exportJob=a.exportAs('sdf');});await dlg.locator('.projection-row').waitFor();await click('取消');
 await p.evaluate(()=>window.exportJob);assert.equal(await p.evaluate(()=>saved),null);
 const before=await p.evaluate(async()=>{
   const {nativeText}=await import('./js/native-file.js');
   window.insertable={Name:'structure.chemdoc',Text:nativeText(a.doc,D.fromJSON)};
   return JSON.stringify(a.doc.toJSON());
 });
 for(const button of ['取消','仅插入图稿']){
   await p.evaluate(()=>{window.imported=a.importFileData(insertable);});
   assert.match(await dlg.innerText(),/插入画布会省略原始三维副本。/);
   assert.equal(await dlg.getByRole('button',{name:'打开文件',exact:true}).count(),1);
   await click(button);await p.evaluate(()=>window.imported);await frame();
   if(button==='取消')assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),before);
 }
 const copies=await p.evaluate(()=>a.doc.usedChecks().flatMap(c=>c.items).filter(i=>i.kind==='3d').map(i=>!!i.source3d));
 assert.deepEqual(copies.sort(),[false,true]);
 console.log('Real editor file import, original CTAB, projection evidence after acknowledgement, no write on cancel, removal and undo passed.');
},{secure:true,width:1180,height:720,scale:1});
