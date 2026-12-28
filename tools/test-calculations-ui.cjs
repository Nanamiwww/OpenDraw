const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const dir=process.env.OPENDRAW_TEST_QC,mo=process.env.OPENDRAW_TEST_ORBITALS,runtime=process.env.OPENDRAW_TEST_3D;
const out=process.env.OD_GUIDE_PROOF;
const water=['3','private-testing-comment','O 0 0 0','H 0.964 0 0','H -0.24 0.92 0',''].join('\n');
const fixture=(name,text)=>({name,mimeType:'text/plain',buffer:Buffer.from(text)});
require('./browser-local.cjs')(async({p,frame})=>{
 const dlg=p.locator('.dialog:has(.notebook)'),pane=dlg.locator('.qc-lab'),tip=dlg.locator('.nb-note');
 const option=(label,value)=>pane.getByLabel(label,{exact:true}).selectOption(value);
 const btn=name=>pane.getByRole('button',{name,exact:true});
 const field=label=>pane.getByLabel(label,{exact:true});
 const picker=pane.locator('input[type=file]');
 const start=async()=>{
   await p.locator('#menubar button').getByText('分析',{exact:true}).click();
   await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
   await dlg.locator('[data-tab=calculations]').click();await pane.waitFor();await frame();
 };
 const snap=async name=>{if(out)await dlg.screenshot({path:path.join(out,'qc-'+name+'.png'),scale:'css'});};
 const download=async(ext,name)=>{
   await option('格式',ext);
   const saved=p.waitForEvent('download');await btn('导出…').click();await frame();
   if(await tip.isVisible()&&await tip.evaluate(el=>el.classList.contains('warntext')))console.log(ext,await tip.innerText());
   const f=await saved;
   assert.ok(f.suggestedFilename().endsWith('.'+ext));
   if(out&&name)await f.saveAs(path.join(out,'qc-'+name+'.'+ext));
   return fs.readFile(await f.path(),'utf8');
 };
 const add=()=>btn('添加到档案').click();
 const apply=async()=>{await dlg.locator('.dfoot .primary').click();await dlg.waitFor({state:'hidden'});await frame();};
 const pick=async i=>{await dlg.locator('.nb-head select').selectOption(String(i));await frame();};
 const press=async k=>{await p.keyboard.press(k);await frame();};
 const chooseFile=async f=>{await picker.setInputFiles(f);await p.waitForFunction(()=>!document.querySelector('.qc-lab input[data-number]:disabled'));await frame();};
 const missingVirtual=async()=>{
   const log=(await fs.readFile(path.join(dir,'benzene_freq.log'),'utf8')).split(/\r?\n/);
   const i=log.findLastIndex(l=>/Alpha\s+occ\. eigenvalues/.test(l));
   assert.ok(i>0&&/Alpha\s+virt\. eigenvalues/.test(log[i+1]));
   log.splice(i+1,1);
   return fixture('missing-virtual.log',log.join('\n'));
 };
 const readback=async()=>{
   const before=await p.evaluate(()=>a.doc.notebook);
   const saving=p.waitForEvent('download');await press('Control+s');
   const text=await fs.readFile(await (await saving).path(),'utf8');
   assert.ok(text.includes('"calculations"'));assert.doesNotMatch(text,/private-testing|private-name|login node|Entering Gaussian|ORCA TERMINATED/i);
   assert.ok(await p.evaluate(t=>a.loadFileData({Name:'calc.chemdoc',Text:t}),text));await frame();
   assert.deepEqual(await p.evaluate(()=>a.doc.notebook),before);
 };
 if(runtime){
   await p.exposeFunction('realGenerate',async(s,n)=>execFileSync(path.join(runtime,'python.exe'),['-B','internal/conformer/engine.py'],
     {encoding:'utf8',windowsHide:true,timeout:40000,input:JSON.stringify({smiles:s,count:n})}));
 }
 await p.evaluate(()=>{
   for(const [i,s] of ['O','CCO','COC','c1ccccc1','CC(=O)Oc1ccccc1C(=O)O'].entries())
     io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:245*i,y:0}});
   a.editor.fit();a.editor.requestRender();a.ui.refresh();
 });
 const initial=await p.evaluate(()=>JSON.stringify([a.doc.toJSON().atoms,a.doc.toJSON().bonds]));
 await start();
 await chooseFile(fixture('private-name.xyz',water));await pane.locator('canvas').waitFor();
 assert.ok(await btn('添加到档案').isEnabled());
 await require('./format-check.cjs')(p,pane.locator('.qc-deck select[aria-label="格式"]'),5,2);
 assert.deepEqual(await pane.locator('.qc-deck select[aria-label="格式"] option').evaluateAll(ns=>ns.map(n=>n.value)),['gjf','inp','xyz','tsv','csv']);
 assert.equal(await field('溶剂').inputValue(),'');
 assert.ok((await pane.locator('.method-details').innerText()).includes('作业设置'));
 await field('记录名称').fill('H₂O');
 const prompt=pane.locator('.qc-remove-question'),cancel=prompt.getByRole('button',{name:'取消',exact:true});
 assert.ok(await pane.locator('.qc-record-name').isVisible());
 await btn('清空预览').click();
 assert.ok(await prompt.isVisible()&&await btn('添加到档案').isDisabled());
 assert.match(await prompt.innerText(),/H₂O/);
 await cancel.click();
 assert.equal(await field('记录名称').inputValue(),'H₂O');
 assert.ok(await btn('添加到档案').isEnabled());
 await btn('清空预览').click();await btn('确认清空').click();await frame();
 assert.equal(await pane.locator('.qc-pick option').count(),0);
 assert.ok(!await pane.locator('canvas').isVisible());
 await chooseFile(fixture('private-name.xyz',water));
 await field('记录名称').fill('H₂O');await add();
 await option('方法','wB97X-D');await option('格式','inp');
 assert.equal(await field('方法').inputValue(),'');
 assert.equal(await field('方法').getAttribute('aria-invalid'),'true');
 assert.ok(await btn('导出…').isDisabled());
 await option('方法','PBE0');assert.ok(await btn('导出…').isEnabled());
 await option('格式','gjf');assert.equal(await field('方法').inputValue(),'wB97X-D');
 await option('计算记录','0');await field('总电荷').fill('1');
 await btn('导出…').click();await tip.filter({hasText:'自旋多重度'}).waitFor();
 await field('自旋多重度').fill('2');await option('方法','PBE0');await option('基组','def2-TZVP');
 const gjf=await download('gjf','water-cation');
 assert.match(gjf,/#p PBE1PBE\/Def2TZVP Opt SCF=Tight/);assert.match(gjf,/\n1 2\nO/);assert.doesNotMatch(gjf,/private/);
 const inp=await download('inp','water-cation');
 assert.match(inp,/! PBE0 def2-TZVP TightSCF Opt/);assert.match(inp,/\* xyz 1 2\nO/);
 const x=await download('xyz');assert.match(x,/OpenDraw \| Angstrom/);assert.doesNotMatch(x,/private/);
 await chooseFile(fixture('wrong.xyz',water.replace('O ','S ')));await tip.filter({hasText:'不符'}).waitFor();
 assert.equal(await pane.locator('.qc-pick option').count(),1);
 if(dir){
   await chooseFile(path.join(dir,'water_cation_nbo_opt.out'));
   assert.equal(await pane.locator('.qc-levels').count(),2);assert.ok(await pane.locator('.qc-state .warntext').isVisible());
   assert.ok(await btn('添加到档案').isDisabled());
   await pane.locator('.check input[type=checkbox]').check();
   await add();await snap('spin');
   const data=await download('tsv','spin');assert.match(data,/α\t5\t/);assert.match(data,/β\t4\t/);assert.doesNotMatch(data,/private/);
   await chooseFile(path.join(dir,'dvb_gopt_unconverged.out'));await tip.filter({hasText:'收敛'}).waitFor();
   await pick(1);await chooseFile(path.join(dir,'chelpg.out'));await add();await frame();
   await pick(2);await chooseFile(path.join(dir,'chelpg.out'));await tip.filter({hasText:'不符'}).waitFor();
   await pick(3);
   const before=await pane.locator('.qc-pick option').count();
   await chooseFile(await missingVirtual());await tip.filter({hasText:'轨道表'}).waitFor();
   assert.equal(await pane.locator('.qc-pick option').count(),before);
   await chooseFile(path.join(dir,'Benzene_opt_etsyms.log'));
   await field('记录名称').fill('Benzene');await add();await snap('benzene');
   await pick(4);await chooseFile(path.join(dir,'qmspeedtest_hf.out'));
   assert.equal(await pane.locator('.check input[type=checkbox]').isVisible(),false,'matching xyzfile and printed state');
   await add();await snap('aspirin');
   const geometry=await download('xyz','aspirin');assert.equal(Number(geometry.split('\n')[0]),21);
   for(const [width,height] of [[974,715],[620,657],[480,580]]){
     await p.setViewportSize({width,height});await frame();
     assert.ok(await pane.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
     assert.ok(await dlg.locator('.dbody').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   }
   await p.setViewportSize({width:1350,height:856});await frame();
 }
 if(runtime){
   await pick(0);
   await p.evaluate(()=>window.go={main:{App:{HasConformerRuntime:async()=>true,GenerateConformers:(_,s,n)=>realGenerate(s,n)}}});
   await pick(4);await p.evaluate(()=>delete window.go);await btn('生成坐标').click();
   await p.waitForFunction(()=>document.querySelector('.qc-lab .qc-pick')?.value==='-1'||document.querySelector('.nb-note.warntext')?.textContent,null,{timeout:45000});
   assert.equal(await tip.innerText(),'');
   const data=await download('gjf','aspirin');assert.equal(data.trim().split('\n').length,26);
   await add();
   console.log('Generated a real ETKDGv3 geometry in the browser via the local runtime.');
 }
 await apply();
 assert.equal(await p.evaluate(()=>JSON.stringify([a.doc.toJSON().atoms,a.doc.toJSON().bonds])),initial);
 const count=await p.evaluate(()=>a.doc.notebook.reduce((n,r)=>n+(r.calculations?.length||0),0));
 assert.equal(count,1+(dir?4:0)+(runtime?1:0));
 await press('Control+z');assert.equal(await p.evaluate(()=>a.doc.notebook.length),0);
 await press('Control+y');await readback();await start();await pick(0);
 assert.equal(await pane.locator('.qc-pick option').count(),dir?2:1);
 await btn('删除此记录').click();
 assert.equal(await pane.locator('.qc-pick option').count(),dir?2:1);
 assert.ok(await cancel.evaluate(el=>el===document.activeElement));
 await press('Escape');
 assert.ok(await dlg.isVisible()&&!await prompt.isVisible());
 assert.equal(await pane.locator('.qc-pick option').count(),dir?2:1);
 await btn('删除此记录').click();await cancel.click();
 assert.equal(await pane.locator('.qc-pick option').count(),dir?2:1);
 await btn('删除此记录').click();
 const staleConfirm=await btn('确认删除').elementHandle();
 await option('计算记录','0');await frame();
 assert.ok(!await prompt.isVisible());
 await staleConfirm.evaluate(el=>el.click());
 assert.equal(await pane.locator('.qc-pick option').count(),dir?2:1);
 await btn('删除此记录').click();await btn('确认删除').click();
 assert.equal(await pane.locator('.qc-pick option').count(),dir?1:0);
 assert.equal(await p.evaluate(()=>a.doc.notebook[0].calculations.length),dir?2:1);
 await dlg.locator('.dfoot').getByRole('button',{name:'取消',exact:true}).click();
 await dlg.getByRole('button',{name:'放弃修改并关闭',exact:true}).click();
 await dlg.waitFor({state:'hidden'});await frame();
 assert.equal(await p.evaluate(()=>a.doc.notebook[0].calculations.length),dir?2:1);
 await start();await pick(0);await option('计算记录','0');
 await btn('删除此记录').click();await btn('确认删除').click();
 await apply();
 assert.equal(await p.evaluate(()=>a.doc.notebook[0].calculations?.length??0),dir?1:0);
 await press('Control+z');
 assert.equal(await p.evaluate(()=>a.doc.notebook[0].calculations.length),dir?2:1);
 if(mo){
   const result=JSON.parse(await fs.readFile(path.join(mo,'benzene.json'),'utf8'));
   await p.evaluate(({model,result})=>{window.go={main:{App:{HasOrbitalRuntime:async()=>true,GenerateConformers:async()=>JSON.stringify(model),
     CalculateOrbitals:async()=>JSON.stringify(result)}}};a.editor.clearSelection?.();},result);
   await p.locator('#menubar button').getByText('分析',{exact:true}).click();
   await p.locator('#popups .mi-label').getByText('分子轨道…',{exact:true}).click();
   const panel=p.locator('.orbital-pane');
   await panel.waitFor();await p.evaluate(()=>delete window.go);
   await panel.getByLabel('结构',{exact:true}).selectOption({index:3});
   await panel.locator('.primary').click();
   await panel.locator('.mo-result:not([hidden])').waitFor();await panel.locator('.mo-save').getByText('添加到档案').click();
   await p.waitForFunction(()=>a.doc.notebook.some(r=>r.calculations?.some(v=>v.engine==='GFN2-xTB 6.8.0')));
   if(dir){
     const before=await panel.locator('.mo-table tr').count();
     await panel.locator('input[type=file]').setInputFiles(await missingVirtual());
     await panel.locator('.warntext').filter({hasText:'轨道表'}).waitFor();
     assert.equal(await panel.locator('.mo-table tr').count(),before);
     console.log('Gaussian with a missing virtual row rejected by both record and energy views.');
     await panel.locator('input[type=file]').setInputFiles(path.join(dir,'benzene_freq.log'));
     await panel.locator('.mo-table .btn').click();await frame();
     assert.equal(await panel.locator('.warntext').innerText(),'');
   }
   await press('Escape');
   const engines=await p.evaluate(()=>a.doc.notebook.flatMap(r=>r.calculations.map(s=>s.engine)));
   assert.ok(engines.includes('GFN2-xTB 6.8.0'));
   await readback();
 }
 console.log('Chemical records: menu, XYZ, validated spin, archives, calculator linking, export, undo, redo and save/reopen passed.');
},{secure:true,width:1350,height:856});
