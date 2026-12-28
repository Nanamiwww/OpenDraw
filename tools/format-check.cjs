const assert=require('node:assert/strict');
module.exports=async(p,select,n,groups=0)=>{
  const before=await select.inputValue(),box=p.locator('.dialog .format-list');
  await select.click();await box.waitFor();
  assert.equal(await box.getAttribute('aria-label'),await select.getAttribute('aria-label'));
  assert.equal(await box.locator('[role=group]').count(),groups);
  assert.equal(await box.locator('[role=option]').count(),n);
  await p.keyboard.press('End');
  const check=await box.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=el.querySelector('.active').getBoundingClientRect();
    return [x.top>=r.top-1,x.bottom<=r.bottom+1,r.top>=4,r.bottom<=innerHeight-4,r.left>=4,r.right<=innerWidth-4,
      r.height>0,el.clientWidth>=el.scrollWidth-1,el.querySelectorAll('[aria-selected=true]').length===1,
      ![...el.querySelectorAll('[role=option],.format-label')].some(v=>v.scrollWidth>v.clientWidth+2)];
  });
  assert(check.every(Boolean),JSON.stringify(check));assert.equal(await select.inputValue(),before);
  await p.keyboard.press('Escape');await box.waitFor({state:'detached'});
  assert.equal(await select.inputValue(),before);assert(await select.evaluate(s=>s===document.activeElement));
};
