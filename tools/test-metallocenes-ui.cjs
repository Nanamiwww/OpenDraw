const assert=require('node:assert/strict'),path=require('node:path');
const out=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const dlg=p.locator('.dialog');
  for(const [i,name] of ['二茂铁','1,1′-二甲基二茂铁','二茂铁甲酸','1,1′-丙桥二茂铁','1,1′-二(二苯基亚膦基)二茂铁'].entries()){
    if(i)await p.evaluate(()=>{a.tabs.create({doc:new D(),path:'',name:'q'},true);a.editor.svg.focus();});
    await p.keyboard.press('Control+Shift+n');
    await dlg.locator('input[type=text]').fill(name);
    await dlg.locator('.lookup-preview img').waitFor({timeout:10000});await frame();
    if(out)await dlg.screenshot({path:path.join(out,'cp'+i+'.png')});
    await dlg.locator('.dfoot .primary').click();await dlg.waitFor({state:'detached',timeout:10000});await frame();
    const state=await p.evaluate(async()=>{
      const {makeSvg,makeSdf}=await import('./js/exporter.js');
      const {namingGroups}=await import('./js/namer.js');
      const doc=a.doc;
      const svg=makeSvg(doc);
      const r=await a.namer.nameGroup(doc,namingGroups(doc,[...doc.atoms.keys()])[0],'both');
      return {circles:(svg.match(/<circle/g)||[]).length,declared:makeSdf(doc).includes('eta5'),name:r.names?.zh,reason:r.reason};
    });
    assert.equal(state.circles,2);assert(state.declared);assert.equal(state.name,name,state.reason||name);
    await p.keyboard.press('Control+z');await frame();
    assert.equal(await p.evaluate(()=>a.doc.atoms.size),0);
  }
  console.log('Metallocenes: local preview, insertion, η5, SVG, SDF, worker and undo OK');
});
