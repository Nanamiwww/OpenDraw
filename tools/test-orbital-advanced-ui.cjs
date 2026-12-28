const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs'),dir=process.env.OPENDRAW_TEST_ORBITALS;
if(!dir){console.log('Set OPENDRAW_TEST_ORBITALS and run the native orbital tests first.');process.exit(0);}
const fixture=name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json')));
probe(async({p,frame})=>{
  p.setDefaultTimeout(10000);
  const pane=p.locator('.orbital-pane'),by=n=>pane.getByLabel(n,{exact:true});
  const click=async name=>pane.getByRole('button',{name,exact:true}).click();
  const shot=async name=>{if(process.env.QA_DIR)await p.locator('.dialog').screenshot({path:path.join(process.env.QA_DIR,name+'.png'),scale:'css'});};
  const open=async v=>{
    await p.evaluate(({model,result})=>{
      const d=new D();io.addMolToDoc(d,io.smilesToMol(model.smiles));a.replaceDoc(d);a.editor.fit();
      window.hits=0;
      window.go={main:{App:{HasOrbitalRuntime:async()=>true,HasOrbitalEngine:async()=>true,
        GenerateOrbitalConformers:async()=>JSON.stringify(model),
        CalculateOrbitals:async(id,text)=>{window.job=JSON.parse(text);window.hits++;return JSON.stringify(result);}}}};
      a.queueFileSave=async o=>{window.output=o;return o.defaultName};
      a.ui.menuActions().find(i=>i.label==='分子轨道…').run();
    },v);await frame();
  };
  const ready=async()=>{
    await p.waitForFunction(()=>document.querySelector('.mo-result:not([hidden])')&&!document.querySelector('.mo-panel.pending')||
      document.querySelector('.orbital-pane>.warntext')?.textContent,null,{timeout:20000});
    await frame();assert.equal(await pane.locator(':scope > .warntext').textContent(),'');
  };
  const save=async format=>{
    await by('导出').selectOption(format);await click('导出…');
    await p.waitForFunction(()=>window.output);const v=await p.evaluate(()=>{
      const {data,defaultName}=window.output;window.output=null;
      return {name:defaultName,text:typeof data==='string'?data:'',bytes:data.length};
    });return v;
  };
  await open(fixture('methyl'));
  assert.equal(await by('自旋多重度').inputValue(),'2');
  await click('计算');await ready();
  assert.match(await pane.locator('.mo-summary').innerText(),/SOMO/);
  assert.equal(await pane.locator('.mo-comparison').count(),0);
  assert(await pane.getByRole('button',{name:'添加到档案',exact:true}).isDisabled());
  await by('已核对开壳层电子态').check();
  assert(await pane.getByRole('button',{name:'添加到档案',exact:true}).isEnabled());
  await click('添加到档案');await frame();
  assert.equal(await p.evaluate(()=>a.doc.notebook[0].calculations[0].multiplicity),2);
  await click('计算');await ready();assert.equal(await p.evaluate(()=>hits),1);
  await pane.locator('summary').filter({hasText:'显示与出图'}).click();
  for(const name of ['电荷着色','电荷标签','偶极方向','透明背景'])await by(name).check();
  await by('图片范围').selectOption('left');await by('图注').uncheck();await by('单图宽度').selectOption('960');
  await frame();await shot('mo-radical');
  await click('导出…');
  await p.waitForFunction(()=>window.output?.defaultName?.endsWith(".png"));
  const raster=await p.evaluate(async()=>{
    const img=await createImageBitmap(new Blob([window.output.data],{type:'image/png'})),c=document.createElement('canvas');
    c.width=img.width;c.height=img.height;
    const x=c.getContext('2d');x.drawImage(img,0,0);
    const a=x.getImageData(0,0,c.width,c.height).data;
    let clear=0,partial=0,opaque=0;
    for(let i=3;i<a.length;i+=4)if(a[i]===0)clear++;else if(a[i]===255)opaque++;else partial++;
    window.output=null;
    return [img.width,clear,partial,opaque];
  });
  assert.equal(raster[0],960);assert(raster.slice(1).every(n=>n>30));
  assert((await save('tsv')).text.includes('SOMO'));
  await p.keyboard.press('Escape');
  await open(fixture('hydroxyl'));await by('介质').selectOption('water');await click('计算');await ready();
  assert.match(await pane.locator('.mo-state').innerText(),/分数占据/);
  assert((await save('tsv')).text.includes('1.5'));
  assert(await pane.getByRole('button',{name:'添加到档案',exact:true}).isDisabled());
  await p.keyboard.press('Escape');
  await open(fixture('ethanol-opt'));await by('任务').selectOption('opt');await by('介质').selectOption('water');
  await click('计算');await ready();
  assert.equal(await p.evaluate(()=>job.optimize),true);
  const coords=(await save('xyz')).text;
  assert(coords.includes(fixture('ethanol-opt').result.xyz[0][0].toFixed(8)));
  assert((await save('tsv')).text.includes('Input X (Å)'));
  await p.keyboard.press('Escape');
  // A source wavy bond overrides a definite parity and the 3D inference.
  // Replay the lactic acid optimization to check the UI, not its accuracy.
  const acid=fixture('meta-geometry').find(v=>v.name==='lactic-A');
  await open(acid);
  const known=acid.model.conformers[0].block+'$$$$\n';
  const wavy=known.replace(/  2 10  1  [16]/,'  2 10  1  4');
  assert.notEqual(wavy,known);
  const importGeometry=async(name,text)=>pane.locator('input[type=file]').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(text)});
  await importGeometry('mixed.sdf',known+wavy);
  await pane.locator(':scope > .warntext').filter({hasText:/第 2 条.*候选预览/}).waitFor();
  const selectedFile=pane.locator('.mo-primary-controls option[value=coords]');
  assert.equal(await selectedFile.count(),0);
  await importGeometry('wavy.sdf',wavy);
  await selectedFile.filter({hasText:/SDF \[1\].*候选/}).waitFor({state:'attached'});
  assert.match(await pane.innerText(),/构型未定/);
  await by('任务').selectOption('opt');await by('自旋多重度').selectOption('1');
  assert(await pane.getByRole('button',{name:'计算',exact:true}).isDisabled());
  await by('已核对坐标、电荷和多重度').check();await click('计算');await ready();
  assert.match(await pane.locator('.mo-state').textContent(),/候选坐标/);
  assert(await pane.getByRole('button',{name:'添加到档案',exact:true}).isHidden());
  const acknowledge=by('按未定构型候选导出'),exportOne=pane.getByRole('button',{name:'导出…',exact:true});
  await by('导出').selectOption('xyz');assert(await exportOne.isDisabled());
  await acknowledge.check();
  for(const type of ['left','right','png','tsv','odmo']){
    // Both the native fallback and custom popup now block these choices.
    // Also exercise the second guard against a stale, programmatic value.
    assert(await by('导出').locator('option[value="'+type+'"]').isDisabled());
    await by('导出').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('change',{bubbles:true}));},type);
    assert(await exportOne.isDisabled());
  }
  const candidateXYZ=(await save('xyz')).text;
  assert.match(candidateXYZ,/Unassigned candidate geometry/);
  assert(candidateXYZ.includes(acid.result.xyz[0][0].toFixed(8)));
  for(const ext of ['gjf','inp'])assert.match((await save(ext)).text,/Unassigned candidate geometry/);
  await shot('mo-sdf-candidate');
  await importGeometry('round-trip.xyz',candidateXYZ);
  await selectedFile.filter({hasText:/XYZ \[2\].*候选/}).waitFor({state:'attached'});
  assert(!await by('已核对坐标、电荷和多重度').isChecked());
  await importGeometry('known.sdf',known);
  await selectedFile.filter({hasText:/SDF \[3\]/}).waitFor({state:'attached'});
  assert.doesNotMatch(await selectedFile.textContent(),/候选/);
  await by('自旋多重度').selectOption('1');await by('已核对坐标、电荷和多重度').check();await click('计算');await ready();
  assert.equal(await p.evaluate(()=>hits),2);assert(await acknowledge.isHidden());
  const compareAcid=pane.locator('.mo-comparison');
  assert.match(await compareAcid.innerText(),/排除 1 行/);
  await compareAcid.locator('button').first().click();await p.waitForFunction(()=>window.output?.defaultName.endsWith('.tsv'));
  const onlyKnown=await p.evaluate(()=>{const v=output.data;window.output=null;return v;});
  assert(onlyKnown.includes('SDF [3]')&&!onlyKnown.includes('SDF [1]'));
  assert.equal(onlyKnown.trim().split('\n').length,2);
  await p.keyboard.press('Escape');
  const spin=fixture('field-methyl'),esp=fixture('field-potential');
  const coord=async (v,m,header='source',ordinal=1)=>{
    const text=v.job.atoms.length+'\n'+header+'\n'+v.job.atoms.map(a=>a.el+' '+a.xyz.join(' ')).join('\n');
    await pane.locator('input[type=file]').setInputFiles({name:'coordinates.xyz',mimeType:'text/plain',buffer:Buffer.from(text)});
    await p.waitForFunction(n=>document.querySelector('.mo-primary-controls option[value=coords]')?.textContent.includes('['+n+']'),ordinal);
    await pane.getByText('已核对坐标、电荷和多重度',{exact:true}).waitFor();
    await by('自旋多重度').selectOption(String(m));
    await by('已核对坐标、电荷和多重度').check();
    return require('node:crypto').createHash('sha256').update(text).digest('hex');
  };
  const hydroxyl=fixture('field-hydroxyl');
  await open({...fixture('hydroxyl'),result:hydroxyl.result});await coord(hydroxyl,2);
  await by('任务').selectOption('spin');await click('计算');await ready();
  assert.equal(await by('自旋通道').inputValue(),'α');
  assert.match(await pane.locator('.mo-state').textContent(),/β · 存在分数占据/);
  assert.match(await pane.locator('.mo-summary').innerText(),/α HOMO/);
  await by('自旋通道').selectOption('β');await ready();
  assert.match(await pane.locator('.mo-summary').innerText(),/β Δε/);
  await p.keyboard.press('Escape');
  await open({...fixture('methyl'),result:spin.result});
  const candidate=await coord(spin,2,'OpenDraw | Angstrom | Unassigned candidate geometry');
  await by('任务').selectOption('spin');await click('计算');await ready();
  const table=pane.locator('.mo-comparison'),saveTable=table.locator('button').first();
  assert(await saveTable.isDisabled());assert.equal(await table.locator('tbody tr').count(),2);
  assert.match(await table.innerText(),/候选/);
  const firstPair=pane.locator('.mo-comparison .mo-table');
  assert.deepEqual((await firstPair.locator('th').allTextContents()).slice(4,6),['q','2S + 1']);
  assert.deepEqual((await firstPair.locator('tbody tr').first().locator('td').allTextContents()).slice(4,6),['0','2']);
  const inputs=[];
  for(const n of [2,3]){
    inputs.push(await coord(spin,2,'sample '+n,n));
    await click('计算');await ready();
    assert.equal(await table.locator('tbody tr').count(),n*2);
  }
  assert.match(await table.innerText(),/排除 2 行/);assert(await saveTable.isEnabled());
  await saveTable.click();await p.waitForFunction(()=>window.output?.defaultName.endsWith('.tsv'));
  const tsv=await p.evaluate(()=>{const v=output.data;window.output=null;return v;});
  assert.equal(tsv.trim().split('\n').length,5);
  assert(tsv.includes('XYZ [2]')&&tsv.includes('XYZ [3]')&&!tsv.includes('XYZ [1]'));
  assert(await p.evaluate(()=>!!crypto.subtle));
  assert(!tsv.includes(candidate)&&inputs.every(d=>tsv.includes(d)));
  assert((await save('tsv')).text.includes(inputs[1]));
  const logs=process.env.OPENDRAW_TEST_QC_CORPUS;
  if(logs){
    const addLog=async id=>{
      const buffer=fs.readFileSync(path.join(logs,id+'.log'));
      await pane.locator('input[type=file]').setInputFiles({name:id+'.log',mimeType:'text/plain',buffer});
      return require('node:crypto').createHash('sha256').update(buffer).digest('hex');
    };
    await addLog('b011');
    await pane.locator(':scope > .warntext').filter({hasText:'同位素或原子质量需核对'}).waitFor();
    assert.equal(await table.locator('tbody tr').count(),6);
    const raw=await addLog('r000');
    await table.getByText(/原文未列出逐原子质量/).waitFor();
    const gas=await addLog('s015');
    await table.locator('tbody tr').filter({hasText:'ORCA'}).first().waitFor();
    const split=await addLog('s014');
    await table.locator('tbody tr').filter({hasText:/ORCA.*β/}).first().waitFor();
    await saveTable.click();await p.waitForFunction(()=>window.output?.defaultName.endsWith('.tsv'));
    const text=await p.evaluate(()=>{const v=output.data;window.output=null;return v;});
    const lines=text.trim().split(/\r?\n/);
    assert.match(lines[0],/Source scope\tMass evidence\tOrbital table line\tSource SHA-256/);
    const columns=lines[0].split('\t');
    const fields=lines.slice(1).map(s=>s.split('\t'));
    const value=(r,key)=>r[columns.indexOf(key)];
    assert(fields.every(r=>r.length===columns.length&&Number(value(r,'Row'))>=1));
    assert(fields.some(r=>value(r,'Source SHA-256')===raw&&value(r,'Source scope')==='log'&&
      value(r,'Mass evidence')==='unreported'&&value(r,'Orbital table line')==='1184'));
    assert(fields.some(r=>r.some(cell=>cell.includes('ORCA'))&&value(r,'Source scope')==='log'&&
      value(r,'Mass evidence')==='average'&&value(r,'Source SHA-256')===gas));
    const pair=fields.filter(r=>value(r,'Source SHA-256')===split);
    assert.deepEqual(pair.map(r=>[value(r,'Spin'),value(r,'Orbital table line')]),[['α','4090'],['β','4109']]);
    assert(!text.includes(candidate));
  }
  await p.keyboard.press('Escape');
  await open({...fixture('methyl'),result:spin.result});await coord(spin,2);
  await by('任务').selectOption('spin');await click('计算');await ready();
  assert((await pane.locator('.mo-summary').innerText()).includes('α'));
  await by('自旋通道').selectOption('β');await ready();
  assert((await pane.locator('.mo-summary').innerText()).includes('β'));
  assert.equal(await pane.locator('.mo-comparison tbody tr').count(),2);
  await pane.locator('summary').filter({hasText:'显示与出图'}).click();
  await by('左图').selectOption('spin');await ready();
  assert.match(await pane.locator('.mo-grid-info').first().innerText(),/1\.000/);
  await shot('mo-spin');
  await p.keyboard.press('Escape');
  await open({...fixture('methyl'),result:esp.result});await coord(esp,1);
  await pane.locator('summary').filter({hasText:'计算选项'}).click();await by('静电势采样').check();
  await click('计算');await ready();assert.match(await pane.locator('.mo-heading strong').first().innerText(),/ESP/);
  await shot('mo-esp');
  const single=['[Molden Format]','[Atoms] Angs','H 1 1 0 0 0','[GTO]','1 0','s 1 1.0','1D0 1.0','[MO]',
    'Sym= 1a','Ene= -0.5','Spin= Alpha','Occup= 1.0','1 1.0',''].join('\n');
  const inputFile=async(name,text)=>{
    await pane.locator('input[type=file]').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(text)});
    await pane.locator('.mo-import').waitFor();
    await pane.locator('.mo-import').getByRole('button',{name:'PNG…'}).click();
    await p.waitForFunction(()=>window.output?.defaultName?.endsWith('.png'));
    const saved=await p.evaluate(()=>{const file=window.output.defaultName;window.output=null;return file;});
    assert.equal(await pane.locator('.mo-import .warntext').textContent(),'');
    return saved;
  };
  await inputFile('test.molden',single);await shot('mo-molden');
  await click('返回结构');
  const paired=single.replace('Ene= -0.5','Ene= 0.5'),second=paired.split('[MO]\n')[1].replace('Alpha','Beta');
  await inputFile('beta.molden',paired+second);
  const imported=pane.locator('.mo-import'),choice=imported.locator('.mo-controls select').first();
  await choice.selectOption('1');await frame();
  assert.match(await choice.locator('option').nth(1).textContent(),/^β MO 1\s+·\s+Ene = 0.5/);
  assert.match(await imported.innerText(),/无法确定 Ene/);
  await imported.getByRole('button',{name:'CUBE…'}).click();
  await p.waitForFunction(()=>window.output?.defaultName.endsWith('.cube'));
  const savedBeta=await p.evaluate(()=>{
    const v=window.output;window.output=null;
    return [v.defaultName,new TextDecoder().decode(v.data.slice(0,120)).split('\n')[0]];
  });
  assert.deepEqual(savedBeta,['OpenDraw-MO-beta-1.cube','OpenDraw    Molden    beta MO 1    Ene=0.5 (unverified)']);
  await click('返回结构');
  const cube=['CUBE','surface','1 -2 -2 -2','5 1 0 0','5 0 1 0','5 0 0 1','1 0 0 0 0',
    Array.from({length:125},(_,k)=>k===62?1:0).join(' '),''].join('\n');
  await inputFile('test.cube',cube);
  await click('返回结构');
  const numbered=cube.replace('1 -2 -2 -2','-1 -2 -2 -2').replace('1 0 0 0 0\n','1 0 0 0 0\n1 21\n');
  assert.equal(await inputFile('orbital.cube',numbered),'OpenDraw-Field-21.png');
  await by('数据类型').selectOption('hole');await shot('mo-cube');
  const state=imported.locator('[role=status]');
  assert.match(await state.innerText(),/21.*手动标注为 NTO · 空穴/);
  await imported.getByLabel('图注').check();
  await p.evaluate(()=>{
    const proto=CanvasRenderingContext2D.prototype;
    window.captionText=[];window.savedDrawText=proto.fillText;
    proto.fillText=function(...args){if(this.canvas.width===2048)captionText.push(args[0]);return savedDrawText.apply(this,args);};
  });
  await imported.getByRole('button',{name:'PNG…'}).click();
  await p.waitForFunction(()=>window.output?.defaultName.endsWith('.png'));
  const text=await p.evaluate(()=>{
    CanvasRenderingContext2D.prototype.fillText=savedDrawText;window.output=null;
    return captionText.join(' ');
  });
  assert.match(text,/21.*NTO · 空穴.*bohr/);
  await by('数据类型').selectOption('raw');
  assert.match(await state.innerText(),/未指定标量/);
  assert.doesNotMatch(await state.innerText(),/空穴/);
  await click('返回结构');
  const dual=numbered.split('1 21\n')[0]+'2 21 31\n'+
    Array.from({length:125},(_,k)=>k===62?'1 -1':'0 0').join(' ')+'\n';
  assert.equal(await inputFile('two.cube',dual),'OpenDraw-Field-21.png');
  const datasets=by('数据集'),types=by('数据类型');
  await types.selectOption('hole');await datasets.selectOption('1');
  await state.getByText(/31.*未指定标量/).waitFor();
  await types.selectOption('particle');await by('坐标单位').selectOption('angstrom');
  await state.getByText(/31.*NTO · 电子/).waitFor();
  assert.equal(await datasets.inputValue(),'1');assert.equal(await types.inputValue(),'particle');
  await datasets.selectOption('0');await state.getByText(/21.*NTO · 空穴/).waitFor();
  assert.equal(await types.inputValue(),'hole');
  for(const width of [1280,960,680,480]){
    await p.setViewportSize({width,height:780});await frame();
    assert(await pane.evaluate(b=>b.scrollWidth<=b.clientWidth+2),'overflow '+width);
  }
  await p.keyboard.press('Escape');
  console.log('Real xTB fixtures: spin, fractional MO, SDF candidate isolation and readback, explicit archive approval, final geometry, cache, transparent PNG, ESP, CUBE and Molden passed.');
},{secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
