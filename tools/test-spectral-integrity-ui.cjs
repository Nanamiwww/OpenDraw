// Use the actual notebook menu, instrument import, browser downloads and
// native file reader. Any public data supplied are checked before import.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const probe=require('./browser-local.cjs');
const folder=process.env.OPENDRAW_SPECTRAL_REFERENCES;
probe(async({p,frame})=>{
  await p.evaluate(()=>{
    io.addMolToDoc(a.doc,io.smilesToMol('COc1ccccc1'));
    a.editor.fit();a.ui.refresh();
  });
  const open=async()=>{
    await p.locator('#menubar button').getByText('分析',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
  };
  await open();
  const book=p.locator('.notebook'),method=book.locator('.op-method');
  const tab=k=>book.locator('[data-tab='+k+']').click(),button=name=>book.getByRole('button',{name,exact:true});
  const field=k=>book.locator('[data-param="'+k+'"]');
  const data=field('input'),plot=book.locator('.op-chart svg'),stats=book.locator('.op-stats dd');
  const run=async()=>{await button('计算').click();await plot.waitFor();await frame();};
  const download=async fn=>{
    const pending=p.waitForEvent('download');await fn();
    return fs.readFile(await (await pending).path(),'utf8');
  };
  const screen=async tag=>{
    if(process.env.QA_DIR)await p.locator('.dialog:has(.notebook)').screenshot({path:path.join(process.env.QA_DIR,'integrity-'+tag+'.png'),scale:'css'});
  };
  const file=(name,buffer)=>({name,mimeType:'text/plain',buffer:Buffer.from(buffer)});
  await tab('optical');
  await method.selectOption('sv');await field('unit').selectOption('nM');
  await book.getByText('动态猝灭',{exact:true}).click();await field('tau0').fill('1');
  await data.fill('C (nM),I\n0,0.1\n0,0.1\n0,0.1\n1,0.1\n2,0.1');
  await run();assert.deepEqual(await stats.allInnerTexts(),['0','—','—']);
  assert.equal(await book.locator('.op-table td').last().textContent(),'—');
  assert.equal(await button('新增测试条件').count(),0);
  const flat=await download(()=>button('导出 TSV…').click());
  assert.match(flat,/KSV \(M⁻¹\)\t0\r?\n/);assert.match(flat,/kq \(M⁻¹ s⁻¹\)\t\r?\n/);
  await field('unit').selectOption('mM');
  await data.fill('C (mM),I\n0,1\n0.05,0.5\n0.1,1.999');
  await run();
  assert.equal(await stats.first().textContent(),'2');
  assert.equal(await stats.nth(1).textContent(),'7000');
  await screen('weak-slope');await button('新增测试条件').click();
  const weak=await book.locator('[data-field=source]').inputValue();
  assert.match(weak,/KSV=2\.0010005 M⁻¹, SE=7070\.36/);assert.match(weak,/kq=2\.0010005e9/);
  await method.selectOption('em');
  for(const x of ['# Y Axis (Lifetime)',' # Y 轴（吸光度）','# ΔA']){
    await data.fill(x+'\nWavelength_nm,I\n450,0\n475,1\n500,0');
    await button('计算').click();await book.locator('.op-problem').waitFor();
    assert.equal(await plot.count(),0);assert.equal(await book.locator('.op-actions').count(),0);
  }
  if(folder){
    const bytes=await fs.readFile(path.join(folder,'CIE_std_illum_D65.csv'));
    assert.equal(hash(bytes),'e76f210bffff3d552ef7113025da5f325d5dfec200dd4b878b1a2f3a507032cb');
    await book.locator('[data-import=input]').setInputFiles(file('D65.csv',bytes));
    await p.waitForFunction(()=>document.querySelector('[data-param=input]').value.startsWith('Wavelength_nm'));
    assert.equal(await field('unit').inputValue(),'');
    await field('unit').selectOption('energy');
    await run();assert.equal(await stats.last().textContent(),'0.313, 0.329');
    const tsv=await download(()=>button('导出 TSV…').click());
    const lines=tsv.split('I (raw)')[1].trim().split(/\r?\n/).map(s=>s.split('\t').map(Number));
    assert.deepEqual(lines,bytes.toString().trim().split(/\r?\n/).map(s=>s.split(',').map(Number)));
    await screen('D65');
  }
  await method.selectOption('decay');
  await field('order').selectOption('1');await field('background').uncheck();await field('counts').check();
  await data.fill('Time (ns),Counts\n'+Array.from({length:201},(_,i)=>[i/10,Math.round(2500*Math.exp(-i/10))].join(',')).join('\n'));
  await run();
  const svg=await download(()=>button('导出 SVG…').click());
  const trace=await p.evaluate(s=>{
    const parsed=new DOMParser().parseFromString(s,'image/svg+xml');
    return parsed.querySelector('path[stroke-width="1.8"]').getAttribute('d');
  },svg);
  assert.doesNotMatch(svg,/NaN|Infinity/);
  assert.ok(/^M/.test(trace));
  assert.ok(trace.split('L').length>=80&&trace.split('L').length<=85,trace.slice(-90));
  const last=Number(trace.split('L').at(-1).split(' ')[0]);
  assert.ok(last>250&&last<280,String(last));
  const raw=await download(()=>button('导出 TSV…').click());
  const fit=raw.split('Deviance residual')[1].trimStart().split(/\r?\n/).slice(0,201).map(s=>s.split('\t').map(Number));
  assert.equal(fit.at(-1)[0],20);assert.ok(fit.at(-1)[2]>0&&fit.at(-1)[2]<.00001);
  assert.equal(fit.filter(p=>p[2]<.7).length,119);
  await screen('decay');
  await field('log').uncheck();await run();
  const linear=await plot.locator('path[stroke-width="1.8"]').getAttribute('d');
  assert.equal(linear.split('L').length,201);
  await tab('spectrum');
  const take=book.locator('.nb-import input[type=file]'),review=book.locator('.uv-review');
  await take.setInputFiles(file('derivative.csv','Wavelength (nm),Absorbance derivative\n450,0\n475,1\n500,0'));
  await review.waitFor();assert.equal(await review.locator('td:nth-child(3) select').inputValue(),'other');
  await button('返回').click();assert.equal(await book.locator('.nb-spectra label').count(),0);
  let original;
  if(folder){
    original=await fs.readFile(path.join(folder,'public','koyombgu-491283.csv'));
    assert.equal(hash(original),'3e8a26e0283c16657ea6863d06a1647ac4dc5166949dd050b31aeacafb2fc514');
    await take.setInputFiles(file('Cary60.csv',original));
    await review.waitFor();assert.equal(await review.locator('tbody tr').count(),5);
    await button('添加到档案').click();await book.locator('.nb-chart svg').waitFor();
    assert.equal(await book.locator('.nb-spectra label').count(),5);
  }
  await p.locator('.dialog .dfoot .primary').click();await frame();
  const saved=await download(()=>p.keyboard.press('Control+s'));
  assert.ok(await p.evaluate(Text=>a.loadFileData({Name:'lab.chemdoc',Text}),saved));
  const rec=await p.evaluate(()=>a.doc.notebook[0]);
  assert.equal(rec.optical.length,1);assert.equal(rec.optical[0].source,weak);
  if(original){
    const reference=original.toString('utf8').split(/\r?\n/).slice(2,803).map(s=>s.split(',').map(Number));
    assert.equal(rec.spectra.length,5);
    for(const [i,s] of rec.spectra.entries()){
      assert.equal(s.channel,i+1);assert.equal(s.kind,'abs');assert.equal(s.digest,hash(original));
      assert.deepEqual(s.xy,reference.flatMap(r=>r.slice(2*i,2*i+2)));
    }
  }
  console.log(JSON.stringify({flat:true,weak,logLastX:last,rawTail:fit.at(-1)[2],nativeReopen:true,
    D65:folder?531:'optional data not supplied',Cary:original?4005:'optional data not supplied'}));
},{width:824,height:730,scale:1.5,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
