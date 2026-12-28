const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const output=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  p.on('console',e=>{if(e.type()==='error')console.error(e.text());});
  const panel=p.locator('.rx-dialog'),table=panel.locator('.sn-table'),list=table.locator('tbody tr');
  const plot=k=>panel.locator('[data-series="'+k+'"]');
  const ref=panel.locator('.sn-ref select'),site=panel.locator('.sn-site select');
  const solvent=panel.locator('.sn-medium select'),mode=panel.locator('.rx-bar > select');
  const snap=async name=>{if(output)await panel.screenshot({path:path.join(output,'nmr-series-'+name+'.png')});};
  const wait=async()=>{await p.waitForFunction(()=>document.querySelector('.sn-site select:enabled,.rx-nmr-series .rx-status.warn'),null,{timeout:7700});assert.ok(!await panel.locator('.rx-status.warn').count(),await panel.innerText());await frame();};
  const read=async k=>plot(k).locator('text').allTextContents();
  const download=async(label,name)=>{
    const pending=p.waitForEvent('download');
    await panel.getByRole('button',{name:label,exact:true}).click();
    const file=await pending;
    if(output)await file.saveAs(path.join(output,'nmr-series-'+name));
    return fs.readFile(await file.path(),'utf8');
  };
  const initial=await p.evaluate(async()=>{
    const {assignmentIndex}=await import('./js/nmr-assignment.js');
    for(const [i,s] of ['COc1ccccc1','COc1ccc(Cl)cc1','COc1ccc(C#N)cc1','COc1ccc(N)cc1'].entries()){
      const {atoms}=io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:(i%2)*210,y:Math.floor(i/2)*160}});
      if(!i)a.doc.notebook=assignmentIndex(a.doc,atoms).update({key:'1H',ids:[atoms[0]]},'PRIVATE-label');
    }
    a.editor.fit();a.editor.requestRender();a.ui.refresh();return JSON.stringify(a.doc.toJSON());
  });
  const open=async()=>{
    await p.locator('#menubar button').getByText('分析',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('核磁谱图对比…',{exact:true}).click();
    await wait();
  };
  await open();await snap('stack');
  assert.equal(await list.count(),4);
  for(const k of ['1H','13C']){
    assert.equal(await plot(k).locator('[data-mark]').count(),4);
    assert.equal(await list.first().locator('[data-change="'+k+'"]').innerText(),'—');
  }
  const exported=(await download('导出 TSV…','raw.tsv')).trim().split(/\r?\n/).slice(4,8).map(r=>r.split('\t'));
  for(const [j,k] of ['1H','13C'].entries()){
    const pos=4+2*j,refShift=Number(exported[0][pos]);
    assert.ok(refShift>1);
    for(let i=1;i<4;++i){
      const raw=Number(exported[i][pos]),dx=Number(exported[i][pos+1]);
      assert.ok(Math.abs(raw-refShift-dx)<1e-11);
      const value=list.nth(i).locator('[data-change="'+k+'"]');
      assert.ok(Math.abs(dx-Number(await value.getAttribute('title')))<.0000051);
      const s=await value.innerText();
      if(s==='≈0')assert.ok(dx!==0&&Math.abs(dx)<.0005*10**j);
      else {assert.equal(s.split('.')[1].length,3-j);assert.ok(Math.abs(dx-Number(s))<=.00050001*10**j);}
    }
  }
  const methoxy=await site.inputValue();
  const before=await list.allTextContents();
  await solvent.selectOption('DMSO-d6');await frame();assert.notDeepEqual(await list.allTextContents(),before);
  await mode.selectOption('overlay');await frame();await snap('overlay');
  const carbon=await read('13C'),h=await read('1H');
  const box=await plot('1H').boundingBox();
  await p.mouse.move(box.x+box.width*.46,box.y+box.height*.3);await p.mouse.down();
  await p.mouse.move(box.x+box.width*.78,box.y+box.height*.44,{steps:5});await p.mouse.up();await frame();
  assert.notDeepEqual(await read('1H'),h);assert.deepEqual(await read('13C'),carbon);
  await snap('zoom');
  const svg=await download('导出 SVG…','zoom.svg');
  assert.ok(svg.includes('DMSO-d₆')&&svg.includes('nmrshiftdb2')&&svg.includes('NMRexp')&&!svg.includes('PRIVATE-label'));
  assert.equal((svg.match(/data-series=/g)||[]).length,2);
  assert.equal(await p.evaluate(xml=>!new DOMParser().parseFromString(xml,'image/svg+xml').querySelector('parsererror'),svg),true);
  await panel.getByRole('button',{name:'全谱'}).click();await mode.selectOption('stack');await frame();
  const alt=await site.locator('option').nth(2).getAttribute('value');
  await list.first().locator('svg [data-id="'+alt+'"]').click();await wait();
  assert.equal(await site.inputValue(),alt);
  assert.ok(await plot('13C').locator('[data-mark]').count());
  const other=list.nth(1).locator('select');
  await other.selectOption('');await frame();
  for(const k of ['1H','13C'])assert.equal(await list.nth(1).locator('[data-change="'+k+'"]').innerText(),'—');
  await other.selectOption({index:2});await frame();
  assert.equal(await list.nth(1).locator('.sn-kind').innerText(),'手动');
  const tableData=await download('导出 TSV…','table.tsv');
  assert.ok(!tableData.includes('PRIVATE-label')&&tableData.includes('手动')&&tableData.includes('Δδ ¹³C'));
  await other.selectOption('auto');await frame();
  await ref.selectOption('2');await wait();
  assert.equal(await list.nth(2).locator('.sn-kind').innerText(),'参照');
  await ref.selectOption('0');await wait();
  await site.selectOption(methoxy);await wait();
  const peak=plot('1H').locator('circle[data-mark="0"]');
  const coord=await peak.boundingBox();
  await site.selectOption(alt);await wait();
  await p.mouse.click(coord.x+coord.width/2,coord.y+coord.height/2);await wait();
  assert.equal(await site.inputValue(),methoxy);
  await panel.locator('.dock-actions button').first().click();await frame();
  await p.locator('.dock-zoom').getByRole('button',{name:'适合窗口'}).click();await frame();
  const pos=await p.evaluate(id=>{
    const o=a.doc.atoms.get(+id),t=a.editor.viewport.getScreenCTM();
    const v=new DOMPoint(o.x,o.y).matrixTransform(t);
    return [v.x,v.y];
  },alt);
  assert.ok(await p.evaluate(()=>a.editor.sceneLayer.querySelectorAll('*').length>30));
  await p.mouse.click(...pos);await wait();assert.equal(await site.inputValue(),alt);
  assert.equal(await p.locator('#canvasWrap .dock-mark').count(),1);
  if(output)await p.screenshot({path:path.join(output,'nmr-series-dock.png')});
  await panel.locator('.dock-actions button').first().click();
  await p.keyboard.press('Escape');await frame();
  assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),initial);
  await p.evaluate(()=>{for(const a0 of [...a.doc.atoms.values()].filter(x=>x.y<90))a.editor.sel.atoms.add(a0.id);a.ui.refresh();});
  await open();assert.equal(await list.count(),2);
  console.log('Paired nuclei, 4 structures, stack, overlay, zoom, media, mapping, manual correction, both views, origination, docked canvas, private exports and selection scope passed.');
},{width:1190,height:787,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
