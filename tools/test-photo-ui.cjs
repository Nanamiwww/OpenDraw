const assert=require('node:assert/strict'),path=require('node:path'),probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  await p.evaluate(()=>{
    io.addMolToDoc(a.doc,io.smilesToMol('COc1ccc(C=O)cc1'));
    a.editor.fit();a.ui.refresh();a.queueFileSave=async req=>{window.last=req;return req.defaultName;};
  });
  await p.getByText('分析',{exact:true}).first().click();await p.getByText('化合物档案…',{exact:true}).click();
  const b=p.locator('.notebook'),pick=b.locator('.op-method'),plot=b.locator('.op-chart svg');
  const tab=key=>b.locator('[data-tab='+key+']').click(),button=name=>b.getByRole('button',{name,exact:true});
  const field=k=>b.locator('[data-param="'+k+'"]'),wait=async()=>{await plot.waitFor();await frame();};
  const shot=async tag=>{if(process.env.QA_DIR)await p.locator('.dialog:has(.notebook)').screenshot({path:path.join(process.env.QA_DIR,'photo-'+tag+'.png'),scale:'css'});};
  await tab('optical');
  for(const key of ['em','decay','sv','qy']){
    await pick.selectOption(key);await button('示例').click();await wait();
    assert.equal(await button('新增测试条件').count(),0);
    await shot(key);
    if(key==='em'){
      const dd=b.locator('.op-stats dd'),td=b.locator('.op-table td');
      assert.deepEqual(await dd.allTextContents(),['526','86.9','0.267, 0.552']);
      assert(Math.abs(Number(await dd.nth(1).getAttribute('title'))-86.881)<.0006);
      assert(Math.abs(Number(await td.nth(0).getAttribute('title'))-530.68)<.005);
      assert(Math.abs(Number(await td.nth(1).getAttribute('title'))-97.2562)<.00006);
      assert.deepEqual(await b.locator('.op-table td').allTextContents(),['530.7','97.3','380 – 780']);
      await b.locator('.op-views [data-view="xy"]').click();await frame();await shot('cie');
      await button('导出 SVG…').click();
      const color=await p.evaluate(async()=>{
        const svg=last.data;
        const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
        if(doc.querySelector('parsererror'))throw Error(doc.querySelector('parsererror').textContent);
        if(!doc.querySelector('[data-chromaticity]'))throw Error('Missing marker');
        const c=document.createElement('canvas');c.width=444;c.height=456;
        const img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
        try{img.src=url;await img.decode();c.getContext('2d').drawImage(img,0,0);}
        finally{URL.revokeObjectURL(url);}
        return [[.3,.6],[.15,.06],[.64,.33],[.7,.785]].map(([x,y])=>
          [...c.getContext('2d').getImageData(Math.round(65+x*420),Math.round(408-y*420),1,1).data]);
      });
      assert(color[0][1]>color[0][0]+90&&color[1][2]>color[1][1]+90&&color[2][0]>color[2][1]+90,JSON.stringify(color));
      assert.deepEqual(color[3],[255,255,255,255]);
      await b.locator('.op-views [data-view="em"]').click();assert.equal(await plot.locator('image').count(),0);
      await b.locator('.op-views [data-view="both"]').click();
    }
    await button('导出 TSV…').click();
    assert(await p.evaluate(()=>last.data.includes('示例数据')&&last.data.length>60));
    await button('导出 SVG…').click();
    assert(await p.evaluate(()=>{
      const doc=new DOMParser().parseFromString(last.data,'image/svg+xml');
      for(const e of doc.querySelectorAll('image'))e.remove();
      return !doc.querySelector('parsererror')&&doc.documentElement.hasAttribute('viewBox')&&
        !/NaN|Infinity/.test(new XMLSerializer().serializeToString(doc));
    }));
    assert(await b.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await button('清空').click();assert.equal(await plot.count(),0);
  }
  await pick.selectOption('em');
  // Interpolated bounds must not masquerade as measured wavelengths.
  for(const data of ['520 0\n522 10\n524 0','524 0\n522 10\n520 0']){
    await field('input').fill(data);
    assert.equal(await field('unit').inputValue(),'');
    await field('unit').selectOption('energy');
    await field('from').fill('520.1234');await field('to').fill('523.81');
    await button('计算').click();await wait();
    assert.deepEqual((await b.locator('.op-stats dd').allTextContents()).slice(0,2),['522','2.0']);
    assert.equal(await b.locator('.op-table td').first().textContent(),'522.0');
    await button('导出 TSV…').click();
    assert(await p.evaluate(()=>last.data.includes('520.1234')&&last.data.includes('523.81')));
  }
  await field('input').fill('520 0\n522 10\n524 10\n526 0');
  await field('unit').selectOption('energy');
  await field('from').fill('520.007');await field('to').fill('525.98');
  await button('计算').click();await wait();
  assert.deepEqual((await b.locator('.op-stats dd').allTextContents()).slice(0,2),['—','—']);
  assert.equal(await b.locator('.op-table td').first().textContent(),'523.0');
  for(const name of ['from','to','input'])await field(name).fill('');
  const rejectUnits=async(label)=>{
    await button('计算').click();await b.locator('.op-problem').waitFor();
    assert.match(await b.locator('.op-problem').innerText(),label);
    assert.equal(await plot.count(),0);assert.equal(await b.locator('.op-actions').count(),0);
    assert.equal(await button('新增测试条件').count(),0);
  };
  await field('input').fill('# 通道   荧光强度\n410 1\n490 2\n570 1');
  await rejectUnits(/波长/);
  const absorbance='# Wavelength (nm),Normalized Absorbance\n400,0\n500,1\n600,0';
  await field('input').fill(absorbance);
  await rejectUnits(/发射光谱/);
  for(const y of ['Fluorescence Lifetime (ns)','荧光各向异性','Fluorescence Quantum Yield (%)','PL Exc.']){
    const trace=Array.from({length:91},(_,i)=>[430+i*2,1+100*Math.exp(-(((i-40)/18)**2))].join(','));
    await field('input').fill(['Wavelength (nm),'+y,...trace].join('\n'));
    await rejectUnits(/发射光谱/);
  }
  console.log('Four non-intensity channels withheld peaks, CIE, output and record actions.');
  for(const note of ['# Y: Fluorescence Anisotropy','# Y轴：荧光量子产率 (%)','# 荧光寿命','Y Label: Fluorescence Lifetime\nData points']){
    await field('input').fill(note+'\nWavelength_nm,Y\n495,0.1\n500,0.2\n505,0.1');
    await rejectUnits(/发射光谱/);
  }
  for(const h of ['# Y1: Fluorescence Anisotropy','# 仪器信号：荧光各向异性','Y1,Absorbance','Y1,Fluorescence Anisotropy']){
    await field('input').fill(h+'\nWavelength_nm,Y\n400,0\n500,1\n600,0');
    await rejectUnits(/发射光谱/);
  }
  await field('input').fill('# Spectrum Type: Emission\n# Y units: RFU\nWavelength_nm,Y\n400,0\n500,1\n600,0');
  await button('计算').click();await b.locator('.op-problem').waitFor();
  assert.equal(await plot.count(),0);
  await field('unit').selectOption('energy');
  await button('计算').click();await wait();
  assert.equal(await b.locator('.op-stats').count(),1);
  await field('input').fill('X (nM),Intensity\n400,0\n500,1\n600,0');
  await rejectUnits(/波长/);
  const emission='Wavelength (nm),Emission\n400,0\n500,1\n600,0';
  await field('input').fill(emission);await field('unit').selectOption('energy');await button('计算').click();await wait();
  await b.locator('[data-import="input"]').setInputFiles({name:'abs.csv',mimeType:'text/csv',buffer:Buffer.from(absorbance)});
  await b.locator('.op-problem').filter({hasText:'发射光谱'}).waitFor();
  assert.equal(await field('input').inputValue(),emission);assert.equal(await plot.count(),0);
  assert.equal(await b.locator('.op-actions').count(),0);
  await field('input').fill('');
  await pick.selectOption('decay');
  const ps='# Time(ps),Counts\n'+Array.from({length:41},(_,i)=>[5*i,1+1000*Math.exp(-5*i/40)].join(',')).join('\n');
  await b.locator('[data-import="input"]').setInputFiles({name:'ps.csv',mimeType:'text/csv',buffer:Buffer.from(ps)});
  await p.waitForFunction(()=>document.querySelector('[data-param="input"]').value.startsWith('# Time(ps)'));
  await rejectUnits(/表头中的单位是 ps，已选择 ns/);
  await field('input').fill(ps.replace('Time(ps),Counts','Time\t(ps) Counts'));
  await rejectUnits(/表头中的单位是 ps，已选择 ns/);
  await field('unit').selectOption('ps');await button('计算').click();await wait();
  assert.match(await b.locator('.op-stats').innerText(),/40/);
  await field('input').fill(ps.replace('Counts','IRF'));
  await rejectUnits(/IRF .*≠ I\(t\)/);
  await field('input').fill(ps);
  await field('unit').selectOption('ns');await rejectUnits(/表头中的单位是 ps，已选择 ns/);
  await field('input').fill('');
  await pick.selectOption('sv');
  await field('input').fill('# 横轴：浓度（nM）\nC,I\n0,120\n1,60\n2,40\n3,30');
  await rejectUnits(/表头中的单位是 nM，已选择 mM/);
  await field('unit').selectOption('nM');await button('计算').click();await wait();
  assert.equal(await b.locator('.op-stats dt sub').first().innerText(),'SV');
  assert.equal(await b.locator('.op-table th sub').first().innerText(),'q');
  assert.equal(await b.locator('.op-stats dd').first().textContent(),'1 × 10⁹');
  await shot('sv-nM');
  await button('导出 TSV…').click();
  assert(await p.evaluate(()=>last.data.includes('nM')&&last.data.split(/\r?\n/).some(line=>line.startsWith('KSV')&&Math.abs(Number(line.split('\t')[1])-1e9)<1e-5)));
  await field('unit').selectOption('mM');await rejectUnits(/表头中的单位是 nM，已选择 mM/);
  console.log('Live results: four split signal declarations and the nM versus mM mismatch cannot publish stale results.');
  const dilution='\n0,120\n1,60\n2,40\n3,30';
  for(const caption of ['猝灭剂浓度（nM）','Quencher concentration [Q] (nM)','猝灭剂浓度 (nM):','猝灭剂浓度【nM】']){
    await field('input').fill('# '+caption+'\nC,I'+dilution);
    await rejectUnits(/表头中的单位是 nM，已选择 mM/);
  }
  await field('input').fill('C (mM),IRF'+dilution);
  await rejectUnits(/IRF .*≠ 强度/);
  await field('input').fill('C (mM),τ (ns)'+dilution);
  await rejectUnits(/τ .*≠ 强度/);
  await field('signal').selectOption('τ');await button('计算').click();await wait();
  assert.equal(await b.locator('.op-stats').count(),1);
  await field('input').fill('# Y1: Intensity\nC (mM),Y'+dilution);
  await rejectUnits(/Intensity .*≠ 寿命/);
  await field('signal').selectOption('I');await button('计算').click();await wait();
  assert.equal(await b.locator('.op-stats').count(),1);
  console.log('Concentration, wavelength and detector metadata guard all result actions until corrected.');
  await field('input').fill('# [Q] (µM),I\n0,120\n1,60\n2,40\n3,30');
  await rejectUnits(/表头中的单位是 µM，已选择 mM/);
  await field('input').fill('# [Q]\t(µM) I\n0,120\n1,60\n2,40\n3,30');
  await rejectUnits(/表头中的单位是 µM，已选择 mM/);
  await field('unit').selectOption('µM');await button('计算').click();await wait();
  await button('导出 TSV…').click();
  assert(await p.evaluate(()=>last.data.includes('1000000')&&last.data.includes('µM')));
  await field('unit').selectOption('mM');await rejectUnits(/表头中的单位是 µM，已选择 mM/);
  await field('input').fill('');
  console.log('Rejected channel, ps/ns and µM/mM conflicts without stale chart, copy or archive actions.');
  await pick.selectOption('decay');
  const rows=Array.from({length:180},(_,i)=>[i/50,8.9+79.7*Math.exp(-i/31)]);
  const file={name:'artificial.csv',mimeType:'text/csv',buffer:Buffer.from('Time (ns),Intensity\n'+rows.map(a=>a.join(',')).join('\n'))};
  await b.locator('[data-import="input"]').setInputFiles(file);
  await p.waitForFunction(()=>document.querySelector('[data-param="input"]').value.length>300);
  await field('order').selectOption('1');await button('计算').click();await wait();
  assert.match(await b.locator('.op-stats').innerText(),/0\.62/);
  await field('unit').selectOption('ms');assert.equal(await plot.count(),0);
  await button('计算').click();await b.locator('.op-problem').waitFor();
  await field('unit').selectOption('ns');await button('计算').click();await wait();
  await button('新增测试条件').click();assert.equal(await b.locator('[data-field="lifetime"]').inputValue(),'0.62');
  await tab('spectrum');await b.locator('.nb-import select').selectOption('em');
  await b.locator('.nb-import input[type=file]').setInputFiles({name:'signal.txt',mimeType:'text/plain',buffer:Buffer.from(
    'Spectrometer settings\nData points\nWavelength (nm)\tIntensity\n380\t0\n490\t8\n560\t2\n650\t0')});
  await button('发射与色坐标').click();
  assert.equal(await field('unit').inputValue(),'');
  await field('unit').selectOption('energy');await button('计算').click();await wait();await button('新增测试条件').click();
  assert.equal(await b.locator('[data-field="emission"]').inputValue(),'490');
  const absorption=b.locator('[data-field="absorption"]');
  await absorption.fill('440.1');assert.match(await b.locator('.nb-readout').innerText(),/Δλ = 50 nm/);
  await absorption.fill('490.001');assert.match(await b.locator('.nb-readout').innerText(),/Δλ > −1 nm\s+Δν̃ > −1 cm⁻¹/);
  await absorption.fill('440.1');
  await pick.selectOption('sv');await field('input').fill('0 100\n0.1 80\n0.4 50');await button('计算').click();await wait();
  assert.match(await b.locator('.op-stats').innerText(),/2500/);
  await button('新增测试条件').click();
  await pick.selectOption('qy');await field('input').fill('.05 450');await field('ref').fill('.05 500');
  await field('standard').fill('50');await field('free').check();await button('计算').click();
  assert.match(await b.locator('.op-problem').innerText(),/三个点/);
  await field('free').uncheck();
  for(const side of ['input','ref']){
    const prev=await field(side).inputValue();
    await field(side).fill('A,IRF\n'+prev);
    await rejectUnits(/IRF .*≠ ∫ I dλ/);
    await field(side).fill(prev);
  }
  console.log('Role checks: IRF in the sample, standard or quenching columns cannot produce an archive action.');
  await button('计算').click();await wait();
  assert.match(await b.locator('.op-stats').innerText(),/45/);
  await button('新增测试条件').click();await p.locator('.dialog .dfoot .primary').click();await frame();
  const result=await p.evaluate(()=>{
    const out=a.doc.toJSON(),d=D.fromJSON(out);
    return d.notebook[0];
  });
  assert.equal(result.optical.length,4);
  assert.match(result.optical[0].source,/τI/);assert.match(result.optical[1].source,/CIE xy 0\.\d{3}, 0\.\d{3}, FWHM \d+ nm/);
  assert.equal(result.optical[1].absorption,'440.1');
  assert.match(result.optical[2].source,/2500/);assert.equal(result.optical[3].quantum,'45');
  assert.equal(result.spectra.length,1);
  assert(!JSON.stringify(result).includes('artificial.csv'));
  console.log('Photophysics examples, TSV and SVG, units, import, fit, optical records and native round trip passed');

  // Replace examples in place so the source caption, exports and permission
  // to add a measurement must all agree. Use only the isolated save bridge.
  await p.locator('#menubar button').getByText('分析',{exact:true}).click();
  await p.locator('#popups .mi-label').getByText('光物理分析…',{exact:true}).click();
  const demo=async method=>{await pick.selectOption(method);await button('示例').click();await wait();};
  const banner=b.locator('.op-example'),archive=button('新增测试条件');
  const csv=async text=>b.locator('[data-import=input]').setInputFiles({name:'new.csv',mimeType:'text/csv',buffer:Buffer.from(text)});
  const checkSource=async (example,basis='')=>{
    await button('计算').click();await wait();await button('导出 TSV…').click();
    const tsv=await p.evaluate(()=>last.data),caption=example?'示例数据':'输入数据';
    assert.equal((await banner.count())>0,example);
    assert((await b.locator('.op-origin').innerText()).startsWith(caption));
    assert(tsv.split('\n')[0].includes(caption));
    if(basis)assert(tsv.includes('Basis selection\t'+basis));
    assert.equal(await archive.count(),example?0:1);
    await button('导出 SVG…').click();
    assert(await p.evaluate(t=>new DOMParser().parseFromString(last.data,'image/svg+xml').querySelector('desc')?.textContent.includes(t),caption));
  };
  await demo('em');
  await field('unit').selectOption('photon');await checkSource(true,'manual');
  await field('input').press('Control+End');await field('input').press('Space');
  await checkSource(true,'manual');
  const photons='Wavelength (nm),Emission (photons/s/nm)\n400,0\n500,1\n600,0';
  await field('input').press('Control+a');await p.keyboard.insertText(photons);
  await checkSource(false,'header');
  await field('input').press('Control+z');await checkSource(true,'sample');
  await field('input').press('Control+y');await checkSource(false,'header');
  await field('input').press('Control+z');assert(await banner.isVisible());
  await csv(photons.replace('photons/s/nm)','photons/s/nm) (W/nm)'));
  await b.locator('.op-problem').filter({hasText:/原数据已保留/}).waitFor();
  assert(await button('计算').isDisabled());
  await pick.selectOption('sv');await pick.selectOption('em');await frame();
  assert(await button('计算').isDisabled());assert.equal(await plot.count(),0);
  await field('unit').selectOption('energy');assert(await button('计算').isDisabled());
  await csv(photons);
  await p.waitForFunction(()=>document.querySelector('[data-param=unit]').value==='photon');
  await checkSource(false,'header');
  await demo('sv');
  await csv('0,128\n0.1,81\n0.2,59\n0.3,48');
  await p.waitForFunction(()=>document.querySelector('[data-param=input]').value.startsWith('0,128'));
  await checkSource(false);
  await demo('decay');
  await field('input').fill('');assert.equal(await banner.count(),0);
  assert.equal(await field('order').inputValue(),'0');
  await field('input').fill(rows.map(a=>a.join(',')).join('\n'));await checkSource(false);
  await demo('qy');
  const original=await field('input').inputValue();
  await field('n').fill('1.4');
  await field('input').press('Control+a');await p.keyboard.insertText(original);
  assert.match(await banner.innerText(),/示例数据.*参比/);
  await checkSource(true);await button('清空').click();
  assert.equal(await field('input').inputValue(),original);assert.equal(await field('ref').inputValue(),'');
  assert.equal(await field('n').inputValue(),'1.4');assert.equal(await field('refN').inputValue(),'1.333');
  assert.equal(await field('standard').inputValue(),'');
  await field('standard').fill('50');await field('ref').fill('0.02,46\n0.04,91\n0.06,137');
  await checkSource(false);
  await field('input').fill('');await field('ref').fill('');await demo('qy');
  await field('standard').fill('47');
  await field('ref').fill('0.02,41\n0.04,82\n0.06,121');
  assert.match(await banner.innerText(),/示例数据.*样品/);
  await field('input').fill('0.02,30\n0.04,59\n0.06,88');
  assert.equal(await field('standard').inputValue(),'47');await checkSource(false);
  console.log('Example replacement, mixed sources, preserved inputs, failed import guard, manual basis and export provenance passed.');
},{width:1280,height:845,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1;});
