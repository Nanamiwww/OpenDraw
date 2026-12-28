const assert=require('node:assert/strict'),path=require('node:path');
const probe=require('./browser-local.cjs'),{replay}=require('./quantum-replay.cjs');
if(!process.env.OPENDRAW_TEST_ORBITALS){console.log('Run TestOrbitalComparisons and TestOrbitalCoordinates, set OPENDRAW_TEST_ORBITALS.');process.exit(0);}
probe(async({p,frame})=>{
  p.setDefaultTimeout(9000);
  const close=async()=>{await p.keyboard.press('Escape');await p.locator('.orbital-pane').waitFor({state:'detached'});};
  const shot=async name=>{if(process.env.QA_DIR)await p.locator('.dialog').screenshot({path:path.join(process.env.QA_DIR,name+'.png'),scale:'css'});};
  const hits=()=>p.evaluate(()=>replay.jobs.length);
  const field=async (t,s)=>{await t.settings.click();await t.mode.selectOption(s);await t.settings.click();};
  const rows=t=>t.pane.locator('.mo-comparison tbody tr');
  const displayed=async(t,source)=>{
    const line=await t.pane.locator('.mo-summary span').nth(1).getAttribute('title');
    assert.equal(line,source.result.energy.toFixed(8).replace('-','−')+' Eₕ');
  };
  let t=await replay(p,['CCO','CCCCCC','O']);
  assert.equal(await t.pick.locator('option').count(),3);
  const data=t.data,ethanol=data.filter(v=>v.model.smiles==='CCO'),hexane=data.filter(v=>v.model.smiles==='CCCCCC');
  await field(t,'media');await t.calculate();assert.equal(await hits(),7);
  assert.equal(await rows(t).count(),7);await displayed(t,ethanol[0]);
  await t.pane.locator('.mo-comparison .mo-details summary').click();await frame();await shot('mo-media');
  if(process.env.QA_DIR){
    const comparison=t.pane.locator('.mo-comparison');
    await comparison.scrollIntoViewIfNeeded();await frame();
    await comparison.screenshot({path:path.join(process.env.QA_DIR,'mo-media-comparison.png'),scale:'css'});
  }
  await t.pane.locator('.mo-comparison button').first().click();
  const saved=await p.evaluate(()=>replay.saved.data);
  assert.equal(saved.trim().split('\r\n').length,8);
  const [titles,...table]=saved.trimEnd().split('\r\n').map(s=>s.split('\t'));
  const total=titles.indexOf('Total (Eh)'),idx=titles.indexOf('Row');
  assert(total>=0&&idx>=0&&table.every((r,i)=>r.length===titles.length&&r[idx]===String(i+1)));
  assert.deepEqual(table.map(r=>r[total]).sort(),ethanol.map(v=>String(v.result.energy)).sort());
  await field(t,'one');
  for(const v of ethanol.slice(1)){
    await t.medium.selectOption(v.job.solvent);await t.calculate();
    await displayed(t,v);assert.equal(await hits(),7);
    assert.match(await t.pane.locator('.mo-state').innerText(),/已复用/);
  }
  await t.medium.selectOption('');await t.pick.selectOption({index:1});await field(t,'confs');await t.calculate();
  assert.equal(await hits(),7+hexane.length);assert.equal(await rows(t).count(),7+hexane.length);
  await displayed(t,hexane[0]);await t.conf.selectOption({index:1});await t.calculate();await displayed(t,hexane[1]);
  await field(t,'structures');await t.calculate();await displayed(t,hexane[0]);
  assert.equal(await hits(),8+hexane.length);assert.equal(await rows(t).count(),8+hexane.length);
  assert.deepEqual(await p.evaluate(()=>replay.generated),[['CCO',3],['CCCCCC',3],['O',3]]);
  await close();
  t=await replay(p,['CCO']);
  await p.evaluate(()=>replay.skipped=['water','thf']);
  await field(t,'media');await t.calculate();assert.equal(await rows(t).count(),5);
  assert.match(await t.pane.innerText(),/已完成 5 项，未完成 2 项/);
  await p.evaluate(()=>replay.skipped=[]);await t.calculate();assert.equal(await hits(),9);
  assert.equal(await rows(t).count(),7);await close();

  for(const stage of ['geometry','orbitals']){
    t=await replay(p,['CCO']);
    if(stage==='orbitals'){await t.calculate();await t.medium.selectOption('water');}
    await p.evaluate(()=>replay.block=true);await t.run.click();
    await p.waitForFunction(()=>!!replay.respond);
    await t.main.getByRole('button',{name:'取消计算'}).click();
    assert(await t.run.isEnabled());assert((await p.evaluate(()=>replay.stop)).some(x=>x[0]===stage));
    await p.evaluate(()=>replay.block=false);await t.medium.selectOption('dmso');await t.calculate();
    await p.evaluate(()=>replay.respond());await frame();
    await displayed(t,ethanol.find(v=>v.job.solvent==='dmso'));assert.equal(await t.medium.inputValue(),'dmso');
    assert.equal(await t.pane.locator(':scope > .warntext').textContent(),'');await close();
  }
  t=await replay(p,[]);
  const xyz='5\nCuCl4 demo\nCu 0 0 0\nCl 1.3 1.3 1.3\nCl 1.3 -1.3 -1.3\nCl -1.3 1.3 -1.3\nCl -1.3 -1.3 1.3\n';
  await t.file('cucl4.xyz',xyz);
  const ack=t.pane.locator(':scope > label input');await ack.first().waitFor();
  assert(await t.method.isDisabled());assert(await t.medium.isDisabled());
  await t.mult.selectOption('2');await t.main.locator('.mo-charge').fill('-2');
  await ack.first().check();assert(await t.run.isDisabled());await ack.last().check();await t.calculate();
  await displayed(t,t.cu);
  assert(await t.pane.locator('.mo-save button').first().isHidden());
  for(const ext of ['gjf','inp'])assert(await t.pane.locator('.mo-save option[value='+ext+']').isDisabled());
  await frame();await shot('mo-metal');
  assert((await t.save('tsv')).content.includes('Multiplicity\t2'));
  await t.main.locator('.mo-charge').fill('-1');assert(await t.run.isDisabled());
  assert(await t.pane.locator('.mo-result').isHidden());
  assert.equal(await ack.first().isChecked(),false);assert.equal(await ack.last().isChecked(),false);await close();
  console.log('Native exact replay: 7 media, '+hexane.length+' conformers, 3 structures, retry, two cancellation points and metal safeguards passed.');
}).catch(e=>{console.error(e);process.exitCode=1;});
