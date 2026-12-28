'use strict';
// Draw benzene, duplicate as product and edit the product to phenol with
// the other alternating representation. Read the graph to aim the pointer.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),out=process.env.QA_DIR,test=require('./browser-local.cjs');
if(out)fs.mkdirSync(out,{recursive:true});
test(async({p,frame})=>{
  const key=async k=>{await p.keyboard.press(k);await frame()};
  const mouse=p.mouse,r=await p.locator('.canvas-svg').boundingBox();
  const point=t=>p.evaluate(t=>{const e=a.editor,q=e.toScreen(t),r=e.svg.getBoundingClientRect();return [q.x+r.x,q.y+r.y]},t);
  const hover=async t=>{await mouse.move(...await point(t));await frame()};
  const fit=async()=>{await mouse.move(r.x+13,r.y+13);await key('Escape');await key('Control+0');await frame()};
  const read=()=>p.evaluate(()=>{const d=a.doc;return JSON.parse(JSON.stringify({
    doc:d.toJSON(),atoms:[...d.atoms.values()],bonds:[...d.bonds.values()],arrows:[...d.arrows.values()],
    smiles:d.fragments().map(f=>io.identifiers(d,f).smiles),history:a.history.position()}))});
  const screen=async n=>out&&p.screenshot({path:path.join(out,n+'.png'),animations:'disabled'});
  const save=async(n,fmt='')=>{
    if(fmt){await key('Control+e');await p.locator('#export-format').selectOption(fmt);await frame()}
    const wait=p.waitForEvent('download');
    if(fmt)await p.locator('.dialog .dfoot .primary').click();else await key('Control+s');
    const file=await wait,buf=fs.readFileSync(await file.path());if(out)fs.writeFileSync(path.join(out,n),buf);await frame();
    return {name:n,mimeType:'application/octet-stream',buffer:buf};
  };
  try {
  await p.getByRole('button',{name:'开始绘制',exact:true}).click();
  await key('b');await mouse.click(r.x+190,r.y+300);await mouse.move(r.x+20,r.y+20);await key('v');
  await key('Control+a');await key('Control+ArrowRight');await fit();
  const both=await read();assert.deepEqual(both.smiles,['c1ccccc1','c1ccccc1']);
  const product=both.atoms.slice(6),atom=id=>product.find(x=>x.id===id),edges=both.bonds.filter(b=>atom(b.a));
  for(const b of edges.sort((b,c)=>c.order-b.order)){
    const l=atom(b.a),u=atom(b.b);
    await hover({x:(l.x+u.x)/2,y:(l.y+u.y)/2});await key(String(3-b.order));
  }
  await hover(product.slice().sort((p,q)=>p.y-q.y)[0]);await key('1');await hover((await read()).atoms.at(-1));await key('o');await fit();
  const before=await read();assert.deepEqual(before.smiles,['c1ccccc1','Oc1ccccc1']);
  await screen('input');if(out)await save('input.chemdoc');
  await key('Control+Shift+x');
  const dlg=p.locator('.dialog:has(.reaction-arrange)');await dlg.waitFor();
  const w=dlg.getByLabel('对齐相同环系'),matched=(await w.count())===1&&await w.isChecked();
  await screen('dialog');await dlg.getByRole('button',{name:'应用排版'}).click();await frame();await fit();
  const done=await read();
  const offsets=[0,6].map(start=>done.atoms.slice(start,start+6).reduce((y,a)=>y+a.y/6,0)-done.arrows[0].y1);
  assert.deepEqual(done.smiles,before.smiles);assert.deepEqual(done.bonds,before.bonds);
  assert.notDeepEqual(done.doc,before.doc);
  await screen('aligned');
  await key('Control+z');assert.deepEqual((await read()).doc,before.doc);
  await key('Control+y');assert.deepEqual((await read()).doc,done.doc);
  const doc=await save('phenol.chemdoc'),svg=await save('phenol.svg','svg');
  await key('Control+n');await test.until(p,()=>a.tabs.available()&&a.doc.atoms.size===0);
  const chooser=p.waitForEvent('filechooser');await key('Control+o');
  await(await chooser).setFiles(doc);await test.until(p,()=>a.doc.atoms.size===13);await frame();
  const reopened=await read();assert.deepEqual(reopened.smiles,before.smiles);
  assert.deepEqual((await save('reopened.svg','svg')).buffer,svg.buffer);
  const record={matched,offsets,smiles:done.smiles,unchangedBonds:true,undo:true,redo:true,svgIdentical:true};
  console.log(record);
  if(out)fs.writeFileSync(path.join(out,'receipt.json'),JSON.stringify(record,null,2));
  assert(matched);assert(offsets.every(x=>Math.abs(x)<1e-6));
  } catch(e){await screen('error');throw e}
},{root}).catch(e=>{console.error(e);process.exitCode=1});
