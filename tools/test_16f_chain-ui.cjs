// Exercise the page with mouse/keyboard input. Read graph snapshots and
// screen locations only for measurement. No calls to editor draw methods.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const browser=require('./browser-local.cjs');
const output=process.env.QA_DIR;
if(output)fs.mkdirSync(output,{recursive:true});

browser(async({p,frame})=>{
  const m=p.mouse,k=p.keyboard,r=await p.locator('.canvas-svg').boundingBox();
  const x=Math.round(r.x+238),y=Math.round(r.y+217),origin=[x,y];
  const key=async t=>{await k.press(t);await frame();};
  const away=()=>m.move(x-156,y-128);
  const tool=async t=>{await away();await key(t);};
  const blank=async t=>{
    await key('Control+n');
    await browser.until(p,()=>a.tabs.available()&&!a.doc.atoms.size);
    await tool(t);
  };
  const atom=async(el,pos)=>{
    await away();await p.getByRole('button',{name:'原子 '+el,exact:true}).first().click();
    await m.click(...pos);await frame();
  };
  const down=async z=>{await m.move(...z);await m.down();};
  const up=async()=>{await m.up();await away();await frame();};
  const read=()=>p.evaluate(()=>{
    const ed=a.editor,doc=a.doc,d=ed.drag;
    return {atoms:[...doc.atoms.values()],bonds:[...doc.bonds.values()],undo:a.history.undoStack.length,
      step:a.history.position(),bl:ed.bl*ed.zpx,preview:ed.preview?.label?.text,
      points:d?.chain?.pts,blocked:ed.preview?.blocked,smiles:io.identifiers(doc)?.smiles};
  });
  const pos=atom=>p.evaluate(q=>{
    const e=a.editor,b=e.svg.getBoundingClientRect(),u=e.toScreen(q);
    return [b.left+u.x,b.top+u.y];
  },atom);
  const bl=(await read()).bl,rad=Math.PI/180;
  const go=(q,dir,n=1)=>[q[0]+bl*n*Math.cos(dir*rad),q[1]+bl*n*Math.sin(dir*rad)];
  const move=(q,steps=3)=>m.move(...q,{steps});
  const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);
  const graph=s=>[s.atoms,s.bonds,s.smiles];
  const unchanged=async old=>{
    const now=await read();
    assert.deepEqual(graph(now),graph(old));
    assert.equal(now.step,old.step);
  };
  const undoRedo=async(before,after)=>{
    assert.equal(after.undo,before.undo+1);
    await key('Control+z');await unchanged(before);
    await key('Control+y');await unchanged(after);
  };
  const shot=async name=>{
    if(!output)return;
    await frame();
    const clip=await p.evaluate(()=>{
      const e=a.editor,b=[e.sceneLayer,e.overLayer].map(el=>el.getBoundingClientRect()).filter(b=>b.width||b.height);
      const low=k=>Math.min(...b.map(o=>o[k])),high=k=>Math.max(...b.map(o=>o[k]));
      const width=Math.max(220,Math.ceil(high('right')-low('left'))+68);
      const height=Math.max(148,Math.ceil(high('bottom')-low('top'))+62);
      return {x:Math.max(0,Math.round((low('left')+high('right')-width)/2)),
        y:Math.max(0,Math.round((low('top')+high('bottom')-height)/2)),width,height};
    });
    await p.screenshot({path:path.join(output,name+'.png'),clip,animations:'disabled'});
  };
  const save=async(name,svg)=>{
    if(svg){await key('Control+e');await p.locator('#export-format').selectOption('svg');await frame();}
    const pending=p.waitForEvent('download');
    if(svg)await p.locator('.dialog .dfoot .primary').click();else await key('Control+Shift+s');
    const dl=await pending,buffer=fs.readFileSync(await dl.path());
    if(output&&name)fs.writeFileSync(path.join(output,name),buffer);
    await frame();await browser.until(p,()=>a.tabs.available()&&!a.tabs.active.pendingFileSave);
    return {name,mimeType:'application/octet-stream',buffer};
  };
  const open=async(file,n)=>{
    await blank('v');
    const chooser=p.waitForEvent('filechooser');await key('Control+o');
    await(await chooser).setFiles(file);
    await browser.until(p,n=>a.doc.atoms.size===n&&a.tabs.available(),n);
    await key('Escape');await tool('v');
  };
  const checkFile=async name=>{
    await tool('v');const expected=await read();
    await shot(name);
    const copy=await save(name+'.chemdoc'),svg=await save(name+'.svg',true);
    await open(copy,expected.atoms.length);
    assert.deepEqual(graph(await read()),graph(expected));
    const second=await save('',true);
    assert.equal(Buffer.compare(svg.buffer,second.buffer),0,name+' SVG changed after reopen');
    const xml=svg.buffer.toString('utf8');
    assert.ok(xml.includes('<svg')&&!/(?:template-preview|layer-overlay|NaN|Infinity)/.test(xml));
  };

  // Repeat twelve carbons without retyping. A hover, an interrupted
  // gesture and a bad count neither consume history nor set a new length.
  await tool('z');
  await down(origin);await move(go(origin,0,1.8));await k.type('12');await up();
  const first=await read(),next=[x,y+bl*4];
  assert.equal(first.smiles,'C'.repeat(12));
  await down(next);await k.type('7');await key('Escape');await up();await unchanged(first);
  await down(next);await k.type('201');await up();await unchanged(first);
  await move(next);await k.down('Alt');await frame();
  assert.equal((await read()).preview,'C₁₂');
  await shot('twelve-preview');
  await m.down();assert.equal((await read()).points.length,11);
  await up();await k.up('Alt');const doubled=await read();
  assert.equal(doubled.smiles,'C'.repeat(12)+'.'+'C'.repeat(12));
  await undoRedo(first,doubled);

  // Alt-drag is still free, including when Alt was already pressed
  // over the page and previewed a recalled chain before the first move.
  const lower=[x,y+bl*7];
  await m.move(...lower);await k.down('Alt');await m.down();
  await move(go(lower,7,Math.sqrt(12)));
  const free=await read();assert.equal(free.preview,'C₅');
  near(Math.atan2(free.points[3].y-free.points[1].y,free.points[3].x-free.points[1].x)/rad,7,.01);
  await key('Escape');await up();await k.up('Alt');await unchanged(doubled);
  await checkFile('two-twelves');

  // No new tab inherits the previous count. Begin with the standard
  // straight tool and turn partway through, from the last *visible* atom.
  await blank('z');await m.move(...origin);await k.down('Alt');await frame();
  assert.equal((await read()).preview,undefined);await k.up('Alt');
  const empty=await read(),elbow=go(origin,0,Math.sqrt(12));
  // The pointer is not always on the exact tip of a snapped chain.
  // Tapping Ctrl in place must not change the geometry on mouse-up.
  await down(origin);await move(go(origin,20,8.2),6);
  const held=await read();assert.equal(held.preview,'C₁₀');
  await k.down('Control');await up();await k.up('Control');
  const stationary=await read();
  assert.equal(stationary.smiles,'C'.repeat(10));
  assert.deepEqual(stationary.atoms.slice(1).map(({x,y})=>({x,y})),held.points);
  await key('Control+z');await unchanged(empty);
  await down(origin);await move(elbow,6);
  const prefix=await read();assert.equal(prefix.preview,'C₅');
  await k.down('Control');
  let t=elbow;
  for(const turn of [90,150,90,30]){t=go(t,turn);await move(t);}
  const curve=await read();
  assert.equal(curve.preview,'C₉');
  assert.deepEqual(curve.points.slice(0,4),prefix.points);
  await shot('turn-preview');await up();await k.up('Control');
  const nonane=await read();
  assert.equal(nonane.smiles,'CCCCCCCCC');
  for(const [i,{x,y}] of curve.points.entries()){
    near(x,nonane.atoms[i+1].x);near(y,nonane.atoms[i+1].y);
  }
  await undoRedo(empty,nonane);await checkFile('turned-nonane');

  // A returning end touches the projected H₂N, although it is a full
  // bond away from the nitrogen anchor. Refuse the near-closure, keep
  // the old molecule, and let the user back up and redirect the stroke.
  await blank('z');await atom('N',origin);await tool('z');
  const ammonia=await read();
  for(const recover of [false,true]){
    await k.down('Control');await down(origin);
    const path=[origin];
    for(let i=1;i<=5;i++){
      path.push(go(path.at(-1),60*i));await move(path.at(-1));
    }
    assert.equal((await read()).blocked,'label');
    if(recover){
      await move(path.at(-2));assert.equal((await read()).preview,'+C₄');
      await move(go(path.at(-2),180));assert.equal((await read()).blocked,undefined);
    }else await shot('blocked-turn');
    await up();await k.up('Control');
    if(!recover)await unchanged(ammonia);
  }
  const amine=await read();
  assert.equal(amine.smiles,'CCCCCN');await undoRedo(ammonia,amine);await checkFile('pentylamine');

  // The same chain can leave either side of the radial direction.
  await blank('b');await m.click(...origin);await frame();await tool('z');
  const benzene=await read(),edge=benzene.atoms.reduce((u,v)=>u.x>v.x?u:v);
  const center=benzene.atoms.reduce((c,u)=>({x:c.x+u.x/6,y:c.y+u.y/6}),{x:0,y:0});
  const angle=Math.atan2(edge.y-center.y,edge.x-center.x)/rad;
  for(const off of [0,30,-34]){
    const start=await pos(edge);
    await down(start);await move(go(start,angle+off,off?Math.sqrt(12):1),6);
    const preview=await read();
    if(off){
      await k.down('Shift');await frame();
      assert.notDeepEqual((await read()).points[0],preview.points[0]);
      await k.up('Shift');await frame();assert.deepEqual((await read()).points,preview.points);
    }
    await up();const product=await read(),first=product.atoms[6];
    const actual=Math.atan2(first.y-edge.y,first.x-edge.x)/rad;
    near(Math.cos((actual-angle)*rad),1);
    assert.equal(product.smiles,off?'CCCCc1ccccc1':'Cc1ccccc1');
    assert.deepEqual(product.bonds.slice(0,6),benzene.bonds);
    await undoRedo(benzene,product);
    if(off!==-34)await key('Control+z');
  }
  await checkFile('butylbenzene');

  // An existing endpoint on the wrong side must not be bent into a
  // multiple bond, regardless of which end starts the gesture. Alt
  // remains an explicit override. A free endpoint snaps to the sp axis.
  for(const [a,b,id] of [['1','3','C#CC'],['2','2','C=C=C']]){
    await blank(a);await m.click(...origin);await frame();
    const reactant=await read(),start=await pos(reactant.atoms.at(-1));
    const offAxis=go(start,67,1.15);
    await atom(b==='3'?'N':'O',offAxis);await tool(b);
    const pair=await read();
    for(const [u,w] of [[start,offAxis],[offAxis,start]]){
      await down(u);await move(w);assert.equal((await read()).blocked,'end');
      await k.down('Alt');await frame();assert.equal((await read()).blocked,undefined);
      await k.up('Alt');await frame();assert.equal((await read()).blocked,'end');
      await up();await unchanged(pair);
    }
    await key('Control+z');await unchanged(reactant);

    // A separate molecule sits exactly on the projected sp axis. A drag
    // ninety degrees away cannot be interpreted as a request to join it.
    const onAxis=go(start,-30);
    await atom(b==='3'?'N':'O',onAxis);await tool(b);
    const separate=await read();
    await down(start);await move(go(start,62,1.3));
    assert.equal((await read()).blocked,'occupied');
    await up();await unchanged(separate);
    await down(start);await move(onAxis);
    assert.equal((await read()).blocked,undefined);
    await up();const joined=await read();
    assert.equal(joined.smiles,b==='3'?'CC#N':'C=C=O');
    await undoRedo(separate,joined);
    await key('Control+z');await key('Control+z');await unchanged(reactant);
    await tool(b);await down(start);await move(go(start,14,1.4));
    await up();const product=await read();
    assert.equal(product.smiles,id);
    const [u,v,w]=product.atoms;
    near(2*v.x,u.x+w.x);near(2*v.y,u.y+w.y);
    await undoRedo(reactant,product);await checkFile(b==='3'?'propyne':'allene');
  }

  // Repeating the length on the far methyl of a stereochemical example
  // must not reverse either of the two pre-existing directed wedge bonds.
  await open(path.join(__dirname,'../examples/perspective-before.chemdoc'),8);
  await tool('z');
  const stereo=await read(),tip=id=>pos(stereo.atoms.find(a=>a.id===id));
  await down(await tip(15));await key('2');await up();
  const mono=await read();assert.equal(mono.atoms.length,10);
  await move(await tip(13));await k.down('Alt');await frame();
  assert.equal((await read()).preview,'+C₂');
  await m.down();await up();await k.up('Alt');
  const bis=await read();
  assert.equal(bis.atoms.length,12);assert.equal(bis.bonds.length,12);
  assert.equal(bis.smiles.match(/@+/g)?.length,2);
  assert.deepEqual(bis.atoms.slice(0,8),stereo.atoms);
  assert.deepEqual(bis.bonds.slice(0,8),stereo.bonds);
  assert.ok(bis.bonds.slice(8).every(b=>b.order===1&&!b.stereo));
  await undoRedo(mono,bis);
  // Updating both methyl substituents makes the example's old name
  // stale. Recompute it through the actual export warning, not in code.
  await tool('v');await key('Control+e');
  await p.locator('#export-format').selectOption('svg');
  await p.locator('.dialog .dfoot .primary').click();
  await p.locator('.dialog .dfoot').getByText('重新生成',{exact:true}).click();
  await browser.until(p,()=>[...a.doc.texts.values()].some(t=>t.text.includes('丙基')));
  await frame();assert.deepEqual(graph(await read()),graph(bis));
  assert.deepEqual(await p.evaluate(()=>[...a.doc.texts.values()].map(t=>t.text)),
    ['(1R,3R)-1,3-二丙基环己烷']);
  await checkFile('stereo-propyl');

  console.log('Chain UI passed: Alt repeat/free-angle, mid-drag turns, label clearance, aryl substitution, sp axes, stereo and seven native/SVG roundtrips.');
},{width:1440,height:880,scale:1.25});
