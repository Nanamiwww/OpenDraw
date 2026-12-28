// Imports, commands, pointer gestures and downloads go through the visible
// canvas. Read model state only for identity, history and hit coordinates.
const path=require('node:path'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const menu=async(top,list)=>{
    await p.locator('#menubar button').getByText(top,{exact:true}).click();
    for(const [i,label] of list.entries()){
      const row=p.locator('#popups .mi-label').getByText(label,{exact:true});
      if(i+1===list.length)await row.click();else await row.hover();
    }
    await frame();
  };
  const state=()=>p.evaluate(()=>{
    const {smiles,inchi,stereo}=io.identifiers(a.doc);
    return {smiles,inchi,stereo,doc:a.doc.toJSON(),dirty:a.dirty,version:a.doc.version,chem:a.doc.chemVersion,
      mark:a.history.position(),saved:a.history.savedMark,serial:a.history.serial,
      undo:a.history.undoStack.length,redo:a.history.redoStack.length,pending:!!a.history.pending,
      preview:!!a.editor.preview,drag:!!a.editor.drag,
      selected:Object.fromEntries(Object.entries(a.editor.sel).map(([k,v])=>[k,[...v]]))};
  });
  const at=id=>p.evaluate(id=>{
    const ed=a.editor,r=ed.svg.getBoundingClientRect(),b=a.doc.bonds.get(id);
    const u=a.doc.atoms.get(b.a),v=a.doc.atoms.get(b.b),q=ed.toScreen({x:(u.x+v.x)/2,y:(u.y+v.y)/2});
    return [q.x+r.x,q.y+r.y];
  },id);
  const pick=async id=>{
    await press('Escape');await p.mouse.click(...await at(id));await frame();
    assert.deepEqual((await state()).selected.bonds,[id]);
  };
  const drag=async(x,y,tx,ty)=>{
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(tx,ty,{steps:10});
    await frame();const changed=await p.evaluate(()=>a.history.pending&&a.doc.version!==a.history.pending.version);
    await p.mouse.up();await frame();assert.equal(changed,true);
  };
  async function denied(action){
    const before=await state();
    assert.equal(before.pending,false);
    await action();await frame();
    assert.deepEqual(await state(),before);
    assert.match(await p.locator('#toasts').innerText(),/立体化学/);
  }
  const save=async fmt=>{
    await press('Control+e');await p.locator('.dialog select').first().selectOption(fmt);
    const [file]=await Promise.all([p.waitForEvent('download'),p.locator('.dialog .dfoot .primary').click()]);
    const data=await fs.readFile(await file.path(),'utf8');await frame();
    if(fmt!=='mol')return data;
    // A second export can cross a minute. Compare everything except the
    // ten MMDDYYHHmm digits on the writer line, including its 2D flag.
    const header=/^([^\n]*\n  OpenDraw)\d{10}(2D\r?\n)/;
    assert.match(data,header);
    return data.replace(header,'$1<time>$2');
  };
  async function fit(){await press('Control+a');await press('Control+2');await press('Escape');}
  async function draw(smiles,n){
    await press('Escape');await press('Control+n');await press('Control+i');
    await p.locator('.dialog textarea').fill(smiles);
    await p.locator('.dialog .dfoot .primary').click();
    await probe.until(p,n=>a.doc.atoms.size===n&&!a.history.pending,n);
    await fit();
  }
  const chooser=p.waitForEvent('filechooser');
  await press('Control+o');await (await chooser).setFiles(path.resolve(__dirname,'../examples/perspective-before.chemdoc'));
  await probe.until(p,()=>a.doc.atoms.size===8&&!a.history.pending);
  await fit();
  const original=await state(),mol=await save('mol'),svg=await save('svg');
  assert.equal(original.dirty,false);assert.match(original.smiles,/@@H/);
  await pick(16);
  await denied(()=>menu('结构',['变换与透视','垂直翻转']));
  await press('Escape');
  assert.equal(await save('mol'),mol);assert.equal(await save('svg'),svg);
  await press('Control+a');await press('Control+Shift+v');
  const whole=await state();
  assert.equal(whole.smiles,original.smiles);assert.notEqual(whole.mark,original.mark);
  assert.equal(whole.dirty,true);
  await press('Control+z');assert.equal((await state()).dirty,false);
  await pick(16);assert.equal((await state()).redo,1);
  await denied(()=>press('Control+Shift+v'));
  await press('Control+y');assert.equal((await state()).mark,whole.mark);
  await draw('C/C=C/C',4);
  const end=(await state()).doc.bonds.find(b=>b.order===1).id;
  await pick(end);
  await denied(()=>press('Control+Shift+v'));
  await denied(()=>menu('结构',['变换与透视','顺时针旋转 90°']));
  await denied(async()=>{
    const h=await p.locator('.rot-handle').boundingBox(),[x,y]=await at(end);
    const xx=h.x+h.width/2,yy=h.y+h.height/2;
    await drag(xx,yy,x+(y-yy),y+(xx-x));
  });
  // The ethyl substituent can move parallel to the alkene. Translating
  // it across the double bond must not convert E to Z, including nudges.
  await draw('CC/C=C/C',5);
  const pentene=await state(),ethyl=pentene.doc.bonds.find(b=>b.order===1).id;
  await pick(ethyl);
  await denied(async()=>{
    const [x,y]=await at(ethyl);await p.keyboard.down('Alt');
    try{await drag(x,y,x,y-215);}finally{await p.keyboard.up('Alt');}
  });
  await press('Shift+ArrowUp');const shifted=await state();
  assert.equal(shifted.smiles,pentene.smiles);assert.notEqual(shifted.mark,pentene.mark);
  await denied(()=>press('Shift+ArrowUp'));
  await press('Control+z');assert.deepEqual((await state()).doc,pentene.doc);
  await press('Control+y');assert.deepEqual((await state()).doc,shifted.doc);
  await draw('C[C@H](O)C(=O)O',6);
  const wedge=(await state()).doc.bonds.find(b=>['wedge','hashw'].includes(b.stereo));
  await pick(wedge.id);
  await denied(async()=>{
    await menu('对象',['缩放…']);
    await p.locator('.scale-form input[data-number]').fill('200');
    await p.locator('.dialog .dfoot .primary').click();
  });
  await denied(async()=>{
    const [x,y,dx,dy]=await p.evaluate(()=>{
      const ed=a.editor,bb=ed.selectionView().box,r=ed.svg.getBoundingClientRect();
      const from=ed.toScreen({x:bb.x1,y:bb.y1}),to=ed.toScreen({x:bb.x2,y:bb.y2});
      return [r.x+ed.scaleHandle.x,r.y+ed.scaleHandle.y,(to.x-from.x)*1.4,(to.y-from.y)*1.4];
    });
    await drag(x,y,x+dx,y+dy);
  });
  // An intentional bond-tool edit still changes the chosen centre.
  await press('Escape');const before=await state();
  await press(wedge.stereo==='wedge'?'h':'w');await p.mouse.click(...await at(wedge.id));await frame();
  const changed=await state();
  assert.notEqual(changed.smiles,before.smiles);assert.notEqual(changed.mark,before.mark);
  await press('Control+z');assert.equal((await state()).smiles,before.smiles);
  console.log('Local flip, rotation, scale, both handles, drag, nudge, redo, clean/dirty, intentional wedge edit and MOL/SVG preservation passed.');
},{width:1348,height:854,scale:1,secure:true});
