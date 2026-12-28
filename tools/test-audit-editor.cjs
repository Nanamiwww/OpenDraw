// Browser regression checks with synthetic drawings; uses the installed Chrome.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

async function queuedSaves(page, outcomes, mode = 'active') {
  await page.reload();
  await page.waitForFunction(() => window.__app?.tabs?.items);
  return page.evaluate(async ({ outcomes, mode }) => {
    const app = window.__app;
    const { Doc } = await import('./js/model.js');
    const pathA = 'A.chemdoc';
    const doc = new Doc();
    if (mode !== 'reopen') doc.addAtom(0, 0, { el: 'O' });
    const owner = app.tabs.create({ doc, path: mode === 'reopen' ? '' : pathA, name: 'A' }, true);
    const atoms = doc => doc.atoms.map(a => a.el).join('');
    const disk = { [pathA]: atoms(doc.toJSON()) };
    const requests = [];
    // Hold only the native boundary; menu saves, send order, the Wails bridge
    // and application of receipts all use the production implementation.
    window.go = { main: { App: {
      SaveDocument: req => new Promise((resolve, reject) => requests.push({ req, resolve, reject })),
    } } };
    const results = [];
    app.history.run(() => app.doc.addAtom(24, 0, { el: 'N' }));
    results.push(app.save());
    app.history.undo();
    if (outcomes.length > 1) results.push(app.saveAs());
    if (outcomes.length > 2) {
      app.history.run(() => app.doc.addAtom(48, 0, { el: 'F' }));
      results.push(app.saveAs());
      app.history.undo();
      results.push(app.saveAs());
    }
    if (mode === 'background' || mode === 'reopen') {
      const other = new Doc(); other.addAtom(0, 0, { el: 'Br' });
      app.loadFileData({ Path: 'other.chemdoc', Name: 'other.chemdoc', Text: JSON.stringify(other.toJSON()) });
    }
    let asked = 0;
    app.ui.askSave = async () => { asked++; return 'cancel'; };
    if (mode === 'close') {
      await app.tabs.close(owner);
      if (!app.tabs.owns(owner) || app.tabs.busy || app.ui.editLocked || asked) throw Error('Pending save blocked editing');
    }
    const receipts = [];
    const revisions = new Map();
    for (const [i, outcome] of outcomes.entries()) {
      await new Promise(resolve => setTimeout(resolve, 0));
      if (requests.length !== i + 1) throw Error('Native saves were not dispatched in issue order');
      const { req, resolve, reject } = requests[i];
      const expected = req.ExpectedRevisions;
      if (expected.length !== revisions.size || expected.some(({Path, Revision}) => revisions.get(Path) !== Revision)) {
        throw Error('Queued save did not receive the preceding successful disk revisions');
      }
      if (outcome === 'fail') reject(Error('synthetic save failure'));
      else if (outcome === 'cancel') resolve({});
      else {
        disk[outcome] = atoms(JSON.parse(req.Data));
        revisions.set(outcome, 'revision-' + i);
        resolve({ Path: outcome, Revision: revisions.get(outcome) });
      }
      const success = await results[i];
      receipts.push({ success, path: owner.filePath, dirty: owner.dirty });
    }
    if (mode === 'close') await app.tabs.close(owner);
    const copies = (await app.recoveryList()).filter(m => m.session === owner.recSession);
    return { disk, receipts, asked, owns: app.tabs.owns(owner), active: app.filePath,
      activeAtoms: atoms(app.doc.toJSON()), copies: await Promise.all(copies.map(async m => atoms(JSON.parse(await app.recoveryDoc(m.id))))) };
  }, { outcomes, mode });
}

