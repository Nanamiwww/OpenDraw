const assert=require('node:assert/strict'),path=require('node:path');
const dir=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const open=async()=>{await p.evaluate(()=>a.ui.showExport());await p.locator('#export-format').waitFor();await frame();};
  const dlg=p.locator('.dialog'),check=dlg.locator('.exchange-check'),select=p.locator('#export-format');
  const shot=async key=>{await frame();if(dir)await dlg.screenshot({path:path.join(dir,'exchange-'+key+'.png')});};
  const inspect=async (fmt,test=true)=>{
    await select.selectOption(fmt);await frame();
    await check.locator('summary').click();
    await check.locator('[data-key=atoms], [role=alert]').first().waitFor({timeout:14000});
    const all=await check.innerText();
    assert.ok(await check.locator('[data-key=atoms]').count(),fmt+' '+all);
    if(test)assert.equal(await check.locator('[data-key=graph].ex-same').count(),1,fmt+' '+all);
    return all;
  };
  await p.evaluate(()=>{
    const d=a.doc,smi='C[C@H](F)[C@H](Br)Cl |o1:1,&2:3|';
    a.history.run(()=>{
      const m=io.smilesToMol(smi);m.name='化合物 A';m.props=[['Batch','S1']];io.addMolToDoc(d,m);
      d.addText(0,38,'Scheme 1',{align:'center'});d.touch();
    });
    a.editor.fit();a.ui.refresh();window.initial=JSON.stringify(d.toJSON());
  });
  await open();
  for(const fmt of ['sdf','mol','cdxml','cdx','smi']){
    const all=await inspect(fmt);
    assert.equal(await check.locator('[data-key=groups].ex-same').count(),1,all);
    if(fmt==='sdf')assert.equal(await check.locator('[data-key=fields].ex-same').count(),1);
    if(fmt==='cdxml'||fmt==='cdx'){
      assert.equal(await check.locator('[data-key=texts].ex-same').count(),1);
      assert.equal(await check.locator('[data-key=names].ex-changed').count(),1);
      assert.equal(await p.locator('#export-records-include').isChecked(),false);
      await p.locator('#export-records-include').check();await frame();
      await check.locator('summary').click();
      await check.locator('[data-key=names]').waitFor();
      assert.equal(await check.locator('[data-key=names].ex-same').count(),1,fmt+' '+await check.innerText());
      assert.equal(await check.locator('[data-key=fields].ex-same').count(),1);
    }
    else assert.equal(await check.locator('[data-key=texts].ex-changed').count(),1);
    if(['cdx','smi','sdf'].includes(fmt))await shot(fmt);
  }
  assert.equal(await p.locator('#export-cx').isChecked(),true);
  await p.locator('#export-cx').uncheck();await frame();
  assert.equal(await dlg.locator('.dfoot .primary').isDisabled(),true);
  assert.equal(await check.evaluate(el=>el.open),false);
  await p.locator('#export-cx').check();await frame();
  assert.equal(await dlg.locator('.dfoot .primary').isDisabled(),false);
  await select.selectOption('svg');assert.ok(await check.isHidden());await p.keyboard.press('Escape');
  assert.ok(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())===initial));
  await p.evaluate(async()=>{
    const {reactionDrawing}=await import('./js/reaction-input.js');
    const d=reactionDrawing(['[CH2:1]=[CH2:2].O>>[CH3:1][CH2:2]O'],a.doc.style).doc;
    a.history.run(()=>{for(const k of ['atoms','bonds','texts','arrows','records','checks','nextId'])a.doc[k]=d[k];a.doc.touch();});
    a.editor.fit();a.ui.refresh();
  });
  await open();await inspect('rxn');await shot('rxn');
  assert.equal(await check.locator('[data-key=mapped].ex-same').count(),1);
  await p.evaluate(async()=>{
    const {makeCdx,makeCdxml,exportScope}=await import('./js/exporter.js');
    const {cdxToCdxml}=await import('./js/cdx.js');
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const {Doc}=await import('./js/model.js');
    const check=(ok,what)=>{if(!ok)throw Error(what);};
    const doc=new Doc(),mol=io.smilesToMol('[Na+].O=C([O-])CC');
    mol.name='化合物 B · 批次 P1';mol.props=[['编号','CX-01'],['说明','<示例> & “✓”\n"∑"'],['OPENDRAW_UNRECOGNIZED','must-not-appear']];
    const added=io.addMolToDoc(doc,mol);
    const second=io.smilesToMol('CCO');second.name='第 2 条';second.props=[['field','different']];
    io.addMolToDoc(doc,second,{center:{x:180,y:0}});
    const only=exportScope({doc},false);
    const without=makeCdxml(doc,only);
    check(!without.includes('/OpenDraw/RecordV1')&&!without.includes('CX-01'),'metadata not opted in');
    const full=makeCdxml(doc,only,{records:true});
    for(const text of [full,cdxToCdxml(makeCdx(doc,only,{records:true}))]){
      check(!text.includes('must-not-appear'),'reserved fields not transferable');
      const {doc:d,notes}=cdxmlDrawing(text);
      const fields=[...d.records.values()].map(r=>[r.name,r.props]);
      const first=fields.find(r=>r[0]===mol.name);
      check(fields.length===2&&first&&JSON.stringify(first[1])===JSON.stringify(mol.props.slice(0,2)),JSON.stringify({notes,fields}));
      check(d.recordGroups().length===2,'salt record should own two fragments');
    }
    const onlyPart={...only,atoms:new Set(added.atoms.slice(1)),bonds:new Set(added.bonds)};
    check(!makeCdxml(doc,onlyPart,{records:true}).includes('CX-01'),'split salt');
    const foreign=cdxmlDrawing(full.replace('Element="11"','Element="19"').replaceAll('>Na<','>K<').replaceAll('>Na+<','>K+<'));
    check(foreign.doc.records.size===1&&foreign.notes.length,JSON.stringify({records:[...foreign.doc.records.values()],notes:foreign.notes,tags:full.match(/<n [^>]*Element="11"[^>]*>.{0,127}/g)}));
    const bogus=cdxmlDrawing(full.replace('field','OPENDRAW_SPIN_MULTIPLICITY'));
    check(bogus.doc.records.size===1&&!JSON.stringify(bogus.doc.toJSON()).includes('OPENDRAW_SPIN_MULTIPLICITY'),'never import declarations');
  });
  console.log('Exchange UI ✓ MOL, SDF, CDXML, CDX, CXSMILES, RXN, enhanced groups, records, text, field loss and mapped participants');
});
