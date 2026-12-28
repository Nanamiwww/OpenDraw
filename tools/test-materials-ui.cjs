const fs=require('node:fs/promises'),assert=require('node:assert/strict'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame,context,closeSavedTab})=>{
  // Hold interception across the series and verify exactly one picker
  // per saved document, including when another browser is busy.
  let pickerCount=0;
  p.on('filechooser',()=>{pickerCount++;});
  let sent=0;
  await context.route('https://pubchem.ncbi.nlm.nih.gov/**',r=>{sent++;return r.abort();});
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const shot=async (tag,el=p)=>{if(proof)await el.screenshot({path:path.join(proof,'mat-'+tag+'.png')});};
  const data=()=>p.evaluate(()=>({atoms:a.doc.atoms.size,bonds:a.doc.bonds.size,
    state:[...a.doc.atoms.values()].map(x=>[x.el,x.charge||0,x.iso||0,x.rad||0]),
    fragments:a.doc.fragments().length,props:[...a.doc.records.values()].flatMap(r=>r.props)}));
  for(const [id,name,re,count,field] of [
    ['cd','β-环糊精',/环糊精/,1],
    ['box','杯[4]芳烃',/四苯杂环八蕃/,1],
    ['tube','全甲氧基柱[5]芳烃',/五苯杂环十蕃/,1],
    ['spin','TTM-1Cz',/甲基自由基/,1],
    ['nitro','(3S)-(3-氟-2,2,5,5-四甲基(1-¹⁵N)吡咯烷-1-基)氧基自由基',/3S.*¹⁵N/,1],
    ['host','DOBNA',/氧杂.*硼杂/,1],
    ['blue','DABNA-1',/二氮杂.*硼杂/,1],
    ['green','4CzIPN',/咔唑/,1],
    ['double','丁二酸钾钠',/丁二酸钾钠/,3],
    ['hyd','硫酸铝钾十二水合物',/硫酸铝钾十二水合物/,16,['OPENDRAW_SOLVATE','water 12']],
    ['co','乙酸·苯甲酸共晶(1:1.5)',/共晶\(2\/3\)/,5,['OPENDRAW_COCRYSTAL','2/3']],
    ['mix','乙酸钠·乙醇·水(1/1/1)',/乙酸钠·乙醇·水/,4,['OPENDRAW_SOLVATE','ethanol 1; water 1']],
  ]){
    await press('Control+n');await press('Control+Shift+n');
    const dlg=p.locator('.dialog');
    const online=dlg.locator('input[type=checkbox]');
    if(await online.isChecked())await online.click();
    await dlg.locator('input:not([type=checkbox])').first().fill(name);
    await dlg.locator('.lookup-preview img').waitFor({timeout:12000});
    await dlg.locator('.lookup-preview img').evaluate(i=>i.decode());
    await shot(id+'-read',dlg);await dlg.locator('.dfoot .primary').click();
    await p.waitForFunction(()=>a.doc.atoms.size>0,null,{timeout:8000});
    const before=await data();
    console.log(id,before.atoms,before.fragments,JSON.stringify(before.props));
    assert.equal(before.fragments,count,name);
    if(field)assert.deepEqual(before.props,[field]);
    if(id==='spin'||id==='nitro')assert.equal(before.state.filter(x=>x[3]).length,1);
    if(id==='nitro')assert.equal(before.state.filter(x=>x[2]===15).length,1);
    await press('Control+z');assert.equal((await data()).atoms,0);
    await press('Control+y');assert.deepEqual(await data(),before);
    await press('Escape');
    const saved=p.waitForEvent('download');await press('Control+s');
    const file=await saved,buffer=await fs.readFile(await file.path());
    if(proof)await file.saveAs(path.join(proof,'mat-'+id+'.chemdoc'));
    await closeSavedTab();
    const chooser=p.waitForEvent('filechooser');await press('Control+o');
    const picked=await chooser;
    assert(await picked.element().evaluate(elem=>elem.isConnected&&elem.multiple),'Pending file selection must stay attached');
    await picked.setFiles({name:'entry.chemdoc',mimeType:'application/octet-stream',buffer});
    await p.waitForFunction(n=>a.doc.atoms.size===n,before.atoms);await frame();
    assert.equal(await picked.element().evaluate(elem=>elem.isConnected),false);
    assert(await p.evaluate(()=>[...document.querySelectorAll('#toasts .toast')].filter(t=>t.textContent.includes('已发起下载')).length<=1));
    assert.deepEqual(await data(),before);
    await press('Control+0');await press('Control+k');
    const work=p.locator('.nw-dialog'),section=work.locator('.nw-detail');
    await work.locator('.nw-list[aria-busy=false]').waitFor({timeout:10000});
    await shot(id,work);
    const zh=section.locator('.nw-name[lang=zh]');
    if(!await zh.count())console.log((await section.innerText()).slice(0,250));
    assert.match(await zh.innerText(),re,name);
    await press('Escape');
  }
  assert.equal(pickerCount,12);
  assert.equal(sent,0);
  console.log('12 offline structures. Actual lookup, preview, insert, undo/redo, native download and reopening, naming workbench.');
},{width:1440,height:900,scale:1.25});
