const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  const dlg=p.locator('.rx-dialog');
  const shot=async s=>{if(process.env.QA_DIR)await dlg.screenshot({path:path.join(process.env.QA_DIR,s+'.png'),scale:'css'});};
  const position=()=>dlg.locator('.dfoot button,.rx-main,.rx-data').evaluateAll(xs=>xs.map(x=>x.getBoundingClientRect().toJSON()));
  const ok=dlg.locator('.modal-status .toast');
  await p.evaluate(()=>{
    io.addMolToDoc(a.doc,io.smilesToMol('COc1ccc(C(O)=O)cc1'));
    be.copyText=async s=>window.clip=s;
    a.queueFileSave=async s=>{window.saved=s.data;return 'spectra.svg';};
    a.ui.showSpectra('nmr');
  });
  await dlg.locator('.rx-data table').waitFor();await frame();
  const start=await position(),actions=dlg.locator('.dfoot button');
  await actions.first().click();await frame();
  assert.equal(await ok.count(),1);
  assert.match(await ok.innerText(),/复制/);
  await actions.nth(2).click();await frame();
  assert.equal(await ok.count(),1);
  assert.match(await ok.innerText(),/SVG/);
  assert.deepEqual(await position(),start);
  assert((await ok.boundingBox()).width<220);
  await p.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)));
  await shot('notice-copy');
  await p.setViewportSize({width:690,height:590});await frame();
  const pos=await position();
  await actions.first().click();await frame();
  assert.deepEqual(await position(),pos);
  const valid=await ok.evaluate(t=>{
    const r=t.getBoundingClientRect();
    return r.left>0&&r.right<innerWidth&&r.bottom<innerHeight&&Array.from(t.closest('.dfoot').querySelectorAll('button')).every(b=>{
      const x=b.getBoundingClientRect();
      return x.top>=r.bottom||x.bottom<=r.top||x.left>=r.right||x.right<=r.left;
    });
  });
  assert(valid);await shot('notice-small');
  await p.evaluate(()=>{
    a.ui.toast('导出失败，请重试','err',null,0,{dismiss:'关闭',modal:a.ui.modal});
    a.ui.toast('已复制','ok',null,3000,{modal:a.ui.modal});
  });
  assert.equal(await dlg.locator('.modal-notices .toast.err').count(),1);
  assert.equal(await ok.count(),1);
  await dlg.locator('.modal-notices button').click();
  await actions.last().click();
  await p.evaluate(()=>{
    a.ui.toast('操作确认','ok',{label:'撤销',run:()=>window.undone=true},0);
    a.ui.toast('无法读取文件','err',null,0,{dismiss:'关闭'});
    a.ui.toast('已复制','ok');a.ui.toast('已导出','ok');
  });
  assert.equal(await p.locator('#toasts .toast').count(),3);
  await p.locator('.canvas-svg').click({position:{x:12,y:12}});
  assert.equal(await p.locator('#toasts .toast').count(),2);
  assert.equal(await p.locator('#toasts .err').count(),1);
  await p.locator('#toasts button').first().click();
  assert(await p.evaluate(()=>window.undone));
  console.log('Modal and canvas notices, button bounds, action and alert retention, deduplication passed');
},{scale:1});
