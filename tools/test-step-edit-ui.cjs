const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(async()=>{
    const {reactionDrawing}=await import('./js/reaction-input.js');
    const {routeSource}=await import('./js/route-source.js');
    const {planRoute,applyRoute}=await import('./js/route-layout.js');
    const {buildScene}=await import('./js/render.js');
    const d=reactionDrawing(['CCO>>CC=O>>CC(=O)O>>CC(=O)OC']).doc;
    applyRoute(d,planRoute(routeSource(d,buildScene(d)),{width:162,gap:8,wrap:'end'}));
    for(const arrow of d.arrows.values())delete arrow.rxn;
    d.touch();
    if(!a.loadFileData({Name:'rows.chemdoc',Text:JSON.stringify(d.toJSON())}))throw Error('synthetic route');
    a.editor.clearSelection();a.editor.fit();a.ui.refresh();
    window.pick=(r,t)=>{
      const ed=a.editor;ed.clearSelection(false);
      if(t)ed.sel.texts.add(t);
      if(r)ed.sel.arrows.add(r);
      ed.selectionChanged();ed.requestRender();a.ui.refresh();
    };
    window.arrowId=[...a.doc.arrows.keys()][0];
    window.action=id=>a.ui.menuActions().find(x=>x.cmd===id).run();
  });await frame();
  const original=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  await p.evaluate(()=>action('review'));
  const first=p.locator('.step-row').first();
  assert.match(await first.innerText(),/跨行.*按图中位置推断/);
  await first.getByText('反应计量表…',{exact:true}).click();await frame();
  const roles=()=>p.locator('.lab-view tbody tr').evaluateAll(rs=>rs.map(r=>r.querySelector('select').value));
  assert.deepEqual(await roles(),['in','out']);
  assert.match(await p.locator('.lab-info').innerText(),/按路线位置/);
  assert(!await p.locator('.lab-keep').isChecked());
  await p.keyboard.press('Escape');await frame();
  assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),original);
  await p.evaluate(()=>{pick(arrowId);action('table');});
  await p.locator('.lab-bar select').first().selectOption('step');await frame();
  assert.deepEqual(await roles(),['in','out']);
  await p.keyboard.press('Escape');await frame();
  const snap=()=>p.evaluate(()=>a.doc.texts.get(tid));
  await p.evaluate(()=>{
    const t=a.doc.addText(23,-25,'Pd, 25 °C',{align:'left',size:11,color:'#405060'});
    window.tid=t.id;pick(arrowId,tid);
  });await frame();
  const link=p.locator('#inspector .caption-links');
  const before=await snap();
  await link.getByText('设为上方条件',{exact:true}).click();await frame();
  const attached=await snap(),id=await p.evaluate(()=>arrowId);
  assert.deepEqual(attached.arrowAnchor,{id,side:'above'});
  for(const k of ['size','color','align','text'])assert.equal(attached[k],before[k]);
  await p.evaluate(()=>a.history.undo());assert.deepEqual(await snap(),before);
  await p.evaluate(()=>a.history.redo());await frame();
  await p.evaluate(()=>{
    const r=a.doc.arrows.get(arrowId);r.x2+=48;a.doc.touchGeometry();
    const t=a.doc.addText(10,-32,'test',{align:'left'});pick(arrowId,t.id);
  });await frame();
  assert(Math.abs((await snap()).x-attached.x-24)<.01);
  assert(await link.getByText('设为上方条件',{exact:true}).isDisabled());
  await p.evaluate(()=>pick(null,tid));await frame();
  const linked=await snap();await link.getByText('解除与箭头的关联',{exact:true}).click();await frame();
  const loose=await snap();
  assert(!loose.arrowAnchor&&loose.text===linked.text&&loose.x===linked.x&&loose.y===linked.y);
  await p.evaluate(()=>a.history.undo());
  assert.deepEqual(await snap(),linked);
  // Step selection must include imported agents for the source to be
  // verifiable. They appear as excluded rows, never as reactants.
  await p.evaluate(async()=>{
    const {reactionDrawing}=await import('./js/reaction-input.js');
    const d=reactionDrawing(['CCO>O>CC=O','CC=O>>CC(=O)O']).doc;
    if(!a.loadFileData({Name:'agent.chemdoc',Text:JSON.stringify(d.toJSON())}))throw Error('agent');
    window.arrowId=[...a.doc.arrows.keys()][0];pick(arrowId);action('review');
  });await frame();
  await first.getByText('反应计量表…',{exact:true}).click();await frame();
  assert.deepEqual((await roles()).sort(),['in','omit','out']);
  assert.equal(await p.locator('.lab-view tr.is-omitted .lab-amount').count(),1);
  await p.keyboard.press('Escape');await frame();
  await p.evaluate(()=>{pick(arrowId);action('table');});
  await p.locator('.lab-bar select').first().selectOption('step');await frame();
  assert.deepEqual((await roles()).sort(),['in','omit','out']);
  await p.keyboard.press('Escape');await frame();
  await p.evaluate(async()=>{
    const {reactionDrawing}=await import('./js/reaction-input.js');
    const {readMeasurements}=await import('./js/worksheet-data.js');
    const {routeReview}=await import('./js/route-review.js');
    const {savedYield}=await import('./js/yield-status.js');
    const d=reactionDrawing(['CC(O)O>>CC=O.O']).doc;
    const [s]=routeReview(d,null,{details:true}).steps;
    d.measurements=readMeasurements(d,s.work.map(r=>({step:s.id,role:r.role,ids:r.atoms,coeff:'1',
      amount:r.role==='in'?'1':r.atoms.length>1?'0.75':'',unit:'mmol',strength:'',purity:'100'})));
    const y=savedYield(d,d.arrows.get(s.id));
    const t=d.addText(0,0,y.value,{arrowAnchor:{id:s.id,side:'below'},parts:[0,0,0,y.value.length,0],align:'center'});
    d.yieldLinks=[{step:s.id,id:t.id,value:y.value,ids:y.ids}];d.touchGeometry();
    if(!a.loadFileData({Name:'yield.chemdoc',Text:JSON.stringify(d.toJSON())}))throw Error('yield');
    window.arrowId=s.id;pick(arrowId);
  });await frame();
  const loaded=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  await p.locator('#inspector .arrow-reverse').click();await frame();
  await p.evaluate(()=>action('review'));await frame();
  assert.match(await first.innerText(),/收率来源已变化/);
  assert.match(await first.innerText(),/请核对箭头方向/);
  assert.equal(await first.getByText('反应中心…',{exact:true}).count(),0);
  await first.getByText('反应计量表…',{exact:true}).click();await frame();
  assert.match(await p.locator('.lab-status').innerText(),/请核对箭头方向/);
  assert.equal(await p.locator('.lab-result').innerText(),'待核对');
  assert(await p.locator('.lab-dialog .dfoot button').first().isDisabled());
  assert.doesNotMatch(await p.locator('.lab-view').innerText(),/75\.0/);
  const amounts=()=>p.locator('.lab-amount').evaluateAll(es=>es.map(e=>e.value));
  const assigned=await amounts();assert.deepEqual([...assigned].sort(),['','0.75','1']);
  await p.getByText('交换反应方向',{exact:true}).click();await frame();
  assert.doesNotMatch(await p.locator('.lab-status').innerText(),/请核对箭头方向/);
  assert.deepEqual(await amounts(),assigned);
  await p.getByText('交换反应方向',{exact:true}).click();await frame();
  assert.match(await p.locator('.lab-status').innerText(),/请核对箭头方向/);
  await p.keyboard.press('Escape');await frame();
  await p.evaluate(()=>a.history.undo());await frame();
  assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),loaded);
  await p.evaluate(()=>{pick(arrowId);action('table');});await frame();
  assert.match(await p.locator('.lab-view').innerText(),/75\.0/);
  assert.deepEqual(await amounts(),assigned);
  await p.keyboard.press('Escape');await frame();
  console.log('Imported agents, reversed worksheet, stale yield protection and undo passed.');
  // Exercise the layout dialog, the inspector, actual native serialization
  // and both exchange encoders in one continuous sequence.
  const layout=p.locator('.dialog:has(.reaction-arrange)');
  const totalWidth=layout.getByLabel('总宽',{exact:true});
  const confirm=layout.getByRole('button',{name:'应用排版'});
  const openLayout=async()=>{
    await p.evaluate(()=>{pick();a.editor.svg.focus();});
    await p.keyboard.press('Control+Shift+x');await layout.waitFor();await frame();
  };
  const exchange=()=>p.evaluate(async()=>{
    const {makeCdxml,makeCdx}=await import('./js/exporter.js');
    const {cdxToCdxml}=await import('./js/cdx.js');
    const sides=xml=>[...new DOMParser().parseFromString(xml,'application/xml').getElementsByTagName('step')].map(t=>
      ['Reactants','Products','AtomMap'].map(k=>t.getAttribute('ReactionStep'+k)));
    return [sides(makeCdxml(a.doc)),sides(cdxToCdxml(makeCdx(a.doc)))];
  });
  for(const [s,cm,wrap,align,gap] of [
    ['[CH3:1]CCC>>[CH4:1]>>O','2.75','end','center','9'],
    ['CCO>>CC=O>>CC(=O)O','2.5','start','left','8']
  ]){
    await p.evaluate(async s=>{
      const {reactionDrawing}=await import('./js/reaction-input.js');
      const doc=reactionDrawing([s]).doc;
      if(!a.loadFileData({Name:'sequence.chemdoc',Text:JSON.stringify(doc.toJSON())}))throw Error('sequence');
      a.editor.fit();a.ui.refresh();
    },s);await frame();
    const initial=await exchange();
    assert.deepEqual(initial[0],initial[1]);assert.equal(initial[0].length,2);
    const untouched=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
    await openLayout();
    await totalWidth.selectOption('own');await layout.getByLabel('总宽 (cm)').fill(cm);
    await layout.getByLabel('间距 (pt)').fill(gap);
    await layout.getByLabel('换行方式').selectOption(wrap);
    await layout.getByLabel('对齐',{exact:true}).selectOption(align);await frame();
    assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),untouched);
    assert(await confirm.isEnabled());await confirm.click();await frame();
    assert.deepEqual(await exchange(),initial);
    await p.evaluate(()=>{a.editor.fit();pick(a.doc.arrows.keys().next().value);});await frame();
    await p.locator('#inspector .arrow-reverse').click();await frame();
    const turned=await exchange();
    assert.deepEqual(turned[0],turned[1]);assert.deepEqual(turned[0][1],initial[0][1]);
    const [lhs,rhs,map]=initial[0][0];
    assert.deepEqual(turned[0][0],[rhs,lhs,map?map.trim().split(/\s+/).reverse().join(' '):null]);
    await p.evaluate(async()=>{
      const {nativeText}=await import('./js/native-file.js'),{Doc}=await import('./js/model.js');
      const text=nativeText(a.doc,Doc.fromJSON);
      if(!a.loadFileData({Name:'reopened.chemdoc',Text:text}))throw Error('reopen');
      a.editor.fit();a.ui.refresh();
    });await frame();
    assert.deepEqual(await exchange(),turned);
    const before=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
    await openLayout();await totalWidth.selectOption('none');await frame();
    assert(await confirm.isEnabled());await confirm.click();await frame();
    assert.deepEqual(await exchange(),turned);
    assert.notEqual(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),before);
    await p.evaluate(()=>a.history.undo());await frame();
    assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),before);
    await p.evaluate(()=>a.history.redo());await frame();
    assert.deepEqual(await exchange(),turned);
  }
  console.log('Narrow and centred steps kept CDXML and CDX sides on reverse, reopen, reflow and undo.');
  // A previously saved horizontal arrow between two rows is ambiguous.
  // Neither the preview nor automatic widening can decide it for the user.
  // A leading or trailing + on a wrapped line must not become a second
  // separator after opening the file and returning to a single row.
  for(const [smiles,cm,expected,gap='9'] of [
    ['CC(=O)OCC.CCCCCCCCCCO>>CCO.CC(=O)OCCCCCCCCCC','5.5',2],
    ['CCCCCCCCCCOC(=O)CCCCCCCCC.O>>CCCCCCCCCCO.CCCCCCCCCC(=O)O','9',2],
    ['CCCCCCCCCCCC=C.O>>CCCCCCCCCCCCCO','6.5',1],
    ['CCCCCCCCCCCCCCCCCCCC.O>>CCCCCCCCCCO.CCCCCCCCCC','8.5',2],
    ['CCCCCCCCCCC=CCCCC.O>Cl.N>CCO.O','10',3,'100']
  ]){
    const marks=()=>p.evaluate(()=>[...a.doc.texts.values()].filter(t=>t.text==='+').map(t=>t.id));
    await p.evaluate(async smiles=>{
      const {reactionDrawing}=await import('./js/reaction-input.js');
      const d=reactionDrawing([smiles]).doc;
      if(!a.loadFileData({Name:'sums.chemdoc',Text:JSON.stringify(d.toJSON())}))throw Error('sums');
      a.editor.fit();a.ui.refresh();
    },smiles);await frame();
    const original=await marks();assert.equal(original.length,expected);
    await openLayout();await totalWidth.selectOption('own');
    await layout.getByLabel('总宽 (cm)').fill(cm);
    await layout.getByLabel('间距 (pt)').fill(gap);
    await layout.getByLabel('换行方式').selectOption('start');
    await layout.getByLabel('对齐',{exact:true}).selectOption('left');await frame();
    assert(await confirm.isEnabled());await confirm.click();await frame();
    await p.evaluate(async()=>{
      const {nativeText}=await import('./js/native-file.js'),{Doc}=await import('./js/model.js');
      if(!a.loadFileData({Name:'sums-reopen.chemdoc',Text:nativeText(a.doc,Doc.fromJSON)}))throw Error('sums reopen');
      a.editor.fit();a.ui.refresh();
    });await frame();
    const before=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
    await openLayout();await totalWidth.selectOption('none');await frame();
    assert.deepEqual(await marks(),original);
    assert(await confirm.isEnabled());await confirm.click();await frame();
    assert.deepEqual(await marks(),original);
    // Count and identity alone would miss a + left at the margin or
    // at an agent's old coordinates after the arrow returned to one row.
    assert(await p.evaluate(async()=>{
      const {buildScene}=await import('./js/render.js');
      const {atomsBox,separatorCentre,textBox}=await import('./js/arrange.js');
      const {analysisGroups}=await import('./js/stoichiometry.js');
      const d=a.doc,scene=buildScene(d);
      const boxes=analysisGroups(d).map(g=>atomsBox(d,scene,g.atoms));
      return [...d.texts.values()].filter(t=>t.text==='+').every(t=>{
        const box=textBox(d,scene,t.id),y=separatorCentre(t,scene);
        const near=boxes.filter(b=>Math.abs((b.y1+b.y2)/2-y)<d.style.bondLength*.5);
        return near.some(b=>b.x2<box.x1)&&near.some(b=>b.x1>box.x2);
      });
    }),smiles);
    const after=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
    assert.notEqual(after,before);
    await p.evaluate(()=>a.history.undo());await frame();
    assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),before);
    await p.evaluate(()=>a.history.redo());await frame();
    assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),after);
  }
  console.log('Wrapped separators survived native open, one-row layout, undo and redo.');
  console.log('Five real layouts placed every + between compounds on its own row.');
  const ambiguousBefore=await p.evaluate(async()=>{
    const {reactionDrawing}=await import('./js/reaction-input.js');
    const d=reactionDrawing(['[CH3:1][OH:2]>>[CH2:1]=[O:2]']).doc;
    const [r]=d.arrows.values();
    [r.x1,r.x2]=[r.x2,r.x1];
    for(const k of [0,2]){
      const ids=r.rxn[k].map(([id])=>id),b=d.atomBox(ids);
      for(const id of ids){
        const at=d.atoms.get(id);
        at.x+=(r.x1+r.x2-b.x1-b.x2)/2;
        at.y+=r.y1+(k-1)*3*d.style.bondLength-(b.y1+b.y2)/2;
      }
    }
    d.touchGeometry();
    if(!a.loadFileData({Name:'ambiguous.chemdoc',Text:JSON.stringify(d.toJSON())}))throw Error('ambiguous');
    a.editor.fit();a.ui.refresh();return JSON.stringify(a.doc.toJSON());
  });
  await openLayout();await totalWidth.selectOption('none');await frame();
  assert(await confirm.isDisabled());
  assert.match(await layout.locator('.grid-preview .err').innerText(),/无法确认反应方向/);
  await p.keyboard.press('Escape');await frame();
  assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),ambiguousBefore);
  console.log('Ambiguous legacy preview blocked before commit and the drawing was unchanged.');
  console.log('Reviewed continuation → worksheet, explicit scope, no implicit persistence, caption linking, occupied slot, resize and undo passed.');
});
