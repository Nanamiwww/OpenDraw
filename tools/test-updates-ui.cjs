const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(async()=>{
    const status={Status:'idle',Current:'2.0.0',Edition:'mcp',Scope:'test-only'};
    const available={...status,Status:'available',Latest:'2.0.1',Size:18500000};
    const bridge={desktop:true,
      updateStatus:async()=>status,
      checkUpdate:async()=>available,
      prepareUpdate:async v=>v===available.Latest?{...available,Status:'ready'}:{...status,Status:'invalid'},
      cancelUpdate:async()=>{window.cancelled=true;},openReleases:()=>{window.releaseLink=true;}
    };
    a.updates.bridge=bridge;await a.updates.init();a.ui.showUpdates();
  });
  const panel=p.locator('.update-panel'),btn=n=>p.getByRole('button',{name:n,exact:true});
  const mode=panel.locator('select');
  await panel.waitFor();assert.equal(await mode.inputValue(),'manual');
  assert.match(await panel.textContent(),/2\.0\.0 MCP（构建 2301）/);
  await btn('发布页').click();assert(await p.evaluate(()=>window.releaseLink));
  await btn('立即检查').click();await frame();assert.match(await panel.textContent(),/2\.0\.1/);
  await btn('下载更新').click();await frame();assert.match(await panel.textContent(),/正常退出后安装/);
  if(process.env.QA_DIR)await panel.locator('..').locator('..').screenshot({path:path.join(process.env.QA_DIR,'updates.png'),scale:'css'});
  await btn('取消安装').click();await frame();assert(await p.evaluate(()=>window.cancelled));
  await btn('立即检查').click();await frame();
  await mode.selectOption('auto');await frame();await btn('取消安装').waitFor();
  await mode.selectOption('manual');await frame();await btn('立即检查').waitFor();
  await btn('关闭').last().click();await frame();assert(!await panel.count());
  assert(await p.evaluate(()=>!a.updates.refresh));
  console.log('Update dialog, manual check, staged version, cancellation and release link passed');
});
