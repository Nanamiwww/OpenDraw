const fs=require('node:fs'),assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,frame})=>{
  const open=async label=>{await p.evaluate(label=>{a.ui.menuActions().find(m=>m.label===label+'…').run();},label);await frame();};
  const sample=fs.readFileSync('examples/reaction-worksheet.chemdoc','utf8');
  const base=await p.evaluate(t=>{a.loadFileData({Name:'demo.chemdoc',Text:t});a.editor.fit();return a.history.snapshot();},sample);
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const dirty=()=>p.locator('.dialog .draft-question').count();
  for(const dark of [false,true]){
    await p.evaluate(async flag=>{a.settings.darkMode=flag;(await import('./js/appearance.js')).applyAppearance(a,false);},dark);
    await open('化合物档案');
    const nav=p.locator('.notebook-tabs'),active=nav.locator('[role=tab][aria-selected=true]');
    await active.focus();
    for(const [k,label] of [['ArrowRight','HRMS'],['ArrowRight','核磁'],['End','计算化学'],['ArrowRight','实验批次'],['ArrowLeft','计算化学'],['Home','实验批次']]){
      await key(k);
      assert.equal(await active.innerText(),label);
      assert(await active.evaluate(b=>document.activeElement===b));
      assert.equal(await nav.locator('[tabindex="0"]').count(),1);
    }
    const input=p.locator('[data-field=batch]');
    await input.fill('A special test');await key('Escape');
    assert.equal(await dirty(),1);
    assert(await p.locator('.draft-question button').first().evaluate(b=>document.activeElement===b));
    await key('Shift+Tab');
    assert(await p.locator('.draft-question button').last().evaluate(b=>document.activeElement===b));
    await key('Escape');assert.equal(await dirty(),0);assert.equal(await input.inputValue(),'A special test');
    assert(await input.evaluate(b=>document.activeElement===b));
    await p.getByRole('button',{name:'取消',exact:true}).click();assert.equal(await dirty(),1);
    await p.getByRole('button',{name:'继续编辑'}).click();assert.equal(await input.inputValue(),'A special test');
    await p.locator('.modal-back').click({position:{x:4,y:6}});
    assert.equal(await dirty(),1);
    await p.getByRole('button',{name:'放弃修改并关闭'}).click();
    assert.equal(await p.evaluate(()=>a.history.snapshot()),base);
    await p.evaluate(()=>a.editor.selectAll());await open('出图区域与批量导出');
    for(let i=0;i<3;i++)await p.getByRole('button',{name:'添加当前选区'}).click();
    const target=p.locator('.region-pick[aria-pressed=true]');
    await target.focus();await key('Home');assert.equal(await target.innerText(),'Figure 1.svg');
    await key('ArrowDown');assert.match(await target.innerText(),/Figure 2/);
    assert(await target.evaluate(b=>b===document.activeElement));
    await key('Escape');assert.equal(await dirty(),1);
    await p.getByRole('button',{name:'放弃修改并关闭'}).click();
    assert.equal(await p.evaluate(()=>a.history.snapshot()),base);
    await p.evaluate(()=>a.editor.clearSelection());
    await open('本机历史记录');assert(await p.locator('.history-pane .scheme-choices').isHidden());
    await key('Escape');await open('三维构象');assert(await p.locator('.conformer-stage').isHidden());await key('Escape');
  }
  console.log('Draft, tab sequence, roving region selection and empty states passed under both themes.');
},{width:820,height:526,scale:1.5,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
