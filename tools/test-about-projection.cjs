const assert=require('node:assert/strict'),path=require('node:path');
const probe=require('./browser-local.cjs');
(async()=>{
 const rows=[],out=process.env.QA_DIR;
 for(const scale of [1,1.25,1.5,1.75,2])await probe(async({p,frame})=>{
   const pick=p.waitForEvent('filechooser');await p.keyboard.press('Control+o');
   await(await pick).setFiles(path.resolve('examples/lactic-acid-3d.sdf'));
   await p.waitForFunction(()=>a.doc.checks.size>0);
   await p.evaluate(async()=>{window.i18n=await import('./js/i18n.js');
     be.appInfo=async()=>({Version:'2.0.0',Build:2301,Office:[
       {Status:'current',Version:'2.0.0',Build:2301,Bits:64},
       {Status:'other',Version:'2.0.0',Build:2301,Bits:32}]});});
   const dialog=p.locator('.dialog');
   for(const code of (scale===1.25?['zh-CN','de','en','ru','pt','es','fr','ja','ko','zh-TW']:['zh-CN','fr'])){
     await p.evaluate(()=>{a.ui.menuActions().find(x=>x.label.startsWith(i18n.tr('界面语言'))).run();});
     await p.locator('.lang-opt[data-locale="'+code+'"]').click();await dialog.waitFor({state:'detached'});await frame();
     for(const theme of ['light','dark']){
       await p.evaluate(t=>{document.documentElement.dataset.theme=t;},theme);
       for(const kind of ['about','check','legacy']){
         if(kind==='about')await p.evaluate(()=>a.ui.showAbout());
         else await p.evaluate(kind=>{
           const item=[...a.doc.checks.values()].flatMap(c=>c.items).find(i=>i.kind==='3d');
           if(!item)throw Error('Missing 3D review');
           if(kind==='legacy'){window.kept=item.source3d;delete item.source3d;}
           a.ui.showImportChecks();
         },kind);
         await dialog.waitFor().catch(e=>{console.error({kind,code,theme,scale});throw e;});await frame();
         const row=await dialog.evaluate((d,{kind,code,theme})=>{
           const b=d.getBoundingClientRect(),body=d.querySelector('.dbody');
           const issue=(b.left<0||b.right>innerWidth+1||b.top<0||b.bottom>innerHeight+1||
             body.scrollWidth>body.clientWidth+1||d.scrollWidth>d.clientWidth+1);
           return {kind,code,theme,ratio:devicePixelRatio,width:b.width,height:b.height,issue,
             id:d.querySelector('[data-about=candidate]')?.textContent,
             differentCopy:d.querySelector('[data-about=office-32]')?.textContent.includes(i18n.tr('另一份程序')),
             original:d.innerText.includes(i18n.tr('画布显示二维投影，图稿保留原始三维结构。')),
             exportable:[...d.querySelectorAll('button')].some(b=>b.textContent===i18n.tr('原始三维 MOL')+'…'&&!b.disabled),
             warning:d.innerText.includes(i18n.tr('三维投影可能丢失立体信息。请保留原件，导出前核对构型。“整理结构”仅调整排布。'))};
         },{kind,code,theme});
         rows.push(row);assert(!row.issue,JSON.stringify(row));
         if(kind==='about'){assert.match(row.id,/^\d+[A-Z]$/);assert.equal(row.differentCopy,true);}else{
           assert.equal(row.warning,kind==='legacy',JSON.stringify(row));
           assert.equal(row.original,kind==='check',JSON.stringify(row));
           assert.equal(row.exportable,kind==='check',JSON.stringify(row));
         }
         if(out&&['zh-CN','fr'].includes(code)&&scale===1.25)await dialog.screenshot({path:path.join(out,[kind,code,theme].join('-')+'.png')});
         await p.keyboard.press('Escape');await frame();
         if(kind==='legacy')await p.evaluate(()=>{
           const item=[...a.doc.checks.values()].flatMap(c=>c.items).find(i=>i.kind==='3d');
           item.source3d=window.kept;delete window.kept;
         });
       }
     }
   }
 },{width:960,height:600,scale,secure:true});
 console.log(JSON.stringify(rows));
})().catch(e=>{console.error(e);process.exitCode=1;});
