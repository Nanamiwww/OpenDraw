const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
probe(async({p,frame})=>{
 await p.evaluate(()=>{
   io.addMolToDoc(a.doc,io.smilesToMol('CC(=O)O'));a.editor.fit();a.ui.refresh();
   a.ui.menuActions().find(i=>i.label==='解离与分配…').run();
   a.queueFileSave=async o=>{window.saved=o;return o.defaultName};
 });
 const body=p.locator('.ion-pane'),btn=name=>p.getByRole('button',{name,exact:true});
 await body.locator('details:has(.ion-fit) summary').click();await body.locator('textarea').fill('pH,A\n3,1\n4,1\n5,1\n6,1\n7,1\n8,1');
 await btn('拟合 pKₐ').click();assert(await btn('采用拟合值').isDisabled());
 const table=Array.from({length:14},(_,i)=>i/2+2+'\t'+(.1+.8/(1+10**(4.65-i/2-2)))).join('\n');
 await body.locator('textarea').fill(table);await btn('拟合 pKₐ').click();
 assert.match(await body.innerText(),/4\.65\s+R² >0\.9999/);
 assert.match(await body.locator('.ion-fit-summary').getAttribute('title'),/R² >0\.9999999/);
 assert.match(await body.locator('.ion-fit-summary').innerText(),/RMSE \d(?:\.\d+)? × 10⁻[⁰¹²³⁴⁵⁶⁷⁸⁹]+/);
 if(process.env.QA_DIR)await body.locator('details:has(.ion-fit)').screenshot({
   path:require('node:path').join(process.env.QA_DIR,'titration-summary.png'),scale:'css'});
 await btn('采用拟合值').click();await btn('带入估算值').click();await frame();
 await p.locator('#ion-ph').fill('4.65');
 assert.match(await body.locator('.ion-output').innerText(),/50\.0%.*50\.0%.*log D/);
 await body.locator('select').last().selectOption('d');await btn('导出数据…').click();await frame();
 assert.match(await p.evaluate(()=>window.saved.data),/Wildman-Crippen[\s\S]*Residual/);
 const curve=k=>Array.from({length:14},(_,i)=>i/2+2+'\t'+(.1+.8/(1+10**(k-i/2-2)))).join('\n');
 await body.locator('textarea').fill(curve(4.6543));await btn('拟合 pKₐ').click();await btn('采用拟合值').click();
 const input=p.locator('#ion-pka');
 assert.equal(await input.inputValue(),'4.65');assert(Math.abs(Number(await input.getAttribute('title'))-4.6543)<1e-6);
 assert.match(await body.locator('.ion-output').innerText(),/50\.2%.*49\.8%/);
 await btn('导出数据…').click();await frame();
 const tsv=await p.evaluate(()=>window.saved.data);
 assert(Math.abs(Number(tsv.match(/pKa\t(\S+)\tfit/)[1])-4.6543)<1e-6);
 await input.fill('4.65123');assert.equal(await input.inputValue(),'4.65123');
 assert(!(await input.getAttribute('title')));await btn('采用拟合值').click();
 await body.locator('textarea').fill('');assert.equal(await p.locator('#ion-pka').inputValue(),'');
 await p.keyboard.press('Escape');await frame();
 await p.evaluate(()=>{
   const d=a.doc,ck=d.addCheck('=sample.sdf',[{kind:'cdxml',text:'',notes:[['left','table'],['bond',2]]}],[[...d.atoms.keys()][0]]);
   for(const atom of d.atoms.values())atom.chk=ck.id;d.touch();window.a.ui.showImportChecks();
 });
 await btn('导出检查报告…').click();await frame();
 const data=await p.evaluate(()=>saved.data);
 assert.match(data,/'=sample\.sdf/);assert.match(data,/未完整保留/);assert.match(data,/已简化/);
 console.log('Local pKa fit, invalidation, plots, log P source, export and classified import report passed.');
},{width:960,height:650}).catch(e=>{console.error(e);process.exitCode=1});
