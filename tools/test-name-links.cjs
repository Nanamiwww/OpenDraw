const names=["4-溴-2,7-二辛基苯并[lmn][3,8]菲咯啉-1,3,6,8(2H,7H)-四酮","2,7-二溴-9,9-二辛基芴","4,4′-二氨基二苯醚","三(2,2′-联吡啶)合钌(II)离子","(S)-2-羟基丙酸"];
const assert=require('node:assert/strict'),path=require('node:path');
const out=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,context,frame})=>{
  let sent=0;await context.route('https://pubchem.ncbi.nlm.nih.gov/**',r=>{sent++;return r.abort();});
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const shot=async (n,el=p)=>{if(out)await el.screenshot({path:path.join(out,'mapped-'+n+'.png')});};
  for(const [i,text] of names.entries()){
    await press('Control+n');await press('Control+Shift+n');
    const dlg=p.locator('.dialog');
    const online=dlg.locator('input[type=checkbox]');if(await online.isChecked())await online.click();
    await dlg.locator('input:not([type=checkbox])').first().fill(text);
    await dlg.locator('.lookup-preview img').waitFor({timeout:10000});
    await dlg.locator('.lookup-preview img').evaluate(i=>i.decode());
    await shot('reader-'+i,dlg);await dlg.locator('.dfoot .primary').click();
    await p.waitForFunction(()=>a.doc.atoms.size>0,null,{timeout:5500});
    const counts=await p.evaluate(()=>[a.doc.atoms.size,[...a.doc.bonds.values()].filter(b=>b.order===9).length]);
    assert.deepEqual(counts,[[37,0],[31,0],[15,0],[37,6],[6,0]][i],text+' '+counts);
    await press('Control+z');assert.equal(await p.evaluate(()=>a.doc.atoms.size),0);
    await press('Control+y');await press('Escape');await press('Control+0');await shot('insert-'+i);
    const originals=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
    await press('Control+k');
    const work=p.locator('.nw-dialog'),detail=work.locator('.nw-detail');
    await work.locator('.nw-list[aria-busy=false]').waitFor({timeout:10000});
    const zh=detail.locator('.nw-name[lang=zh]'),overlay=detail.locator('.nw-overlay');
    await zh.waitFor();
    console.log(await zh.textContent(),counts.join('/'));
    const circ=overlay.locator('circle');
    const pick=word=>zh.locator('.nw-token').filter({hasText:word}).first();
    if(i===1){
      for(const [part,count] of [['2,7-',2],['二溴',2],['9,9-',1],['二辛基',16],['芴',13]]){
        const t=pick(part);await t.hover();await frame();assert.equal(await circ.count(),count,part);
      }
      const one=await pick('9,9-').boundingBox(),two=await pick('二辛基').boundingBox();
      await p.mouse.move(one.x+1,one.y+one.height/2);await p.mouse.down();
      await p.mouse.move(two.x+two.width-1,two.y+two.height/2,{steps:8});await p.mouse.up();await frame();
      const snippet=await p.evaluate(()=>getSelection().toString());
      assert.equal(snippet,'9,9-二辛基');assert.equal(await circ.count(),16);await shot('selected',detail);
      await p.evaluate(()=>getSelection().removeAllRanges());
      await detail.locator('.nw-locants').click();await frame();
      await pick('二溴').hover();await frame();const xyz=await circ.first().boundingBox();
      await p.mouse.move(xyz.x+xyz.width/2,xyz.y+xyz.height/2);await frame();
      assert.ok(await pick('二溴').evaluate(n=>n.classList.contains('is-identified')));
      await shot('atom',detail);
    }
    if(i===3){
      await detail.locator('.nw-locants').click();await frame();
      const k=detail.locator('.nw-group').filter({hasText:'κ²N,N′'});
      await k.click();await frame();
      assert.equal(await circ.count(),6);assert.equal(await overlay.locator('line').count(),6);
      await shot('donors',detail);
    }
    if(i===4){
      await pick('(S)').focus();await frame();assert.equal(await circ.count(),1);
      await press('Enter');assert.equal(await pick('(S)').getAttribute('aria-pressed'),'true');
      await shot('stereo',detail);
    }
    await press('Escape');assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),originals);
  }
  assert.equal(sent,0);
  console.log('Offline name insertion x5, direct text selection, reverse atom link, 6 N and 6 dative bonds, keyboard S. No document changes or requests.');
},{width:1420,height:910,scale:1.25});
