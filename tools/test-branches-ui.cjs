const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const dlg=p.locator('.dialog:has(.plan-panel)'),rows=dlg.locator('.plan-view tbody tr');
  const shot=async n=>{await frame();if(proof)await dlg.screenshot({path:path.join(proof,'branch-'+n+'.png')});};
  const open=async raw=>{
    assert(await p.evaluate(raw=>{
      const ok=a.loadFileData({Name:'allocation.chemdoc',Text:raw});
      window.reports=[];a.queueFileSave=async v=>{reports.push(v);return true;};
      a.ui.menuActions().find(v=>typeof v.search==='string'&&v.search.includes('route demand')).run();return ok;
    },raw));
    await dlg.waitFor();await frame();
  };
  await open(fs.readFileSync('examples/allocation.chemdoc','utf8'));
  const alert=dlg.locator('.plan-alert');
  assert.match(await alert.innerText(),/缺口 5 mg/);
  assert.match(await dlg.locator('.plan-total').textContent(),/63\.8%/);
  await alert.click();await shot('mg');
  assert.equal(await rows.count(),1);
  assert.deepEqual((await rows.locator('td').allTextContents()).slice(2),['70','2 → 40  /  3 → 35','75','0','5']);
  await dlg.getByRole('button',{name:'路线比较'}).click();await shot('compare');
  assert.equal(await rows.count(),2);
  assert.equal((await rows.first().locator('td').allTextContents()).at(-1),'6.89');
  await dlg.getByRole('button',{name:'导出 TSV…'}).click();await frame();
  const tsv=await p.evaluate(()=>reports[0].data);
  assert.match(tsv,/分支用量/);assert.match(tsv,/75\t0\t5/);assert.match(tsv,/PMI\tE/);
  await dlg.locator('.plan-steps tbody tr').nth(1).locator('.plan-feed select').first().selectOption('0');
  assert(await alert.isHidden());
  await dlg.locator('.dfoot .primary').click();await frame();
  const data=await p.evaluate(async()=>(await import('./js/native-file.js')).nativeText(a.doc,D.fromJSON));
  await open(data);
  assert(await alert.isHidden());
  await dlg.getByRole('button',{name:'分支用量'}).click();
  assert.deepEqual((await rows.locator('td').allTextContents()).slice(-3),['35','35','0']);
  console.log('Saved allocation and restored explicit external source in new tab. Branch, route comparison, PMI/E and TSV verified.');
});
