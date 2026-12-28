const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  const boundary=await p.evaluate(async()=>{
    const {propertyFilter}=await import('./js/property-filter.js');
    const f=propertyFilter([{key:'x',min:'−0,5',max:'0'}],'C₂H₆O');
    const vals=[null,undefined,NaN,0,-0.5,.00001,-.501].map(x=>f.test({formula:'C2H6O',x}));
    return [vals,propertyFilter([],'Co').test({formula:'CO'}),propertyFilter([],'CO').test({formula:'CO'}),
      propertyFilter([{key:'x',min:'0,3.2',max:''}],'').invalid.length];
  });
  assert.deepEqual(boundary,[[false,false,false,true,true,false,false],false,true,1]);
  await p.evaluate(()=>{
    [...Array(27).fill('CCO'),'CCCC','C','CC(=O)O','c1ccccc1'].forEach((s,i)=>
      io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:i%6*120,y:Math.floor(i/6)*100}}));
    a.editor.fit();a.ui.refresh();
    be.copyText=async data=>window.copied=data;
    a.queueFileSave=async d=>{window.exported=d.data;return 'example';};
    a.ui.showAnalysis('compare');
  });
  const dlg=p.locator('.lab-dialog'),rows=dlg.locator('tbody tr'),scope=dlg.locator('.lab-bar select').first();
  const status=dlg.locator('.lab-status'),conditions=dlg.locator('.lab-condition');
  const prop=i=>conditions.nth(i).locator('select');
  const lo=i=>conditions.nth(i).locator('input').first(),hi=i=>conditions.nth(i).locator('input').last();
  const footer=dlg.locator('.dfoot button');
  const idle=async()=>{await p.waitForFunction(()=>document.querySelector('.lab-bar button:last-child')?.hidden&&document.querySelector('.lab-status').textContent);await frame();};
  await idle();assert.equal(await rows.count(),24);
  const init=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  await dlg.locator('.lab-filter-toggle').click();await lo(0).fill('45');await hi(0).fill('65');
  await dlg.locator('.lab-filter-add').click();await prop(1).selectOption('NumHBD');await lo(1).fill('1');
  assert.match(await status.innerText(),/28 \/ 31/);
  await dlg.locator('.lab-formula-search').fill('C₂H₆O');assert.match(await status.innerText(),/27 \/ 31/);
  await dlg.locator('.lab-pages button').last().click();assert.equal(await rows.count(),3);
  await footer.first().click();await footer.nth(1).click();
  const [copy,save]=await p.evaluate(()=>[copied,exported]);
  assert.equal(copy.trim().split('\r\n').length,28);assert.equal(save,'\uFEFF'+copy);
  assert(!copy.includes('C4H10'));assert(!copy.includes('C2H4O2'));
  await lo(0).fill('66');assert(await footer.first().isDisabled());assert.match(await status.innerText(),/下限/);
  await lo(0).fill('invalid');assert.equal(await lo(0).getAttribute('aria-invalid'),'true');assert.equal(await rows.count(),0);
  await lo(0).fill('45,0');assert.equal(await rows.count(),24);
  await dlg.locator('.lab-clear').click();assert.match(await status.innerText(),/31 \/ 31/);
  await dlg.locator('.lab-filter-toggle').click();await lo(0).fill('57');
  await dlg.locator('.lab-filter-add').click();await prop(1).selectOption('tpsa');await lo(1).fill('30');
  assert.equal(await rows.count(),1);
  if(process.env.QA_DIR)await dlg.screenshot({path:path.join(process.env.QA_DIR,'property-filter.png'),scale:'css'});
  await dlg.locator('.lab-select-results').click();
  assert.deepEqual(await p.evaluate(()=>[a.editor.sel.atoms.size,a.editor.sel.bonds.size]),[4,3]);
  await p.evaluate(()=>{a.ui.showAnalysis('search');});
  const input=dlg.locator('.lab-pattern'),format=dlg.locator('.lab-bar select').nth(1);
  await format.selectOption('SMILES');await input.fill('C(=O)O');
  await scope.selectOption('selected');assert.equal(await input.inputValue(),'C(=O)O');assert.equal(await format.inputValue(),'SMILES');
  await input.press('Enter');await idle();assert.equal(await rows.count(),1);
  await scope.selectOption('all');await idle();assert.equal(await rows.count(),1);
  assert.match(await status.innerText(),/1 \/ 31/);
  await footer.last().click();
  assert.equal(init,await p.evaluate(()=>JSON.stringify(a.doc.toJSON())));
  // Follow the distributed guide using the shipped series, including a
  // second numeric filter and the copy/save/locate actions.
  const file=await require('node:fs/promises').readFile(path.join(__dirname,'../examples/series.chemdoc'),'utf8');
  await p.evaluate(async Text=>{
    if(!await a.loadFileData({Name:'series.chemdoc',Text}))throw Error('series');
    a.editor.clearSelection();a.ui.showAnalysis('compare');
  },file);
  await idle();
  assert.equal(await rows.count(),6);
  await dlg.locator('.lab-filter-toggle').click();
  await lo(0).fill('150');await hi(0).fill('180');
  await dlg.locator('.lab-filter-add').click();await prop(1).selectOption('tpsa');await lo(1).fill('40');
  assert.equal(await rows.count(),2);
  await footer.first().click();await footer.nth(1).click();
  const [tsv,output]=await p.evaluate(()=>[copied,exported]);
  assert.equal(output,'\uFEFF'+tsv);assert.equal(tsv.trim().split('\r\n').length,3);
  assert.match(tsv,/C8H8O3/);assert.match(tsv,/C9H10O3/);
  if(process.env.QA_DIR)await dlg.screenshot({path:path.join(process.env.QA_DIR,'series-filter.png'),scale:'css'});
  await dlg.locator('.lab-select-results').click();
  assert.equal(await p.evaluate(()=>a.editor.sel.atoms.size),23);
  // Delay only the initial job message, never substitute calculated values.
  // While typing during a cold start the unfiltered list must not remain
  // actionable. Once ready the worker should use the latest filter.
  await p.evaluate(()=>{
    a.tabs.create({name:'Ions'});
    ['[NH4+]','[Cl-]','[Ca+2]','C[13C](=O)O'].forEach((s,i)=>
      io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:i*140,y:30}}));
    a.editor.clearSelection();a.editor.fit();a.ui.refresh();
    const send=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(...args){
      if(args[0]?.mode!=='compare')return send.apply(this,args);
      Worker.prototype.postMessage=send;
      window.resumeJob=()=>send.apply(this,args);
    };
    a.ui.showAnalysis('compare');
  });
  const query=dlg.locator('.lab-formula-search');
  const table=dlg.locator('.lab-view');
  assert.equal(await table.getAttribute('aria-busy'),'true');
  await query.fill('Cl⁻');await query.fill('H₄N⁺');
  assert.equal(await rows.count(),0);assert.match(await table.innerText(),/正在计算/);
  for(const el of [footer.first(),footer.nth(1),dlg.locator('.lab-select-results')])assert(await el.isDisabled());
  await p.evaluate(()=>resumeJob());await idle();
  assert.equal(await table.getAttribute('aria-busy'),null);
  assert.equal(await rows.count(),1);
  assert.equal(await rows.locator('.lab-mf sub').textContent(),'4');
  assert.equal(await rows.locator('.lab-mf sup').textContent(),'+');
  for(const [s,formula] of [['H4N+','H4N+'],['Cl⁻','Cl−'],['Cl-','Cl−'],['Ca²⁺','Ca²+'],['¹³C','C¹³CH4O2'],['C₁₃',null]]){
    await query.fill(s);
    assert.deepEqual(await rows.locator('.lab-mf').allTextContents(),formula?[formula]:[]);
  }
  await query.fill('');
  await dlg.locator('.lab-filter-toggle').click();
  await p.setViewportSize({width:960,height:600});
  const add=dlg.locator('.lab-filter-add');
  const fields=await conditions.first().locator('select option').count();
  assert.ok(fields>=14);
  for(let i=0;i<fields&&await add.isEnabled();i++)await add.click();
  await frame();
  assert.equal(await conditions.count(),fields);assert(await add.isDisabled());
  for(const height of [600,768,900]){
    await p.setViewportSize({width:960,height});await frame();
    await conditions.last().locator('select').evaluate(el=>el.scrollIntoView({block:'nearest'}));await frame();
    const bad=await dlg.locator('.lab-conditions').evaluate(list=>{
      const box=list.getBoundingClientRect();
      return [...list.children].some(item=>{
        const r=item.getBoundingClientRect();
        return r.bottom>box.top+.5&&r.top<box.bottom-.5&&(r.top<box.top-.5||r.bottom>box.bottom+.5);
      });
    });
    assert(!bad,'partial filter fields at '+height);
  }
  await footer.last().click();
  await p.evaluate(()=>{a.ui.showSpectra('hrms');});
  const mass=p.locator('.rx-dialog');
  await mass.locator('.rx-data tbody tr').first().waitFor();
  const cap=mass.locator('.rx-caption');
  assert.equal(await cap.textContent(),'H4N+');assert.equal(await cap.locator('sup').textContent(),'+');
  await mass.locator('.dfoot button').nth(3).click();
  const title=await p.evaluate(()=>new DOMParser().parseFromString(exported,'image/svg+xml').querySelector('text').textContent);
  assert.equal(title,'HRMS · H₄N⁺');
  await mass.locator('.dfoot button').last().click();
  // Stop before any value arrives, then after one real worker result.
  // Recalculate in place without reusing results from a partial run.
  const halt=dlg.locator('.lab-bar button:last-child'),retry=dlg.locator('.lab-retry');
  const freeze=async n=>p.evaluate(n=>{
    const send=Worker.prototype.postMessage;
    let count=0;
    Worker.prototype.postMessage=function(...args){
      const msg=args[0];
      if(n===0?msg?.mode==='compare':msg?.block&&++count>n){
        Worker.prototype.postMessage=send;
        window.halted=true;return;
      }
      return send.apply(this,args);
    };
    window.halted=false;
  },n);
  await p.evaluate(()=>{
    a.tabs.create({name:'Partial'});
    ['CCO','CC'].forEach((s,i)=>io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:140*i,y:30}}));
    a.editor.clearSelection();a.editor.fit();a.ui.refresh();
  });
  await freeze(0);await p.evaluate(()=>{a.ui.showAnalysis('compare');});
  await p.waitForFunction(()=>window.halted);
  await halt.click();
  assert.equal(await status.innerText(),'已停止 · 已处理 0 / 2 · 2 个结构缺少部分性质');
  assert(await retry.evaluate(b=>b===document.activeElement));
  const checkLocked=async()=>{
    for(const el of [footer.first(),footer.nth(1),dlg.locator('.lab-select-results')])assert(await el.isDisabled());
  };
  await checkLocked();
  await query.fill('C2H6O');await freeze(1);await retry.press('Enter');
  await p.waitForFunction(()=>window.halted);
  assert.equal(await rows.count(),0);await checkLocked();
  await halt.click();assert.equal(await rows.count(),1);
  assert.equal(await status.innerText(),'已停止 · 已处理 1 / 2 · 1 个结构缺少部分性质');
  assert.notEqual(await rows.locator('.lab-tpsa').textContent(),'—');
  await freeze(0);await retry.click();await p.waitForFunction(()=>window.halted);
  await halt.click();await checkLocked();
  assert.equal(await rows.locator('.lab-tpsa').textContent(),'—');
  assert.equal(await status.innerText(),'已停止 · 已处理 0 / 2 · 2 个结构缺少部分性质');
  await retry.click();await idle();
  assert(await retry.isHidden());assert(await footer.first().isEnabled());
  assert.equal(await query.inputValue(),'C2H6O');assert.equal(await rows.count(),1);
  assert.equal(await status.innerText(),'已显示 1 / 2 个结构');
  assert.notEqual(await rows.locator('.lab-tpsa').textContent(),'—');
  await footer.last().click();
  console.log('Stopped before row one, after one result and recovered without stale values');
  console.log('Cold worker, pasted charge and isotope typography, complete filter rows and charged-ion report passed');
  console.log('Guide example: two results, C8H8O3 and C9H10O3, 23 atoms selected');
  console.log('AND filters, nulls, exact boundaries, case, cross-page exports, structure selection and search scope OK');
},{width:1040,height:700,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1;});
