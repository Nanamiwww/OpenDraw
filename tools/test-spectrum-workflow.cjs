const assert=require('node:assert/strict'),path=require('node:path');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  await p.evaluate(()=>{
    io.addMolToDoc(a.doc,io.smilesToMol('CC(=O)OCC'));
    be.copyText=async (s,opts)=>{if(!opts.systemOnly)throw Error();window.last=s;};
    a.queueFileSave=async req=>{window.exported=req.data;return 'test';};
    a.ui.showSpectra('nmr');
  });
  const box=p.locator('.rx-dialog'),chart=box.locator('.rx-chart'),plot=chart.locator('svg');
  const rows=box.locator('.sp-table tbody tr'),picked=box.locator('.sp-table tr.picked');
  const side=box.locator('.rx-signal'),read=box.locator('.sp-readout');
  const btn=name=>box.locator('button[data-tool="'+name+'"]');
  const get=()=>p.evaluate(()=>last);
  const load=async()=>{await rows.first().waitFor();await frame();};
  const shot=async n=>{if(process.env.QA_DIR)await box.screenshot({path:path.join(process.env.QA_DIR,'spectrum-'+n+'.png'),scale:'css'});};
  const ticks=()=>plot.locator('text').evaluateAll(list=>list.filter(x=>x.getAttribute('fill')!=='#24303b'&&Number.isFinite(+x.textContent)&&+x.getAttribute('y')>x.ownerSVGElement.viewBox.baseVal.height-33).map(x=>+x.textContent));
  const freq=box.locator('.sp-options input');
  const change=async s=>{await freq.fill(s);await freq.press('Enter');await load();};
  const focusRef=async()=>{
    await rows.last().hover();await frame();
    const ref=plot.locator('[data-reference="1"]');
    const {x,y}=await ref.evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.left,y:r.top+r.height/2};});
    await p.mouse.click(x,y);await frame();
    assert.match(await read.innerText(),/1\.9728 ppm/);assert.match(await read.innerText(),/1183\.67 Hz/);
    assert.match(await picked.innerText(),/2\.060\s+123[56].*1\.973/);
    assert.match(await side.innerText(),/1\.973 ppm/);
    assert.match(await side.innerText(),/DMSO-d₆/);assert.match(await side.innerText(),/原子编号\s+1/);
    assert.equal(await ref.getAttribute('stroke-width'),'3.5');
  };
  await load();await box.locator('.sp-gear').click();
  await box.locator('.sp-method select').selectOption('base');await box.locator('.sp-gear').click();
  await load();await change('600');
  await box.locator('.sp-compare').click();await load();
  await focusRef();await shot('picked');
  const h=box.locator('.sp-table th').first();
  await h.click();
  assert.equal(await h.getAttribute('aria-sort'),'ascending');
  assert.match(await rows.first().innerText(),/^1\.241/);
  assert.match(await picked.innerText(),/^2\.060/);
  assert.equal(await box.locator('.sp-table tr[tabindex="0"]').count(),1);
  await box.locator('.dfoot button').first().click();
  const tsv=await get();assert(tsv.indexOf('1.241')<tsv.indexOf('4.113'));
  const shifts=box.locator('.sp-copy-shifts');
  await shifts.click();
  assert.match(await get(),/^预测 · ¹H NMR \(600 MHz, CDCl₃\) δ 4\.113 \(2H\), 2\.060 \(3H\), 1\.241 \(3H\) ppm/);
  assert(!(await get()).includes('1.973'));
  await rows.first().focus();await p.keyboard.press('End');
  assert.match(await picked.innerText(),/^4\.113/);
  await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowUp');
  await p.keyboard.press('ArrowRight');assert.match(await side.innerText(),/1\.973 ppm/);
  await p.keyboard.press('ArrowLeft');assert.match(await side.innerText(),/2\.060 ppm/);
  const full=await ticks();assert(full.length>=3);
  await p.keyboard.press('Enter');await frame();
  const zoom=await ticks();assert(zoom.length>=2);assert.notDeepEqual(zoom,full);
  await change('400');assert.deepEqual(await ticks(),zoom);assert.match(await side.innerText(),/2\.060 ppm/);
  assert.match(await side.innerText(),/82[34]\.\d+ Hz/);
  const gear=box.locator('.sp-gear');
  await gear.click();await box.locator('.sp-config .sp-linewidth select').selectOption('1');await gear.click();await load();
  assert.deepEqual(await ticks(),zoom);assert.equal(await h.getAttribute('aria-sort'),'ascending');
  await btn('back').click();await frame();assert.deepEqual(await ticks(),full);
  await btn('forward').click();await frame();assert.deepEqual(await ticks(),zoom);
  await chart.focus();await p.keyboard.press('Home');await frame();assert.deepEqual(await ticks(),full);
  await p.keyboard.press('ArrowUp');assert(!(await box.locator('.sp-reset').isDisabled()));
  await p.keyboard.press('[');assert(await box.locator('.sp-reset').isDisabled());
  await change('600');await focusRef();
  await box.locator('.dfoot button').nth(3).click();
  assert(await p.evaluate(()=>exported.includes('600 MHz')&&!exported.includes('data-transient')&&exported.includes('DMSO-d₆')));
  // A measurement between solvents must not turn into a fictional
  // single-solvent distance in the chart, table or either SVG.
  const drop=box.locator('.sp-compare'),foot=box.locator('.dfoot button');
  await btn('distance').click();
  const marker=async sel=>{
    const r=await plot.locator(sel).boundingBox();
    return [r.x+r.width/2,r.y+r.height/2];
  };
  await p.mouse.move(...await marker('[data-reference="1"]'));await p.mouse.down();
  await p.mouse.move(...await marker('[data-peak="1"]'),{steps:4});await p.mouse.up();await frame();
  assert.match(await read.innerText(),/0\.0868 ppm.*52\.10 Hz/);
  await change('400');assert.match(await read.innerText(),/0\.0868 ppm.*34\.74 Hz/);
  await drop.click();await load();assert(!/Δν/.test(await read.innerText()));
  assert.equal(await plot.locator('[data-locked]').count(),0);
  for(const i of [1,2,3]){
    await foot.nth(i).click();assert(!await p.evaluate(()=>/data-measurement|Δν|34\.74 Hz/.test(exported)));
  }
  await drop.click();await load();await btn('interval').click();
  const area=await plot.boundingBox();
  await p.mouse.move(area.x+area.width*.15,area.y+area.height*.54);await p.mouse.down();
  await p.mouse.move(area.x+area.width*.7,area.y+area.height*.54);await p.mouse.up();await frame();
  const stats=await read.innerText();assert.match(stats,/个核/);
  await drop.click();await load();assert.equal(await read.innerText(),stats);
  await drop.click();await load();assert.equal(await read.innerText(),stats);
  await box.locator('[data-nucleus="13C"]').click();await load();assert(await btn('back').isDisabled());
  await shifts.click();assert.match(await get(),/¹³C NMR \(100\.6 MHz, CDCl₃\)/);assert(!/\(\dH\)/.test(await get()));
  await freq.fill('');await freq.press('Enter');await frame();assert(await shifts.isDisabled());
  await change('100.6');await box.locator('.sp-2d select').selectOption('HSQC');await load();
  assert(!await shifts.isVisible());
  await box.locator('.dfoot button').last().click();
  // One carbon in the interval, including both chart and peak exports.
  await p.locator('#menubar button').nth(2).click();
  await p.getByText(/Language…$/i).first().click();
  await p.locator('[data-locale="en"]').click();
  await p.waitForFunction(()=>document.documentElement.lang==='en'&&!a.ui.modal);
  await p.evaluate(()=>{a.ui.showSpectra('nmr');});await load();
  await box.locator('[data-nucleus="13C"]').click();await load();
  await btn('interval').click();
  const extent=await box.locator('.rx-spectrum').boundingBox();
  const at=f=>[extent.x+extent.width*f,extent.y+extent.height*.58];
  await p.mouse.move(...at(.14));await p.mouse.down();
  await p.mouse.move(...at(.74),{steps:6});await p.mouse.up();await frame();
  assert.match(await read.innerText(),/^1 peak · 1 nucleus\b/);
  for(const i of [1,2,3]){
    await foot.nth(i).click();await frame();
    assert.match(await p.evaluate(()=>exported),/1 peak · 1 nucleus\b/);
  }
  await foot.last().click();
  console.log('Reference selection in both displays, zoom/edit/history, row keys, sorted TSV and primary shift list OK');
},{width:1120,height:729,scale:1.5}).catch(e=>{console.error(e);process.exitCode=1;});
