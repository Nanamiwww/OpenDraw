const probe=require('./browser-local.cjs'), assert=require('node:assert/strict'), path=require('node:path');
probe(async({p,frame})=>{
  const key=s=>p.keyboard.press(s);
  const field=p.locator('.cmd-query input'), selected=p.locator('.cmd-row[aria-selected=true]');
  const open=async()=>{await key('Control+Shift+P'); await field.waitFor(); await frame();
    assert(await field.evaluate(el=>el===document.activeElement));};
  const snap=async name=>{if(process.env.QA_DIR)await p.locator('.cmd-dialog').screenshot({path:path.join(process.env.QA_DIR,'cmd-'+name+'.png')});};
  // A late host detection must not reset our simulated desktop during a copy action.
  await probe.until(p,()=>!!a.startupRecovery);
  await p.evaluate(()=>{
    a.settings.recent=['private-canary.chemdoc'];a.ui.setDesktop(true);a.editor.svg.focus();
  });
  await open();
  assert(!(await p.locator('.cmd-list').textContent()).includes('private-canary'));
  // Compare the actual list, including menus that deliberately have no leading
  // artwork, with the same idle/checked commands shown on the quick toolbar.
  const artwork=await p.evaluate(async()=>{
    const {menuCommands,findCommands}=await import('./js/command-search.js');
    const {commandIcon}=await import('./js/command-icons.js'),{icon}=await import('./js/icons.js');
    const list=findCommands(menuCommands(a.ui.menuDefs()),''),rows=[...document.querySelectorAll('.cmd-row')];
    const failures=[],fallback=[],checked=[];
    for(const [i,{item}] of list.entries()){
      const id=item.cmd;
      if(!id)continue;
      const glyph=item.checked?'check':commandIcon(id),ref=document.createElement('div');
      ref.innerHTML=icon(glyph);
      if(!item.checked&&!item.icon)fallback.push(id);
      if(item.checked)checked.push(id);
      if(!rows[i]?.querySelector('.cmd-icon svg')?.isEqualNode(ref.firstChild))failures.push(id);
    }
    return {failures,fallback,checked};
  });
  assert.deepEqual(artwork.failures,[]);
  assert(artwork.fallback.includes('import')&&artwork.fallback.includes('part'));
  assert(artwork.checked.includes('snap'));
  assert.equal(await selected.count(),0);
  await key('Enter');assert(await field.isVisible());
  for(const [query,label,glyph] of [
    ['复制为图片','复制图片','copyImage'],['复制为可编辑对象','复制可编辑对象','copyObject'],
    ['解离与分配','解离与分配','acidBase'],['三维构象','三维构象','conformer'],
    ['分子轨道','分子轨道','orbitalLevels'],['化合物档案','化合物档案','archive'],
    ['核磁谱图对比','核磁谱图对比','stackedPeaks'],
  ]){
    await field.fill(query);
    assert.equal(await selected.locator('.cmd-label').textContent(),label);
    assert(await selected.evaluate(async(el,glyph)=>{
      const ref=document.createElement('div');ref.innerHTML=(await import('./js/icons.js')).icon(glyph);
      return el.querySelector('.cmd-icon svg')?.isEqualNode(ref.firstChild);
    },glyph),query);
  }
  await field.fill('IUPAC');assert.equal(await selected.getAttribute('aria-disabled'),'true');
  await key('Enter');assert(await field.isVisible());
  await field.fill('nmr');
  await field.dispatchEvent('keydown',{key:'Enter',isComposing:true,bubbles:true});
  await field.dispatchEvent('keydown',{key:'Escape',isComposing:true,bubbles:true});
  assert(await field.isVisible());
  await key('Escape');await frame();
  assert(await p.evaluate(()=>document.activeElement===a.editor.svg));
  await p.evaluate(()=>{
    io.addMolToDoc(a.doc,io.smilesToMol('CC(=O)OCC'));
    a.editor.selectAll();a.editor.setZoom(.5);a.editor.requestRender();
  });
  await frame();
  // Do not put anything on the real clipboard. Each entry keeps its original
  // behavior, and the split arrow alone can change the default format.
  const copy=await p.evaluate(async()=>{
    const ui=a.ui,{icon}=await import('./js/icons.js'),calls=[],errors=[];
    const mock={copy:a.copy,copyOle:a.copyOle,saveSettings:a.saveSettings};
    const mode=a.settings.copyMain;
    a.copy=cut=>{calls.push(cut?'cut':'image');};a.copyOle=()=>{calls.push('ole');};a.saveSettings=()=>{};
    try {
      for(const kind of ['ole','image']){
        const key=kind==='ole'?'Ctrl+J':'Ctrl+C',ref=document.createElement('div');
        ref.innerHTML=icon(kind==='ole'?'copyObject':'copyImage');
        const row=()=>[...ui.popup.el.querySelectorAll('.mi')].find(x=>x.querySelector('.mi-key')?.textContent===key);
        ui.qCopyArrow.click();row().click();ui.qCopyMain.click();
        if(ui.copyMainKind()!==kind||!ui.qCopyMain.querySelector('svg')?.isEqualNode(ref.firstChild))errors.push('quick '+kind);
        ui.showContextMenu({clientX:40,clientY:60},null,null);
        if(!row()?.querySelector('svg')?.isEqualNode(ref.firstChild))errors.push('context '+kind);
        row().click();
        // Fixed-format commands must remain independent of the main button.
        ui.menuActions().find(it=>it.key===(kind==='ole'?'Ctrl+C':'Ctrl+J')).run();
        if(ui.copyMainKind()!==kind)errors.push('changed '+kind);
      }
    }finally{ui.closePopup();Object.assign(a,mock);a.settings.copyMain=mode;ui.updateCopyButton();a.editor.svg.focus();}
    return {calls,errors};
  });
  assert.deepEqual(copy,{calls:['ole','ole','ole','image','image','image','image','ole'],errors:[]});
  const before=await p.evaluate(()=>[a.doc.version,a.editor.selectionKeys(),a.history.canUndo(),a.dirty]);
  await key('Control+2');await frame();
  const {zoom,dx,dy}=await p.evaluate(()=>{
    const e=a.editor,b=e.frameBox(e.currentScene()),r=e.viewCenterDoc();
    return {zoom:e.zoom,dx:Math.abs(r.x-(b.x1+b.x2)/2),dy:Math.abs(r.y-(b.y1+b.y2)/2)};
  });
  assert(zoom>.5 && dx<.001 && dy<.001,JSON.stringify({zoom,dx,dy,bounds:await p.evaluate(()=>[a.editor.frameBox(),a.editor.viewCenterDoc(),a.editor.viewRectScreen(),document.activeElement?.tagName])}));
  await open();await snap('all');
  await field.fill('Ctrl Shift F');assert.match(await selected.innerText(),/子结构/);
  await field.fill('复制为 smiles');assert.match(await selected.innerText(),/SMILES/);
  await field.fill('结构 对齐');assert((await p.locator('.cmd-row').count())>=3);
  const first=await selected.innerText();await key('ArrowDown');assert.notEqual(await selected.innerText(),first);
  await key('ArrowUp');assert.equal(await selected.innerText(),first);
  await field.fill('ＮＭＲ');assert.match(await selected.innerText(),/核磁/);
  await key('Enter');await p.locator('.rx-data table').waitFor();
  await key('Escape');await frame();
  await open();await field.fill('删除');assert.equal(await selected.count(),0);
  await key('Enter');assert(await field.isVisible());
  await field.fill('<b>');assert.equal(await selected.count(),0);
  await field.fill('IUPAC');await selected.click();await p.locator('.nw-dialog').waitFor();
  await key('Escape');await frame();
  assert.deepEqual(await p.evaluate(()=>[a.doc.version,a.editor.selectionKeys(),a.history.canUndo(),a.dirty]),before);
  await open();await field.fill('Ctrl+2');await p.evaluate(()=>a.editor.clearSelection());
  await key('Enter');await frame();
  assert(!(await field.isVisible()));
  await p.setViewportSize({width:960,height:540});await frame();
  await open();await field.fill('自定义原子快捷键');await key('Enter');
  await p.getByRole('button',{name:'添加按键'}).click();
  const atomKey=p.locator('.hk-key').last(),hint=p.locator('.dialog .note[role=status]');
  const help=await hint.innerText();
  for(const k of ['a','z']){
    await atomKey.press(k);
    assert.equal(await atomKey.inputValue(),'');
    assert.match(await hint.innerText(),/单按 A 连接苯基，单按 Z 连接乙炔基/);
    assert(await hint.evaluate(el=>{
      const r=el.getBoundingClientRect(),box=el.closest('.dbody').getBoundingClientRect();
      return r.top>=box.top-1&&r.bottom<=box.bottom+1;
    }));
  }
  for(const k of ['Shift+A','Shift+Z']){
    await atomKey.press(k);assert.equal(await atomKey.inputValue(),k);
    assert.equal(await hint.innerText(),help);
  }
  await key('Escape');await frame();
  await key('F1');await frame();
  const examples=await p.locator('.dialog .keys').innerText();
  for(const literal of ['CO₂Me','CF₃','=CH₂','CO2Et','CH2OH'])assert(examples.includes(literal),literal);
  await key('Escape');await frame();
  // Narrow layouts must still open the picker. The glyph follows the default
  // without turning the overflow row into a second direct copy command.
  await p.setViewportSize({width:720,height:700});await frame();
  for(const kind of ['ole','image']){
    await p.evaluate(kind=>{a.ui.desktop=true;a.settings.copyMain=kind;a.ui.updateCopyButton();a.ui.layoutTopbar();},kind);
    assert(await p.locator('#quickbar [data-command=copy]').isHidden());
    await p.locator('#quickbar .qmore').click();
    const row=p.locator('#popups .mi').filter({hasText:'复制…'});
    assert(await row.evaluate(async(el,kind)=>{
      const ref=document.createElement('div');
      ref.innerHTML=(await import('./js/icons.js')).icon(kind==='ole'?'copyObject':'copyImage');
      return el.querySelector('.mi-ic svg')?.isEqualNode(ref.firstChild);
    },kind));
    await row.click();
    assert.equal(await p.evaluate(()=>a.ui.popup?.kind),'copy');
    await key('Escape');
  }
  await p.setViewportSize({width:960,height:600});
  for(const lang of ['zh-CN','zh-TW','en','ja','ko','de','fr','es','pt','ru']){
    await p.evaluate(async lang=>{await (await import('./js/i18n.js')).useLanguage(lang,false);a.ui.buildQuickbar();a.ui.buildMenubar();},lang);
    await frame();await open();
    if(lang==='de')await snap('de');
    assert(await p.locator('.cmd-dialog,.cmd-query,.cmd-row,.cmd-dialog .dfoot').evaluateAll(els=>els.every(e=>e.scrollWidth<=e.clientWidth+1)),lang);
    await field.fill('ctrl+k');assert.equal(await selected.count(),1);
    await key('Escape');await frame();
    if(lang==='de'){
      await p.evaluate(()=>{a.editor.selectAll();a.ui.refresh();});await frame();
      assert.match(await p.locator('.tilt-action').getAttribute('title'),/Strg\+Shift\+D/);
    }
    await key('F1');await frame();
    if(!['zh-CN','zh-TW','ja'].includes(lang))assert(!/\p{Script=Han}/u.test(await p.locator('.dialog').innerText()),lang+' F1');
    await key('Escape');await frame();
  }
  console.log('Command search, live selection, IME, disabled items, private titles, view-only fit, 10 languages OK');
}).catch(e=>{console.error(e);process.exitCode=1;});
