// All five pages use bundled input examples and the same UI as the desktop
// edition. The two native tests in quantum-replay.cjs supply the numerical data.
const {replay}=require('./quantum-replay.cjs'),assert=require('node:assert/strict');
async function capture(k,id){
  const {p,rect,still}=k,original=p.viewportSize();
  const from={spin:['[CH3]'],esp:['O'],file:['O'],metal:[],series:['CCO']};
  await p.setViewportSize({width:1360,height:id==='series'?1740:id==='esp'?1440:1220});
  const t=await replay(p,from[id]),row=t.pane.locator('.mo-comparison'),area=id==='series'?row:p.locator('.dialog');
  if(id==='spin'){
    assert.equal(await t.mult.inputValue(),'2');
    await t.method.selectOption('spin');await t.calculate();
  }else if(id==='metal'){
    const src='5\nCuCl4 demo\nCu 0 0 0\nCl 1.3 1.3 1.3\nCl 1.3 -1.3 -1.3\nCl -1.3 1.3 -1.3\nCl -1.3 -1.3 1.3\n';
    await t.file('cucl4.xyz',src);
    const ack=t.pane.locator(':scope > label input');await ack.first().waitFor();
    await t.mult.selectOption('2');await t.main.locator('.mo-charge').fill('-2');
    await ack.first().check();await ack.last().check();await t.calculate();
  }else if(id==='series'){
    await t.settings.click();await t.mode.selectOption('media');await t.calculate();
    await row.locator('details summary').click();
    assert.equal(await row.locator('tbody tr').count(),7);
  }else{
    await t.method.selectOption('opt');await t.settings.click();
    await t.pane.locator(':scope > details input[type=checkbox]').check();await t.calculate();
    if(id==='esp')await t.pane.locator('.mo-sections > details > summary').nth(2).click();
    if(id==='file'){
      const out=await t.save('right');assert.match(out.name,/LUMO.*\.cube$/);
      await t.file(out.name,out.content);
      const imported=t.pane.locator('.mo-import');
      await imported.locator('.mo-controls').first().locator('select').last().selectOption('psi');
      await p.waitForFunction(()=>document.querySelector('.mo-import>.warntext')?.textContent||
        document.querySelector('.mo-import button:last-child')&&[...document.querySelectorAll('.mo-import button')].some(v=>v.textContent.startsWith('PNG')&&!v.disabled),null,{timeout:18000});
      assert.equal(await imported.locator('.warntext').textContent(),'');
      await p.waitForTimeout(3600); // save notification fades out
    }
  }
  await p.mouse.move(1,1);await p.evaluate(()=>document.activeElement?.blur());
  await area.scrollIntoViewIfNeeded();await still();
  await k.alone('.dialog');await k.style('.dialog {box-shadow:none!important}');
  const b=await rect(area),marks=[],spec={clip:b.box,r:11,marks,after:async()=>{
    await p.evaluate(()=>{a.ui.closeModal();delete window.go;delete window.replay;});
    await p.setViewportSize(original);
  }};
  const mark=async(side,locator)=>{
    const target=side==='top'&&await locator.evaluate(el=>!!el.closest('.mo-primary-controls > label'))?locator.locator('..'):locator;
    const x=await rect(target);
    const at=side==='top'?[x.cx,Math.max(b.y+3,x.y-3)]:
      side==='bottom'?[x.cx,Math.min(b.b-3,x.b+4)]:[side==='left'?b.x+9:b.r-9,x.cy];
    assert(at[0]>b.x&&at[0]<b.r&&at[1]>b.y&&at[1]<b.b,id+' clipped');
    for(const m of marks)if(side===m.side)assert(Math.hypot(m.at[0]-at[0],m.at[1]-at[1])>26,id+' marks');
    marks.push({at,side});spec[side]=40;
  };
  if(id==='spin'){
    await mark('top',t.method);await mark('top',t.mult);
    await mark('left',t.pane.locator('.mo-result > .mo-controls > select').first());await mark('left',t.show);
  }else if(id==='metal'){
    await mark('right',t.main.locator('button').last());
    await mark('top',t.mult);await mark('top',t.main.locator('.mo-charge'));await mark('top',t.run);
  }else if(id==='esp'){
    await mark('top',t.method);await mark('left',t.settings);
    await mark('left',t.pane.locator('.mo-heading').first());await mark('left',t.pane.locator('.mo-sections > details > summary').nth(2));
  }else if(id==='file'){
    const block=t.pane.locator('.mo-import'),top=block.locator('.mo-controls').first().locator('select');
    await mark('top',top.nth(1));await mark('top',top.nth(2));
    await mark('left',block.locator('.mo-level'));await mark('right',block.locator('button').last());
  }else{
    const headers=row.locator('.mo-table th');
    await mark('top',headers.nth(1));await mark('top',headers.nth(3));
    await mark('left',row.locator('button'));
    const s=await rect(row.locator('summary'));
    assert(s.r+54<b.r,'No space beside comparison summary');
    marks.push({at:[s.r+4,s.cy],from:[31,0]});
  }
  return spec;
}
module.exports=Object.fromEntries(['spin','esp','file','metal','series'].map(id=>['guide-mo-'+id,k=>capture(k,id)]));
