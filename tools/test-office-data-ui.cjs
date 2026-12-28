const fs=require('node:fs'),assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const example=JSON.parse(fs.readFileSync('examples/reaction-worksheet.chemdoc','utf8'));
  await p.evaluate(raw=>{
    const r=raw.drawing||raw;
    r.records=[{id:1,name:'Private name',props:[['Lab','Internal notes']]}];
    r.atoms[0].rec=1;
    a.replaceDoc(D.fromJSON(raw));a.editor.fit();
    Object.defineProperty(be,'desktop',{configurable:true,value:true});
    be.copyOle=async o=>writes.push(o);
    be.oleStatus=async()=>({Current:!old,Registered:true,Supported:true});
    a.oleKeepOther=true;a.ui.oleCopied=async()=>{};
    window.writes=[];window.old=false;
  },example);
  assert.deepEqual(await p.evaluate(async()=>{
    const status=be.oleStatus, ask=a.ui.askOleRegister, toast=a.ui.toast;
    const notices=[];let offers=0;
    try {
      a.ui.askOleRegister=async()=>{++offers;return 'keep';};
      a.ui.toast=(text,level,action)=>notices.push([level,!!action?.run]);
      for (const state of [{ReadError:'unknown'},{Redirected:true}]) {
        be.oleStatus=async()=>({Supported:true,...state});
        if(await a.copyOle())throw Error('unknown status copied an object');
      }
      return [offers,writes.length,notices];
    } finally {be.oleStatus=status;a.ui.askOleRegister=ask;a.ui.toast=toast;}
  }),[0,0,[['err',true],['err',true]]]);
  const copy=async()=>{
    await p.evaluate(()=>{window.pending=a.copyOle();});
    await p.waitForSelector('.ole-options');
  };
  const ok=async()=>{
    await p.locator('.dialog .primary').click();
    assert(await p.evaluate(()=>pending));
    return p.evaluate(()=>{const v=writes.at(-1);return [JSON.parse(v.doc),JSON.parse(v.fragment),D.fromJSON(JSON.parse(v.doc)).toJSON()];});
  };
  await copy();await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>pending),false);
  assert.equal(await p.evaluate(()=>writes.length),0);
  await copy();
  assert(!await p.locator('.ole-records').isChecked());
  assert(!await p.locator('.ole-table').isChecked());
  const [first,f1,d1]=await ok();
  assert.equal(first.format,'OpenDraw.Document');assert(first.requires.includes('reaction'));
  assert(!JSON.stringify([first,f1]).includes('Internal notes'));
  assert(!JSON.stringify([first,f1]).includes('Private name'));
  assert(!d1.measurements);assert(d1.texts.some(t=>t.parts));
  await copy();await p.locator('.ole-table').check();await p.locator('.ole-records').check();
  const [full,f2,d2]=await ok();
  assert.equal(d2.measurements.length,4);assert(!f2.measurements);
  assert.equal(d2.records[0].props[0][1],'Internal notes');
  assert(full.requires.includes('worksheet'));
  await p.evaluate(()=>{window.old=true;});
  await copy();assert(await p.locator('.ole-table').isDisabled());
  const [legacy,frag,d3]=await ok();
  assert.equal(legacy.format,'StructureStudio');assert(!d3.measurements);
  assert.equal(legacy.version,1);assert.ok(!d3.texts.some(t=>t.arrowAnchor));
  assert(!d3.arrows[0].rxn);assert(!d3.texts.some(t=>t.parts));assert.deepEqual(d3.texts.map(t=>t.text),d1.texts.map(t=>t.text));
  assert(frag.arrows[0].rxn);
  await p.evaluate(()=>{a.editor.sel.atoms.add(1);a.editor.selectionChanged();});
  await copy();assert.equal(await p.locator('.ole-table').count(),0);
  await p.keyboard.press('Escape');await frame();
  await p.evaluate(data=>{
    window.old=false;be.embedReady=()=>{};be.embedSync=async()=>{};be.embedUpdate=async(json,emf)=>{window.updated=JSON.parse(json);};
    a.startEmbedded({Active:true,Doc:JSON.stringify(data),Session:'guard',HostApp:'PowerPoint',HostDoc:'example.pptx'});
    a.history.run(()=>a.doc.addAtom(120,120));a.editor.selectionChanged();
  },full);await frame();
  assert(await p.evaluate(()=>a.updateEmbedded()));
  assert.equal(await p.evaluate(()=>D.fromJSON(updated).measurements.size),4);
  assert.match(await p.locator('.eb-note').innerText(),/Office/);
  assert(await p.evaluate(()=>a.ui.menuDefs().flatMap(m=>m.items).every(it=>it.label!=='化合物档案…'||it.hidden)));
  await p.evaluate(()=>{a.editor.clearSelection();a.ui.seriesCommands()[4].run();});
  assert.match(await p.locator('.dialog').innerText(),/Office 仅保留/);
  await p.locator('.dialog .primary').click();await frame();
  assert(await p.evaluate(()=>a.doc.notebook.length>0));
  assert(await p.evaluate(()=>a.updateEmbedded()));
  assert(!await p.evaluate(()=>JSON.stringify(updated).includes('"notebook":')));
  assert(await p.evaluate(()=>D.fromJSON(updated).texts.size>2));
  const sensitive=JSON.parse(fs.readFileSync('examples/synthetic-record.chemdoc','utf8'));
  await p.evaluate(data=>{
    a.embedSyncSoon.cancel();
    be.embedSync=async()=>{throw Error('Unexpected private data sent');};
    a.startEmbedded({Active:true,Doc:JSON.stringify(data),Session:'lab',HostApp:'Word',HostDoc:'private.docx'});
  },sensitive);
  assert(await p.evaluate(()=>a.embed.privateData&&a.embed.broken&&a.doc.notebook[0].spectra.length===2));
  assert(!await p.evaluate(()=>a.updateEmbedded()));
  assert(await p.evaluate(()=>a.embedPayload()===null));
  assert(!await p.evaluate(()=>JSON.stringify(updated).includes('"spectra":')));
  await p.evaluate(data=>{
    data.requires.push('unsupported');
    a.startEmbedded({Active:true,Doc:JSON.stringify(data),Session:'unreadable',HostApp:'Word',HostDoc:'example.docx'});
  },full);
  assert(await p.evaluate(()=>a.embed.broken));
  assert(!await p.evaluate(()=>a.updateEmbedded()));
  console.log('Office data: privacy defaults, selected fragments, protected reaction and table, compatibility, cancellation, status and broken writes.');
}).then(async()=>{
  for(const locale of ['zh-CN','de-DE','fr-FR','ru-RU'])await testHostBar(locale);
}).catch(e=>{console.error(e);process.exitCode=1;});

