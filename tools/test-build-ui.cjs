const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const proof=process.env.OD_GUIDE_PROOF,dir=proof&&path.join(proof,'build-copies');
if(dir)fs.mkdirSync(dir,{recursive:true});
require('./browser-local.cjs')(async({p,frame})=>{
  const dlg=p.locator('.dialog');
  const menu=async(label,item)=>{
    await p.locator('#menubar button').getByText(label,{exact:true}).click();
    await p.locator('#popups .mi-label').getByText(item,{exact:true}).click();
    await frame();
  };
  const shot=async file=>{if(proof)await dlg.screenshot({path:path.join(proof,'build-'+file+'.png')})};
  const body=()=>p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  const open=async name=>{
    const choice=p.waitForEvent('filechooser');
    await p.keyboard.press('Control+o');
    await (await choice).setFiles(path.resolve('examples/'+name+'.chemdoc'));
    await p.waitForFunction(name=>a.fileName.startsWith(name),name);await frame();
  };
  // A candidate can introduce protected fields without changing its build.
  const minimums=await p.evaluate(async()=>{
    const {aboutBody}=await import('./js/about.js');
    const h=(key,opts,...body)=>{const node=document.createElement(key);for(const [k,v] of Object.entries(opts))node.setAttribute(k,v);node.append(...body);return node;};
    return [{notebook:[{spectra:[{signalUnit:'mAU'}]}]},
      {checks:[{items:[{source3d:{}}]}]},
      {notebook:[{calculations:[{local:{replayDigest:'d'.repeat(64)}}]}]}].map(d=>
        aboutBody(h,null,{version:1,atoms:[],bonds:[],...d},'').querySelector('[data-about="minimum"]').textContent);
  });
  for(const text of minimums)assert.match(text,/2\.0\.0（构建 2301）\s+16C$/);
  const rows=await p.evaluate(async()=>{
    const {aboutBody}=await import('./js/about.js');
    const h=(tag,attrs,...text)=>{const el=document.createElement(tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);el.append(...text);return el;};
    return [{atoms:[{cdElements:'6 7',label:'[C,N]',charge:-1}]},{editRules:{route:{ringAxis:true}}}].map(d=>{
      const page=aboutBody(h,null,{version:1,atoms:[],bonds:[],...d},'');
      return ['candidate','minimum'].map(k=>page.querySelector('[data-about="'+k+'"]').textContent);
    });
  });
  for(const [candidate,reader] of rows){assert.equal(candidate,'16F');assert.match(reader,/2\.0\.0（构建 2301）\s+16D$/);}
  for(const name of ['aspirin','allocation','route','reaction-worksheet','perspective-after','figure-text','objects']){
    await open(name);
    await menu('帮助','关于 OpenDraw');
    assert.match(await dlg.locator('#app-build').innerText(),/2\.0\.0（构建 2301）/);
    assert.match(await dlg.locator('[data-about="candidate"]').innerText(),/^\d+[A-Z]$/);
    const min=await dlg.locator('[data-about="minimum"]').innerText();
    assert.match(min,name==='aspirin'?/^1\.0\.43$/:name==='allocation'?/2201/:/^1\.0\.44$/);
    if(name==='allocation'||name==='route')await shot(name+'-info');
    await dlg.getByText('关闭',{exact:true}).click();await frame();
    if(['aspirin','allocation'].includes(name))continue;
    // Let the importer finish upgrading its RDKit identity cache before
    // comparing the exact editor bytes immediately around Save a copy.
    // Wait for the 1.x identity migration before taking the reference snapshot.
    // Every byte of the upgraded drawing must then survive the copy unchanged.
    if(name==='perspective-after'){
      const tag=await p.evaluate(async()=>'id2/'+(await import('./js/rdkit.js')).rdkitVersion());
      await p.waitForFunction(tag=>[...a.doc.texts.values()].some(t=>t.gen?.src?.rd===tag),tag);
    }
    const start=await body(),source=JSON.parse(start);
    await menu('文件','保存兼容副本…');
    const fixed=dlg.locator('#compat-fixed'),can=['route','reaction-worksheet','perspective-after'].includes(name);
    if(can){
      assert.equal(await fixed.isChecked(),false);
      await fixed.check();
    }else{
      assert.equal(await fixed.count(),0);assert.match(await dlg.innerText(),/1\.0\.44/);
    }
    if(name!=='objects')await shot(name+'-copy');
    const down=p.waitForEvent('download');
    await dlg.getByText('另存一份',{exact:true}).click();
    const download=await down;
    if(dir)await download.saveAs(path.join(dir,name+'.chemdoc'));
    const saved=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
    assert.equal(saved.version,can?1:2);
    const graph=d=>d.bonds.map(({sid,...bond})=>bond);
    assert.deepEqual(graph(saved),graph(source));
    if(name==='perspective-after'){
      assert.ok(saved.bonds.some(b=>saved.styles[b.sid]?.lineWidth>source.style.lineWidth));
      assert.ok(saved.bonds.some(b=>saved.styles[b.sid]?.lineWidth<source.style.lineWidth));
    }else assert.deepEqual(saved.bonds,source.bonds);
    assert.ok(!saved.requires&&!saved.measurements);
    for(const key of ['atoms','texts']){
      const coords=d=>d[key].map(o=>[o.x,o.y,o.text,o.color]);
      assert.deepEqual(coords(saved),coords(source));
      if(can)assert(saved[key].every(o=>!o.tilt&&!o.arrowAnchor));
    }
    assert.equal(await body(),start,'Copy must not mutate original: '+name);
  }
  // These values are layout fixtures. Native AppInfo is tested in the Go suite.
  await p.evaluate(()=>be.appInfo=async()=>({Version:'2.0.0',Build:2301,WebView:'145.0.0.0',
      Office:[{Status:'current',Version:'2.0.0',Build:2301,Bits:64},{Status:'other',Version:'2.0.0',Build:2301,Bits:32}]}));
  await menu('帮助','关于 OpenDraw');
  assert.match(await dlg.locator('[data-about=office-64]').innerText(),/2301/);
  assert.match(await dlg.locator('[data-about=office-32]').innerText(),/2301.*另一份程序/);
  assert.doesNotMatch(await dlg.locator('[data-about=office-64]').innerText(),/另一份程序/);
  await shot('views-fixture');
  console.log('Seven readers shown, five copies saved, three opt-in legacy views. All original drawings unchanged.');
});
