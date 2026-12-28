// Exercise real pointer and keyboard events. Only the public example is opened.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const proof=process.env.OD_GUIDE_PROOF;
const sample=path.resolve(__dirname,'../examples/esterification.chemdoc');
const eq=(v,t,eps=1e-5)=>assert(Math.abs(v-t)<eps,v+' != '+t);

require('./browser-local.cjs')(async({p,frame})=>{
  const press=async k=>{await p.keyboard.press(k);await frame()};
  const mod=async(k,on)=>{if(on)await p.keyboard.down(k);else await p.keyboard.up(k);await frame()};
  const view=async(label)=>{
    await p.locator('#menubar button').nth(2).click();
    await p.locator('#popups .menu .mi-label').getByText(label,{exact:true}).first().click();
    await frame();
  };
  const download=async(fn,name)=>{
    const wait=p.waitForEvent('download');await fn();
    const out=await wait;
    if(proof)await out.saveAs(path.join(proof,name));
    return fs.readFile(await out.path(),'utf8');
  };
  const open=async file=>{
    await p.waitForFunction(()=>a.tabs.available()); // (a dialog or a save may still be closing)
    const chooser=p.waitForEvent('filechooser');await press('Control+o');
    await(await chooser).setFiles(file);
    await p.waitForFunction(()=>a.doc.atoms.size===14);await frame();
    await press('v');await press('Control+0');
  };
  const state=()=>p.evaluate(async()=>{
    const e=a.editor,d=a.doc,{atomsBox,textBox}=await import('./js/arrange.js');
    const scene=e.currentScene(), f=d.fragmentOf(13), b=atomsBox(d,scene,f), r=d.arrows.get(25);
    const rect=e.svg.getBoundingClientRect();
    const screen=q=>{const s=e.toScreen(q);return [s.x+rect.x,s.y+rect.y]};
    const center=b=>({x:(b.x1+b.x2)/2,y:(b.y1+b.y2)/2});
    const at=id=>d.atoms.get(id);
    const bond=(i,j)=>screen({x:(at(i).x+at(j).x)/2,y:(at(i).y+at(j).y)/2});
    const marks=sel=>e.svg.querySelectorAll(sel).length;
    const orig=e.aids.origin;
    const moleculeAxes=d.fragments().map(ids=>center(atomsBox(d,scene,ids)).y);
    return {moleculeAxes,xy:center(b),axis:center(r),err:(center(b).y-center(r).y)*e.zpx,pt:bond(13,14),z:e.zpx,
      ref:screen(center(r)),plus:screen(center(textBox(d,scene,27))),p:screen(at(13)),water:screen(at(24)),
      start:screen(at(1)),finish:screen(at(24)),mark:a.history.position(),num:d.atoms.size,sel:e.selectedAtomIds().size,
      drag:e.drag?.kind||null,origin:orig,handle:orig?screen(orig):null,corner:[rect.x+8,rect.y+9],
      lines:[...e.svg.querySelectorAll('.smart-guide')].map(x=>x.dataset.axis+':'+x.dataset.snap),
      grid:document.querySelector('#canvasWrap').classList.contains('grid'), gridSnap:!!a.settings.gridSnap,
      unit:e.svg.querySelector('.ruler-unit')?.textContent,extent:marks('.ruler-extent'),cursor:marks('.ruler-cursor'),
      ring:marks('.crosshair-handle'),snap:a.settings.smartGuides!==false,
      offset:e.drag?.placement?{x:e.drag.placement.x,y:e.drag.placement.y}:null};
  });
  const drag=async([x,y],dx,dy,steps=6)=>{
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x+dx,y+dy,{steps});await frame();return state();
  };
  const up=async()=>{await p.mouse.up();await frame();return state()};
  const cancel=async()=>{await press('Escape');return up()};
  const snapProof=async(name,margin=70)=>{
    if(!proof)return;
    const s=await state(), [x,y]=s.start;
    await p.screenshot({path:path.join(proof,name+'.png'),clip:{x:Math.floor(x-38),y:Math.floor(s.ref[1]-margin),
      width:Math.ceil(s.finish[0]-x+104),height:2*margin}});
  };
  await open(sample);
  const b=await state();assert(b.snap);assert(Math.abs(b.err)>5);
  const dx=-16,dy=3.3-b.err;
  const orig=await p.evaluate(()=>a.history.snapshot());
  const on=await drag(b.pt,dx,dy,7);
  assert.equal(on.drag,'moveFrag');eq(on.err,0);
  assert.deepEqual(on.lines,['x:before','y:center']);
  await snapProof('reaction-guides');
  await mod('Alt',true);
  const off=await state();eq(off.err,3.3,.001);assert.deepEqual(off.lines,[]);
  await mod('Alt',false);eq((await state()).err,0);
  await mod('Shift',true);eq((await state()).err,b.err);
  await mod('Shift',false);eq((await state()).err,0);
  const done=await up();eq(done.err,0);assert.deepEqual(done.lines,[]);assert.notEqual(b.mark,done.mark);
  await snapProof('reaction-aligned');
  await press('Control+z');eq((await state()).err,b.err);
  await press('Control+y');eq((await state()).err,0);
  await press('Control+z');
  await drag(b.pt,dx,dy);
  await p.mouse.wheel(0,42);await p.waitForFunction(()=>Math.abs(a.editor.drag.placement.y*a.editor.zpx)>35);
  const aborted=await cancel();eq(aborted.err,b.err);assert.equal(aborted.mark,b.mark);
  assert.equal(await p.evaluate(()=>a.history.snapshot()),orig);
  await press('Control+0');

  await view('智能辅助线');
  assert.equal((await state()).snap,false);
  const free=await drag((await state()).pt,dx,dy);
  eq(free.err,3.3,.001);assert.deepEqual(free.lines,[]);
  await cancel();
  await view('吸附到网格');
  const g=await state();assert(g.grid&&g.gridSnap);
  const step=await p.evaluate(()=>a.editor.bl/2);
  const toGrid=v=>(Math.round((v+30)/step)*step-v)*g.z+2;
  const gm=await drag(g.pt,toGrid(g.xy.x),toGrid(g.xy.y));
  assert.deepEqual(gm.lines,['x:grid','y:grid']);
  for (const v of Object.values(gm.xy)) eq(v/step,Math.round(v/step));
  await cancel();await view('背景网格');assert(!(await state()).gridSnap);
  await view('智能辅助线');await view('标尺');await view('十字参考线');
  const h=await state();assert.equal(h.unit,'cm');assert.equal(h.ring,1);
  await p.mouse.click(...h.corner);await frame();assert.equal((await state()).unit,'pt');
  const ring=[h.handle[0]+7,h.handle[1]];
  const moving=await drag(ring,95,-85);assert.equal(moving.drag,'crosshair');
  const f=await cancel();assert.deepEqual(f.origin,h.origin);
  const ref=await drag(ring,100,h.ref[1]-h.handle[1]+2);
  assert.equal(ref.drag,'crosshair');eq(ref.origin.y,h.axis.y);
  const refDone=await up();assert.equal(refDone.mark,b.mark);assert.deepEqual(refDone.lines,[]);
  assert.equal(await p.evaluate(()=>a.history.snapshot()),orig);
  const hold=await drag(refDone.pt,dx,dy);
  assert(hold.cursor && hold.extent===2);eq(hold.err,0);
  if(proof)await p.screenshot({path:path.join(proof,'drafting-rulers.png')});
  await up();
  const txt=await download(()=>press('Control+s'),'reaction-aligned.chemdoc');
  const saved=JSON.parse(txt);assert.equal(saved.atoms.length,14);
  assert.deepEqual(saved.bonds,JSON.parse(orig).bonds);
  await press('Control+e');await p.locator('.dialog select').first().selectOption('svg');
  const svg=await download(()=>p.locator('.dialog .dfoot .primary').click(),'reaction-aligned.svg');
  assert.match(svg,/<svg/);
  assert.doesNotMatch(svg+txt,/smart-guide|paper-axes|crosshair|ruler-|gridSnap|smartGuides|data-snap/);
  await press('Control+n');
  await open({name:'again.chemdoc',mimeType:'application/json',buffer:Buffer.from(txt)});
  eq((await state()).err,0);
  await view('十字参考线');await view('标尺');
  // A single bonded atom remains a chemistry edit, never a layout operation.
  const atom=await drag((await state()).p,4,14);
  assert.equal(atom.drag,'moveAtom');assert.deepEqual(atom.lines,[]);
  await cancel();await press('Escape');
  const w=await state();
  const molecule=await drag(w.water,20,3);
  assert.equal(molecule.drag,'moveAtom');assert(molecule.lines.includes('y:center'));
  await cancel();await press('Escape');
  const plus=await drag(w.plus,21,-3);
  assert.equal(plus.drag,'moveSel');assert(plus.lines.includes('y:center'));
  await cancel();await press('Escape');
  const cap=await p.evaluate(()=>{
    const t=a.doc.addText(0,0,'Condition\n40 °C',{align:'center',arrowAnchor:{id:25,side:'above'}});
    a.editor.requestRender();return {id:t.id,x:t.x,y:t.y};
  });await frame();
  const r=await state();
  const moved=await drag(r.ref,16,3.1);
  assert.equal(moved.drag,'moveSel');assert(moved.lines.includes('y:center'));
  assert(r.moleculeAxes.some(y=>Math.abs(y-moved.axis.y)<1e-6));
  const after=await up();
  const label=await p.evaluate(id=>a.doc.texts.get(id),cap.id);
  eq(label.x-cap.x,after.axis.x-r.axis.x);eq(label.y-cap.y,after.axis.y-r.axis.y);assert.equal(label.arrowAnchor.id,25);
  await press('Control+z');
  await press('Control+a');const all=await state();
  const many=await drag(all.pt,33,-12);
  assert.equal(many.drag,'moveSel');assert.deepEqual(many.lines,[]);
  const esc=await cancel();assert.equal(esc.sel,14);assert.equal(esc.mark,all.mark);
  await view('标尺');await view('智能辅助线');
  await p.reload();await p.waitForFunction(()=>window.__app?.editor?.aids);
  await p.evaluate(()=>{window.a=__app});
  assert.equal(await p.evaluate(()=>a.settings.smartGuides),false);
  assert.equal(await p.evaluate(()=>a.settings.rulers),true);
  console.log('Real drag, transient guides, Alt/Shift, wheel/Esc, undo/redo, grid, rulers, crosshair, saved document/SVG, ions, +, anchored arrows and preferences passed.');
},{width:1380,height:802,scale:1}).catch(e=>{console.error(e);process.exitCode=1});
