const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const load=async(file,n)=>{
    await p.waitForFunction(()=>a.tabs.available()); // (a dialog or a save may still be closing)
    const wait=p.waitForEvent('filechooser');await press('Control+o');
    await(await wait).setFiles(file);
    await p.waitForFunction(n=>a.doc.atoms.size===n,n);await frame();
  };
  const state=async()=>p.evaluate(()=>({json:a.doc.toJSON(),mark:a.history.position()}));
  const save=async(name,fn)=>{
    const wait=p.waitForEvent('download');await fn();const obj=await wait;
    if(proof)await obj.saveAs(path.join(proof,name));
    return fs.readFile(await obj.path());
  };
  const sample=name=>path.resolve(__dirname,'../examples/'+name);
  const start=async()=>{
    await p.locator('#menubar button').nth(3).click();
    await p.locator('#popups .mi-label').getByText('反应绘制',{exact:true}).hover();
    await p.locator('#popups .mi-label').getByText('整理反应式…',{exact:true}).click();
    await ready();
  };
  const dlg=p.locator('.dialog:has(.reaction-arrange)');
  const apply=dlg.getByRole('button',{name:'应用排版'});
  const ready=async()=>{
    await dlg.waitFor();await dlg.locator('img:visible').evaluate(i=>i.decode());await frame();
  };
  const gap=dlg.getByLabel('间距 (pt)'),length=dlg.getByLabel('箭长 (pt)');
  const pic=async name=>{if(proof)await dlg.screenshot({path:path.join(proof,name+'.png'),animations:'disabled'});};
  const step=async (index,fromAll=false)=>{
    await press('v');await press('Escape');await press('Control+0');
    if(fromAll)await press('Control+a');
    const point=await p.evaluate(i=>{
      const e=a.editor,b=e.svg.getBoundingClientRect(),r=[...a.doc.arrows.values()][i];
      const q=e.toScreen({x:(r.x1+r.x2)/2,y:(r.y1+r.y2)/2});return [q.x+b.x,q.y+b.y];
    },index);
    // Force an intervening repaint, as can happen on a busy canvas.
    // Replacing a pressed SVG line must not cancel the following dblclick.
    await p.evaluate(()=>{
      const e=a.editor;
      let presses=0;
      const repaint=()=>{
        e.render();
        if(++presses===2)e.svg.removeEventListener('pointerdown',repaint);
      };
      e.svg.addEventListener('pointerdown',repaint);
    });
    await p.mouse.dblclick(...point);await frame();
    return p.evaluate(()=>Object.fromEntries(Object.entries(a.editor.sel).map(([k,s])=>[k,[...s]])));
  };
  await load(sample('figure-text.chemdoc'),19);
  // A previous atom edit may have consumed both presses and left no
  // browser dblclick. Its suppression must not mask this new gesture.
  await p.evaluate(()=>{a.editor.suppressDbl=true;});
  const initial=await state(),picked=await step(0);
  assert.deepEqual(await state(),initial);
  for(const k of ['atoms','bonds','texts','arrows'])assert.deepEqual(new Set(picked[k]),new Set(initial.json[k].map(v=>v.id)));
  const centers=()=>p.evaluate(()=>{
    const e=a.editor,b=e.svg.getBoundingClientRect(),r=a.doc.toJSON().arrows[0],s=e.currentScene();
    const point=v=>{const q=e.toScreen(v);return [q.x+b.x,q.y+b.y];};
    return [point({x:(r.x1+r.x2)/2,y:(r.y1+r.y2)/2}),...Array.from(a.doc.atoms.values(),point),
      ...Array.from(a.doc.texts.keys(),id=>{const t=s.textGeom.get(id).box;return point({x:t.x1,y:t.y1});})];
  });
  const oldCenters=await centers(),[sx,sy]=oldCenters[0];
  await p.mouse.move(sx,sy);await p.mouse.down();await p.mouse.move(sx+40,sy-32,{steps:7});await p.mouse.up();await frame();
  for(const [i,[x,y]] of (await centers()).entries()){
    assert(Math.abs(x-oldCenters[i][0]-40)<.1&&Math.abs(y-oldCenters[i][1]+32)<.1);
  }
  assert.deepEqual((await state()).json.bonds,initial.json.bonds);
  await press('Control+z');assert.deepEqual(await state(),initial);
  await press('Control+a');
  const a0=await state();
  await start();
  assert(await dlg.getByLabel('移动下方标注').isChecked());
  assert.equal(await dlg.getByLabel('补齐加号').count(),0);
  await gap.fill('0');assert(await apply.isDisabled());
  await gap.fill('8');await length.fill('4');assert(await apply.isDisabled());
  await length.fill('80');assert(await apply.isEnabled());await ready();await pic('reaction-preview');
  assert.deepEqual(await state(),a0);
  await press('Escape');assert.deepEqual(await state(),a0);
  await p.locator('#inspectorFloat .inspect-grid').click();await ready();
  await gap.fill('8');await length.fill('80');await apply.click();await frame();
  const a1=await state();
  assert.notEqual(a1.mark,a0.mark);assert.deepEqual(a1.json.bonds,a0.json.bonds);
  const arrow=a1.json.arrows[0];assert.equal(arrow.x2-arrow.x1,80);
  assert.equal(a1.json.texts.filter(t=>t.arrowAnchor?.id===arrow.id).length,2);
  assert.deepEqual(a1.json.texts.map(t=>[t.text,t.runs]),a0.json.texts.map(t=>[t.text,t.runs]));
  await press('Control+z');assert.deepEqual(await state(),a0);
  await press('Control+y');assert.deepEqual(await state(),a1);
  const raw=await save('reaction-layout.chemdoc',()=>press('Control+s'));
  await press('Control+e');await p.locator('.dialog select').first().selectOption('svg');
  const svg=await save('reaction-layout.svg',()=>p.locator('.dialog .dfoot .primary').click());
  assert.match(svg.toString(),/85%/);
  await press('Control+n');
  await load({name:'reopened.chemdoc',mimeType:'application/json',buffer:raw},19);
  assert.deepEqual((await state()).json,a1.json);

  await load(sample('esterification.rsmi'),14);await press('Control+a');
  const old=await state();await start();await gap.fill('10');await apply.click();await frame();
  const next=await state();assert.equal(next.json.texts.filter(t=>t.text==='+').length,2);
  assert.deepEqual(next.json.arrows[0].rxn,old.json.arrows[0].rxn);
  assert.deepEqual(next.json.bonds,old.json.bonds);
  await start();await gap.fill('10');await apply.click();await frame();
  assert.deepEqual(await state(),next);
  await press('Control+n');
  const data=JSON.parse(await fs.readFile(sample('esterification.chemdoc'),'utf8'));
  data.texts.shift();
  await load({name:'missing-plus.chemdoc',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))},14);
  const b0=await state();await start();
  const plus=dlg.getByLabel('补齐加号');
  assert(await plus.isChecked());
  await plus.uncheck();await apply.click();await frame();
  assert.equal((await state()).json.texts.length,1);
  await press('Control+z');assert.deepEqual(await state(),b0);
  await start();await pic('reaction-add');await apply.click();await frame();
  assert.equal((await state()).json.texts.length,2);
  await press('Control+z');assert.deepEqual(await state(),b0);
  // The inspector can switch back to a straight arrow after bending. No
  // hidden curvature should prevent either analysis or layout afterwards.
  await press('v');await press('Escape');await press('Control+0');
  const xy=await p.evaluate(()=>{
    const e=a.editor,b=e.svg.getBoundingClientRect(),r=[...a.doc.arrows.values()][0];
    const q=e.toScreen({x:(r.x1+r.x2)/2,y:(r.y1+r.y2)/2});return [q.x+b.x,q.y+b.y];
  });
  await p.mouse.click(...xy);await frame();
  const kinds=p.locator('.arrow-kind select');
  await kinds.selectOption('curved');await frame();assert((await state()).json.arrows[0].curv>0);
  await kinds.selectOption('arrow');await frame();
  assert.equal((await state()).json.arrows[0].curv,0);
  await start();await press('Escape');
  const stale={...data,arrows:data.arrows.map(r=>({...r,curv:.35}))};
  assert.equal(await p.evaluate(raw=>[...D.fromJSON(raw).arrows.values()][0].curv,stale),0);
  await p.evaluate(()=>{
    const r=a.doc.addArrow(20,30,110,40,{kind:'fishhook',curv:.2});
    a.editor.sel.arrows.add(r.id);a.editor.selectionChanged();a.ui.refresh();
  });await frame();
  const slider=p.locator('.arrow-bend input');
  const active=()=>p.evaluate(()=>document.activeElement.ariaLabel||document.activeElement.textContent.trim().slice(0,30));
  await slider.focus();await press('ArrowRight');await press('Tab');assert.equal(await active(),'反转弯曲方向');
  await slider.focus();await press('ArrowLeft');await press('Shift+Tab');assert.equal(await active(),'箭头类型');
  await slider.focus();await press('End');
  assert.deepEqual((await state()).json.arrows.map(r=>r.curv),[0,1.5]);
  await p.getByRole('button',{name:'反转弯曲方向'}).click();await frame();
  assert.deepEqual((await state()).json.arrows.map(r=>r.curv),[0,-1.5]);
  await press('Control+n');
  await press('Control+i');
  await p.locator('.dialog textarea').fill('CCO.C>CC.O>CCOC.O First\nCO.CCO>>CCOC.O Second');
  await press('Enter');
  const scheme=await state();assert.equal(scheme.json.arrows.length,2);
  for(const i of [0,1]){
    const selection=await step(i,true),r=scheme.json.arrows[i];
    assert.deepEqual(selection.arrows,[r.id]);
    assert.deepEqual(new Set(selection.atoms),new Set(r.rxn.flat().map(([id])=>id)));
    assert.equal(selection.texts.length,i===0?4:3);
    assert(selection.texts.includes(scheme.json.texts.find(t=>t.arrowAnchor?.id===r.id).id));
  }
  assert.deepEqual(await state(),scheme);
  await press('Control+Shift+x');await ready();await length.fill('96');await apply.click();await frame();
  const changed=await state(),[first,second]=changed.json.arrows;
  assert.deepEqual(first,scheme.json.arrows[0]);assert.equal(second.x2-second.x1,96);
  const rest=new Set(first.rxn.flat().map(([id])=>id));
  assert.deepEqual(changed.json.atoms.filter(t=>rest.has(t.id)),scheme.json.atoms.filter(t=>rest.has(t.id)));
  assert.deepEqual(changed.json.bonds,scheme.json.bonds);
  await press('Control+z');assert.deepEqual(await state(),scheme);
  await press('Control+a');await press('Control+e');
  await p.locator('.dialog select').first().selectOption('cdxml');
  const xml=await save('multistep.cdxml',()=>p.locator('.dialog .dfoot .primary').click());
  await press('Control+n');
  await load({name:'multistep.cdxml',mimeType:'text/xml',buffer:xml},scheme.json.atoms.length);
  // CDXML keeps what each arrow connects …
  const sizes=s=>s.json.arrows.map(r=>r.rxn.map(part=>part.length));
  assert.deepEqual(sizes(await state()),sizes(scheme));
  // … and a file without that part is still a drawing
  const bare=Buffer.from(xml.toString('utf8').replace(/<scheme[\s\S]*<\/scheme>/,''));
  await press('Control+n');
  await load({name:'multistep.cdxml',mimeType:'text/xml',buffer:bare},scheme.json.atoms.length);
  const plain=await state();
  assert.equal(plain.json.arrows.length,2);
  assert(plain.json.arrows.every(r=>!r.rxn));
  const uncertain=await step(0);
  assert.equal(uncertain.atoms.length+uncertain.bonds.length+uncertain.texts.length,0);
  assert.deepEqual(uncertain.arrows,[plain.json.arrows[0].id]);
  // The shaft is a valid graphical selection, but not a molecule.
  await press('Control+e');
  const format=p.locator('.xdlg select').first(),scope=p.locator('.xdlg select').nth(1);
  const exportButton=p.locator('.dialog .dfoot .primary');
  assert.equal(await scope.inputValue(),'sel');
  for(const f of ['smi','mol','sdf']){
    await format.selectOption(f);
    assert(await exportButton.isDisabled(),f);
    assert.equal(await p.locator('.xdlg .xsize').innerText(),'没有可导出的结构');
  }
  await format.selectOption('svg');assert(await exportButton.isEnabled());
  await format.selectOption('smi');await scope.selectOption('all');assert(await exportButton.isEnabled());
  await scope.selectOption('sel');assert(await exportButton.isDisabled());
  await press('Escape');
  // A drawing without reaction metadata cannot identify the complete step.
  // Even after Select All, double-clicking a shaft must narrow the selection.
  assert.deepEqual(await step(0,true),uncertain);
  await press('ArrowRight');
  const nudged=await state();
  assert.deepEqual(nudged.json.atoms,plain.json.atoms);
  assert.deepEqual(nudged.json.bonds,plain.json.bonds);
  assert.equal(nudged.json.arrows[0].x1,plain.json.arrows[0].x1+1);
  assert.deepEqual(nudged.json.arrows[1],plain.json.arrows[1]);
  await press('Control+z');assert.deepEqual(await state(),plain);
  assert.deepEqual((await step(1,true)).arrows,[plain.json.arrows[1].id]);
  await press('Delete');
  const removed=await state();
  assert.deepEqual(removed.json.atoms,plain.json.atoms);
  assert.deepEqual(removed.json.bonds,plain.json.bonds);
  assert.deepEqual(removed.json.arrows,[plain.json.arrows[0]]);
  await press('Control+z');assert.deepEqual(await state(),plain);
  await press('Control+n');await load(sample('aspirin.chemdoc'),13);await press('Control+a');
  const noArrows=await state();await press('Control+Shift+x');await frame();
  assert.deepEqual(await state(),noArrows);assert.equal(await dlg.count(),0);
  console.log('Reaction layout UI: menu, inspector, preview, undo, mapped RSMI, CDXML step selection, reopen and SVG passed.');
},{width:1312,height:820,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1});
