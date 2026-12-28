const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(()=>{
    for(const [i,s] of ['CCO','NCC(=O)O'].entries())io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:i*185,y:40}});
    a.editor.fit();a.ui.refresh();
    be.copyText=async s=>window.copied=s;
    a.queueFileSave=async d=>{window.saved=d.data;return 'test';};
  });
  const dlg=p.locator('.nw-dialog'),row=p.locator('.nw-row'),foot=dlg.locator('.dfoot button');
  const ready=async()=>{await p.waitForFunction(()=>document.querySelector('.nw-list[aria-busy=false]'));await frame();};
  let first='';
  for(const code of ['zh-CN','en','zh-TW','ja','ko','fr','es','de','pt','ru']){
    const test=await p.evaluate(async code=>{
      const i=await import('./js/i18n.js');await i.useLanguage(code,false);
      const {nameReason}=await import('./js/naming-diagnostics.js');
      const limit=nameReason('单个结构含 155 个非氢原子，超出 150 个的命名上限');
      const pending=nameReason('导入检查尚未核对（三维坐标转为平面、N–H 位置为推断），请在“结构 → 导入检查”中查看');
      a.ui.showNamingWorkbench();
      return {limit,pending,menu:i.tr('结构'),bio:i.tr('生化专用名'),reason:i.tr('未命名原因')};
    },code);
    assert(test.limit.includes('155')&&test.limit.includes('150'));
    assert(test.pending.includes(test.menu));
    await ready();
    await dlg.locator('select').nth(1).selectOption('biochemical');await ready();
    const msg=await dlg.locator('.nw-why').innerText();
    assert(msg.length>=8 && !(await row.first().innerText()).includes('Untitled'));
    const noHan=!['zh-CN','zh-TW','ja'].includes(code);
    if(noHan)assert(!/\p{Script=Han}/u.test([msg,test.pending,test.limit].join('')),code+' '+msg+' '+test.pending);
    if(code==='en')assert.match(msg,/biochemical/i);
    const raw=dlg.locator('.nw-original');
    // Short localized reasons no longer need a second paragraph.
    assert.equal(await raw.count(),0,code);
    if(code==='en')assert.match(msg,/systematic/i);
    if(code==='zh-CN')assert.match(msg,/系统命名/);
    const search=dlg.locator('input[type=search]');
    await search.fill(msg.slice(0,7));await frame();assert.equal(await row.count(),1);
    await search.fill('');await frame();assert.equal(await row.count(),2);
    await foot.first().click();await foot.nth(1).click();
    const [tsv,saved]=await p.evaluate(()=>[copied,window.saved]);
    assert.equal(saved,'\uFEFF'+tsv);
    const [head,failed,success]=tsv.trimEnd().split('\r\n').map(s=>s.split('\t'));
    assert.equal(head.length,12);assert.equal(head[8],test.reason);assert.equal(failed[8],msg);
    assert.equal(failed[1],test.bio);assert.equal(success[3],'甘氨酸');
    assert.equal(success[4],'glycine');
    if(noHan)assert(!/\p{Script=Han}/u.test(head.concat(failed).join('')),code);
    if(first)assert.equal(first,success.slice(3,8).join('/'));else first=success.slice(3,8).join('/');
    if(process.env.QA_DIR&&['en','de','zh-CN'].includes(code))await dlg.screenshot({path:path.join(process.env.QA_DIR,'names-'+code+'.png'),scale:'css'});
    await foot.last().click();
    // Longer, condensed diagnoses retain the original, including in Chinese.
    // Simulate that worker result separately from the real chemistry above.
    const original=await p.evaluate(()=>{
      const reason='含画在双键或芳环原子上的楔形键（如联芳基的轴手性），这类立体信息当前规则无法表示，不命名';
      window.savedNameGroup=a.namer.nameGroup;
      a.namer.nameGroup=async()=>({ok:false,reason});
      a.ui.showNamingWorkbench();
      return reason;
    });
    await ready();
    assert.equal(await raw.count(),1,code);
    assert.equal(await raw.locator('p').isVisible(),false);
    await raw.locator('summary').click();
    assert.equal(await raw.locator('p').innerText(),original);
    await raw.locator('summary').click();
    await foot.last().click();
    await p.evaluate(()=>{a.namer.nameGroup=window.savedNameGroup;delete window.savedNameGroup;});
  }
  await p.evaluate(async()=>{await (await import('./js/i18n.js')).useLanguage('zh-CN',false);a.editor.selectAll();});
  await p.evaluate(async()=>{await a.generateNames('en',null,null,true);});
  const [zh,en]=await p.evaluate(async()=>{
    const m=a.lastNaming.by.en;
    const zh=m.head+' '+m.detail[0].text;await (await import('./js/i18n.js')).useLanguage('en',false);
    return [zh,m.head+' '+m.detail[0].text];
  });
  assert.match(zh,/未生成/);assert(!/\p{Script=Han}/u.test(en));assert.match(en,/biochemical/i);
  console.log('10 naming interfaces: local diagnostics, localized search and TSV, chemical names unchanged, runtime language switch OK');
},{width:1050,height:670}).catch(e=>{console.error(e);process.exitCode=1;});
