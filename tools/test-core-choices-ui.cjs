const assert=require('node:assert/strict'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const pick=label=>p.evaluate(label=>{
    const command=a.ui.menuActions().find(e=>e.label===label);
    if(!command||command.disabled)throw Error(label);
    command.run();
  },label);
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const shot=async name=>{if(proof)await p.screenshot({path:path.join(proof,'core-'+name+'.png')});};
  const value=()=>p.evaluate(()=>Object.fromEntries([...a.doc.atoms].map(([i,{x,y}])=>[i,[x,y]])));
  await press('Control+i');await p.locator('.dialog textarea').fill('CCCCN1C(=O)c2ccc3c4c(ccc(c24)C1=O)C(=O)N(CCCC)C3=O');
  await p.locator('.dialog .dfoot .primary').click();await frame();
  await press('Escape');await press('Control+0');
  const core=await p.evaluate(async()=>{
    const d=a.doc,{fittedCore}=await import('./js/cleanup.js');
    const core=fittedCore(d,d.fragments()[0]);
    const side=d.fragments()[0].filter(i=>!core.includes(i));
    a.history.run(()=>{
      for(const atom of d.atoms.values()){
        const {x,y}=atom;
        atom.x=.94*x+.342*y;atom.y=.94*y-.342*x;
      }
      d.atoms.get(side[0]).x+=17;
      d.touchGeometry();
    });
    window.side=side;
    a.editor.clearSelection(false);a.editor.sel.atoms.add(side[0]);a.editor.selectionChanged();return core;
  });
  const was=await value();
  await pick('仅整理选区');await frame();
  const altered=await value();
  assert.equal(Object.keys(was).filter(i=>JSON.stringify(was[i])!==JSON.stringify(altered[i])).length,1);
  await press('Control+z');assert.deepEqual(await value(),was);
  await press('Control+0');await shot('before');await press('Control+Shift+k');await shot('after');
  const adjusted=await value();
  assert.equal(core.length,20);for(const id of core)assert.deepEqual(adjusted[id],was[id]);
  assert.notDeepEqual(adjusted,was);
  await pick('候选布局…');await frame();
  const list=p.locator('.layout-options button');assert((await list.count())>=3);
  await list.nth(1).click();await frame();
  assert.deepEqual(await value(),adjusted);await shot('options');
  await p.locator('.dialog .dfoot .primary').click();await frame();
  assert.notDeepEqual(await value(),adjusted);await press('Control+z');assert.deepEqual(await value(),adjusted);
  console.log('Actual import, local-only cleanup, manual-core retention, candidate previews, apply and undo passed');
});
