const probe=require('./browser-local.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
probe(async({p,frame})=>{
 const open=async()=>{await p.evaluate(()=>a.ui.showExport());await p.locator('#export-format').waitFor();await frame();};
 const adjust=async(t,v)=>{await p.selectOption('#export-'+t,v);await frame();};
 const choose=async v=>adjust('format',v);
 const expand=async()=>{await p.click('.preflight summary');await frame();};
 const msg=k=>p.locator('.pf-list [data-kind='+k+']');
 const file=fs.readFileSync('examples/esterification.chemdoc','utf8');
 await p.evaluate(Text=>{
   a.loadFileData({Name:'reaction.chemdoc',Text});a.editor.clearSelection();a.ui.refresh();
   window.writes=[];be.saveFile=async r=>{writes.push(r.data);return {Cancelled:true};};
   window.base=JSON.stringify(a.doc.toJSON());
 },file);
 await open();await choose('pdf');await adjust('width-mode','own');await p.fill('#export-width','8.5');await expand();
 const scale=p.locator('.pf-inputs input[type=checkbox]');
 await scale.check();await frame();
 assert.ok(Math.abs((await p.locator('.xprev img').boundingBox()).width-8.5*96/2.54)<.1);
 await scale.uncheck();
 assert.match(await msg('type').innerText(),/4\.61 pt/);
 assert.match(await p.locator('.pf-list').innerText(),/3\.32 pt/);
 const type=p.locator('.pf-inputs input[type=text]').first(),line=p.locator('.pf-inputs input[type=text]').last();
 await type.fill('4,5');assert.equal(await msg('type').count(),0);
 await line.fill('0.41');assert.equal(await msg('stroke').count(),1);
 await line.fill('-1');assert.equal(await msg('invalid').count(),1);
 await line.fill('0.25');
 for(const format of ['png','tiff','emf','pdf','svg']){
   await choose(format);assert(await p.locator('.pf-wrap').isVisible());
   await p.fill('#export-width','2');assert(await msg('type').count());
   assert(await msg('stroke').count());await p.fill('#export-width','8.5');
   assert.equal(await msg('stroke').count(),0);
 }
 await p.fill('#export-width','');assert(!await p.locator('.pf-wrap').isVisible());
 await p.fill('#export-width','8.5');
 for(const format of ['cdx','cdxml','mol','rxn','sdf','smi']){
   await choose(format);assert(!await p.locator('.pf-wrap').isVisible());
 }
 await choose('svg');await p.check('.pf-wrap > .check input[type=checkbox]');
 assert.equal(await p.locator('.xprev img').evaluate(e=>getComputedStyle(e).filter),'grayscale(1)');
 await p.click('.dialog .dfoot .primary');
 await p.waitForFunction(()=>writes.length===1);
 await p.evaluate(()=>a.exportAs('svg',{selection:false,targetWidthCm:8.5,background:a.settings.exportBg}));
 assert(await p.evaluate(()=>writes[0]===writes[1]&&!!writes[0]&&JSON.stringify(a.doc.toJSON())===base));
 await p.evaluate(()=>{a.editor.sel.atoms.add([...a.doc.atoms.values()].find(x=>x.el==="O"&&a.doc.degree(x.id)).id);a.editor.selectionChanged()});
 await open();await expand();assert.equal(await msg('cut').count(),1);
 await adjust('scope','all');assert.equal(await msg('cut').count(),0);
 await adjust('scope','sel');await msg('cut').locator('button').click();await frame();
 assert(await p.evaluate(()=>!a.ui.modal&&a.editor.sel.bonds.size===1&&JSON.stringify(a.doc.toJSON())===base));
 await p.evaluate(()=>{a.editor.clearSelection();a.history.run(()=>{
   a.doc.addText(10,70,'标注');a.doc.addText(10,70,'标注');
 })});
 await open();await expand();assert(await msg('ink').count());assert(await msg('fonts').count());
 await p.setViewportSize({width:960,height:600});await frame();
 assert(await p.evaluate(()=>{const e=document.querySelector('.dbody');return e.scrollWidth<=e.clientWidth+1;}));
 await p.keyboard.press('Escape');await frame();
 await p.evaluate(async()=>{
   const {makeStyle,presetById}=await import('./js/styles.js');
   a.editor.clearSelection();
   a.doc.style=makeStyle(presetById('science'));
   a.doc.touch();a.editor.render();a.ui.refresh();
 });
 await open();await choose('svg');await expand();
 for(const [format,caption] of [['single','单栏 5.7 cm'],['double','双栏 12.1 cm'],['full','通栏 18.4 cm']]){
   await adjust('width-mode',format);
   assert.ok((await p.locator('.xsize').innerText()).includes(caption));
   assert.equal(await msg('width').count(),0);
 }
 await adjust('width-mode','own');await p.fill('#export-width','18.41');await frame();
 assert.match(await msg('width').innerText(),/上限 18\.4 cm/);
 assert.match(await p.locator('.xsize').innerText(),/超出图宽上限 18\.4 cm/);
 await p.fill('#export-width','18.40');await frame();
 assert.equal(await msg('width').count(),0);
 console.log('Science export width and preflight agree at 57, 121, 184 and 184.1 mm.');
 console.log('Illustration preflight: five picture formats, actual type and stroke sizes, threshold edits, preview-only grayscale, selection, text and fallback hints passed.');
}).catch(e=>{console.error(e);process.exitCode=1});
