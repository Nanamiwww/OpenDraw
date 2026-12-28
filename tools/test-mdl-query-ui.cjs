const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(()=>{
    for(const [i,s] of ['c1ccccc1','C1CCCCC1','CNC(=O)C','CCO'].entries())io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:140*i,y:0}});
    a.editor.fit();a.ui.refresh();window.initial=JSON.stringify(a.doc.toJSON());
  });
  const input=p.locator('.lab-pattern'),menu=p.locator('.lab-query-entries'),rows=p.locator('.lab-view tbody tr');
  const idle=async()=>{await p.waitForFunction(()=>!document.querySelector('.lab .lab-pattern')?.disabled&&document.querySelector('.lab-view tbody')&&
    !document.querySelector('.lab').inert,null,{timeout:12000});await frame();};
  const formula=async expected=>{await idle();assert.deepEqual(await rows.locator('.lab-formula').allTextContents(),expected);};
  const query=async(text,expected)=>{await input.fill(text);await input.press('Enter');await formula(expected);};
  const download=async()=>{
    const event=p.waitForEvent('download',{timeout:12000});
    await p.locator('.lab-query-files button').last().click();const dl=await event;
    return fs.readFileSync(await dl.path(),'utf8');
  };
  await p.keyboard.press('Control+Shift+f');
  await query('c1ccccc1',['C6H6']);
  const v=await download();assert.match(v,/V3000/);assert.match(v,/QUERYTYPE=SMARTSQ/);
  const source=await p.evaluate(async v=>{
    const {rdkit}=await import('./js/rdkit.js');
    const m=rdkit().get_qmol('[#7]~[#6]');const second=m.get_molblock();m.delete();
    return v+'>  <Private>\nPRIVATE\n\n$$$$\n'+second+'$$$$\n';
  },v);
  const event=p.waitForEvent('filechooser');await p.locator('.lab-query-files button').first().click();
  const chooser=await event;await chooser.setFiles({name:'templates.sdf',mimeType:'chemical/x-mdl-sdfile',buffer:Buffer.from(source)});
  await menu.waitFor({timeout:10000});await formula(['C6H6']);
  await menu.selectOption('1');await formula(['C3H7NO']);
  await p.locator('.lab-chip').first().click();await formula(['C6H6']);
  assert.equal(await menu.inputValue(),'-1');assert.doesNotMatch(await download(),/\$\$\$\$/);
  await menu.selectOption('1');await formula(['C3H7NO']);
  await p.locator('.lab select').filter({has:p.locator('option[value=SMILES]')}).selectOption('SMILES');
  await input.fill('CCO');
  assert.equal(await menu.inputValue(),'-1');
  await menu.selectOption('1');await formula(['C3H7NO']);
  await query('[#6]-[#8]',['C2H6O']);
  await menu.selectOption('0');await formula(['C6H6']);
  const saved=await download();
  assert.doesNotMatch(saved,/PRIVATE/);assert.equal((saved.match(/\$\$\$\$/g)||[]).length,2);
  if(dir){fs.writeFileSync(path.join(dir,'mixed-queries.sdf'),saved);await p.locator('.lab-dialog').screenshot({path:path.join(dir,'query-exchange.png')});}
  await p.keyboard.press('Escape');await p.evaluate(Text=>{a.loadFileData({Name:'saved.sdf',Text});},saved);
  await menu.waitFor({timeout:10000});await formula(['C6H6']);
  await menu.selectOption('1');await formula(['C2H6O']);
  await p.keyboard.press('Escape');
  assert.ok(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())===initial));
  console.log('MOL / SDF query UI, download, open, switch templates, edit and round-trip without drawing or SD field changes passed.');
});
