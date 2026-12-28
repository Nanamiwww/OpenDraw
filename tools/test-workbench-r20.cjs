// Run with Playwright and Chrome. Synthetic inputs, mocked clipboard, no external requests.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(__dirname,'..');
const dist = path.join(root, 'frontend/dist');
(async () => {
 const browser = await chromium.launch({ channel: process.env.OPENDRAW_BROWSER || 'chrome', headless: true, chromiumSandbox: true });
 try {
  const context = await browser.newContext({viewport:{width:1200,height:760},locale:'zh-CN'});
  const origin = 'http://opendraw.test';
  await context.route('**/*', async route => {
   const u = new URL(route.request().url());
   if(u.origin!==origin) return route.abort();
   const file=path.resolve(dist,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   if(!file.startsWith(dist+path.sep)) return route.abort();
   const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.wasm':'application/wasm','.svg':'image/svg+xml'};
   try {await route.fulfill({body:await fs.readFile(file),contentType:type[path.extname(file)] || 'application/octet-stream'});}
   catch {await route.abort();}
  });
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
  page.setDefaultTimeout(13000);
  await page.goto(origin); await page.locator('#menubar button').first().waitFor({state:'attached'});
  await page.evaluate(async()=>{const r=await import('./js/rdkit.js');await r.loadRDKit();});

  const q=s=>page.locator(s);
  const rows=q('.nw-row'), mark=q('.nw-mark button').first();
  const mode=q('.nw-settings select').last(), scope=q('.nw-settings select').first(), search=q('.nw-settings input');
  const ready=()=>page.waitForFunction(()=>document.querySelector('.nw-list')?.getAttribute('aria-busy')==='false');
  const closed=()=>page.waitForFunction(()=>!window.__app.ui.modal && !window.__app._naming);
  async function open() {await page.keyboard.press('Control+k');await q('.nw').waitFor();}
  async function dismiss() {await page.keyboard.press('Escape');await closed();}
  const generated=()=>page.evaluate(()=>[...__app.doc.texts.values()].filter(t=>t.gen).map(t=>[t.text,t.gen.lang,t.gen.mode||'systematic']));
  async function load(inputs) {
    assert(await page.evaluate(async inputs=>{
      const {Doc}=await import('./js/model.js'), io=await import('./js/io.js'), d=new Doc();
      inputs.forEach((s,i)=>io.addMolToDoc(d,io.smilesToMol(s),{center:{x:(i%6)*145,y:Math.floor(i/6)*100}}));
      return __app.loadFileData({Name:'synthetic.chemdoc',Text:JSON.stringify(d.toJSON())});
    },inputs));
  }
  async function noFrame(row) {
    assert.deepEqual(await row.evaluate(e=>{
      const s=getComputedStyle(e);
      return [s.borderLeftWidth,s.borderTopWidth,s.borderRightWidth,s.borderBottomWidth,s.outlineStyle,s.boxShadow,
        document.querySelectorAll('.nw-meter,.nw-dialog progress').length];
    }),['0px','0px','0px','0px','none','none',0]);
  }
  await page.evaluate(()=>{
    window.syntheticClipboard={text:'previous text',deny:true};
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async writeText(text) {
        if (syntheticClipboard.pause) await new Promise(r=>{window.releaseWrite=r;});
        syntheticClipboard.text=text;
      },
      async write(items) {
        syntheticClipboard.image=true;
        if (syntheticClipboard.deny) throw Error('permission denied');
        syntheticClipboard.text='';
      },
      async readText() {return syntheticClipboard.text;}
    }});
    if (!window.ClipboardItem) window.ClipboardItem=class {constructor(data){this.data=data;}};
  });
  const example=await fs.readFile(path.join(root,'examples/rule-19.chemdoc'),'utf8');
  assert(await page.evaluate(s=>__app.loadFileData({Name:'rule-19.chemdoc',Text:s}),example));
  await page.evaluate(()=>{
    const n=__app.namer, original=n.nameGroup.bind(n); let calls=0;
    n.nameGroup=async(...a)=>{
      const r=await original(...a);
      if (++calls===2) await new Promise(resolve=>{window.releaseRow=resolve;});
      return r;
    };
  });
  await open();
  await page.waitForFunction(()=>window.releaseRow && document.querySelector('.nw-count')?.textContent.includes('1 / 4'));
  await noFrame(rows.first());
  await q('.nw-stop').click(); await ready();
  await page.evaluate(()=>releaseRow());
  assert.match(await q('.nw-count').innerText(),/已停止 1 \/ 4/);
  assert.match(await rows.nth(1).innerText(),/尚未计算[\s\S]*已停止/);
  await q('.nw-stop').click();await ready();
  await rows.first().click();await noFrame(rows.first());
  await page.keyboard.press('ArrowDown');await noFrame(rows.nth(1));
  assert.equal(await rows.nth(1).getAttribute('aria-selected'),'true');
  assert.equal(await q('.nw-row[tabindex="0"]').count(),1);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.matches('.nw-row')),false);
  // Rule 21 no longer turns internal Chinese terminology flags into notes.
  const noteFilter=q('.nw-tab').nth(1);
  assert(await noteFilter.isHidden());
  assert.equal(await rows.count(),4);
  assert.equal(await q('.nw-note').count(),0);
  // Exercise the filter with two explicit, actionable structure notes.
  await page.evaluate(()=>{
    const n=__app.namer, old=n.nameGroup;
    let index=0;
    n.nameGroup=async(...args)=>{
      const row=await old(...args);
      if(++index===4)n.nameGroup=old;
      return index<=2 ? {...row,warnings:['复查结构 '+index]} : row;
    };
  });
  await q('.nw-stop').click();await ready();
  await noteFilter.click();assert.equal(await rows.count(),2);
  assert.match(await q('.nw-note').innerText(),/复查结构/);
  await q('.nw-stop').click();await ready();
  assert(await noteFilter.isHidden());assert.equal(await rows.count(),4);
  await q('.nw-tab').first().click();
  await page.setViewportSize({width:815,height:575});
  await rows.last().click();
  assert.ok(await q('.nw-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().bottom<=innerHeight+1));
  await page.setViewportSize({width:1200,height:760});
  await dismiss();
  console.log('No frame during progress, mouse or keyboard selection. Stop/retry, focus, notes and compact layout passed.');
  await load(['NCC(=O)O','CCO','C.Cl']);
  await page.evaluate(()=>{const e=__app.editor;e.sel.atoms.add([...__app.doc.atoms.keys()][0]);e.selectionChanged();});
  await open();await ready();assert.equal(await rows.count(),1);
  await scope.selectOption('all');await ready();assert.equal(await rows.count(),3);
  await q('.nw-tab').last().click();assert.equal(await rows.count(),1);await q('.nw-tab').first().click();
  await search.fill('C2H6O');assert.equal(await rows.count(),1);
  assert.match(await rows.first().innerText(),/乙醇/);
  await search.clear();
  await page.evaluate(()=>{syntheticClipboard.pause=true;});
  await q('.nw-dialog .dfoot button').first().click();
  await page.waitForFunction(()=>window.releaseWrite);
  assert(await mode.isDisabled()); assert(await scope.isDisabled());
  await mode.evaluate(e=>{e.value='biochemical';e.dispatchEvent(new Event('change'));});
  assert.equal(await mode.inputValue(),'systematic');
  await page.evaluate(()=>{syntheticClipboard.pause=false;releaseWrite();});
  await page.waitForFunction(()=>!__app.ui.modal.busy);
  const table=await page.evaluate(()=>syntheticClipboard.text);
  assert.equal(table.trimEnd().split('\r\n').length,4);
  assert.equal(table.split('\r\n')[1].split('\t').length,12);
  await page.evaluate(()=>{
    const old=__app.queueFileSave.bind(__app);
    __app.queueFileSave=async options=>{
      __app.queueFileSave=old;
      window.saved={name:options.defaultName,data:options.data};
      return new Promise(resolve=>{window.releaseSave=resolve;});
    };
  });
  await q('.nw-dialog .dfoot button').nth(1).click();
  await page.waitForFunction(()=>window.releaseSave);
  assert(await mode.isDisabled());
  assert.deepEqual(await page.evaluate(()=>window.saved),{name:'OpenDraw-命名表.tsv',data:'\uFEFF'+table});
  await page.evaluate(()=>releaseSave('synthetic.tsv'));
  await page.waitForFunction(()=>!__app.ui.modal.busy);
  await mode.selectOption('biochemical');await ready();
  assert.equal(await mode.inputValue(),'biochemical');
  await search.fill('02');assert.equal(await rows.count(),1);
  assert.equal(await rows.first().getAttribute('data-index'),'2');
  await search.fill('C2H6O');assert.equal(await rows.count(),1);
  assert.match(await rows.first().innerText(),/未命名/);
  assert.equal(await q('.nw-formula').textContent(),'C2H6O');
  assert.equal(await q('[aria-label="仅插入此中文名称"]').count(),0);
  await search.fill('甘氨酸');assert.equal(await rows.count(),1);
  await q('[aria-label="仅插入此中文名称"]').click();await closed();
  assert.deepEqual(await generated(),[['甘氨酸','zh','biochemical']]);
  await page.evaluate(()=>__app.editor.clearSelection());
  await open();await ready();
  await rows.first().click();
  await q('[aria-label="仅插入此中文名称"]').click();await closed();
  assert.deepEqual((await generated()).map(x=>x[2]),['biochemical','systematic']);
  await page.keyboard.press('Control+z');assert.equal((await generated()).length,1);
  await page.keyboard.press('Control+y');assert.equal((await generated()).length,2);
  assert.deepEqual(await page.evaluate(async()=>{
    const {Doc}=await import('./js/model.js'),{nameStale}=await import('./js/identity.js');
    const doc=Doc.fromJSON(__app.doc.toJSON());
    return [...doc.texts.values()].map(t=>[t.gen.mode||'systematic',nameStale(doc,t)]);
  }),[['biochemical',null],['systematic',null]]);
  await page.evaluate(()=>{
    const t=[...__app.doc.texts.values()].find(t=>t.gen?.mode==='biochemical');
    t.text='placeholder'; __app.doc.touch();__app.regenerateNames([t.id]);
  });
  await page.waitForFunction(()=>!__app._naming);
  assert.deepEqual((await generated())[0],['甘氨酸','zh','biochemical']);
  await open();await ready();
  await page.evaluate(()=>__app.doc.touch());
  await page.waitForFunction(()=>document.querySelector('.nw-notice')?.classList.contains('is-error'));
  assert(await mark.isDisabled()); await page.evaluate(()=>__app.ui.closeModal()); await closed();
  console.log('Selection scope, search, filters, delayed clipboard/save, modes, tracked names, undo/redo, regeneration and revision lock passed.');

  await load([...Array(31).fill('CCO'),'CCC']);
  await open();await ready();
  assert.equal(await rows.count(),30);
  await rows.first().click();await page.keyboard.press('End');
  assert.equal(await rows.count(),2);
  assert.equal(await q('.nw-row[aria-selected=true]').getAttribute('data-index'),'32');
  await search.fill('乙醇');
  assert.equal(await rows.count(),30);
  await mark.click();await closed();
  assert.equal((await generated()).length,31);
  await page.keyboard.press('Control+z');assert.equal((await generated()).length,0);
  assert.deepEqual(await page.evaluate(()=>{
    const app=__app,old=app.placeName.bind(app);let calls=0,failed=false;
    app.placeName=(...args)=>{if(++calls===2)throw Error('injected');return old(...args);};
    try {app.insertNames(app.doc,app.doc.fragments().slice(0,2).map(frag=>({frag,name:'test'})),'zh');}
    catch {failed=true;} finally {app.placeName=old;}
    return [failed,app.doc.texts.size,app.history.pending];
  }),[true,0,null]);
  assert.equal(await page.evaluate(async()=>{
    const {namingTable}=await import('./js/naming-workbench.js');
    const row={done:true,index:1,names:{zh:'=1+2',en:'@x\ntab\tvalue'},reason:'\u200b+bad',warnings:['－12']};
    const cells=namingTable([row]).trimEnd().split('\r\n')[1].split('\t');
    return cells.length===12 && [3,4,8,9].every(i=>cells[i].startsWith("'"));
  }),true);
  await load(['CCO']);
  await page.evaluate(()=>{__app.settings.clipDpi=96;__app.editor.selectAll();syntheticClipboard.text='previous';});
  await page.keyboard.press('Control+x');
  await page.waitForFunction(()=>syntheticClipboard.image && !__app._cutting);
  assert.equal(await page.evaluate(()=>__app.doc.atoms.size),3);
  assert.match(await q('#toasts').innerText(),/剪切失败/);
  assert.equal(await page.evaluate(async()=>(await (await import('./js/backend.js')).backend.paste()).text),'previous');
  await page.evaluate(()=>{syntheticClipboard.deny=false;__app.editor.selectAll();});
  await page.keyboard.press('Control+x');
  await page.waitForFunction(()=>__app.doc.atoms.size===0 && !__app._cutting);
  await page.keyboard.press('Control+v');
  await page.waitForFunction(()=>__app.doc.atoms.size===3);
  const redraw=await page.evaluate(async()=>{
    const {Doc}=await import('./js/model.js'),io=await import('./js/io.js'),{itemsToSvg}=await import('./js/svgout.js');
    const app=__app,ed=app.editor,d=new Doc();
    const seed=io.smilesToMol('CC(=O)Oc1ccccc1C(=O)O');
    let focus,caption;
    for(let i=0;i<120;i++){
      const center={x:i%12*210,y:Math.floor(i/12)*160};
      const added=io.addMolToDoc(d,structuredClone(seed),{center});
      caption=d.addText(center.x,center.y+65,'1a (85%) · H2O',{align:'center',runs:[{start:0,end:2,bold:true}]});
      if(i===60)focus=added.atoms;
    }
    app.replaceDoc(d);ed.fit();ed.render();
    const check=()=>{
      const g=document.createElementNS('http://www.w3.org/2000/svg','g');
      g.innerHTML=itemsToSvg(ed.scene.items);
      if(g.innerHTML!==ed.sceneLayer.innerHTML)throw Error('incremental redraw differs from complete SVG');
    };
    const first=ed.sceneLayer.firstChild, times=[];
    for(let k=0;k<25;k++){
      const start=performance.now();
      for(const id of focus)d.atoms.get(id).x+=0.25;
      d.touchGeometry();ed.render();ed.sceneLayer.getBoundingClientRect();
      if(k>4)times.push(performance.now()-start);
    }
    if(first!==ed.sceneLayer.firstChild)throw Error('unchanged node replaced');
    check();
    for(const text of ['H2SO4^2-','<text> & "test"\n乙醇','']) {
      caption.text=text;d.touch();ed.render();check();
    }
    d.settings.atomColors=true; d.touch();ed.render();check();
    d.texts.delete(caption.id);d.touch();ed.render();check();
    times.sort((a,b)=>a-b);
    return {atoms:d.atoms.size,medianMs:times[10],p90Ms:times[17]};
  });
  console.log('Incremental redraw matches full SVG',redraw);
  const reopened=await page.evaluate(async()=>{
    const {Doc}=await import('./js/model.js'), io=await import('./js/io.js'), d=new Doc();
    io.addMolToDoc(d,io.smilesToMol('CCO'));
    const raw=io.docToMolfile(d,null,{version:'V2000'}).molblock;
    const Text='x'.repeat(499)+'🧪'+raw.slice(raw.indexOf('\n')).replace('M  END','A    3\nMe\nM  END');
    const ok=await __app.loadFileData({Name:'synthetic.mol',Text});
    return [!!ok,io.identifiers(__app.doc).smiles,[...__app.doc.records.values()][0]?.name];
  });
  assert.deepEqual(reopened,[true,'CCO','x'.repeat(499)]);
  assert.match(await q('#toasts').innerText(),/记录的名称超过 500 个字符，已截短/);
  assert.match(await q('#toasts').innerText(),/忽略 1 个显示别名/);
  console.log('V2000 atom identity and import notices passed.');
  assert.deepEqual(errors,[]);
  console.log('Pagination, filtered group undo, injected failure rollback, spreadsheet escaping and failed/successful cut-paste passed.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
