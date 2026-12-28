const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,frame})=>{
  const root=p.locator('.dialog'),btn=name=>root.getByRole('button',{name,exact:true});
  const result=()=>p.evaluate(async()=>(await (await import('./js/library-data.js')).listLibrary())
    .map(r=>[r.name,r.source,r.id]).sort());
  const open=async()=>{await p.evaluate(()=>a.ui.menuActions().find(it=>it.label==='本机化合物库…').run());await frame();};
  await open();
  const first='氮'.repeat(199)+'🧪',names=[first+'甲',first+'乙',first+'丙'.repeat(299)];
  const files=['1','2'].map(n=>({name:'s'.repeat(220)+n+'.smi',mimeType:'text/plain',
    buffer:Buffer.from([...names,first+'丁'.repeat(300)].map(n=>'CCO '+n+'\n').join(''))}));
  await root.locator('input[type=file]').first().setInputFiles(files);
  await p.waitForFunction(()=>document.querySelector('.library-message').textContent.includes('新增'));
  const before=await result();
  assert.equal(new Set(before.map(r=>r[2])).size,6);
  assert.deepEqual(new Set(before.map(r=>r[0])),new Set(names));
  assert.deepEqual(new Set(before.map(r=>r[1])),new Set(files.map(f=>f.name)));
  assert.match(await root.locator('.library-message').innerText(),/新增 6 条，重复 0 条，跳过 2 条/);
  await btn('修改记录').click();
  const label=root.locator('.library-change input[type=text]');
  await label.fill('取消测试');
  for(const ctl of ['修改记录','查找相关反应','移除','导出结果…'])assert(await btn(ctl).isDisabled());
  assert(await root.locator('.library-results').isDisabled());
  await p.keyboard.press('Escape');await btn('继续编辑').click();
  assert.equal(await label.inputValue(),'取消测试');await btn('取消').click();await frame();
  assert.deepEqual(await result(),before);
  await btn('修改记录').click();await label.fill('关闭测试');await btn('关闭').click();
  await btn('放弃修改并关闭').click();assert.deepEqual(await result(),before);
  await open();await btn('修改记录').click();await label.fill('已修改');
  // Real competing read-write transaction holds the catalog for a bounded time.
  await p.evaluate(async()=>{
    const req=indexedDB.open('OpenDraw.Compounds');
    await new Promise((ok,no)=>{req.onsuccess=ok;req.onerror=no;});
    const db=req.result,tx=db.transaction(['index','data'],'readwrite');
    const end=performance.now()+5000;
    window.releaseCatalog=false;
    (function wait(){if(!window.releaseCatalog&&performance.now()<end)tx.objectStore('index').get('gate').onsuccess=wait;})();
    tx.oncomplete=()=>db.close();
  });
  await btn('保存修改').click();
  assert.equal(await root.getAttribute('aria-busy'),'true');
  await p.keyboard.press('Escape');assert.equal(await root.count(),1);
  await p.evaluate(()=>window.releaseCatalog=true);
  await p.waitForFunction(()=>!document.querySelector('.dialog').hasAttribute('aria-busy'));
  assert.equal((await result()).filter(r=>r[0]==='已修改').length,1);
  assert(!await root.locator('.library-results').isDisabled());
  await btn('关闭').click();await open();assert.equal((await result()).length,6);
  assert.equal(await p.evaluate(()=>document.querySelector('.dialog').getBoundingClientRect().right<=innerWidth),true);
  console.log('Compound catalog: exact names up to 500 UTF-16 units, source, duplicate identity, cancel and queued save passed.');
},{secure:true,width:960,height:600}).catch(e=>{console.error(e);process.exitCode=1});
