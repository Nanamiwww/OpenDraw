const assert=require('node:assert/strict'),probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const open=()=>p.evaluate(()=>{a.ui.menuActions().find(it=>it.label==='化合物档案…').run()});
  await p.evaluate(()=>{
    io.addMolToDoc(a.doc,io.smilesToMol('CCO'),{});
    a.editor.fit();a.ui.refresh();be.copyText=async t=>{window.clip=t;};
    a.queueFileSave=async f=>{window.save=f;return f.defaultName;};
  });
  const field=k=>p.locator('.notebook [data-field='+k+']'),tab=k=>p.locator('.notebook [data-tab='+k+']').click();
  await open();
  await field('code').fill('1a');await field('batch').fill('B1');await field('appearance').fill('white solid');
  await field('amount').fill('15.6');await field('yield').fill('63');
  await field('notes').fill('hidden lab note');await field('source').fill('private reference');
  await p.locator('.notebook summary').click();await field('procedure').fill('Filtered and dried.');
  await tab('ms');await field('ion').selectOption({index:1});await field('found').fill('47.04912');
  assert.match(await p.locator('.nb-readout').innerText(),/ppm/);
  assert.match(await p.locator('.nb-readout').innerText(),/C₂H₇O⁺/);
  await tab('nmr');await field('frequency').fill('400');await field('solvent').fill('CDCl3');
  await field('proton').fill('7.20 (d, J=8.2Hz, 2H)');
  await p.locator('.notebook summary').click();await field('couplings').fill('7.2 2 8.2x2');
  await p.getByRole('button',{name:'模拟',exact:true}).click();
  assert.equal(await p.locator('.nb-chart [data-peak]').count(),3);
  await tab('ms');await field('ionSource').fill('APCI');
  await tab('optical');await field('phase').fill('film');await field('absorption').fill('400');await field('emission').fill('500');
  assert.match(await p.locator('.nb-readout').textContent(),/5000 cm⁻¹/);
  assert.match(await p.locator('.nb-readout').getAttribute('title'),/5000\.00 cm⁻¹/);
  await p.getByRole('button',{name:'导出全部测试条件'}).click();
  assert.match(await p.evaluate(()=>save.data),/\t100\.0000\t5000\.0\r\n$/);
  await tab('spectrum');
  const files=p.locator('.nb-import input[type=file]');
  await p.locator('.nb-import input[type=text]').first().fill('B1');
  await p.locator('.nb-import input[type=text]').last().fill('toluene');
  await files.setInputFiles({name:'demo.csv',mimeType:'text/csv',buffer:Buffer.from('x,y\n385,0.05\n386,0.99\n387,0.12')});
  await p.locator('.nb-chart svg').waitFor();
  await p.getByText('归一化',{exact:true}).click();
  assert.match(await p.locator('.nb-chart').textContent(),/归一化/);
  const cursor=p.locator('.nb-chart [data-samples]');
  await cursor.click();
  assert.equal(await cursor.evaluate(el=>getComputedStyle(el).outlineStyle),'none');
  await cursor.press('Home');await cursor.press('ArrowRight');
  assert.match(await cursor.getAttribute('aria-valuetext'),/386 nm.+原始强度 0\.99/);
  await cursor.press('ArrowRight');assert.match(await cursor.getAttribute('aria-valuetext'),/387 nm/);
  for(const mode of ['active','none']){
    await p.emulateMedia({forcedColors:mode});await frame();
    assert.deepEqual(await cursor.evaluate(el=>{
      const ring=el.querySelector('[data-focus-ring]');
      return [el===document.activeElement,getComputedStyle(el).outlineStyle,
        getComputedStyle(ring).visibility,ring.getBoundingClientRect().width<24];
    }),[true,'none','visible',true]);
  }
  await cursor.press('Home');assert.match(await cursor.getAttribute('aria-valuetext'),/385 nm/);
  await cursor.press('ArrowRight');
  await p.locator('.nb-pane').getByRole('button',{name:'导出 SVG',exact:true}).click();
  assert.doesNotMatch(await p.evaluate(()=>save.data),/data-samples|data-focus-ring|原始强度|tabindex|crosshair/);
  await p.getByRole('button',{name:'导出原始数据'}).click();
  assert.match(await p.evaluate(()=>save.data),/386\t0\.99/);
  assert.equal(await p.evaluate(async()=>(await import('./js/uv-file.js')).parseOptical(save.data).traces[0].kind),'abs');
  assert.deepEqual(await p.evaluate(async()=>(await import('./js/research-values.js')).readXY(save.data)),
    [385,.05,386,.99,387,.12]);
  await files.setInputFiles({name:'roundtrip.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from(await p.evaluate(()=>save.data))});
  await p.locator('.nb-note').filter({hasText:'该条件下已有相同的光谱'}).waitFor();
  assert.equal(await p.locator('.nb-spectra label').count(),1);
  const pair=p.getByRole('button',{name:'用峰位新增测试条件'});
  assert(await pair.isDisabled());
  await p.locator('.nb-import select').selectOption('em');
  await files.setInputFiles({name:'em.tsv',mimeType:'text/tab-separated-values',buffer:Buffer.from('\ufeffλ\tI\n460\t0\n470\t1\n480\t0','utf16le')});
  await p.getByText(/FWHM 10 nm/).first().waitFor();
  assert(await pair.isEnabled());
  await cursor.press('ArrowDown');
  assert.match(await cursor.getAttribute('aria-valuetext'),/em.tsv.+460 nm/);
  await cursor.press('End');
  assert.match(await cursor.getAttribute('aria-valuetext'),/480 nm/);
  await cursor.press('ArrowUp');assert.match(await cursor.getAttribute('aria-valuetext'),/demo.csv.+387 nm/);
  await p.getByRole('button',{name:'导出峰表'}).click();await frame();
  assert.match(await p.evaluate(()=>save.data),/B1\ttoluene\tem.tsv\t470\t1\t10/);
  await p.getByRole('button',{name:'导出 ZIP',exact:true}).click();await frame();
  assert.equal(await p.evaluate(()=>save.defaultName),'OpenDraw-spectra.zip');
  const exported=await p.evaluate(async()=>{
    const {readXY}=await import('./js/research-values.js');
    const v=new DataView(save.data.buffer,save.data.byteOffset,save.data.byteLength),u=new TextDecoder();
    const files={};let i=0;
    while(v.getUint32(i,true)===0x04034b50){
      const len=v.getUint32(i+18,true),start=i+30+v.getUint16(i+26,true);
      const name=u.decode(save.data.slice(i+30,start)),data=u.decode(save.data.slice(start,start+len));
      if(name.endsWith('-abs.tsv')||name.endsWith('-em.tsv')){
        const kind=(await import('./js/uv-file.js')).parseOptical(data).traces[0].kind;
        if(!name.endsWith('-'+kind+'.tsv'))throw Error('Export changed the signal type: '+name);
      }
      files[name]=name==='OpenDraw-peaks.tsv'?data:readXY(data);
      i=start+len;
    }
    return files;
  });
  assert.deepEqual(exported['01-1a-abs.tsv'],[385,.05,386,.99,387,.12]);
  assert.deepEqual(exported['02-1a-em.tsv'],[460,0,470,1,480,0]);
  assert.match(exported['OpenDraw-peaks.tsv'],/01-1a-abs.tsv\t1a\tabs\tB1\ttoluene\tdemo.csv/);
  assert.doesNotMatch(JSON.stringify(exported),/hidden lab note|private reference|Filtered and dried/);
  await pair.click();assert.equal(await field('emission').inputValue(),'470');assert.equal(await field('absorption').inputValue(),'386');
  assert.equal(await field('source').inputValue(),'demo.csv + em.tsv');
  assert(await p.evaluate(()=>!a.doc.notebook.length));
  await tab('batch');await p.locator('.notebook .nb-pane').getByText('新增',{exact:true}).click();
  await field('batch').fill('B2');await field('amount').fill('30');
  await p.getByRole('button',{name:'导出全部批次'}).click();
  const rows=(await p.evaluate(()=>save.data)).trimEnd().split('\r\n').map(l=>l.split('\t'));
  assert.equal(rows.length,3);
  assert.deepEqual(rows[0].slice(-4),['计算值 m/z','Δ (ppm)','氢谱积分','结构中的 ¹H 数']);
  assert.deepEqual(rows[1].slice(-2),['2','6']);
  assert.match(rows[1].at(-4),/^47\.0491\d\d$/);
  assert.match(rows[1].at(-3),/^-?\d+\.\d\d$/);
  assert.deepEqual(rows[2].slice(-4),['','','','6']);
  assert(await p.evaluate(()=>{const el=document.querySelector('.notebook');return el.scrollWidth<=el.clientWidth+1;}));
  await p.locator('.dialog .dfoot .primary').click();await frame();
  assert.deepEqual(await p.evaluate(()=>a.doc.notebook[0].batches.map(b=>b.batch)),['B1','B2']);
  await p.evaluate(()=>a.saveAs());
  assert.equal(await p.evaluate(()=>JSON.parse(save.data).drawing.notebook[0].spectra.length),2);
  assert.deepEqual(await p.evaluate(()=>a.doc.notebook[0].optical.map(o=>o.emission)),['500','470']);
  assert(await p.evaluate(()=>!JSON.stringify(a.doc.extract({atoms:[...a.doc.atoms.keys()]})).includes('white solid')));
  await p.evaluate(()=>{a.history.run(()=>{a.doc.atoms.values().next().value.iso=13;a.doc.touch();});});
  await open();await p.getByText(/关联结构已改变/).waitFor();
  assert.equal(await p.locator('.notebook [data-tab=si]').count(),0);
  await p.keyboard.press('Escape');await p.evaluate(()=>a.history.undo());await open();
  assert.equal(await p.locator('.notebook [data-tab=si]').count(),0);
  assert.equal(await field('appearance').inputValue(),'white solid');
  assert.equal(await field('procedure').inputValue(),'Filtered and dried.');
  await tab('ms');assert.equal(await field('ionSource').inputValue(),'APCI');
  await p.keyboard.press('Escape');
  await p.evaluate(()=>{a.editor.selectAll(true);a.ui.seriesCommands()[4].run();});
  await p.locator('.code-tools input[type=text]').fill('A01');
  await p.locator('.dialog .dfoot .primary').click();await frame();
  assert.equal(await p.evaluate(()=>a.doc.notebook[0].code),'A01');
  assert.equal(await p.evaluate(()=>[...a.doc.texts.values()][0].text),'A01');
  await p.evaluate(async()=>{
    const {newRecord}=await import('./js/compound-records.js');
    a.history.run(()=>{
      const d=a.doc;
      const old=d.notebook[0];
      // This record intentionally has no batches or optical measurements.
      old.batches=[];old.optical=[];
      for(const id of old.ids)d.removeAtom(id);
      const next=io.addMolToDoc(d,io.smilesToMol('CCO'),{x:200,y:100}).atoms;
      const other=io.addMolToDoc(d,io.smilesToMol('CC'),{x:450,y:100}).atoms;
      d.notebook.push(newRecord(d,other,'Existing'));
      window.target=[...next].sort((a,b)=>a-b);
      d.touch();
    });
    a.editor.clearSelection();a.ui.refresh();
  });
  const orphan=async()=>{
    await open();
    const choose=p.locator('.nb-head select');
    const value=await choose.locator('option').filter({hasText:'未关联'}).getAttribute('value');
    await choose.selectOption(value);
    await p.getByRole('button',{name:'导出原始记录'}).click();
    assert.deepEqual(await p.evaluate(()=>JSON.parse(save.data)),await p.evaluate(()=>a.doc.notebook[0]));
    const select=p.getByRole('combobox',{name:'选择重绘后的结构'});
    const attach=p.getByRole('button',{name:'已核对，重新关联'});
    assert.equal(await select.locator('option').count(),2);
    assert(await attach.isDisabled());await select.selectOption({index:1});
    await p.locator('.nb-summary svg').waitFor();await attach.click();
    assert.equal(await field('code').inputValue(),'A01');
    assert(!await p.evaluate(()=>a.doc.notebook[0].ids.every(id=>target.includes(id))));
  };
  await orphan();
  await p.locator('.dialog .dfoot .primary').click();await frame();
  assert(await p.evaluate(()=>{
    const r=a.doc.notebook.find(o=>o.code==='A01');
    return r.caption===0&&r.ids.join()===target.join()&&r.spectra.length===2&&!r.batches.length&&!r.optical.length&&a.doc.notebook.length===2;
  }));
  await p.evaluate(()=>a.history.undo());
  assert(await p.evaluate(()=>a.doc.notebook[0].caption>0));
  await orphan();
  await p.locator('.dfoot button:not(.primary)').first().click();
  await p.getByRole('button',{name:'放弃修改并关闭'}).click();
  assert(await p.evaluate(()=>a.doc.notebook[0].caption>0));
},{width:960,height:600});
