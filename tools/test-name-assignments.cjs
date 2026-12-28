const assert=require('node:assert/strict'),path=require('node:path');
const out=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const samples=['CC(=O)Oc1ccccc1C(=O)O','CCCCCCCCC1(C2=C(C=CC(=C2)Br)C3=C1C=C(C=C3)Br)CCCCCCCC',
    'CN(C)C(C)=O','CC(C)CC1=CC=C(C=C1)C(C)C(O)=O',
    'C1=CC=C2C=CC3=CC=CC4=CC=C1C2C34'];
  const original=await p.evaluate(samples=>{
    for(const [i,s] of samples.entries())io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:i*320,y:80}});
    a.editor.fit();a.ui.refresh();a.editor.svg.focus();
    return JSON.stringify(a.doc.toJSON());
  },samples);
  await p.keyboard.press('Control+k');
  const dlg=p.locator('.nw-dialog'),detail=dlg.locator('.nw-detail');
  await dlg.locator('.nw-list[aria-busy=false]').waitFor({timeout:20000});
  for(const [i,needle,count] of [[0,'乙酰氧基',4],[1,'溴',2],[2,'甲基',2],[3,'苯基',10]]){
    const line=dlg.locator('.nw-row').filter({hasText:needle}).first();
    if(i===2)await dlg.locator('.nw-row').filter({hasText:'乙酰胺'}).first().click();
    else await line.click();
    const labels=detail.locator('.nw-locants');
    await labels.click({timeout:4500});await frame();
    const chip=detail.locator('.nw-group').filter({hasText:needle}).first();
    await chip.hover({timeout:4000});await frame();
    assert.equal(await detail.locator('.nw-overlay circle').count(),count,needle);
    assert.ok(await detail.locator('.nw-overlay text').count()>=1,needle);
    assert(await detail.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(out)await detail.screenshot({path:path.join(out,'nw-'+i+'.png')});
    await chip.click();
    await detail.locator('.nw-name').first().hover();
    assert.equal(await chip.getAttribute('aria-pressed'),'true');
    await labels.click();
    assert.equal(await detail.locator('.nw-overlay circle').count(),0);
  }
  await dlg.locator('.nw-row').filter({hasText:'二氢芘'}).first().click();
  await detail.locator('.nw-locants').click();await frame();
  for (const loc of ['3a¹','5a¹']){
    const btn=detail.locator('.nw-site').filter({hasText:loc});
    if(await btn.isVisible()){await btn.hover();await frame();}
    else assert.equal(await detail.locator('.nw-overlay text').count(),16);
    assert.ok(await detail.locator('.nw-overlay text').filter({hasText:loc}).count());
  }
  if(out)await detail.screenshot({path:path.join(out,'nw-interior.png')});
  await p.keyboard.press('Escape');await frame();
  assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),original);
  console.log('Numbering, N locants, branches, hover and pin OK. Original unchanged.');
});
