// Exercise real menu entries, clipboard-safe file input, polymer generation,
// both naming directions and stale-name behaviour in the browser.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const out=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame,context,closeSavedTab})=>{
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const dialog=p.locator('.dialog'),primary=dialog.locator('.dfoot .primary');
  const save=async(id,el=dialog)=>{if(out)await el.screenshot({path:path.join(out,'chain-'+id+'.png')});};
  const find=name=>p.locator('#popups .mi-label').getByText(name,{exact:true});
  const menu=async(...names)=>{
    await p.locator('#menubar button').getByText('结构',{exact:true}).click();
    for(const name of names.slice(0,-1))await find(name).hover();
    await find(names.at(-1)).click();await frame();
  };
  const design=()=>menu('系列与聚合物设计','聚合物设计…');
  const choose=async(k,v)=>{await dialog.getByLabel(k,{exact:true}).selectOption(v);await frame();};
  const names=async()=>p.evaluate(async()=>{
    const {nameStale}=await import('./js/identity.js');
    return [...a.doc.texts.values()].filter(t=>t.gen).map(t=>[t.text,nameStale(a.doc,t)]);
  });
  const check=async count=>{await p.waitForFunction(n=>a.doc.repeatUnits.length===n,count,{timeout:4800});await frame();};
  const lookup=async name=>{
    await press('Control+n');await press('Control+Shift+n');
    await dialog.locator('.name-lookup input').first().fill(name);
    await dialog.locator('.lookup-preview img').waitFor({timeout:6300});
    await primary.click();await frame();
  };
  const cn='α-氯-ω-羟基-聚(苯乙烯)-嵌段-聚(甲基丙烯酸甲酯)';
  const en='α-chloro-ω-hydroxy-poly(styrene)-block-poly(methyl methacrylate)';
  let sent=0;
  await context.route('https://pubchem.ncbi.nlm.nih.gov/**',r=>{sent++;return r.abort();});
  await design();
  assert.equal(await dialog.locator('.pc-name span').first().textContent(),cn);
  assert.equal(await dialog.locator('.pc-name span').last().textContent(),en);
  await save('block');await primary.click();await check(2);
  await press('Control+z');await check(0);await press('Control+y');await check(2);
  for(const [lang,n] of [['中文',1],['英文',2]]){
    await press('Control+a');await menu('更多命名方式','生成'+lang+'名称');
    await p.waitForFunction(count=>[...a.doc.texts.values()].filter(x=>x.gen).length===count,n,{timeout:8100});
  }
  await press('Escape');await press('Control+0');
  assert.deepEqual(await names(),[[cn,null],[en,null]]);
  await save('canvas',p);
  const promise=p.waitForEvent('download');await press('Control+s');
  const down=await promise,buffer=await fs.readFile(await down.path());
  if(out)await down.saveAs(path.join(out,'chain-editable.chemdoc'));
  await closeSavedTab();const picker=p.waitForEvent('filechooser');await press('Control+o');
  await (await picker).setFiles({name:'test.chemdoc',mimeType:'application/octet-stream',buffer});
  await check(2);assert.deepEqual(await names(),[[cn,null],[en,null]]);
  await press('Control+k');await p.locator('.nw-list[aria-busy=false]').waitFor();
  assert((await dialog.innerText()).includes(cn));await save('names',dialog);await press('Escape');
  const exchange=await p.evaluate(async()=>{
    const {docToCdxml}=await import('./js/cdxml.js'),{cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const {cdxToCdxml,cdxmlToCdx}=await import('./js/cdx.js'),{polymerPair}=await import('./js/polymer-identify.js');
    const text=docToCdxml(a.doc);
    const rows=[text,cdxToCdxml(cdxmlToCdx(text))].map(str=>{
      const {doc,notes}=cdxmlDrawing(str);return [doc.repeatUnits.length,polymerPair(doc,[...doc.atoms.keys()]),notes];
    });
    a.history.run(()=>{[...a.doc.atoms.values()].find(x=>x.el==='Cl').el='Br';a.doc.touch();});
    return rows;
  });
  assert.deepEqual((await names()).map(r=>r[1]),['changed','changed']);
  await press('Control+z');assert.deepEqual(await names(),[[cn,null],[en,null]]);
  for(const [n,pair] of exchange)assert.deepEqual([n,pair],[2,{zh:cn,en}],JSON.stringify(exchange));
  for(const n of [cn,en]){await lookup(n);await check(2);}
  await press('Control+n');await design();await choose('链结构','alt');await choose('单体 2','MAH');
  await choose('α 端基','R');await choose('ω 端基','R');
  await save('alt');assert.match(await dialog.innerText(),/聚\[苯乙烯-alt-马来酸酐\]/);
  await choose('插入方式','finite');assert(await primary.isDisabled());
  await choose('α 端基','Cl');await choose('ω 端基','Me');await save('finite');
  await primary.click();await check(0);
  assert.equal(await p.evaluate(()=>a.doc.atoms.size),32);
  await press('Control+n');await design();await choose('单体 1','PEO');await choose('单体 2','PPO');
  await dialog.getByText('添加嵌段',{exact:true}).click();await choose('单体 3','PEO');
  await choose('α 端基','Me');await save('triblock');await primary.click();await check(3);
  await lookup('聚苯乙烯');await check(1);
  // The monomer and the two adjacent polymer spellings describe three
  // different drawings. The vinylene polymer keeps the carbonate ring.
  for(const [input,label,atoms,bonds]of [
    ['polyethylene carbonate','聚(碳酸乙烯酯)',8,7],
    ['聚碳酸亚乙烯酯','聚(碳酸亚乙烯酯)',8,8],
    ['聚碳酸亚丙酯','聚(碳酸丙烯酯)',9,8],
    ['聚三亚甲基碳酸酯','聚(碳酸三亚甲酯)',9,8]
  ]){
    await lookup(input);await check(1);
    assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,a.doc.bonds.size]),[atoms,bonds]);
    await press('Control+a');await menu('更多命名方式','生成中文名称');
    await p.waitForFunction(()=>[...a.doc.texts.values()].some(x=>x.gen));
    assert.deepEqual(await names(),[[label,null]]);
  }
  assert.equal(sent,0);
  console.log('Block, alternating and triblock chains. Chinese and English naming, file reopening, CDX/CDXML, undo, changed end group, finite copy. No network.');
},{width:1412,height:894,scale:1.25});
