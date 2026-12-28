// Browser regression for the distinction between configurational candidates
// and conformers. The alkene coordinates are the output of GenerateConformers
// for FC=CF, count 3, RDKit 2026.09.3, MMFF94s, default seed (120449).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs');
const sample=name=>JSON.parse(fs.readFileSync('tools/fixtures/conformers/'+name+'.json','utf8'));
const alkene={
  engine:'2026.09.3',method:'MMFF94s',smiles:'FC=CF',unassigned:1,attempted:2,
  atoms:[['F',0,0],['C',0,0],['C',0,0],['F',0,0],['H',0,0],['H',0,0]],
  bonds:[[0,1,1],[1,2,2],[2,3,1],[1,4,1],[2,5,1]],
  conformers:[
    {xyz:[[1.659629,.166068,-.635611],[.629326,-.028117,.2067],[-.629326,.028117,-.2067],[-1.659629,-.166068,.635611],
      [.964734,-.225498,1.21338],[-.964734,.225498,-1.21338]],energy:.505697},
    {xyz:[[1.472741,.105522,.189599],[.488056,.046789,-.724812],[-.78822,-.052349,-.376444],[-1.172577,-.099962,.911657],
      [.879018,.090638,-1.729667],[-1.634881,-.104642,-1.043479]],energy:2.085558}
  ]
};
const acid=sample('achiral'),hexane=sample('hexane');
const dir=process.env.OPENDRAW_TEST_ORBITALS;
// Reuse two exact optimization jobs as a controlled pair of opposite
// configurations under the unassigned query. Never replay a result against
// a different coordinate set, solvent, charge, spin or optimization option.
const saved=dir?JSON.parse(fs.readFileSync(path.join(dir,'meta-geometry.json'),'utf8'))
  .filter(r=>['lactic-A','lactic-B'].includes(r.name))
  .sort((a,b)=>a.model.conformers[0].energy-b.model.conformers[0].energy):[];
