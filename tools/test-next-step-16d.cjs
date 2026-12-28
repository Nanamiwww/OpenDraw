// Ctrl+arrow continues a scheme without declaring an unchecked input reviewed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
 const key=async k=>{await p.keyboard.press(k);await frame()};
 const snap=()=>p.evaluate(async()=>{
  const d=a.doc,{namingInput}=await import('./js/namer.js');
  return {mark:a.history.position(),groups:d.fragments().map(f=>{const q=namingInput(d,f);return {flags:[...new Set(f.map(i=>d.atoms.get(i).chk))],ready:q.code||q.reason||'ok',relative:f.filter(i=>d.atoms.get(i).mdlRelative).length,rec:[...new Set(f.map(i=>d.atoms.get(i).rec))]}}),checks:[...d.checks.values()].map(c=>[c.id,c.done,c.items.map(i=>i.kind),c.src?.length]),bonds:d.bonds.size,arrows:d.arrows.size,selected:a.editor.sel.atoms.size};
 });
 const open=p.waitForEvent('filechooser');await key('Control+o');await (await open).setFiles({name:'test-3d.mol',mimeType:'application/octet-stream',buffer:Buffer.from(fs.readFileSync(path.join(__dirname,'../examples/lactic-acid-3d.sdf'),'utf8').split('M  END')[0].replace('12 11  0  0  0  0','12 11  0  0  1  0')+'M  END\n')});await p.waitForFunction(()=>a.doc.atoms.size);await frame();
 await key('Escape');await key('Control+a');const prior=await snap();await key('Control+ArrowRight');const after=await snap();assert.equal(prior.groups[0].ready,'pending-import');
 assert.equal(after.groups.length,2);
 assert.equal(after.selected,12);assert.equal(after.bonds,22);assert.equal(after.arrows,1);
 assert.deepEqual(after.groups[0],prior.groups[0]);
 const [oldCheck,newCheck]=after.checks,clone=after.groups[1];
 assert.equal(clone.ready,'pending-import');
 assert.deepEqual(clone.rec,[undefined]);
 assert.deepEqual(clone.flags,[newCheck[0]]);
 assert.notEqual(oldCheck[0],newCheck[0]);
 assert.ok(oldCheck[3]>0);
 assert.deepEqual(newCheck.slice(1),[false,['3d'],0]);
 await key('Control+z');assert.deepEqual(await snap(),{...prior,selected:0});
 await key('Control+y');const again=await snap();assert.deepEqual(again.groups,after.groups);assert.deepEqual(again.checks,after.checks);

 // Only the chemical declaration may follow the copied structure.
 await key('Control+n');
 const iso=p.waitForEvent('filechooser');await key('Control+o');
 const record=fs.readFileSync(path.join(__dirname,'../examples/lactic-acid-3d.sdf'),'utf8').split('M  END')[0]+
 'M  END\n>  <OPENDRAW_SPIN_MULTIPLICITY>\n1\n\n>  <Lab>\nTestLab\n\n$$$$\n';
 await(await iso).setFiles({name:'record.sdf',mimeType:'application/octet-stream',buffer:Buffer.from(record)});
 await p.waitForFunction(()=>a.doc.atoms.size===12&&a.doc.records.size===1);
 await frame();await key('Escape');await key('Control+a');await key('Control+ArrowLeft');
 const props=await p.evaluate(()=>[...a.doc.records.values()].map(r=>[r.name,r.props]));
 assert.equal(props.length,2);
 assert.ok(props[0][1].some(([k,v])=>k==='Lab'&&v==='TestLab'));
 assert.deepEqual(props[1],['',[['OPENDRAW_SPIN_MULTIPLICITY','1']]]);

 // Seed only a molecule and pre-existing notes. Use actual commands to
 // place the arrow and product. A note may not be a target or be crossed.
 const obstacle=async(direction,blocked)=>{
  await p.evaluate(({direction,blocked})=>{
    const d=new D();io.addMolToDoc(d,io.smilesToMol('c1ccccc1'),{center:{x:0,y:0}});
    const [x,y]={Left:[-47,0],Right:[47,0],Up:[0,-48],Down:[0,48]}[direction];
    if(blocked)for(let i=-34;i<=34;i++)d.addText(x,i*12-6,'H2SO4',{align:'center'});
    else d.addText(x,y-6.4,'H2SO4',{align:'center'});
    a.replaceDoc(d);a.editor.fit();a.editor.svg.focus();
  },{direction,blocked});
  await frame();await key('Control+a');const initial=await snap();
  await key('Control+Arrow'+direction);const changed=await snap();
  if(blocked){assert.deepEqual(changed,initial);return;}
  assert.equal(changed.arrows,1);assert.equal(changed.selected,6);
  await key('Escape');await key('Control+0');await frame();
  const state=await p.evaluate(()=>{const d=a.doc,e=a.editor,s=e.currentScene();return {t:[...s.textGeom.values()][0].box,r:[...d.arrows.values()][0],f:d.fragments().map(f=>d.atomBox(f))}});
  const {t,r,f}=state;
  const u=direction==='Right'?1:direction==='Left'?-1:0,v=direction==='Down'?1:direction==='Up'?-1:0;
  assert.ok((r.x2-r.x1)*u+(r.y2-r.y1)*v>40);
  assert.ok((f[1].x1-f[0].x1)*u+(f[1].y1-f[0].y1)*v>70);
  for(let i=0;i<=100;i++){
    const x=r.x1+(r.x2-r.x1)*i/100,y=r.y1+(r.y2-r.y1)*i/100;
    assert.ok(x<t.x1-2||x>t.x2+2||y<t.y1-2||y>t.y2+2,JSON.stringify(state));
  }
  if(process.env.QA_DIR)await p.screenshot({path:path.join(process.env.QA_DIR,'avoid-'+direction+'.png'),clip:await p.locator('.canvas-svg').boundingBox()});
 };
 for(const dir of ['Right','Left','Up','Down'])await obstacle(dir,false);
 await obstacle('Right',true);
 console.log('Pending review IDs, source privacy, chemical declarations, 4 arrow directions and blocked lane passed');
},{width:1325,height:850,scale:1}).catch(e=>{console.error(e);process.exitCode=1});
