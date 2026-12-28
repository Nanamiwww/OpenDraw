// Draw with toolbar, pointer and keyboard. Inspect the model only to find
// targets and compare committed structures with the visible scene.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs');
const dest=process.env.QA_DIR;
if(dest)fs.mkdirSync(dest,{recursive:true});
const saveFile=(n,b)=>{if(dest)fs.writeFileSync(path.join(dest,n),b);};
const equivalent=q=>[q.nodes,q.edges];
const orders=q=>q.edges.map(b=>b[2]).join('');
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,[x,y].join(' / '));
const ringAngles=[162,-120,18,-18,60,-162];
const degree=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0])*180/Math.PI;
const angular=(a,b)=>near(((a-b+540)%360)-180,0);
const add=(p,t,len)=>[p[0]+len*Math.cos(t*Math.PI/180),p[1]+len*Math.sin(t*Math.PI/180)];

async function verify({p,frame},stereo=false){
  const m=p.mouse,k=p.keyboard,area=await p.locator('.canvas-svg').boundingBox();
  const base=[area.x+area.width*.34,area.y+area.height*.43],away=()=>m.move(area.x+50,area.y+50);
  const key=async s=>{await k.press(s);await frame();};
  const tool=async s=>{await away();await key(s);};
  const move=async pos=>{await m.move(...pos);await frame();};
  const blank=async t=>{
    await key('Control+n');await probe.until(p,()=>a.tabs.available()&&!a.doc.atoms.size);
    await tool(t);
  };
  const click=async pos=>{await m.click(...pos);await away();await frame();};
  const drag=async(start,end,cancel=false)=>{
    await m.move(...start);await m.down();await m.move(...end,{steps:6});await frame();
    if(cancel)await key('Escape');
    await m.up();await away();await frame();
  };
  const q=()=>p.evaluate(()=>{
    const ed=a.editor, d=a.doc, r=ed.svg.getBoundingClientRect();
    const pos=p=>{const s=ed.toScreen(p);return [s.x+r.x,s.y+r.y];};
    const atoms=[...d.atoms.values()],bonds=[...d.bonds.values()];
    return {pos:atoms.map(pos),mid:bonds.map(b=>{
      const x=d.atoms.get(b.a),y=d.atoms.get(b.b);return pos({x:(x.x+y.x)/2,y:(x.y+y.y)/2});
    }),nodes:atoms.map(v=>[v.id,v.x,v.y,v.el,v.charge,v.iso,v.hc,v.label]),
    edges:bonds.map(b=>[b.a,b.b,b.order,b.stereo]),undo:a.history.undoStack.length,
    visible:ed.scene.bondGeom.size,lines:ed.sceneLayer.querySelectorAll('line').length,
    variant:ed.tool.variant,bl:ed.bl*ed.zpx,blocked:ed.preview?.blocked,
    busy:!!a.history.pending,preview:ed.overLayer.querySelector('.template-preview')?.innerHTML};
  });
  const id=()=>p.evaluate(()=>io.identifiers(a.doc)?.smiles);
  const snapshot=async name=>{
    if(!dest)return;
    const clip=await p.evaluate(()=>{
      const g=a.editor.sceneLayer.getBoundingClientRect(),width=Math.max(275,Math.ceil(g.width)+60),
        height=Math.max(160,Math.ceil(g.height)+60);
      return {x:Math.round(g.x+(g.width-width)/2),y:Math.round(g.y+(g.height-height)/2),width,height};
    });
    await p.screenshot({path:path.join(dest,name+'.png'),clip,animations:'disabled'});
  };
  const undoRedo=async(before,after)=>{
    assert.equal(after.undo,before.undo+1);
    await key('Control+z');assert.deepEqual(equivalent(await q()),equivalent(before));
    await key('Control+y');assert.deepEqual(equivalent(await q()),equivalent(after));
    assert.equal((await q()).visible,after.edges.length);
  };
  const save=async(fmt)=>{
    if(fmt){
      await key('Control+e');await p.locator('#export-format').selectOption(fmt);await frame();
    }
    const event=p.waitForEvent('download');
    if(fmt)await p.locator('.dialog .dfoot .primary').click();else await key('Control+Shift+s');
    const file=await event;await frame();
    return fs.readFileSync(await file.path());
  };
  const read=async(name,buffer,count)=>{
    await blank('v');const chosen=p.waitForEvent('filechooser');await key('Control+o');
    await(await chosen).setFiles({name,buffer,mimeType:'application/octet-stream'});
    await probe.until(p,n=>a.doc.atoms.size===n&&!a.history.pending,count);await frame();
  };
  const results=[];
  const roundTrip=async name=>{
    await tool('v');const prior=await q(),identity=await id();await snapshot(name);
    const file=await save(),first=await save('svg');
    saveFile(name+'.chemdoc',file);saveFile(name+'.svg',first);
    await read(name+'.chemdoc',file,prior.nodes.length);
    const check=await q();assert.deepEqual(equivalent(check),equivalent(prior));
    assert.equal(check.visible,prior.edges.length);assert.equal(await id(),identity);
    const second=await save('svg');
    assert.deepEqual(second,first);
    assert.match(first.toString('utf8'),/<svg/);
    assert.doesNotMatch(first.toString('utf8'),/template-preview|layer-overlay|NaN|Infinity/);
    if(name.startsWith('chair-')){
      await key('Control+Shift+k');const cleaned=await q();
      assert.deepEqual(equivalent(cleaned),equivalent(check),name);
      assert.equal(cleaned.undo,check.undo);
    }
    results.push({name,smiles:identity,atoms:prior.nodes.length,bonds:prior.edges.length,
      stereobonds:prior.edges.filter(b=>b[3]).length,svgBytes:first.length,reopened:true,sameSvg:true,
      cleanKeptCoords:name.startsWith('chair-')||undefined});
    return file;
  };
  if(stereo)return verifyStereo({p,frame,key,blank,q,tool,move,click,undoRedo,roundTrip,save,read});
  // Physical palette entry for the left-hand form.
  await p.locator('#palette .tool[aria-label="环丙烷"]').click({button:'right'});
  await p.locator('.flyout .mi').filter({hasText:'椅式环己烷（左高）'}).click();
  assert.equal((await q()).variant,'chairL');
  await move(base);const original=await q();assert.match(original.preview,/<line/);
  await click(base);const left=await q();assert.equal(left.visible,6);
  assert.equal(await id(),'C1CCCCC1');assert.ok(left.pos[0][1]<left.pos[3][1]);
  await undoRedo(original,left);
  await drag([base[0],base[1]+132],[base[0]+84,base[1]+132],true);
  assert.deepEqual(equivalent(await q()),equivalent(left));
  await roundTrip('chair-left');

  // Verify axial and equatorial placement at every site. No implied wedge
  // or change to the six atoms already in the file. Include a zoom change
  // and a reversed chair on the second pass.
  let attachments=0;
  for(const variant of ['9','0']){
    await blank(variant);await click(base);
    await tool('v');await key('Control+0');
    await key(variant==='9'?'Control+-':'Control+=');
    const sign=variant==='9'?1:-1,baseState=await q();
    await tool('1');
    for(let i=0;i<6;i++){
      const site=baseState.pos[i],eq=sign*ringAngles[i],ax=sign*(i%2?90:-90);
      await click(site);const first=await q();assert.equal(first.nodes.length,7);
      angular(degree(site,first.pos[6]),eq);
      // Two deliberate clicks. A quick double-click edits the atom label instead.
      await probe.until(p,()=>!a.editor.lastAtomClick);
      await click(site);const both=await q();
      assert.equal(both.nodes.length,8);angular(degree(site,both.pos[7]),ax);
      assert.deepEqual(both.nodes.slice(0,6),baseState.nodes);
      assert.ok(both.edges.every(b=>b[2]===1&&!b[3]));
      assert.equal(await id(),'CC1(C)CCCCC1');
      await key('Control+z');await key('Control+z');
      await drag(site,add(site,ax+4,baseState.bl));const axial=await q();
      angular(degree(site,axial.pos[6]),ax);
      assert.deepEqual(axial.nodes.slice(0,6),baseState.nodes);
      assert.equal(axial.edges[6][3],'');
      await key('Control+z');assert.deepEqual(equivalent(await q()),equivalent(baseState));
      attachments+=3;
    }
    await click(baseState.pos[0]);await drag(baseState.pos[3],add(baseState.pos[3],sign*90,baseState.bl));
    const sub=await q();assert.ok(sub.edges.every(b=>!b[3]));
    assert.equal(await id(),'CC1CCC(C)CC1');
    await roundTrip(variant==='9'?'chair-sites-left':'chair-sites-right');
  }

  await blank('0');await drag(base,[base[0],base[1]+96]);
  const vertical=await q();assert.equal(vertical.nodes.length,6);
  near(vertical.pos[0][0],vertical.pos[2][0]);assert.equal(await id(),'C1CCCCC1');
  await roundTrip('chair-vertical');

  // No stale scene after a hover shortcut. Keep actual single-bond fusion
  // separate from an Alt pendant ring and a shared spiro junction.
  for(const hot of ['9','0','a','5']){
    await blank('6');await click(base);const seed=await q();
    await tool('v');await move(seed.mid[1]);await key(hot);
    const fused=await q();
    assert.equal(fused.nodes.length,hot==='5'?9:10);
    assert.equal(fused.visible,fused.edges.length);
    assert.equal(fused.lines,hot==='a'?14:fused.edges.length);
    assert.equal(await id(),hot==='a'?'c1ccc2c(c1)CCCC2':hot==='5'?'C1CCC2CCCC2C1':'C1CCC2CCCCC2C1');
    await undoRedo(seed,fused);
    if(hot==='9')await roundTrip('chair-fused');
  }
  await blank('9');await click(base);const start=await q();await click(start.mid[2]);
  assert.equal(await id(),'C1CCC2CCCCC2C1');await roundTrip('chair-pair');
  for(const link of [false,true]){
    await blank('6');await click(base);const seed=await q();await tool('0');
    if(link)await k.down('Alt');
    await click(seed.pos[1]);
    if(link)await k.up('Alt');
    const built=await q();assert.equal(built.nodes.length,link?12:11);
    assert.equal(await id(),link?'C1CCC(C2CCCCC2)CC1':'C1CCC2(CC1)CCCCC2');
    await undoRedo(seed,built);
  }

  // Shift can be pressed with a stationary pointer, even after pressing
  // the mouse button. The preview and the saved strokes must agree.
  await blank('b');await move(base);const plain=await q();
  await k.down('Shift');await frame();const swapped=await q();assert.notEqual(swapped.preview,plain.preview);
  await k.up('Shift');await frame();assert.equal((await q()).preview,plain.preview);
  await m.down();await k.down('Shift');await frame();assert.equal((await q()).preview,swapped.preview);
  await m.up();await k.up('Shift');await away();await frame();
  const changed=await q();assert.equal(orders(changed),'121212');assert.equal(await id(),'c1ccccc1');
  await undoRedo(plain,changed);await roundTrip('benzene-reversed');
  await blank('b');await click(base);const benzene=await q();
  assert.equal(orders(benzene),'212121');
  await tool('v');await move(benzene.mid[1]);await key('a');
  assert.equal(await id(),'c1ccc2ccccc2c1');
  assert.equal((await q()).lines,16);
  await roundTrip('naphthalene');

  // A separate solvent on an eventual vertex is not a fusion target.
  await blank('6');await click(base);const seed=await q(),X=seed.pos[1];
  await p.getByRole('button',{name:'原子 O',exact:true}).first().click();
  await click([X[0]+Math.sqrt(3)*seed.bl,X[1]]);
  const before=await q();assert.equal(await id(),'C1CCCCC1.O');
  await tool('6');await move(seed.mid[1]);assert.equal((await q()).blocked,'occupied');
  await click(seed.mid[1]);await tool('v');await move(seed.mid[1]);await key('6');
  const refused=await q();
  assert.deepEqual(equivalent(refused),equivalent(before));
  assert.equal(refused.undo,before.undo);assert.equal(refused.busy,false);
  await key('Control+z');assert.deepEqual(equivalent(await q()),equivalent(seed));
  // On an atom these digits remain the existing branch shortcuts.
  const branches=[];
  for(const [hot,count] of [['9',8],['0',7]]){
    await move(seed.pos[1]);await key(hot);const branch=await q();
    assert.equal(branch.nodes.length,count);
    assert.equal(branch.edges.length,count);
    assert.equal(branch.visible,count);
    assert.deepEqual(branch.nodes.slice(0,6),seed.nodes);
    branches.push({hot,atoms:count,bonds:count,smiles:await id()});
    await key('Control+z');assert.deepEqual(equivalent(await q()),equivalent(seed));
  }
  saveFile('ring-editor.json',JSON.stringify({attachments,branches,results},null,1)+'\n');
  console.log(attachments,'chair side-chain gestures, palette, hotkeys, undo, protected fragment and',
    results.length,'native reopen + identical SVG exports passed.');
}

