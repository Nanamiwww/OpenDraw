const probe=require('./browser-local.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
probe(async({p,frame})=>{
 const open=async()=>{await p.evaluate(()=>a.ui.menuActions().find(it=>it.label==='反应条件…').run());await frame();};
 const lib=p.locator('.condition-templates'),input=k=>p.locator('#condition-'+k);
 const press=async name=>{await lib.getByRole('button',{name,exact:true}).click();await frame();};
 await p.evaluate(Text=>a.loadFileData({Name:'s.chemdoc',Text}),fs.readFileSync('examples/esterification.chemdoc','utf8'));
 await open();
 for(const [k,v] of Object.entries({'below-temperature':'25','below-time':'1','above-reagent':'A','below-solvent':'EtOH','below-yield':'92','above-note':'sample private'}))
   await input(k).fill(v);
 await lib.locator('summary').click();await lib.locator('input').fill('EtOH / 1 h');await press('保存模板');
 const list=await p.evaluate(()=>localStorage.getItem('opendraw.conditionTemplates.1'));
 assert(!list.includes('private')&&!list.includes('92')&&list.includes('EtOH'));
 await p.keyboard.press('Escape');await frame();await open();
 await input('below-yield').fill('60');await input('above-note').fill('keep');
 await lib.locator('summary').click();await frame();await lib.locator('input').fill('etoh');
 assert.equal(await lib.locator('option').count(),1);
 if(process.env.OD_GUIDE_PROOF)await p.locator('.dialog').screenshot({path:path.join(process.env.OD_GUIDE_PROOF,'conditions-library.png')});
 await press('套用模板');
 assert.equal(await input('below-time').inputValue(),'1');assert.equal(await input('below-yield').inputValue(),'60');assert.equal(await input('above-note').inputValue(),'keep');
 await p.locator('.dialog .dfoot .primary').click();await frame();
 const names=await p.evaluate(()=>a.doc.toJSON().texts.map(t=>t.text).join('|'));
 assert.match(names,/EtOH/);assert(!names.includes('private'));
 await open();await lib.locator('summary').click();await frame();await press('删除模板');await press('确认删除');
 assert.equal(await lib.locator('option').count(),0);
 console.log('Saved and searched local condition template. Reapplication preserved independent notes and yields. Deletion verified.');
});
