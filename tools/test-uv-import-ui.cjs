const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const output=process.env.OD_GUIDE_PROOF,publicData=process.env.OPENDRAW_TEST_UV;
const file=(name,raw)=>({name,mimeType:'text/plain',buffer:Buffer.from(raw)});
const g=(x,c,k)=>Math.exp(-Math.pow((x-c)/k,2)).toPrecision(7);
const mix=file('anisole.csv','Wavelength (nm),Absorbance,Emission\n'+Array.from({length:221},(_,j)=>{
  const x=300+j*2;return [x,g(x,380,26),g(x,520,44)].join(',');
}).join('\n'));
const em=file('fluor.txt','Operator: private-test\nModel: F-7100 FL Spectrophotometer\nMeasurement type: Wavelength scan\nScan mode: Emission\nEM Start WL: 380 nm\nEM End WL: 780 nm\nData points\nWavelength (nm)\tIntensity\n'+Array.from({length:201},(_,j)=>{
  const x=380+j*2;return x+'\t'+g(x,488,42);
}).join('\n'));
const jdx=file('sample.dx','##TITLE=private-test\n##JCAMP-DX=5.01\n##DATA TYPE=UV/VIS\n##XUNITS=nm\n##YUNITS=ABSORBANCE\n##XFACTOR=1\n##YFACTOR=0.01\n##NPOINTS=5\n##FIRSTX=360\n##LASTX=400\n##XYDATA=(X++(Y..Y))\n360 0 27 100 33 0\n##END=');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(()=>{
    for(const [i,s] of ['COc1ccccc1','COc1ccc(C#N)cc1'].entries())
      io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:i*210,y:0}});
    a.editor.fit();a.editor.requestRender();a.ui.refresh();
  });
  const box=p.locator('.notebook'),dialog=p.locator('.dialog:has(.notebook)'),note=box.locator('.nb-note');
  const take=box.locator('.nb-import input[type=file]'),review=box.locator('.uv-review'),rows=review.locator('tbody tr');
  const tab=key=>box.locator('[data-tab='+key+']').click();
  const btn=name=>box.getByRole('button',{name,exact:true});
  const open=async()=>{
    await p.locator('#menubar button').getByText('分析',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
    await tab('spectrum');
  };
  const download=async(label,name)=>{
    const receiving=p.waitForEvent('download');
    await btn(label).click();
    const f=await receiving;if(output)await f.saveAs(path.join(output,'uv-'+name));
    return fs.readFile(await f.path());
  };
  const snap=async name=>{if(output)await dialog.screenshot({path:path.join(output,'uv-'+name+'.png'),scale:'css'});};
  const files=box.locator('.nb-spectra label');
  const apply=dialog.locator('.dfoot .primary');
  const press=async key=>{await p.keyboard.press(key);await frame();};
  await open();await box.locator('[data-field=code]').fill('C2');
  await box.locator('.nb-import input[type=text]').first().fill('B01');
  await box.locator('.nb-import input[type=text]').last().fill('THF');
  await take.setInputFiles(['simulated-abs.tsv','simulated-em.tsv'].map(f=>path.resolve(__dirname,'../examples',f)));
  await review.waitFor();
  assert.deepEqual(await rows.locator('td:nth-child(3) select').evaluateAll(els=>els.map(e=>e.value)),['abs','em']);
  await btn('返回').click();
  assert.equal(await files.count(),0);
  for(const [name,raw] of [
    ['error.csv','time,I\n1,7\n2,4'],
    ['channel.txt','# Channel   Fluorescence\n410 1\n490 2\n570 1'],
    ['bin.txt','# TimeBin    PL\n410 1\n490 2\n570 1'],
    ['shift.tsv','# Shift / ppm Intensity\n1 0\n2 2\n3 0'],
    ['retention.csv','# Retention time (min),Absorbance\n5,0\n10,2\n15,0']
  ]){
    await take.setInputFiles([mix,file(name,raw)]);
    await note.filter({hasText:name}).waitFor();
    assert.equal(await files.count(),0);
    assert(!await review.isVisible());
  }
  await box.locator('.nb-import select').selectOption('em');
  for(const [signal,kind] of [['Normalized Absorbance','abs'],['OD (a.u.)','abs'],['透過率','other'],['Irradiance','other'],
    ['Fluorescence Lifetime (ns)','other'],['荧光量子产率','other'],['PL Exc.','other'],['Fluorescence Anisotropy','other']]){
    await take.setInputFiles(file('sample-em.tsv','# Wavelength (nm)\t'+signal+'\n400,0\n500,1\n600,0'));
    await review.waitFor();assert.equal(await rows.count(),1);
    const type=rows.locator('td:nth-child(3) select');
    if(signal==='OD (a.u.)'){
      assert.equal(await type.inputValue(),'');
      assert(await btn('添加到档案').isDisabled());
      await type.selectOption(kind);
    }
    assert.equal(await type.inputValue(),kind);
    await btn('返回').click();assert.equal(await files.count(),0);
  }
  await box.locator('.nb-import select').selectOption('abs');
  console.log('Eight conflicting single-file signals opened for review before adding a trace.');
  const settings=file('settings.csv','# Integration time (ms): 50\n# λex = 350 nm\n# Wavelength (nm),Emission\n390,0\n395,1\n400,0');
  await take.setInputFiles([mix,settings]);await review.waitFor();
  assert.deepEqual(await rows.locator('td:nth-child(3) select').evaluateAll(els=>els.map(e=>e.value)),['abs','em','em']);
  await btn('返回').click();assert.equal(await files.count(),0);
  console.log('Rejected time and shift columns without partial import. Accepted instrument settings.');
  await take.setInputFiles([mix,jdx,em]);await review.waitFor();
  assert.equal(await rows.count(),4);
  assert.ok(await apply.isDisabled());
  assert.equal(await rows.locator('.uv-target svg').count(),4);
  assert.deepEqual(await rows.locator('td:nth-child(3) select').evaluateAll(els=>els.map(e=>e.value)),['abs','em','abs','em']);
  const toggle=review.locator('.wf-tools input');
  await toggle.uncheck();assert.ok(await btn('添加到档案').isDisabled());await toggle.check();
  await btn('返回').click();assert.equal(await files.count(),0);
  await take.setInputFiles([mix,jdx,em]);await review.waitFor();
  for(const j of [2,3])await rows.nth(j).locator('.uv-bind select').selectOption('1');
  await frame();await snap('channels');
  await btn('添加到档案').click();await box.locator('.nb-chart svg').waitFor();
  assert.equal(await files.count(),4);
  assert.match(await files.nth(2).innerText(),/C3/);
  assert.match(await files.nth(1).innerText(),/#2.*520 nm/s);
  const first=files.nth(0).locator('input'),second=files.nth(1).locator('input');
  await snap('spectra');
  const text=(await download('导出峰表','table.tsv')).toString('utf8');
  assert.match(text,/Source SHA-256\tFormat\tChannel/);assert.match(text,/X \/ Y\t2/);assert.doesNotMatch(text,/private-test/);
  const svg=(await download('导出 SVG','overlay.svg')).toString('utf8');assert.match(svg,/<svg/);assert.doesNotMatch(svg,/private-test/);
  const archive=await download('导出 ZIP','spectra.zip');
  assert.equal(archive.readUInt32LE(),0x04034b50);assert.match(archive.toString('utf8'),/OpenDraw-peaks\.tsv/);
  await take.setInputFiles([em,mix]);await review.waitFor();await btn('添加到档案').click();
  await note.filter({hasText:'该条件下已有相同的光谱'}).waitFor();
  await btn('返回').click();assert.equal(await files.count(),4);
  await btn('用峰位新增测试条件').click();
  assert.equal(await box.locator('[data-field=emission]').inputValue(),'520');
  assert.equal(await box.locator('[data-field=absorption]').inputValue(),'380');
  assert.match(await box.locator('.nb-readout').textContent(),/cm⁻¹/);
  await tab('spectrum');await first.uncheck();assert.ok(await second.isChecked());
  await btn('发射与色坐标').click();
  assert.equal(await box.locator('[data-param=unit]').inputValue(),'');
  await box.locator('[data-param=unit]').selectOption('energy');
  await btn('计算').click();await box.locator('.op-chart svg').waitFor();
  assert.equal(await box.locator('.op-stats dd').first().innerText(),'520');
  await apply.click();await frame();assert.equal(await p.evaluate(()=>a.doc.notebook.length),2);
  await press('Control+z');assert.equal(await p.evaluate(()=>a.doc.notebook.length),0);
  await press('Control+y');assert.equal(await p.evaluate(()=>a.doc.notebook.length),2);
  const pending=p.waitForEvent('download');await press('Control+s');const d=await pending;
  const saved=await fs.readFile(await d.path(),'utf8');
  if(output)await d.saveAs(path.join(output,'uv-pair.chemdoc'));
  assert.doesNotMatch(saved,/private-test|Operator:/);assert.ok(saved.includes('spectralChannels'));
  assert.ok(await p.evaluate(s=>a.loadFileData({Name:'uv-test.chemdoc',Text:s}),saved));await frame();
  const named=await p.evaluate(()=>a.doc.notebook.map(r=>[r.code,r.spectra.map(s=>[s.format,s.channel,s.kind]),r.optical.map(o=>o.source)]));
  assert.deepEqual(named,[['C2',[['X / Y',1,'abs'],['X / Y',2,'em']],['anisole.csv #1 + anisole.csv #2']],
    ['C3',[['JCAMP-DX',1,'abs'],['Hitachi FL',1,'em']],[]]]);
  await open();await box.locator('.nb-head select').selectOption('1');await box.locator('.nb-chart svg').waitFor();
  assert.ok(await btn('用峰位新增测试条件').isEnabled());
  if(publicData){
    const real=['jasco-v730.csv','f7000-06.txt','Crspectra.jdx','emmission.jdx','uv.txt'];
    await take.setInputFiles(real.map(f=>path.join(publicData,f)));await review.waitFor();
    assert.equal(await rows.count(),14);await btn('添加到档案').click();await frame();
    assert.equal(await files.count(),18);await apply.click();await frame();
    const actual=await p.evaluate(()=>a.doc.notebook[1].spectra.slice(2).map(s=>[s.name,s.channel,s.xy.length/2]));
    assert.deepEqual(actual,[['jasco-v730.csv',1,1001],['f7000-06.txt',1,191],...[381,381,651,451,651,252,381,321,342,651].map((n,i)=>['Crspectra.jdx',i+1,n]),['emmission.jdx',1,801],['uv.txt',1,551]]);
    const nextFile=p.waitForEvent('download');await press('Control+s');
    const next=await fs.readFile(await (await nextFile).path(),'utf8');
    const ref=JSON.parse(await fs.readFile(path.join(publicData,'reference.json'),'utf8'));
    assert.ok(await p.evaluate(s=>a.loadFileData({Name:'readback.chemdoc',Text:s}),next));await frame();
    const recovered=await p.evaluate(()=>a.doc.notebook[1].spectra.slice(2));
    let n=0,max=0;
    for(const {name,channel,xy} of recovered){
      const truth=ref[name][channel-1];assert.equal(truth.length,xy.length);
      for(const [i,x] of xy.entries())max=Math.max(max,Math.abs(x-truth[i]));
      n+=xy.length/2;
    }
    assert.equal(recovered.length,14);assert.ok(max<1e-8);
    console.log('Real file browser path: 5 instrument files, 14 traces saved, reopened and compared with references.',{n,max});
  }
  console.log('Menu, mixed-channel assignment, cancellation, duplicate rollback, overlap, peak and raw exports, CIE, Stokes, undo, redo and save/reopen passed.');
},{secure:true,width:1366,height:864});
