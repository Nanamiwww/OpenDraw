const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.OD_TEST_INK,proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame,closeSavedTab})=>{
  const ink=p.locator('.ink-pane'),dialog=p.locator('.dialog'),insert=dialog.locator('.primary');
  const choose=ink.locator('input[type=file]'),check=ink.locator('input[type=checkbox]');
  const menu=async()=>{
    await p.locator('#menubar button').getByText('文件',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('导入',{exact:true}).hover();
    await p.locator('#popups .mi-label').getByText('从图片提取结构…',{exact:true}).click();
  };
  const photo=async(smiles,name)=>{
    let buffer;
    if(root&&name)buffer=fs.readFileSync(path.join(root,name));
    else buffer=Buffer.from(await p.evaluate(async smiles=>{
      const {makePng,exportScope}=await import('./js/exporter.js');
      const d=new D();io.addMolToDoc(d,io.smilesToMol(smiles));
      const {png}=await makePng(d,exportScope({doc:d},false),{dpi:300});return Array.from(png);
    },smiles));
    await choose.setInputFiles({name:name||'plain.png',mimeType:name?.endsWith('jpg')?'image/jpeg':'image/png',buffer});
    await p.waitForFunction(()=>document.querySelector('.ink-pane [role=status]').textContent||document.querySelector('.ink-pane [role=alert]').textContent);
    await frame();
  };
  const canonical=()=>p.evaluate(async()=>{
    const {chemicalIndex}=await import('./js/series-compare.js');
    return chemicalIndex(a.doc,{atoms:[...a.doc.atoms.keys()]})?.plain;
  });
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const shot=async name=>{if(proof)await dialog.screenshot({path:path.join(proof,'ink-'+name+'.png')});};
  const atom=async el=>{
    const option=ink.locator('select').first().locator('option').filter({hasText:new RegExp(' '+el+'$')}).last();
    const id=await option.getAttribute('value');
    await ink.locator('[data-pick-atom="'+id+'"]').click();await frame();
    assert.equal(await element.inputValue(),el);
  };
  const element=ink.locator('select[aria-label="元素"]');
  await menu();await photo('CC(=O)[O-]');assert.ok(await insert.isDisabled());
  assert.ok(await ink.locator('[role=alert]').innerText());
  await photo('CC(=O)Oc1ccccc1C(=O)O','molecule-0-428.png');
  assert.match(await ink.innerText(),/13 个原子，13 条键/);
  await atom('O');await shot('aspirin');
  await check.check();await insert.click();await frame();
  assert.equal(await canonical(),'CC(=O)Oc1ccccc1C(=O)O');
  await press('Control+z');assert.equal(await p.evaluate(()=>a.doc.atoms.size),0);
  await menu();await photo('NC(=O)c1ccc(Cl)cc1Br','molecule-1-428.jpg');
  await atom('Br');await check.check();assert.ok(await insert.isEnabled());
  await element.selectOption('F');await frame();
  assert.ok(await insert.isDisabled());assert.ok(!await check.isChecked());
  await shot('fluoro');await check.check();await insert.click();await frame();
  const after=await canonical();
  assert.equal(after,await p.evaluate(async()=>(await import('./js/rdkit.js')).withMol('NC(=O)c1ccc(Cl)cc1F',m=>m.get_smiles())));
  const down=p.waitForEvent('download');await press('Control+s');
  const file=await down,buffer=fs.readFileSync(await file.path());
  if(proof)await file.saveAs(path.join(proof,'ink-edited.chemdoc'));
  await closeSavedTab();
  const picker=p.waitForEvent('filechooser');await press('Control+o');
  await (await picker).setFiles({name:'ink.chemdoc',mimeType:'application/octet-stream',buffer});
  await p.waitForFunction(()=>a.doc.atoms.size===11);
  assert.equal(await canonical(),after);
  console.log('File menu, charge guard,',root?'RDKit PNG/JPEG':'OpenDraw PNG','aspirin graph, undo, Br to F, confirmation reset, save and reopen',after);
},{width:1060,height:760}).catch(e=>{console.error(e);process.exitCode=1;});
