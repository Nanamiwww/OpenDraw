// Verify real menu geometry, activation and search. No registered paths or network.
const assert=require('node:assert/strict'),path=require('node:path');
const dialogs=require('../native_dialogs.json');
require('./browser-local.cjs')(async({p,frame,waitForStartupRecovery})=>{
  // Do not let asynchronous host detection replace the simulated desktop
  // halfway through the size and language sweep.
  await waitForStartupRecovery();
  await p.evaluate(async()=>{
    a.ui.setDesktop(true); a.settings.recent=['private-document.chemdoc'];
    window.cs=await import('./js/command-search.js');window.lang=await import('./js/i18n.js');
    io.addMolToDoc(a.doc,io.smilesToMol('CC(=O)O'));a.editor.selectAll();a.ui.refresh();
  });
  const menu=p.locator('#popups .menu'),top=p.locator('#menubar button');
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const row=s=>menu.first().locator('.mi').filter({has:p.getByText(s,{exact:true})});
  const counts=[16,12,18,14,11,14,8];
  const check=async(index)=>{
    const list=await p.evaluate(()=>{
      const commands=cs.menuCommands(a.ui.menuDefs()), groups=a.ui.menuDefs();
      const find=s=>cs.findCommands(commands,s)[0]?.item.label;
      return {counts:groups.map(m=>m.items.filter(i=>i!=='-'&&!i.hidden&&!i.head).length),
        zoom:groups[2].items.filter(x=>['Ctrl+3','Ctrl+4'].includes(x.key)).map(x=>[x.label,x.key]),
        recovery:[groups[0].label,groups[0].items[3].label,groups[0].items[3].sub[0].label].join(' → '),
        names:groups.map(m=>m.label),matches:['系列化合物分析','默认应用','OLE Office 双击编辑','Ctrl+Shift+N','TCSPC','private-document','Ctrl+Shift+X'].map(find),
        ids:commands.map(c=>c.id),maxDepth:Math.max(...commands.map(c=>JSON.parse(c.id).length))};
    });
    if(index===0) {
      assert.deepEqual(list.names,['文件','编辑','视图','结构','对象','分析','帮助']);
      assert.deepEqual(list.matches,['骨架与聚类分析…','文件默认打开方式…','Word / PPT 双击编辑…','按名称查找结构…','光物理分析…',undefined,'整理反应式…']);
      assert.deepEqual(list.zoom,[['框选放大','Ctrl+3'],['上一视图','Ctrl+4']]);
    }
    assert.deepEqual(list.counts,counts);
    assert.deepEqual(list.zoom.map(v=>v[1]),['Ctrl+3','Ctrl+4']);
    const code=await p.locator('html').getAttribute('lang');
    assert(dialogs[code].ExitDesktop.includes(list.recovery),code+' recovery command: '+list.recovery);
    assert.equal(new Set(list.ids).size,list.ids.length);
    assert(list.maxDepth<=3);
  };
  await check(0);
  await top.nth(3).click();
  const drawing=row('反应绘制');await drawing.focus();await press('ArrowRight');
  assert.equal(await drawing.getAttribute('aria-expanded'),'true');
  assert(await menu.nth(1).evaluate(el=>el.contains(document.activeElement)));
  await press('Escape');
  assert.equal(await drawing.getAttribute('aria-expanded'),'false');
  assert(await drawing.evaluate(el=>el===document.activeElement));
  await press('Escape');assert.equal(await menu.count(),0);
  // Tab leaves the top-level menu, including when focus was in its submenu.
  // The unavailable route commands must remain skipped by arrow navigation.
  await top.nth(5).focus();await press('ArrowDown');await press('End');await press('ArrowRight');
  assert.equal(await menu.count(),2);await press('ArrowDown');
  assert.equal(await p.evaluate(()=>document.activeElement.innerText),'反应原子映射…');
  await press('Tab');assert.equal(await menu.count(),0);
  assert.equal(await top.nth(5).getAttribute('aria-expanded'),'false');
  assert(await top.nth(6).evaluate(el=>el===document.activeElement));
  await top.nth(5).focus();await press('ArrowDown');await press('Shift+Tab');
  assert.equal(await menu.count(),0);assert(await top.nth(4).evaluate(el=>el===document.activeElement));
  await top.nth(5).click();await row('光物理分析…').click();
  await p.locator('.notebook .op-method').waitFor();await press('Escape');
  const stats=[];
  for(const [index,code] of (await p.evaluate(()=>Object.keys(lang.languages))).entries()){
    await p.evaluate(async code=>{await lang.useLanguage(code,false);a.ui.closePopup();a.ui.refresh();},code);
    await check(index+1);
    for(const [width,height] of [[1366,768],[1280,720],[960,540]]){
      await p.setViewportSize({width,height});await frame();
      for(const i of [0,1,2,3,4,5,6]){
        await top.nth(i).click();
        const checks=await p.evaluate(()=>{
          const root=document.querySelector('#popups .menu');
          const inspect=m=>{
            const r=m.getBoundingClientRect();
            return {outside:r.top<0||r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1,
              clips:[...m.querySelectorAll('.mi-label:not(.mi-long),.mi-key')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.textContent),
              scroll:m.scrollHeight-m.clientHeight>2};
          };
          const ms=[inspect(root)];
          for(const b of root.querySelectorAll('button.sub:not([disabled])')){
            b.scrollIntoView({block:'nearest'});b.click();ms.push(inspect(root._sub));root._closeSub();
          }
          return ms;
        });
        stats.push(...checks);const bad=checks.filter(r=>r.outside||r.clips.length||(r.scroll&&height>=720));
        assert.deepEqual(bad,[],JSON.stringify([code,width,i,bad]));
        if(process.env.QA_DIR&&code==='zh-CN'&&width===1366){
          await menu.first().screenshot({path:path.join(process.env.QA_DIR,'menu-'+i+'.png'),scale:'css'});
        }
        await p.evaluate(()=>a.ui.closePopup());
      }
    }
  }
  console.log('Seven menus, '+counts.join('/')+', aliases, keyboard, photophysics and',stats.length,'menu boxes at three widths passed.');
});
