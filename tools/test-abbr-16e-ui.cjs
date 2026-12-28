// Exercise the real canvas, menus, downloads and file chooser. OD_ABBR_BASELINE
// can point at a read-only 16D tree for the comparison; ordinary runs test E.
const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');
const base=!!process.env.OD_ABBR_BASELINE, root=path.resolve(process.env.OD_ABBR_BASELINE||path.join(__dirname,'..'));
const proof=process.env.OD_ABBR_PROOF, tag=base?'16D':'16E';
const sample='CC(C)(C)OC(=O)N[C@@H](CO[Si](C)(C)C(C)(C)C)C(=O)OC';
const log={candidate:tag,input:sample,actions:[],evidence:[]};
probe(async({p,frame,closeSavedTab})=>{
  if(proof)await fs.mkdir(proof,{recursive:true});
  const saveProof=async(name,data)=>{if(proof)await fs.writeFile(path.join(proof,tag+'-'+name),data);};
  const shot=async(name,selector='.canvas-svg')=>{if(proof)await saveProof(name+'.png',await p.locator(selector).first().screenshot({animations:'disabled'}));};
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const fit=async()=>{await key('Control+a');await key('Control+2');await key('Escape');};
  const draw=async (smiles,n)=>{
    await key('Escape');await key('Control+n');await key('Control+i');
    await p.locator('.dialog textarea').fill(smiles);await p.locator('.dialog .dfoot .primary').click();
    await probe.until(p,n=>a.doc.atoms.size===n&&!a.history.pending,n);
    await fit();
  };
  const state=()=>p.evaluate(async()=>{
    const d=a.doc,{smiles,inchi,key}=io.identifiers(d);
    const {summarize}=await import('./js/chem.js'),s=summarize(d);
    const {recordStale}=await import('./js/identity.js');
    return JSON.parse(JSON.stringify({doc:d.toJSON(),smiles,inchi,key,exact:s.masses.exact,formula:s.total.counts,
      stale:d.usedRecords().map(r=>recordStale(d,r)),selected:[...a.editor.selectedAtomIds()],
      mark:a.history.position(),undo:a.history.undoStack.length,redo:a.history.redoStack.length,dirty:a.dirty}));
  });
  const checkIdentity=(before,after)=>{
    for(const k of ['smiles','inchi','key','formula','stale'])assert.deepEqual(after[k],before[k],k);
    assert.ok(Math.abs(after.exact-before.exact)<1e-8);
    assert.deepEqual(after.doc.bonds.filter(b=>b.stereo),before.doc.bonds.filter(b=>b.stereo));
    assert.deepEqual(after.doc.records,before.doc.records);
  };
  const at=async(i,j=i)=>p.evaluate(([i,j])=>{
    const d=a.doc,ed=a.editor,r=ed.svg.getBoundingClientRect(),u=d.atoms.get(i),v=d.atoms.get(j);
    const pt=ed.toScreen({x:(u.x+v.x)/2,y:(u.y+v.y)/2});
    return [r.left+pt.x,r.top+pt.y];
  },[i,j]);
  const marquee=async ids=>{
    const points=await Promise.all(ids.map(i=>at(i))), x=points.map(pt=>pt[0]),y=points.map(pt=>pt[1]);
    await p.mouse.move(Math.min(...x)-14,Math.min(...y)-14);await p.mouse.down();
    await p.mouse.move(Math.max(...x)+14,Math.max(...y)+14,{steps:10});await p.mouse.up();await frame();
    assert.deepEqual((await state()).selected.sort((a,b)=>a-b),ids);
  };
  const choose=async label=>{
    await p.locator('#menubar button').getByText('结构',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('缩写基团',{exact:true}).hover();
    await p.locator('#popups .mi-label').getByText(label,{exact:true}).click();await frame();
  };
  const command=async(i,j)=>{
    await p.mouse.click(...await at(i,j),{button:'right'});
    await p.locator('#popups .mi-label').getByText('识别末端缩写…',{exact:true}).click();await frame();
  };
  const ok=async()=>{await p.locator('.dialog .dfoot .primary').click();await frame();};
  const choices=async()=>p.locator('.abbr-terminal option').allTextContents();
  const download=async(name,format)=>{
    if(format){await key('Control+e');await p.locator('.dialog select').first().selectOption(format);}
    const event=p.waitForEvent('download');
    if(format)await ok();else await key('Control+s');
    const data=await fs.readFile(await (await event).path());
    await saveProof(name,data);return data;
  };
  const open=async(buffer,n,ext='chemdoc')=>{
    await p.waitForFunction(()=>a.tabs.available());
    const event=p.waitForEvent('filechooser');await key('Control+o');
    await (await event).setFiles({name:'protected-amino-acid.'+ext,mimeType:'application/octet-stream',buffer});
    await probe.until(p,n=>a.doc.atoms.size===n&&!a.history.pending,n);await frame();await fit();
  };
  const setEngine=async enabled=>p.evaluate(async enabled=>{
    // The only fault injection: remove the engine from this isolated page.
    const rd=await import('./js/rdkit.js');
    if(!enabled)window.testRD=rd.rdkit();
    rd.setRDKit(enabled?window.testRD:null);
  },enabled);
  // Synthetic source files: construct a detached document only. Every
  // operation on the active drawing still goes through a real UI control.
  const fixture=async (source,kind)=>Buffer.from(await p.evaluate(async([source,kind])=>{
    const d=D.fromJSON(source),ids=[...d.atoms.keys()];
    const {nativeText}=await import('./js/native-file.js');
    if(kind==='record'){
      const {makeSrc}=await import('./js/identity.js');
      const rec=d.addRecord('Protected serine',[['FORMULA','C15H31NO5Si'],['Notes','synthetic']]);
      for(const atom of d.atoms.values()){atom.rec=rec.id;atom.grp=8;}
      d.addText(-20,78,'M7',{grp:8});
      d.touch();
      rec.src=makeSrc(d,ids,{via:'lookup',fields:['FORMULA'],nameAuto:true,props:rec.props,recId:rec.id});
    }else if(kind==='measured'){
      const {readMeasurements}=await import('./js/worksheet-data.js');
      d.measurements=readMeasurements(d,[{step:0,ids,role:'in',amount:'25.0',unit:'mg',coeff:'1',strength:'',purity:'100'}]);
    }else{
      const out=d.insertFragment(d.extract({atoms:ids}),186,0);
      const pairs=list=>list.map((id,i)=>[id,kind==='full'||ids[i]===9?i+1:0]);
      d.addArrow(58,0,125,0,{rxn:[pairs(ids),[],pairs(out.atoms)]});
    }
    d.touch();return nativeText(d,raw=>D.fromJSON(raw));
  },[source,kind]));
  const manual=async text=>{
    await choose('收起为缩写…');
    await p.keyboard.type(text);await key('Enter');
  };
  const selectAtoms=async ids=>{
    await p.mouse.click(...await at(ids[0]));await frame();await p.keyboard.down('Shift');
    try{for(const id of ids.slice(1)){await p.mouse.click(...await at(id));await frame();}}
    finally{await p.keyboard.up('Shift');}
    assert.deepEqual((await state()).selected.sort((a,b)=>a-b),ids);
  };
  await draw(sample,22);
  const start=await state();
  assert.match(start.smiles,/@/);assert.equal(start.doc.bonds.filter(b=>b.stereo).length,1);
  await download('before.svg','svg');await shot('before');
  if(base){
    await p.mouse.click(...await at(6,8));await frame();await choose('收起为缩写…');
    assert.equal(await p.locator('.dialog').count(),0);
    assert.match(await p.locator('#toasts').innerText(),/请选中只有一根单键/);
    await key('Escape');assert.deepEqual((await state()).doc,start.doc);
    log.evidence.push('Selecting the joining bond alone was rejected.');
  }else{
    await p.mouse.click(...await at(6,8));await frame();await choose('识别末端缩写…');
    assert.match((await choices())[0],/^Boc /);assert.equal(await p.locator('.abbr-terminal svg').count(),2);
    await shot('preview','.dialog');
    await key('Escape');await key('Escape');assert.deepEqual(await state(),start);
    log.evidence.push('Single bond menu preview cancelled without edits or history.');
  }
  for(const [text,i,j,ids] of [['Boc',6,8,[1,2,3,4,5,6,7]],['TBS',11,12,[12,13,14,15,16,17,18]]]){
    const before=await state(), actions=[];
    if(base){
      await marquee(ids);actions.push('marquee');
      await manual(text);actions.push('menu-click','submenu-hover','command-click','type '+text,'Enter');
    }else{
      await command(i,j);actions.push('bond-right-click','command-click');
      assert.match((await choices())[0],new RegExp('^'+text+' '));
      assert.deepEqual((await state()).doc,before.doc);
      await ok();actions.push('confirm-click');
    }
    const after=await state();checkIdentity(before,after);
    assert.equal(after.doc.atoms.filter(q=>q.label===text).length,1);
    assert.equal(after.undo,before.undo+1);
    await key('Control+z');assert.deepEqual((await state()).doc,before.doc);
    await key('Control+y');assert.deepEqual((await state()).doc,after.doc);await key('Escape');
    log.actions.push({text,actions,count:actions.length,countIfPerCharacter:actions.length+(base?text.length-1:0)});
  }
  const result=await state();assert.equal(result.doc.atoms.length,10);
  await fit();await shot('after');
  const svg=await download('after.svg','svg');
  assert.match(svg.toString(),/Boc/);assert.match(svg.toString(),/TBS/);assert.match(svg.toString(),/<polygon/);
  const file=await download('after.chemdoc');await closeSavedTab();
  await open(file,10);const reopened=await state();checkIdentity(start,reopened);
  assert.deepEqual(reopened.doc,result.doc);
  assert.ok((await download('reopened.svg','svg')).equals(svg));
  const exchange=[];
  if(!base)for(const fmt of ['cdxml','cdx'])exchange.push([fmt,await download('protected.'+fmt,fmt)]);
  await choose('展开缩写基团');const expanded=await state();checkIdentity(start,expanded);
  assert.equal(expanded.doc.atoms.length,22);assert.ok(!expanded.doc.atoms.some(q=>q.label));
  await fit();await shot('expanded');await download('expanded.svg','svg');
  log.identity={smiles:result.smiles,key:result.key,exact:result.exact,formula:result.formula};
  log.evidence.push('Wedge, SMILES, InChI, formula and exact mass preserved. Reopened SVG identical. Both groups expanded.');
  if(!base){
    await command(11,12);
    assert.ok((await choices()).some(t=>t.startsWith('TBS ')),'expanded tetravalent silicon must be contractible again');
    await ok();checkIdentity(start,await state());
    log.evidence.push('Re-contracted TBS after explicit expansion at the same Si anchor.');
    for(const [fmt,bytes] of exchange){
      await key('Control+n');await open(bytes,10,fmt);
      const fileState=await state();
      for(const k of ['smiles','inchi','key','formula'])assert.deepEqual(fileState[k],result[k],fmt+' '+k);
      assert.deepEqual(fileState.doc.atoms.filter(q=>q.label).map(q=>q.label).sort(),['Boc','TBS']);
      assert.equal(fileState.doc.bonds.filter(b=>b.stereo==='wedge').length,1);
      await choose('展开缩写基团');const read=await state();
      assert.equal(read.smiles,result.smiles);assert.equal(read.doc.atoms.length,22);
      log.evidence.push(fmt+' exported and reopened in OpenDraw, verified labels, wedge, molecular identity and expansion.');
    }
  }
  await draw('CC(C)c1ccccc1',9);
  const prop=await state();assert.equal(prop.smiles,'CC(C)c1ccccc1');
  if(!base){
    await command(2,4);const list=await choices();
    assert.ok(list.some(t=>t.startsWith('iPr '))&&list.some(t=>t.startsWith('Ph '))&&!list.some(t=>t.startsWith('Pr ')));
    await p.locator('.abbr-terminal select').selectOption({index:1});await frame();
    assert.match(await p.locator('.abbr-terminal .chosen figcaption').innerText(),/Ph/);
    await ok();checkIdentity(prop,await state());assert.equal((await state()).doc.atoms.find(q=>q.label).label,'Ph');
    await key('Control+z');await key('Escape');assert.deepEqual((await state()).doc,prop.doc);
    log.evidence.push('Both ends disambiguated; nPr absent for iPr. Chosen Ph, restored.');
  }
  await marquee([1,2,3]);await setEngine(false);
  try{
    if(base)await manual('nPr');
    else{
      await choose('收起为缩写…');
      assert.equal(await p.locator('.dialog').count(),0);assert.match(await p.locator('#toasts').innerText(),/化学引擎/);
      await command(2,4);assert.equal(await p.locator('.dialog').count(),0);
    }
  }finally{await setEngine(true);}
  const fault=await state();
  if(base){assert.equal(fault.smiles,'CCCc1ccccc1');log.evidence.push('Reproduced nPr substitution for iPr with RDKit unavailable.');}
  else{
    assert.deepEqual(fault.doc,prop.doc);assert.equal(fault.mark,prop.mark);
    log.evidence.push('Unavailable engine rejected both contraction paths.');
    await key('Escape');await marquee([1,2,3]);await manual('nPr');
    assert.equal(await p.locator('.dialog').count(),1);assert.deepEqual((await state()).doc,prop.doc);
    await key('Escape');await key('Escape');
  }
  await open(await fixture(start.doc,'full'),44);
  const mapped=await state();
  assert.equal(mapped.doc.arrows[0].rxn[0].length,22);
  await marquee([1,2,3,4,5,6,7]);await manual('Boc');
  if(base){
    assert.equal((await state()).doc.arrows[0].rxn,undefined);
    log.evidence.push('Reproduced lost reaction mapping after manual contraction.');
    await key('Control+z');assert.deepEqual((await state()).doc,mapped.doc);
  }else{
    assert.match(await p.locator('.dialog').innerText(),/反应映射/);
    assert.deepEqual((await state()).doc,mapped.doc);await key('Escape');await key('Escape');
    await command(6,8);assert.equal(await p.locator('.dialog').count(),0);
    assert.match(await p.locator('#toasts').innerText(),/反应映射/);
    assert.deepEqual(await state(),mapped);
    log.evidence.push('Both paths declined numbered atoms with reaction mapping, history intact.');
  }
  await open(await fixture(result.doc,'measured'),10);
  const measured=await state();assert.equal(measured.doc.measurements[0].amount,'25.0');
  await choose('展开缩写基团');
  if(base){
    assert.equal((await state()).doc.measurements,undefined);
    log.evidence.push('Reproduced lost worksheet after expansion.');
  }else{
    assert.deepEqual(await state(),measured);assert.match(await p.locator('#toasts').innerText(),/计量数据/);
    log.evidence.push('Measured participant expansion safely declined without invalidating the worksheet.');
  }
  if(!base){
    await key('Control+n');await open(await fixture(start.doc,'partial'),44);
    const unnumbered=await state(),numbers=d=>d.doc.arrows[0].rxn.map(part=>part.filter(([,n])=>n));
    await command(6,8);await ok();
    const hidden=await state();assert.deepEqual(numbers(hidden),numbers(unnumbered));assert.equal(hidden.doc.arrows[0].rxn[0].length,16);
    const mappedFile=await download('partial-map.chemdoc');await closeSavedTab();await open(mappedFile,38);
    assert.deepEqual((await state()).doc,hidden.doc);
    await choose('展开缩写基团');const recovered=await state();checkIdentity(unnumbered,recovered);
    assert.deepEqual(numbers(recovered),numbers(unnumbered));assert.equal(recovered.doc.arrows[0].rxn[0].length,22);
    assert.deepEqual(recovered.doc.arrows[0].rxn[0].map(([i])=>i).sort((a,b)=>a-b),
      await p.evaluate(()=>a.doc.fragmentOf(6).sort((a,b)=>a-b)));
    log.evidence.push('Unnumbered terminal group contracted and expanded while mapped backbone and participant membership were preserved.');
    await open(await fixture(start.doc,'record'),22);
    await key('Control+a');await key('Control+2');
    const h=await p.locator('.tilt-handle circle').boundingBox(),x=h.x+h.width/2,y=h.y+h.height/2;
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+35,y+32,{steps:9});await frame();
    await p.mouse.up();await frame();await key('Escape');
    const tilted=await state();assert.ok(tilted.doc.atoms.every(q=>q.tilt));assert.deepEqual(tilted.stale,[false]);
    await command(6,8);await ok();const smaller=await state();checkIdentity(tilted,smaller);
    assert.equal(smaller.doc.atoms.length,16);
    for(const q of smaller.doc.atoms){
      const ref=tilted.doc.atoms.find(a=>a.id===q.id);
      for(const key of ['x','y','tilt','rec'])assert.deepEqual(q[key],ref[key]);
    }
    const tiltedSvg=await download('record-tilt.svg','svg'),tiltedFile=await download('record-tilt.chemdoc');
    await closeSavedTab();await open(tiltedFile,16);
    const loaded=await state();assert.deepEqual(loaded.doc,smaller.doc);checkIdentity(tilted,loaded);
    assert.ok((await download('record-tilt-reopened.svg','svg')).equals(tiltedSvg));
    await choose('展开缩写基团');const expandedRecord=await state();checkIdentity(tilted,expandedRecord);
    assert.equal(expandedRecord.doc.atoms.length,22);assert.ok(expandedRecord.doc.atoms.every(q=>q.rec===1 && q.grp===8 && q.tilt));
    assert.deepEqual(expandedRecord.doc.texts,tilted.doc.texts);
    log.evidence.push('Tilt handle, protected record, coordinates, reloaded native document, SVG and re-expansion verified.');
    await draw('OCC[C@H](F)Cl',6);const custom=await state();
    await selectAtoms([4,5,6]);await choose('收起为缩写…');await p.keyboard.type('Cfx');
    await setEngine(false);
    try{
      await ok();assert.match(await p.locator('.dialog').innerText(),/化学引擎/);
      assert.deepEqual((await state()).doc,custom.doc);
      assert.ok(!await p.evaluate(()=>localStorage.getItem('ss.nicknames')?.includes('Cfx')));
    }finally{await setEngine(true);}
    await ok();const contracted=await state();
    assert.equal(contracted.smiles,custom.smiles);assert.ok(contracted.doc.atoms.find(q=>q.label==='Cfx')?.nick);
    const customFile=await download('custom.chemdoc');await closeSavedTab();
    await open(customFile,4);assert.equal((await state()).smiles,custom.smiles);
    await choose('展开缩写基团');assert.equal((await state()).smiles,custom.smiles);
    log.evidence.push('Custom stereo group, engine lost after preview, no library write on failure, retry, reopen and expand.');
    await draw('CCO',3);await p.mouse.click(...await at(1));await frame();await key('Enter');
    await p.keyboard.type('R');await key('Enter');await key('Control+a');
    const rTemplate=await state();assert.equal(rTemplate.doc.atoms[0].label,'R');
    await manual('LinkA');assert.deepEqual((await state()).doc,rTemplate.doc);
    assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('ss.nicknames')||'[]').some(x=>x.name==='LinkA'&&x.def.atoms.length===2)));
    log.evidence.push('Independent R-marked template stored without changing the original drawing.');
    if(process.env.OD_ABBR_LANGS){
      await p.setViewportSize({width:960,height:600});await frame();await draw('CC(=O)Oc1ccccc1',10);
      const original=await state();
      log.languages=[];
      for(const code of ['zh-CN','zh-TW','en','ja','ko','de','fr','es','pt','ru']){
        if(await p.locator('html').getAttribute('lang')!==code){
          await p.locator('#menubar button').nth(2).click();
          await p.getByText(/Language…$/i).first().click();
          await p.locator('[data-locale="'+code+'"]').click();
          await p.waitForFunction(lang=>document.documentElement.lang===lang&&!a.ui.modal,code);await frame();
        }
        const [cmd,title]=await p.evaluate(async()=>{
          const {tr}=await import('./js/i18n.js');
          return [tr('识别末端缩写…'),tr('收起为缩写')];
        });
        await p.mouse.click(...await at(4,5),{button:'right'});
        await p.locator('#popups .mi-label').getByText(cmd,{exact:true}).click();await frame();
        const dialog=p.locator('.dialog');
        assert.equal(await dialog.locator('h2').innerText(),title);
        const labels=await choices();
        assert.match(labels[0],/^OAc /);assert.ok(labels.some(t=>t.startsWith('Ph ')));
        if(!code.startsWith('zh')) assert.notEqual(cmd,'识别末端缩写…');
        assert.ok(await dialog.evaluate(el=>{
          const inner=el.querySelector('.dbody'),preview=el.querySelector('.abbr-terminal');
          return el.scrollWidth<=el.clientWidth+1&&inner.scrollWidth<=inner.clientWidth+1&&
            preview.scrollWidth<=preview.clientWidth+1&&preview.querySelectorAll('svg').length===2;
        }),code+' should display both structures without horizontal clipping');
        if(code==='de'||code==='ru')await shot('preview-'+code,'.dialog');
        await ok();const outcome=await state();checkIdentity(original,outcome);
        assert.equal(outcome.doc.atoms.find(q=>q.label)?.label,'OAc');
        await key('Control+z');await key('Escape');assert.deepEqual((await state()).doc,original.doc);
        log.languages.push({code,cmd,title,labels});
      }
      log.evidence.push('Context menu, comparison, OAc contraction and undo in all ten UI languages at 960x600.');
    }
  }
  await saveProof('result.json',JSON.stringify(log,null,2)+'\n');
  console.log(JSON.stringify(log));
},{root,secure:true,width:1480,height:900,scale:1});
