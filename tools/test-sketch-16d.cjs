// Start with a blank canvas. Place every atom, bond, ring and template by
// keyboard and pointer. Imports, downloads and temporary files stay in the
// isolated browser. Direct access is for measurements and a final-sample test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const browser=require('./browser-local.cjs');
browser(async({p,frame})=>{
  const mouse=p.mouse,kb=p.keyboard;
  const rect=await p.locator('.canvas-svg').boundingBox(), X=Math.round(rect.x+360),Y=Math.round(rect.y+290);
  const key=async k=>{await kb.press(k);await frame();};
  const away=()=>mouse.move(X-213,Y-161);
  const tool=async k=>{await away();await key(k);};
  const blank=async(k='1',z=3)=>{
    await p.evaluate(z=>{a.replaceDoc(new D());a.editor.svg.focus();a.editor.setZoom(z);},z);await tool(k);
  };
  const get=async()=>p.evaluate(()=>{
    const d=a.doc,ed=a.editor;
    return {atoms:[...d.atoms.values()].map(({id,x,y,el})=>({id,x,y,el})),
      edges:[...d.bonds.values()].map(({a,b,order,stereo})=>[a,b,order,stereo]),
      hover:ed.hover?.type,step:a.history.position(),bl:ed.bl,z:ed.zpx,
      pend:!!a.history.pending,draw:ed.drag?.kind,typed:ed.tool.kind};
  });
  const start=async(k='1')=>{await blank(k);await mouse.click(X,Y);await frame();return get();};
  const place=async(x,y)=>p.evaluate(([x,y])=>{
    const e=a.editor,r=e.svg.getBoundingClientRect(),q=e.toScreen({x,y});
    return [r.left+q.x,r.top+q.y];
  },[x,y]);
  const at=q=>place(q.x,q.y);
  const begin=async(u,w,steps=6)=>{await mouse.move(...u);await mouse.down();await mouse.move(...w,{steps});await frame();};
  const release=async()=>{await mouse.up();await away();await frame();return get();};
  const graph=s=>[s.atoms,s.edges];
  const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const angle=(a,b,c)=>Math.acos(Math.max(-1,Math.min(1,((a.x-b.x)*(c.x-b.x)+(a.y-b.y)*(c.y-b.y))/(length(a,b)*length(b,c)))))*180/Math.PI;
  const near=(x,y,epsilon=1e-5)=>assert.ok(Math.abs(x-y)<epsilon,x+' vs '+y);
  const shot=async name=>{
    if(!process.env.QA_DIR)return;
    await frame();
    await p.screenshot({path:path.join(process.env.QA_DIR,name+'.png'),
      clip:{x:X-219,y:Y-207,width:617,height:418},animations:'disabled'});
  };
  const save=async(name,fmt='')=>{
    if(fmt){await key('Control+e');await p.locator('#export-format').selectOption(fmt);await frame();}
    const wait=p.waitForEvent('download');
    if(fmt)await p.locator('.dialog .dfoot .primary').click();else await key('Control+s');
    const file=await wait,buf=fs.readFileSync(await file.path());
    if(process.env.QA_DIR)fs.writeFileSync(path.join(process.env.QA_DIR,name),buf);
    await frame();return {name,mimeType:'application/octet-stream',buffer:buf};
  };
  const reopen=async(file,n)=>{
    await key('Control+n');await p.waitForFunction(()=>a.tabs.available());
    const wait=p.waitForEvent('filechooser');await key('Control+o');
    await(await wait).setFiles(file);await p.waitForFunction(n=>a.doc.atoms.size===n,n);await frame();
  };
  const identifier=()=>p.evaluate(()=>io.identifiers(a.doc).smiles);
  const preview=()=>p.evaluate(()=>({text:a.editor.preview?.label?.text,
    ring:a.editor.overLayer.querySelector('.template-preview')?.innerHTML,
    chain:a.editor.drag?.chain?.pts,anchor:a.editor.drag?.hit?.type}));

  for (const [first,next,want] of [['3','1',180],['1','3',180],['2','2',180],['1','1',120],['2','1',120]]) {
    const s=await start(first);await tool(next);
    const tip=await at(s.atoms[1]);
    await mouse.move(...tip);await frame();
    const q=await p.evaluate(()=>a.editor.preview.bond.b);
    await mouse.click(...tip);await away();await frame();
    const out=await get();
    near(angle(...out.atoms),want);
    near(length(q,out.atoms[2]),0);
    near(length(out.atoms[1],out.atoms[2]),out.bl);
  }
  const ethyne=await start('3');
  await mouse.move(...await at(ethyne.atoms[1]));await key('1');
  near(angle(...(await get()).atoms),180);
  // A five-ring substituent follows the radial bisector exactly, even
  // though the absolute direction is not a multiple of 15 degrees.
  for(const [k,dir] of [['5',-18],['6',-30]]){
    const ring=await start(k),q=ring.atoms[1],u=await at(q),step=ring.bl*ring.z;
    await tool('1');await begin(u,[u[0]+step*Math.cos(dir*Math.PI/180),u[1]+step*Math.sin(dir*Math.PI/180)]);
    assert.ok((await preview()).text.endsWith(-dir+'°'));
    const next=(await release()).atoms.at(-1);
    near(Math.atan2(next.y-q.y,next.x-q.x)*180/Math.PI,dir);
    if(k==='5'){await tool('v');await shot('pentagon-bisector');}
  }
  // Open a six-membered ring, then curl back to its existing endpoint.
  // A separate carbon at the exact same coordinate would look identical.
  const cut=await start('6'),[P,Q]=cut.atoms;
  await tool('v');await mouse.move(...await place((P.x+Q.x)/2,(P.y+Q.y)/2));await frame();
  await key('Delete');await away();await frame();
  const opened=await get();assert.deepEqual([opened.atoms.length,opened.edges.length],[6,5]);
  await mouse.move(...await at(P));await frame();await key('0');await away();
  const closed=await get();assert.equal(await identifier(),'C1CCCCC1');
  assert.deepEqual([closed.atoms.length,closed.edges.length],[6,6]);
  await key('Control+z');assert.deepEqual(graph(await get()),graph(opened));
  await key('Control+y');assert.deepEqual(graph(await get()),graph(closed));

  // A water molecule at the first zigzag candidate must not be absorbed
  // by a single click. An explicit drag to the O still connects it.
  const oxygen=async q=>{
    await away();await p.getByRole('button',{name:'原子 O',exact:true}).first().click();
    await mouse.click(...await at(q));await frame();
  };
  for(const mode of ['click','key','drag','nitrile']){
    const eth=await start(),[alpha,beta]=eth.atoms;
    const target={x:beta.x*2-alpha.x,y:alpha.y};
    if(mode==='nitrile')await oxygen({x:beta.x+2*(target.x-beta.x),y:beta.y+2*(target.y-beta.y)});
    else await oxygen(target);
    const before=await get();await tool('1');await mouse.move(...await at(beta));await frame();
    if(mode==='click')await mouse.click(...await at(beta));
    if(mode==='key')await key('1');
    if(mode==='drag'){await begin(await at(beta),await at(target));await mouse.up();}
    if(mode==='nitrile')await key('z');
    await away();await frame();const t=await get();
    if(mode==='nitrile'){
      // The cyanide shortcut adds two atoms. Occupancy at the last
      // endpoint rolls back the entire planned branch.
      assert.deepEqual(graph(t),graph(before));assert.equal(t.step,before.step);assert.equal(t.pend,false);
    }else if(mode==='drag'){
      assert.equal(await identifier(),'CCO');assert.equal(t.atoms.length,3);
    }else{
      assert.equal(t.atoms.length,4);assert.equal((await identifier()).split('.').sort().join('.'),'CCC.O');
      assert.ok(length(t.atoms[2],t.atoms.at(-1))>t.bl);
    }
  }
  // Click and drag from both sides of the same bond. The highlighted edge
  // must be retained, even when the pointer crosses to the other side.
  for (const side of [-1,1]){
    const s=await start(), [A,B]=s.atoms;
    const u=await place((A.x+B.x)/2,(A.y+B.y)/2);
    const end=k=>[u[0]+(B.y-A.y)*5*k,u[1]-(B.x-A.x)*5*k];
    await tool('6');await begin(u,end(-side));
    const before=await preview();assert.equal(before.anchor,'bond');
    await mouse.move(...end(side),{steps:5});await frame();
    assert.notEqual((await preview()).ring,before.ring);
    assert.deepEqual(graph(await get()),graph(s));
    const r=await release();
    assert.deepEqual([r.atoms.length,r.edges.length],[6,6]);
    for(const q of r.atoms.slice(2))assert.ok(((q.x-A.x)*(B.y-A.y)-(q.y-A.y)*(B.x-A.x))*side>0);
    await key('Control+z');assert.deepEqual(graph(await get()),graph(s));
    await key('Control+y');assert.deepEqual(graph(await get()),graph(r));
  }
  const first=await start();await tool('5');
  const atom=await at(first.atoms[1]);
  await begin(atom,[atom[0]+70,atom[1]+42]);const linked=await release();
  assert.deepEqual([linked.atoms.length,linked.edges.length],[6,6]);
  assert.equal(linked.edges.filter(b=>b.slice(0,2).includes(first.atoms[1].id)).length,3);

  // Two saturated rings sharing only the top carbon of the chair-free
  // hexagon. The pendant ring test above deliberately has an extra bond.
  const hex=await start('6');await tool('5');
  const center=hex.atoms.reduce((u,v)=>u.y<v.y?u:v),sp=await at(center);
  await begin(sp,[sp[0],sp[1]-90]);assert.equal((await preview()).anchor,'atom');
  const spiro=await release();await tool('v');await shot('spiro-decane');
  assert.deepEqual([spiro.atoms.length,spiro.edges.length],[10,11]);
  assert.equal(spiro.edges.filter(b=>b.slice(0,2).includes(center.id)).length,4);
  assert.equal(await p.evaluate(()=>a.doc.fragments().length),1);
  assert.equal(await identifier(),'C1CCC2(CC1)CCCC2');
  await key('Control+z');assert.deepEqual(graph(await get()),graph(hex));
  await key('Control+y');assert.deepEqual(graph(await get()),graph(spiro));

  const bondDrag=async([A,B])=>{
    const u=await place((A.x+B.x)/2,(A.y+B.y)/2);
    await begin(u,[u[0]+(B.y-A.y)*5,u[1]-(B.x-A.x)*5]);
  };
  const base=await start('b');await bondDrag(base.atoms);
  const fused=await preview();assert.equal(fused.anchor,'bond');
  assert.ok(fused.ring?.includes('<line'));await shot('naphthalene-preview');
  const product=await release();await tool('v');await shot('naphthalene');
  assert.deepEqual([product.atoms.length,product.edges.length,product.edges.filter(b=>b[2]===2).length],[10,11,5]);
  const can=await identifier();
  assert.ok(can && !can.includes('.'));
  assert.equal(await p.evaluate(()=>a.doc.fragments().length),1);
  const native=await save('naphthalene.chemdoc');
  const svg=await save('naphthalene.svg','svg');
  const inspectSvg=xml=>p.evaluate(xml=>{
    const root=new DOMParser().parseFromString(xml,'image/svg+xml');
    return [root.querySelectorAll('line').length,root.querySelectorAll('parsererror, .template-preview, .bond-halo').length];
  },xml.toString('utf8'));
  assert.deepEqual(await inspectSvg(svg.buffer),[16,0]);
  await reopen(native,10);
  assert.equal(await identifier(),can);
  assert.deepEqual(graph(await get()),graph(product));
  assert.deepEqual(await inspectSvg((await save('naphthalene-reopened.svg','svg')).buffer),[16,0]);

  // Check a palette template via its public search / attach edge; no
  // neutral-carbon outline in place of N or the second strokes.
  const pyridine=await start('b');
  await p.locator('#palette [data-action=templates]').click();
  await p.locator('.tplpop .tp-search').fill('吡啶');await frame();
  await p.locator('.tp-grid .tp-pick[aria-label="吡啶"]').click();await frame();
  await bondDrag(pyridine.atoms);
  const hetero=await preview();assert.equal(hetero.anchor,'bond');
  assert.match(hetero.ring,/>N</);await shot('pyridine-fusion-preview');
  const fusedN=await release();await tool('v');await shot('pyridine-fusion');
  assert.deepEqual([fusedN.atoms.length,fusedN.edges.length,fusedN.atoms.filter(o=>o.el==='N').length,
    fusedN.edges.filter(b=>b[2]===2).length],[10,11,1,5]);
  assert.equal(await p.evaluate(()=>a.doc.fragments().length),1);
  const result=await identifier();assert.match(result,/[Nn]/);
  await key('Control+z');assert.deepEqual(graph(await get()),graph(pyridine));
  await key('Control+y');assert.equal(await identifier(),result);

  // The mouse is stationary between each key event.
  await blank();await begin([X,Y],[X+130,Y+53]);
  const fixed=await preview();
  await kb.down('Shift');await frame();
  const unlocked=await preview();assert.notEqual(fixed.text,unlocked.text);
  await kb.down('Alt');await frame();assert.notEqual(unlocked.text,(await preview()).text);
  const actual=await release();await kb.up('Alt');await kb.up('Shift');
  near(length(...actual.atoms)*actual.z,Math.hypot(130,53),.05);

  // Final pen / pointer sample only. Distinct from the real mouse drags.
  await blank('w');
  await mouse.move(X,Y);await mouse.down();
  await p.evaluate(([x,y])=>{
    const e=a.editor;
    e.svg.dispatchEvent(new PointerEvent('pointerup',{isPrimary:true,bubbles:true,clientX:x,clientY:y,
      pointerId:e.drag.pointerId,button:0,pointerType:'pen',altKey:true,shiftKey:true}));
  },[X+80,Y-61]);await mouse.up();await away();await frame();
  const wedge=await get();
  near(length(...wedge.atoms)*wedge.z,Math.hypot(80,61),.05);
  assert.equal(wedge.edges[0][3],'wedge');

  await blank('z');await begin([X,Y],[X+194,Y+51]);
  const zig=await preview();
  await kb.down('Shift');await frame();
  const zag=await preview();
  near(length(zig.chain[0],zag.chain[0]),14.4);
  await kb.down('Alt');await frame();const free=await preview();
  const final=await release();await kb.up('Shift');await kb.up('Alt');
  assert.equal(final.atoms.length-1,zig.chain.length);
  for(const [i,q] of free.chain.entries())near(length(final.atoms[i+1],q),0);

  // Grow a non-rectilinear carbon path, reverse one vertex, then branch
  // in the opposite direction. The entire stroke occupies one undo step.
  await blank('z');const init=await get();
  const walk=[[X,Y]];
  await kb.down('Control');await mouse.move(X,Y);await mouse.down();
  const go=async deg=>{
    const [u,v]=walk.at(-1),a=deg*Math.PI/180;
    const point=[u+init.bl*init.z*Math.cos(a),v+init.bl*init.z*Math.sin(a)];
    await mouse.move(...point,{steps:3});walk.push(point);
  };
  for(const dir of [-30,30,90,30,-30])await go(dir);
  assert.equal((await preview()).chain.length,5);
  walk.pop();await mouse.move(...walk.at(-1),{steps:3});assert.equal((await preview()).chain.length,4);
  await go(90);await go(30);await frame();assert.equal((await get()).atoms.length,0);
  const stroke=await release();await kb.up('Control');await tool('v');
  assert.equal(stroke.atoms.length,7);
  for (let i=0;i<walk.length;i++){
    const q=await at(stroke.atoms[i]);near(Math.hypot(q[0]-walk[i][0],q[1]-walk[i][1]),0,.5);
    if(i>=2)near(angle(...stroke.atoms.slice(i-2,i+1)),120);
  }
  await shot('free-chain');
  await key('Control+z');assert.equal((await get()).atoms.length,0);
  await key('Control+y');assert.deepEqual(graph(await get()),graph(stroke));

  console.log('Sketch UI passed: atom growth, 2 fusion faces, spiro attachment, '+can+', '+result+', native/SVG, pen endpoint, free and retraced chain');
},{width:1440,height:875,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1});
