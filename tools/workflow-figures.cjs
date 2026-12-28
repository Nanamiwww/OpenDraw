// Screens for the practice chapters. The browser has no external network
// access and all examples and clipboard substitutes are synthetic.
const path=require('node:path');
const example=name=>path.resolve(__dirname,'../examples',name);
async function launch(k,name){
  await k.x(async key=>{
    const {tr}=await import('./js/i18n.js');
    const flat=items=>items.flatMap(i=>[i,...(Array.isArray(i.sub)?flat(i.sub):[])]);
    const item=flat(a.ui.menuDefs().flatMap(m=>m.items)).find(i=>i.label===tr(key)+'…'||i.label===tr(key+'…'));
    if(!item||item.disabled)throw Error('Unavailable command '+key);
    item.run();
  },name);
  await k.p.locator('.dialog').waitFor();
  await k.still();
}
async function click(k,key,where='.dialog'){
  await k.p.locator(where).getByRole('button',{name:await k.tr(key),exact:true}).click();
  await k.still();
}
async function record(k,key){
  await k.open('synthetic-record.chemdoc');
  await launch(k,'化合物档案');
  await k.p.locator('[data-tab='+key+']').click();
  await k.still();
}
async function picture(k,left,below=[]){
  await k.x(()=>document.activeElement?.blur());
  await k.p.mouse.move(2,2);
  const spec=await k.dialogFigure(left,below);
  const [,y,,h]=spec.clip;
  for(const mark of spec.marks){
    if(mark.at[1]<y||mark.at[1]>y+h+5)throw Error('Off-screen marker at '+mark.at);
  }
  return spec;
}
module.exports={
  'measure-ratio':async k=>{
    await k.x(()=>{
      const d=new D();
      for(const [s,x] of [['CCO',0],['O',100]])io.addMolToDoc(d,io.smilesToMol(s),{center:{x,y:0}});
      a.replaceDoc(d);a.editor.setTool({kind:'select'});a.editor.fit();a.editor.selectAll(true);a.ui.refresh();
    });
    await k.still();await k.p.locator('#ins-tab-chem').click();
    await k.p.locator('.chem-scope button').filter({hasText:await k.tr('按比例计算')}).first().click();
    await k.p.locator('.unit-comps input').first().fill('2');
    return picture(k,['.unit-comps input','.unit-result dl'],['.dialog .primary']);
  },
  'series-table':async k=>{
    await k.open('series-sites.chemdoc');await launch(k,'按 R 基表生成结构');
    await k.p.locator('.series-design .wf-tile').nth(5).waitFor();
    return picture(k,['.series-design textarea','.series-design .wf-tools'],['.dialog .primary']);
  },
  'series-fit':async k=>{
    await k.open('series.chemdoc');await launch(k,'骨架对齐与差异');
    await k.p.locator('.align-grid .wf-tile').nth(5).waitFor();
    return picture(k,['.wf-tools select','.align-grid .wf-tile >> nth=0'],['.dialog .primary']);
  },
  'route-check':async k=>{
    await k.open('linked-yield.chemdoc');await launch(k,'检查反应路线');
    return picture(k,['.step-list'],['.dialog .dfoot button']);
  },
  'batch-pictures':async k=>{
    await k.open('series.chemdoc');await k.select();await launch(k,'出图区域与批量导出');
    await click(k,'添加当前选区');await k.p.locator('.region-detail input[type=text]').fill('Figure 1');
    await k.p.locator('.region-detail select').first().selectOption('png');
    await k.p.locator('.region-detail input[data-number]').fill('4.2');
    await k.p.locator('.region-detail img').evaluate(img=>img.decode());
    return picture(k,['.region-editor > .wf-tools','.region-pick'],['.dialog .dfoot button >> nth=1','.dialog .primary']);
  },
  'snapshot':async k=>{
    await k.open('linked-yield.chemdoc');await launch(k,'本机历史记录');
    await k.p.locator('.history-pane input[type=text]').fill('Scheme A');
    await k.p.locator('.history-pane .scheme-edit button').click();
    await k.p.locator('.snapshot-list option').first().waitFor({state:'attached'});
    await k.p.waitForFunction(()=>!a.ui.modal.dlg._primary.disabled);
    return picture(k,['.history-pane .scheme-edit input','.snapshot-list'],['.dialog .primary']);
  },
  'record-hrms':async k=>{
    await record(k,'ms');
    await k.p.locator('[data-field=found]').waitFor();
    return picture(k,['.notebook-tabs','.nb-pane .nb-fields','.nb-readout'],['.dialog .primary']);
  },
  'measured-data':async k=>{
    await record(k,'spectrum');
    await k.p.locator('.nb-pane .nb-chart svg').waitFor();
    await k.p.locator('.nb-pane label').filter({hasText:await k.tr('归一化')}).last().click();
    return picture(k,['.nb-import','.nb-spectra','.nb-pane .wf-tools >> nth=1']);
  },
  'j-lines':async k=>{
    await record(k,'nmr');
    await k.p.locator('.notebook summary').click();await click(k,'模拟');
    await k.p.locator('.nb-chart svg').waitFor();
    await k.p.locator('.nb-pane .nb-chart').evaluate(e=>e.scrollIntoView({block:'end'}));
    return picture(k,['.nb-pane summary','[data-field=couplings]','.nb-chart']);
  },
  'titration':async k=>{
    await k.open('aspirin.chemdoc');await launch(k,'解离与分配');
    await k.p.locator('.ion-pane details:has(.ion-table) > summary').click();
    await k.p.locator('.ion-table').fill(k.example('simulated-titration.tsv'));
    await click(k,'拟合 pKₐ');
    await k.p.locator('.ion-table').evaluate(el=>{
      // Expand the resizable input to the height of all 14 simulated data rows.
      el.style.height=(el.scrollHeight+el.offsetHeight-el.clientHeight+2)+'px';
      el.scrollTop=0;
      if(el.scrollHeight>el.clientHeight)throw Error('Titration data are clipped');
    });
    if(!/4\.65\s+R² >0\.9999/.test(await k.p.locator('.ion-pane').innerText()))throw Error('Unexpected fit');
    // Show the measured-data controls and fit together. The unrelated structure
    // prediction above can scroll the real fit and its third callout out of view.
    const area=k.p.locator('.ion-pane details:has(.ion-table)');
    await area.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await k.x(()=>document.activeElement?.blur());
    await k.p.mouse.move(2,2);
    const fit=area.getByRole('button',{name:await k.tr('拟合 pKₐ'),exact:true});
    const spec=await k.dialogFigure([area.locator('summary'),'.ion-table'],[fit]);
    const row=await k.rect(area),footer=await k.rect('.dialog .dfoot'),result=await k.rect('.ion-fit-summary');
    if(row.y<spec.clip[1]||row.b>footer.y||result.b>row.b+1||result.r>row.r+1)
      throw Error('Titration controls or result are clipped');
    spec.clip[1]=row.y;
    spec.clip[3]=row.height+Math.min(5,footer.y-row.b);
    return spec;
  },
  'conformer':async k=>{
    await k.open('aspirin.chemdoc');await launch(k,'三维构象');
    await k.p.locator('.conformer-pane input[type=file]').setInputFiles(example('lactic-acid-3d.sdf'));
    const s=await k.tr('文件中的三维坐标');
    await k.p.waitForFunction(x=>document.querySelector('.conformer-state').innerText.includes(x),s);
    await k.p.locator('.conformer-pane canvas').press('ArrowRight');
    return picture(k,['.conformer-pane canvas','.conformer-pane .conformer-which']);
  },
  'image-carbon':async k=>{
    await launch(k,'从图片提取结构');
    await k.p.locator('.ink-pane input[type=file]').setInputFiles(example('carbon-skeleton.png'));
    await k.p.locator('.ink-pane input[type=checkbox]').waitFor();
    await k.p.locator('.ink-pane input[type=checkbox]').check();
    return picture(k,['.ink-compare','.ink-pane input[type=range]','.ink-pane input[type=checkbox]'],['.dialog .primary']);
  },
  'compound-library':async k=>{
    await k.open('series.chemdoc');await launch(k,'本机化合物库');
    await click(k,'加入画布结构');
    await k.p.locator('.library-results option').nth(5).waitFor({state:'attached'});
    await k.p.locator('.library-pane .scheme-edit select').first().selectOption('pattern');
    await k.p.locator('.library-pane input[type=search]').fill('c1ccccc1');
    await click(k,'搜索');
    await k.p.locator('.library-results option').nth(5).waitFor({state:'attached'});
    return picture(k,['.library-pane .scheme-edit','.library-pane input[type=search]','.library-results'],['.dialog .primary']);
  },
};
