// Real file chooser, mouse, keyboard, dialogs, save and export. No app
// functions are invoked to perform a drawing or a selection.
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
probe(async({p,frame,closeSavedTab})=>{
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const state=()=>p.evaluate(()=>{
    const id=io.identifiers(a.doc);
    return {doc:a.doc.toJSON(),smiles:id.smiles,inchi:id.inchi,mark:a.history.position(),dirty:a.dirty,
      undo:a.history.undoStack.length,redo:a.history.redoStack.length,pending:!!a.history.pending,
      sel:Object.fromEntries(Object.entries(a.editor.sel).map(([k,s])=>[k,[...s]]))};
  });
  const shot=async name=>{
    if(process.env.QA_DIR)await p.screenshot({path:path.join(process.env.QA_DIR,name+'.png')});
  };
  const load=async(file,count)=>{
    const wait=p.waitForEvent('filechooser');await key('Control+o');
    await (await wait).setFiles(typeof file==='string'?path.resolve(__dirname,'../examples/'+file+'.chemdoc'):file);
    await probe.until(p,n=>a.doc.atoms.size===n&&a.tabs.available()&&!a.history.pending,count);
    await key('Control+0');await key('Escape');
  };
  const ok=p.locator('.dialog .dfoot .primary');
  const save=async (name,ext='chemdoc')=>{
    if(ext!=='chemdoc'){await key('Control+e');await p.locator('#export-format').selectOption(ext);await frame();}
    const dl=p.waitForEvent('download');
    if(ext==='chemdoc')await key('Control+s');else await ok.click();
    const buffer=await fs.readFile(await (await dl).path());await frame();
    if(process.env.QA_DIR)await fs.writeFile(path.join(process.env.QA_DIR,name+'.'+ext),buffer);
    return {name:name+'.'+ext,buffer,mimeType:'application/octet-stream'};
  };
  const point=(kind,id)=>p.evaluate(([kind,id])=>{
    const ed=a.editor,r=ed.svg.getBoundingClientRect(),t=a.doc[kind].get(id);
    const u=a.doc.atoms.get(t?.a),v=a.doc.atoms.get(t?.b);
    const m=ed.toScreen(kind==='atoms'?t:kind==='bonds'?{x:(u.x+v.x)/2,y:(u.y+v.y)/2}:
      {x:(t.x1+t.x2)/2,y:(t.y1+t.y2)/2});
    return [r.x+m.x,r.y+m.y];
  },[kind,id]);
  const pick=async(kind,id,shift=false)=>{
    if(shift)await p.keyboard.down('Shift');
    await p.mouse.click(...await point(kind,id));if(shift)await p.keyboard.up('Shift');
    await frame();assert((await state()).sel[kind].includes(id),'pick '+kind+' '+id);
  };
  const node=(d,id)=>d.doc.atoms.find(a=>a.id===id);
  const check=(s,i,j,r)=>{
    const u=node(s,i),v=node(s,j),t=r*Math.PI/180;
    assert(Math.abs((v.y-u.y)*Math.cos(t)-(v.x-u.x)*Math.sin(t))<1e-7,'orientation '+r);
  };
  const identity=(s,t)=>{
    assert.equal(s.smiles,t.smiles);assert.equal(s.inchi,t.inchi);
    assert.deepEqual(s.doc.bonds,t.doc.bonds);
    for(const b of s.doc.bonds){
      const dist=d=>{const u=node(d,b.a),v=node(d,b.b);return Math.hypot(v.x-u.x,v.y-u.y);};
      assert(Math.abs(dist(s)-dist(t))<1e-7);
    }
  };
  const select=(v)=>p.locator('.precise-turn select').selectOption(v);
  const angle=p.locator('.precise-turn input[data-turn-angle]');
  const apply=async()=>{await ok.click();await frame();await ok.waitFor({state:'detached'});};
  const undoRedo=async(before,after)=>{
    assert.equal(after.undo,before.undo+1);assert.equal(after.pending,false);
    await key('Control+z');const old=await state();assert.deepEqual(old.doc,before.doc);
    await key('Control+y');assert.deepEqual((await state()).doc,after.doc);
  };
  await load('perspective-after',8);
  const initial=await state();assert(initial.smiles.includes('@'));assert(node(initial,1).tilt);
  await shot('axis-start');await pick('bonds',14);
  assert.equal(await p.locator('#pProps .ins-name').innerText(),'实楔键');
  assert.equal(await p.locator('#pProps [data-sec=bondEnds]').getAttribute('open'),null);
  await p.locator('#pProps .axis-turn [data-dir=h]').click();await frame();
  const horizontal=await state();identity(horizontal,initial);check(horizontal,5,13,0);
  assert.deepEqual(horizontal.sel.bonds,[14]);
  await p.locator('#pProps .axis-turn [data-dir=h]').click();await frame();
  assert.deepEqual(await state(),horizontal);
  await key('Escape');await undoRedo(initial,horizontal);
  await pick('atoms',2);await pick('atoms',5,true);
  const selected=await state();await key('Control+r');await angle.fill('361');await frame();
  assert(await ok.isDisabled());await angle.fill('32.5');await frame();assert(await ok.isEnabled());
  assert.deepEqual((await state()).doc,selected.doc);
  await key('Escape');assert.deepEqual(await state(),selected);
  await key('Control+r');await angle.fill('32.5');await frame();
  await shot('axis-angle');await apply();
  const precise=await state();identity(precise,initial);check(precise,2,5,32.5);
  assert.deepEqual(precise.doc.texts[0].gen,initial.doc.texts[0].gen);
  await key('Escape');await shot('axis-after');const doc=await save('axis');
  const graphic=await save('axis','svg');assert.match(graphic.buffer.toString(),/<svg/);
  await closeSavedTab();await load(doc,8);
  const reopened=await state();check(reopened,2,5,32.5);identity(reopened,initial);
  assert(node(reopened,1).tilt);
  assert.deepEqual((await save('axis-reopened','svg')).buffer,graphic.buffer);
  await load('stepwise',17);
  const step=await state();
  const fragments=await p.evaluate(()=>a.doc.fragments().filter(f=>f.length>1).map(f=>a.doc.bondsWithin(new Set(f)).map(b=>b.id)));
  const [first,second]=[fragments[0][0],fragments[1][1]];
  await pick('bonds',first);
  await key('Control+r');await select('axis');await angle.fill('41');await apply();await key('Escape');
  const tilted=await state();identity(tilted,step);
  await pick('bonds',first);await pick('bonds',second,true);await key('Control+r');
  await select('parallel');await frame();assert(!await angle.isVisible());await apply();
  const parallel=await state();identity(parallel,tilted);assert.deepEqual(parallel.doc.arrows,step.doc.arrows);
  for(const id of [first,second]){
    const b=parallel.doc.bonds.find(t=>t.id===id);check(parallel,b.a,b.b,41);
  }
  await key('Escape');await undoRedo(tilted,parallel);
  // Rotate one end towards an unconnected Cl. Preview and direct controls
  // must both refuse the apparent merge, keeping the prior undo available.
  await key('Control+n');await p.waitForFunction(()=>a.tabs.available()&&!a.doc.atoms.size);
  const m=p.mouse,r=await p.locator('.canvas-svg').boundingBox(),x=r.x+360,y=r.y+277;
  const away=async()=>{await m.move(x-194,y-164);await frame();};
  await away();await key('1');const bl=await p.evaluate(()=>a.editor.bl*a.editor.zpx);
  await m.move(x,y);await m.down();await m.move(x+bl,y,{steps:4});await m.up();await frame();await away();
  const carbon=await state();
  await p.getByRole('button',{name:'原子 Cl',exact:true}).first().click();
  await m.click(x+bl/2,y+bl/2);await frame();await away();await key('v');
  await m.click(x+bl/2,y);await frame();const neighbours=await state();
  assert.equal(neighbours.doc.atoms.length,3);assert.equal(neighbours.doc.bonds.length,1);
  await key('Control+r');const pos=await angle.boundingBox();
  await angle.fill('90');await frame();await shot('contact-protected');
  assert(await ok.isDisabled());assert.match(await p.locator('.precise-turn .fine-preview').innerText(),/重叠/);
  assert.deepEqual(await angle.boundingBox(),pos);
  await angle.fill('15');await frame();assert(await ok.isEnabled());assert.deepEqual(await angle.boundingBox(),pos);
  await key('Escape');assert.deepEqual(await state(),neighbours);
  await p.locator('.axis-turn [data-dir=v]').click();await frame();
  const direct=await state();
  assert.deepEqual(direct.doc,neighbours.doc);assert.equal(direct.undo,neighbours.undo);
  assert.equal(direct.redo,neighbours.redo);assert.equal(direct.pending,false);
  await key('Escape');await undoRedo(carbon,direct);
  // At 100% zoom the remaining ink between O and the carbon may be
  // shorter than two atom hit radii. Select it by its visible centre.
  const buffer=Buffer.from(await p.evaluate(async()=>{
    const d=new D(),l=d.style.bondLength,c=d.addAtom(0,0),
      o=d.addAtom(0,-l,{el:'O'}),oh=d.addAtom(l*Math.sqrt(3)/2,l/2,{el:'O'});
    d.addBond(o.id,c.id,{order:2});d.addBond(c.id,oh.id);
    return (await import('./js/native-file.js')).nativeText(d,D.fromJSON);
  }));
  await load({name:'acid.chemdoc',buffer,mimeType:'application/octet-stream'},3);
  await key('Control+1');await key('Escape');
  const acid=await state();
  const targets=await p.evaluate(()=>{
    const e=a.editor,r=e.svg.getBoundingClientRect();
    return [...a.doc.bonds.values()].flatMap(b=>e.scene.bondGeom.get(b.id).items.filter(t=>t.t==='line').map(line=>{
      const q=e.toScreen({x:(line.x1+line.x2)/2,y:(line.y1+line.y2)/2});
      return [b.id,Math.round(q.x+r.left),Math.round(q.y+r.top)];
    }));
  });
  assert.equal(targets.length,3);
  for(const [id,x,y]of targets){
    await m.click(x,y);await frame();
    assert.deepEqual((await state()).sel.bonds,[id]);
    await key('Control+r');await angle.waitFor();await key('Escape');await key('Escape');
  }
  for(const {id}of acid.doc.atoms){
    await pick('atoms',id);assert.deepEqual((await state()).sel.bonds,[]);await key('Escape');
  }
  assert.deepEqual((await state()).doc,acid.doc);
  console.log('Contact guard, bond and atom-pair orientation, Ctrl+R, parallel series, cancel, perspective, stereo, undo and reopened SVG passed.');
},{width:1280,height:800,scale:1.25,secure:true});
