// Localized manual illustrations. The controls, calculations and checks are
// the desktop frontend running against the pinned native test output.
const {replay}=require('./quantum-replay.cjs'),{setup}=require('./advanced-workflows.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const file=n=>fs.readFileSync(path.join(__dirname,'../examples',n),'utf8');
async function capture(k,id){
  const {p,x,tr,rect,still}=k,original=p.viewportSize();
  await p.setViewportSize({width:1370,height:2020});
  const pane=p.locator('.orbital-pane'),dlg=p.locator('.dialog');
  const q=pane.locator('.q-analysis');
  const shot={r:11,marks:[],after:async()=>{
    await x(()=>{a.ui.closeModal();delete window.go;delete window.replay;delete window.calculationHost;});
    await p.setViewportSize(original);
  }};
  const visible=async(target,focus=false)=>{
    if(!focus){await p.mouse.move(2,2);await x(()=>document.activeElement?.blur());}
    await k.alone('.dialog');await k.style('.dialog {box-shadow:none!important}');
    await target.scrollIntoViewIfNeeded();await still();
  };
  let area;
  const region=async(start,end=start,more=0)=>{
    const s=await rect(start),e=await rect(end);
    const x=Math.round(Math.min(s.x,e.x)-more),y=Math.round(s.y-more),
      r=Math.round(Math.max(s.r,e.r)+more),b=Math.round(e.b+more);
    assert(x>=0&&y>=0&&r<=p.viewportSize().width&&b<=p.viewportSize().height&&r>x&&b>y,id+' clip');
    area={x,y,r,b};shot.clip=[x,y,r-x,b-y];
  };
  const point=async(side,loc)=>{
    const box=await rect(loc),at=['left','right'].includes(side)?[side==='left'?area.x+3:area.r-3,box.cy]:
      [box.cx,side==='top'?area.y+3:area.b-3];
    assert(at[0]>area.x&&at[0]<area.r&&at[1]>area.y&&at[1]<area.b,id+' mark '+loc);
    for(const m of shot.marks)if(side===m.side)assert(Math.hypot(at[0]-m.at[0],at[1]-m.at[1])>25,id+' marks');
    shot.marks.push({at,side});shot[side]=38;
  };
  const openRecords=async name=>{
    await p.locator('#menubar button').nth(5).click();
    await (await k.entry({label:'化合物档案',suffix:'…'})).click();
    await p.locator('.notebook [data-tab='+name+']').click();await still();
  };
  if(id==='3d'){
    await x(t=>{
      a.loadFileData({Name:'lactic-acid-3d.sdf',Text:t});
      for(const check of a.doc.usedChecks())check.t=new Date(2026,0,1,10).getTime();
      a.ui.showImportChecks();
    },file('lactic-acid-3d.sdf'));
    await dlg.locator('.projection-row').first().waitFor();
    await visible(dlg);await region(dlg);
    const mol=await rect(dlg.getByRole('button',{name:(await tr('原始三维 MOL'))+'…',exact:true}).first());
    shot.marks.push({at:[mol.cx,mol.b+2],from:[0,29]});
    await point('right',dlg.locator('.ick-act button').nth(1));
    return shot;
  }
  if(id==='units'){
    await x(()=>{io.addMolToDoc(a.doc,io.smilesToMol('COc1ccccc1'));a.editor.fit();a.ui.refresh();});
    await openRecords('optical');await dlg.locator('.op-method').selectOption('em');
    const input=dlg.locator('[data-param=input]');
    await input.fill(file('simulated-em.tsv').replace('Intensity','Emission (photons/s/nm)'));
    const unit=dlg.locator('[data-param=unit]');
    assert.equal(await unit.inputValue(),'photon');
    await dlg.getByRole('button',{name:await tr('计算'),exact:true}).click();
    await dlg.locator('.op-chart svg').waitFor();
    await visible(dlg);
    await input.evaluate(el=>{el.scrollTop=0;el.scrollLeft=0;});
    const root=dlg.locator('.op-input');
    await region(root,dlg.locator('.op-run'),8);
    await point('left',input);await point('left',unit);return shot;
  }
  if(['levels','profile'].includes(id)){
    await setup(p,'orbital');
  }else if(id==='fragment'){
    const t=await replay(p,['CCCCCC']);await t.settings.click();await t.mode.selectOption('confs');await t.calculate();
    const row=pane.locator('.mo-comparison');
    await row.locator('select').first().selectOption('0');
    await row.locator('select').last().selectOption('fragment');
    await row.locator('.mo-fragment-map input').first().fill('2, 3');
    await visible(row);
    await row.locator('.mo-scroll').first().evaluate(s=>s.scrollLeft=s.scrollWidth);
    await region(row,row,4);
    await point('left',row.locator('button.mo-export-comparison'));
    await point('left',row.locator('.mo-fragment-map input').first());
    await point('top',row.locator('.mo-table th').last());
    return shot;
  }else if(['task','geometry'].includes(id)){
    const t=await replay(p,['O']);
    await t.method.selectOption('opt');await t.settings.click();
    await t.pane.locator(':scope > details input[type=checkbox]').check();
    await t.settings.click();await t.calculate();
    if(id==='task'){
      await visible(t.main);await region(t.main,pane.locator('.mo-summary'),8);
      await point('top',t.method);await point('left',t.settings);
      await point('left',pane.locator('.mo-initial-point'));
      return shot;
    }
  }else{
    const t=await replay(p,['CCO']);await t.calculate();
    if(id==='formats'){
      const s=t.pane.locator('.mo-save select');
      await s.selectOption('odmo');await s.click();
      const list=dlg.locator('.format-list');
      await list.waitFor();await visible(list,true);await k.style('.dialog > :not(.format-list),.dialog > :not(.format-list) * {visibility:hidden!important}');
      await region(list,list,5);
      const rows=list.locator('[role=option]');
      await point('left',rows.nth(2));await point('left',rows.nth(4));await point('left',rows.nth(6));return shot;
    }
    const result=await t.save('odmo');
    await t.pane.getByRole('button',{name:await tr('添加到档案'),exact:true}).click();await still();
    await p.keyboard.press('Escape');await t.pane.waitFor({state:'hidden'});
    await openRecords('calculations');
    const cur=dlg.locator('.qc-lab .qc-data'),action=cur.locator('.q-analysis-actions').first();
    const chooser=p.waitForEvent('filechooser');
    await action.locator('button').first().click();await (await chooser).setFiles({name:result.name,mimeType:'application/octet-stream',buffer:Buffer.from(result.content)});
    await action.locator('button').nth(1).waitFor();
    await visible(cur);await region(cur,action,5);
    await point('bottom',action.locator('button').first());await point('bottom',action.locator('button').nth(1));return shot;
  }
  await q.locator('summary').click();await q.locator('.q-plot svg').waitFor();
  if(id==='profile'){
    await q.locator('.q-tab').nth(3).click();await q.locator('.q-images canvas').first().waitFor({timeout:30000});
    await visible(q);await region(q,q,7);
    await point('left',q.locator('.q-analysis-status').first());
    await point('left',q.locator('.q-slice-controls select'));await point('right',q.locator('.q-pair-ids'));
  }else if(id==='levels'){
    await q.locator('.q-analysis-inner select').nth(2).selectOption('near');
    await visible(q);await region(q,q,7);
    await point('left',q.locator('.q-analysis-inner select').first());
    await point('right',q.locator('.q-analysis-actions').first());await point('left',q.locator('table'));
  }else{
    await q.locator('.q-tab').nth(2).click();
    const input=q.locator('.q-analysis-inner input').first();
    await input.fill('2, 1, 3');await visible(q);await region(q,q,7);
    await point('left',q.locator('.q-analysis-status'));await point('left',input);
    await point('left',q.locator('table').last());
  }
  return shot;
}
module.exports=Object.fromEntries(['task','formats','replay','levels','geometry','profile','fragment','3d','units']
  .map(id=>['guide-q-'+id,k=>capture(k,id)]));
