// Use the exact geometries and energies from the real TestOrbitalComparisons.
const assert=require('node:assert/strict'),path=require('node:path');
const probe=require('./browser-local.cjs'),{replay}=require('./quantum-replay.cjs');
if(!process.env.OPENDRAW_TEST_ORBITALS){console.log('Run TestOrbitalComparisons and TestOrbitalCoordinates.');process.exit(0);}
probe(async({p,frame})=>{
 p.setDefaultTimeout(8500);
 const setup=async (t,mode)=>{
   await t.settings.click();await t.mode.selectOption(mode);await t.settings.click();await t.calculate();
 };
 const shot=async name=>{
   await frame();if(process.env.QA_DIR)await p.locator('.dialog').screenshot({path:path.join(process.env.QA_DIR,name+'.png'),scale:'css'});
 };
 const t=await replay(p,['CCCCCC']);
 const hex=t.data.filter(r=>r.model.smiles==='CCCCCC');
 const options=async (area,idx='0')=>{
    const ref=area.getByLabel('基准行',{exact:true}),element=area.getByLabel('按元素汇总',{exact:true});
    assert(await element.locator('option[value=fragment]').isDisabled());
    await ref.selectOption(idx);await element.selectOption('fragment');
    const inputs=area.locator('.mo-fragment-map input'),button=area.locator('.mo-export-comparison');
    assert(await button.isDisabled());return {inputs,button,ref,element};
 };
 const read=async b=>{
   await p.evaluate(()=>replay.saved=null);
   await b.click();await p.waitForFunction(()=>!!replay.saved);
   const src=await p.evaluate(()=>replay.saved.data);
   const [heads,...content]=src.split('\r\n').filter(Boolean).map(s=>s.split('\t'));
   return content.map(c=>Object.fromEntries(heads.map((s,i)=>[s,c[i]])));
 };
 const archive=async()=>{
   const b=t.pane.getByRole('button',{name:'添加到档案',exact:true});await b.click();await frame();assert(await b.isDisabled());
 };
 await setup(t,'confs');await archive();
 const f=await options(t.pane);
 assert.equal(await f.inputs.count(),1);
 await f.inputs.first().fill('2,3');let data=await read(f.button);
 assert.equal(data.length,hex.length);
 const sum=i=>hex[i].result.charges[1]+hex[i].result.charges[2];
 assert.equal(+data[1]['Fragment delta (e)'],sum(1)-sum(0));assert.equal(data[1].Correspondence,'same atom list');
 assert.equal(+data[1]['Total delta (Eh)'],hex[1].result.energy-hex[0].result.energy);
 await t.conf.selectOption({index:1});await t.calculate();await archive();
 await p.keyboard.press('Escape');await t.pane.waitFor({state:'detached'});await frame();
 const {v,text}=await p.evaluate(async()=>{
   const {nativeText,parseDrawingText}=await import('./js/native-file.js');
   const text=nativeText(a.doc,D.fromJSON);
   a.replaceDoc(D.fromJSON(parseDrawingText(text)));a.editor.fit();a.ui.refresh();return {text,v:nativeText(a.doc,D.fromJSON)};
 });
 // A native reopen can reorder JSON fields. The result must be value-identical,
 // then the read-only comparison must also leave that reopened text unchanged.
 assert.deepEqual(JSON.parse(v),JSON.parse(text));
 await p.locator('#menubar button').getByText('分析',{exact:true}).click();
 await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
 await p.locator('[data-tab=calculations]').click();
 const area=p.locator('.qc-local-comparison');
 await area.locator(':scope > summary').click();
 const saved=await options(area);assert.equal(await saved.inputs.count(),2);
 await saved.inputs.first().fill('2, 3');data=await read(saved.button);
 assert.equal(data[1].Correspondence,'not assigned');assert.equal(data[1]['Fragment delta (e)'],'');
 await saved.inputs.nth(1).fill('2, 7');assert(await saved.button.isDisabled());
 assert.equal(await saved.inputs.nth(1).getAttribute('aria-invalid'),'true');
 await saved.inputs.nth(1).fill('2, 3');data=await read(saved.button);
 assert.equal(data[1].Correspondence,'user mapping');
 assert.equal(+data[1]['Fragment delta (e)'],sum(1)-sum(0));
 await shot('fragment-archive');
 assert.equal(await p.evaluate(async()=>(await import('./js/native-file.js')).nativeText(a.doc,D.fromJSON)),v);
 await p.keyboard.press('Escape');await p.locator('.qc-lab').waitFor({state:'hidden'});
 const other=await replay(p,['CCO','CCCCCC','O']);await setup(other,'structures');
 const {inputs,button}=await options(other.pane);assert.equal(await inputs.count(),3);
 await inputs.nth(0).fill('1-2');await inputs.nth(1).fill('2-3');
 await inputs.nth(2).fill('1-2');assert(await button.isDisabled());await inputs.nth(2).fill('');
 const pairs=await read(button);assert.equal(pairs[1]['Total delta (Eh)'],'');assert(pairs[1]['Interval delta (eV)']);
 assert.equal(pairs[1].Correspondence,'user mapping');assert.equal(pairs[2].Correspondence,'not assigned');
 await shot('fragment-live');
 console.log('Hexane conformers, assigned fragments, cross-molecule restrictions and unchanged archive verified.');
},{secure:true,width:1366,height:848,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
