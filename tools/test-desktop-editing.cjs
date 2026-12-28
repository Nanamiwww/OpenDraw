// Windows foreground regressions exercised against the embedded frontend.
const assert = require('node:assert/strict');
require('./browser-local.cjs')(async ({p,frame}) => {
  const flags=()=>p.evaluate(()=>a.ui.alignItems().filter(x=>x.icon).map(x=>!!x.disabled));
  const draw=async()=> {
    await p.evaluate(()=>{
      const d=new D(), ar=d.addArrow(-90,0,90,0);
      a.replaceDoc(d); a.editor.setTool({kind:'select'}); a.editor.fit();
      window.selectShaft=()=> {
        const ed=a.editor;
        ed.clearSelection(false); ed.sel.arrows.add(ar.id); ed.selectionChanged();
        ed.render(); a.ui.refresh();
      };
      selectShaft();
    }); await frame();
  };
  await draw();
  const initial=await p.evaluate(()=>a.history.position());
  const box=p.locator('.caption-editor textarea'), tool=p.locator('.caption-tools');
  const inspect=name=>p.locator('#inspector').getByRole('button',{name,exact:true});
  const texts=()=>p.evaluate(()=>[...a.doc.texts.values()].map(t=>t.text));
  const click=async name=>{await inspect(name).click();await box.waitFor();};
  const finish=async value=>{await box.fill(value);await box.press('Control+Enter');await frame();};
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const reselect=async()=>{await p.evaluate(()=>selectShaft());await frame();};
  const size=()=>p.locator('#sbSize').textContent();
  assert(!/× 0\.00 cm/.test(await size()));
  for (const how of ['Escape','Control+Enter']) {
    await click('上方条件'); assert.equal(await box.inputValue(),'');
    if (how==='Escape') await box.fill('never commit this');
    await key(how);
    assert.deepEqual(await texts(),[]);
    assert.equal(await p.evaluate(()=>a.history.position()),initial);
    await reselect();
  }
  await click('上方条件');
  await finish('NaOH\nH2O');
  assert.deepEqual(await texts(),['NaOH\nH2O']);
  await key('Control+z');assert.deepEqual(await texts(),[]);
  await key('Control+y');await reselect();
  await click('上方条件');assert.equal(await box.inputValue(),'NaOH\nH2O');
  await finish('Pd(PPh3)4\nK2CO3');
  assert.deepEqual(await texts(),['Pd(PPh3)4\nK2CO3']);
  assert(await p.evaluate(()=>a.editor.currentScene().textGeom.values().next().value.box.y2 < 0));
  await key('Control+z');assert.deepEqual(await texts(),['NaOH\nH2O']);
  await reselect();await click('下方条件');
  await box.fill('THF, 65 °C'); await box.press('Control+a'); await box.press('Control+i'); await frame();
  const textRect=await box.boundingBox(), barRect=await tool.boundingBox();
  assert(barRect.y>textRect.y+textRect.height,'toolbar below the lower condition');
  await key('Control+Enter');
  assert.deepEqual(await texts(),['NaOH\nH2O','THF, 65 °C']);
  const allSize=await size();await reselect();assert.equal(await size(),allSize);
  await key('Control+a');assert((await flags()).every(Boolean));
  await p.evaluate(()=>{a.doc.addText(-180,-10,'Product',{maxWidth:240.09448818897638});a.editor.selectAll();a.ui.refresh();});
  assert.deepEqual(await flags(),[false,false,false,false,false,false,true,true]);
  await p.evaluate(()=>{a.doc.addText(180,-10,'Reactant');a.editor.selectAll();a.ui.refresh();});
  assert(!(await flags()).some(Boolean));
  await p.evaluate(()=>{
    const ed=a.editor;
    ed.clearSelection(false);ed.sel.texts.add([...a.doc.texts.keys()][2]);ed.selectionChanged();a.ui.refresh();
  });
  assert.equal(await p.locator('input[aria-label="换行宽度 (pt)"]').inputValue(),'240.094');
  assert.equal(await p.evaluate(()=>[...a.doc.texts.values()][2].maxWidth),240.09448818897638);
  await p.evaluate(()=>a.ui.showImportChecks());
  const bulk=p.getByRole('button',{name:'全部标记为已核对'});
  assert(await bulk.isDisabled());await p.locator('.ick-tabs button').last().click();assert(await bulk.isDisabled());
  await key('Escape');
  await p.evaluate(()=>{
    a.ui.showStyleEditor({...a.doc.style,bondLength:17.3112345});
  });
  const unit=p.locator('.style-parameters select').first(), inp=p.locator('.style-parameters input').nth(1);
  await unit.selectOption('cm');await inp.fill('0.02279');await unit.selectOption('pt');await unit.selectOption('cm');
  await p.getByRole('button',{name:'应用到整个文档',exact:true}).click();
  const style=await p.evaluate(()=>a.doc.style);
  assert.equal(style.bondLength,17.3112345);
  assert(Math.abs(style.lineWidth-.02279*72/2.54)<1e-12);
  for(const [width,height] of [[1348,854],[980,688],[820,640],[490,540]]){
    await p.setViewportSize({width,height});await frame();
    await p.locator('.all-tools').click();
    const popup=p.locator('.menu.alltools');
    const data=await popup.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return [el.querySelectorAll('.mi').length,el.clientHeight>=el.scrollHeight,
        r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth];
    });
    assert.deepEqual([data[0],data[2]],[91,true]);
    for(const label of ['椅式环己烷（左高）','椅式环己烷（右高）'])
      assert.equal(await popup.getByText(label,{exact:true}).count(),1);
    if(width>=980) assert(data[1]);
    await key('Home');const first=await p.evaluate(()=>document.activeElement.textContent);
    if(width>=820){
      await key('ArrowRight');
      assert.notEqual(await p.evaluate(()=>document.activeElement.textContent),first);
      await key('ArrowLeft');assert.equal(await p.evaluate(()=>document.activeElement.textContent),first);
    }
    await key('End');await key('Enter');
    assert.equal(await p.evaluate(()=>a.editor.tool.variant),'dagger');
    assert.equal(await popup.count(),0);
  }
  // Find an atom by the word actually printed in the flyout. Keep this lookup
  // independent of the single-letter shortcut and the current tool.
  await p.setViewportSize({width:980,height:688});await frame();
  const names={'zh-CN':'氮','zh-TW':'氮',en:'Nitrogen',ja:'窒素',ko:'질소',de:'Stickstoff',
    fr:'Azote',es:'Nitrógeno',pt:'Nitrogênio',ru:'Азот'};
  for(const [code,name] of Object.entries(names)){
    if(await p.locator('html').getAttribute('lang')!==code){
      await p.locator('#menubar button').nth(2).click();
      await p.getByText(/Language…$/i).first().click();await p.locator('[data-locale="'+code+'"]').click();
      await p.waitForFunction(k=>document.documentElement.lang===k&&!a.ui.modal,code);await frame();
    }
    await key('1');await p.locator('.all-tools').click();
    const menu=p.locator('.menu.alltools');
    assert(await menu.evaluate(m=>m.scrollWidth<=m.clientWidth&&m.scrollHeight<=m.clientHeight&&
      [...m.querySelectorAll('.mi')].every(b=>b.offsetHeight>=24&&b.scrollWidth<=b.clientWidth+1)),code);
    const row=menu.locator('.mi').filter({has:p.getByText(name,{exact:true})});
    assert.equal(await row.locator('.mi-el').innerText(),'N',code);
    assert.equal(await row.locator('.mi-key').innerText(),'N',code);
    await key('Escape');await key('Control+Shift+P');
    await p.locator('.cmd-query input').fill(name);
    assert.equal(await p.locator('.cmd-row[aria-selected=true] .mi-el').innerText(),'N',code);
    await key('Enter');await frame();
    assert.equal(await p.evaluate(()=>a.editor.tool.el),'N',code);
  }
  console.log('Desktop gestures, condition transactions, selection bounds, style precision, tool navigation and multilingual atom lookup passed.');
}).catch(e=>{console.error(e);process.exitCode=1;});
