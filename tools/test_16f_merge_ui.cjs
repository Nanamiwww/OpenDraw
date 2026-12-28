// Native-file fixtures enter via the document picker. Only mouse/keyboard
// events move or merge atoms. The probes below read the editor state.
'use strict';
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises');
const output=process.env.OD16F_PROOF;
probe(async({p,frame,waitForStartupRecovery,closeSavedTab})=>{
  await waitForStartupRecovery();
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const shot=async name=>{if(output)await p.screenshot({path:path.join(output,name+'.png')});};
  const load=async(points,edges)=>{
    const sample=await p.evaluate(async ([pts,edges])=>{
      const d=new D();
      for(const [x,y,el='C'] of pts)d.addAtom(x*14.4,y*14.4,{el});
      for(const [a,b,order=1,stereo=''] of edges)d.addBond(a,b,{order,stereo});
      return (await import('./js/native-file.js')).nativeText(d);
    },[points,edges]);
    await key('Control+n');await probe.until(p,()=>!a.doc.atoms.size&&a.tabs.available());
    const chooser=p.waitForEvent('filechooser');await p.keyboard.press('Control+o');
    await(await chooser).setFiles({name:'bonding.chemdoc',mimeType:'application/octet-stream',buffer:Buffer.from(sample)});
    await probe.until(p,n=>a.doc.atoms.size===n&&a.tabs.available(),points.length);
    await key('Escape');await key('v');await key('Control+0');
  };
  const read=()=>p.evaluate(()=>{
    const d=a.doc,e=a.editor,r=e.svg.getBoundingClientRect();
    const point=o=>{const t=e.toScreen(o);return [t.x+r.left,t.y+r.top];};
    return {pts:[...d.atoms.values()].map(point),drawing:d.toJSON(),drag:e.drag?.kind,blocked:!!e.preview?.blocked,
      candidate:e.preview?.target?.id,mark:a.history.position(),undos:a.history.undoStack.length,
      redo:a.history.redoStack.length,pending:!!a.history.pending,selected:[...e.sel.atoms]};
  });
  const save=async(svg=false)=>{
    if(svg){await key('Control+e');await p.locator('#export-format').selectOption('svg');await frame();}
    const result=p.waitForEvent('download');
    if(svg)await p.locator('.dialog .dfoot .primary').click();
    else await p.keyboard.press('Control+Shift+s');
    const download=await result,bytes=await fs.readFile(await download.path());await frame();
    assert(download.suggestedFilename().endsWith(svg?'.svg':'.chemdoc'));
    return bytes;
  };
  const drag=async(from,to)=>{
    await p.mouse.move(...from);await p.mouse.down();await p.mouse.move(...to,{steps:8});await frame();
    return read();
  };
  const drop=async()=>{await p.mouse.up();await frame();return read();};
  // File downloads use a separate notification that can legitimately
  // outlive the tab, even after its drawing has been closed.
  const dropNotices=()=>p.locator('#toasts .toast').evaluateAll(all=>
    all.filter(t=>t._channel==='atom-drop').map(t=>t.querySelector('.toast-msg').textContent));
  const unchanged=(a,b)=>{
    assert.deepEqual(b.drawing,a.drawing);assert.equal(b.mark,a.mark);
    assert.equal(b.undos,a.undos);assert.equal(b.redo,a.redo);
    assert(!b.pending&&!b.drag);
  };
  const alkane=[[[0,0],[1,0],[1.5,.866]],[[1,2],[2,3]]];
  const join=[[[0,0],[1,0],[-1,0],[0,-1],[0,1],[3,0],[3.5,.866]],[[1,2],[1,3],[1,4],[1,5],[6,7]]];
  const cases=[
    ['adjacent',...alkane,1,2],
    ['preselected',...alkane,1,2],
    ['preselected-ether',[[0,0,'O'],[.866,.5],[-.866,.5],[0,-2],[0,-3]],[[1,2],[1,3],[4,5]],4,1],
    ['preselected-terminal',...join,6,2],
    ['preselected-many',[...join[0],...Array.from({length:130},(_,i)=>[6+2*(i%13),2*Math.floor(i/13)])],join[1],6,2],
    ['carbon',...join,6,1],
    ['ether',[[0,0,'O'],[.866,.5],[-.866,.5],[0,-2],[0,-3]],[[1,2],[1,3],[4,5]],4,1],
    ['stereo',[[0,0],[-1,0],[.5,.866],[.5,-.866]],[[1,2],[1,3,1,'wedge'],[1,4,1,'hashw']],3,4],
    ['order',[[0,0],[-1,0],[.5,.866],[.5,-.866]],[[1,2],[1,3,2],[1,4]],3,4],
    ['elements',[[0,0,'N'],[1,0],[3,0,'O'],[4,0]],[[1,2],[3,4]],1,3]
  ];
  for(const [label,points,edges,src,dst] of cases){
    await load(points,edges);let before=await read();
    const reference=label==='preselected-ether'?await save(true):null;
    const from=before.pts[src-1],to=before.pts[dst-1];
    if(label.startsWith('preselected')){await p.mouse.click(...from);await frame();before=await read();}
    if(label==='preselected'){
      const size=p.locator('#sbSize');
      assert.equal(await size.textContent(),'','a bare vertex has no printable area');
      assert.equal(await size.getAttribute('title'),'');
      await key('Escape');assert.match(await size.textContent(),/cm/);
      await p.mouse.click(...from);await frame();before=await read();
    }
    const preview=await drag(from,to);
    assert.equal(preview.drag,label.startsWith('preselected')?'moveSel':'moveAtom',label);
    assert.equal(preview.candidate,dst,label);assert(preview.blocked,label);
    if(label==='carbon')await shot('too-many-bonds');
    const after=await drop();unchanged(before,after);
    const alerts=await dropNotices();
    assert.equal(alerts.length,1,JSON.stringify(alerts));
    if(label.startsWith('preselected'))assert.deepEqual(after.selected,before.selected);
    if(label==='stereo')await shot('wedges-restored');
    if(reference){
      await key('Escape');
      const file=await save();assert((await save(true)).equals(reference));
      await closeSavedTab();
      const epoch=await p.evaluate(()=>a.docEpoch);
      const chooser=p.waitForEvent('filechooser');await p.keyboard.press('Control+o');
      await(await chooser).setFiles({name:'ether.chemdoc',buffer:file,mimeType:'application/octet-stream'});
      await probe.until(p,old=>a.docEpoch!==old&&a.doc.atoms.size===5&&a.tabs.available(),epoch);
      await key('Escape');await key('Control+0');
      assert.deepEqual((await read()).drawing,before.drawing);
      assert((await save(true)).equals(reference));
      if(output){
        await fs.writeFile(path.join(output,'ether.chemdoc'),file);
        await fs.writeFile(path.join(output,'ether.svg'),reference);
      }
    }
    if(label==='preselected-terminal'){
      assert.match(alerts[0],/Esc/);
      await shot('protected-move');
      const [x,y]=to;
      const diagonal=[x+(from[0]-x)*.2,y-(from[0]-x)*.2];
      const ok=await drag(from,diagonal);assert(!ok.blocked);
      const moved=await drop();
      assert.equal(moved.undos,before.undos+1);
      assert.notDeepEqual(moved.drawing.atoms,before.drawing.atoms);
      assert.deepEqual(moved.drawing.bonds,before.drawing.bonds);
      assert.equal((await dropNotices()).length,0);
      await key('Control+z');assert.deepEqual((await read()).drawing,before.drawing);
      await key('Escape');const pick=await drag(from,to);
      assert.equal(pick.drag,'moveAtom');assert(!pick.blocked);
      const joined=await drop();assert.equal(joined.drawing.atoms.length,6);
    }
  }

  // A real irregular short bond is allowed. The guard must not depend on
  // the much larger label/selection hit area at reduced zoom.
  await load(...alkane);const before=await read(),[x,y]=before.pts[0],end=before.pts[1];
  await drag([x,y],[x+.65*(end[0]-x),y]);const shorter=await drop();
  assert.equal(shorter.undos,before.undos+1);assert.equal(shorter.drawing.atoms.length,3);
  await key('Control+z');const reset=await read();assert.deepEqual(reset.drawing,before.drawing);
  // Blocked gestures cannot consume an existing redo.
  await drag([x,y],end);unchanged(reset,await drop());
  await key('Control+y');assert.deepEqual((await read()).drawing,shorter.drawing);

  // Moving off a rejected site clears the warning within the same drag.
  // Escape is lossless. A valid merge can then be undone/redone in one step.
  await load(...join);const initial=await read(),pts=initial.pts;
  const steer=async()=>{
    const invalid=await drag(pts[5],pts[0]);assert(invalid.blocked);
    await p.mouse.move(...pts[1],{steps:4});await frame();
    const ok=await read();assert(!ok.blocked);assert.equal(ok.candidate,2);
  };
  await steer();await key('Escape');unchanged(initial,await drop());
  await key('Escape');await steer();const done=await drop();
  assert.equal(done.drawing.atoms.length,6);assert.equal(done.drawing.bonds.length,5);
  assert.equal(done.undos,initial.undos+1);assert(!done.pending);
  assert.equal(await p.evaluate(()=>a.doc.degree(2)),2);
  assert(await p.evaluate(()=>io.identifiers(a.doc).rdkitOk));
  await key('Control+z');assert.deepEqual((await read()).drawing,initial.drawing);
  await key('Control+y');assert.deepEqual((await read()).drawing,done.drawing);
  if(output)await fs.writeFile(path.join(output,'merge.json'),JSON.stringify({rejected:cases.map(c=>c[0]),shortened:true,
    redoPreserved:true,reopenAndSvg:true,steering:true,escape:true,merged:done.drawing.atoms.length,undo:true,redo:true},null,2));
  console.log('Atom drop: '+cases.length+' rejected, editable short bond, redo retention, retarget, escape and merge history passed');
},{width:1460,height:980,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
