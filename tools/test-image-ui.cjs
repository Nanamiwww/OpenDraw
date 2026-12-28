const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,frame})=>{
  const open=async()=>{await p.evaluate(()=>a.ui.menuActions().find(it=>it.label==='从图片提取结构…').run());await frame();};
  const result=await p.evaluate(async()=>{
    const {exportScope,makePng,makeSvg}=await import('./js/exporter.js');
    const {embeddedGraph,imageWithGraph}=await import('./js/image-graph.js');
    const {traceBonds}=await import('./js/ink-reader.js');
    const d=new D(),len=d.style.bondLength;
    const ids=Array.from({length:6},(_,i)=>d.addAtom(len*Math.cos(i*Math.PI/3),len*Math.sin(i*Math.PI/3)).id);
    for(let i=0;i<6;i++)d.addBond(ids[i],ids[(i+1)%6],{order:1+i%2});
    const scope=()=>exportScope({doc:d},false);
    const plain=(await makePng(d,scope(),{dpi:300})).png;
    const none=embeddedGraph(plain);
    const enc=new TextEncoder();
    const exceptions=[];
    try{imageWithGraph('png',plain,d,{atoms:new Set(ids.slice(2))});}catch{exceptions.push('partial');}
    d.atoms.get(ids[0]).el='N';d.touch();
    d.addText(0,-len*2,'private figure title');
    const data=(await makePng(d,scope(),{dpi:300})).png;
    const png=imageWithGraph('png',data,d,scope()),svg=enc.encode(imageWithGraph('svg',makeSvg(d,scope()),d,scope()));
    const docs=[png,svg].map(x=>embeddedGraph(x));
    const altered=png.slice();altered[20]^=1;
    try{embeddedGraph(altered);}catch{exceptions.push('changed');}
    const w=390,height=260;
    function sketch(type,stroke,asJpg=false){
      const c=document.createElement('canvas');c.width=w;c.height=height;
      const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,height);
      ctx.lineWidth=stroke;ctx.strokeStyle=ctx.fillStyle='#101010';
      ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();
      const x=type==='clip'?0:48;
      ctx.moveTo(x,120);ctx.lineTo(x+60,86);ctx.lineTo(x+120,120);ctx.lineTo(x+180,86);ctx.lineTo(x+240,120);
      if(type==='branch'){ctx.moveTo(x+120,120);ctx.lineTo(x+120,190);}
      if(type==='text') {ctx.font='34px Arial';ctx.fillText('OH',x+248,131);}
      ctx.stroke();
      let guess;
      try{const r=traceBonds(w,height,ctx.getImageData(0,0,w,height).data);guess=[r.points.length,r.bonds.length];}
      catch(e){guess=e.message;}
      return {guess,picture:c.toDataURL(asJpg?'image/jpeg':'image/png').split(',')[1]};
    }
    return {plain:[...plain],png:[...png],svg:[...svg],altered:[...altered],none,
      docs:docs.map(doc=>[doc.atoms.size,doc.bonds.size,doc.texts.size,[...doc.atoms.values()][0].el]),
      exceptions,zig:sketch('',4,true),widths:[2,3,4,6,9].map(s=>sketch('',s).guess),branch:sketch('branch',4).guess,
      clipped:sketch('clip',4).guess,text:sketch('text',4).guess};
  });
  assert.equal(result.none,null);
  assert.deepEqual(result.exceptions,['partial','changed']);
  assert.deepEqual(result.docs,Array(2).fill([6,6,0,'N']));
  assert.deepEqual(result.widths,Array(5).fill([5,4]));
  assert.deepEqual(result.branch,[6,5]);
  assert.equal(result.clipped,'clipped');assert.equal(typeof result.text,'string');
  const body=p.locator('.ink-pane'),save=p.locator('.dialog .primary'),alert=body.locator('[role=alert]'),confirm=body.locator('input[type=checkbox]');
  const load=async (name,raw,mimeType='image/png')=>{
    await body.locator('input[type=file]').setInputFiles({name,mimeType,buffer:Buffer.from(raw)});
    await p.waitForFunction(()=>document.querySelector('.ink-pane [role=status]').textContent||document.querySelector('.ink-pane [role=alert]').textContent);
  };
  await open();
  await load('changed.png',result.altered);
  assert.match(await alert.innerText(),/无效|更改/);assert(await save.isDisabled());
  await load('untrusted.svg',Buffer.from('<svg onload="window.WRONG=1"/>'),'image/svg+xml');
  assert.match(await alert.innerText(),/SVG/);assert.equal(await p.evaluate(()=>window.WRONG),undefined);
  await load('skeleton.jpg',Buffer.from(result.zig.picture,'base64'),'image/jpeg');
  assert.match(await body.innerText(),/5 个碳原子和 4 条键/);assert(await save.isDisabled());
  await confirm.check();assert(await save.isEnabled());
  await body.locator('select').nth(1).selectOption('2');assert(await save.isDisabled());
  await confirm.check();await save.click();await frame();
  assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,[...a.doc.bonds.values()].reduce((s,b)=>s+b.order,0)]),[5,5]);
  await p.keyboard.press('Control+z');await frame();
  assert.equal(await p.evaluate(()=>a.doc.atoms.size),0);
  await open();await load('ring.png',result.plain);
  assert.match(await body.innerText(),/6 个碳原子和 6 条键/);
  await confirm.check();await save.click();await frame();
  assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,[...a.doc.bonds.values()].filter(b=>b.order===2).length]),[6,3]);
  await p.evaluate(()=>a.ui.showExport());await frame();
  const includeGraph=p.locator('.x-graph-toggle');
  assert.equal(await includeGraph.isChecked(),false);
  await p.locator('#export-format').selectOption('png');await includeGraph.check();
  await p.locator('#export-format').selectOption('svg');
  assert(!await includeGraph.isChecked());
  await includeGraph.check();await p.locator('#export-scope').selectOption('all');
  assert(!await includeGraph.isChecked());
  await p.keyboard.press('Escape');await frame();
  for(const k of ['png','svg']){
    await open();await load('mol.'+k,result[k],k==='svg'?'image/svg+xml':'image/png');
    assert(await confirm.isHidden());assert(await save.isEnabled());
    await save.click();await frame();
  }
  assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,a.doc.texts.size,[...a.doc.atoms.values()].filter(b=>b.el==='N').length]),[18,0,2]);
  console.log('Image: private graph, altered images, no SVG execution, stroke widths, branched, cropped, labelled, JPEG and PNG, bond review, undo.');
}).catch(e=>{console.error(e);process.exitCode=1;});
