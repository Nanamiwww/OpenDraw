// Run the normal menu, file input and comparison export in an isolated browser.
// The small text fragments exercise levels-only parsing, not full QC jobs.
const assert=require('node:assert/strict'),path=require('node:path');
const probe=require('./browser-local.cjs');
const sample=(n,candidate=false,split=false)=>[
  candidate?'OpenDraw - Unassigned candidate geometry':'Test '+n,
  'SCF Done:  E('+(split?'U':'R')+'B3LYP) = -10.4 A.U.',
  'Alpha  occ. eigenvalues --   -0.57200  -0.41200',
  ' Alpha virt. eigenvalues --   '+(n===1?'-0.08000':n===3?'0.42000':'0.04850')+' 0.52000',
  ...(split?[' Beta occ. eigenvalues --  -0.30500',' Beta virt. eigenvalues -- 0.01234 0.09400 0.12000']:[]),
  'Normal termination of Gaussian 16'
].join('\n');
function inspect(el){
  const texts=[...el.querySelectorAll('text')].filter(t=>t.textContent);
  const boxes=texts.map(t=>t.getBBox()),{width,height}=el.viewBox.baseVal;
  const errors=[];
  for(const [i,b] of boxes.entries()){
    if(b.x<0||b.y<0||b.x+b.width>width||b.y+b.height>height)errors.push('clipped '+texts[i].textContent);
    for(const [j,c] of boxes.slice(0,i).entries())if(b.x<c.x+c.width&&b.x+b.width>c.x&&b.y<c.y+c.height&&b.y+b.height>c.y)
      errors.push('overlap '+texts[j].textContent+' / '+texts[i].textContent);
  }
  return {errors,ticks:texts.slice(0,6).map(t=>t.textContent),groups:[...el.querySelectorAll('g')].map(g=>
    [...g.querySelectorAll('text')].map(t=>t.textContent))};
}
async function run({p,frame}){
  await p.evaluate(()=>{a.queueFileSave=async o=>{window.saved=o;return o.defaultName};});
  await p.locator('#menubar button').getByText('分析',{exact:true}).click();
  await p.locator('#popups .mi-label').getByText('分子轨道…',{exact:true}).click();
  const pane=p.locator('.orbital-pane'),file=pane.locator('.mo-primary-controls input[type=file]');
  const view=pane.locator('.mo-comparison'),chart=view.locator('.mo-scroll > svg'),rows=view.locator('tbody tr');
  const save=view.getByRole('button',{name:'导出 TSV…',exact:true});
  const shot=async name=>{
    if(process.env.QA_DIR)await view.locator('.mo-details').screenshot({path:path.join(process.env.QA_DIR,name+'.png'),scale:'css'});
  };
  for(let n=1;n<=49;n++){
    const split=n===46;
    await file.setInputFiles({name:'test.log',mimeType:'text/plain',buffer:Buffer.from(sample(n,[1,12,48].includes(n),split))});
    const ordinal=n>46?n-1:n;
    await probe.until(p,k=>document.querySelector('.mo-comparison tbody tr:last-child td:nth-child(2)')?.textContent.includes('#'+k),ordinal);
    if(split)n++;
    if(![1,2,3,12,13,47,48,49].includes(n))continue;
    const count=Math.min(n,48),start=Math.max(1,count-11);
    assert.equal(await rows.count(),count);assert.equal(await save.isDisabled(),n===1);
    await view.locator('summary').click();await frame();
    if(n>12)assert.match(await view.locator('summary').innerText(),new RegExp('第 '+start+'–'+count+' 行，共 '+count+' 行'));
    const info=await chart.evaluate(inspect);
    assert.deepEqual(info.errors,[]);
    assert.equal(info.ticks[0],'eV');
    if(n<=3)assert.equal(info.ticks[5],['','−1.5','2.5','12.5'][n]);
    assert(!info.ticks.some(t=>t.startsWith('-')));
    assert.equal(info.groups.length,count-start+1);
    const pairs=await rows.evaluateAll(list=>list.map(r=>[r.cells[8].textContent,r.cells[7].textContent]));
    for(const [k,g] of info.groups.entries()){
      assert.deepEqual(g.slice(0,2),pairs[start-1+k]);
      assert.equal(g[2].split(' ')[0],'#'+(start+k));
    }
    if(n===1)assert.match(info.groups[0][2],/候选/);
    if(n===2){
      await shot('energy-light');
      await p.evaluate(()=>document.documentElement.dataset.theme='dark');
      await p.setViewportSize({width:800,height:710});await frame();
      await shot('energy-dark');
      await p.evaluate(()=>document.documentElement.dataset.theme='light');
      await p.setViewportSize({width:1150,height:760});await frame();
    }
    if(n===47)assert.deepEqual(info.groups.slice(-2).map(g=>g[2]),['#46 α','#47 β']);
    if(n===48)assert.equal(info.groups.at(-1)[2],'#48 候选');
  }
  await save.click();await p.waitForFunction(()=>window.saved?.data);
  const tsv=await p.evaluate(()=>saved.data);
  const lines=tsv.trimEnd().split('\r\n').slice(1);
  assert.equal(lines.length,46); // The first of three provisional rows rolled off.
  assert.equal(lines[0].split('\t')[0],'Gaussian #2');
  assert(!/候选|−|× 10|Gaussian #(?:12|47)\t/.test(tsv));
  assert(lines.every(s=>s.split('\t').slice(10,13).every(x=>x&&Number.isFinite(Number(x)))));
  assert.deepEqual(lines.slice(-3).map(s=>s.split('\t')[0]),['Gaussian #46 α','Gaussian #46 β','Gaussian #48']);
  // Thermochemistry and transition rendering are display-only. Exercise a
  // synthetic record in memory, without calling the parser or claiming a run.
  const formatted=await p.evaluate(async()=>{
    const {addResultDetails,calculationTable}=await import('./js/calculation-report.js');
    const h=(name,attrs,...children)=>{
      const el=document.createElement(name);
      for(const [k,v] of Object.entries(attrs))if(k==='style')Object.assign(el.style,v);else el.setAttribute(k,v);
      el.append(...children.flat().filter(x=>x!=null));
      return el;
    };
    const r={engine:'ORCA',geometry:'SP',centres:[['H',0,0,0],['H',0,0,.74]],charge:0,multiplicity:1,frontiers:[],
      analysis:{wave:'R',settings:{medium:'gas'},energy:-1,energyKind:'final',energyLineChecked:true,
        modes:[[2,0],[3,0],[4,0],[5,0],[6,0],[7,4400]],thermal:{temperature:[8,298.15],dG:[9,-1.2e-8]},
        protocol:{scale:[10,1],cutoff:[11,35],reference:[12,100],projected:5},
        transitions:[[13,1,'singlet',2.5,495.94,2.1e-10,14],[15,2,'singlet',3,413.28,0,16]]}};
    const raw=JSON.stringify(r),tsv=calculationTable(r),csv=calculationTable(r,{csv:true}),panel=h('div',{});
    addResultDetails(h,panel,r);
    return {text:panel.textContent,tsv,csv,stable:raw===JSON.stringify(r)&&tsv===calculationTable(r)&&csv===calculationTable(r,{csv:true}),
      title:panel.querySelector('[title="2.1e-10"]')?.textContent};
  });
  assert(formatted.stable);
  assert.match(formatted.text,/ν\(cut\) \/ cm⁻¹.*ν\(ref\) \/ cm⁻¹/);
  assert.match(formatted.text,/−1\.2 × 10⁻⁸/);assert.equal(formatted.title,'2.100 × 10⁻¹⁰');
  assert.match(formatted.tsv,/\t2\.1e-10\t/);assert.match(formatted.csv,/,-1\.2e-8,/);
  assert(!formatted.tsv.includes('× 10')&&!formatted.csv.includes('× 10'));
  // Sweep all shipped language packs in the same actual panel. Very small
  // values and long medium/status labels test rendering only.
  const codes=await p.evaluate(async()=>{window.lang=await import('./js/i18n.js');return Object.keys(lang.languages)});
  assert.equal(codes.length,10);
  for(const code of codes){
    await p.evaluate(async code=>{
      await lang.useLanguage(code,false);
      const {energyChart}=await import('./js/orbital-session.js');
      const svg=energyChart(Array.from({length:48},(_,i)=>({source:'Test',spin:i%2?'α':'β',homo:i%2?-10000.25:-2.1e-10,
        lumo:0.0012,gap:i%2?10000.2512:.00120000021,medium:lang.tr('介质待核对'),candidate:i%3===0,review:i%4?[]:['state']})));
      document.querySelector('.mo-comparison .mo-scroll svg').replaceWith(svg);
    },code);
    for(const [width,theme] of [[1060,'light'],[510,'dark']]){
      await p.setViewportSize({width,height:720});
      await p.evaluate(t=>{document.documentElement.dataset.theme=t},theme);await frame();
      assert.deepEqual((await chart.evaluate(inspect)).errors,[],code+' '+theme);
      assert(await view.evaluate(e=>e.scrollWidth<=e.clientWidth+1),code+' '+width);
      const caption=await chart.getAttribute('aria-label');
      assert.match(caption,/37.*48|48.*37/);
      if(code!=='zh-CN')assert(!caption.includes('图示第'),code);
      if(code==='zh-CN'&&theme==='dark')await shot('energy-48-narrow');
    }
  }
  await p.evaluate(()=>lang.useLanguage('zh-CN',false));
  await p.keyboard.press('Escape');await pane.waitFor({state:'detached'});
  await p.evaluate(()=>{io.addMolToDoc(a.doc,io.smilesToMol('O'));a.editor.fit();a.ui.refresh()});
  await p.locator('#menubar button').getByText('分析',{exact:true}).click();
  await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
  await p.locator('.notebook [data-tab=calculations]').click();
  const spin=p.locator('.qc-lab [aria-description="2S + 1"]');
  assert.match(await spin.evaluate(el=>el.closest('label').textContent),/自旋多重度（2S \+ 1）/);
  assert.equal(await spin.getAttribute('aria-label'),'自旋多重度');
  for(const code of codes){
    if(code!=='zh-CN'){
      await p.keyboard.press('Escape');await spin.waitFor({state:'detached'});
      await p.evaluate(async code=>{await lang.useLanguage(code,false);a.ui.menuActions().find(x=>x.cmd==='book').run()},code);
      await p.locator('.notebook [data-tab=calculations]').click();
    }
    for(const [width,theme] of [[510,'dark'],[1060,'light']]){
      await p.setViewportSize({width,height:720});await p.evaluate(t=>{document.documentElement.dataset.theme=t},theme);await frame();
      assert(await spin.evaluate(el=>{
        const label=el.closest('label');
        return label.textContent.includes(el.getAttribute('aria-label'))&&label.textContent.includes('2S + 1')&&
          [label,label.closest('.qc-inputs'),label.closest('.qc-lab')].every(x=>x.scrollWidth<=x.clientWidth+1);
      }),code+' '+width);
    }
  }
  console.log('Energy chart: menu, 49 rows, 48-row rollover, 12-row window, spin pairs, candidate exclusion, TSV, 20 chart + 20 deck layout checks and QC numeric display passed.');
}
probe(run,{secure:true,width:1150,height:760,scale:Number(process.env.OD_CHART_SCALE||1.25)})
  .catch(e=>{console.error(e);process.exitCode=1});
