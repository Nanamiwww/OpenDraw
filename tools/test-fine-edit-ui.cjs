const assert=require('node:assert/strict'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const command=async label=>{
    await p.evaluate(label=>{
      const cmd=a.ui.menuDefs().find(m=>m.label==='对象').items.find(o=>o.label==='精细编辑').sub.find(x=>x.label===label);
      if(!cmd||cmd.disabled)throw Error(label);
      cmd.run();
    },label);await frame();
  };
  const shot=async k=>{if(proof)await p.screenshot({path:path.join(proof,'fine-'+k+'.png')});};
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const snap=async()=>p.evaluate(()=>[...a.doc.atoms.values()].map(t=>[t.id,t.x,t.y]));
  const setup=async()=>{await p.evaluate(()=>{a.editor.clearSelection(false);a.editor.setTool(a.selectTool());a.editor.selectionChanged();});await frame();};
  const at=(i,j)=>p.evaluate(([i,j])=>{
    const ed=a.editor,d=a.doc,r=ed.svg.getBoundingClientRect(),q=k=>[...d.atoms.values()][k-1];
    const u=q(i),v=q(j||i),s=ed.toScreen({x:(u.x+v.x)/2,y:(u.y+v.y)/2});
    return {x:s.x+r.x,y:s.y+r.y};
  },[i,j]);
  const click=async(...args)=>{const t=await at(...args);await p.mouse.click(t.x,t.y);await frame();};
  const primary=p.locator('.dialog .dfoot .primary');
  const check=async()=>{
    await frame();
    const msg=await p.evaluate(()=>{
      const ed=a.editor,label=ed.preview?.label,box=ed.svg.getBoundingClientRect();
      const t=[...ed.svg.querySelectorAll('text')].find(t=>t.textContent===label?.text),r=t?.getBoundingClientRect();
      const ins=document.getElementById('inspectorFloat').getBoundingClientRect();
      const free=r&&(r.right<=ins.left||r.left>=ins.right||r.top>=ins.bottom||r.bottom<=ins.top);
      const atom=ed.drag?.kind==='moveAtom'?a.doc.atoms.get(ed.drag.id):null;
      const other=atom&&a.doc.neighbors(atom.id)[0].atom;
      const deg=atom?(360-Math.atan2(atom.y-other.y,atom.x-other.x)*180/Math.PI)%360:null;
      return [label?.text,!!free&&r.left>=box.left&&r.top>=box.top&&r.right<=box.right&&r.bottom<=box.bottom,ed.drag?.kind,deg];
    });
    const m=/^\d+\.\d pt\s+(\d{1,3}(?:\.\d)?)°$/.exec(msg[0]||'');
    assert(m&&+m[1]<360,JSON.stringify(msg));assert.equal(msg[1],true);
    if(msg[3]!=null)assert(Math.abs((+m[1]-msg[3]+540)%360-180)<.05001,JSON.stringify(msg));
    else assert.equal(+m[1]%15,0);
  };
  await press('Control+i');await p.locator('.dialog textarea').fill('Cc1ccc(F)c(O)c1');await primary.click();
  await press('Escape');await press('Control+0');await setup();
  const original=await snap();await click(1);await command('调整碳链…');
  const field=p.locator('.fine-edit input');
  await field.fill('201');assert(await primary.isDisabled());
  await field.fill('8');await shot('size');
  assert.deepEqual(await snap(),original);await primary.click();await frame();
  assert.equal((await snap()).length,16);await press('Control+z');assert.deepEqual(await snap(),original);
  await setup();await click(2);await command('绕原子变换…');await field.fill('43');
  await primary.click();await frame();const change=await snap();
  assert.notDeepEqual(change,original);assert.deepEqual(change[1],original[1]);
  await press('Control+z');await setup();
  await click(1,2);await p.keyboard.down('Shift');await click(5,6);await p.keyboard.up('Shift');
  await command('交换取代基…');await shot('swap');await primary.click();await frame();
  assert(Math.abs((await snap())[0][1]-original[5][1])<1e-4);await press('Control+z');await setup();
  const r=await p.evaluate(()=>a.editor.svg.getBoundingClientRect().toJSON());
  const t=await at(1);await p.mouse.move(t.x,t.y);await p.mouse.down();
  await p.mouse.move(r.right-8,r.top+10,{steps:9});await check();await shot('drag');await p.mouse.up();await frame();
  assert(!await p.evaluate(()=>a.editor.preview?.label));await press('Control+z');
  assert.deepEqual(await snap(),original);await setup();
  await press('1');await p.mouse.move(r.left+114,r.top+82);await p.mouse.down();
  await p.mouse.move(r.left+26,r.top+112,{steps:7});await check();await shot('bond');await p.mouse.up();await frame();
  assert(!await p.evaluate(()=>a.editor.preview?.label));assert.equal((await snap()).length,11);
  console.log('Canvas mouse selection, chain preview, pivot turn, two-bond swap, free drag, edge measurements and undo passed');
});
