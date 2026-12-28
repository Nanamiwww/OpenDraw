// Real pointer and keyboard input. The application state is read only to
// locate objects and compare edits, undo positions and active targets.
const assert=require('node:assert/strict'),path=require('node:path');
const probe=require('./browser-local.cjs');
probe(async({p,frame,waitForStartupRecovery})=>{
  await waitForStartupRecovery();
  p.setDefaultTimeout(12000);
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const move=async point=>{await p.mouse.move(...point,{steps:2});await frame();};
  const shot=async name=>{if(process.env.QA_DIR)await p.screenshot({path:path.join(process.env.QA_DIR,'ux-'+name+'.png'),scale:'css'});};
  const rect=await p.locator('.canvas-svg').boundingBox(),x=Math.round(rect.x+326),y=Math.round(rect.y+278);
  const tool=async k=>{await move([rect.x+33,rect.y+41]);await key(k);};
  const drag=async(u,v)=>{
    await move(u);await p.keyboard.down('Alt');await p.mouse.down();
    await p.mouse.move(...v,{steps:6});await p.mouse.up();await p.keyboard.up('Alt');await frame();
  };
  // The atom index here is its position from left to right, not a stored ID.
  const pt=(i,bond=false)=>p.evaluate(([i,bond])=>{
    const d=a.doc,e=a.editor,r=e.svg.getBoundingClientRect();
    const atoms=[...d.atoms.values()].sort((u,v)=>u.x-v.x);
    const u=atoms[i],v=bond?atoms[i+1]:u;
    const q=e.toScreen({x:(u.x+v.x)/2,y:(u.y+v.y)/2});return [r.left+q.x,r.top+q.y];
  },[i,bond]);
  const state=()=>p.evaluate(()=>{
    const d=a.doc,ed=a.editor,atoms=[...d.atoms.values()].sort((u,v)=>u.x-v.x),h=ed.hover;
    return {mark:a.history.position(),undo:a.history.canUndo(),redo:a.history.canRedo(),dirty:a.dirty,
      tool:ed.tool.kind,variant:ed.tool.variant,el:ed.tool.el,aromatic:ed.tool.aromatic,
      atoms:atoms.map(v=>v.el),bonds:[...d.bonds.values()].map(b=>b.order),arrows:d.arrows.size,
      focus:h?.type==='atom'?atoms.findIndex(v=>v.id===h.id):h?.type,keyboard:!!h?.keyboard,
      hint:document.getElementById('sbHint').innerText,selected:ed.selectedAtomIds().size,x:atoms[0]?.x,
      zoom:ed.zoom,smiles:d.atoms.size&&d.fragments().length===1?io.identifiers(d).smiles:null};
  });
  const query=p.locator('.cmd-query input'),chosen=p.locator('.cmd-row[aria-selected=true]');
  const search=async s=>{
    if(!await query.isVisible())await key('Control+Shift+p');
    await query.fill(s);assert.equal(await chosen.count(),1,s);
    return chosen.locator('.cmd-label').innerText();
  };
  const run=async s=>{await search(s);await key('Enter');assert(!await query.isVisible(),s);};
  await p.getByRole('button',{name:'开始绘制',exact:true}).click();
  // A disabled redo cannot be mistaken for another action.
  assert.equal(await search('Ctrl + Shift + Z'),'重做');
  assert.equal(await chosen.getAttribute('aria-disabled'),'true');
  await key('Enter');assert(await query.isVisible());await key('Escape');
  await tool('1');await drag([x,y],[x+80,y]);const end=await pt(1);
  await drag(end,[end[0]+56,end[1]+32]);await tool('v');
  const start=await state();assert.equal(start.smiles,'CCC');
  await move(await pt(0));await key('ArrowRight');
  const first=await state();assert.equal(first.focus,'bond');assert(first.keyboard);
  await key('ArrowRight');const next=await state();assert.equal(next.focus,1);
  assert.equal(next.mark,start.mark);assert.equal(next.selected,0);
  await key('o');const ether=await state();assert.equal(ether.smiles,'COC');
  assert.match(ether.hint,/O/);assert.equal(ether.mark,start.mark+1);await shot('ether');
  await key('Control+z');assert.equal((await state()).smiles,'CCC');
  await run('Ctrl + Shift + Z');assert.equal((await state()).smiles,'COC');
  await key('Control+z');assert.equal((await state()).keyboard,false);
  // A pointer movement to another atom, to the same atom, or an edit
  // followed by Escape must never leave the keyboard hover behind.
  await move(await pt(0));await key('Shift+ArrowRight');assert.equal((await state()).focus,1);
  await move(await pt(1));assert(!(await state()).keyboard);
  assert.equal((await state()).hint,'选择');
  await key('Shift+ArrowRight');assert.equal((await state()).focus,2);
  await move(await pt(0));await key('o');assert.deepEqual((await state()).atoms,['O','C','C']);await key('Control+z');
  await move(await pt(0));await key('ArrowRight');await key('Shift+ArrowRight');
  assert.equal((await state()).focus,'bond');await key('2');assert.deepEqual((await state()).bonds,[1,2]);
  await key('Control+z');
  await move(await pt(0));await key('ArrowRight');await key('ArrowRight');await key('Enter');
  const edit=p.locator('input.label-edit');await edit.waitFor();await edit.fill('NH2');await key('ArrowLeft');
  assert(await edit.evaluate(el=>el===document.activeElement));await key('Escape');assert.equal((await state()).smiles,'CCC');
  await move(await pt(0));await key('Shift+ArrowRight');await key('Escape');await key('o');
  assert.equal((await state()).smiles,'CCC');
  await move(await pt(0));await key('Shift+ArrowRight');await key('Tab');assert(!(await state()).keyboard);
  await p.mouse.click(x-120,y-80);await tool('v');await move(await pt(0));await key('Control+a');const selected=await state();
  assert.equal(selected.selected,3,JSON.stringify(selected));
  await key('ArrowRight');await key('Shift+ArrowRight');const nudged=await state();
  assert(Math.abs(nudged.x-selected.x-11)<1e-6,JSON.stringify([selected,nudged]));assert.equal(nudged.selected,3);assert(!nudged.keyboard);
  await key('Control+z');await key('Control+z');await key('Control+a');await key('Control+ArrowRight');
  assert.equal((await state()).arrows,1);await key('Escape');
  await move(await pt(2));await key('Shift+Alt+ArrowRight');
  const across=await state();assert.equal(across.focus,3,JSON.stringify(across));assert(across.keyboard);
  await shot('product');await key('Alt+Shift+ArrowLeft');assert.equal((await state()).focus,2);
  await key('Control+z');await key('Escape');
  // The actual palette shortcut customisation must apply at a moved target.
  await key('Control+,');await p.locator('[data-pref=hotkeys]').click();
  const rows=p.locator('.hk-row'),index=await rows.evaluateAll(q=>q.findIndex(b=>b.querySelector('input').value==='o'));
  assert(index>=0);await rows.nth(index).locator('input').nth(1).fill('N');
  await p.locator('.dialog .dfoot .primary').click();await frame();
  await tool('v');await move(await pt(0));await key('Shift+ArrowRight');await key('o');
  assert.equal((await state()).smiles,'CNC');await key('Control+z');
  // Search the palette while the pointer is on a molecule. Activate a
  // split tool, keep the last selection mode, then open templates.
  await move(await pt(0));
  for(const label of ['单键','双键','三键','实楔键','虚楔键','苯环','环己烷','环戊烷','套索选择','文字','碳链','橡皮擦','结构模板库','元素周期表']){
    assert.equal(await search(label),label);
  }
  assert.equal(await search('B'),'苯环');await shot('tools');await key('Enter');assert((await state()).aromatic);
  await run('粗键');assert.equal((await state()).variant,'bold');
  assert(await p.locator('#palette button[aria-label="粗键"]').isVisible());
  await run('套索选择');assert.equal((await state()).variant,'lasso');
  assert.equal(await search('V'),'套索选择');await key('Escape');await run('Br');assert.equal((await state()).el,'Br');
  await run('结构模板库');await p.locator('.tp-search').waitFor();await key('Escape');
  await run('元素周期表');await p.locator('.ptable').waitFor();await key('Escape');
  assert.equal((await state()).smiles,'CCC');
  // Maximum zoom: use successive keys to reach a neighbour outside the
  // viewport without scrolling the physical pointer or altering the zoom.
  await tool('v');await move(await pt(0));await p.keyboard.down('Control');
  for(let i=0;i<14;i++)await p.mouse.wheel(0,-290);
  await p.keyboard.up('Control');await frame();await move(await pt(0));
  await key('Shift+ArrowRight');await key('Shift+ArrowRight');const high=await state();
  assert.equal(high.zoom,16);assert.equal(high.focus,2);assert(high.keyboard);
  const dst=await pt(2);assert(dst[0]<rect.x+rect.width&&dst[1]<rect.y+rect.height);
  await key('Escape');await key('Control+0');
  await key('Control+n');await tool('1');
  for(const dx of [0,130,260])await drag([x+dx,y],[x+dx+65,y]);
  await tool('v');await move(await pt(0));const series=await state();
  for(const [direction,expected] of [['Right',2],['Right',4],['Right',4],['Left',3]]){
    await key('Shift+Alt+Arrow'+direction);const r=await state();
    assert.equal(r.focus,expected,JSON.stringify(r));assert.equal(r.mark,series.mark);
  }
  for(const action of ['锁定选区','隐藏选区']){
    await key('Escape');await p.mouse.dblclick(...await pt(2,true));await frame();assert.equal((await state()).selected,2);
    await run(action);await key('Escape');await move(await pt(0));await key('Shift+Alt+ArrowRight');
    const r=await state();assert.equal(r.focus,4,action+JSON.stringify(r));assert(r.keyboard);
    await key('Escape');if(action==='锁定选区')await run('全部解锁');
  }
  const langs=['zh-CN','en','zh-TW','de','ja','ko','fr','pt','es','ru'];
  await p.setViewportSize({width:640,height:470});await frame();
  for(const code of langs){
    if(await p.locator('html').getAttribute('lang')!==code){
      await p.locator('#menubar button').nth(2).click();
      await p.getByText(/Language…$/i).first().click();await p.locator('[data-locale="'+code+'"]').click();
      await p.waitForFunction(k=>document.documentElement.lang===k&&!a.ui.modal,code);await frame();
    }
    const name=await p.locator('#palette button[aria-keyshortcuts=B]').getAttribute('aria-label');
    assert.equal(await search(name),name,code);
    assert.equal((await chosen.locator('kbd').innerText()).trim(),'B');
    assert.equal(await search('B'),name,code);
    assert(await chosen.evaluate(el=>el.scrollWidth<=el.clientWidth+1),code);
    await key('Enter');assert((await state()).aromatic,code);
    await key('F1');const help=p.locator('table.keys');
    const ctrl=code==='de'?'Strg':'Ctrl';
    assert((await help.innerText()).includes(ctrl+'+Shift+Z'),code);
    const rows=help.locator('tr').filter({hasText:'← ↑ → ↓'});
    assert.equal(await rows.count(),2,code);assert.match(await rows.first().innerText(),/Shift/);
    assert.match(await rows.last().innerText(),/Shift\+Alt\+/);await key('Escape');
  }
  console.log('Canvas keyboard navigation, reaction and series jumps, locked/hidden fragments, mouse handoff, undo/redo, command tools, 1600% and 10 languages passed.');
},{root:path.resolve(__dirname,'..'),width:1360,height:830,scale:1,secure:true,
   init:p=>p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}))})
.catch(e=>{console.error(e);process.exitCode=1;});