async function verify() {
  const dist = path.resolve(__dirname, '../frontend/dist');
  const browser = await chromium.launch({channel:'chrome', headless:true, chromiumSandbox:true});
  try {
    const ctx = await browser.newContext({locale:'zh-CN',hasTouch:true, viewport:{width:1280,height:800}});
    const origin = 'http://opendraw.test';
    await ctx.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const file = path.resolve(dist, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(dist + path.sep)) return route.abort();
      const types = {'.js':'text/javascript','.wasm':'application/wasm','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'};
      try { await route.fulfill({body:await fs.readFile(file),contentType:types[path.extname(file)] || 'application/octet-stream'}); }
      catch { await route.abort(); }
    });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin);
    await page.waitForFunction(() => window.__app?.tabs?.items);
    const setup = await page.evaluate(async () => {
      const app = window.__app, editor = app.editor;
      const { Doc } = await import('./js/model.js');
      const rd = await import('./js/rdkit.js');
      const io = await import('./js/io.js');
      const {textRuns,arrowControl} = await import('./js/render.js');
      await rd.loadRDKit('lib/');
      app.ui.closeModal();
      const source = new Doc();
      io.addMolToDoc(source, io.smilesToMol('C[C@H](O)Cl'), {});
      source.settings.showStereo = true;
      app.tabs.create({doc:Doc.fromJSON(source.toJSON()), name:'chiral'});
      const labels = [...app.stereoLabels.atoms.values()];
      const d = new Doc();
      const arrow = d.addArrow(0,0,100,0,{kind:'fishhook',curv:0.2});
      app.tabs.create({doc:d,name:'mirror'});
      editor.setTool({kind:'select'}); editor.selectAll(); editor.render();
      const before = arrowControl(arrow), box = editor.selectionBox();
      editor.flipSelection('h');
      const after = arrowControl(arrow);
      const field = new Doc();
      const a = field.addAtom(0,0,{el:'O'});
      app.tabs.create({doc:field,name:'pointer'});
      editor.fit(); editor.render();
      const r=editor.svg.getBoundingClientRect(), q=editor.toScreen(a);
      return {labels, literal:textRuns('Compound_ID_1',false), reflected:Math.hypot(after.x-(box.x1+box.x2-before.x),after.y-before.y),
        x:q.x+r.left,y:q.y+r.top};
    });
    assert.deepEqual(setup.labels,['R']);
    assert.deepEqual(setup.literal,[{s:'Compound_ID_1'}]);
    assert.ok(setup.reflected<1e-8);
    const cdp = await ctx.newCDPSession(page);
    const touch = (type,touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const p = (id,dx,dy) => ({id,x:setup.x+dx,y:setup.y+dy});
    await touch('touchStart',[p(1,0,0)]);
    await touch('touchMove',[p(1,40,8)]);
    await touch('touchStart',[p(1,40,8),p(2,140,100)]);
    await touch('touchEnd',[]);
    const state = await page.evaluate(()=>{
      const a=window.__app;
      const result={pending:a.history.pending,canUndo:a.history.canUndo(),dirty:a.dirty};
      a.history.undo();result.cleanAfterUndo=!a.dirty;
      return result;
    });
    assert.deepEqual(state,{pending:null,canUndo:true,dirty:true,cleanAfterUndo:true});
    const atom = await page.evaluate(()=>{
      const a=window.__app,e=a.editor,atom=[...a.doc.atoms.values()][0];
      a.history.run(()=>a.doc.addText(130,150,'saved redo target')); a.history.undo();
      e.setTool({kind:'bond',variant:'single'});e.fit();e.render();
      const r=e.svg.getBoundingClientRect(),pt=e.toScreen(atom);return {x:r.left+pt.x,y:r.top+pt.y};
    });
    await page.mouse.dblclick(atom.x,atom.y);
    assert.deepEqual(await page.evaluate(()=>{
      const a=window.__app;
      a.editor.finishEditing(false);
      const clean=!a.dirty;
      a.history.redo();
      return {clean,texts:[...a.doc.texts.values()].map(t=>t.text),bonds:a.doc.bonds.size};
    }),{clean:true,texts:['saved redo target'],bonds:0});
    await page.evaluate(()=>window.__app.ui.showImportSmiles());
    const input=page.getByRole('dialog').locator('textarea');
    await input.fill('CCO');await input.press('Shift+Enter');
    assert.match(await input.inputValue(),/\n$/);
    await input.press('Enter');
    await page.getByRole('dialog').waitFor({state:'hidden'});
    const stereo = await page.evaluate(async()=>{
      const {Doc}=await import('./js/model.js');
      const id=await import('./js/identity.js');
      const io=await import('./js/io.js');
      const d=new Doc();const c=d.addAtom(0,0);
      const wedge=d.addAtom(24,0,{el:'Br'}),cl=d.addAtom(0,0,{el:'Cl'}),f=d.addAtom(0,0,{el:'F'});
      const angle=(a,t)=>{a.x=24*Math.cos(t*Math.PI/180);a.y=24*Math.sin(t*Math.PI/180);};
      angle(cl,30);angle(f,150);
      for(const a of [wedge,cl,f])d.addBond(c.id,a.id,{stereo:a===wedge?'wedge':''});
      const ids=[...d.atoms.keys()];
      const rec=d.addRecord('linked',[['CAS','synthetic']]);
      for (const a of d.atoms.values()) a.rec=rec.id;
      d.touch();rec.src=id.makeSrc(d,ids,{fields:['CAS'],props:rec.props,nameAuto:true});
      const t=d.addText(0,30,'(R)-bromochlorofluoromethane');
      t.gen={lang:'en',eng:'OpenDraw 1.0.41',ver:17,atoms:ids,src:id.nameSrc(d,ids)};
      // Frozen 1.0.41/r17 geometry signature for this precise drawing. Older
      // files with the matching stored canonical SMILES stay current on open.
      t.gen.src.geo=rec.src.geo='9fc8f334e9e88cb2';
      const opened=Doc.fromJSON(d.toJSON()), text=opened.texts.get(t.id), record=opened.records.get(rec.id);
      const first=[id.nameStale(opened,text),id.recordStale(opened,record)];
      const oldKey=io.identifiers(opened,ids).key;
      angle(opened.atoms.get(f.id),250);opened.touchGeometry();
      const final=[id.nameStale(opened,text),id.recordStale(opened,record)];
      return {first,final,different:oldKey!==io.identifiers(opened,ids).key};
    });
    assert.deepEqual(stereo,{first:[null,false],final:['changed',true],different:true});
    // Values captured from the released revision 17 for a single atom at ID 1.
    const staleLegacy=await page.evaluate(async()=>{
      const {Doc}=await import('./js/model.js');
      const {recordStale}=await import('./js/identity.js');
      const data=[
        ['PPh3','6b9fc1ba5a80105d','70fe6414c0bb8ff3','c1ccc([PH+](c2ccccc2)c2ccccc2)cc1'],
        ['PtBu3','93d08aea00462f4e','4754fdc98bf21745','*'],
        ['NiPr2','cb5dc678f8fedfce','69fc1f79570bda67','*'],
        ['Na','35813f0b7dee18a8','068fca56e5ddb966','[NaH]'],
        ['OMe','38d4d1c90eadb46e','c07e53e1529bcfd6','CO'],
      ];
      return data.map(([label,key,topo,smi])=>{
        const d=new Doc(),a=d.addAtom(0,0,label==='Na'?{el:'Na'}:{label});
        const record=d.addRecord('linked identity',[['FORMULA','archived']]);
        a.rec=record.id;record.src={key,topo,geo:'488bdcb81aee8d83',smi,rd:'id2/2023.09.2',nameAuto:true,fields:['FORMULA']};d.touch();
        const opened=Doc.fromJSON(d.toJSON());return recordStale(opened,opened.records.get(record.id));
      });
    });
    assert.deepEqual(staleLegacy,[true,true,true,true,false]);
    const ownership = await page.evaluate(async()=>{
      const {Doc}=await import('./js/model.js');
      const {makeSdf}=await import('./js/exporter.js');
      const a=window.__app,d=new Doc();
      const rec=d.addRecord('benzyl radical',[['OPENDRAW_SPIN_MULTIPLICITY','2']]);
      const carbon=d.addAtom(0,0,{rad:1,rec:rec.id});
      const phenyl=d.addAtom(25,0,{label:'Ph',rec:rec.id});
      d.addBond(carbon.id,phenyl.id);
      a.tabs.create({doc:d,name:'abbreviation'});
      const before=makeSdf(d);
      a.expandAbbreviations();
      const after=makeSdf(d);
      const allAssigned=[...d.atoms.values()].every(atom=>atom.rec===rec.id);
      const tags=new Doc(),r=tags.addRecord('linked',[]),check=tags.addCheck('synthetic',[{kind:'rdkit-kekule'}]);
      tags.addAtom(0,0,{label:'OMe',charge:1,rec:r.id,chk:check.id});
      a.tabs.create({doc:tags,name:'charged abbreviation'});a.expandAbbreviations();
      return {allAssigned,exported:[before,after].every(s=>s.includes('OPENDRAW_SPIN_MULTIPLICITY')),
        charge:[...tags.atoms.values()][0].charge,check:[...tags.atoms.values()].every(atom=>atom.chk===check.id&&atom.rec===r.id)};
    });
    assert.deepEqual(ownership,{allAssigned:true,exported:true,charge:1,check:true});
    const anchorExpansion=await page.evaluate(async()=>{
      const {Doc}=await import('./js/model.js');
      const {identifiers}=await import('./js/io.js');
      const {summarize,siFormulaText}=await import('./js/chem.js');
      const app=window.__app,results=[];
      for(const [label,props,addParent] of [['OMe',{iso:18},true],['Et',{iso:13},true],['Ph',{rad:1},false],['Et',{hc:1,rad:1},true]]){
        const doc=new Doc(),root=doc.addAtom(0,0,{label,...props});
        if(addParent)doc.addBond(root.id,doc.addAtom(30,0).id);
        const state=()=>{const s=summarize(doc);return [identifiers(doc).smiles,siFormulaText(s.total.counts,s.total.isoMass),s.masses.exact.toFixed(8)];};
        app.tabs.create({doc,name:'anchor expansion'});
        const before=state();app.expandAbbreviations();
        results.push([before,state(),root.label,root.iso,root.rad,root.hc]);
      }
      return results;
    });
    for(const [before,after,label] of anchorExpansion){assert.deepEqual(after,before);assert.equal(label,null);}
    assert.deepEqual(anchorExpansion.map(r=>r.slice(3)),[[18,0,null],[13,0,null],[0,1,null],[0,1,1]]);
    await page.evaluate(()=>{
      window.modalCalls=0;
      const body=document.createElement('p');
      window.__app.ui.openModal('测试',body,[{label:'应用',primary:true,run:async()=>{
        window.modalCalls++;
        await new Promise(resolve=>{window.completeModal=resolve;});
        return false;
      }}]);
      const button=window.__app.ui.modal.dlg.querySelector('button');
      button.click();button.click();
    });
    assert.equal(await page.evaluate(()=>window.modalCalls),1);
    await page.evaluate(()=>window.completeModal());
    assert.equal(await page.getByRole('dialog').isVisible(),true);
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(),0);
    for (const mode of ['active', 'background', 'empty', 'revisited', 'canceled']) {
      const result = await page.evaluate(async mode => {
        const app = window.__app;
        const { Doc } = await import('./js/model.js');
        const { backend } = await import('./js/backend.js');
        const doc = new Doc();
        if (mode !== 'empty') doc.addAtom(0, 0, { el: 'O' });
        const owner = app.tabs.create({ doc, name: 'owner-' + mode });
        const atoms = data => data.atoms.map(a => a.el);
        const copies = async tab => {
          const found = (await app.recoveryList()).filter(m => m.session === tab.recSession);
          return Promise.all(found.map(async m => atoms(JSON.parse(await app.recoveryDoc(m.id)))));
        };
        app.history.run(() => app.doc.addAtom(24, 0, { el: 'N' }));
        await app.writeAutosave(owner);
        let started, finish, submitted;
        const sent = new Promise(resolve => { started = resolve; });
        const originalSave = backend.saveFile;
        backend.saveFile = payload => {
          submitted = atoms(JSON.parse(payload.data));
          started();
          return new Promise(resolve => { finish = resolve; });
        };
        try {
          const pending = app.saveAs();
          await sent;
          app.history.undo();
          const beforeReceipt = await copies(owner);
          if (mode === 'revisited') app.history.redo();
          let other;
          if (mode === 'background') {
            other = app.tabs.create({ name: 'unrelated' });
            app.history.run(() => app.doc.addAtom(0, 0, { el: 'F' }));
          }
          finish(mode === 'canceled' ? '' : 'synthetic.chemdoc');
          const saved = await pending;
          const ownerCopies = await copies(owner);
          const dirty = owner.dirty;
          let otherCopies;
          if (other) {
            // Wait for the unrelated tab's own deferred write.
            await new Promise(resolve => setTimeout(resolve, 1700));
            otherCopies = await copies(other);
            app.tabs.activate(owner);
          }
          if (owner.dirty) app.history.redo();
          return { saved, submitted, beforeReceipt, dirty, ownerCopies, otherCopies,
            finallyClean: !owner.dirty, remaining: await copies(owner) };
        } finally { backend.saveFile = originalSave; }
      }, mode);
      const initial = mode === 'empty' ? [] : ['O'];
      const differs = !['revisited','canceled'].includes(mode);
      assert.deepEqual(result, { saved: mode !== 'canceled', submitted: [...initial, 'N'],
        beforeReceipt: [], dirty: differs, ownerCopies: differs ? [initial] : [],
        otherCopies: mode === 'background' ? [['F']] : undefined, finallyClean: true, remaining: [] }, mode);
    }
    for (const close of ['tab','window']) {
      await page.reload();
      await page.waitForFunction(() => window.__app?.tabs?.items);
      const result = await page.evaluate(async close => {
        const app = window.__app;
        const { Doc } = await import('./js/model.js');
        const { backend } = await import('./js/backend.js');
        const doc = new Doc();
        doc.addAtom(0, 0, { el: 'O' });
        const owner = app.tabs.create({ doc, name: 'closing-owner' }, true);
        app.history.run(() => app.doc.addAtom(24, 0, { el: 'N' }));
        let finish, prompted = 0, quit = false;
        backend.saveFile = () => new Promise(resolve => { finish = resolve; });
        backend.forceQuit = () => { quit = true; };
        app.ui.askSave = async () => { prompted++; return 'cancel'; };
        const save = app.saveAs();
        await Promise.resolve();
        app.history.undo();
        const tryClose = () => close === 'tab' ? app.tabs.close() : app.requestClose();
        await tryClose();
        if (!app.tabs.owns(owner) || quit || prompted || app.tabs.busy || app.ui.editLocked) throw Error('Pending close did not leave the document open and editable');
        finish('synthetic.chemdoc');
        await save;
        await tryClose();
        const copies = (await app.recoveryList()).filter(m => m.session === owner.recSession);
        return { kept: app.tabs.owns(owner), dirty: owner.dirty, quit, prompted,
          atom: copies.length === 1 && JSON.parse(await app.recoveryDoc(copies[0].id)).atoms[0].el };
      }, close);
      assert.deepEqual(result, { kept: true, dirty: true, quit: false, prompted: 1, atom: 'O' }, close);
    }
    const A = 'A.chemdoc', B = 'B.chemdoc';
    const receipt = (success, path, dirty) => ({success, path, dirty});
    for (const [outcome, mode] of [['cancel','active'], ['fail','background'], ['cancel','close']]) {
      const r = await queuedSaves(page, [A, outcome], mode);
      assert.deepEqual(r, { disk:{[A]:'ON'}, receipts:[receipt(true,A,true),receipt(false,A,true)],
        asked:mode === 'close' ? 1 : 0, owns:true, active:mode === 'background' ? 'other.chemdoc' : A,
        activeAtoms:mode === 'background' ? 'Br' : 'O', copies:['O'] }, mode);
    }
    const two = await queuedSaves(page, [A, B]);
    assert.deepEqual(two, {disk:{[A]:'ON',[B]:'O'}, receipts:[receipt(true,A,true),receipt(true,B,false)],
      asked:0, owns:true, active:B, activeAtoms:'O', copies:[]});
    const four = await queuedSaves(page, [A,'cancel',B,'fail']);
    assert.deepEqual(four, {disk:{[A]:'ON',[B]:'OF'}, receipts:[receipt(true,A,true),receipt(false,A,true),receipt(true,B,true),receipt(false,B,true)],
      asked:0, owns:true, active:B, activeAtoms:'O', copies:['O']});
    const reopen = await queuedSaves(page, [B], 'reopen');
    assert.deepEqual(reopen, {disk:{[A]:'',[B]:'N'}, receipts:[receipt(true,B,true)],
      asked:0, owns:true, active:'other.chemdoc', activeAtoms:'Br', copies:['']});
    for (const mode of ['tab', 'window', 'multi']) {
      await page.reload();
      await page.waitForFunction(() => window.__app?.tabs?.items);
      const result = await page.evaluate(async mode => {
        const app = window.__app;
        const { Doc } = await import('./js/model.js');
        const first = new Doc(); first.addAtom(0, 0, { el:'O' });
        const owner = app.tabs.create({ doc:first, name:'first', path:'A.chemdoc' }, true);
        const requests = [], writes = [];
        let prompts = 0, quit = false;
        window.go = { main:{ App:{
          SaveDocument:req => new Promise((resolve,reject) => requests.push({req,resolve,reject})),
          ForceQuit:() => { quit = true; },
        } } };
        const tick = () => new Promise(resolve => setTimeout(resolve,0));
        const plus = el => app.history.run(() => app.doc.addAtom(24,0,{el}));
        app.ui.askSave = async () => { prompts++; return 'cancel'; };
        const close = () => mode === 'tab' ? app.tabs.close(owner) : app.requestClose();
        plus('N');
        const one = app.save(); app.history.undo();
        const other = mode === 'multi' && app.tabs.create({name:'other'});
        const closing = close();
        const interactive = !app.ui.editLocked && !app.tabs.busy;
        if (other && !app.tabs.activate(owner)) throw Error('Pending save prevented tab switching');
        plus('F');
        const two = app.saveAs(); app.history.undo();
        await tick();
        if (requests.length !== 1) throw Error('Expected one native writer');
        requests[0].reject(Error('controlled first write failure'));
        await one; await closing; await tick();
        const kept = app.tabs.owns(owner) && !quit;
        const second = requests[1];
        writes.push(JSON.parse(second.req.Data).atoms.map(a => a.el).join(''));
        second.resolve({Path:'second.chemdoc', Revision:'2'}); await two;
        await close();
        const backups = (await app.recoveryList()).filter(m => m.session === owner.recSession);
        return { interactive, kept, writes, prompts, dirty:owner.dirty, quit,
          copies:await Promise.all(backups.map(async m => JSON.parse(await app.recoveryDoc(m.id)).atoms.map(a=>a.el).join(''))) };
      }, mode);
      assert.deepEqual(result,{interactive:true,kept:true,writes:['OF'],prompts:1,dirty:true,quit:false,copies:['O']},mode);
    }
    await page.reload();
    await page.waitForFunction(() => window.__app?.tabs?.items);
    await page.evaluate(async () => {
      const app = window.__app, {Doc} = await import('./js/model.js');
      const doc = new Doc(), text = doc.addText(0,0,'original');
      app.tabs.create({doc, path:'input.chemdoc', name:'input'}, true);
      window.saveGates = [];
      window.go = {main:{App:{SaveDocument:req => new Promise((resolve,reject) => saveGates.push({req,resolve,reject}))}}};
      app.history.run(() => app.doc.addAtom(24,0,{el:'N'}));
      window.firstSave = app.save(); app.history.undo();
      await app.tabs.close();
      app.editor.editText(text.id);
    });
    await page.locator('.inplace-edit').fill('typed while saving');
    await page.keyboard.press('Control+Enter');
    await page.keyboard.press('Control+Shift+s');
    await page.keyboard.press('Control+z');
    const typedSave = await page.evaluate(async () => {
      const app = window.__app;
      saveGates[0].reject(Error('first write failed'));
      await firstSave;
      await new Promise(resolve => setTimeout(resolve,0));
      const {req,resolve} = saveGates[1];
      resolve({Path:'typed.chemdoc',Revision:'2'});
      await app.fileSaveQueue;
      const copy = (await app.recoveryList()).find(m => m.session === app.recSession);
      return { written:JSON.parse(req.Data).texts[0].text,
        canvas:[...app.doc.texts.values()][0].text, backup:JSON.parse(await app.recoveryDoc(copy.id)).texts[0].text };
    });
    assert.deepEqual(typedSave,{written:'typed while saving',canvas:'original',backup:'original'});
    for (const stage of ['prompt','write']) {
      await page.reload();
      await page.waitForFunction(() => window.__app?.tabs?.items);
      const result = await page.evaluate(async stage => {
        const app = window.__app, owner = app.tabs.active;
        const tick = () => new Promise(resolve => setTimeout(resolve,0));
        const jobs = [];
        let answer, quit = false;
        window.go = { main:{ App:{
          SaveDocument:() => new Promise(resolve => jobs.push(resolve)),
          ForceQuit:() => { quit = true; },
        } } };
        app.history.run(() => app.doc.addAtom(0,0,{el:'O'}));
        app.ui.askSave = () => new Promise(resolve => { answer = resolve; });
        const closing = app.requestClose();
        if (stage === 'write') { answer('save'); await tick(); }
        // An asynchronous action starts another save, even for the same
        // history state. The earlier close decision must no longer apply.
        const extra = app.saveAs();
        if (stage === 'prompt') answer('discard');
        await tick(); jobs[0]({Path:'first.chemdoc',Revision:'1'});
        if (stage === 'write') { await tick(); jobs[1]({Path:'second.chemdoc',Revision:'2'}); }
        await extra; await closing;
        return { kept:app.tabs.owns(owner),quit,locked:app.ui.editLocked || app.tabs.busy };
      },stage);
      assert.deepEqual(result,{kept:true,quit:false,locked:false},stage);
    }
    await page.reload();
    await page.waitForFunction(() => window.__app?.tabs?.items);
    const editing = await page.evaluate(async () => {
      const app = window.__app, ui = app.ui;
      const {Doc} = await import('./js/model.js');
      const {makeSvg, makeCdxml} = await import('./js/exporter.js');
      ui.closeModal();
      const doc = new Doc();
      const atom = doc.addAtom(0,0,{el:'O'});
      const arrow = doc.addArrow(10,0,30,0,{kind:'curved', curv:0.25});
      const owner = app.tabs.create({doc:Doc.fromJSON(doc.toJSON()),name:'editor'},true);
      const h = owner.history, first = h.snapshot();
      let caught = false;
      try { h.run(() => { app.doc.atoms.get(atom.id).el = 'N'; throw Error('before touch'); }); }
      catch { caught = true; }
      const undoClean = caught && h.snapshot() === first && !h.pending && !h.canUndo() && !owner.dirty;
      h.begin();
      app.doc.addAtom(20,20,{el:'F'});
      const outer = h.snapshot();
      try { h.run(() => { app.doc.addAtom(30,20,{el:'Cl'}); throw Error('partial edit'); }); } catch {}
      const outerSurvived = !!h.pending && h.snapshot() === outer && !h.canUndo() && h.commit();
      h.undo();
      const nestedUndone = h.snapshot() === first && !owner.dirty;
      const originalInsert = app.insertChemText;
      app.insertChemText = () => { app.doc.addAtom(40,20,{el:'N'}); throw Error('partial import'); };
      try { app.importFileData({Name:'test.mol',Text:'test'}); }
      finally { app.insertChemText = originalInsert; }
      const importClean = h.snapshot() === first && !h.pending && !h.canUndo() && h.canRedo() && !owner.dirty;
      app.editor.sel.arrows.add(arrow.id);
      ui.renderProps();
      const slider = ui.pProps.querySelector('input[type=range]');
      slider.focus();
      slider.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
      slider.value = 0.6;
      slider.dispatchEvent(new Event('input',{bubbles:true}));
      ui.renderProps();
      const committed = !h.pending && h.canUndo();
      h.undo();
      const originalCurve = app.doc.arrows.get(arrow.id).curv;
      app.editor.sel.arrows.add(arrow.id);
      ui.renderProps();
      const nextSlider = ui.pProps.querySelector('input[type=range]');
      nextSlider.value = 0.7;
      nextSlider.dispatchEvent(new Event('input',{bubbles:true}));
      nextSlider.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true}));
      const shortcutCurve = app.doc.arrows.get(arrow.id).curv;
      const broken = ui.tplThumb({atoms:[null],bonds:[]});
      const coincident = ui.tplThumb({atoms:[{x:0,y:0,el:'C'},{x:0,y:0,el:'C'}],bonds:[{a:0,b:1,order:1}]});
      const regular = ui.tplThumb({atoms:[{x:0,y:0,el:'N'}],bonds:[]});
      const drawing = new Doc();
      const literal = 'A\0\u0005<&>𠮷\ud800B';
      drawing.addText(0,0,literal,{chem:false});
      const parse = s => new DOMParser().parseFromString(s,'application/xml');
      const xmlOutputs = [makeSvg(drawing), makeCdxml(drawing)].map(parse);
      const xml = xmlOutputs.every(out => !out.querySelector('parsererror') && out.documentElement.textContent.includes('A��<&>𠮷�B'));
      return {undoClean,outerSurvived,nestedUndone,importClean,committed,originalCurve,shortcutCurve,
        thumbs:broken === '' && coincident.includes('<svg') && regular.includes('<svg'), xml, textKept:[...drawing.texts.values()][0].text === literal};
    });
    assert.deepEqual(editing,{undoClean:true,outerSurvived:true,nestedUndone:true,importClean:true,committed:true,
      originalCurve:0.25,shortcutCurve:0.25,thumbs:true,xml:true,textKept:true});
    await page.reload();
    await page.waitForFunction(() => window.__app?.tabs?.items);
    const recovery = await page.evaluate(async () => {
      const app = window.__app;
      const {Doc} = await import('./js/model.js');
      const doc = new Doc(); doc.addAtom(0,0,{el:'O'});
      app.ui.closeModal();
      const owner = app.tabs.create({doc,path:'original.chemdoc',name:'original'},true);
      app.history.run(()=>app.doc.addAtom(20,0,{el:'N'}));
      const requests = [];
      window.go = {main:{App:{SaveDocument:async req => {
        requests.push(req);
        if (requests.length === 1) throw {code:'file.changed'};
        return {Path:req.DefaultName,Revision:'copy'};
      }}}};
      let action;
      app.ui.toast = (_message,_style,act) => { if (act?.label === '另存为副本') action = act; };
      const refused = await app.save();
      const originalKept = owner.filePath === 'original.chemdoc' && owner.dirty;
      app.tabs.create({doc:new Doc(),name:'other'});
      action.run();
      await app.fileSaveQueue;
      await new Promise(resolve => setTimeout(resolve,0));
      return {refused,originalKept,suggested:requests[1].DefaultName,copyPath:owner.filePath,atoms:JSON.parse(requests[1].Data).atoms.length};
    });
    assert.deepEqual(recovery,{refused:false,originalKept:true,suggested:'original-副本.chemdoc',copyPath:'original-副本.chemdoc',atoms:2});
    await page.reload();
    await page.waitForFunction(() => window.__app?.tabs?.items);
    const orphan = await page.evaluate(async () => {
      const app = window.__app;
      const {Doc} = await import('./js/model.js');
      const {backend} = await import('./js/backend.js');
      app.ui.closeModal();
      const doc = new Doc(); doc.addAtom(0,0,{el:'O'});
      const owner = app.tabs.create({doc,name:'embedded drawing'},true);
      const em = app.embed = {hostApp:'Word',hostDoc:'original.docx',session:'test-session'};
      app.embedSyncSoon = { cancel(){} };
      const label = doc.addText(0,30,'old label');
      label.gen = {atoms:[999],src:{key:'removed'},lang:'en',ver:19};
      app.ui.setEmbedded(em);
      const notices = [];
      app.ui.toast = msg => notices.push(msg);
      app.ui.askStaleOnClose = async () => { em.hostDoc='renamed.docx'; return 'close'; };
      const refused = !await app.confirmEmbeddedNames(em,true);
      const explained = notices.some(s=>s.includes('重新') || s.includes('重试'));
      const bar = document.getElementById('embedBar');
      let finishState;
      backend.embedState = () => new Promise(resolve=>{ finishState = resolve; });
      const delayed = app.refreshEmbed();
      app.onOrphaned();
      const first = !bar.hidden && bar.textContent.includes('连接已断开');
      app.tabs.create({doc:new Doc(),name:'other'});
      const hidden = bar.hidden;
      finishState({Session:em.session,Ended:'saved'});
      await delayed;
      const otherSafe = !em.ended && !app.ui.editLocked;
      app.tabs.activate(owner);
      const restored = !bar.hidden;
      window.go = {main:{App:{SaveDocument:async req=>({Path:req.DefaultName,Revision:'saved'})}}};
      const saved = await app.saveAs();
      return {refused,explained,first,hidden,otherSafe,restored,saved,closed:bar.hidden};
    });
    assert.deepEqual(orphan,{refused:true,explained:true,first:true,hidden:true,otherSafe:true,restored:true,saved:true,closed:true});
    assert.deepEqual(errors,[]);
    console.log('PASS editor: stereo source and import display, mirror, literal text, touch history, double click, SMILES entry, abbreviation/record SDF, async dialog, queued saves, undo recovery and close');
  } finally { await browser.close(); }
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
