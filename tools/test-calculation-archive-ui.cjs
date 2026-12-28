// Real browser, in-memory input, temporary downloads. No external engine.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const dir=process.env.OPENDRAW_TEST_QC_PUBLIC,proof=process.env.OD_GUIDE_PROOF;
const fixture=(name,text)=>({name,mimeType:'text/plain',buffer:Buffer.from(text)});
function log(triplet){
 const mo=triplet?[' Alpha occ. eigenvalues -- -8.0 -1.0 -0.8 -0.5 -0.3',' Alpha virt. eigenvalues -- 0.1',
  ' Beta occ. eigenvalues -- -8.0 -1.0 -0.8',' Beta virt. eigenvalues -- 0.01 0.1 0.4']:
  [' Alpha occ. eigenvalues -- -8.0 -1.0 -0.8 -0.5',' Alpha virt. eigenvalues -- 0.1 0.4'];
 return ['Gaussian 16, Revision C.01,','#P HF/STO-3G Opt Freq','------',' Charge = 0 Multiplicity = '+(triplet?3:1),
  ' Standard orientation:','----------',' Center Atomic Atomic Coordinates (Angstroms)',' Number Number Type X Y Z','----------',
  ' 1 6 0 0 0 0',' 2 1 0 1.1 0 0',' 3 1 0 -0.64 0.9 0','----------',
  ' SCF Done:  E('+(triplet?'UHF':'RHF')+') = -38.90 A.U.',' Optimization completed.',...mo,
  ' Frequencies -- 45.6 1300.0 2200.0','Normal termination of Gaussian 16'].join('\n');
}
require('./browser-local.cjs')(async({p,frame})=>{
 await p.evaluate(()=>{
   for(const [i,s] of ['[CH2]','[O][O]','O','FC(Cl)Br','c1ccccc1','C=Cc1ccc(C=C)cc1','CC=C'].entries())
     io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:i*250,y:0}});
   a.editor.fit();a.editor.requestRender();a.ui.refresh();
 });
 const dlg=p.locator('.dialog:has(.notebook)'),pane=dlg.locator('.qc-lab');
 const start=async()=>{
   await p.locator('#menubar button').getByText('分析',{exact:true}).click();
   await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
   await dlg.locator('[data-tab=calculations]').click();await pane.waitFor();await frame();
 };
 const shot=async name=>{if(proof)await dlg.screenshot({path:path.join(proof,'archive-'+name+'.png'),scale:'css'});};
 const field=name=>pane.getByLabel(name,{exact:true});
 const btn=name=>pane.getByRole('button',{name,exact:true});
 const add=btn('添加到档案'),confirm=pane.locator('label.check input'),file=pane.locator('input[type=file]');
 const read=async f=>{await file.setInputFiles(f);await p.waitForFunction(()=>!document.querySelector('.qc-lab .qc-pick')?.disabled);await frame();};
 const select=async v=>{await dlg.locator('.nb-head select').selectOption(String(v));await frame();};
 const save=async ext=>{
   await field('格式').selectOption(ext);
   const promise=p.waitForEvent('download');await btn('导出…').click();
   const f=await promise;assert.ok(f.suggestedFilename().endsWith('.'+ext));
   return fs.readFile(await f.path(),'utf8');
 };
 const fit=async()=>{
   for(const [width,height] of [[974,715],[620,657],[480,580],[1350,856]]){
     await p.setViewportSize({width,height});await frame();
     for(const e of [pane,dlg.locator('.dbody')]){
       const dimensions=await e.evaluate(x=>[x.clientWidth,x.scrollWidth]);
       assert.ok(dimensions[1]<=dimensions[0]+1,'Horizontal overflow: '+width+' '+dimensions);
     }
   }
 };
 await start();
 if(process.env.OPENDRAW_TEST_QC_SUPPLEMENT){
   const supplement=require('./calculation-scf-samples.json');
   await field('导入方式').selectOption('coordinates');
   for(const s of supplement.filter(v=>v.flip)){
     const bytes=await fs.readFile(path.join(process.env.OPENDRAW_TEST_QC_SUPPLEMENT,s.file));
     assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),s.sha256);
     await read({name:s.file,mimeType:'text/plain',buffer:bytes});
     await dlg.locator('.nb-note.warntext').filter({hasText:'破缺对称'}).waitFor();
     assert.ok(!await add.isVisible());assert.ok(await btn('导出…').isDisabled());
   }
   await field('导入方式').selectOption('match');
 }
 assert.equal(await field('自旋多重度').inputValue(),'3');
 await read(fixture('small-negative.log',log(false).replace('45.6','-0.001')));
 assert.match(await pane.innerText(),/最低振动频率 −0\.001 cm⁻¹，虚频（负值）1 个/);
 const modes=pane.locator('summary').filter({hasText:'最低振动频率'});
 assert.ok(await modes.evaluate(x=>x.classList.contains('warntext')));
 await modes.click();assert.match(await pane.innerText(),/不设阈值.*虚频个数不足以判定极小值或过渡态/);
 await read(fixture('zero.log',log(false).replace('45.6','0')));
 assert.match(await pane.innerText(),/最低振动频率 0 cm⁻¹，虚频（负值）0 个/);
 assert.ok(await modes.evaluate(x=>x.classList.contains('warntext')));
 await read(fixture('unrelated-path.log',log(false)));
 assert.ok(await add.isDisabled());assert.ok(await confirm.isVisible());
 await confirm.check();await add.click();
 await read(fixture('triplet.log',log(true)));
 assert.ok(await add.isEnabled());assert.ok(!await confirm.isVisible());
 assert.equal(await pane.locator('.qc-levels').count(),2);
 await add.click();await shot('triplet');
 await read(fixture('triplet2.log',log(true).replace('-38.90','-38.91')));
 await add.click();
 await field('相对能参照').selectOption('0');
 assert.match(await pane.innerText(),/ΔE = −6\.2751 kcal\/mol/);
 assert.match(await pane.innerText(),/未比较 ΔG（当前）：热化学数据缺失或相互矛盾/);
 assert.match(await pane.innerText(),/电子能（SCF）\s+−38\.91/);
 assert.match(await save('csv'),/Multiplicity,3\r\n/);
 assert.match(await save('tsv'),/Reference SHA-256/);
 await p.waitForFunction(()=>document.querySelector('.notebook .nb-note')?.textContent==='已导出 TSV');
 await field('相对能参照').selectOption('');
 assert.equal(await dlg.locator('.nb-note').textContent(),'','a reference change clears the table receipt');
 await p.evaluate(()=>{
   const original=a.queueFileSave;
   a.queueFileSave=async()=>{a.queueFileSave=original;throw Error('Export failed in test');};
 });
 await btn('导出…').click();
 await dlg.locator('.nb-note.warntext').filter({hasText:'Export failed in test'}).waitFor();
 await field('相对能参照').selectOption('0');
 assert.equal(await dlg.locator('.nb-note').textContent(),'Export failed in test','editing a reference must not erase the error');
 assert.match(await save('tsv'),/Reference SHA-256/);
 await field('格式').selectOption('gjf');await field('任务').selectOption('optfreq');
 await pane.locator('.qc-deck summary').click();
 await field('色散校正').selectOption('D3BJ');await field('溶剂').selectOption('thf');
 const labels=()=>field('溶剂').locator('option').allTextContents();
 const symbols=['H₂O','CHCl₃','DMSO','MeCN','PhMe','THF'];
 assert.deepEqual(await labels(),['气相',...symbols.map(s=>'SMD / '+s)]);
 await field('CPU 核数').fill('4');await field('总内存 (MB)').fill('2048');
 await frame();
 const fullyVisible=locator=>locator.evaluate(n=>{
   const box=n.getBoundingClientRect(),view=n.closest('.dbody').getBoundingClientRect();
   return box.top>=view.top-1&&box.bottom<=view.bottom+1;
 });
 assert.ok(await fullyVisible(pane.locator('.qc-deck')));
 await shot('deck');await fit();
 const status=dlg.locator('.nb-note');
 const gjf=await save('gjf');
 await p.waitForFunction(()=>document.querySelector('.notebook .nb-note')?.textContent==='已导出 GJF');
 assert.match(gjf,/%NProcShared=4\n%Mem=2048MB/);assert.match(gjf,/Opt Freq SCF=Tight EmpiricalDispersion=GD3BJ SCRF=\(SMD,Solvent=TetraHydroFuran\)/);
 assert.match(gjf,/\n0 3\nC/);assert.doesNotMatch(gjf,/unrelated-path/);
 // Keep incompatible values until explicitly corrected, including D3(BJ)
 // when switching methods. Do not leave an earlier valid preview on screen.
 const problems=pane.locator('.qc-issues'),exportBtn=btn('导出…');
 const settings=()=>Promise.all(['方法','自旋多重度','色散校正','溶剂'].map(s=>field(s).inputValue()));
 await pane.locator('.qc-deck summary').click();
 await field('方法').selectOption('M06-2X');
 assert.ok(await exportBtn.isDisabled()&&await field('色散校正').isEnabled());
 assert.equal(await status.textContent(),'','an invalid job must not show the earlier export receipt');
 assert.match(await problems.innerText(),/D3\(BJ\) .*B3LYP.*PBE0/);
 await pane.locator('.qc-deck summary').click();
 await field('任务').selectOption('td');
 await frame();
 assert.ok(await fullyVisible(pane.locator('.qc-deck')));
 assert.deepEqual(await settings(),['M06-2X','3','D3BJ','thf']);
 assert.ok(await field('溶剂').isVisible()&&await exportBtn.isDisabled());
 assert.doesNotMatch(await pane.innerText(),/#p |请选择气相/);
 for(const name of ['方法','自旋多重度','色散校正','溶剂']){
   assert.equal(await field(name).getAttribute('aria-invalid'),'true');
   assert.ok((await problems.innerText()).includes(name));
 }
 if(proof){
   await p.setViewportSize({width:1350,height:1170});await frame();
   await shot('td-conflicts');
 }
 await fit();
 await field('方法').selectOption('B3LYP');
 await field('自旋多重度').fill('1');
 await field('色散校正').selectOption('');
 assert.ok(await exportBtn.isDisabled());
 await field('溶剂').selectOption('');
 assert.ok(!await problems.isVisible()&&await exportBtn.isEnabled());
 assert.equal(await pane.locator('.qc-inputs [aria-invalid=true]').count(),0);
 assert.match(await pane.innerText(),/TD=\(Singlets,NStates=10\)/);
 await field('激发态数').fill('101');assert.ok(await exportBtn.isDisabled());
 await field('激发态数').fill('10');assert.ok(await exportBtn.isEnabled());
 await field('任务').selectOption('optfreq');await field('自旋多重度').fill('3');
 await field('色散校正').selectOption('D3BJ');await field('溶剂').selectOption('thf');
 assert.equal(await save('gjf'),gjf);
 await field('格式').selectOption('inp');
 assert.equal(await status.textContent(),'','a changed export format clears a stale receipt');
 assert.deepEqual(await labels(),['气相',...symbols.map(s=>'CPCM / '+s)]);
 assert.equal(await field('溶剂').inputValue(),'');assert.equal(await field('每进程内存 (MB)').inputValue(),'');
 await field('方法').selectOption('r2SCAN-3c');assert.ok(await field('色散校正').isDisabled());assert.ok(!await field('基组').isVisible());
 const inp=await save('inp');assert.match(inp,/! r2SCAN-3c TightSCF Opt NumFreq/);assert.doesNotMatch(inp,/def2|SMD|D3BJ/i);
 await field('方法').selectOption('PBE0');await field('任务').selectOption('tda');
 await field('激发态数').fill('7');await field('自旋多重度').fill('1');
 const changed=pane.getByText('新作业的电荷或多重度与原始值不同，请核对电子态。',{exact:true});
 assert.ok(await changed.isVisible());
 assert.ok(await field('方法').locator('option[value="HF"]').evaluate(x=>x.disabled));
 const tda=await save('inp');
 assert.match(tda,/%tddft\n  nroots 7\n  tda true\n  triplets false\nend/);
 await field('格式').selectOption('gjf');await field('溶剂').selectOption('');await field('色散校正').selectOption('');
 await field('任务').selectOption('td');
 const response=await save('gjf');assert.match(response,/TD=\(Singlets,NStates=7\)/);
 await fit();await shot('vertical');
 await field('任务').selectOption('sp');
 await field('自旋多重度').fill('3');assert.ok(!await changed.isVisible());
 await field('总电荷').fill('1');assert.ok(await changed.isVisible());
 // A late host response must not appear under a different structure.
 await field('总电荷').fill('0');
 await p.evaluate(()=>{
   const original=a.queueFileSave;
   a.queueFileSave=()=>new Promise(resolve=>{window.finishArchiveExport=()=>{
     a.queueFileSave=original;delete window.finishArchiveExport;resolve('test.gjf');
   };});
 });
 await exportBtn.click();
 await p.waitForFunction(()=>!!window.finishArchiveExport);
 await select(1);assert.equal(await field('自旋多重度').inputValue(),'');
 await p.evaluate(()=>window.finishArchiveExport());await frame();
 assert.equal(await status.textContent(),'','late receipt reached another structure');
 assert.ok(!await changed.isVisible());
 await field('自旋多重度').fill('3');
 for(const title of ['pm coordinates','已将单位切换为 pm']){
   await read(fixture('wrong-unit.xyz','2\n'+title+'\nO 0 0 0\nO 0 0 121\n'));
   assert.match(await dlg.locator('.nb-note').innerText(),/以 Å 表示/);
   assert.equal(await pane.locator('.qc-pick option').count(),0);
 }
 await read(fixture('ambiguous.xyz','2\nxyz\nO 0 0 0\nO 0 0 1.21\n'));
 assert.match(await pane.innerText(),/O1–O2.*1\.210 Å/);
 assert.ok(await add.isDisabled());await confirm.check();await add.click();
 await select(3);
 assert.equal(await field('导入方式').inputValue(),'review');
 await read(fixture('candidate.log',log(true)));
 assert.ok(!await add.isVisible());assert.ok(await btn('导出…').isDisabled());
 assert.equal(await pane.locator('.qc-identity').innerText(),'独立预览 · Gaussian');
 await confirm.check();const xyz=await save('xyz');assert.match(xyz,/Unassigned candidate geometry/);
 if(process.env.OPENDRAW_TEST_QC_CORPUS){
   const manifest=require('./calculation-public-samples.json');
   await select(5);
   for(const [mode,id] of [['review','b011'],['coordinates','b038']]){
     const log=path.join(process.env.OPENDRAW_TEST_QC_CORPUS,id+'.log');
     const hash=require('node:crypto').createHash('sha256').update(await fs.readFile(log)).digest('hex');
     assert.equal(hash,manifest.find(s=>s.id===id).sha256);
     await field('导入方式').selectOption('match');await read(log);
     assert.match(await dlg.locator('.nb-note').innerText(),/同位素或原子质量需核对/);
     assert.ok(!await add.isVisible()&&await btn('导出…').isDisabled());
     assert.equal(await pane.locator('.qc-pick option').count(),0);
     await field('导入方式').selectOption(mode);await read(log);
     assert.ok(!await add.isVisible()&&!await btn('导出…').isVisible());
     assert.ok(!await field('格式').isVisible()&&!await confirm.isVisible());
     assert.match(await pane.innerText(),/同位素或原子质量需核对/);
     assert.equal(await pane.getByText('13.0033548',{exact:true}).count(),10);
     assert.equal(await pane.locator('.qc-levels').count(),0);
     await shot('isotope-'+id);await fit();
     await btn('清空预览').click();await btn('确认清空').click();await frame();
   }
   await select(6);
   const source=await fs.readFile(path.join(process.env.OPENDRAW_TEST_QC_CORPUS,'s015.log'));
   assert.equal(require('node:crypto').createHash('sha256').update(source).digest('hex'),manifest.find(s=>s.id==='s015').sha256);
   const propene=source.toString('utf8'),scaled=propene.replace(/(Scaling factor for frequencies\s*=\s*)1\.000000000/i,(_,s)=>s+'0.950000000');
   assert.notEqual(scaled,propene);
   for(const text of [propene,scaled]){
     await read(fixture('propene.out',text));assert.ok(await add.isEnabled());await add.click();await frame();
   }
   await field('相对能参照').selectOption('0');
   assert.match(await pane.innerText(),/未比较 ΔG：热化学模型、频率处理或模式投影不一致/);
   const table=await save('csv');
   assert.match(table,/Frequency scale \(applied\),0\.95,5935/);
   assert.match(table,/E - E_ref/);assert.doesNotMatch(table,/G - G_ref/);
   await pane.locator('summary').filter({hasText:'热化学'}).click();
   assert.match(await pane.innerText(),/σ\(rot\) · C1/);
   await shot('thermal-control');await fit();
   // Translation of printed totals only, on an in-memory copy of ONE job.
   // Tests the sign and presentation, not a physical difference.
   const totals=[-117.838519450594,-117.83851945,-117.75360284,-117.75265863,-117.78265278];
   const scf=-117.83851945059367+.001;
   const shifted=propene.replace(/-\d+\.\d+/g,v=>totals.includes(+v)?(+v+.001).toFixed(v.split('.')[1].length):v)
     .replace('-117.838519451 Eh',scf.toFixed(9)+' Eh')
     .replace(/-117\.83851945059367 Eh\s+-3206\.54913 eV/,scf.toFixed(14)+' Eh '+(scf*27.2113834).toFixed(5)+' eV');
   assert.notEqual(shifted,propene);
   await read(fixture('propene-offset.out',shifted));assert.ok(await add.isEnabled());await add.click();await frame();
   await field('相对能参照').selectOption('0');
   assert.match(await pane.locator('.qc-levels').innerText(),/Δε \(eV\)/);
   assert.match(await pane.innerText(),/ΔE = \+0\.6275/);assert.match(await pane.innerText(),/ΔG = \+0\.6275/);
   assert.match(await save('csv'),/G - G_ref/);
   const changed=propene.replace(/(^ *(?:Final Gibbs free energy|G-E\(el\)) +\.\.\. +)([-\d.]+) Eh.*$/gmi,
     (_,prefix,v)=>prefix+(+v+.001).toFixed(8)+' Eh');
   assert.notEqual(changed,propene);
   await read(fixture('propene-conflict.out',changed));assert.ok(await add.isEnabled());await add.click();await frame();
   assert.match(await pane.innerText(),/热化学数据不完整或相互矛盾/);
   await field('相对能参照').selectOption('0');
   assert.match(await pane.innerText(),/ΔE = 0\.0000/);assert.doesNotMatch(await pane.innerText(),/ΔG =/);
   assert.match(await pane.innerText(),/未比较 ΔG（当前）：热化学数据缺失或相互矛盾/);
   for(const ext of ['tsv','csv']){
     const s=await save(ext);
     assert.match(s,/E - E_ref/);assert.doesNotMatch(s,/G - G_ref/);
     assert.match(s,/Check original output.*thermo/);assert.match(s,/G \(Eh\)/);
   }
   await shot('thermal-conflict');await fit();
   const scales=propene.replace(/(ScalHFX\s+\.+\s+)0\.540000/g,'$10.200000');
   assert.notEqual(scales,propene);
   await read(fixture('synthetic-exchange.out',scales));
   assert.match(await pane.innerText(),/末次 SCF 设置.*5282/);
   await add.click();await frame();
   assert.ok(!await field('相对能参照').isVisible());
   const isolated=await save('tsv');
   assert.match(isolated,/Check final SCF settings at lines\t5282/);
   assert.doesNotMatch(isolated,/[EG] - [EG]_ref/);
 }
 await select(0);await read(fixture('from-candidate.xyz',xyz));
 assert.ok(!await add.isVisible());assert.match(await pane.innerText(),/独立预览/);
 await read(fixture('echoed-candidate.log',log(true).replace('------','------\n OpenDraw - Unassigned candidate geometry')));
 assert.ok(!await add.isVisible());assert.match(await pane.innerText(),/独立预览/);
 await select(2);
 if(dir){
   await read(path.join(dir,'water_neutral_nbo_opt_freq.out'));
   await add.click();assert.match(await pane.innerText(),/2169\.7613/);
   await pane.locator('summary').filter({hasText:'热化学'}).click();
   await shot('thermal');await fit();
   await field('导入方式').selectOption('coordinates');
   await read(path.join(dir,'commercial_version.out'));assert.ok(!await add.isVisible());
   assert.ok((await save('tsv')).includes('Coordinates only, source line'));
   await select(4);await read(path.join(dir,'Benzene_opt_etsyms.log'));
   assert.ok(await add.isEnabled());await add.click();
   assert.match(await pane.locator('.qc-energy').innerText(),/激发态总能（CIS \/ TD-DFT #1）\s+−231\.769539246948/);
   await pane.locator('summary').filter({hasText:'激发态'}).click();
   await frame();
   assert.ok(await fullyVisible(pane.locator('details[open] .qc-table-wrap')));
   assert.ok(await fullyVisible(pane.locator('.qc-coordinates')));
   assert.equal(await pane.locator('td span[title="1.087369886"]').innerText(),'1.087370');
   const visibleTables=await pane.locator('.qc-table-wrap:visible').evaluateAll(tables=>
     tables.map(t=>[t.querySelectorAll('tbody tr').length,t.scrollHeight-t.clientHeight]));
   assert.ok(visibleTables.some(([n,d])=>n>5&&d<=1));
   await shot('excited');await fit();
   assert.match(await save('tsv'),/1\.087369886/);
 }
 await dlg.locator('.dfoot .primary').click();await dlg.waitFor({state:'hidden'});await frame();
 const original=await p.evaluate(()=>a.doc.notebook);
 const records=original.flatMap(r=>r.calculations||[]);
 assert.equal(records.length,(dir?6:4)+(process.env.OPENDRAW_TEST_QC_CORPUS?5:0));
 if(process.env.OPENDRAW_TEST_QC_CORPUS){
   // Unverified settings retain printed quantities without granting the
   // comparison protocol. Check this separately from a failed balance.
   assert.equal(records.filter(r=>r.analysis?.protocol?.balance).length,3);
   const suspect=records.filter(r=>r.analysis?.sourceReview?.settingsLines?.includes(5282));
   assert.equal(suspect.length,1);
   const evidence=suspect[0].analysis;
   assert.ok(evidence.thermal.g&&!evidence.protocol&&!evidence.settings.checked);
   assert.equal(records.filter(r=>r.analysis?.protocol&&!r.analysis.protocol.balance&&r.analysis.warnings?.includes('thermo')).length,1);
 }
 assert.deepEqual(records.slice(0,3).map(r=>r.multiplicity),[1,3,3]);assert.equal(records[0].assignment.canvasMultiplicity,3);
 assert.equal(records[0].assignment.declaredMultiplicity,1);assert.equal(records[3].assignment.canvasMultiplicity,null);
 const saved=p.waitForEvent('download');await p.keyboard.press('Control+s');
 const text=await fs.readFile(await (await saved).path(),'utf8');
 assert.ok(JSON.parse(text).requires.includes('calculationDetails'));
 assert.doesNotMatch(text,/unrelated-path|Normal termination|candidate\.log|input\.xyz|\.gbw|\.chk/);
 assert.ok(await p.evaluate(t=>a.loadFileData({Name:'synthetic.chemdoc',Text:t}),text));await frame();
 assert.deepEqual(await p.evaluate(()=>a.doc.notebook),original);
 // Simulate a pre-screening record with no mass field. Loading preserves
 // the stored numbers, but old output cannot be silently made into a deck.
 const legacy=JSON.parse(text);
 const previous=legacy.drawing.notebook.flatMap(r=>r.calculations||[])[0];
 assert.ok(previous.analysis.mass);delete previous.analysis.mass;
 assert.ok(await p.evaluate(t=>a.loadFileData({Name:'legacy.chemdoc',Text:t}),JSON.stringify(legacy)));await frame();
 await start();await select(0);await field('计算记录').selectOption('0');await frame();
 assert.match(await pane.innerText(),/旧记录未核对原子质量/);
 assert.equal(await field('格式').inputValue(),'tsv');
 assert.deepEqual(await field('格式').locator('option:enabled').evaluateAll(ns=>ns.map(n=>n.value)),['tsv','csv']);
 assert.match(await save('csv'),/Legacy record: atomic masses not checked/);
 assert.ok(!await field('相对能参照').isVisible());
 await field('计算记录').selectOption('1');await frame();
 assert.equal(await field('格式').locator('option:enabled').count(),5);
 assert.equal(await field('格式').inputValue(),'gjf');
 await field('格式').selectOption('inp');
 await field('计算记录').selectOption('0');await frame();
 assert.equal(await field('格式').inputValue(),'tsv');
 await field('计算记录').selectOption('1');await frame();
 assert.equal(await field('格式').inputValue(),'inp');
 await dlg.locator('.dfoot .primary').click();await dlg.waitFor({state:'hidden'});
 console.log('Archive UI passed: spin review, conditional comparisons, deck settings, CSV/TSV, standalone preview, narrow windows, protected readback and legacy mass restrictions.');
 if(process.env.OPENDRAW_TEST_QC_CORPUS)console.log('b011/b038 normal import denied and labelled preview only. s015 scaling derivative and conflicting thermochemistry retained delta E and suppressed delta G in the UI and exports.');
},{secure:true,width:1350,height:856});
