// Search and place individual ionic forms through the editor. Persisted
// pre-R22 favourites must continue to point to the same geometry.
const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  const open=async()=>{await p.locator('#palette [data-action=templates]').click();await frame();};
  const pop=p.locator('.tplpop'),grid=p.locator('.tp-grid'),picks=grid.locator('.tp-pick');
  const shot=async id=>{if(process.env.QA_DIR)await pop.screenshot({path:path.join(process.env.QA_DIR,'templates-'+id+'.png'),scale:'css',animations:'disabled'});};
  const languages=await p.evaluate(async()=>{
    window.lang=await import('./js/i18n.js');
    window.rdk=await import('./js/rdkit.js');
    a.settings.tplFav=['b:罗丹明 B','b:荧光素'];a.settings.tplRecent=['b:荧光素','b:罗丹明 B'];
    a.settings.tplTab='fav';
    return Object.keys(lang.languages);
  });
  await open();
  assert.deepEqual(await picks.evaluateAll(els=>els.map(el=>el.getAttribute('aria-label'))),['罗丹明 B（内酯）','荧光素（内酯）']);
  await pop.locator('[data-g="recent"]').click();
  assert.deepEqual(await picks.evaluateAll(els=>els.map(el=>el.getAttribute('aria-label'))),['荧光素（内酯）','罗丹明 B（内酯）']);
  await pop.locator('[data-g="dyes"]').click();await frame();await shot('dyes');
  const names=['罗丹明 B（内酯）','罗丹明 B（阳离子）','罗丹明 B（两性离子）','荧光素（内酯）','荧光素（二负离子）','矢车菊素（阳离子）'];
  for(let i=0;i<names.length;i++){
    if(i)await open();
    await pop.locator('.tp-search').fill(i<3?'RhB':i<5?'fluorescein':'cyanidin');await frame();
    assert.equal(await picks.count(),i<3?3:i<5?2:1);
    if(!i)await shot('rhb');
    await grid.getByRole('button',{name:names[i],exact:true}).click();
    const b=await p.locator('#canvasWrap').boundingBox();await p.mouse.click(b.x+b.width*.5,b.y+b.height*.48);await frame();
    const entry=await p.evaluate(()=>{
      const t=a.editor.tool.tpl,doc=D.fromJSON(a.doc.toJSON());
      const raw=io.docToMolfile(doc).molblock;
      const key=rdk.mappedDepictionIdentity(raw);
      const q=[...doc.atoms.values()].map(x=>x.charge||0).filter(Boolean).sort();
      return [!!key&&key===rdk.mappedDepictionIdentity(t.smiles),q];
    });
    assert.deepEqual(entry,[true,[[],[1],[-1,1],[],[-1,-1],[1]][i]],names[i]);
    await p.keyboard.press('Control+z');await frame();
    assert.equal(await p.evaluate(()=>a.doc.atoms.size),0);
  }
  for(const code of languages){
    await p.evaluate(async code=>{await lang.useLanguage(code,false);},code);
    for(const width of [1180,820]){
      await p.setViewportSize({width,height:720});await frame();
      await open();await pop.locator('[data-g="recent"]').click();
      await pop.locator('[data-g="dyes"]').click();await frame();
      const rect=await pop.boundingBox();
      assert(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width&&rect.y+rect.height<=720,code+' '+JSON.stringify(rect));
      if(width===1180&&['en','ru','ja'].includes(code))await shot(code);
      assert.equal(await picks.locator('svg').count(),17);
      if(width===1180&&['zh-CN','en'].includes(code)){
        const cropped=await grid.evaluate(el=>el.scrollHeight-el.clientHeight);
        assert(cropped<2,code+' bottom exceeds grid by '+cropped);
      }
      assert.equal(await grid.evaluate(el=>el.scrollWidth>el.clientWidth+1||
        [...el.querySelectorAll('.tp-cell,.tp-pick,.tp-pick span')].some(x=>x.scrollWidth>x.clientWidth+1)),false,code);
      await p.keyboard.press('Escape');await frame();
    }
  }
  console.log('Template history, six dye forms placed and reloaded, undo and localized gallery passed.');
},{width:1180,height:790,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
