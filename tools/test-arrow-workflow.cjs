// Pointer gestures against the real drawing surface, never the system clipboard.
const assert=require('node:assert/strict'), probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const ev=(fn,arg)=>p.evaluate(fn,arg);
  const setup=async(tool,withAtoms=false)=>{
    const pt=await ev(({tool,withAtoms})=>{
      const d=new D(),e=a.editor;
      if(withAtoms){d.addAtom(-90,-50,{el:'O'});d.addAtom(-15,-50,{el:'N'});}
      a.replaceDoc(d);e.setTool(tool);e.svg.focus();e.render();a.ui.refresh();
      const box=e.svg.getBoundingClientRect();
      return [Math.round(box.left+box.width*.37),Math.round(box.top+box.height*.64)];
    },{tool,withAtoms});await frame();return pt;
  };
  const drag=async([x,y],dx,dy,key)=>{
    if(key)await p.keyboard.down(key);
    await p.mouse.move(x,y);await p.mouse.down();
    if(dx||dy)await p.mouse.move(x+dx,y+dy,{steps:4});
    await p.mouse.up();if(key)await p.keyboard.up(key);await frame();
  };
  const read=()=>ev(()=>{
    const d=a.doc,e=a.editor,box=e.svg.getBoundingClientRect();
    const xy=(x,y)=>{const z=e.toScreen({x,y});return [z.x+box.left,z.y+box.top]};
    return {n:d.atoms.size,b:d.bonds.size,s:[...e.sel.arrows],
      r:[...d.arrows.values()].map(r=>({id:r.id,k:r.kind,bias:r.bias,bend:r.curv,
        start:xy(r.x1,r.y1),end:xy(r.x2,r.y2),len:Math.hypot(r.x2-r.x1,r.y2-r.y1)*e.zpx}))};
  });
  const one=async()=>{
    const z=await read();assert.equal(z.r.length,1,JSON.stringify(z));
    assert.deepEqual(z.s,[z.r[0].id]);return z.r[0];
  };
  // The unselected canvas is the default state immediately after drawing.
  // A previously expanded chemistry section must not put C2H7 back on screen.
  {
    const sidebar=p.locator('#pProps'), correction=sidebar.getByText('改为反应箭头',{exact:true});
    const gesture=await setup({kind:'bond',variant:'dative'});
    const pref=await ev(()=>{
      const old={tab:a.settings.insTab||'edit',open:!!a.settings.sec?.chem};
      a.settings.insTab='chem';a.settings.sec={...a.settings.sec,chem:true};
      return old;
    });
    await drag(gesture,128,0);
    const check=async()=>{
      await frame();
      assert.equal(await sidebar.locator('.ins-formula').count(),0,'unexpected formula for a possible arrow');
      assert.ok(!/31\.08/.test(await sidebar.innerText()),'do not show the misleading mass before explicit inspection');
      assert.equal(await correction.count(),1);
      assert.equal(await sidebar.locator('[data-sec=chem][open]').count(),0);
    };
    await ev(()=>{const e=a.editor;e.clearSelection(false);e.selectionChanged();a.ui.buildProps()});
    await check();
    await ev(()=>{a.editor.setTool({kind:'select'});a.editor.selectFragment(1);a.ui.buildProps()});
    await check();
    await sidebar.locator('[data-sec=chem] summary').first().click();
    await sidebar.getByText(/31\.08/).first().waitFor();
    assert.equal(await correction.count(),1,'keep the warning during deliberate chemical inspection');
    await ev(()=>{a.editor.clearSelection(false);a.editor.selectionChanged();a.ui.buildProps()});
    await check();await correction.click();await frame();
    const r=await read();assert.equal(r.b,0);assert.equal(r.n,0);assert.equal(r.r.length,1);assert.deepEqual(r.s,[r.r[0].id]);
    await ev(()=>a.history.undo());await frame();
    assert.equal((await read()).b,1);assert.equal((await read()).n,2);await check();
    await ev(({tab,open})=>{
      a.settings.insTab=tab;a.settings.sec={...a.settings.sec,chem:open};
      const d=new D();d.addBond(d.addAtom(-5,0).id,d.addAtom(10,0).id,{order:1});
      a.replaceDoc(d);a.ui.refresh();
    },pref);
    await frame();assert.equal(await correction.count(),0);
    assert.match(await sidebar.locator('.ins-formula').innerText(),/30\.07/);
    console.log('Canvas and selected dative safeguards, remembered inspector state, explicit chemistry, undo and ethane passed.');
  }
  const arrow={kind:'arrow',variant:'arrow'};
  // A key pressed before pointerup cannot delete the working arrow, strand
  // an open transaction or clear the handles on a cancelled resize.
  {
    const errors=[];p.on('pageerror',err=>errors.push(err.message));
    const resize=async(tip,dx,key)=>{
      await p.mouse.move(...tip);await p.mouse.down();
      await p.mouse.move(tip[0]+dx,tip[1],{steps:3});
      assert.equal(await ev(()=>a.editor.drag?.kind),'arrowHandle');
      if(key)await p.keyboard.press(key);
      await p.mouse.up();await frame();
      assert.ok(await ev(()=>!a.editor.drag&&!a.history.pending),'no stranded drag after '+key);
      assert.deepEqual(errors,[]);
    };
    for(const k of ['v','Delete','Backspace','ArrowRight','Escape','Control+z','Control+y']){
      const s=await setup(arrow);await drag(s,102,0);
      const initial=await one();await resize(initial.end,37,k);
      const next=await one();assert.deepEqual(next.start,initial.start,k);
      if(['Escape','Control+z','Control+y'].includes(k)){
        assert.deepEqual(next,initial,k);
        await resize(initial.end,37,'');
      }
      const done=await one();
      assert.equal(done.id,initial.id);
      assert.ok(Math.abs(done.len-initial.len-37)<1,k);
      await ev(()=>a.history.undo());await frame();
      assert.deepEqual((await read()).r,[initial],k+' undo must restore the original geometry');
    }
    const free=await setup(arrow);await p.mouse.move(...free);await p.mouse.down();
    await p.mouse.move(free[0]+60,free[1]);await p.keyboard.press('v');await p.keyboard.press('Delete');
    await p.mouse.up();await frame();await one();
    assert.equal(await ev(()=>a.editor.tool.kind),'arrow');
    await p.mouse.move(free[0],free[1]+45);await p.mouse.down();await p.mouse.move(free[0]+55,free[1]+45);
    await p.keyboard.press('Escape');await p.mouse.up();await frame();await one();
    assert.deepEqual(errors,[]);
    console.log('In-progress arrow gestures: V, Delete, Backspace, nudge, Escape, Ctrl+Z/Y, retry and undo passed.');
  }
  {
    const hit=await ev(()=>{
      const d=new D(),ed=a.editor;d.addBond(d.addAtom(-10,0).id,d.addAtom(10,0).id,{order:9});
      a.replaceDoc(d);ed.setTool({kind:'erase'});ed.render();a.ui.refresh();a.ui.live.open('properties');
      const box=ed.svg.getBoundingClientRect(),p=ed.toScreen({x:0,y:0});
      window.beforeErase=d;return [box.left+p.x,box.top+p.y];
    });
    const fix=p.locator('.live-panel').getByText('改为反应箭头',{exact:true});
    await fix.waitFor();await p.mouse.move(...hit);await p.mouse.down();await frame();
    assert.equal((await read()).b,0);
    await p.keyboard.press('Escape');await p.mouse.up();await frame();
    assert.ok(await ev(()=>a.doc!==window.beforeErase&&a.doc.bonds.size===1&&!a.history.pending));
    await fix.waitFor();await fix.click();await frame();
    assert.equal((await read()).r.length,1,'conversion should work right after cancelling erase');
    assert.equal((await read()).n,0);
    const stretch=async expected=>{
      const original=await one();
      assert.equal(await ev(()=>a.editor.tool.kind),expected,'a converted arrow must accept its visible handles');
      await drag(original.end,39,0);
      const next=await one();
      assert.equal(next.id,original.id);assert.deepEqual(next.start,original.start);
      assert.ok(Math.abs(next.len-original.len-39)<1);
      const doc=await read();assert.equal(doc.b,0);assert.equal(doc.n,0);
      await ev(()=>a.history.undo());await frame();
      assert.deepEqual((await read()).r,[original]);
    };
    await stretch('arrow');
    // With live properties pinned, the same correction can be requested
    // after switching to a different tool. None may intercept the tip.
    for(const tool of [{kind:'atom',el:'N'},{kind:'chain'},{kind:'ring',size:6},{kind:'text'},{kind:'bond',variant:'single'},
      {kind:'select'},{kind:'select',variant:'lasso'},{kind:'arrow',variant:'equil'}]){
      await ev(t=>{
        const d=new D(),ed=a.editor;
        d.addBond(d.addAtom(-10,0).id,d.addAtom(10,0).id,{order:9});
        a.replaceDoc(d);ed.setTool(t);ed.render();a.ui.refresh();
      },tool);
      await p.locator('.live-panel:not([data-pending])').getByText('改为反应箭头',{exact:true}).click();
      await frame();await stretch(tool.kind==='select'?'select':'arrow');
    }
    await ev(()=>{a.ui.live.open('');delete window.beforeErase});
    console.log('Live conversion remains actionable after eraser cancellation. All nine tool states resize and undo.');
  }
  const choices=await ev(()=>a.ui.toolButtons.find(b=>b._split?.variants.some(v=>v.tool?.variant==='arrow'))._split.variants.map(v=>v.tool));
  assert.equal(choices.length,13);
  for(const tool of choices){
    const start=await setup(tool);await drag(start,122,0);const before=await one();
    assert.equal(before.k,tool.variant);assert.equal(before.bias,tool.bias);
    await drag(before.end,61,9);const after=await one();
    assert.equal(after.id,before.id);assert.deepEqual(after.start,before.start);assert.equal(after.bend,before.bend);
    assert.ok(after.len>before.len+55);
    await drag(after.start,-19,4);const left=await one();
    assert.deepEqual(left.end,after.end);assert.equal(left.id,before.id);
    await drag([start[0],start[1]+84],102,0);assert.equal((await read()).r.length,2);
  }
  // Preview, release and history must agree even when the same pixel
  // gesture represents very different document lengths.
  for(const zoom of [.25,1,1.875,4,16])for(const tool of choices){
    const center=await setup(tool);
    await ev(z=>a.editor.setZoom(z),zoom);await frame();
    await drag(center,0,0);
    assert.ok(await ev(()=>{const r=[...a.doc.arrows.values()][0];
      return r.y1===r.y2&&Math.abs(r.x2-r.x1-a.editor.bl*2.6)<1e-5;}));
    await ev(()=>a.history.undo());await frame();
    assert.equal((await read()).r.length,0);
    await drag(center,17,0);
    assert.ok(Math.abs((await one()).len-17)<.05,tool.variant+' short drag');
    await ev(()=>a.history.undo());await frame();
    await drag(center,91,-29,'Alt');
    const free=await one();
    assert(Math.abs(free.end[0]-center[0]-91)<.1&&Math.abs(free.end[1]-center[1]+29)<.1);
    assert.equal((await read()).n,0);assert.equal((await read()).b,0);
    await ev(()=>a.history.undo());await frame();
    assert.equal((await read()).r.length,0);
    await ev(()=>a.history.redo());await frame();
    assert.deepEqual(await one(),free);
    // Redo must bring back the same active tip. Otherwise the next
    // adjustment quietly creates a second arrow beginning at that tip.
    await drag(free.end,26,12,'Alt');const longer=await one();
    assert.equal(longer.id,free.id);assert.deepEqual(longer.start,free.start);
    assert(Math.abs(longer.end[0]-free.end[0]-26)<.35&&Math.abs(longer.end[1]-free.end[1]-12)<.35);
    await ev(()=>a.history.undo());await frame();assert.deepEqual(await one(),free);
    await ev(()=>a.history.redo());await frame();assert.deepEqual(await one(),longer);
  }
  console.log('13 arrow choices × 5 zoom levels: click, 17 px drag, Alt, undo, redo, re-grab and no atoms.');
  // At high zoom a snapped tip can be outside its 8 px marker while
  // still hitting this arrow. Moving the whole arrow would keep its ID.
  for(const [zoom,dx,dy] of [[1,80,9],[2.4,80,9],[4,120,17],[8,120,17],[1,215,26]]){
    for(const mode of ['arrow','select','shift']){
      const start=await setup({kind:'arrow',variant:'arrow'});
      await ev(z=>a.editor.setZoom(z),zoom);await frame();
      await drag(start,dx,dy);const original=await one();
      if(mode==='select')await ev(()=>a.editor.setTool({kind:'select'}));
      if(mode==='shift')await p.keyboard.down('Shift');
      const x=start[0]+dx,y=start[1]+dy;
      await p.mouse.move(x+1,y);await p.mouse.move(x,y);
      assert(await ev(()=>a.editor.svg.classList.contains('over-tip')),mode+' hover at '+zoom);
      await p.mouse.down();
      assert.deepEqual(await ev(()=>[a.editor.drag.kind,a.editor.drag.which]),['arrowHandle',2]);
      await p.mouse.move(x+45,y);await p.mouse.up();
      if(mode==='shift')await p.keyboard.up('Shift');
      await frame();const now=await one();
      assert.equal(now.id,original.id);assert.deepEqual(now.start,original.start);
      assert(Math.abs(now.len-original.len-45)<1);
      if(mode==='shift')assert(Math.abs(now.end[1]-now.start[1])<.1);
      else assert(Math.abs(now.end[1]-y)<.1);
      await ev(()=>a.history.undo());await frame();
      const restored=await read();assert.deepEqual(restored.r,[original]);
      assert.deepEqual(restored.s,[original.id]);
    }
  }
  for(const length of [4,6,8]){
    const start=await setup({kind:'arrow',variant:'arrow'});
    await drag(start,length,0);const original=await one();
    await p.mouse.move(start[0]+length/2,start[1]);
    assert(!await ev(()=>a.editor.svg.classList.contains('over-tip')));
    await p.mouse.down();
    assert.equal(await ev(()=>a.editor.drag.kind),'moveSel');
    await p.mouse.move(start[0]+length/2+18,start[1]);await p.mouse.up();await frame();
    const moved=await one();assert(Math.abs(moved.len-original.len)<.1);
    assert(Math.abs(moved.start[0]-original.start[0]-18)<.1);
  }
  console.log('Snap: 15 immediate re-grabs keep the tail fixed. Three short shafts still move.');
  for(const length of [2,2.5,3]){
    const start=await setup({kind:'arrow',variant:'arrow'});
    await drag(start,100,0);
    await drag([start[0]+100,start[1]],length-100,0);
    const r=await one();assert(Math.abs(r.len-length)<.11,r.len+' vs '+length);
    const targets=await ev(()=>{
      const e=a.editor,[r]=a.doc.arrows.values();
      return [0,.5,1].map(t=>e.arrowHandleAt({x:r.x1+(r.x2-r.x1)*t,y:r.y1+(r.y2-r.y1)*t})?.which??null);
    });
    assert.deepEqual(targets,[1,null,2]);
    await p.mouse.move(start[0]+length/2,start[1]);await p.mouse.down();
    assert.equal(await ev(()=>a.editor.drag.kind),'moveSel');
    await p.mouse.move(start[0]+length/2+38,start[1]+9);await p.mouse.up();await frame();
    const moved=await one();assert(Math.abs(moved.len-r.len)<.1);
    assert(Math.abs(moved.start[0]-r.start[0]-38)<.1);
  }
  console.log('Shortened 2, 2.5 and 3 px arrows kept a movable shaft between both handles.');
  // The first snapped draw has its own redo mark. At the original mouse
  // release, grabbing again must not create a second arrow after redo.
  for(const zoom of [.25,1,2.4,4,8]){
    const start=await setup({kind:'arrow',variant:'arrow'});
    await ev(z=>a.editor.setZoom(z),zoom);await frame();
    const x=start[0]+350,y=start[1]+40;
    await drag(start,350,40);
    const r=await one();
    assert(Math.abs(r.end[1]-y)>30);
    await p.keyboard.press('Control+z');await frame();
    assert.equal((await read()).r.length,0);
    await p.keyboard.press('Control+y');await frame();
    assert.deepEqual(await one(),r);
    await p.mouse.down();
    assert.deepEqual(await ev(()=>[a.editor.drag.kind,a.editor.drag.which]),['arrowHandle',2]);
    await p.mouse.move(x+64,y+2);await p.mouse.up();await frame();
    const other=await one();
    assert.equal(other.id,r.id);assert.deepEqual(other.start,r.start);
    assert(Math.abs(other.end[0]-x-64)<.25&&Math.abs(other.end[1]-y-2)<.25);
    await p.keyboard.press('Control+z');await frame();
    assert.deepEqual(await one(),r);
    await p.keyboard.press('Control+z');await frame();
    assert.equal((await read()).r.length,0);
  }
  console.log('First draw: five snapped arrows were re-grabbed at the release position after undo and redo.');
  // V must restore only the handle adjustment, never translate the
  // whole arrow when the pointer is just outside the visible endpoint.
  for(const [zoom,dy] of [[1,9],[2.4,9],[4,15],[8,40]]){
    const start=await setup({kind:'arrow',variant:'arrow'});
    await ev(z=>a.editor.setZoom(z),zoom);await frame();
    await drag(start,202,0);const first=await one();
    await p.keyboard.press('v');await frame();
    assert.equal(await ev(()=>a.editor.tool.kind),'select');
    const x=start[0]+350,y=start[1]+dy;
    await p.mouse.move(...first.end);await p.mouse.down();await p.keyboard.down('Shift');
    await p.mouse.move(x,y);await p.mouse.up();await p.keyboard.up('Shift');await frame();
    const adjusted=await one();
    await p.keyboard.press('Control+z');await frame();assert.deepEqual(await one(),first);
    await p.keyboard.press('Control+y');await frame();assert.deepEqual(await one(),adjusted);
    await p.mouse.down();
    assert.deepEqual(await ev(()=>[a.editor.drag.kind,a.editor.drag.which]),['arrowHandle',2]);
    await p.mouse.move(x+91,y+2);await p.mouse.up();await frame();
    const after=await one();assert.deepEqual(after.start,first.start);assert.equal(after.id,first.id);
    assert(Math.hypot(after.end[0]-x-91,after.end[1]-y-2)<.25);
  }
  console.log('Selection tool: four snapped edits, undo, redo and same-position re-grab passed.');
  for(const switchAfter of [false,true]){
    const start=await setup({kind:'arrow',variant:'arrow'});
    await ev(()=>a.editor.setZoom(2.4));await frame();
    if(switchAfter){await drag(start,350,9);await p.keyboard.press('v');}
    else{
      await drag(start,202,0);const first=await one();
      await p.keyboard.press('v');await drag(first.end,148,9,'Shift');
    }
    const before=await one();
    await p.keyboard.press('Control+z');await p.keyboard.press('Control+y');await frame();
    assert.deepEqual(await one(),before);
    await p.keyboard.down('Shift');await p.mouse.down();
    assert.deepEqual(await ev(()=>[a.editor.drag.kind,a.editor.drag.which]),['arrowHandle',2]);
    await p.mouse.move(start[0]+441,start[1]+11);await p.mouse.up();await p.keyboard.up('Shift');await frame();
    const after=await one();assert.deepEqual(after.start,before.start);
    assert(after.len>before.len+90&&Math.abs(after.end[1]-after.start[1])<.2);
    await p.keyboard.press('Control+z');await frame();assert.deepEqual(await one(),before);
  }
  {
    const start=await setup({kind:'arrow',variant:'arrow'},true);
    await drag(start,150,0);const first=await one();await p.keyboard.press('v');
    const point=await ev(()=>{
      const e=a.editor,b=e.svg.getBoundingClientRect(),p=e.toScreen(a.doc.atoms.get(1));
      return [b.left+p.x,b.top+p.y];
    });
    await drag(point,0,0,'Shift');
    assert.deepEqual(await ev(()=>[...a.editor.sel.atoms]),[1]);
    assert.deepEqual(await one(),first);
  }
  console.log('Shift before pointer-down: two constrained retries, fixed tails and additive atom selection passed.');
  // A second snap may also land far from the pointer. Keep the
  // correct end through a click, a cancelled gesture and history replay.
  let repeated=0;
  for(const zoom of [1,2.4,4])for(const tail of [false,true]){
    const start=await setup({kind:'arrow',variant:'arrow'});
    await ev(z=>a.editor.setZoom(z),zoom);await frame();
    await drag(start,200,0);const r=await one(),where=tail?r.start:r.end;
    const dx=tail?-80:100,dy=tail?30:31;
    const [x,y]=[where[0]+dx,where[1]+dy];
    await drag(where,dx,dy,'Shift');
    const snapped=await one(),fixed=tail?'end':'start',moving=tail?'start':'end';
    assert(Math.abs(snapped[moving][1]-y)>8);
    assert.deepEqual(snapped[fixed],r[fixed]);
    const grab=async()=>{
      await p.mouse.move(x,y);await p.mouse.down();
      assert.deepEqual(await ev(()=>[a.editor.drag?.kind,a.editor.drag?.which]),['arrowHandle',tail?1:2]);
      repeated++;
    };
    await grab();await p.mouse.up();
    await grab();await p.mouse.move(x+28,y-19);await p.keyboard.press('Escape');await p.mouse.up();
    assert.deepEqual(await one(),snapped);
    await grab();const step=tail?-34:34;
    await p.mouse.move(x+step,y);await p.mouse.up();
    const adjusted=await one();
    assert.deepEqual(adjusted[fixed],r[fixed]);assert.equal(adjusted.id,r.id);
    assert(Math.abs(adjusted[moving][0]-x-step)<.25&&Math.abs(adjusted[moving][1]-y)<.25);
    await ev(()=>a.history.undo());await frame();
    assert.deepEqual(await one(),snapped);
    await grab();await p.mouse.up();
    await ev(()=>a.history.redo());await frame();
    assert.deepEqual(await one(),adjusted);
  }
  assert.equal(repeated,24);
  console.log('Shift adjustment: 24 retries at both release positions, including click, Escape and undo.');
  // CDXML represents an inhibition mark as two strokes. Only restore our
  // own named, intact pair. An ordinary group of lines must stay editable
  // as lines, even when the cap happens to be centred on the shaft.
  const exchange=await ev(async()=>{
    const {makeCdxml,makeCdx}=await import('./js/exporter.js');
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const {cdxToCdxml,cdxmlToCdx}=await import('./js/cdx.js');
    const read=xml=>cdxmlDrawing(xml).doc;
    const result={valid:0,protected:0,grouped:0};
    for(const [dx,dy] of [[72,0],[0,-52],[-22.78,43.1],[3.1,1.4]]){
      const d=new D(),color='#1565c0';
      d.addArrow(-10,20,dx-10,dy+20,{kind:'inhibit',color});
      for(const xml of [makeCdxml(d),cdxToCdxml(makeCdx(d))]){
        const q=read(xml),r=[...q.arrows.values()][0];
        if(q.arrows.size===1&&r.kind==='inhibit'&&r.color===color&&!q.graphics.size&&!q.atoms.size&&
           Math.abs(r.x2-r.x1-dx)<.02&&Math.abs(r.y2-r.y1-dy)<.02)result.valid++;
      }
      d.arrows.values().next().value.grp=1;
      d.addArrow(-10,60,30,60,{kind:'arrow',grp:1});
      for(const xml of [makeCdxml(d),cdxToCdxml(makeCdx(d))]){
        const q=read(xml),rs=[...q.arrows.values()];
        if(rs.length===2&&rs[0].grp&&rs[0].grp===rs[1].grp&&!q.graphics.size&&
            rs.some(r=>r.kind==='inhibit')&&rs.some(r=>r.kind==='arrow'))result.grouped++;
      }
    }
    const d=new D();d.addArrow(0,0,80,0,{kind:'inhibit'});
    const original=makeCdxml(d);
    for(const change of ['no name','foreign','moved','dashed','different colour','extra line']){
      const doc=new DOMParser().parseFromString(original,'application/xml'),group=doc.querySelector('group');
      const cap=group.children[1];
      if(change==='no name')group.removeAttribute('Name');
      if(change==='foreign')doc.documentElement.setAttribute('CreationProgram','Drawing');
      if(change==='moved')cap.setAttribute('BoundingBox','141 30 141 39');
      if(change==='dashed')cap.setAttribute('LineType','Dashed');
      if(change==='different colour')cap.setAttribute('color','1');
      if(change==='extra line'){
        const extra=cap.cloneNode(true);extra.setAttribute('id','9999');group.append(extra);
      }
      const xml=new XMLSerializer().serializeToString(doc.documentElement);
      for(const raw of [xml,cdxToCdxml(cdxmlToCdx(xml))]){
        const q=read(raw);
        if(!q.arrows.size&&!q.atoms.size&&q.graphics.size===(change==='extra line'?3:2))result.protected++;
      }
    }
    return result;
  });
  assert.deepEqual(exchange,{valid:8,protected:12,grouped:8});
  // Applying a style to one arrow must not detach its cap, including
  // after a short arrow is stretched in a document with a different style.
  const localStyle=await ev(async()=>{
    const {makeCdxml,makeCdx}=await import('./js/exporter.js');
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const {cdxToCdxml,cdxmlToCdx}=await import('./js/cdx.js');
    const {PRESETS,makeStyle}=await import('./js/styles.js');
    const variants=[...PRESETS, {bondLength:25.4321,lineWidth:.7319}, {bondLength:2,lineWidth:.05}];
    const result={roundTrips:0,protected:0,oldGroups:0};
    for(const item of variants) {
      const style=makeStyle({...item,name:'Private label must stay local'});
      const d=new D(),sid=d.ensureStyle(style);
      d.addArrow(-7.02,11.13,-5.5,12.25,{kind:'inhibit',sid});
      d.addArrow(0,80,111.24,-34.53,{kind:'inhibit',sid,color:'#1565c0'});
      d.addArrow(15,120,96,120,{kind:'inhibit'});
      for(const xml of [makeCdxml(d),cdxToCdxml(makeCdx(d))]){
        if(xml.includes(style.name))throw new Error('Style name in arrow group');
        const {doc,notes}=cdxmlDrawing(xml);
        const editable=q=>{
          const arrows=[...q.arrows.values()];
          return !q.graphics.size&&!q.atoms.size&&!q.bonds.size&&arrows.length===3&&
            arrows.every(a=>a.kind==='inhibit')&&arrows.filter(a=>a.sid).length===2&&
            arrows.filter(a=>a.sid).every(a=>Math.abs(q.styleOf(a).bondLength-style.bondLength)<.0002&&
                                          Math.abs(q.styleOf(a).lineWidth-style.lineWidth)<.0002)&&
            arrows.some(a=>a.color==='#1565c0');
        };
        const reopened=D.fromJSON(JSON.parse(JSON.stringify(doc.toJSON())));
        if(!notes?.length&&editable(doc)&&editable(reopened)&&editable(cdxmlDrawing(makeCdxml(reopened)).doc))
          result.roundTrips++;
      }
    }
    const d=new D(),sid=d.ensureStyle(makeStyle({bondLength:28.8,lineWidth:1.2}));
    d.addArrow(0,0,80,0,{kind:'inhibit',sid});
    for(const mode of ['thick','thin','missing','overflow','renamed','extra']){
      const tree=new DOMParser().parseFromString(makeCdxml(d),'application/xml');
      const group=tree.querySelector('group'),[shaft,cap]=group.children;
      if(mode==='thick')cap.setAttribute('LineWidth','3');
      if(mode==='thin')shaft.setAttribute('LineWidth','.7');
      if(mode==='missing')cap.removeAttribute('LineWidth');
      if(mode==='overflow')group.setAttribute('Name','OpenDraw.Inhibition/301/1.2');
      if(mode==='renamed')group.setAttribute('Name','OpenDraw.Inhibition/14.4/1.2');
      if(mode==='extra')group.setAttribute('Name',group.getAttribute('Name')+'/1');
      const xml=new XMLSerializer().serializeToString(tree.documentElement);
      for(const value of [xml,cdxToCdxml(cdxmlToCdx(xml))]){
        const q=cdxmlDrawing(value).doc;
        if(!q.arrows.size&&q.graphics.size===2&&!q.atoms.size&&!Object.keys(q.styles).length)result.protected++;
      }
    }
    const old=new D();old.addArrow(0,0,62,0,{kind:'inhibit'});
    const xml=makeCdxml(old).replace(/(<graphic [^>]*?) LineWidth="[^"]*"/g,'$1');
    for(const raw of [xml,cdxToCdxml(cdxmlToCdx(xml))]){
      const q=cdxmlDrawing(raw).doc;
      if(q.arrows.size===1&&!q.graphics.size&&[...q.arrows.values()][0].kind==='inhibit')result.oldGroups++;
    }
    return result;
  });
  assert.deepEqual(localStyle,{roundTrips:22,protected:12,oldGroups:2});
  console.log('Mixed styles: 22 round trips, 12 protected strokes and two earlier groups.');
  for(const binary of [false,true]){
    await ev(async binary=>{
      const {makeCdxml,makeCdx}=await import('./js/exporter.js');
      const {cdxmlDrawing}=await import('./js/cdxml-reader.js');
      const {cdxToCdxml}=await import('./js/cdx.js');
      const d=new D();d.addArrow(0,0,74,0,{kind:'inhibit'});
      a.replaceDoc(cdxmlDrawing(binary?cdxToCdxml(makeCdx(d)):makeCdxml(d)).doc);
      const e=a.editor;e.fit();e.setZoom(2);e.setTool({kind:'arrow',variant:'inhibit'});
      e.sel.arrows.add([...a.doc.arrows.keys()][0]);e.selectionChanged();e.render();a.ui.refresh();
    });
    await frame();const before=await one();assert.equal(before.k,'inhibit');
    await drag(before.end,45,13,'Alt');const after=await one();
    assert.deepEqual(after.start,before.start);assert(after.len>before.len+42);
    await ev(()=>a.history.undo());await frame();assert.deepEqual(await one(),before);
    await ev(()=>a.history.redo());await frame();assert.deepEqual(await one(),after);
    await ev(()=>a.history.undo());await frame();assert.deepEqual(await one(),before);
    await drag(before.end,27,-12,'Alt');const next=await one();
    assert.equal(next.id,before.id);assert.deepEqual(next.start,before.start);
    assert(Math.abs(next.end[0]-before.end[0]-27)<.3&&Math.abs(next.end[1]-before.end[1]+12)<.3);
    assert.equal(await ev(()=>a.history.canRedo()),false);
    await ev(()=>a.history.undo());await frame();assert.deepEqual(await one(),before);
  }
  console.log('Inhibition arrows: eight intact pairs, eight grouped, twelve protected, two endpoint edits after exchange.');
  // Keep the full default arrow and its draggable tip inside the viewport.
  await ev(()=>a.editor.setZoom(2));await frame();
  for(const len of [0,5,12,17,18,160]){
    const start=await setup(arrow);await drag(start,len,0);
    const r=await one();if(len)assert.ok(Math.abs(r.len-len)<.05);else assert.ok(r.len>50);
    await drag(r.end,52,0);assert.ok(Math.abs((await one()).len-r.len-52)<1);
  }
  const pt=await setup(arrow);
  await drag(pt,120,17);const snap=await one();
  await drag([pt[0]+120,pt[1]+17],40,15);assert.equal((await one()).id,snap.id);
  await ev(()=>a.history.undo());await frame();
  assert.deepEqual((await read()).r[0],snap);
  await p.keyboard.press('v');await drag(snap.end,26,0);
  const resized=await one();assert.deepEqual(resized.start,snap.start);
  await p.mouse.move(...resized.end);await p.mouse.down();await p.mouse.move(pt[0]+40,pt[1]+50);
  await p.keyboard.press('Escape');await p.mouse.up();await frame();
  assert.deepEqual((await read()).r[0],resized);
  const start=await setup(arrow);await drag(start,140,0);
  const old=await one();await drag([start[0]+70,start[1]],34,29);
  const moved=await one();assert.equal(moved.len,old.len);assert.notDeepEqual(moved.start,old.start);
  console.log('13 variants, both endpoints, short gestures, immediate second drag, shaft, snap, undo and cancel passed.');

  const panel=p.locator('.live-panel'),props=p.locator('#pProps');
  const ready=()=>p.waitForFunction(()=>document.querySelector('.live-panel:not([data-pending]) [data-action=copy]:enabled'));
  const warning=panel.getByText(/配位键连接/);
  const pair={kind:'bond',variant:'dative'};
  await ev(()=>{be.copyText=async()=>{throw Error('Unexpected copy')};a.ui.live.open('properties')});
  const s=await setup(pair,true);await drag(s,175,0);
  const offer=p.locator('#toasts').getByText('改为反应箭头');
  await offer.waitFor();
  const candidate=await read();assert.equal(candidate.b,1);assert.equal(candidate.n,4);assert.equal(candidate.r.length,0);
  await ev(()=>{const e=a.editor;e.setTool({kind:'select'});e.selectFragment(3)});
  await warning.waitFor();assert.equal(await panel.locator('[data-action=copy]').count(),0);
  await frame();assert.equal(await offer.count(),0,'show only one visible conversion action');
  await panel.getByText('改为反应箭头').click();await frame();
  assert.equal(await offer.count(),0,'the other conversion action should retire with the bond');
  const fixed=await one();assert.ok(Math.abs(fixed.len-175)<.1);
  const after=await read();assert.equal(after.n,2);assert.equal(after.b,0);
  await props.locator('.arrow-kind').waitFor();
  assert.equal(await panel.locator('[data-value=formula]').count(),0);
  await ev(()=>a.history.undo());await frame();
  assert.equal((await read()).b,1);assert.equal((await read()).n,4);assert.equal((await read()).r.length,0);
  await ev(()=>a.ui.live.open('checks'));await panel.locator('[data-kind=dative]').click();await frame();
  assert.ok(await ev(()=>a.editor.sel.bonds.has(5)));
  await ev(()=>a.ui.live.open('properties'));await warning.waitFor();
  await ev(()=>a.history.redo());await frame();assert.equal((await read()).r.length,1);
  await ev(()=>a.editor.selectFragment(1));await ready();await panel.locator('[data-action=pin]').click();await ready();
  await ev(()=>{window.stale=a.ui.live;window.calls=0;be.copyText=async()=>{window.calls++};
    const button=document.querySelector('.live-panel [data-action=copy]');
    const e=a.editor;e.clearSelection(false);e.sel.arrows.add([...a.doc.arrows.keys()][0]);e.selectionChanged();
    button.click();
  });
  await props.locator('.arrow-measures').waitFor();assert.equal(await ev(()=>window.calls),0);
  const length=props.locator('.arrow-measures input').first();
  for(const mode of ['light','dark']){
    const styles=await length.evaluate((node,mode)=>{
      const root=document.documentElement,old=root.getAttribute('data-theme');
      root.setAttribute('data-theme',mode);
      const label=document.createElement('div');label.className='field';
      const twin=document.createElement('input');twin.type='number';label.append(twin);node.closest('.inspector').append(label);
      const sig=el=>{const c=getComputedStyle(el);return [c.height,c.borderRadius,c.borderTopWidth,c.borderTopStyle,c.backgroundColor,c.paddingLeft];};
      const result=[sig(node),sig(twin)];
      label.remove();if(old===null)root.removeAttribute('data-theme');else root.setAttribute('data-theme',old);
      return result;
    },mode);
    assert.deepEqual(styles[0],styles[1],mode+' numeric field style');
  }
  await length.fill('82');await length.press('Enter');await frame();
  assert.ok(await ev(()=>{const r=[...a.doc.arrows.values()][0];return Math.abs(Math.hypot(r.x2-r.x1,r.y2-r.y1)-82)<.001}));
  const degrees=props.locator('.arrow-measures input').last();
  await degrees.fill('90');await degrees.press('Enter');await frame();
  assert.ok(await ev(()=>{const r=[...a.doc.arrows.values()][0];return Math.abs(r.x2-r.x1)<.001&&Math.abs(r.y1-r.y2-82)<.001}));
  await ev(()=>a.editor.selectFragment(2));await ready();
  assert.deepEqual(await panel.locator('[data-value=formula]').allTextContents(),['H3N','H2O']);
  await ev(()=>{const e=a.editor;e.sel.atoms.add(1);e.selectionChanged()});
  await panel.getByText('分子性质对比…').waitFor();
  assert.equal(await panel.locator('[data-action=copy]').count(),0);
  await ev(()=>{const t=a.doc.addText(0,0,'Label'),e=a.editor;e.clearSelection(false);e.sel.texts.add(t.id);e.selectionChanged()});
  await props.locator('.caption-props').waitFor();
  assert.equal(await panel.locator('[data-value=formula]').count(),0);
  await ev(()=>{const g=a.doc.addGraphic('rect',{x:-5,y:0,w:15,h:20});const e=a.editor;e.clearSelection(false);e.sel.graphics.add(g.id);e.selectionChanged()});
  await props.locator('.graphic-props').waitFor();
  assert.equal(await panel.locator('[data-action=copy]').count(),0);
  console.log('Isolated dative pair, conversion, undo, redo, reference, object properties, length and angle passed.');
  const rejected=await ev(async()=>{
    const {convertible}=await import('./js/arrow-intent.js'),block=[];
    for(const alter of [(d,b)=>d.atoms.get(b.a).charge=1,(d,b)=>d.atoms.get(b.b).el='Pt',
      (d,b)=>d.atoms.get(b.a).label='R',(d,b)=>d.atoms.get(b.b).iso=13,(d,b)=>d.atoms.get(b.b).rec=2,
      (d,b)=>d.atoms.get(b.a).grp=1,(d,b)=>d.addBond(b.a,d.addAtom(0,30).id),
      (d,b)=>d.addText(0,0,'a').panelFor=b.a,(d,b)=>d.editRules={pins:[b.b]},
      (d,b)=>d.notebook=[{ids:[b.a,b.b]}],(d,b)=>d.notebook=[{design:{core:[[123,b.b]]}}],
      (d,b)=>d.editRules={locks:{bonds:[b.id]}},(d,b)=>d.editRules={route:{scope:{atoms:[b.a]}}},
      (d,b)=>d.dataGroups=[{atoms:[b.a]}],(d,b)=>d.addText(0,0,'name').gen={atoms:[b.b]},
      (d,b)=>d.measurements.set(1,{ids:[b.a]}),
      (d,b)=>d.regions=[{atoms:[b.b]}],(d,b)=>d.repeatUnits=[{atoms:[b.b]}],
      (d,b)=>d.addArrow(1,2,30,2,{rxn:[[[b.a,0]],[],[[b.b,0]]]}),
      (d,b)=>d.yieldLinks=[{ids:[b.b]}],(d,b)=>b.cdBond={type:'unknown'}]){
      const d=new D(),b=d.addBond(d.addAtom(0,0).id,d.addAtom(12,0).id,{order:9});
      if(!convertible(d,b))throw Error('plain');alter(d,b);block.push(!convertible(d,b));
    }return block;
  });
  assert.ok(rejected.every(Boolean));console.log('Protected dative cases:',rejected.length);
},{width:1270,height:780,scale:1.25,locale:'zh-CN',secure:true}).catch(e=>{console.error(e);process.exitCode=1});
