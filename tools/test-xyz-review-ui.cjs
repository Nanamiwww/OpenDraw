// Exercise the user's file input. The engine is never invoked.
const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.locator('#menubar button').getByText('分析',{exact:true}).click();
  await p.locator('#popups .mi-label').getByText('分子轨道…',{exact:true}).click();
  const pane=p.locator('.orbital-pane'),file=pane.locator('input[type=file]');
  await pane.waitFor();await frame();
  const read=async(title,length)=>{
    await file.setInputFiles({name:'source.xyz',mimeType:'text/plain',
      buffer:Buffer.from('2\n'+title+'\nH 0 0 0\nH 0 0 '+length+'\n')});
    await p.waitForFunction(()=>!document.querySelector('.orbital-pane input.mo-charge').disabled);
    await frame();
  };
  for(const label of ['pm coordinates','已将单位切换为 pm','坐标按nm给出','坐标单位换成了 nm','原子位置为pm','坐标都以 pm 计']){
    await read(label,74);
    assert.match(await pane.locator(':scope > .warntext').innerText(),/以 Å 表示/);
    assert.equal(await pane.locator('option[value="coords"]').count(),0);
  }
  await read('PM6 | 5 pm | Angstrom',.74);
  const check=pane.getByLabel('已核对坐标、电荷和多重度',{exact:true});
  assert.match(await pane.innerText(),/H1–H2.*0\.740 Å/);
  assert.ok(!await check.isChecked());
  await check.check();await read('no unit specified',74);
  assert.ok(!await check.isChecked());
  assert.match(await pane.innerText(),/H1–H2.*74\.000 Å/);
  for(const width of [1280,780,480]){
    await p.setViewportSize({width,height:720});await frame();
    assert.ok(await pane.evaluate(x=>x.scrollWidth<=x.clientWidth+1));
  }
  console.log('Orbital XYZ input: two unit conflicts blocked, nearest-pair scale visible, confirmation reset. No engine run.');
},{secure:true,width:1280,height:800});
