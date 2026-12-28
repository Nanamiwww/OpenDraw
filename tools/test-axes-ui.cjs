const assert=require('node:assert/strict'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const shot=async name=>{if(proof)await p.screenshot({path:path.join(proof,'axis-'+name+'.png')});};
  const ok=async()=>{await p.locator('.dialog .dfoot .primary').click();await frame();};
  const prop=()=>p.evaluate(()=>[...a.doc.records.values()].flatMap(r=>r.props));
  const mode=async()=>{
    await p.getByText('结构',{exact:true}).filter({visible:true}).first().click();
    await p.getByText('轴、螺旋与平面手性…',{exact:true}).filter({visible:true}).first().click({timeout:2700});
  };
  for(const [s,field,v,name] of [
    ['O=C(O)c1cccc(Br)c1-c1c(Br)cccc1C(=O)O','OPENDRAW_AXIAL_STEREO','Sa','(Sₐ)-6,6′-二溴[1,1′-联苯]-2,2′-二甲酸'],
    ['Brc1cc2ccc1CCc1ccc(cc1)CC2','OPENDRAW_PLANAR_STEREO','Sp','(Sₚ)-1²-溴-1,4(1,4)-二苯杂环六蕃'],
    ['c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12','OPENDRAW_HELICITY','P','(P)-六螺旋烃'],
    ['CC=C=CC','OPENDRAW_AXIAL_STEREO','Ra','(Rₐ)-戊-2,3-二烯'],
  ]){
    await press('Control+n');await press('Control+i');
    await p.locator('.dialog textarea').fill(s);await ok();await press('Escape');await press('Control+0');
    await mode();
    await p.locator('[data-axis="'+v+'"]').click({timeout:3700});await frame();
    assert.equal(await p.locator('.axis-name').textContent(),name);
    await p.locator('.axis-preview').evaluate(i=>i.decode());await shot(v);assert.deepEqual(await prop(),[]);
    await ok();assert.deepEqual(await prop(),[[field,v]]);await shot(v+'-canvas');
    await press('Control+z');assert.deepEqual(await prop(),[]);
    await press('Control+y');assert.deepEqual(await prop(),[[field,v]]);
    await mode();await p.locator('[data-axis=""]').click();await ok();assert.deepEqual(await prop(),[]);
    await press('Control+z');assert.deepEqual(await prop(),[[field,v]]);
    await press('Control+n');await press('Control+Shift+n');
    await p.locator('.dialog input:not([type=checkbox])').first().fill(name);
    await p.locator('.lookup-preview img').waitFor({timeout:9000});await ok();
    await p.waitForFunction(()=>a.doc.atoms.size>0,null,{timeout:7000});
    assert.deepEqual(await prop(),[[field,v]]);
    await press('Escape');
  }
  console.log('Four advanced stereo targets. Actual menu, preview, apply, clear, undo, redo and reverse lookup passed.');
});
