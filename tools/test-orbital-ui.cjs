const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs');
const dir=process.env.OPENDRAW_TEST_ORBITALS;
if(!dir){console.log('Run TestOrbitalSeries first and set OPENDRAW_TEST_ORBITALS.');process.exit(0);}
const fixture=JSON.parse(fs.readFileSync(path.join(dir,'ndi.json')));
probe(async({p,frame})=>{
 const body=p.locator('.orbital-pane');
 const open=async()=>{await p.evaluate(()=>a.ui.menuActions().find(i=>i.label==='分子轨道…').run());await frame();};
 await open();assert(await body.locator('.primary').isDisabled());await p.keyboard.press('Escape');
 await p.evaluate(({model,result})=>{
   const d=new D();io.addMolToDoc(d,io.smilesToMol(model.smiles));a.replaceDoc(d);a.editor.fit();
   window.go={main:{App:{HasOrbitalRuntime:async()=>true,GenerateConformers:async(token,s,n)=>JSON.stringify(model),
     CalculateOrbitals:async(token,raw)=>{window.job=JSON.parse(raw);return JSON.stringify(result);}}}};
   a.queueFileSave=async o=>{window.output=o;return o.defaultName};
 },fixture);
 await open();
 const shot=async name=>{if(process.env.QA_DIR)await p.locator('.dialog').screenshot({path:path.join(process.env.QA_DIR,name+'.png'),scale:'css'});};
 const core=body.locator('.mo-primary-controls');
 for(const caption of ['结构','任务','介质','自旋多重度']){
   const field=core.getByLabel(caption,{exact:true});
   assert.ok(await field.isVisible());
   assert.equal(await field.evaluate(e=>e.closest('label').firstChild.textContent),caption);
 }
 assert.equal(await core.locator('label:visible').count(),4);
 assert.equal(await core.getByLabel('自旋多重度').locator('option:checked').textContent(),'2S + 1 = 1');
 await shot('mo-input');
 const ready=async()=>{
   await p.waitForFunction(()=>document.querySelector('.mo-result:not([hidden])')&&!document.querySelector('.mo-panel.pending')||document.querySelector('.orbital-pane .warntext')?.textContent);
   await frame();assert.equal(await body.locator('.warntext').textContent(),'');
 };
 await body.locator('.primary').click();await ready();
 assert.equal(await p.evaluate(()=>job.atoms.length),fixture.model.atoms.length);
 assert((await body.locator('.mo-summary').textContent()).includes(fixture.result.gap.toFixed(2)));
 await shot('mo-ndi');
 assert.equal(await body.locator('.mo-summary .scientific-symbol sub').textContent(),'h');
 for(const [width,height] of [[1366,768],[1280,800]]){
   await p.setViewportSize({width,height});await frame();
   assert.match(await body.locator('.mo-hyd').innerText(),/显示氢/);
   assert.match(await body.locator('.mo-state').innerText(),/2S \+ 1 = 1/);
   assert(await body.evaluate(b=>b.scrollWidth<=b.clientWidth+1&&
     [...b.querySelectorAll('.mo-primary-controls label,.mo-result > .mo-controls label')].every(l=>l.scrollWidth<=l.clientWidth+1)));
   assert(await body.locator('.mo-result > .mo-controls').first().evaluate(el=>el.offsetHeight<48));
 }
 const canvas=body.locator('canvas');
 const fp=()=>canvas.evaluateAll(items=>items.map(c=>{
  const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let blue=0,red=0,s=0;for(let i=0;i<p.length;i+=4){
   if(p[i+2]-p[i]>68)blue++;
   if(p[i]-p[i+2]>68)red++;
   s=(s+p[i]*i)>>>0;
  }
  return [red,blue,s];
 }));
 assert.equal(await body.locator('.mo-summary span').first().getAttribute('title'),fixture.result.gap.toFixed(6)+' eV');
 const orig=await fp();assert(orig.every(x=>x[0]>500&&x[1]>500));
 const box=await canvas.first().boundingBox();
 await p.mouse.move(box.x+120,box.y+74);await p.mouse.down();await p.mouse.move(box.x+163,box.y+33,{steps:5});await p.mouse.up();await frame();
 const moved=await fp();assert(moved.every((x,i)=>x[2]!==orig[i][2]));
 await canvas.last().hover();await p.mouse.wheel(0,-92);await frame();await frame();
 assert((await fp()).every((x,i)=>x[2]!==moved[i][2]));
 await body.locator('.mo-heading select').first().selectOption({index:1});await ready();
 await body.getByLabel('等值面',{exact:true}).selectOption('0.020');await ready();
 assert((await body.locator('.mo-heading strong').first().textContent()).includes(Math.abs(fixture.result.levels[fixture.result.homo-1]).toFixed(2)));
 assert.equal(await body.locator('.mo-heading strong').first().getAttribute('title'),fixture.result.levels[fixture.result.homo-1].toFixed(6)+' eV');
 for(const type of ['tsv','png','gjf','inp','xyz','left','right']){
   await body.getByLabel('导出',{exact:true}).selectOption(type);
   assert.equal((await body.locator('.mo-save option:checked').innerText()).includes('气相'),['gjf','inp'].includes(type));
   await p.evaluate(()=>window.output=null);
   await body.getByRole('button',{name:'导出…',exact:true}).click();
   await p.waitForFunction(()=>!!window.output);
   const [name,n]=await p.evaluate(()=>[output.defaultName,output.data.length]);
   assert(n>50&&name.endsWith('.'+(['left','right'].includes(type)?'cube':type)));
   if(type==='png')assert(n>12000);
 }
 await body.getByLabel('导出',{exact:true}).selectOption('gjf');
 const deck=body.locator('.mo-deck'),pick=key=>deck.getByLabel(key,{exact:true}),exportButton=body.getByRole('button',{name:'导出…',exact:true});
 await deck.locator('summary').click();
 await pick('溶剂').selectOption('thf');
 assert.match(await pick('溶剂').locator('option:checked').innerText(),/SMD \/ THF/);
 assert.match(await deck.innerText(),/TetraHydroFuran/);
 await pick('任务').selectOption('td');
 assert(await exportButton.isDisabled());assert.equal(await pick('溶剂').inputValue(),'thf');
 assert.equal(await pick('溶剂').getAttribute('aria-invalid'),'true');
 await pick('溶剂').selectOption('');assert(await exportButton.isEnabled());
 await body.getByLabel('导出',{exact:true}).selectOption('png');
 await p.setViewportSize({width:565,height:570});await frame();
 assert(await body.evaluate(b=>b.scrollWidth<=b.clientWidth+2));
 await body.getByLabel('介质',{exact:true}).selectOption('dmso');await frame();
 assert(await body.locator('.mo-result').isHidden());
 await body.locator('.primary').click();await frame();assert(await body.locator('.mo-result').isHidden());
 assert.match(await body.locator('.warntext').innerText(),/能级/);
 await p.keyboard.press('Escape');
 console.log('Orbitals: linked orbitals, camera, contour, levels, seven exports, stale result and responsive layout passed.');
}).catch(e=>{console.error(e);process.exitCode=1});
