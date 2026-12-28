// Use public menu, file, input and download paths. The two spectra
// represent identical integrated W, different wavelengths and prefixes.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const menu=async(top,item)=>{
    await p.locator('#menubar button').getByText(top,{exact:true}).click();
    await p.locator('#popups .mi-label').getByText(item,{exact:true}).click();
  };
  const open=async file=>{
    const [pick]=await Promise.all([p.waitForEvent('filechooser'),menu('文件','打开…')]);
    await pick.setFiles(file);
  };
  await open(path.resolve(__dirname,'../examples/synthetic-record.chemdoc'));
  await probe.until(p,()=>a.doc.atoms.size>0&&!a.history.pending);
  // Capture just the browser/OS boundary. Tests must never overwrite a
  // user's clipboard. Exercise the real click handler and backend.
  await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{
    writeText:async text=>{window.lastPhotonText=text;}
  }}));
  await menu('分析','光物理分析…');
  const dlg=p.locator('.dialog:has(.notebook)'),b=dlg.locator('.notebook');
  const field=k=>b.locator('[data-param='+k+']'),method=k=>b.locator('.op-method').selectOption(k);
  const button=name=>b.getByRole('button',{name,exact:true}),run=()=>button('计算').click();
  const source=b.locator('.op-origin'),archive=button('新增测试条件'),plot=b.locator('.op-chart svg');
  const shot=async key=>{if(process.env.QA_DIR)await dlg.screenshot({path:path.join(process.env.QA_DIR,key+'.png'),scale:'css'});};
  const download=async (name,fn)=>{
    const [save]=await Promise.all([p.waitForEvent('download'),fn()]);
    const text=await fs.readFile(await save.path(),'utf8');
    if(name&&process.env.QA_DIR)await save.saveAs(path.join(process.env.QA_DIR,name));
    return text;
  };
  const tsv=async key=>(await download(key&&key+'.tsv',()=>button('导出 TSV…').click())).trim().split(/\r?\n/).map(s=>s.split('\t'));
  const row=(rows,key)=>{const r=rows.find(r=>r[0]===key);assert.ok(r,key);return r.slice(1);};
  const close=(v,e)=>assert.ok(Math.abs(v-e)<1e-11*Math.abs(e),v+' ≠ '+e);
  const good=async()=>{await run();await plot.waitFor();assert.equal(await archive.count(),1);};
  const bad=async msg=>{
    await run();await b.locator('.op-problem').waitFor();
    assert.match(await b.locator('.op-problem').textContent(),msg);
    assert.equal(await plot.count(),0);assert.equal(await b.locator('.op-actions').count(),0);
    assert.equal(await archive.count(),0);
  };
  const take=async (text,expected)=>{
    await b.locator('[data-import=input]').setInputFiles({name:'emission.csv',mimeType:'text/csv',buffer:Buffer.from(text)});
    await probe.until(p,u=>document.querySelector('.op-signal-unit')?.textContent===u,expected);
  };
  const photon=(x,nW)=>nW*1e-9*x*1e-9/(6.62607015e-34*299792458);
  const rates=[];
  for(const [w,u,k] of [[600,'nW/nm',1],[500,'μW/nm',.001]]){
    await method('em');
    const data=[[w+8,k],[w,9*k],[w-8,k]];
    const text='Wavelength (nm),Emission ('+u+')\n'+data.map(p=>p.join(',')).join('\n');
    if(w===600)await take(text,u);else await field('input').fill(text);
    assert.equal(await field('unit').inputValue(),'energy');
    await field('from').fill(String(w-6));await field('to').fill(String(w+6));await field('baseline').fill(String(k));
    await good();await frame();
    assert.match(await source.innerText(),/发射光子积分.*photons\/s/);
    const key='power-'+w,rows=await tsv(key);
    assert.equal(row(rows,'Source unit')[0],u);
    assert.deepEqual(row(rows,'Interval (nm)').map(Number),[w-6,w+6]);
    close(+row(rows,'Baseline')[0],k);
    assert.match(row(rows,'Scope')[0],/激发漏光和散射光/);
    const [result,unit]=row(rows,'Emission photon integral');
    assert.equal(unit,'photons/s');close(+result,photon(w,60));
    assert.equal(row(rows,'Area unit')[0],u.slice(0,-3));
    const before=await dlg.boundingBox();
    await source.getByRole('button',{name:'复制',exact:true}).click();
    await probe.until(p,t=>window.lastPhotonText===t,result);
    assert.deepEqual(await dlg.boundingBox(),before);
    rates.push(await p.evaluate(()=>window.lastPhotonText));
    const pos=rows.findIndex(v=>v[2]==='photons/s/nm'),raw=rows.findIndex(v=>v[1]==='I (raw)');
    assert.ok(pos>0&&raw>pos);assert.deepEqual(rows.slice(raw+1).map(r=>r.map(Number)),data);
    let sum=0;
    for(const [j,[x,y]] of [[w-6,2],[w,8],[w+6,2]].entries()){
      const [a,b,d,v]=rows[pos+j+1];
      assert.equal(+a,x);close(+b,k*y);close(+d,photon(x,y));
      if(j){
        const left=j===1?2:8;
        close(+v,photon(x-6,left)+4*photon(x-3,5)+photon(x,y));sum+=+v;
      }else assert.equal(v,'');
    }
    close(sum,+result);
    const svg=await download(key+'.svg',()=>button('导出 SVG…').click());
    assert.ok(svg.includes(u)&&svg.includes((w-6)+'–'+(w+6)+' nm'));
    assert.match(svg,/发射光子积分.*photons\/s/);assert.match(svg,/激发漏光和散射光/);
    await shot(key);
    await archive.click();
    assert.equal(await b.locator('[data-field=emission]').inputValue(),String(w));
  }
  await method('em');
  await field('unit').selectOption('photon');await good();
  assert.doesNotMatch(await source.textContent(),/发射光子积分/);
  assert.equal(await source.locator('button').count(),0);
  assert.equal((await tsv()).find(r=>r[0]==='Emission photon integral'),undefined);
  await take('Wavelength (nm),Normalized emission (W/nm)\n492,0\n500,1\n508,0','a.u.');
  assert.equal(await field('unit').inputValue(),'');
  await field('unit').selectOption('energy');await field('baseline').fill('0');await good();
  assert.doesNotMatch(await source.textContent(),/发射光子积分/);
  await method('qy');await field('standard').fill('50');
  const inputs=async (a,b)=>{await field('input').fill(a);await field('ref').fill(b);};
  const q=(u,x)=>'A,Integrated emission ('+u+')\n0.04,'+x;
  await inputs(q('W',.4),q('mW',400));await bad(/换算.*发射光子积分/);
  await inputs(q('photons/s/nm',.4),q('photons/s/nm',.5));await bad(/换算/);
  await inputs(q('photons/s',40),q('photons',50));await bad(/单位不同/);
  await inputs(q('photons/s',40),'0.04,50');await good();
  assert.match(await b.locator('.op-results').innerText(),/采集时间/);
  const series=q('counts',8)+'\n0.05,9\n0.06,11';
  await inputs(series,series);await good();
  assert.match(row(await tsv(),'SE basis')[0],/仅反映斜率拟合误差/);
  await inputs(...rates.map(n=>q('photons/s',n)));await good();
  const rows=await tsv('yield-from-power');
  close(+row(rows,'Φ (%)')[0],60);assert.equal(row(rows,'Sample integral unit')[0],'photons/s');
  assert.match(await download('yield-from-power.svg',()=>button('导出 SVG…').click()),/photons\/s/);
  await shot('yield-from-power');await archive.click();
  assert.equal(+await b.locator('[data-field=quantum]').inputValue(),60);
  await method('decay');await field('counts').check();await field('order').selectOption('1');
  const data=Array.from({length:91},(_,i)=>[i/10,Math.round(5+1000*Math.exp(-i/13))].join(',')).join('\n');
  const sample=label=>field('input').fill('Time (ns),'+label+'\n'+data);
  await sample('counts');await good();
  assert.equal(row(await tsv(),'Signal unit')[0],'counts');
  for(const label of ['counts/s','Intensity (mW)','Relative intensity']){
    await sample(label);await bad(/泊松拟合需要原始计数/);
  }
  await sample('counts/s');await field('counts').uncheck();await good();
  const ls=await tsv('rate-ls');
  assert.equal(row(ls,'Signal unit')[0],'counts/s');assert.equal(row(ls,'Poisson')[0],'false');
  assert.ok(Math.abs(+row(ls,'τI')[0]-1.3)<.01);
  await archive.click();await dlg.locator('.dfoot .primary').click();await frame();
  const optical=()=>p.evaluate(()=>a.doc.notebook.flatMap(r=>r.optical).slice(-4));
  const records=await optical();
  for(const [i,term] of [/594–606 nm.*nW\/nm.*photons\/s/,/494–506 nm.*μW\/nm.*photons\/s/,/photons\/s/,/LS.*counts\/s/].entries())
    assert.match(records[i].source,term);
  const saved=await download('optical-units.chemdoc',()=>p.keyboard.press('Control+s'));
  assert.ok(saved.includes('photons/s'));assert.ok(saved.includes('counts/s'));
  await p.keyboard.press('Control+n');
  await probe.until(p,()=>a.doc.atoms.size===0&&!a.history.pending);
  await open({name:'reopen-optical.chemdoc',mimeType:'application/json',buffer:Buffer.from(saved)});
  await probe.until(p,()=>a.doc.notebook.some(r=>r.optical.some(m=>m.source.includes('counts/s')))&&!a.history.pending);
  await frame();assert.deepEqual(await optical(),records);
  console.log('Power import, clipped densities/intervals, SVG and raw TSV, Φ=60%, Poisson vs LS, archive and native reopen passed.');
},{secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
