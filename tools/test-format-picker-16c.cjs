const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),probe=require('./browser-local.cjs');
const dir=process.env.OPENDRAW_TEST_ORBITALS,qa=process.env.QA_DIR;
if(!dir){console.log('Requires OPENDRAW_TEST_ORBITALS.');process.exit(0);}
const fixture=JSON.parse(fs.readFileSync(path.join(dir,'benzene.json')));
probe(async({p,frame})=>{
 await p.evaluate(async({model,result})=>{
   window.lang=await import('./js/i18n.js');a.ui.setDesktop(true);
   const d=new D();io.addMolToDoc(d,io.smilesToMol(model.smiles));a.replaceDoc(d);a.editor.fit();
   window.go={main:{App:{HasOrbitalRuntime:async()=>true,GenerateConformers:async()=>JSON.stringify(model),
     CalculateOrbitals:async()=>JSON.stringify(result)}}};
   window.count=0;a.queueFileSave=async o=>{window.count++;return o.defaultName;};
 },fixture);
 const body=p.locator('.orbital-pane'),sel=body.locator('.mo-save select'),box=p.locator('.format-list');
 const press=async k=>{await p.keyboard.press(k);await frame();};
 const shot=async name=>{if(qa)await p.screenshot({path:path.join(qa,name+'.png'),scale:'css'});};
 const trigger=async()=>{await sel.click();await box.waitFor();await frame();};
 const open=async(code='zh-CN')=>{
   await p.evaluate(async code=>{await lang.useLanguage(code,false);a.ui.refresh();},code);
   await p.locator('#menubar button').nth(5).click();await p.locator('#popups .menu .mi').nth(2).click();
   await body.locator('.primary').click();
   await p.waitForFunction(()=>document.querySelector('.mo-result:not([hidden])')&&!document.querySelector('.mo-panel.pending'));
   await frame();
 };
 const check=async()=>{
   assert.equal(await box.getAttribute('role'),'listbox');assert.equal(await box.locator('[role=group]').count(),3);
   assert.equal(await box.locator('[role=option]').count(),8);
   assert.equal(await sel.getAttribute('aria-controls'),await box.getAttribute('id'));
   assert.equal(await sel.getAttribute('aria-expanded'),'true');
   assert(await box.evaluate(el=>el.contains(document.activeElement)&&el.querySelector('[id="'+el.getAttribute('aria-activedescendant')+'"]')?.getAttribute('aria-disabled')==='false'));
   assert.equal(await box.getAttribute('aria-label'),await sel.getAttribute('aria-label'));
   const valid=await box.evaluate(el=>{
     const r=el.getBoundingClientRect();
     return [r.left>=4&&r.right<=innerWidth-4&&r.top>=4&&r.bottom<=innerHeight-4,
       ![...el.querySelectorAll('[role=option],.format-label')].some(x=>x.scrollWidth>x.clientWidth+2),
       el.querySelectorAll('[aria-selected=true]').length===1,el.scrollWidth<=el.clientWidth+2];
   });
   assert(valid.every(Boolean),JSON.stringify(valid));
 };
 await open();
 await trigger();await check();await shot('format-choices');
 await press('ArrowDown');assert.equal(await sel.inputValue(),'png');await press('Escape');assert.equal(await sel.inputValue(),'png');
 assert.equal(await box.count(),0);assert(await sel.evaluate(x=>x===document.activeElement));
 await press('Space');await check();await press('End');await press('Enter');assert.equal(await sel.inputValue(),'inp');
 assert.equal(await p.evaluate(()=>count),0);assert(await body.locator('.mo-deck').isVisible());
 await sel.focus();await press('Home');await press('ArrowDown');await press('Enter');assert.equal(await sel.inputValue(),'tsv');
 await press('g');await press('a');await press('Enter');assert.equal(await sel.inputValue(),'gjf');
 await press('Alt+ArrowDown');await check();await press('Tab');assert.equal(await box.count(),0);
 assert(await body.locator('.mo-save>button').last().evaluate(b=>document.activeElement===b));
 await press('Shift+Tab');assert(await sel.evaluate(x=>x===document.activeElement));
 await trigger();await body.locator('.mo-summary').click({position:{x:10,y:5}});assert.equal(await box.count(),0);
 await sel.selectOption('png');await body.locator('.mo-heading select').first().selectOption({index:1});
 await p.waitForFunction(()=>!document.querySelector('.mo-panel.pending'));
 await trigger();assert.match(await box.locator('[role=option]').nth(3).innerText(),/1 +CUBE/);
 await box.locator('[role=option]').nth(2).click();assert.equal(await sel.inputValue(),'odmo');
 assert.equal(await p.evaluate(()=>count),0);
 await body.locator('.mo-sections summary').first().click();await body.getByLabel('左图',{exact:true}).selectOption('atoms');
 await trigger();
 const disabled=box.locator('[role=option]').nth(3);assert.equal(await disabled.getAttribute('aria-disabled'),'true');
 await disabled.click({force:true});assert.equal(await sel.inputValue(),'odmo');await press('ArrowDown');await press('Enter');assert.equal(await sel.inputValue(),'right');
 await p.emulateMedia({forcedColors:'active'});await frame();assert.equal(await sel.getAttribute('aria-expanded'),null);
 assert.equal(await sel.evaluate(x=>getComputedStyle(x).appearance),'auto');
 await sel.selectOption('xyz');assert.equal(await sel.inputValue(),'xyz');
 await p.emulateMedia({forcedColors:'none'});await frame();await press('Escape');await body.waitFor({state:'hidden'});
 let states=0,panels=0;
 for(const code of await p.evaluate(()=>Object.keys(lang.languages))){
   await open(code);
   for(const [width,height,dark] of [[1366,768,false],[960,620,true],[720,540,false]]){
     await p.setViewportSize({width,height});
     await p.evaluate(d=>document.documentElement.dataset.theme=d?'dark':'light',dark);
     await frame();
     for(const value of ['png','tsv','odmo','left','right','xyz','gjf','inp']){
       await sel.selectOption(value);await frame();states++;
       const stat=await sel.evaluate(s=>{
         const c=getComputedStyle(s),ctx=document.createElement('canvas').getContext('2d');ctx.font=c.font;
         const w=ctx.measureText(s.selectedOptions[0].textContent.replace(/\s+/g,' ')).width;
         return {text:s.selectedOptions[0].textContent,w,room:s.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight),
           fits:s.closest('.mo-controls').scrollWidth<=s.closest('.mo-controls').clientWidth+2};
       });
       assert(stat.fits&&stat.w<=stat.room+3,code+' '+width+' '+JSON.stringify(stat));
     }
     await sel.selectOption('png');await trigger();await check();panels++;
     if(['zh-CN','de','en','ru','fr'].includes(code))await shot('formats-'+code+'-'+width);
     await press('End');assert(await box.evaluate(el=>el.querySelector('.active').getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom+1));
     await press('Escape');
   }
   await press('Escape');await body.waitFor({state:'hidden'});
 }
 assert.equal(await p.evaluate(()=>count),0);
 console.log({states,panels,keys:'Home/End/arrow/Enter/Esc/Space/Tab/Shift+Tab/Alt+Down/typeahead',disabled:true,forcedColors:true});
},{secure:true,width:1366,height:768,scale:1.25});