// Add a chair to a real imported stereostructure. Reopen every export
// independently, without chaining the result of one format into another.
async function verifyStereo({p,frame,key,blank,q,tool,move,click,undoRedo,roundTrip,save,read}){
  const identity=()=>p.evaluate(()=>{
    const {smiles,inchi,stereo}=io.identifiers(a.doc);return {smiles,inchi,stereo};
  });
  const report=[];
  const cases=[
    ['R','C[C@H](F)Cl',4,'9','F[C@H](Cl)C1CCCCC1','(R)','wedge'],
    ['S','C[C@@H](F)Cl',4,'0','F[C@@H](Cl)C1CCCCC1','(S)','hashw'],
    ['ala','N[C@@H](C)C(=O)O',6,'9','N[C@H](C(=O)O)C1CCCCC1','(S)','hashw'],
    ['isotope','[13CH3][C@H](F)Cl',4,'9','F[C@H](Cl)[13CH2]C1CCCCC1','(R)','wedge']
  ];
  for(const [name,src,n,variant,structure,configuration,wedge] of cases){
    await key('Escape');await blank('v');await key('Control+i');
    await p.locator('.dialog textarea').fill(src);await p.locator('.dialog .dfoot .primary').click();
    await probe.until(p,n=>a.doc.atoms.size===n&&!a.history.pending,n);
    await key('Control+a');await key('Control+2');await key('Escape');
    const before=await q(),original=await identity();
    const i=before.nodes.findIndex(([id,,,el])=>{
      const bonds=before.edges.filter(([a,b])=>a===id||b===id);
      return el==='C'&&bonds.length===1&&bonds[0][2]===1;
    });
    assert.ok(i>=0);await tool(variant);
    await move(before.pos[i]);assert.ok(!(await q()).blocked);
    await click(before.pos[i]);const after=await q(),updated=await identity();
    assert.equal(updated.smiles,structure);
    assert.deepEqual(updated.stereo.atoms.map(x=>x[1]),[configuration]);
    assert.deepEqual(original.stereo.atoms,updated.stereo.atoms);
    assert.deepEqual(after.edges.slice(0,before.edges.length),before.edges);
    assert.deepEqual(after.nodes.slice(0,before.nodes.length),before.nodes);
    assert.ok(after.edges.slice(before.edges.length).every(b=>b[2]===1&&!b[3]));
    await undoRedo(before,after);
    await tool('v');await key('Control+a');await key('Control+2');await key('Escape');
    const file=await roundTrip(name);
    const formats=[];
    for(const fmt of ['mol','cdxml','cdx']){
      if(fmt!=='mol')await read(name+'.chemdoc',file,after.nodes.length);
      const data=await save(fmt),fn=name+'.'+fmt;
      saveFile(fn,data);await read(fn,data,after.nodes.length);
      const state=await q(),decoded=await identity();
      assert.equal(decoded.smiles,structure);
      assert.equal(decoded.inchi,updated.inchi);
      assert.deepEqual(decoded.stereo.atoms.map(x=>x[1]),[configuration]);
      const stereobonds=state.edges.filter(b=>b[3]).map(b=>b[3]);
      assert.deepEqual(stereobonds,[wedge]);
      await key('Control+Shift+k');await frame();
      assert.deepEqual(equivalent(await q()),equivalent(state));
      formats.push({fmt,smiles:decoded.smiles,configuration,stereobonds,sameInChI:true,cleanKeptCoords:true});
    }
    report.push({name,src,initial:original.smiles,updated:structure,configuration,
      retainedOriginalCoords:true,retainedOriginalBonds:true,undoRedo:true,identicalSvgAfterReopen:true,formats});
  }
  saveFile('stereo.json',JSON.stringify(report,null,2)+'\n');
  console.log(report.length,'chiral chair attachments preserved through native, MOL, CDXML and CDX round trips and identical re-exported SVGs.');
}

const opts={width:1440,height:900,scale:1.25,secure:true};
probe(verify,opts).then(()=>probe(env=>verify(env,true),opts)).catch(e=>{console.error(e);process.exitCode=1;});
