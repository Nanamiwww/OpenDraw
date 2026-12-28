const assert=require('node:assert/strict'),path=require('node:path'),probe=require('./browser-local.cjs');
const check=require('./format-check.cjs');
probe(async({p,frame})=>{
 p.setDefaultTimeout(7000);
 const languages=await p.evaluate(async()=>{
   window.lang=await import('./js/i18n.js');a.ui.setDesktop(true);
   const d=new D();io.addMolToDoc(d,io.smilesToMol('CCO'));a.replaceDoc(d);a.editor.fit();
   window.outputCount=0;a.exportAs=()=>outputCount++;
   return Object.keys(lang.languages);
 });
 // Keep the highlighted option visible through a resize. Even a modified
 // Enter selects the format only; exporting requires a separate action.
 await p.setViewportSize({width:1440,height:1100});await p.mouse.move(0,0);
 await p.evaluate(()=>a.ui.showExport());
 const sel=p.locator('#export-format'),list=p.locator('.format-list');
 await sel.press('Alt+ArrowDown');await list.waitFor();await p.keyboard.press('End');
 await p.setViewportSize({width:960,height:600});await frame();
 assert(await list.evaluate(el=>{
   const box=el.getBoundingClientRect(),row=el.querySelector('.active').getBoundingClientRect();
   return row.top>=box.top&&row.bottom<=box.bottom;
 }));
 assert.equal(await sel.inputValue(),'png');
 await p.keyboard.press('Control+Enter');await frame();
 assert.equal(await list.count(),0);assert.equal(await sel.inputValue(),'smi');
 assert.equal(await p.evaluate(()=>outputCount),0);
 await p.emulateMedia({forcedColors:'active'});await frame();
 assert.equal(await sel.getAttribute('aria-expanded'),null);
 await sel.press('Enter');await frame();
 assert(await sel.isVisible());assert.equal(await p.evaluate(()=>outputCount),0);
 await p.evaluate(()=>a.ui.closeModal());await p.emulateMedia({forcedColors:'none'});await frame();
 let panels=0;
 for(const code of languages){
   await p.evaluate(async code=>{await lang.useLanguage(code,false);a.ui.refresh();},code);
   for(const [width,height,dark] of [[1366,768,false],[960,620,true],[720,540,false]]){
     await p.setViewportSize({width,height});
     await p.evaluate(d=>{document.documentElement.dataset.theme=d?'dark':'light';a.ui.showExport();},dark);
     await frame();
     const s=p.locator('#export-format'),b=p.locator('.format-list');await check(p,s,12,3);
     await s.press('Alt+ArrowDown');await b.waitFor();await p.keyboard.press('End');
     if(process.env.QA_DIR&&['zh-CN','de','ru'].includes(code))
       await p.screenshot({path:path.join(process.env.QA_DIR,'export-'+code+'-'+width+'.png'),scale:'css'});
     await p.keyboard.press('Enter');await b.waitFor({state:'detached'});await frame();
     assert.equal(await s.inputValue(),'smi');assert.equal(await p.evaluate(()=>outputCount),0);
     await s.click();await b.locator('[role=option]').first().click();
     assert.equal(await s.inputValue(),'png');assert.equal(await p.evaluate(()=>outputCount),0);
     await p.keyboard.press('Escape');await s.waitFor({state:'detached'});panels++;
   }
 }
 console.log({panels,formats:12,groups:3});
},{secure:true,width:1366,height:768,scale:1.25});
