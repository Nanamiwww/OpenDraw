// Capture the product tour at the source, before any instructional callouts.
// The application's atom labels, chemical locants and native ordering stay intact.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const probe=require('../browser-local.cjs');
async function shots(locale) {
  const suffix=locale==='en'?'-en':'',out=path.resolve(__dirname,'../../docs/images');
  await probe(async({p,frame})=>{
    p.setDefaultTimeout(18000);
    const press=async key=>{await p.keyboard.press(key);await frame();};
    const open=async name=>{
      const epoch=await p.evaluate(()=>a.docEpoch),chosen=p.waitForEvent('filechooser');
      await press('Control+o');
      await(await chosen).setFiles(path.resolve('examples/'+name+'.chemdoc'));
      await probe.until(p,n=>a.docEpoch!==n&&!a.ui.modal&&a.doc.atoms.size>0,epoch);
      await press('Control+0');await p.mouse.move(0,0);await frame();
      assert.equal(await p.evaluate(()=>document.documentElement.lang),locale);
    };
    const shot=async(target,name)=>target.screenshot({path:path.join(out,name+suffix+'.png'),animations:'disabled'});
    await open('aspirin');await press('Control+a');
    await p.locator('#ins-tab-chem').click();await p.locator('[data-cg=props]').waitFor();
    await p.locator('[data-cg=hrms]').waitFor();await frame();
    assert.match(await p.locator('#ins-pane').innerText(),/180\.0423/);
    await shot(p,'editor-aspirin');
    await press('Control+w');await open('objects');
    const download=p.waitForEvent('download');
    await press('Control+e');await p.locator('#export-format').selectOption('svg');
    await p.locator('#export-background').selectOption('white');
    await p.locator('.dialog .dfoot .primary').click();
    const d=await download,contents=fs.readFileSync(await d.path(),'utf8');
    assert.match(contents,/<svg /);
    assert.match(contents,/<rect [^>]*fill="#(?:fff|ffffff)"\s*\/>/i,'Dark mode needs white export paper');
    assert.doesNotMatch(contents,/(?:[①②③④⑤⑥]|\b[a-z]:[\\/]|<script|<image\b|onload=|<foreignObject)/i);
    // Preserve the viewBox, ink and geometry. A wider intrinsic size keeps
    // these diagrams legible in the GitHub column.
    const display=contents.replace(/width="[\d.]+pt" height="[\d.]+pt"/,'width="1040"');
    if(!suffix){
      fs.writeFileSync(path.join(out,'drawing-objects.svg'),display);
      // Blue alignment guides are editor output. There are no manual callouts.
      fs.copyFileSync(path.resolve('frontend/dist/guide/figs/snap-reaction.webp'),path.join(out,'align-reaction.webp'));
    }
  },{width:1310,height:850,scale:1.5,locale});
}
(async()=>{for(const l of ['zh-CN','en'])await shots(l);})().catch(e=>{console.error(e);process.exitCode=1;});
