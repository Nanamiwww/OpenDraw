// Offline end-user path. Synthetic file chooser input and the browser's
// temporary download. Never opens a real database, export or user profile.
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const probe=require('./browser-local.cjs');
probe(async({p,frame,context})=>{
  p.setDefaultTimeout(18000);
  let external=0;
  await context.route('https://pubchem.ncbi.nlm.nih.gov/**',r=>{external++;return r.abort();});
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const dlg=p.locator('.dialog');
  const name='4-[4-(氯磺酰基)苯氧基]苯-1-磺酰氯';
  await press('Control+Shift+n');
  const online=dlg.locator('input[type=checkbox]');
  if(await online.isChecked())await online.uncheck();
  await dlg.locator('input:not([type=checkbox])').first().fill(name);
  await dlg.locator('.lookup-preview img').waitFor();
  await dlg.locator('.dfoot .primary').click();
  await p.waitForFunction(()=>a.doc.atoms.size===21);
  await press('Control+z');assert.equal(await p.evaluate(()=>a.doc.atoms.size),0);
  await press('Control+y');await press('Escape');await press('Control+k');
  await p.locator('.nw-list[aria-busy=false]').waitFor();
  const work=p.locator('.nw-detail');
  assert.equal(await work.locator('.nw-name[lang=zh]').textContent(),name);
  assert.equal(await work.locator('.nw-name[lang=en]').textContent(),'4-[4-(chlorosulfonyl)phenoxy]benzene-1-sulfonyl chloride');
  await press('Escape');await press('Control+n');
  const raw=['ethanol','  CHEM16','',
    '  3  2  0  0  0  0  0  0  0  0999 V2000',
    '    0.0000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0',
    '    1.2990    0.7500    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0',
    '    2.5980    0.0000    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0',
    '  1  2  1  0','  2  3  1  0','M  END','> 55(MD-08974)<RESULT>DT12','>0.01','',
    '> (MD-0894)<RESULT>FROM ARCHIVES','> 2','', '$$$$',''].join('\r\n');
  async function open(data,n){
    const chooser=p.waitForEvent('filechooser');await press('Control+o');
    await(await chooser).setFiles({name:'case-'+n+'.sdf',mimeType:'chemical/x-mdl-sdfile',buffer:data});
    await p.waitForFunction(()=>a.doc.atoms.size===3);
    await frame();
    assert.deepEqual(await p.evaluate(()=>[...a.doc.records.values()].map(r=>[r.name,r.props])),
      [['ethanol',[['RESULT','>0.01'],['RESULT','> 2']]]]);
  }
  await open(Buffer.from(raw),1);
  const snapshot=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  await press('Control+e');await p.locator('#export-format').selectOption('sdf');
  await dlg.locator('.exchange-check summary').click();
  await dlg.locator('[data-key=fields].ex-same').waitFor();
  const download=p.waitForEvent('download');
  await dlg.locator('.dfoot .primary').click();
  const data=await fs.readFile(await(await download).path());
  assert.match(data.toString('utf8'),/>\s*<RESULT>\r?\n>0\.01\r?\n\r?\n>\s*<RESULT>\r?\n> 2/);
  assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),snapshot);
  await press('Control+n');await open(data,2);
  assert.equal(external,0);
  console.log('Offline Ctrl+Shift+N → undo/redo → Ctrl+K and Ctrl+O → Ctrl+E → download → Ctrl+O passed at 960x640, 150%.');
},{width:960,height:640,scale:1.5});