async function testHostBar(locale){
  await probe(async({p,frame})=>{
    // The protected object cannot be written back. Keep the complete status
    // and restore usable document tabs after a host disconnect.
    const hostDoc='A long file name for the embedded worksheet and its supporting data.docx';
    const start=(file,mode)=>p.evaluate(({Doc,HostDoc,Session})=>{
      be.embedReady=()=>{};be.embedSync=be.embedUpdate=async()=>{throw Error('Unexpected writeback')};
      a.startEmbedded({Active:true,Doc,HostApp:'Word',HostDoc,Session});
    },{Doc:fs.readFileSync('examples/'+file+'.chemdoc','utf8'),HostDoc:hostDoc,Session:mode});
    async function layout(disconnected){
      await frame();
      const issues=await p.evaluate(lost=>{
        const q=s=>document.querySelector(s),rect=e=>e.getBoundingClientRect(),problems=[];
        const bar=q('#embedBar'),tabs=q('#documentTabs'),canvas=q('#canvasWrap');
        const text=q('.eb-text'),note=q('.eb-note');
        if(!note?.innerText || bar.hidden || rect(note).right>rect(text).right+1 ||
            rect(note).bottom>rect(bar).bottom+1 || bar.scrollWidth>bar.clientWidth+1)problems.push('status');
        if(tabs.hidden===lost || (lost && (tabs.offsetHeight<28 || rect(tabs).bottom>rect(canvas).top+1)))
          problems.push('tabs');
        const controls=[...bar.querySelectorAll('button')];
        if(lost)controls.push(q('#documentTabs .tab-select'),q('#documentTabs .tab-new'));
        for(const el of controls){
          const r=rect(el);
          if(!r.width||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))problems.push(el.className);
        }
        if(rect(q('#statusbar')).bottom>innerHeight+1)problems.push('window');
        return problems;
      },disconnected);
      assert.deepEqual(issues,[],locale+' '+p.viewportSize().width+'px');
    }
    await start('synthetic-record','protected');
    assert(await p.evaluate(()=>a.embed.privateData&&a.embed.broken&&a.embedPayload()===null));
    await layout(false);
    assert.equal(await p.locator('.eb-doc').getAttribute('title'),hostDoc);
    await start('linked-yield','worksheet');
    await p.evaluate(()=>{a.embed.updated=true;a.ui.updateEmbedStatus()});
    await p.setViewportSize({width:820,height:530});
    await layout(false);
    await p.setViewportSize({width:1280,height:750});
    await layout(false);
    assert(await p.evaluate(()=>document.querySelector('#embedBar').offsetHeight<40));
    await p.setViewportSize({width:960,height:600});
    await p.evaluate(()=>a.onOrphaned());
    await layout(true);
    await p.locator('#documentTabs .tab-new').click();
    await frame();assert(await p.locator('#embedBar').isHidden());
    await p.locator('#documentTabs .tab-select').first().click();
    await layout(true);
    await p.locator('#embedBar button').last().click();
    assert(await p.locator('#embedBar').isHidden());
    assert(await p.locator('#documentTabs .tab-select').first().isVisible());
  },{locale,width:960,height:600,scale:1.25,secure:true});
}
