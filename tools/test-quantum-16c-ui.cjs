// Run against TestOrbitalSeries outputs. Exercise the real command menu,
// archive, workers and rendering. Only the host responses and save dialog
// are supplied by this harness. No foreground windows or external services.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),probe=require('./browser-local.cjs');
const dir=process.env.OPENDRAW_TEST_ORBITALS;
if(!dir){console.log('Set OPENDRAW_TEST_ORBITALS to the integration output folder.');process.exit(0);}
const read=n=>JSON.parse(fs.readFileSync(path.join(dir,n+'.json')));
const input=(name,text)=>({name,buffer:Buffer.from(text),mimeType:'text/plain'});
const sample=(beta=false,i=0)=>['synthetic '+i,'SCF Done:  E('+(beta?'U':'R')+'B3LYP) = -10.4 A.U.',
 ' Alpha  occ. eigenvalues --   -0.57200  -0.23050',' Alpha virt. eigenvalues --    0.02500 0.07300',
 ...(beta?[' Beta occ. eigenvalues --   -0.57100',' Beta virt. eigenvalues --   0.02000 0.03000 0.07900']:[]),'Normal termination of Gaussian 16'].join('\n');
probe(async({p,frame})=>{
 p.setDefaultTimeout(11000);
 const body=p.locator('.orbital-pane'),control=n=>body.getByLabel(n,{exact:true}),button=n=>body.getByRole('button',{name:n,exact:true});
 const tab=body.locator('.q-analysis'),summary=body.locator('.mo-summary'),table=body.locator('.mo-comparison .mo-table tbody tr');
 const edit=async n=>{await p.locator('#menubar button').getByText('分析',{exact:true}).click();await p.locator('#popups .mi-label').getByText(n,{exact:true}).click();await frame();};
 const open=async name=>{
   if(name)await p.evaluate(({model,result})=>{
     const d=new D();io.addMolToDoc(d,io.smilesToMol(model.smiles));a.replaceDoc(d);a.editor.fit();
     window.calls=[];window.saved=null;window.failAt=null;window.behavior='pause';window.finish=null;
     window.go={main:{App:{HasOrbitalRuntime:async()=>true,HasOrbitalEngine:async()=>true,
      GenerateOrbitalConformers:async()=>JSON.stringify(model),
      CalculateOrbitals:async(id,text)=>{
        const j=JSON.parse(text);calls.push(j);
        if(calls.length>=window.failAt&&window.failAt){
          if(window.behavior==='pause')return new Promise(resolve=>window.finish=()=>resolve(JSON.stringify(result)));
          return JSON.stringify({error:'timeout'});
        }
        return JSON.stringify(result);
      },
      CancelOrbitals:async()=>{}
     }}};
     a.queueFileSave=async o=>{window.saved=o;return o.defaultName;};
   },read(name));
   await edit('分子轨道…');await body.waitFor();
 };
 const warning=()=>body.locator(':scope > .warntext').textContent();
 const ready=async()=>{
   await p.waitForFunction(()=>document.querySelector('.mo-result:not([hidden])')&&!document.querySelector('.mo-panel.pending')||
     document.querySelector('.orbital-pane > .warntext')?.textContent);
   await frame();assert.equal(await warning(),'');
 };
 const add=async(name,text,invalid=false)=>{
   await body.locator('input[type=file]').setInputFiles(input(name,text));
   await p.waitForFunction(()=>!document.querySelector('.mo-primary-controls select').disabled);
   if(invalid)assert(await warning());else assert.equal(await warning(),'');
 };
 const close=async()=>{await p.keyboard.press('Escape');await body.waitFor({state:'hidden'});await frame();};
 const save=async(kind='odmo',b=null)=>{
   await p.evaluate(()=>window.saved=null);
   if(!b)await control('导出').selectOption(kind);
   await (b||button('导出…')).click();
   await p.waitForFunction(()=>window.saved||document.querySelector('.orbital-pane > .warntext')?.textContent);
   assert.equal(await warning(),'');
   const file=await p.evaluate(()=>saved);
   assert(file.defaultName.endsWith('.'+kind));return file.data;
 };
 const tsv=()=>save('tsv',tab.getByRole('button',{name:'导出 TSV…',exact:true}));
 const shot=async name=>{
   await frame();
   if(process.env.QA_DIR)await p.locator('.dialog').screenshot({path:path.join(process.env.QA_DIR,'quantum-'+name+'.png'),scale:'css'});
 };
 const fp=()=>body.locator('.mo-panel canvas').evaluateAll(cs=>cs.map(c=>[c.width,c.height,c.toDataURL().length,c.toDataURL().slice(-60)]));
 const expand=async()=>{await tab.locator('summary').click();await tab.locator('.q-plot svg').waitFor();};
 await open('ndi');await button('计算').click();await ready();
 const originalTable=await save('tsv');assert.match(originalTable,/Geometry\tETKDGv3 \/ MMFF94s/);
 assert.match(await summary.textContent(),/当前构型/);await shot('start');await expand();
 await control('权重').selectOption('electron');await control('能量范围').selectOption('near');
 const dos=await tsv();assert.match(dos,/Gaussian/);assert.match(dos,/electron/);
 const svg=await save('svg',tab.getByRole('button',{name:'导出 SVG…'}));
 assert.match(svg,/DOS/);assert(!svg.includes('NaN'));assert(!svg.includes('undefined'));
 await shot('dos');
 await button('片段电荷').click();await control('原子序号').fill('1,2,2');assert.equal(await tab.locator('.q-analysis-actions button').count(),0);
 await control('原子序号').fill('1,2,4-6');assert.match(await tab.innerText(),/形式电荷/);
 assert.match(await tsv(),/Total|合计|charge/i);await shot('fragment');
 await button('几何与键级').click();await control('测量原子').fill('1, 2, 3, 4');assert.match(await tsv(),/WBO/);
 await button('轨道剖面').click();await tab.locator('.q-images canvas').first().waitFor();
 assert.match(await tab.innerText(),/0\.54/);
 await control('截面').selectOption('1');await control('原子对').fill('2, 2');
 assert.match(await tab.innerText(),/输入两个不同的原子序号/);
 assert.equal(await tab.getByRole('button',{name:'导出 TSV…'}).count(),0);
 await control('导出').selectOption('odmo');await p.evaluate(()=>window.saved=null);
 await button('导出…').click();await frame();
 assert.match(await warning(),/输入两个不同的原子序号/);
 assert.equal(await p.evaluate(()=>saved),null);
 await control('原子对').fill('3, 4');await control('截面位置').press('ArrowRight');
 const section=await tsv();assert.match(section,/Normalized spatial co-localization/);assert.match(section,/Line \(atom indices\)\t3\t4/);
 await shot('profile');
 await tab.locator('summary').click();
 await body.locator('.mo-panel canvas').first().press('ArrowRight');await frame();const fingerprint=await fp();await shot('before-save');
 const out=await save(),payload=JSON.parse(out).payload;
 assert.equal(payload.view.section.line,'3, 4');
 assert.equal(payload.view.section.axis,1);
 await button('添加到档案').click();await frame();assert(await button('添加到档案').isDisabled());
 await close();
 const before=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
 await p.evaluate(()=>{window.go={main:{App:{}}};});await open();
 await add('damaged.odmo',out.replace('OpenDraw-MO','OpenDraw-MX'),true);
 await add('project.odmo',out);await ready();
 assert(await button('计算').isDisabled());assert.equal(await control('已核对坐标、电荷和多重度').isChecked(),false);
 assert.equal(await button('添加到档案').count(),0);assert.equal(await p.evaluate(()=>calls.length),1);
 assert.equal(await save('tsv'),originalTable);
 await shot('after-read');console.log('Before and after',fingerprint,await fp());
 const again=await save();assert.equal(again===out,true,JSON.stringify([payload.view,JSON.parse(again).payload.view]));
 assert.deepEqual(await fp(),fingerprint);
 await add('partial.odmo',out.slice(0,-30),true);
 assert.deepEqual(await fp(),fingerprint);
 await expand();await button('轨道剖面').click();await tab.locator('.q-images canvas').first().waitFor();
 assert.equal(await control('截面').inputValue(),'1');assert.equal(await control('原子对').inputValue(),'3, 4');
 assert.equal(await tsv(),section);await close();
 assert.equal(before,await p.evaluate(()=>JSON.stringify(a.doc.toJSON())));
 await edit('化合物档案…');await p.locator('[data-tab=calculations]').click();
 const pane=p.locator('.qc-lab');
 const records=pane.locator('.qc-pick');
 assert.match(await records.getAttribute('title'),/^01\s+单点能\s+GFN2-xTB/);
 await pane.locator('.q-analysis summary').click();await pane.locator('.q-plot svg').waitFor();
 const importReplay=async text=>{
   const chooser=p.waitForEvent('filechooser');
   await pane.getByRole('button',{name:'核对 ODMO…'}).click();
   await (await chooser).setFiles(input('checked.odmo',text));await frame();
 };
 await importReplay(out.slice(0,-80));assert.equal(await pane.getByText('复绘轨道',{exact:true}).count(),0);
 await importReplay(out);await pane.getByText('复绘轨道',{exact:true}).click();await ready();
 assert.equal(await save(),out);await close();
 console.log('Replayed in a fresh viewer without xTB; traceable archive, same image and numeric exports.');
 await open('ethanol-opt');await control('任务').selectOption('opt');await control('介质').selectOption('water');await button('计算').click();await ready();
 assert.match(await summary.innerText(),/优化后构型/);assert.match(await summary.innerText(),/12\.61.*12\.78/);
 await shot('opt');await expand();await button('几何与键级').click();
 assert.match(await tsv(),/Aligned RMSD/);await shot('geometry');
 await button('添加到档案').click();await frame();await close();
 await edit('化合物档案…');await p.locator('[data-tab=calculations]').click();
 assert.match(await records.getAttribute('title'),/^01\s+几何优化\s+GFN2-xTB/);
 assert.equal(await records.getAttribute('title'),await records.locator('option:checked').textContent());
 await p.keyboard.press('Escape');await pane.waitFor({state:'hidden'});
 await open('benzene');await add('a.log',sample(false,1));await add('b.log',sample(false,2));
 const cmp=()=>save('tsv',body.locator('.mo-export-comparison')),initial=await cmp();assert.equal(await table.count(),2);
 await body.locator('summary').filter({hasText:'计算选项'}).click();await control('计算范围').selectOption('media');
 for(const n of [1,2]){
   await p.evaluate(n=>{calls.length=0;window.failAt=n;},n);
   await button('计算').click();await p.waitForFunction(n=>calls.length===n,n);
   assert(await body.locator('.mo-export-comparison').isDisabled());
   await button('取消计算').click();await p.evaluate(()=>window.finish?.());await frame();
   assert.equal(await table.count(),2);assert.equal(await cmp(),initial);
 }
 await p.evaluate(()=>{calls.length=0;window.failAt=1;window.behavior='timeout';});
 await button('计算').click();await p.waitForFunction(()=>!document.querySelector('.mo-primary-controls select').disabled);
 assert.equal(await table.count(),2);assert.equal(await cmp(),initial);
 await p.evaluate(()=>{calls.length=0;window.failAt=null;});await control('计算范围').selectOption('one');
 await button('计算').click();await ready();assert.equal(await table.count(),3);
 await expand();await button('轨道剖面').click();await tab.locator('.q-images canvas').first().waitFor();
 assert.match(await tab.innerText(),/子空间共定位/);await shot('benzene');await close();
 // A full replay has its own source and cannot inherit a previous axis,
 // spin channel, color range or selected atoms from this window.
 const computeField=async (name,spin)=>{
   const {job,result}=read('field-'+name);
   await open('methyl');
   await p.evaluate(x=>window.go.main.App.CalculateOrbitals=async(id,text)=>{
     calls.push(JSON.parse(text));return JSON.stringify(x);
   },result);
   await add('coords.xyz',job.atoms.length+'\nexample\n'+job.atoms.map(a=>a.el+' '+a.xyz.join(' ')).join('\n'));
   await control('自旋多重度').selectOption(spin?'2':'1');
   await control('已核对坐标、电荷和多重度').check();
   if(spin)await control('任务').selectOption('spin');
   else{await body.locator('summary').filter({hasText:'计算选项'}).click();await control('静电势采样').check();}
   await button('计算').click();await ready();
   const actual=await p.evaluate(()=>calls.at(-1));
   assert.equal(!!actual.spinPolarized,spin);assert.equal(!!actual.esp,!spin);
   assert.deepEqual(actual.atoms,job.atoms);
 };
 await computeField('potential',false);await expand();await button('静电势').click();
 const scale=control('色标上限'),lock=control('锁定色标');
 assert(await scale.isDisabled());await lock.check();await scale.fill('0');
 assert.equal(await tab.locator('.q-analysis-actions button').count(),0);
 await scale.fill('0.14');const measured=await tsv(),fieldData=read('field-potential').result.esp;
 assert(measured.includes('Sample count\t'+fieldData.length));
 assert(measured.includes('Symmetric scale (a.u.)\t0.14'));
 assert(measured.includes('Locked\ttrue'));
 await shot('potential');
 const espFile=await save();assert.equal(JSON.parse(espFile).payload.view.lock,.14);
 await close();await open('methyl');await add('field.odmo',espFile);await ready();await expand();await button('静电势').click();
 assert.equal(await scale.inputValue(),'0.14');assert(await lock.isChecked());
 assert.equal(await tsv(),measured);assert.equal(await save(),espFile);await close();
 await computeField('methyl',true);await control('自旋通道').selectOption('β');await ready();
 await body.locator('summary').filter({hasText:'显示与出图'}).click();
 await control('左图').selectOption('spin');await ready();
 const spinFile=await save(),spinView=JSON.parse(spinFile).payload.view;
 assert.equal(spinView.spin,'β');assert.equal(spinView.field,'spin');await close();
 await open('benzene');await add('spin.odmo',spinFile);await ready();
 assert.equal(await control('自旋通道').inputValue(),'β');assert.equal(await control('左图').inputValue(),'spin');
 assert.equal(await save(),spinFile);
 assert.equal(await table.count(),2);
 const reference=control('基准行'),element=control('按元素汇总');
 assert((await reference.locator('option').count())>1);
 {
    await reference.selectOption('0');await element.selectOption('C');
    assert.deepEqual(await table.locator('td.mo-difference').allTextContents().then(a=>a.slice(0,2)),['0.000','0.000000']);
    const beta=await table.nth(1).locator('td.mo-difference').allTextContents();
    assert.deepEqual([beta[0],beta[1],beta[3]],['—','—','—']);
    const rows=(await cmp()).split('\r\n').filter(Boolean).map(l=>l.split('\t'));
    const find=s=>rows[0].indexOf(s);
    assert.equal(rows[1][find('Interval delta (eV)')],'0');assert.equal(rows[2][find('Interval delta (eV)')],'');
    assert.equal(rows[2][find('C delta (e)')],'');
 }
 await shot('spin');await close();
 console.log('ESP points, locked scale, spin channel, spin density, reference and element filters verified.');
 await open();await add('radical.log',sample(true));assert.equal(await table.count(),2);
 for(let i=1;i<=47;i++)await add('closed-'+i+'.log',sample(false,i));
 assert.equal(await table.count(),47);
 const cap=await cmp();assert.equal(cap.trim().split('\r\n').length,48);assert(!/[αβ]/.test(cap));
 console.log('Cancelled before/after a result, late host completion, timeout, retry, degenerate subspaces, paired eviction and TSV passed.');
},{secure:true,width:1366,height:840,scale:1});
