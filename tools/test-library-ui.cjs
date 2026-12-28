const assert=require('node:assert/strict'),fs=require('node:fs');
require('./browser-local.cjs')(async({p,frame})=>{
  const open=async()=>{await p.evaluate(()=>a.ui.menuActions().find(it=>it.label==='本机化合物库…').run());await frame();};
  await open();
  const body=p.locator('.library-pane'),rows=body.locator('.library-results option'),s=body.locator('input[type=search]'),
    mode=body.locator('select').first(),go=body.getByRole('button',{name:'搜索',exact:true});
  const files=[{name:'test.smi',mimeType:'text/plain',buffer:Buffer.from('c1ccccc1 Benzene\nCc1ccccc1 Toluene\nCCO Ethanol\nbad:smiles\nCCO Ethanol\n')},
    {name:'Example.chemdoc',mimeType:'text/plain',buffer:fs.readFileSync('examples/reaction-worksheet.chemdoc')}];
  const add=()=>body.locator('input[type=file]').first().setInputFiles(files);
  // Check the result at announcement time, even with a slow IndexedDB
  // read. Waiting for rows afterwards would mask an out-of-order update.
  await body.evaluate(el=>{
    const msg=el.querySelector('.library-message');
    const listener=new MutationObserver(()=>{
      if(!msg.textContent.includes('新增'))return;
      el.dataset.announcedRows=String(el.querySelectorAll('.library-results option').length);
      listener.disconnect();
    });
    listener.observe(msg,{subtree:true,characterData:true,childList:true});
  });
  await add();await p.waitForFunction(()=>document.querySelector('.library-message').textContent.includes('新增'),null,{timeout:9000});
  assert.equal(await body.getAttribute('data-announced-rows'),'7');
  assert.equal(await rows.count(),7,await body.innerText());
  assert.match(await body.locator('.library-message').innerText(),/重复 1 条，跳过 1 条/);
  await add();await p.waitForFunction(()=>document.querySelector('.library-message').textContent.includes('新增 0 条'));
  await s.fill('Toluene');assert.equal(await rows.count(),1);
  const search=async (m,q,n)=>{
    await mode.selectOption(m);await s.fill(q);await go.click();
    await p.waitForFunction(n=>document.querySelectorAll('.library-results option').length===n&&!document.querySelector('.library-count').textContent.includes('正在'),n,{timeout:6500})
    .catch(async e=>{console.log(await body.innerText());throw e;});
  };
  await search('pattern','c1ccccc1',2);
  await search('exact','OCC',2);
  await search('similar','Cc1ccccc1',7);
  assert.match(await rows.first().innerText(),/1\.000.*Toluene/);
  await search('pattern','[#6]1:[#6]:[#6]:[#6]:[#6]:[#6]:1',2);
  await s.fill('[');await go.click();await p.waitForFunction(()=>document.querySelector('.library-pane [role=alert]').textContent.includes('检索式'));
  await search('exact','c1ccccc1',1);
  const done=p.waitForEvent('download');
  await body.getByRole('button',{name:'导出结果…'}).click();const raw=fs.readFileSync(await(await done).path(),'utf8');
  assert(/Benzene/.test(raw)&&!/Toluene|measurements|worksheet|notebook/.test(raw));
  await p.locator('.dialog .primary').click();await frame();
  assert.equal(await p.evaluate(()=>a.doc.atoms.size),6);
  await open();await p.waitForFunction(()=>document.querySelectorAll('.library-results option').length===7);
  await body.getByRole('button',{name:'使用选区'}).click();
  await p.waitForFunction(()=>document.querySelectorAll('.library-results option').length===2);
  await body.getByRole('button',{name:'移除',exact:true}).click();await body.getByRole('button',{name:'确认移除'}).click();
  await p.waitForFunction(()=>document.querySelectorAll('.library-results option').length===1);
  // The worker must use the same chemical comparison as series design.
  // Include a key written by an older local index and a labelled isomer.
  const matches=await p.evaluate(async()=>{
    const query=q=>new Promise((ok,fail)=>{
      const w=new Worker('./js/library-worker.js');
      w.onerror=()=>{w.terminate();fail(Error('Worker load failed'));};
      w.onmessage=({data})=>{w.terminate();ok(data.result?.map(r=>r[0]));};
      w.postMessage({query:q,mode:'exact',smiles:['C=CCC','[H]/C=C/CC','[2H]/C=C/CC','[2H]/C=C\\CC']});
    });
    return [await query('[H]/C=C\\CC'),await query('C=CCC'),await query('[2H]/C=C/CC')];
  });
  assert.deepEqual(matches,[[0,1],[0,1],[2]]);
  console.log('Library: files, private records, duplicates, search worker, SMARTS, similarity, invalid query, TSV, insertion and deletion passed.');
},{width:960,height:640,secure:true}).catch(e=>{console.error(e);process.exitCode=1});
