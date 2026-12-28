const assert=require('node:assert/strict'),probe=require('./browser-local.cjs'),fs=require('node:fs');
probe(async({p,frame})=>{
  await p.evaluate(()=>{
    const d=a.doc;
    const first=io.addMolToDoc(d,io.smilesToMol('COc1ccccc1'),{center:{x:80,y:60}});
    io.addMolToDoc(d,io.smilesToMol('CCCl'),{center:{x:320,y:60}});
    a.editor.fit();a.editor.selectFragment(first.atoms[0]);a.ui.refresh();
    a.queueFileSave=async({data,defaultName})=>{window.file={data,defaultName};return defaultName;};
  });
  const open=()=>p.evaluate(()=>{a.ui.menuActions().find(i=>i.label==='出图区域与批量导出…').run()});
  await open();const body=p.locator('.region-editor');
  await body.getByText('添加当前选区').click();
  await body.locator('input[type=text]').fill('图 1');
  // The caption of a tall structure must stay inside the preview.
  await body.locator('.region-detail .xprev img').evaluate(async img=>{
    await img.decode();
    const parent=img.parentElement,box=parent.getBoundingClientRect(),r=img.getBoundingClientRect();
    if(r.top<box.top||r.bottom>box.bottom||r.left<box.left||r.right>box.right||
       getComputedStyle(img).objectFit!=='contain')throw Error('clipped region preview');
  });
  await body.locator('input[data-number]').fill('8.5');
  await body.getByText('添加当前选区').click();
  await require('./format-check.cjs')(p,body.locator('select').first(),5);
  await body.locator('select').first().selectOption('png');
  await body.locator('input[data-number]').fill('4');
  await p.locator('.dialog .dfoot .primary').click();await frame();
  assert.deepEqual(await p.evaluate(()=>a.doc.regions.map(r=>r.name)),['图 1','Figure 1']);
  await p.evaluate(()=>{
    const d=a.doc,id=d.regions[0].atoms[0],q=d.atoms.get(id);
    const n=d.addAtom(q.x-15,q.y,{el:'Cl'});d.addBond(n.id,id);
    a.editor.clearSelection();a.ui.refresh();
  });
  await open();await p.getByRole('button',{name:'导出 ZIP'}).click();
  await p.waitForFunction(()=>window.file?.data?.length);
  const result=await p.evaluate(async()=>{
    const {resolveRegion,exportRegions}=await import('./js/publication.js');
    const {nativeText}=await import('./js/native-file.js');
    const back=D.fromJSON(JSON.parse(nativeText(a.doc))),r=back.regions[0];
    const blob=await exportRegions(back,['svg','pdf','png','emf','tiff'].map((format,i)=>({...r,format,name:'样本 '+i,width:3.5})));
    return {range:resolveRegion(back,r).atoms.size,initial:r.atoms.length,name:file.defaultName,
      head:Array.from(file.data.slice(0,4)),sample:Array.from(blob)};
  });
  assert.equal(result.range,result.initial+1);
  assert.equal(result.name,'OpenDraw-Figures.zip');
  assert.deepEqual(result.head,[80,75,3,4]);
  if(process.env.REVIEW_ARCHIVE)fs.writeFileSync(process.env.REVIEW_ARCHIVE,Buffer.from(result.sample));
  await p.keyboard.press('Escape');
  await p.evaluate(async()=>{
    const d=a.doc,{pickFormat,paintFormat}=await import('./js/format-brush.js');
    const t1=d.addText(20,70,'A',{size:18,color:'#aabbcc',bold:true});
    const t2=d.addText(20,112,'H2O',{runs:[{from:1,to:2,script:'sub'}]}),old=JSON.stringify(t2.runs);
    paintFormat(d,pickFormat(d,'texts',t1.id),[t2.id]);
    if(t2.text!=='H2O'||old!==JSON.stringify(t2.runs)||t2.size!==18||t2.color!==t1.color)throw Error('format');
    const a1=d.addArrow(10,15,100,15,{kind:'arrow',color:'#cc0000'}),a2=d.addArrow(10,25,100,25,{kind:'equil'});
    paintFormat(d,pickFormat(d,'arrows',a1.id),[a2.id]);
    if(a2.kind!=='equil'||a2.color!==a1.color)throw Error('arrow');
  });
},{width:960,height:600});
