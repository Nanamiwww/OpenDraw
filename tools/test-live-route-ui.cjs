const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const shot=async k=>{await frame();if(proof)await p.screenshot({path:path.join(proof,'live-route-'+k+'.png')});};
  const raw=()=>p.evaluate(async()=>(await import('./js/native-file.js')).nativeText(a.doc,D.fromJSON));
  const open=async Text=>{assert(await p.evaluate(Text=>a.loadFileData({Name:'route.chemdoc',Text}),Text));await frame();};
  const layout=async size=>{
    await press('Control+Shift+x');
    const form=p.locator('.reaction-arrange');
    await form.locator('.live-layout input').check();
    if(!size)await form.locator('select[aria-label="总宽"]').selectOption('none');
    else {
      await form.locator('select[aria-label="总宽"]').selectOption('own');
      await form.locator('.own-width input').fill(String(size));
    }
    await frame();await shot('layout');
    await p.locator('.dialog .dfoot .primary').click();await frame();await press('Escape');await press('Control+0');
  };
  const state=()=>p.evaluate(async()=>{
    const {atomsBox,textBox}=await import('./js/arrange.js');
    const d=a.doc,sc=a.editor.currentScene(),arrows=[...d.arrows.values()];
    const boxes=d.fragments().map(f=>({...atomsBox(d,sc,f),n:f.length})).sort((a,b)=>a.x1-b.x1);
    const captions=[...d.arrowCaptions].map(id=>{
      const t=d.texts.get(id),r=d.arrows.get(t.arrowAnchor.id),b=textBox(d,sc,id);
      return {text:t.text,shift:(r.x1+r.x2-b.x1-b.x2)/2};
    });
    return {boxes,arrows:arrows.map(r=>[r.x1,r.x2,r.y1,r.y2]),captions,scope:d.editRules?.route?.scope.atoms.length,box:sc.bbox};
  });
  const pick=async ordinal=>{
    const at=await p.evaluate(i=>{
      const ed=a.editor,d=a.doc;
      ed.setTool(a.selectTool());ed.clearSelection();
      const f=d.fragments().sort((a,b)=>d.atomBox(a).x1-d.atomBox(b).x1)[i];
      const b=d.bondsWithin(new Set(f))[0],[l,r]=[b.a,b.b].map(id=>d.atoms.get(id));
      const point=ed.toScreen({x:(l.x+r.x)/2,y:(l.y+r.y)/2}),rect=ed.svg.getBoundingClientRect();
      return [point.x+rect.left,point.y+rect.top];
    },ordinal);
    await p.mouse.dblclick(...at);await frame();
    assert(await p.evaluate(()=>a.editor.selectedAtomIds().size>=2));
  };
  const put=async (text,replace=false)=>{
    await press('Control+i');
    await p.locator('.dialog textarea').fill(text);
    if(replace)await p.locator('.replace-molecule input').check();
    await p.locator('.dialog .dfoot .primary').click();await frame();
    assert.equal(await p.locator('.dialog:visible').count(),0);
  };
  await put('c1ccccc1>>Oc1ccccc1>>CCOc1ccccc1');
  await press('Escape');
  const arrows=await p.evaluate(()=>[...a.doc.arrows.keys()]);
  assert.equal(arrows.length,2);
  for(const [idx,ar] of arrows.entries()){
    await p.evaluate(id=>{
      const ed=a.editor;ed.clearSelection(false);ed.sel.arrows.add(id);ed.selectionChanged();
      a.ui.menuActions().find(it=>it.label==='反应条件…').run();
    },ar);
    await p.locator('#condition-above-reagent').fill(idx?'B':'A');
    await p.locator('#condition-below-yield').fill(idx?'92':'85');
    await p.locator('.dialog .dfoot .primary').click();await frame();
  }
  await press('Escape');await layout();
  const start=await state(),seed=await raw();
  assert.equal(start.scope,22);await shot('before');
  await pick(1);await put('CCOc1ccc(-c2ccc(-c3ccc(OCC)cc3)cc2)cc1',true);
  await press('Escape');await press('Control+0');
  const big=await state();await shot('after');
  assert.equal(big.scope,39);assert.deepEqual(big.boxes.map(b=>b.n),[6,24,9]);
  assert(big.arrows[1][0]>start.arrows[1][0]+45,JSON.stringify(big));
  for(const [i,b] of big.boxes.entries()){
    if(i>0)assert(b.x1-big.arrows[i-1][1]>4);
    if(i<2)assert(big.arrows[i][0]-b.x2>4);
    assert(Math.abs((b.y1+b.y2)/2-big.arrows[0][2])<.05);
  }
  assert.equal(big.captions.length,4);assert(big.captions.every(c=>Math.abs(c.shift)<.02));
  const saved=await raw();if(proof)fs.writeFileSync(path.join(proof,'live-route.chemdoc'),saved);
  await press('Control+z');assert.deepEqual(await state(),start);
  await press('Control+y');assert.deepEqual(await state(),big);
  await open(saved);assert.deepEqual(await state(),big);
  await press('Control+0');await pick(1);await put('c1ccccc1',true);await press('Escape');
  assert((await state()).arrows[1][0]<big.arrows[1][0]-45);
  await open(seed);await press('Control+0');await pick(0);
  const lock=await p.evaluate(()=>{
    const cmd=a.ui.menuDefs().find(m=>m.label==='对象').items.find(x=>x.label==='锁定与隔离').sub.find(x=>x.label==='锁定选区');
    cmd.run();
    window.lockPositions=()=>a.doc.editRules.locks.atoms.map(id=>{const {x,y}=a.doc.atoms.get(id);return [x,y];});
    return lockPositions();
  });
  await frame();await pick(1);await put('CCOc1ccc(-c2ccc(-c3ccc(OCC)cc3)cc2)cc1',true);
  await press('Escape');await press('Control+0');
  assert.deepEqual(await p.evaluate(()=>lockPositions()),lock);
  assert.equal((await state()).scope,39);
  await pick(1);
  await p.evaluate(async()=>await a.ui.menuActions().find(x=>x.label==='生成中文名称').run());
  await frame();await press('Escape');await press('Control+0');await shot('name');
  const named=await p.evaluate(async()=>{
    const {textBox,atomsBox,arrowBox}=await import('./js/arrange.js');
    const d=a.doc,sc=a.editor.currentScene(),t=[...d.texts.values()].find(t=>t.gen);
    if(!t)return null;
    const box=textBox(d,sc,t.id);
    const all=[...d.fragments().map(f=>atomsBox(d,sc,f)),...[...d.arrows.keys()].map(id=>arrowBox(d,sc,id)),
      ...[...d.texts.keys()].filter(id=>id!==t.id).map(id=>textBox(d,sc,id))];
    const collisions=all.filter(b=>b&&box.x1<b.x2&&b.x1<box.x2&&box.y1<b.y2&&b.y1<box.y2);
    return {text:t.text,box,collisions,remembered:d.editRules?.route?.scope?.texts.includes(t.id)};
  });
  assert(named?.text&&named.remembered&&!named.collisions.length,JSON.stringify(named));
  assert.deepEqual(await p.evaluate(()=>lockPositions()),lock);
  const fixed=await raw();
  await press('Control+z');await press('Control+y');
  assert.deepEqual(JSON.parse(await raw()),JSON.parse(fixed));
  await p.evaluate(id=>{
    const ed=a.editor;ed.clearSelection(false);ed.sel.arrows.add(id);ed.selectionChanged();
    a.ui.menuActions().find(it=>it.label==='反应条件…').run();
  },arrows[0]);
  await p.locator('#condition-above-reagent').fill('A, B, C in dimethyl sulfoxide (DMSO)');
  await p.locator('.dialog .dfoot .primary').click();await frame();await press('Escape');await press('Control+0');
  assert.deepEqual(await p.evaluate(()=>lockPositions()),lock);
  const caption=await state();
  assert(caption.captions.some(t=>t.text.includes('dimethyl')&&Math.abs(t.shift)<.1),JSON.stringify(caption));
  assert(caption.arrows[0][1]-caption.arrows[0][0]>big.arrows[0][1]-big.arrows[0][0]+25);
  await shot('locked');console.log('Locked molecule, long name, post-layout conditions, collision and undo/redo checks passed');
  await open(seed);await layout(10.7);await pick(1);
  await put('CCOc1ccc(-c2ccc(-c3ccc(OCC)cc3)cc2)cc1',true);await press('Escape');await press('Control+0');await shot('wrap');
  const small=await state();
  assert(small.box.x2-small.box.x1<10.8/2.54*72,JSON.stringify(small));
  assert(new Set(small.boxes.map(b=>Math.round((b.y1+b.y2)/2))).size>=2);
  console.log('UI ✓ placed two-step reaction, edited 4 conditions, double-clicked middle bond, replaced, aligned, saved, Ctrl+Z/Y, reopened, replaced, auto-wrapped to 10.7 cm');
});
