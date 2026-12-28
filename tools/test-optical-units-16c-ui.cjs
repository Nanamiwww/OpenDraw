const assert=require('node:assert/strict'),fs=require('node:fs/promises');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(()=>{io.addMolToDoc(a.doc,io.smilesToMol('COc1ccccc1'));a.editor.fit();a.ui.refresh();});
  const b=p.locator('.notebook'),button=name=>b.getByRole('button',{name,exact:true});
  const tab=k=>b.locator('[data-tab='+k+']').click(),field=k=>b.locator('[data-param='+k+']');
  const file=(name,text)=>({name,mimeType:'text/csv',buffer:Buffer.from(text)});
  const receive=async fn=>{
    const [f]=await Promise.all([p.waitForEvent('download'),fn()]);
    return fs.readFile(await f.path(),'utf8');
  };
  await p.locator('#menubar button').getByText('分析',{exact:true}).click();
  await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
  await tab('optical');await b.locator('.op-method').selectOption('em');
  const text=(h,scale=1)=>'Wavelength (nm),'+h+'\n'+Array.from({length:471},(_,i)=>[360+i,scale*(Math.exp(-((i-95)**2)/1800)+Math.exp(-((i-255)**2)/1800))].join(',')).join('\n');
  const graph=b.locator('.op-chart svg'),unit=field('unit'),xy=b.locator('.op-stats dd').last();
  const run=async target=>{await button('计算').click();await graph.waitFor();assert.equal(await xy.textContent(),target);};
  const ph=text('Emission (photons/s/nm)');
  await field('input').fill(ph);assert.equal(await unit.inputValue(),'photon');
  assert.equal(await b.locator('.op-signal-unit').innerText(),'photons/s/nm');
  await run('0.322, 0.193');
  assert.match(await receive(()=>button('导出 TSV…').click()),/Basis selection\theader/);
  await unit.selectOption('energy');assert.match(await b.locator('.op-signal-unit').innerText(),/photons\/s\/nm\s+手动/);await run('0.355, 0.216');
  assert.match(await receive(()=>button('导出 TSV…').click()),/Basis selection\tmanual/);
  await field('input').fill(text('Intensity (counts/s)'));
  assert.equal(await unit.inputValue(),'');await button('计算').click();await b.locator('.op-problem').waitFor();
  assert.equal(await graph.count(),0);assert.equal(await button('导出 TSV…').count(),0);
  for(const [label,u] of [['Emission (photons/s)','photon'],['Emission (W/nm)','energy']]){
    await b.locator('[data-import=input]').setInputFiles(file('test.csv',text(label)));
    await p.waitForFunction(v=>document.querySelector('[data-param=unit]').value===v,u);
    await run(u==='energy'?'0.355, 0.216':'0.322, 0.193');
  }
  await tab('spectrum');
  const take=b.locator('.nb-import input[type=file]'),review=b.locator('.uv-review');
  const curve=(unit,k)=>text('Absorbance ('+unit+')',k);
  const add=async files=>{
    await take.setInputFiles(files);await review.waitFor();await button('添加到档案').click();
  };
  await add([file('one.csv',curve('AU',1)),file('two.csv',curve('mAU',1000))]);
  await b.locator('.nb-note').filter({hasText:/one.csv.*two.csv/}).waitFor();
  await button('返回').click();
  const mix='Wavelength (nm),Absorbance (mAU),Emission (photons/s)\n400,0,0\n500,560,1\n600,0,0';
  await add([file('columns.csv',mix),file('abs.csv',curve('AU',1))]);await b.locator('.nb-chart svg').waitFor();
  const raw=await receive(()=>button('导出原始数据').click());
  assert.match(raw,/Absorbance \(mAU\)/);assert.match(raw,/500\t560/);
  const peaks=await receive(()=>button('导出峰表').click());assert.match(peaks,/\t0\.56\t/);assert.match(peaks,/mAU\t0\.001\tAU/);
  const labels=b.locator('.nb-spectra label');
  await labels.nth(0).locator('input').uncheck();await labels.nth(2).locator('input').uncheck();
  await button('发射与色坐标').click();await graph.waitFor();assert.equal(await unit.inputValue(),'photon');
  await p.locator('.dialog .dfoot .primary').click();await frame();
  const saved=await receive(()=>p.keyboard.press('Control+s'));
  assert(saved.includes('spectralUnits'));
  assert(await p.evaluate(Text=>a.loadFileData({Name:'optical.chemdoc',Text}),saved));
  const result=await p.evaluate(()=>a.doc.notebook[0].spectra.map(s=>[s.signalUnit,s.xy[3]]));
  assert.deepEqual(result.slice(0,2),[['mAU',560],['photons/s',1]]);
  console.log('Header and override, paste, file, column assignment, duplicate filenames, raw/peak exports and native reopen passed.');
},{secure:true});
