const assert=require('node:assert/strict'),probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  await p.evaluate(async()=>{
    io.addMolToDoc(a.doc,io.smilesToMol('CCCO'),{});
    a.editor.setTool(a.selectTool());a.editor.fit();a.ui.refresh();
    const mod=await import('./js/branch-edit.js');
    const bond=[...a.doc.bonds.values()][1];
    window.side=mod.sideOptions(a.doc,bond)[0];
    window.old=a.doc.toJSON().atoms.map(x=>({...x}));
    window.original=JSON.stringify(a.doc.toJSON());
    mod.armBranch(a.editor,side);
  });
  await frame();
  const handle=p.locator('.rot-handle'),pivot=p.locator('.branch-pivot');
  const h=await handle.boundingBox(),o=await pivot.boundingBox();
  const x=h.x+h.width/2,y=h.y+h.height/2,cx=o.x+o.width/2,cy=o.y+o.height/2;
  await p.mouse.move(x,y);await p.mouse.down();
  const angle=Math.PI/6;
  await p.mouse.move(cx+(x-cx)*Math.cos(angle)-(y-cy)*Math.sin(angle),
    cy+(x-cx)*Math.sin(angle)+(y-cy)*Math.cos(angle),{steps:7});
  await p.mouse.up();await frame();
  assert(await p.evaluate(()=>{
    const doc=a.doc,base=doc.atoms.get(side.pivot);
    return old.every(was=>{
      const now=doc.atoms.get(was.id);
      if(!side.atoms.includes(was.id))return now.x===was.x&&now.y===was.y;
      return Math.hypot(now.x-was.x,now.y-was.y)>.2 &&
        Math.abs(Math.hypot(now.x-base.x,now.y-base.y)-Math.hypot(was.x-base.x,was.y-base.y))<1e-5;
    });
  }));
  await p.keyboard.press('Control+z');await frame();
  const [restored,initial]=await p.evaluate(()=>[JSON.parse(JSON.stringify(a.doc.toJSON())),JSON.parse(original)]);
  assert.deepEqual(restored,initial);
  await p.evaluate(()=>{a.editor.selectAll(true);a.editor.svg.focus()});
  await p.keyboard.press('Control+d');await frame();
  await p.evaluate(()=>a.editor.nudge(35,5));await frame();
  for(let i=0;i<4;i++){await p.keyboard.press('Control+d');await frame();}
  const pts=await p.evaluate(()=>a.doc.fragments().map(f=>a.doc.atoms.get(f[0])).map(q=>[q.x,q.y]));
  assert.equal(pts.length,6);
  for(let i=2;i<pts.length;i++)for(const k of [0,1])assert.ok(Math.abs(pts[i][k]-2*pts[i-1][k]+pts[i-2][k])<1e-4,JSON.stringify(pts));
  const before=pts.at(-1)[0];
  await p.keyboard.press('Alt+ArrowRight');await frame();
  const after=await p.evaluate(()=>a.doc.atoms.get(a.doc.fragments().at(-1)[0]).x);
  assert.ok(Math.abs(after-before-.1)<1e-6);
  assert(await p.evaluate(()=>{
    const e=a.editor,b=[...a.doc.bonds.values()][0],q=a.doc.atoms.get(b.a),r=a.doc.atoms.get(b.b);
    e.zoom=.25;
    return e.hitTest({x:(q.x+r.x)/2,y:(q.y+r.y)/2})?.type==='bond'&&e.hitTest(q)?.type==='atom';
  }));
});
