// Docking keeps the live, read-only canvas and each view's existing calculation.
const assert=require('node:assert/strict'),fs=require('node:fs'),probe=require('./browser-local.cjs');
const file=name=>({Name:name+'.chemdoc',Text:fs.readFileSync('examples/'+name+'.chemdoc','utf8')});
probe(async({p,frame})=>{
  const load=async name=>{
    await p.evaluate(f=>{
      if(!a.loadFileData(f))throw Error(f.Name);
      a.editor.setTool({kind:'select'});a.editor.clearSelection();a.editor.fit();a.ui.refresh();
    },file(name));await frame();
  };
  const run=async label=>{
    await p.evaluate(label=>{a.ui.menuActions().find(it=>it.label===label).run()},label);
    await p.locator('.dialog.dockable').waitFor();await frame();
  };
  const press=async i=>{await p.locator('.dock-actions button').nth(i).click();await frame()};
  const close=async()=>{await p.keyboard.press('Escape');await p.waitForFunction(()=>!a.ui.modal);await frame()};
  const snapshot=()=>p.evaluate(()=>[a.doc.toJSON(),a.editSeq,a.editor.zoom,{...a.editor.pan},
    [...a.editor.sel.atoms],[...a.editor.sel.bonds],a.history.canUndo(),a.history.canRedo()]);
  const geometry=async side=>{
    const {mode,canvas,dialog,pan,cut,body,clip}=await p.evaluate(()=>{
      const box=s=>{const {width,height,x,y}=document.querySelector(s).getBoundingClientRect();return {width,height,x,y}};
      const body=document.querySelector('.dialog>.dbody'),d=document.querySelector('.dialog');
      return {mode:document.documentElement.dataset.analysisDock,canvas:box('#canvasWrap'),dialog:box('.dialog'),
        pan:box('.dock-pan'),cut:document.elementFromPoint(40,40).className,
        body:body.scrollWidth-body.clientWidth,clip:d.scrollHeight-d.clientHeight};
    });
    assert.equal(mode,side);assert.deepEqual(canvas,pan);
    assert.equal(cut,'dock-pan');assert(canvas.width>150&&canvas.height>=120);
    assert(Math.abs(side==='bottom'?canvas.height-dialog.y:canvas.width-dialog.x)<1);
    assert(body<=2,'dialog horizontal overflow: '+body);assert(clip<=2,'dialog actions clipped: '+clip);
  };
  await load('esterification');
  const saved=await snapshot();
  await run('反应计量表…');
  assert.equal(await p.locator('.dock-view').isVisible(),false);
  const values=['100','60','110','10'];
  for(const [i,v] of values.entries())await p.locator('.lab-amount').nth(i).fill(v);
  const check=async()=>{
    assert.deepEqual(await p.locator('.lab-amount').evaluateAll(els=>els.map(e=>e.value)),values);
    const results=await p.locator('.lab-view tbody').innerText();
    for(const expected of ['95.9','42.6','1.665','1.302','1.248','0.5551'])assert(results.includes(expected),expected);
  };
  await check();
  await p.locator('.lab-structure').first().click();await frame();
  await geometry('bottom');await check();
  assert.equal(await p.locator('.dock-mark').count(),1);
  assert(!await p.evaluate(()=>a.settings.analysisDock),'locating a row should not set a persistent dock preference');
  const atomMarker=await p.locator('.dock-mark').getAttribute('d');
  await p.locator('.lab-structure').nth(1).click();await frame();
  assert.notEqual(await p.locator('.dock-mark').getAttribute('d'),atomMarker);
  await press(0);await geometry('right');await check();
  assert.equal(await p.evaluate(()=>a.settings.analysisDock),'right');
  const zoom=()=>p.evaluate(()=>a.editor.zoom);
  const z=await zoom();await p.mouse.move(80,220);await p.mouse.wheel(0,140);
  await p.waitForFunction(z=>a.editor.zoom<z,z);
  const pan=()=>p.evaluate(()=>({...a.editor.pan}));
  const prev=await pan();await p.mouse.down();await p.mouse.move(143,241,{steps:4});await p.mouse.up();await frame();
  const next=await pan();assert(Math.abs(next.x-prev.x-63)<1);assert(Math.abs(next.y-prev.y-21)<1);
  await p.locator('.dock-pan').dblclick();assert.equal(await p.locator('.dock-mark').count(),0);
  const split=p.locator('.dock-split');
  const first=await split.boundingBox();
  await split.focus();await p.keyboard.press('ArrowRight');await frame();
  const after=await split.boundingBox();assert.equal(after.x-first.x,16);
  await p.mouse.move(after.x+4,160);await p.mouse.down();await p.mouse.move(after.x-38,160,{steps:4});await p.mouse.up();await frame();
  assert((await split.boundingBox()).x<first.x);
  await p.setViewportSize({width:960,height:600});await frame();await geometry('right');await check();
  await press(1);await geometry('bottom');await check();await close();
  assert.deepEqual(await snapshot(),saved);
  assert.equal(await p.evaluate(()=>document.querySelector('#app').inert),false);
  await run('反应计量表…');await geometry('bottom');
  await press(1);assert.equal(await p.locator('.dock-view').isVisible(),false);await close();
  for(const [label,name] of [['核磁共振预测…','aspirin'],['同位素质谱预测…','aspirin'],['骨架与聚类分析…','series'],
    ['反应原子映射…','esterification'],['子结构检索…','series'],['分子性质对比…','series']]){
    await load(name);const original=await snapshot();
    await run(label);await press(0);await geometry('right');await press(1);await geometry('bottom');
    if(label==='分子性质对比…'){
      await p.locator('.lab-structure').first().click();await frame();
      assert.equal(await p.locator('.dock-mark').count(),1);await geometry('bottom');
    }
    await press(1);await close();assert.deepEqual(await snapshot(),original,label);
  }
  console.log('Seven analysis views docked to right/bottom at 960×600. Live pan/zoom, locate, resize, keyboard, switching, restored views and unchanged amounts passed.');
},{width:1340,height:820,scale:1}).catch(e=>{console.error(e);process.exitCode=1});
