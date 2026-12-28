// Keep the message and its action on a shared row in the canvas and dialogs.
const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame,initialize})=>{
  // Actual multi-record SDF import, including a malformed middle record.
  const sdf=await p.evaluate(()=>{
    const block=s=>{
      const doc=new D();
      io.addMolToDoc(doc,io.smilesToMol(s),{});
      return io.docToMolfile(doc).molblock.trimEnd();
    };
    return [block('CCO'),'not-a-connection-table',block('C=O'),''].join('\n$$$$\n');
  });
  const chooser=p.waitForEvent('filechooser');
  await p.keyboard.press('Control+o');
  await (await chooser).setFiles({name:'three-records.sdf',mimeType:'chemical/x-mdl-sdfile',buffer:Buffer.from(sdf)});
  const skipped=p.locator('#toasts .toast').filter({hasText:'已导入 2 条，跳过 1 条'});
  await skipped.waitFor();
  assert.equal(await p.evaluate(()=>a.doc.fragments().length),2);
  await skipped.evaluate(t=>Promise.all(t.getAnimations().map(a=>a.finished)));
  if(process.env.QA_DIR)await skipped.screenshot({path:path.join(process.env.QA_DIR,'sdf-summary.png')});
  await skipped.getByRole('button',{name:'详情'}).click();
  assert.match(await skipped.locator('.toast-detail').textContent(),/第 2 条/);
  await initialize();
  const all=await p.evaluate(async()=>{window.lang=await import('./js/i18n.js');return Object.keys(lang.languages)});
  const check=async (code,width,selector)=>{
    const results=await p.locator(selector).evaluateAll(ts=>ts.map(t=>{
      const r=x=>x.getBoundingClientRect(),msg=t.querySelector('.toast-msg'),acts=t.querySelector('.toast-acts'),m=r(msg),a=r(acts),b=r(t);
      return {title:msg.textContent,overflow:[t,msg,acts,...acts.children].some(el=>el.scrollWidth>el.clientWidth+1)||
        b.left<0||b.right>innerWidth+1||a.left<m.right+3||a.right>b.right||m.width<58,
        actionRows:new Set([...acts.children].map(el=>el.offsetTop)).size,
        same:Math.abs(m.top+m.height/2-a.top-a.height/2)<1.5,lines:Math.round(m.height/parseFloat(getComputedStyle(msg).lineHeight))};
    }));
    for(const test of results)assert(!test.overflow&&test.same,JSON.stringify({code,width,test}));
    return results;
  };
  for(const width of [1280,960,820,605,560,410]){
    await p.setViewportSize({width,height:700});await frame();
    for(const code of all){
      await p.evaluate(async code=>{
        await lang.useLanguage(code,false);const {tr}=lang,ui=a.ui;
        for(const t of document.querySelectorAll('#toasts .toast'))t._retire();
        const act=key=>({label:tr(key),run:()=>{}});
        ui.toast(tr('已保留相对构型分组'),'info',act('查看'),0);
        ui.toast(tr('保存失败：')+'test/'+('long-name-'.repeat(9))+'sample.chemdoc','err',act('另存为副本'),0);
        ui.toast(tr('Word / PPT 双击编辑尚未启用'),'info',[act('配置双击编辑…'),act('设置默认应用…')],0,{dismiss:tr('关闭')}).classList.add('setup-notice');
        ui.toast(tr('已导入 {0} 条，跳过 {1} 条',12,3),'err',null,0,{detail:'data'.repeat(80),dismiss:tr('关闭')});
        ui.placeToasts();
      },code);
      const rows=await check(code,width,'#toasts .toast');
      assert.equal(rows.length,4);
      if(process.env.QA_DIR)console.log(code,width,...rows.map(r=>r.lines));
      if(width>=560)assert.equal(rows[0].lines,1,code);
      if(width>=560)assert.equal(rows[3].lines,1,code);
      if(width>=960)assert.equal(rows[2].lines,1,code);
      if(width>=960)assert.equal(rows[2].actionRows,1,code+' setup actions');
      if(process.env.QA_DIR&&((code==='zh-CN'&&width===820)||(code==='fr'&&width===560))){
        await p.locator('#toasts').screenshot({path:path.join(process.env.QA_DIR,'actions-'+code+'.png'),animations:'disabled'});
      }
      await p.evaluate(()=>document.querySelector('#toasts .toast:last-child button').click());
      await check(code,width,'#toasts .toast');
      assert(await p.locator('#toasts .toast-detail').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
  }
  console.log('Canvas action notices: '+all.length+' languages × 6 widths × 4 workflows, detail, long file names');
},{scale:1.25});
