// Exercise real controls. Use a blank document and synthetic captions only.
const assert=require('node:assert/strict');
const path=require('node:path');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const shot=async id=>{if(process.env.QA_DIR)await p.screenshot({path:path.join(process.env.QA_DIR,id+'.png'),scale:'css',animations:'disabled'});};
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const focus=()=>p.evaluate(()=>a.editor.svg.focus());
  const snapshot=()=>p.evaluate(()=>a.doc.toJSON());
  const q=selector=>p.locator(selector);
  const toolbar=()=>p.evaluate(()=>{
    const {qbItems,qMore}=a.ui;
    const visible=[...document.querySelector('#quickbar').children].filter(el=>!el.hidden&&el!==qMore);
    return {
      order:visible.map(el=>el.matches('.sep')?'|':qbItems.find(it=>it.el===el)?.icon).join(' '),
      hidden:qbItems.filter(it=>it.el.hidden).map(it=>it.label),
      more:!qMore.hidden,
    };
  });
  await p.evaluate(()=>{a.ui.setDesktop(true);a.ui.layoutTopbar();});
  const full='newDoc open save | undo redo | naming | copyImage export | search';
  assert.equal((await toolbar()).order,full);
  for(const width of [1070,960,880,820,760,670,560]){
    await p.setViewportSize({width,height:780});await frame();
    const {order,hidden,more}=await toolbar();
    assert(!/^\||\|$|\| \|/.test(order),'dangling separator at '+width);
    assert.equal(more,hidden.length>0);
    if(!more)continue;
    const overflow=q('#quickbar .qmore');
    await overflow.focus();await press(width===820?'Enter':'ArrowDown');
    assert.equal(await overflow.getAttribute('aria-expanded'),'true');
    assert.deepEqual(await q('#popups .menu .mi-label').allTextContents(),hidden);
    assert.equal(await p.evaluate(()=>document.activeElement.matches('#popups .mi')),true);
    await press('Escape');
    assert.equal(await overflow.getAttribute('aria-expanded'),'false');
    assert.equal(await p.evaluate(()=>document.activeElement===a.ui.qMore),true);
  }
  await p.setViewportSize({width:1220,height:780});await frame();
  assert.equal((await toolbar()).order,full);
  await focus();
  const before=await snapshot();
  await press('2');
  assert(await q('#emptyState').isHidden());
  assert.equal(await p.evaluate(()=>a.editor.tool.variant),'double');
  const zoom=q('#sbZoom .zval'),entry=q('.zoom-entry input');
  await zoom.click();
  assert.equal(await zoom.getAttribute('aria-expanded'),'true');
  assert(await q('.zoom-command').last().isDisabled());
  assert.equal(await q('.zoom-presets button').count(),12);
  for(const bad of ['4.99','1600.1','1e2','%','90 deg','']){
    await entry.fill(bad);
    assert(await q('.zoom-entry button').isDisabled(),bad);
    await press('Enter');
    assert(await entry.isVisible());
  }
  await entry.fill('１３７，５％');
  await shot('scale');
  await press('Enter');
  assert.equal(await zoom.textContent(),'137.5%');
  assert.equal(await p.evaluate(()=>a.editor.zoom),1.375);
  assert.equal(await zoom.getAttribute('aria-expanded'),'false');
  await q('.tab-new').click();await frame();
  await zoom.click();await entry.fill('112.25');await press('Enter');
  assert.equal(await zoom.textContent(),'112.25%');
  for(const [id,expected] of [[1,'137.5%'],[2,'112.25%'],[1,'137.5%']]){
    await q('[data-tab-id="'+id+'"]').click();await frame();
    assert.equal(await zoom.textContent(),expected);
    await zoom.click();assert.equal(await entry.inputValue(),expected.slice(0,-1));await press('Escape');
    assert.equal(await p.evaluate(()=>a.editor.zoom),Number(expected.slice(0,-1))/100);
  }
  // A blank canvas is a real viewport. Fitting restores a comfortable
  // start, and a second identical fit must not discard the manual view.
  await q('[data-tab-id="2"]').click();await frame();
  assert.equal(await zoom.textContent(),'112.25%');
  const viewport=()=>p.evaluate(()=>({z:a.editor.zoom,x:a.editor.pan.x,y:a.editor.pan.y,
    label:a.ui.zoomLabel.textContent,hasPrevious:a.editor.hasPreviousView()}));
  await zoom.click();await entry.fill('73.5');await press('Enter');
  const typed=await viewport();
  assert.equal(typed.label,'73.5%');
  await press('Control+0');
  const blankFit=await viewport();
  assert.notEqual(typed.z,blankFit.z);
  await press('Control+0');assert.deepEqual(await viewport(),blankFit);
  await press('Control+4');assert.deepEqual(await viewport(),typed,'empty canvas lost its prior view');
  await press('Control+4');assert.deepEqual(await viewport(),blankFit);
  await press('Control+4');
  await q('[data-tab-id="1"]').click();await frame();
  assert.equal(await zoom.textContent(),'137.5%');
  await q('[data-tab-id="2"]').click();await frame();
  assert.deepEqual(await viewport(),typed,'recalled view leaked across tabs');
  await focus();await press('Control+4');assert.deepEqual(await viewport(),blankFit);
  assert.deepEqual(await p.evaluate(()=>[!!a.dirty,a.history.canUndo(),a.history.canRedo()]),[false,false,false]);
  await q('[data-close-id="2"]').click();await frame();
  assert.equal(await zoom.textContent(),'137.5%');
  await zoom.click();await q('.zoom-presets button').last().click();
  assert.equal(await p.evaluate(()=>a.editor.zoom),16);
  await zoom.click();await entry.fill('75');await press('Escape');
  assert.equal(await p.evaluate(()=>a.editor.zoom),16);
  assert.equal(await p.evaluate(()=>document.activeElement===a.ui.zoomLabel),true);
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual(await p.evaluate(()=>[!!a.dirty,a.history.canUndo()]),[false,false]);

  const init=async mode=>{
    await p.evaluate(mode=>{
      const d=a.freshDoc();
      if(mode==='arrange'){
        d.addText(-100,-80,'AA');d.addText(-10,15,'BB');d.addText(160,125,'CC');
      }else if(mode==='captions'){
        const ar=d.addArrow(-55,0,55,0);
        d.addText(0,0,'EtOH, 80 °C',{arrowAnchor:{id:ar.id,side:'above'},align:'center'});
        d.addText(-47,45,'EtOH / EtOH',{runs:[{start:0,end:4,bold:true},{start:7,end:11,italic:true}]});
        d.addText(0,68,'EtOH2 / etoh');
        d.addAtom(-90,0,{el:'O'});
      }else if(mode==='pages'){
        for(let i=1;i<=17;i++)d.addText(i*4,i*18,'EtOH '+i);
      }
      a.replaceDoc(d);a.editor.setTool({kind:'select'});a.editor.clearSelection();a.editor.fit();a.ui.refresh();a.editor.svg.focus();
    },mode);
    await frame();
  };
  await init('arrange');
  // Compare the result of each chord with its own menu action. A flip or
  // clipboard command must never run instead. Every operation has one undo.
  for(const key of 'LCR TMB HV'.replaceAll(' ','')){
    await focus();await press('Control+a');
    const start=await snapshot();
    const viaMenu=await p.evaluate(k=>{
      const it=a.ui.alignItems().find(x=>x.key==='Ctrl+Shift+Alt+'+k);
      it.run();
      const result=a.doc.toJSON();
      a.history.undo();
      return result;
    },key);
    assert.notDeepEqual(viaMenu,start,key);
    await frame();await focus();await press('Control+a');
    await press('Control+Shift+Alt+'+key.toLowerCase());
    assert.deepEqual(await snapshot(),viaMenu,key+' shortcut');
    await press('Control+z');
    assert.deepEqual(await snapshot(),start,key+' undo');
  }

  await init('captions');
  const orig=await snapshot();
  const dialog=q('.cr-dialog'),find=q('.cr-fields input').first(),replacement=q('.cr-fields input').last();
  const apply=q('.cr-dialog .dfoot .primary'),scope=q('.cr-fields select');
  const replace=async(query,value)=>{
    await focus();await press('Control+h');
    await find.fill(query);await replacement.fill(value);
  };
  await replace('EtOH','MeOH');
  assert.equal(await scope.inputValue(),'all');
  assert.equal(await q('.cr-row').count(),3);
  await q('.cr-checks input').last().check();
  assert.equal(await q('.cr-row').count(),2);
  await q('.cr-checks input').first().uncheck();
  assert.equal(await q('.cr-row').count(),3);
  await q('.cr-row input').last().uncheck();
  await replacement.fill('<em>MeOH</em>');
  assert.equal(await q('.cr-row em').count(),0);
  await replacement.fill('MeOH');
  assert.equal(await q('.cr-row input:checked').count(),2);
  await press('Enter');
  assert(await dialog.isVisible());
  await shot('replace');
  await apply.click();await frame();
  const after=await snapshot();
  const edited=after;
  assert.deepEqual(edited.texts.map(t=>t.text),['MeOH, 80 °C','MeOH / MeOH','EtOH2 / etoh']);
  assert.deepEqual(edited.texts[1].runs,orig.texts[1].runs);
  assert.deepEqual(edited.atoms,orig.atoms);
  assert.deepEqual(edited.arrows,orig.arrows);
  assert.deepEqual(edited.texts[0].arrowAnchor,orig.texts[0].arrowAnchor);
  await focus();await press('Control+z');assert.deepEqual(await snapshot(),orig);
  await press('Control+y');assert.deepEqual(await snapshot(),after);
  await press('Control+z');
  await p.evaluate(()=>{a.editor.clearSelection();a.editor.sel.arrows.add(a.doc.arrows.keys().next().value);a.editor.selectionChanged();});
  await replace('EtOH, 80 °C','');
  assert.equal(await scope.inputValue(),'sel');
  assert.equal(await q('.cr-row').count(),1);
  await find.press('Enter');assert(await dialog.isVisible());assert.deepEqual(await snapshot(),orig);
  await apply.click();await frame();
  assert.deepEqual(await p.evaluate(()=>[a.doc.texts.size,a.doc.arrows.size,a.doc.arrowCaptions.size]),[2,1,0]);
  await focus();await press('Control+z');assert.deepEqual(await snapshot(),orig);

  await init('pages');
  const allPages=await snapshot();
  await replace('EtOH','MeOH');
  assert.equal(await q('.cr-row').count(),8);
  await q('.cr-paging button').last().click();await q('.cr-paging button').last().click();
  assert.equal(await q('.cr-row').count(),1);
  await q('.cr-item button').click();await frame();
  assert.equal(await p.evaluate(()=>a.doc.texts.get([...a.editor.sel.texts][0]).text),'EtOH 17');
  assert.deepEqual(await snapshot(),allPages);
  await replace('EtOH','MeOH');
  assert.equal(await q('.cr-row').count(),1);
  await scope.selectOption('all');
  await q('.cr-summary input').uncheck();
  assert(await apply.isDisabled());
  await q('.cr-row input').first().check();
  await p.evaluate(()=>a.doc.touch());
  await apply.click();await frame();
  assert(await dialog.isVisible());
  const notice=dialog.locator('.modal-notices .toast.err');
  assert(await notice.isVisible());assert.match(await notice.innerText(),/图稿已更改/);
  await q('.cr-item button').first().click();await frame();
  assert(await notice.isVisible());assert.equal(await notice.count(),1);
  assert.deepEqual(await snapshot(),allPages,'stale review rejected');
  await press('Escape');
  await p.evaluate(()=>{a.editor.clearSelection();a.editor.svg.focus();});
  await press('Control+Shift+p');await q('.cmd-query input').fill('ctrl+h');await press('Enter');
  await dialog.waitFor();await press('Escape');
  // Ctrl+0 must fit a tall series. The zoom box is a one-shot view
  // operation, not a document rectangle or a change of chemistry tool.
  await p.evaluate(()=>{
    const d=a.freshDoc();
    for(let i=0;i<55;i++){
      const id=d.addAtom(-14.4,i*120),b=d.addAtom(0,i*120,{el:'O'});
      d.addBond(id.id,b.id);
    }
    a.replaceDoc(d);a.editor.setTool({kind:'bond',variant:'single'});
    a.ui.refresh();a.editor.svg.focus();
  });await frame();
  const drawing=await snapshot();
  const view=()=>p.evaluate(()=>{
    const e=a.editor,b=e.svg.getBoundingClientRect(),r=e.viewRectScreen(),s=e.currentScene().bbox;
    return {z:e.zoom,pan:{...e.pan},tool:{...e.tool},x:b.left,y:b.top,w:r.width,h:r.height,
      lo:s&&e.toScreen({x:s.x1,y:s.y1}),hi:s&&e.toScreen({x:s.x2,y:s.y2}),
      undo:a.history.canUndo(),redo:a.history.canRedo(),dirty:!!a.dirty};
  });
  await focus();await press('Control+0');
  const fullView=await view();
  assert(fullView.z>=.05&&fullView.z<.25,'long document must fit below 25%');
  assert(fullView.lo.y>0&&fullView.hi.y<fullView.h,'full height visible');
  const m=p.mouse,box=q('.canvas-zoom-box');
  const launchBox=async()=>{await press('Control+3');assert(await box.isVisible());};
  // The toolbar, menu and keyboard must all leave the one-shot overlay
  // active for the next pointer, without starting ordinary selection.
  const viewMenu=q('#menubar [data-i="2"]');
  const boxCommand=q('#popups .mi').filter({hasText:'框选放大'});
  for (const action of ['pointer','keyboard','activation']) {
    if (action==='pointer') {
      await viewMenu.click();await boxCommand.click();
    } else if (action==='keyboard') {
      await viewMenu.focus();await press('ArrowDown');
      await boxCommand.focus();await press('Enter');
    } else {
      await viewMenu.evaluate(b=>b.click());await boxCommand.evaluate(b=>b.click());
    }
    await frame();assert(await box.isVisible(),action);
    await m.click(fullView.x+fullView.w*.4,fullView.y+fullView.h*.36);await frame();
    assert(Math.abs((await view()).z-fullView.z*2)<1e-8,action);
    await press('Control+4');assert.deepEqual(await view(),fullView);
  }
  // WebView2 may briefly lose focus during an accessibility Invoke.
  // Before the gesture, a same-window focus bounce must keep the tool.
  await launchBox();
  await p.evaluate(async()=>{
    window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'));
    await new Promise(r=>setTimeout(r,110));
  });
  assert(await box.isVisible(),'momentary focus transfer dismissed area zoom');
  await press('Escape');assert(await box.isHidden());
  // A sustained loss of focus cancels an unstarted gesture as well.
  await launchBox();
  await p.evaluate(async()=>{
    const desc=Object.getOwnPropertyDescriptor(document,'hasFocus');
    try {
      Object.defineProperty(document,'hasFocus',{value:()=>false,configurable:true});
      window.dispatchEvent(new Event('blur'));
      await new Promise(r=>setTimeout(r,110));
    } finally {
      if(desc)Object.defineProperty(document,'hasFocus',desc);
      else delete document.hasFocus;
    }
  });
  assert(await box.isHidden(),'lost foreground but left a stale zoom surface');
  assert.deepEqual(await view(),fullView);
  const x0=fullView.x+fullView.w*.33,y0=fullView.y+fullView.h*.60;
  const x1=x0+fullView.w*.15,y1=y0+fullView.h*.13;
  await launchBox();await m.move(x1,y1);await m.down();await m.move(x0,y0);
  await press('Escape');await m.up();assert(await box.isHidden());assert.deepEqual(await view(),fullView);
  await launchBox();await m.move(x1,y1);await m.down();await m.move(x0,y0);
  assert(await q('.canvas-zoom-box .zoom-marquee').isVisible());
  await shot('box-zoom');await m.up();await frame();
  assert(await box.isHidden());
  const boxView=await view();assert(boxView.z>fullView.z*5);
  assert.deepEqual(boxView.tool,fullView.tool);
  for(const d of ['x','y']){
    const mid=d==='x'?(x1+x0)/2-fullView.x:(y1+y0)/2-fullView.y;
    const delta=(mid-fullView.pan[d])*boxView.z/fullView.z+boxView.pan[d]-(d==='x'?boxView.w:boxView.h)/2;
    assert(Math.abs(delta)<1.5,'centred on rectangle');
  }
  await press('Control+4');assert.deepEqual(await view(),fullView);
  await press('Control+4');assert.deepEqual(await view(),boxView);
  await press('Control+4');
  await zoom.click();await entry.fill('5');await press('Enter');
  assert.equal((await view()).z,.05);
  await press('Control+-');assert.equal((await view()).z,.05);
  await press('Control+4');assert.deepEqual(await view(),fullView);
  await zoom.click();await entry.fill('24.99');await press('Enter');
  assert.equal(await zoom.textContent(),'24.99%');
  await zoom.click();await q('.zoom-command').filter({hasText:'框选放大'}).click();
  await m.click(x0,y0);await frame();
  assert(Math.abs((await view()).z-.4998)<1e-8);
  await press('Control+4');assert.equal(await zoom.textContent(),'24.99%');
  await launchBox();await m.move(x0,y0);await m.down();await m.move(x1,y1);
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await m.up();await frame();
  assert(await box.isHidden());assert.equal(await zoom.textContent(),'24.99%');
  await launchBox();await m.click(x0,y0,{button:'right'});await frame();
  assert(await box.isHidden());assert.equal(await zoom.textContent(),'24.99%');
  await p.locator('.tab-new').click();await frame();await focus();
  const fresh=await view();await press('Control+4');assert.deepEqual(await view(),fresh);
  await q('[data-tab-id="1"]').click();await frame();await focus();await press('Control+4');
  assert(Math.abs((await view()).z-.4998)<1e-8);
  assert.deepEqual(await snapshot(),drawing,'navigation changed document');
  assert.deepEqual(await p.evaluate(()=>[a.history.canUndo(),a.history.canRedo(),!!a.dirty]),[fullView.undo,fullView.redo,fullView.dirty]);
  // A box can be cancelled on a capture loss without committing the next
  // chemically significant pointer event to the old target.
  await launchBox();await m.move(x0,y0);await m.down();await m.move(x1,y1);
  await box.evaluate(el=>el.dispatchEvent(new PointerEvent('pointercancel',{pointerId:1})));
  await m.up();await frame();
  assert(await box.isHidden());assert(Math.abs((await view()).z-.4998)<1e-8);
  await focus();await press('Control+0');
  const gap=await p.evaluate(()=>{
    const e=a.editor,r=e.svg.getBoundingClientRect(),p=e.toScreen({x:-14.4,y:27*120+20});
    return {x:Math.round(p.x+r.x),y:Math.round(p.y+r.y)};
  });
  await press('v');await m.click(gap.x,gap.y);await frame();
  assert.equal(await p.evaluate(()=>a.editor.hasSelection()),false,'picked a distant row');
  // History restores a new model object, but the user is still editing
  // the same drawing. View recall must survive both directions.
  const beforeEdit=await view();
  assert(await p.evaluate(()=>a.editor.hasPreviousView()));
  await press('Control+4');
  const priorView=await view(),priorGeometry=await viewport();
  assert.notEqual(beforeEdit.z,priorView.z);
  await press('Control+4');assert.deepEqual(await view(),beforeEdit);
  await press('1');await m.move(gap.x,gap.y);await m.down();await m.move(gap.x+9,gap.y,{steps:4});await m.up();await frame();
  const current=await snapshot();
  assert.equal(current.atoms.length,drawing.atoms.length+2);
  assert.equal(current.bonds.length,drawing.bonds.length+1);
  const edge=current.bonds.at(-1);
  assert.deepEqual([edge.a,edge.b].sort(),current.atoms.slice(-2).map(a=>a.id).sort(),'joined existing fragment across white space');
  await press('Control+z');
  assert.deepEqual((await snapshot()).atoms,drawing.atoms);
  assert.deepEqual((await snapshot()).bonds,drawing.bonds);
  const afterUndo=await view();
  assert(afterUndo.redo);
  await press('Control+4');
  assert.deepEqual(await viewport(),priorGeometry,'undo lost view recall');
  await press('Control+4');assert.deepEqual(await view(),afterUndo,'zoom consumed redo');
  await press('Control+y');assert.deepEqual((await snapshot()).atoms,current.atoms);
  await press('Control+4');
  const afterRedo=await view();
  assert.equal(afterRedo.z,priorView.z);assert.deepEqual(afterRedo.pan,priorView.pan);
  await press('Control+z');
  assert.deepEqual((await snapshot()).atoms,drawing.atoms);
  await p.evaluate(()=>a.replaceDoc(a.freshDoc()));await frame();
  assert(!(await viewport()).hasPrevious,'a different drawing inherited view history');
  // The floating inspector occupies space after the first molecule.
  // Preserve the centre in document space, not an absolute screen pixel.
  const setPercent=async value=>{
    await zoom.click();await entry.fill(value);await press('Enter');
  };
  const centre=()=>p.evaluate(()=>a.editor.viewCenterDoc());
  await setPercent('77.25');const origin=await centre();
  await press('Control+0');
  await m.move(224,184);await press('9');await m.click(520,376);
  await m.move(186,224);await press('v');await press('Escape');
  const chair=await snapshot();assert.equal(chair.atoms.length,6);
  await press('Control+4');
  assert.equal(await zoom.textContent(),'77.25%');
  const restored=await centre();
  assert(Math.hypot(origin.x-restored.x,origin.y-restored.y)<1e-7);
  const palette=async cmd=>{
    await focus();await press('Control+Shift+p');await q('.cmd-query input').fill(cmd);
    await press('Enter');
  };
  await press('Control+a');await palette('隐藏选区');
  assert(!(await view()).lo);
  await setPercent('79,57%');
  const hiddenView=await viewport();
  await press('Control+0');assert.notEqual((await viewport()).z,hiddenView.z);
  await press('Control+4');assert.deepEqual(await viewport(),hiddenView);
  await palette('显示全部对象');await focus();await press('Control+a');
  await setPercent('177.25');const custom=await viewport();
  await press('Control+0');
  const startDrag=await p.evaluate(()=>{
    const e=a.editor,b=e.svg.getBoundingClientRect();
    const p=e.toScreen([...a.doc.atoms.values()][0]);
    return [p.x+b.left,p.y+b.top];
  });
  const unaltered=await snapshot();
  await m.move(...startDrag);await m.down();await m.move(startDrag[0]+54,startDrag[1]-33,{steps:5});await frame();
  assert(await p.evaluate(()=>!!a.history.pending),'drag did not begin');
  await press('Escape');await m.up();await frame();
  assert.deepEqual((await snapshot()).atoms,unaltered.atoms);
  await press('Control+4');assert.deepEqual(await viewport(),custom,'drag cancellation lost prior view');
  console.log('Zoom, area and view recall on blank, hidden, cancelled, undone and redone drawings, low-zoom picking, eight layout shortcuts, caption scope, formatting, undo, preview and stale change guards passed.');
},{width:1220,height:780,scale:1}).catch(e=>{console.error(e.stack);process.exitCode=1;});

