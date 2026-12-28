// Headless desktop-size and narrow layout. Uses immutable public data, no QC binary.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {createHash}=require('node:crypto');
const dir=process.env.OPENDRAW_TEST_QC_PAIRS,shots=process.env.OD_PAIR_PROOF;
if(!dir){console.log('Set OPENDRAW_TEST_QC_PAIRS to run the real conformer comparison.');process.exit(0);}
const files=require('./calculation-paired-samples.json').slice(2);
require('./browser-local.cjs')(async({p,frame})=>{
 await p.evaluate(()=>{
   io.addMolToDoc(a.doc,io.smilesToMol('CCCCC'),{center:{x:0,y:0}});
   a.editor.fit();a.editor.requestRender();a.ui.refresh();
 });
 const dlg=p.locator('.dialog:has(.notebook)'),pane=dlg.locator('.qc-lab');
 const field=name=>pane.getByLabel(name,{exact:true}),button=name=>pane.getByRole('button',{name,exact:true});
 const open=async()=>{
   await p.locator('#menubar button').getByText('分析',{exact:true}).click();
   await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
   await dlg.locator('[data-tab=calculations]').click();await pane.waitFor();await frame();
 };
 const apply=async()=>{await dlg.locator('.dfoot .primary').click();await dlg.waitFor({state:'hidden'});await frame();};
 const shot=async name=>{if(shots)await dlg.screenshot({path:path.join(shots,name+'.png'),scale:'css'});};
 const compare=async(current,ext)=>{
   await field('计算记录').selectOption(String(current));await frame();
   const ref=field('相对能参照');
   assert.equal(await ref.inputValue(),'');assert.equal(await ref.locator('option').count(),2);
   await ref.selectOption('0');await frame();
   const text=await pane.innerText(),sign=current?'+':'−';
   assert.ok(text.includes('Δε (eV)'));
   assert.ok(text.includes('当前记录 − 参照记录')&&text.includes('相对能参照'));
   assert.ok(text.includes('ΔE = '+sign+'0.8535 kcal/mol'),text);
   assert.ok(text.includes('ΔG = '+sign+'1.4466 kcal/mol'),text);
   assert.ok(text.includes(current?'97.44':'111.89'));
   assert.equal(await pane.locator('.qc-identity').innerText(),'结构 1 · '+(current?'02 正戊烷 GG':'01 正戊烷 TT'));
   assert.match(text,/总能量（FINAL SINGLE POINT ENERGY）\s+−197\./);
   assert.equal(await pane.locator('.qc-energy sub').textContent(),'h');
   assert.match(await dlg.locator('.nb-head small').innerText(),/精确质量 72\.0939 Da/);
   assert.match(await dlg.locator('.nb-head small').getAttribute('title'),/^72\.0939\d{2} Da$/);
   await field('格式').selectOption(ext);
   const pending=p.waitForEvent('download');await button('导出…').click();const f=await pending;
   assert.ok(f.suggestedFilename().endsWith('.'+ext));
   const full=await fs.readFile(await f.path(),'utf8');
   for(const item of files)assert.ok(full.includes(item.sha256));
   assert.doesNotMatch(full,/−/);
   assert.match(full,/Energy source[,\t]FINAL SINGLE POINT\r?\n/);
   for(const [label,value] of [['G - G_ref','1.44655'],['E - E_ref','0.85347']]){
     const row=full.split(/\r?\n/).find(s=>s.includes(label));
     assert.ok(row&&row.split(/[,\t]/)[1].startsWith((current?'':'-')+value),row);
   }
   for(const [width,height] of [[480,600],[780,680],[1350,870]]){
     await p.setViewportSize({width,height});await frame();
     for(const el of [pane,dlg.locator('.dbody')])
       assert.ok(await el.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
   }
 };
 await open();
 for(const [i,item] of files.entries()){
   const input=path.join(dir,item.file);
   assert.equal((await fs.stat(input)).size,item.bytes);
   const buffer=await fs.readFile(input);
   assert.equal(createHash('sha256').update(buffer).digest('hex'),item.sha256);
   await pane.locator('input[type=file]').setInputFiles({name:i?'GG.out':'TT.out',mimeType:'text/plain',buffer});
   await p.waitForFunction(()=>!document.querySelector('.qc-lab .qc-pick')?.disabled);await frame();
   assert.ok(await button('添加到档案').isEnabled());await button('添加到档案').click();await frame();
   await field('记录名称').fill(i?'正戊烷 GG':'正戊烷 TT');await frame();
 }
 await compare(0,'tsv');await compare(1,'csv');await shot('pentane-original');
 const thermal=pane.locator('details').filter({has:p.locator('summary').filter({hasText:'热化学'})});
 await thermal.locator('summary').click();await frame();
 const labels=await thermal.locator('tbody tr td:first-child').allTextContents();
 assert.ok(labels.includes('(H − U) / Eh')&&labels.includes('(G − E) / Eh'),labels);
 const masses=pane.locator('summary').filter({hasText:'原子质量'});
 assert.match(await masses.textContent(),/m \/ u/);
 for(const [width,height] of [[1280,800],[1366,768]]){
   await p.setViewportSize({width,height});await frame();
   const layout=await thermal.evaluate(section=>{
     const table=section.querySelector('.qc-table-wrap'),body=section.closest('.qc-body');
     const left=body.querySelector('.qc-coordinates'),data=body.querySelector('.qc-info');
     const decimals=[...table.querySelectorAll('.qc-decimal')].map(e=>{
       if(e.childNodes.length!==1||e.firstChild.nodeType!==3)throw Error('split decimal');
       const r=document.createRange();
       r.setStart(e.firstChild,0);r.setEnd(e.firstChild,e.textContent.split('.')[0].length);
       return r.getBoundingClientRect().right;
     });
     if(decimals.length<10)throw Error('missing decimal samples');
     return [table.scrollHeight-table.clientHeight,table.querySelectorAll('tbody tr').length,
       getComputedStyle(table.querySelector('tbody td:nth-child(2)')).textAlign,
       Math.max(...decimals)-Math.min(...decimals),getComputedStyle(left).position,
       left.offsetHeight<data.offsetHeight];
   });
   assert.ok(layout[0]<=1&&layout[1]>=10&&['end','right'].includes(layout[2])&&layout[3]<1&&
     layout[4]==='sticky'&&layout[5],JSON.stringify(layout));
   assert.ok(await thermal.getByRole('cell',{name:'298.15',exact:true}).isVisible());
   assert.equal(await thermal.getByRole('cell',{name:'−197.69139991',exact:true}).count(),1);
   await thermal.locator('tbody tr').last().scrollIntoViewIfNeeded();await frame();
   const pinned=await dlg.evaluate(d=>{
     const left=d.querySelector('.qc-coordinates').getBoundingClientRect(),viewport=d.querySelector('.dbody').getBoundingClientRect();
     return left.top>=viewport.top&&left.bottom<=viewport.bottom;
   });
   assert.ok(pinned);
   await shot('pentane-thermal-'+width);
 }
 await thermal.locator('summary').click();await frame();
 await p.setViewportSize({width:1350,height:870});
 await apply();
 const saved=p.waitForEvent('download');await p.keyboard.press('Control+s');
 const text=await fs.readFile(await (await saved).path(),'utf8'),obj=JSON.parse(text);
 assert.equal(obj.format,'OpenDraw.Document');assert.ok(obj.requires.includes('calculationDetails'));
 assert.doesNotMatch(text,/TT\.out|GG\.out|ORCA TERMINATED NORMALLY|[a-zA-Z]:\\\\Users/);
 const records=obj.drawing.notebook.flatMap(n=>n.calculations||[]);
 assert.deepEqual(records.map(r=>r.digest),files.map(f=>f.sha256));
 assert.deepEqual(records.map(r=>r.label),['正戊烷 TT','正戊烷 GG']);
 assert.ok(await p.evaluate(t=>a.loadFileData({Name:'pentane.chemdoc',Text:t}),text));await frame();
 const restored=await p.evaluate(()=>a.doc.notebook.flatMap(n=>n.calculations||[]));
 assert.deepEqual(restored,records);
 await open();await compare(1,'tsv');await compare(0,'csv');await shot('pentane-reopened');
 const validGG=await fs.readFile(path.join(dir,files[1].file),'utf8');
 await field('计算记录').selectOption('1');await frame();
 const scf=pane.locator('summary').filter({hasText:'来源与计算条件'});
 await scf.click();await frame();
 assert.match(await pane.innerText(),/D4\s+−0\.003867147\s+5431/);
 assert.match(await pane.innerText(),/gCP\s+0\.007893598\s+5435/);
 await scf.click();await frame();
 const missing=validGG.replace(/gCP correction\s+0\.007893598/,'');
 assert.notEqual(missing,validGG);
 await pane.locator('input[type=file]').setInputFiles({name:'synthetic-missing.out',mimeType:'text/plain',buffer:Buffer.from(missing)});
 await pane.locator('.qc-identity').filter({hasText:'预览'}).waitFor();await frame();
 await pane.locator('summary').filter({hasText:'来源与计算条件'}).click();await frame();
 assert.match(await pane.innerText(),/SCF · 总能量/);
 assert.ok(!await field('相对能参照').isVisible());
 await field('格式').selectOption('tsv');
 const receipt=p.waitForEvent('download');await button('导出…').click();
 const unavailable=await fs.readFile(await (await receipt).path(),'utf8');
 assert.match(unavailable,/scf-total/);assert.doesNotMatch(unavailable,/[EG] - [EG]_ref/);
 const inconsistent=validGG.replace('-197.691399911975','-197.690399911975').replace(/^Pressure +\.+.*atm$/m,'$&\n$&');
 assert.notEqual(validGG,inconsistent);
 await pane.locator('input[type=file]').setInputFiles({name:'synthetic-electronic-conflict.out',mimeType:'text/plain',buffer:Buffer.from(inconsistent)});
 await pane.getByText(/主结果与热化学表中的电子能不一致/).first().waitFor();
 await frame();
 const visible=await pane.innerText();
 assert.ok(visible.includes('5439')&&visible.includes('6314')&&visible.includes('暂不比较 ΔE 和 ΔG。'));
 assert.ok(!await field('相对能参照').isVisible());
 await shot('electronic-energy-conflict');
 for(const ext of ['csv','tsv']){
   await field('格式').selectOption(ext);
   const pending=p.waitForEvent('download');await button('导出…').click();
   const file=await pending,content=await fs.readFile(await file.path(),'utf8');
   assert.match(content,/Electronic energy conflict/);
   assert.doesNotMatch(content,/E - E_ref|G - G_ref/);
 }
 const dispute=validGG.replace('basis: def2-mTZVPP','basis: def2-SVP').replace('* xyz 0 1','*xyz -1 2 # charge');
 await pane.locator('input[type=file]').setInputFiles({name:'synthetic-settings.out',mimeType:'text/plain',buffer:Buffer.from(dispute)});
 await pane.locator('.qc-conflicts').waitFor();
 await frame();
 assert.ok(await button('添加到档案').isDisabled());
 await field('格式').selectOption('gjf');assert.ok(await button('导出…').isDisabled());
 const issue=await pane.innerText();
 assert.equal(await pane.locator('.qc-conflicts tbody tr').count(),3);
 assert.equal(await pane.locator('.qc-conflicts p.warntext').count(),1);
 const proof=pane.locator('.qc-output label.check');
 assert.ok(await proof.evaluate(w=>{
   const box=w.querySelector('input').getBoundingClientRect(),text=w.querySelector('span').getBoundingClientRect();
   return box.width>0&&box.width<25&&text.left-box.right>=0&&text.left-box.right<18;
 }));
 await proof.scrollIntoViewIfNeeded();await frame();
 await shot('settings-conflict');
 for(const item of ['第 223 行','第 194 行','第 226 行','第 4812 行','第 4813 行','def2-SVP','def2-mTZVPP','暂不比较 ΔE 和 ΔG。'])
   assert.ok(issue.includes(item),issue);
 assert.ok(!await field('相对能参照').isVisible());
 for(const ext of ['csv','tsv']){
   await field('格式').selectOption(ext);
   const pending=p.waitForEvent('download');await button('导出…').click();
   const file=await pending,content=await fs.readFile(await file.path(),'utf8');
   assert.match(content,/Basis conflict/);assert.match(content,/Charge conflict/);assert.match(content,/Multiplicity conflict/);
   assert.doesNotMatch(content,/E - E_ref|G - G_ref/);
 }
 await pane.getByText('我已核对原文，按输出的电荷和多重度归档。',{exact:true}).click();await frame();
 assert.ok(await button('添加到档案').isEnabled());
 await button('添加到档案').click();await frame();
 assert.ok(!await field('相对能参照').isVisible());
 await apply();
 const checkSaved=p.waitForEvent('download');await p.keyboard.press('Control+s');
 const copy=await fs.readFile(await (await checkSaved).path(),'utf8');
 assert.ok(await p.evaluate(t=>a.loadFileData({Name:'conflict.chemdoc',Text:t}),copy));await frame();
 const latest=await p.evaluate(()=>a.doc.notebook.flatMap(n=>n.calculations||[]).at(-1));
 assert.deepEqual(latest.analysis.sourceReview,{basis:[194,'def2-SVP'],state:[226,-1,2,4812]});
 assert.equal(latest.assignment.declaredMultiplicity,1);assert.equal(latest.assignment.declaredCharge,0);
 await open();await field('计算记录').selectOption('2');await frame();
 assert.ok(!await field('相对能参照').isVisible());assert.match(await pane.innerText(),/暂不比较 ΔE 和 ΔG/);
 await apply();
 // Keep this real final geometry and orbital occupation, but deliberately
 // insert a contradictory printed multiplicity before the selected line.
 await open();
 const duplicate=validGG.split('\n');
 assert.match(duplicate[4812],/Multiplicity\s+Mult/);
 duplicate.splice(4812,0,duplicate[4812].replace(/1\s*$/,'3'));
 await pane.locator('input[type=file]').setInputFiles({name:'synthetic-output.out',mimeType:'text/plain',buffer:Buffer.from(duplicate.join('\n'))});
 await pane.getByText(/末次 SCF.*自旋多重度/).first().waitFor();
 assert.match(await pane.innerText(),/第 4813 行为 3.*第 4814 行为 1/);
 assert.ok(await button('添加到档案').isDisabled());
 await field('格式').selectOption('inp');assert.ok(await button('导出…').isDisabled());
 await field('格式').selectOption('tsv');
 const waitReport=p.waitForEvent('download');await button('导出…').click();
 const report=await fs.readFile(await (await waitReport).path(),'utf8');
 assert.match(report,/Conflicting final SCF output\tmultiplicity\t3\t4813\t1\t4814/);
 assert.doesNotMatch(report,/[EG] - [EG]_ref/);
 await shot('last-scf-conflict');
 await pane.getByText('我已核对原文，按输出的电荷和多重度归档。',{exact:true}).click();
 await button('添加到档案').click();await frame();
 assert.ok(!await field('相对能参照').isVisible());
 await apply();
 const latestSaved=p.waitForEvent('download');await p.keyboard.press('Control+s');
 const outputText=await fs.readFile(await (await latestSaved).path(),'utf8');
 assert.ok(await p.evaluate(t=>a.loadFileData({Name:'output-state.chemdoc',Text:t}),outputText));await frame();
 const conflict=await p.evaluate(()=>a.doc.notebook.flatMap(n=>n.calculations||[]).at(-1));
 assert.deepEqual(conflict.analysis.sourceReview.outputState,[['multiplicity',4813,3,4814]]);
 assert.equal(conflict.assignment.declaredMultiplicity,1);
 // A previously archived record must retain values but cannot inherit a
 // current parse decision from a matching digest, flag or geometry.
 const earlier=JSON.parse(text);
 const oldAnalysis=earlier.drawing.notebook.find(n=>n.calculations?.length).calculations[0].analysis;
 delete oldAnalysis.scf;
 oldAnalysis.reviewRevision=1;
 assert.ok(await p.evaluate(t=>a.loadFileData({Name:'prior-rules.chemdoc',Text:t}),JSON.stringify(earlier)));await frame();
 await open();await field('计算记录').selectOption('0');await frame();
 assert.match(await pane.innerText(),/旧核对规则/);
 assert.ok(!await field('相对能参照').isVisible());
 await field('计算记录').selectOption('1');await frame();
 assert.ok(!await field('相对能参照').isVisible());
 await apply();
 assert.ok(await p.evaluate(t=>a.loadFileData({Name:'verified-pair.chemdoc',Text:t}),text));await frame();
 // These language/theme changes are confined to this disposable page.
 for(const [lang,theme] of [['de','dark'],['en','light'],['ja','dark']]){
   const names=await p.evaluate(async ({lang,theme})=>{
     const {useLanguage,tr}=await import('./js/i18n.js');
     await useLanguage(lang,false);document.documentElement.dataset.theme=theme;
     a.ui.menuActions().find(x=>x.cmd==='book').run();
     return ['任务','溶剂','色散校正','当前记录 − 参照记录','删除此记录','总能量'].map(v=>tr(v));
   },{lang,theme});
   await dlg.locator('[data-tab=calculations]').click();await pane.waitFor();
   await pane.locator('.qc-pick').selectOption('1');
   await pane.locator('.qc-comparison select').selectOption('0');await frame();
   assert.ok((await pane.locator('.qc-comparison').innerText()).includes(names[3]));
   assert.ok(await button(names[4]).isVisible());
   assert.ok((await pane.locator('.qc-energy').innerText()).includes(names[5]));
   assert.match(await pane.locator('.qc-delta').innerText(),/ΔG = \+1\.4466 kcal\/mol/);
   await pane.locator('.qc-deck summary').click();
   await field(names[2]).selectOption('D3BJ');await field(names[1]).selectOption('thf');
   await pane.locator('.qc-deck summary').click();
   await field(names[0]).selectOption('td');await frame();
   const notice=await pane.locator('.qc-issues').innerText();
   assert.ok(notice.includes(names[1])&&notice.includes(names[2]),notice);
   assert.ok(await field(names[1]).isVisible());
   assert.ok(await pane.locator('.qc-deck > .wf-tools button').isDisabled());
   await shot('pentane-'+lang+'-'+theme);
   for(const [width,height] of [[1280,800],[780,680],[480,600]]){
     await p.setViewportSize({width,height});await frame();
     const overflow=await dlg.evaluate(d=>[...d.querySelectorAll('.dbody,.qc-lab,.qc-info,.qc-comparison,.qc-record,.qc-deck,.qc-inputs,.qc-issues')]
       .filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
     assert.deepEqual(overflow,[],lang+' '+width+' px '+JSON.stringify(overflow));
   }
   await dlg.locator('.dfoot button:not(.primary)').click();await dlg.waitFor({state:'hidden'});
   await p.setViewportSize({width:1350,height:870});
 }
 console.log('ORCA TT/GG original pair passed. Two reference directions, both formats, 480/780/1350 px, protected save and reopen.');
},{secure:true,width:1350,height:870});