if(dir){
  assert.equal(saved.length,2);
  for(const {model} of saved){assert.deepEqual(model.atoms,acid.atoms);assert.deepEqual(model.bonds,acid.bonds);}
}
probe(async({p,frame})=>{
  const codes=await p.evaluate(async({acid,hexane,alkene,saved})=>{
    window.lang=await import('./js/i18n.js');
    const models=[acid,hexane,alkene],exact=job=>JSON.stringify(job,Object.keys(job).concat('el','xyz').sort());
    window.drawing=(...indices)=>{
      const d=new D();
      indices.forEach((k,i)=>io.addMolToDoc(d,io.smilesToMol(models[k].smiles),{center:{x:i*370,y:0}}));
      a.replaceDoc(d);a.editor.fit();a.ui.refresh();
    };
    window.sent=[];window.hits=0;
    window.go={main:{App:{
      HasConformerRuntime:async()=>true,HasOrbitalRuntime:async()=>true,HasOrbitalEngine:async()=>true,
      GenerateConformers:async(_,s)=>JSON.stringify(models.find(m=>m.smiles===s)),
      GenerateOrbitalConformers:async(_,s)=>{
        const m=models.find(v=>v.smiles===s);
        if(!saved.length||m!==acid)return JSON.stringify(m);
        return JSON.stringify({...m,conformers:saved.map(({model})=>{
          const {xyz,energy}=model.conformers[0];return {xyz,energy};
        })});
      },
      CalculateOrbitals:async(_,raw)=>{
        const j=JSON.parse(raw);sent.push(j);
        const found=saved.find(v=>exact(j)===exact(v.job));
        if(found)hits++;
        return JSON.stringify(found?found.result:{error:'scope'});
      }
    }}};
    return Object.keys(lang.languages);
  },{acid,hexane,alkene,saved});
  const geo=p.locator('.conformer-pane'),menu=geo.locator('.conformer-which');
  const close=async()=>{await p.keyboard.press('Escape');await frame();};
  const translations=new Set(),descriptions=new Set();
  for(const [index,code] of codes.entries()){
    const words=await p.evaluate(async({code,index})=>{
      await lang.useLanguage(code,false);
      drawing(index%2?2:0);a.ui.menuActions().find(v=>v.cmd==='shape').run();
      return ['生成构象','候选','候选可能对应不同立体异构体，不显示相对构象能。','导出 SDF…','导出 XYZ…'].map(s=>lang.tr(s));
    },{code,index});
    const button=i=>geo.getByRole('button',{name:words[i],exact:true});
    await button(0).click();await menu.locator('option').nth(1).waitFor({state:'attached'});
    assert.equal(await menu.getAttribute('aria-label'),words[1]);
    assert((await menu.locator('option').allTextContents()).every(s=>s.includes(words[1])));
    for(const i of [0,1]){
      await menu.selectOption(String(i));await frame();
      const status=await geo.locator('.conformer-state').textContent();
      assert(status.includes(words[1])&&!/ΔE|kcal\/mol/.test(status),status);
      assert((await geo.locator('.conformer-info').textContent()).includes(words[2]),code);
      assert(await button(3).isDisabled());assert(await button(4).isDisabled());
    }
    assert(await geo.evaluate(e=>e.scrollWidth<=e.clientWidth+1),code);
    translations.add(words[2]);await close();
    if(dir){
      const [run,job,now,all,notice]=await p.evaluate(()=>{
        drawing(0);a.ui.menuActions().find(v=>v.cmd==='orbital').run();
        return ['计算','任务','当前候选','全部候选','构型未定。仅可导出标为候选的坐标或输入文件。'].map(s=>lang.tr(s));
      });
      const mo=p.locator('.orbital-pane');
      await mo.getByLabel(job,{exact:true}).selectOption('opt');
      await mo.getByRole('button',{name:run,exact:true}).click();
      await mo.locator('.mo-result:not([hidden])').waitFor();
      assert((await mo.innerText()).includes(words[2]),code);
      assert((await mo.locator('.mo-state').textContent()).includes(notice),code);
      assert((await mo.locator('.mo-geometry-title').textContent()).includes(words[1]),code);
      assert.deepEqual(await mo.locator('option[value=one],option[value=confs]').allTextContents(),[now,all]);
      assert(await mo.evaluate(e=>e.scrollWidth<=e.clientWidth+1),code);
      descriptions.add(notice);await close();
    }
  }
  assert.equal(translations.size,codes.length);
  if(dir){
    assert.equal(descriptions.size,codes.length);
    assert.equal(await p.evaluate(()=>hits),codes.length);
    await p.evaluate(()=>{window.hits=0;window.sent=[];});
  }
  await p.evaluate(async()=>{await lang.useLanguage('zh-CN',false);drawing(1);a.ui.menuActions().find(v=>v.cmd==='shape').run();});
  await geo.getByText('生成构象',{exact:true}).click();await menu.selectOption('1');
  assert.match(await geo.locator('.conformer-state').textContent(),/ΔE .+ kcal\/mol/);
  assert(!/候选/.test(await menu.innerText()));await close();
  const pane=p.locator('.orbital-pane'),control=name=>pane.getByLabel(name,{exact:true});
  const button=name=>pane.getByRole('button',{name,exact:true});
  await p.evaluate(()=>{drawing(0,1,2);a.ui.menuActions().find(v=>v.cmd==='orbital').run();});
  await pane.getByText('计算选项',{exact:true}).click();
  const modes=async()=> (await control('计算范围').locator('option').allTextContents()).slice(0,2);
  const run=async()=>{
    await button('计算').click();await probe.until(p,()=>!document.querySelector('.mo-primary-controls select').disabled);
  };
  const verify=async candidate=>{
    const list=control(candidate?'候选':'构象');
    await list.waitFor();
    const labels=await list.locator('option').allTextContents();
    assert(labels.length>1&&labels.every(s=>candidate?s.includes('候选')&&!s.includes('ΔE'):s.includes('ΔE')&&!s.includes('候选')));
    assert.deepEqual(await modes(),candidate?['当前候选','全部候选']:['当前构象','全部构象']);
    assert.equal((await pane.innerText()).includes('构象编号按起始力场能量排序'),!candidate);
    assert.equal((await pane.innerText()).includes('不同立体异构体'),candidate);
  };
  await control('任务').selectOption('opt');await control('计算范围').selectOption('confs');
  await run();await verify(true);
  if(dir){
    assert.equal(await p.evaluate(()=>hits),2);
    assert.match(await pane.locator('.mo-geometry-title').textContent(),/候选.*优化后/);
    assert.match(await pane.locator('.mo-state').textContent(),/构型未定/);
    const labels=await pane.locator('.mo-comparison tbody tr td:nth-child(2)').allTextContents();
    assert.equal(labels.length,2);assert(labels.every(s=>s.includes('候选')));
    assert(await pane.locator('.mo-export-comparison').isDisabled());
    assert(await button('添加到档案').isDisabled());
    for(const type of ['tsv','odmo','left','right','png'])assert(await control('导出').locator('option[value="'+type+'"]').isDisabled());
    await control('导出').selectOption('xyz');assert(await button('导出…').isDisabled());
    await control('按未定构型候选导出').check();assert(await button('导出…').isEnabled());
  }
  // Exercise switching even when the numerical step is deliberately refused.
  // Neither the candidate warning nor the force-field scale may leak across.
  for(const [n,provisional] of [['2',false],['3',true],['2',false]]){
    await control('结构').selectOption(n);await run();await verify(provisional);
  }
  await close();
  console.log(codes.length+' languages, R/S and E/Z candidates, assigned conformer controls and target switches passed.');
  console.log(dir?'Two exact optimization replays and localized orbital warnings passed.':
    'Set OPENDRAW_TEST_ORBITALS to include optimization replays and localized orbital warnings.');
},{secure:true,width:1280,height:810,scale:1});
