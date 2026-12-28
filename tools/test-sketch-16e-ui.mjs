// From an empty canvas through actual mouse / keyboard input. Read the
// graph and display layer only to measure the result. File transfers use
// the in-browser chooser and download entry points in an isolated profile.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import browser from './browser-local.cjs';

await browser(async({p,frame})=>{
  const m=p.mouse,k=p.keyboard,r=await p.locator('.canvas-svg').boundingBox();
  const x=Math.round(r.x+330),y=Math.round(r.y+268),center=[x,y];
  const key=async s=>{await k.press(s);await frame();};
  const away=()=>m.move(x-215,y-180);
  const tool=async s=>{await away();await key(s);};
  const blank=async s=>{await key('Control+n');await p.waitForFunction(()=>a.tabs.available()&&!a.doc.atoms.size);await tool(s);};
  const click=async pair=>{await m.click(...pair);await frame();};
  const drag=async(u,z)=>{await m.move(...u);await m.down();if(z)await m.move(...z,{steps:5});await frame();};
  const finish=async()=>{await m.up();await away();await frame();};
  const point=q=>p.evaluate(q=>{
    const ed=a.editor,r=ed.svg.getBoundingClientRect(),s=ed.toScreen(q);
    return [r.left+s.x,r.top+s.y];
  },q);
  const get=()=>p.evaluate(()=>{
    const d=a.doc,ed=a.editor,pv=ed.preview;
    return {atoms:[...d.atoms.values()].map(({id,x,y,el})=>({id,x,y,el})),
      edges:[...d.bonds.values()].map(({a,b,order,stereo})=>[a,b,order,stereo]),
      fragments:d.fragments().length,step:a.history.position(),undo:a.history.undoStack.length,bl:ed.bl*ed.zpx,
      link:pv?.link,active:ed.drag?.kind,blocked:pv?.blocked,target:pv?.target?.id,
      text:pv?.label?.text,points:ed.drag?.chain?.pts,
      ink:ed.sceneLayer.textContent,ghost:ed.overLayer.textContent};
  });
  const graph=s=>[s.atoms,s.edges];
  const id=()=>p.evaluate(()=>io.identifiers(a.doc).smiles);
  const snapshot=async name=>{
    if(!process.env.QA_DIR)return;
    const clip=await p.evaluate(()=>{
      const ed=a.editor;
      const boxes=[ed.sceneLayer,ed.overLayer].map(el=>el.getBoundingClientRect()).filter(b=>b.width||b.height);
      const low=(k)=>Math.min(...boxes.map(b=>b[k])),high=(k)=>Math.max(...boxes.map(b=>b[k]));
      const width=Math.max(214,Math.ceil(high('right')-low('left'))+60);
      const height=Math.max(132,Math.ceil(high('bottom')-low('top'))+60);
      return {x:Math.round((low('left')+high('right')-width)/2),
        y:Math.round((low('top')+high('bottom')-height)/2),width,height};
    });
    await p.screenshot({path:path.join(process.env.QA_DIR,name+'.png'),clip,animations:'disabled'});
  };
  const undoRedo=async(before,after)=>{
    await key('Control+z');assert.deepEqual(graph(await get()),graph(before));
    await key('Control+y');assert.deepEqual(graph(await get()),graph(after));
  };
  const put=async(el,q)=>{
    await away();await p.getByRole('button',{name:'原子 '+el,exact:true}).first().click();
    await click(q);
  };
  const save=async(name,svg=false)=>{
    if(svg){await key('Control+e');await p.locator('#export-format').selectOption('svg');await frame();}
    const waiting=p.waitForEvent('download');
    if(svg)await p.locator('.dialog .dfoot .primary').click();else await key('Control+s');
    const file=await waiting,buffer=fs.readFileSync(await file.path());
    if(process.env.QA_DIR)fs.writeFileSync(path.join(process.env.QA_DIR,name),buffer);
    await frame();return {name,mimeType:'application/octet-stream',buffer};
  };
  const verifyFile=async(name,n,lines)=>{
    const expected=await get(),smiles=await id(),file=await save(name+'.chemdoc');
    await blank('v');const choosing=p.waitForEvent('filechooser');await key('Control+o');
    await(await choosing).setFiles(file);await p.waitForFunction(n=>a.doc.atoms.size===n,n);await frame();
    assert.equal(await id(),smiles);assert.deepEqual(graph(await get()),graph(expected));
    const svg=await save(name+'.svg',true);
    const checked=await p.evaluate(xml=>{
      const root=new DOMParser().parseFromString(xml,'image/svg+xml');
      return [root.querySelectorAll('line').length,
        root.querySelectorAll('parsererror,.template-preview,.layer-overlay').length,
        /C[₀-₉]/.test([...root.querySelectorAll('text')].map(t=>t.textContent).join(''))];
    },svg.buffer.toString('utf8'));
    assert.deepEqual(checked,[lines,0,false]);
  };

  // Choose a size without a pre-existing atom sprout hotkey. Alter
  // Alt state without moving the pointer. Only a click sprouts the ring.
  await tool('6');await click(center);
  const ring=await get(),tip=await point(ring.atoms[1]);
  await tool('4');await m.move(...tip);await frame();assert.equal((await get()).link,false);
  await k.down('Alt');await frame();assert.equal((await get()).link,true);
  await k.up('Alt');await frame();assert.equal((await get()).link,false);
  await k.down('Alt');await frame();await snapshot('four-ring-preview');
  await click(tip);await k.up('Alt');await tool('v');
  const pendant=await get();assert.equal(await id(),'C1CCC(C2CCC2)CC1');
  assert.deepEqual([pendant.atoms.length,pendant.edges.length,pendant.step-ring.step],[10,11,1]);
  await snapshot('cyclobutylcyclohexane');
  await undoRedo(ring,pendant);await verifyFile('cyclobutylcyclohexane',10,11);

  await blank('6');await click(center);const six=await get(),top=await point(six.atoms[0]);
  await k.down('Alt');await drag(top,[top[0]+8,top[1]-88]);
  assert.equal((await get()).link,false);
  await finish();await k.up('Alt');await tool('1');const full=await get();
  assert.equal(full.atoms.length,11);
  assert.equal(full.edges.filter(e=>e.slice(0,2).includes(six.atoms[0].id)).length,4);
  await click(top);await away();await frame();
  assert.deepEqual(graph(await get()),graph(full));assert.equal((await get()).step,full.step);
  await tool('5');await k.down('Alt');await click(top);await k.up('Alt');await away();
  assert.deepEqual(graph(await get()),graph(full));
  await tool('z');await drag(top,[top[0]+118,top[1]+34]);
  assert.equal((await get()).blocked,'site');
  await finish();assert.deepEqual(graph(await get()),graph(full));assert.equal((await get()).step,full.step);

  // A heterocycle attached to the terminal carbon must retain the
  // original ethyl group, the template's nitrogen and all double bonds.
  await blank('1');await click(center);const eth=await get(),tail=await point(eth.atoms[1]);
  await p.locator('#palette [data-action=templates]').click();
  await p.locator('.tplpop .tp-search').fill('吡啶');await frame();
  await p.locator('.tp-grid .tp-pick[aria-label="吡啶"]').click();await frame();
  await m.move(...tail);await frame();assert.equal((await get()).link,false);
  await k.down('Alt');await frame();assert.equal((await get()).link,true);
  assert.match((await get()).ghost,/N/);await snapshot('pyridine-preview');
  await click(tail);await k.up('Alt');await tool('v');const py=await get();
  assert.deepEqual([py.atoms.length,py.edges.length,py.edges.filter(e=>e[2]===2).length,
    py.atoms.filter(a=>a.el==='N').length],[8,8,3,1]);
  assert.equal(await id(),'CCc1ccccn1');await undoRedo(eth,py);
  await snapshot('ethylpyridine');await verifyFile('ethylpyridine',8,11);

  // Three bonds between isolated oxygen and nitrogen. The pointer sits
  // on N but the geometric axis of an odd zigzag must miss N by half
  // a bond. Check displayed hydrogens, cancellation and a single undo.
  await blank('z');const bl=ring.bl,amino=[x+bl*Math.sqrt(3)*1.5,y-bl/2];
  await put('O',center);await put('N',amino);await tool('z');
  const react=await get();
  await drag(center,amino);const pair=await get();
  assert.equal(pair.text,'+C₂');assert.equal(pair.target,react.atoms[1].id);
  assert.equal(pair.ink,'');assert.match(pair.ghost,/HO/);assert.match(pair.ghost,/NH2/);
  assert.deepEqual(graph(pair),graph(react));await snapshot('aminoalcohol-preview');
  await key('Escape');await finish();assert.equal((await get()).ink,react.ink);
  assert.deepEqual(graph(await get()),graph(react));
  await drag(center,amino);await finish();await tool('v');
  const product=await get();assert.equal(await id(),'NCCO');
  assert.deepEqual([product.atoms.length,product.fragments,product.step-react.step],[4,1,1]);
  assert.match(product.ink,/NH2/);await snapshot('ethanolamine');
  await undoRedo(react,product);await verifyFile('ethanolamine',4,3);

  // Crossing another molecule is not a request to absorb an atom as
  // an internal vertex. Reject and leave undo untouched. Flipping phase
  // before the release keeps the original oxygen and the new chain apart.
  await blank('z');await put('O',[x+bl*Math.sqrt(3)/2,y-bl/2]);await tool('z');
  const water=await get(),end=[x+bl*Math.sqrt(3)*2,y];
  await drag(center,end);assert.equal((await get()).blocked,'overlap');await snapshot('overlap');
  await finish();assert.deepEqual(graph(await get()),graph(water));assert.equal((await get()).step,water.step);
  await drag(center,end);await k.down('Shift');await frame();
  assert.equal((await get()).blocked,undefined);await snapshot('clear-side');
  await finish();await k.up('Shift');assert.equal(await id(),'CCCCC.O');

  // The O/N projection follows through from chain drawing to ring and
  // template attachment. A cancelled preview restores the old labels.
  await blank('z');
  const reach=Math.hypot(Math.sqrt(3)*2.5,.5)*bl,amine=[x+reach,y];
  await put('O',center);await put('N',amine);await tool('z');
  await drag(center,amine);await key('4');await k.down('Shift');await frame();await finish();await k.up('Shift');await tool('v');
  const spacer=await get();assert.equal(await id(),'NCCCCO');assert.equal(spacer.ink,'HONH2');
  await tool('6');await m.move(...center);await k.down('Alt');await frame();
  const linked=await get();assert.equal(linked.ghost,'O');assert.equal(linked.ink,'NH2');
  await key('Escape');await k.up('Alt');await away();await frame();assert.equal((await get()).ink,spacer.ink);
  assert.equal((await get()).step,spacer.step);
  await tool('6');await m.move(...center);await k.down('Alt');await click(center);await k.up('Alt');await tool('v');
  const ether=await get();assert.equal(ether.ink,'ONH2');await undoRedo(spacer,ether);
  await p.locator('#palette [data-action=templates]').click();
  await p.locator('.tplpop .tp-search').fill('吡啶');await frame();
  await p.locator('.tp-grid .tp-pick[aria-label="吡啶"]').click();await m.move(...amine);await k.down('Alt');await frame();
  const pyridyl=await get();assert.equal(pyridyl.ink,'O');assert.equal(pyridyl.ghost,'NNH');
  await snapshot('attached-preview');
  await click(amine);await k.up('Alt');await tool('v');
  const ligand=await get();assert.equal(ligand.atoms.length,18);
  assert.equal(ligand.ink,'ONHN');await undoRedo(ether,ligand);

  // A chain can cross the last letter of an abbreviation without
  // approaching its anchor. Refuse this route and leave history alone.
  await blank('1');
  await m.move(x-40,y);await m.down();await k.down('Alt');await k.down('Shift');
  await m.move(x,y,{steps:5});await m.up();await k.up('Shift');await k.up('Alt');await frame();
  await m.move(x,y);await key('F2');await p.locator('input.label-edit').fill('OTBDMS');await key('Enter');await tool('v');
  const startLabel=await get(),label=startLabel.atoms[1],here=await point(label);
  for(const [dx,stop] of [[1.77,true],[5,false]]){
    const [o,n]=[-1,1].map(f=>[here[0]+dx*bl,here[1]+f*reach/2]);
    await put('O',o);await put('N',n);await tool('z');
    const prior=await get();await drag(o,n);await key('4');const outline=await get();
    assert.equal(outline.blocked,stop?'label':undefined);
    if(stop){assert.equal(outline.target,label.id);await snapshot('abbreviation-clearance');}
    await finish();await tool('v');const result=await get();
    if(stop){assert.deepEqual(graph(result),graph(prior));assert.equal(result.step,prior.step);}
    else{assert.equal(result.atoms.length,prior.atoms.length+4);await undoRedo(prior,result);}
  }

  // Carbon count, not bond count. A short drag can still produce 12
  // carbons. Backspace clears the override. Ctrl+Z cancels a gesture.
  await blank('z');const paper=await get(),stub=[x+105,y];
  await drag(center,stub);assert.equal((await get()).text,'C₄');
  await key('1');await key('2');assert.equal((await get()).text,'C₁₂');
  await key('Backspace');assert.equal((await get()).text,'C₁');
  await key('Backspace');assert.equal((await get()).text,'C₄');
  await key('8');await key('Control+z');await finish();assert.deepEqual(graph(await get()),graph(paper));
  await drag(center,stub);await key('1');await key('2');const twelve=await get();
  assert.equal(twelve.points.length,11);assert.equal(twelve.atoms.length,0);await snapshot('exact-chain');
  await finish();await tool('v');const alkane=await get();assert.equal(await id(),'CCCCCCCCCCCC');
  for(const [i,q] of twelve.points.entries()){
    const a=alkane.atoms[i+1];assert.equal(Math.hypot(a.x-q.x,a.y-q.y),0);
  }
  await undoRedo(paper,alkane);await verifyFile('dodecane',12,11);

  await blank('z');await drag(center);await key('1');await finish();assert.equal(await id(),'C');
  await drag(center);await key('1');assert.equal((await get()).text,'+C₁');await finish();
  assert.equal(await id(),'CC');
  await blank('z');const empty=await get();
  for(const invalid of ['0','201']) {
    await drag(center,stub);await k.type(invalid);await frame();
    assert.equal((await get()).blocked,'count');await finish();
    assert.deepEqual(graph(await get()),graph(empty));assert.equal((await get()).step,empty.step);
  }
  await drag(center);await k.type('201');await key('Backspace');await key('0');
  const long=await get();
  assert.equal(long.text,'C₂₀₀');assert.equal(long.points.length,199);
  assert.ok(await p.evaluate(()=>{
    const e=a.editor,box=e.svg.getBoundingClientRect(),badge=e.overLayer.querySelector('text')?.getBoundingClientRect();
    return badge&&badge.left>=box.left&&badge.right<=box.right&&badge.top>=box.top&&badge.bottom<=box.bottom;
  }));
  await finish();const polymer=await get();
  assert.deepEqual([polymer.atoms.length,polymer.edges.length,polymer.fragments],[200,199,1]);
  await undoRedo(empty,polymer);
  // Old ethane endpoint at the midpoint of the future cyclohexyl edge.
  // Neither a hotkey nor clicking the tool may create a visual T junction.
  {
    await blank('v');
    const buffer=Buffer.from(await p.evaluate(async()=>{
      const d=new D(),l=d.style.bondLength,y=-Math.sqrt(3)/2*l;
      const s=d.addAtom(-l,0),e=d.addAtom(0,0),p=d.addAtom(2*l,y),q=d.addAtom(2*l,y-l);
      d.addBond(s.id,e.id,{order:3});d.addBond(p.id,q.id);
      return (await import('./js/native-file.js')).nativeText(d,D.fromJSON);
    }));
    const pick=p.waitForEvent('filechooser');await key('Control+o');
    await(await pick).setFiles({name:'contact.chemdoc',buffer,mimeType:'application/octet-stream'});
    await p.waitForFunction(()=>a.doc.atoms.size===4&&a.tabs.available());
    await key('Control+0');await tool('6');
    const before=await get(),at=await point(before.atoms[1]);
    const svg=()=>p.evaluate(async()=>(await import('./js/svg-export.js')).makeSvg(a.doc));
    const original=await svg();
    await k.down('Alt');await m.move(...at);await frame();
    assert.equal((await get()).blocked,'occupied');
    await snapshot('ring-contact');await click(at);await k.up('Alt');
    await tool('v');await m.move(...at);await frame();await key('6');
    const after=await get();
    assert.deepEqual(graph(after),graph(before));assert.equal(after.undo,before.undo);
    assert.equal(after.step,before.step);assert.equal(await svg(),original);
    assert.equal(await id(),'C#C.CC');
  }
  // Real chooser and drag events. Do not kink a terminal triple bond by
  // approaching it from the opposite end or adding a final Ctrl vertex.
  for (const mode of ['number','single','snake','aligned']){
    await blank('v');
    const buffer=Buffer.from(await p.evaluate(async mode=>{
      const d=new D(),l=d.style.bondLength,x=(mode==='single'||mode==='snake'?1:Math.sqrt(7))*l;
      const angle=mode==='aligned'?Math.PI/6-Math.atan2(.5,3*Math.sqrt(3)/2):Math.PI/2;
      d.addAtom(0,0,{el:'N'});
      const t=d.addAtom(x,0),c=d.addAtom(x+Math.cos(angle)*l,Math.sin(angle)*l);
      d.addBond(t.id,c.id,{order:3});
      return (await import('./js/native-file.js')).nativeText(d,D.fromJSON);
    },mode));
    const pick=p.waitForEvent('filechooser');await key('Control+o');
    await(await pick).setFiles({name:mode+'.chemdoc',buffer,mimeType:'application/octet-stream'});
    await p.waitForFunction(()=>a.doc.atoms.size===3&&a.tabs.available());
    await tool(mode==='single'?'1':'z');
    const before=await get(),u=await point(before.atoms[0]),w=await point(before.atoms[1]);
    for(const [a1,a2] of [[u,w],[w,u]]){
      if(mode==='snake')await k.down('Control');
      await drag(a1,a2);
      if(mode==='number'||mode==='aligned')await key('2');
      const view=await get();
      if(a1===u)await snapshot('triple-'+mode);
      await finish();
      if(mode==='snake')await k.up('Control');
      const after=await get();
      if(mode==='aligned'){
        assert.equal(view.blocked,undefined);assert.equal(await id(),'C#CCCN');
        assert.equal(after.undo,before.undo+1);await undoRedo(before,after);await key('Control+z');
      }else{
        assert.equal(view.blocked,'end');assert.equal(after.step,before.step);
        assert.deepEqual(graph(after),graph(before));assert.equal(after.fragments,2);
      }
    }
    if(mode==='single'){
      await k.down('Alt');await drag(u,w);assert.equal((await get()).blocked,undefined);
      await finish();await k.up('Alt');assert.equal(await id(),'C#CN');
      await key('Control+z');assert.deepEqual(graph(await get()),graph(before));
    }
  }
  console.log('Sketch UI passed: 4-carbon ring, spiro guards, 2-ethylpyridine, ethanolamine, collision recovery, exact counts 1–200 and four native/SVG round trips.');
},{width:1440,height:875,scale:1.25});
