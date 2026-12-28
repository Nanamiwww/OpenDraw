const fs=require('node:fs/promises'),assert=require('node:assert/strict'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;
const rows=[
 [
  "pd",
  "二-μ-氯-二[氯·氨合钯(II)]",
  "di-μ-chlorido-bis[amminechloridopalladium(II)]",
  2,
  4
 ],
 [
  "cu",
  "四(μ-乙酸根-κO:κO′)二[水合铜(II)]",
  "tetrakis(μ-acetato-κO:κO′)bis[aquacopper(II)]",
  16,
  20
 ],
 [
  "fe",
  "μ-氧-二[五氨合铁(III)]离子",
  "μ-oxido-bis[pentaammineiron(III)]",
  1,
  2
 ],
 [
  "pt",
  "二-μ-氯-二[氯·三苯基膦合铂(II)]",
  "di-μ-chlorido-bis[chlorido(triphenylphosphane)platinum(II)]",
  2,
  4
 ],
 [
  "ir",
  "二-μ-氯-二[二[2-(吡啶-2-基)苯基-κ²C¹,N]合铱(III)]",
  "di-μ-chlorido-bis[bis[2-(pyridin-2-yl)phenyl-κ²C¹,N]iridium(III)]",
  2,
  4
 ],
 [
  "tri",
  "六(μ-乙酸根-κO:κO′)-μ₃-氧-三[水合铁(III)]离子",
  "hexakis(μ-acetato-κO:κO′)-μ₃-oxido-tris[aquairon(III)]",
  24,
  30
 ],
 [
  "zn",
  "六(μ-乙酸根-κO:κO′)-μ₄-氧合四锌(II)",
  "hexakis(μ-acetato-κO:κO′)-μ₄-oxidotetrazinc(II)",
  24,
  30
 ],
 [
  "pz",
  "μ-吡嗪-κN:κN′-二[五氨合铁(II)]离子",
  "μ-pyrazine-κN:κN′-bis[pentaammineiron(II)]",
  6,
  8
 ],
 [
  "pd0",
  "四(三苯基膦)合钯(0)",
  "tetrakis(triphenylphosphane)palladium(0)",
  null,
  null
 ],
 [
  "ni0",
  "四羰基合镍(0)",
  "tetracarbonylnickel(0)",
  null,
  null
 ],
 [
  "rh",
  "氯·三(三苯基膦)合铑(I)",
  "chloridotris(triphenylphosphane)rhodium(I)",
  null,
  null
 ]
];
require('./browser-local.cjs')(async({p,frame,context})=>{
  // Hold interception across the series and verify exactly one picker
  // per saved document, including when another browser is busy.
  let pickerCount=0;
  p.on('filechooser',()=>{pickerCount++;});
  let sent=0;await context.route('https://pubchem.ncbi.nlm.nih.gov/**',r=>{sent++;return r.abort();});
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const closeActive=async()=>{
    await p.waitForFunction(()=>a.tabs.available()&&!a.tabs.saving([a.tabs.active]));
    const id=await p.evaluate(()=>a.tabs.active.id);
    await press('Control+w');
    await p.waitForFunction(id=>a.tabs.available()&&!a.tabs.items.some(t=>t.id===id),id);
  };
  const shot=async (tag,el=p)=>{if(proof)await el.screenshot({path:path.join(proof,'coord-'+tag+'.png')});};
  const data=()=>p.evaluate(()=>({atoms:a.doc.atoms.size,
    atoms2:[...a.doc.atoms.values()].map(x=>[x.el,x.charge||0,x.iso||0,x.rad||0]),
    bonds:[...a.doc.bonds.values()].map(b=>[b.a,b.b,b.order])}));
  for(const [j,[id,zh,en,num,lines]] of rows.entries()){
    await press('Control+n');await press('Control+Shift+n');
    const dlg=p.locator('.dialog');
    const online=dlg.locator('input[type=checkbox]');if(await online.isChecked())await online.click();
    await dlg.locator('input:not([type=checkbox])').first().fill(j%2?en:zh);
    await dlg.locator('.lookup-preview img').waitFor({timeout:12000});
    await dlg.locator('.lookup-preview img').evaluate(i=>i.decode());
    await shot(id+'-read',dlg);await dlg.locator('.dfoot .primary').click();
    await p.waitForFunction(()=>a.doc.atoms.size>0,null,{timeout:8000});
    const before=await data();
    assert.ok(before.bonds.some(b=>b[2]===9));
    await press('Control+z');assert.equal((await data()).atoms,0);
    await press('Control+y');assert.deepEqual(await data(),before);
    await press('Escape');
    const saved=p.waitForEvent('download');await press('Control+s');
    const file=await saved,buffer=await fs.readFile(await file.path());
    if(proof)await file.saveAs(path.join(proof,'coord-'+id+'.chemdoc'));
    await p.waitForFunction(()=>!a.dirty);
    await closeActive();
    await p.waitForFunction(()=>!document.querySelector('.dialog'));
    const chooser=p.waitForEvent('filechooser');await press('Control+o');
    await (await chooser).setFiles({name:'cluster.chemdoc',mimeType:'application/octet-stream',buffer});
    await p.waitForFunction(n=>a.doc.atoms.size===n,before.atoms);await frame();
    assert.deepEqual(await data(),before);
    await press('Control+0');await press('Control+k');
    const work=p.locator('.nw-dialog'),detail=work.locator('.nw-detail');
    await work.locator('.nw-list[aria-busy=false]').waitFor({timeout:10000});
    for(const [lang,name] of [['zh',zh],['en',en]]){
      const text=detail.locator('.nw-name[lang='+lang+']');
      if(!await text.count())console.log((await detail.innerText()).slice(0,250));
      assert.equal((await text.innerText()).trim(),name);
      if(!num)continue;
      const slice=text.locator('.nw-token').filter({hasText:'μ'}).first();
      await slice.hover({timeout:1800});await frame();
      const layer=detail.locator('.nw-overlay .nw-highlight');
      assert.equal(await layer.locator('circle').count(),num,id);
      assert.equal(await layer.locator('line').count(),lines,id);
      if(id==='tri'||id==='zn'){
        await text.locator('.nw-token').filter({hasText:id==='tri'?'μ₃':'μ₄'}).hover();await frame();
        assert.equal(await layer.locator('circle').count(),1);
        assert.equal(await layer.locator('line').count(),id==='tri'?3:4);
      }
    }
    console.log(id,before.atoms,before.bonds.filter(b=>b[2]===9).length);
    await shot(id,detail);await press('Escape');await work.waitFor({state:'hidden'});
    await closeActive();await frame();
  }
  assert.equal(pickerCount,rows.length);
  assert.equal(sent,0);
  console.log('Offline name lookup, insert, undo/redo, native file, directed bonds, bilingual names and μ donor links');
});
