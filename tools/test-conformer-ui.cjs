const probe=require('./browser-local.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sample=k=>JSON.parse(fs.readFileSync('tools/fixtures/conformers/'+k+'.json','utf8'));
probe(async({p,frame})=>{
 const open=async()=>{await p.evaluate(()=>a.ui.menuActions().find(i=>i.label==='三维构象…').run());await frame();};
 const body=p.locator('.conformer-pane'),canvas=body.locator('canvas');
 const button=name=>body.getByRole('button',{name,exact:true});
 const fp=()=>canvas.evaluate(c=>{
  const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let n=0,s=0;for(let i=0;i<p.length;i+=4)if(p[i]!==255){n++;s=(s+p[i]*i)>>>0;}
  return [n,s];
 });
 const input=async obj=>{
  await p.evaluate(data=>{
    const d=new D();io.addMolToDoc(d,io.smilesToMol(data.smiles));a.replaceDoc(d);a.editor.fit();
    window.go={main:{App:{HasConformerRuntime:async()=>true,GenerateConformers:async(token,s,n)=>JSON.stringify(data)}}};
    a.queueFileSave=async o=>{window.result=o;return o.defaultName};
  },obj);
 };
 await open();assert(await button('生成构象').isDisabled());
 const source=sample('lactic').conformers[0].block;
 await body.locator('input[type=file]').setInputFiles({name:'3d.mol',mimeType:'text/plain',buffer:Buffer.from(source)});
 await p.waitForFunction(()=>document.querySelector('.conformer-state').innerText.includes('文件中的'));await frame();
 assert((await fp())[0]>1400);assert(await button('导出 SDF…').isDisabled());
 const mixed=source+'$$$$\n'+source.replace('  2 10  1  1','  2 10  1  4')+'$$$$\n';
 await body.locator('input[type=file]').setInputFiles({name:'mixed.sdf',mimeType:'text/plain',buffer:Buffer.from(mixed)});
 const menu=body.locator('.conformer-which');
 await menu.locator('option').nth(1).waitFor({state:'attached'});
 assert.match(await menu.locator('option').nth(1).textContent(),/候选/);
 assert(await button('导出 XYZ…').isEnabled());
 await menu.selectOption({index:1});await frame();
 assert.match(await body.locator('.conformer-info').textContent(),/1 处构型未指定/);
 assert(await button('导出 XYZ…').isDisabled());assert(await button('导出 SDF…').isDisabled());
 await menu.selectOption({index:0});await frame();
 assert(await button('导出 XYZ…').isEnabled());
 await p.keyboard.press('Escape');await input(sample('hexane'));await open();
 await button('生成构象').click();await frame();
 assert.equal(await body.locator('.conformer-which option').count(),3);
 await canvas.click({position:{x:10,y:10}});await frame();
 assert.equal(await canvas.evaluate(c=>getComputedStyle(c).outlineStyle),'none');
 const before=await fp();await p.keyboard.press('ArrowRight');await frame();
 assert.notDeepEqual(await fp(),before);
 for(const mode of ['none','active']){
   await p.emulateMedia({forcedColors:mode});await frame();
   assert.deepEqual(await canvas.evaluate(c=>{
     const m=c.parentElement.nextElementSibling;
     return [c===document.activeElement,getComputedStyle(c).outlineStyle,
       getComputedStyle(m,'::before').borderLeftWidth,m.textContent===c.getAttribute('aria-label')];
   }),[true,'none','3px',true]);
 }
 await p.emulateMedia({forcedColors:'none'});
 await p.keyboard.press('Tab');await frame();
 assert.match(await body.locator('.conformer-measure').textContent(),/拖动旋转/);
 await body.locator('.conformer-which').selectOption({index:2});await frame();
 await button('导出 SDF…').click();await frame();assert.match(await p.evaluate(()=>result.data),/Energy_kcal_mol/);
 await button('导出 XYZ…').click();await frame();assert.match(await p.evaluate(()=>result.data),/^20\n/);
 if(process.env.OD_VIEW_PROOF)await p.screenshot({path:path.join(process.env.OD_VIEW_PROOF,'conformer.png')});
 await p.keyboard.press('Escape');await input(sample('achiral'));await open();await button('生成构象').click();await frame();
 assert.match(await body.innerText(),/构型未指定/);assert(await button('导出 SDF…').isDisabled());
 console.log('3D viewer input, local result bridge, rotation, multiple conformers, ambiguous centres and exports passed.');
},{width:1100,height:720,secure:true}).catch(e=>{console.error(e);process.exitCode=1});
