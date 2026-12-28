// Browser-only, synthetic inputs. Save and clipboard are intercepted in memory.
const assert=require('node:assert/strict'),path=require('node:path'),probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const shot=async(name,target)=>{
    if(process.env.QA_DIR)await target.screenshot({path:path.join(process.env.QA_DIR,'science-'+name+'.png'),scale:'css'});
  };
  await p.evaluate(()=>{
    window.populate=smiles=>smiles.forEach((s,i)=>io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:i*150,y:0}}));
    populate(['[H][H]','O=O','O']);
    a.doc.addArrow(205,0,245,0);
    a.editor.clearSelection();a.editor.fit();a.ui.refresh();
    be.copyText=async data=>{window.copy=data;};
    a.queueFileSave=async req=>{window.saved=req.data;return req.defaultName;};
    a.ui.showAnalysis('reaction');
  });
  const lab=p.locator('.lab-dialog'),row=lab.locator('tbody tr'),amount=i=>row.nth(i).locator('.lab-amount');
  await amount(2).waitFor();await lab.locator('.lab-go').click();
  for(const [i,n] of ['2','1.5','1.5'].entries()){
    await row.nth(i).locator('select').nth(1).selectOption('mmol');
    await amount(i).fill(n);
  }
  assert.equal(await row.nth(1).locator('.lab-value').nth(1).innerText(),'0.75');
  assert.deepEqual(await row.nth(1).locator('.lab-ratio').allTextContents(),['1.5','50']);
  assert.equal(await row.nth(2).locator('.lab-value').last().innerText(),'75.0');
  assert.match(await lab.locator('.lab-result').innerText(),/2 mmol = 1 eq/);
  await shot('stoichiometry',lab);
  await lab.getByRole('button',{name:'复制表格'}).click();await lab.getByRole('button',{name:'导出 TSV…'}).click();
  const [copy,download]=await p.evaluate(()=>[window.copy,window.saved]);
  assert.equal(download,'\uFEFF'+copy);
  const tsv=copy.trim().split(/\r?\n/).map(s=>s.split('\t'));
  assert.deepEqual(tsv[0].slice(15),['计量倍数','过量 (%)','当量基准行','当量基准 (mmol)']);
  assert.deepEqual(tsv[2].slice(15),['1.5','50','1','2']);
  assert.equal(tsv[2][10],'0.75');assert.equal(tsv[3][12],'75');assert.equal(tsv[3][13],'2');
  await amount(1).fill('1');assert.equal(await lab.locator('.is-limiting').count(),2);
  await amount(1).fill('0');assert.deepEqual(await row.nth(1).locator('.lab-ratio').allTextContents(),['—','—']);
  await p.keyboard.press('Escape');await frame();
  await p.evaluate(()=>{
    a.tabs.create({name:'Short arrow'});populate(['O','O']);
    a.doc.addArrow(75,0,75,0);a.editor.clearSelection();a.editor.fit();a.ui.refresh();a.ui.showAnalysis('reaction');
  });
  await amount(1).waitFor();
  assert.match(await lab.locator('.lab-info').innerText(),/箭头过短/);
  for(const [i,v] of ['in','out'].entries()){
    const role=row.nth(i).locator('select').first();
    assert.equal(await role.inputValue(),'omit');await role.selectOption(v);await amount(i).fill('1');
  }
  assert.equal(await row.nth(1).locator('.lab-value').last().innerText(),'100.0');
  await p.keyboard.press('Escape');await frame();
  await p.evaluate(()=>{
    a.tabs.create({name:'1H'});populate(['[1H]OC(=O)C(F)(F)F']);a.editor.clearSelection();a.editor.fit();a.ui.refresh();
  });
  const analyze=async name=>{
    await p.locator('#menubar button').getByText('分析',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText(name,{exact:true}).click();
  };
  await analyze('同位素质谱预测…');
  const dlg=p.locator('.rx-dialog');
  await dlg.locator('select[aria-label="离子"]').selectOption({label:'[M − H]⁻'});
  await dlg.locator('.rx-data tbody tr').first().filter({hasText:'112.985'}).waitFor();
  await shot('protium',dlg);
  await p.keyboard.press('Escape');await frame();
  await analyze('化合物档案…');
  const b=p.locator('.notebook'),pick=b.locator('.op-method'),field=k=>b.locator('[data-param="'+k+'"]');
  const action=name=>b.getByRole('button',{name,exact:true}).click();
  const run=async()=>{await action('计算');await b.locator('.op-chart svg').waitFor({timeout:25000});await frame();};
  const save=async ext=>{await action('导出 '+ext+'…');return p.evaluate(()=>window.saved);};
  const summary=()=>b.locator('.op-results').innerText();
  await b.locator('[data-tab=optical]').click();await pick.selectOption('em');
  await field('input').fill('495 -1e-12\n500 1\n505 0');
  assert.equal(await field('unit').inputValue(),'');await action('计算');await b.locator('.op-problem').waitFor();
  assert.equal(await b.locator('.op-chart svg').count(),0);
  await field('unit').selectOption('energy');await run();
  assert.match(await summary(),/1\/3 个负值，最低 -1e-12（495 nm）/);
  assert.equal(await b.locator('.op-stats dd').last().innerText(),'—');
  assert.equal(await b.locator('.op-table td').first().innerText(),'—');
  const em=await save('TSV');
  assert.match(em,/Negative nodes\t1\t3/);assert.match(em,/Minimum negative I\t-1e-12/);
  assert.match(em,/I \(raw\)\r?\n495\t-1e-12\r?\n500\t1\r?\n505\t0/);
  assert.match(await save('SVG'),/1\/3 个负值/);
  await shot('negative',b);await action('新增测试条件');
  await pick.selectOption('em');await field('input').fill('495 -2\n500 -1\n505 0');await field('unit').selectOption('energy');
  await action('计算');assert.match(await b.locator('.op-problem').innerText(),/2\/3 个负值/);
  assert.equal(await b.locator('.op-actions').count(),0);
  await pick.selectOption('sv');await field('input').fill('0 100\n1 10\n2 100');await run();
  // Screen typography uses U+2212. Exported cells remain signed numbers.
  assert.equal(await b.locator('.op-stats dd').last().innerText(),'−0.2000');assert.match(await summary(),/固定截距下，负 R²/);
  assert.match(await save('SVG'),/固定截距下，负 R²/);
  const sv=await save('TSV');
  assert.match(sv,/Fixed fit below mean\ttrue/);
  const r2=sv.split(/\r?\n/).find(s=>s.startsWith('R²\t')).split('\t')[1];
  assert.match(r2,/^-/);assert.ok(Math.abs(Number(r2)+.2)<1e-12);
  await action('新增测试条件');await pick.selectOption('decay');
  await field('order').selectOption('1');await field('counts').check();
  await field('input').fill(Array.from({length:81},(_,i)=>[i/10,Math.floor(1000*Math.exp(-i/20))].join(' ')).join('\n'));
  await run();assert.match(await summary(),/拟合背景落在 B=0 边界/);assert.match(await summary(),/ΔD=3\.84/);
  assert.match(await save('TSV'),/SE basis\tconditional-boundary/);assert.match(await save('SVG'),/不保证固定覆盖率/);
  await shot('boundary',b);await action('新增测试条件');await pick.selectOption('decay');
  await field('background').uncheck();await run();
  assert.match(await summary(),/背景固定为 B=0/);assert.doesNotMatch(await summary(),/ΔD/);
  assert.match(await save('TSV'),/SE basis\tconditional-fixed/);
  await field('input').evaluate(el=>{
    el.value=Array.from({length:50000},(_,i)=>[i/1000,Math.floor(1000*Math.exp(-i/2000))].join(' ')).join('\n');
    el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await run();const big=await save('TSV');
  assert(big.split(/\r?\n/).length>100000);assert.doesNotMatch(await save('SVG'),/NaN|Infinity/);
  await p.locator('.dialog .dfoot .primary').click();await frame();
  const records=await p.evaluate(()=>D.fromJSON(a.doc.toJSON()).notebook[0].optical);
  assert.equal(records.length,3);assert.match(records[0].source,/I<0 1\/3, min -1e-12 @ 495/);
  assert.match(records[1].source,/R²=-0.2000, fixed b=1/);assert.match(records[2].source,/B=0 \(boundary, conditional SE\)/);
  console.log('Science UI passed. 2:1 ratio, manual roles after zero arrow, explicit 1H, negative intensity, fixed R², boundary vs fixed SE, copy, TSV, SVG, 50,000 bins and record readback.');
},{width:1280,height:845,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1;});
