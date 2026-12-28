// node tools/manual-gestures.cjs <empty figure folder>
// Record the real canvas in a clean profile. Only callouts and panel
// separators are annotations. The diagrams contain no localized UI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const out=process.argv[2];
assert(out,'Specify a destination for the generated WebP diagrams');
fs.mkdirSync(out,{recursive:true});
require('./browser-local.cjs')(async({p,frame,context})=>{
 const mouse=p.mouse,kb=p.keyboard,away=()=>mouse.move(2,2);
 const key=async k=>{await kb.press(k);await frame();};
 const r=await p.locator('.canvas-svg').boundingBox(),x=Math.round(r.x+264),y=Math.round(r.y+253);
 const start=async scale=>{
   await p.evaluate(scale=>{a.replaceDoc(new D());a.editor.svg.focus();a.editor.setZoom(scale)},scale);
   await away();await key('b');await mouse.click(x,y);await away();await frame();
   const pair=await p.evaluate(()=>{
     const d=a.doc,e=a.editor,r=e.svg.getBoundingClientRect();
     const pts=[...d.atoms.values()].map(t=>e.toScreen(t));
     const right=[...pts].sort((a,b)=>b.x-a.x).slice(0,2);
     return {x:r.x+(right[0].x+right[1].x)/2,y:r.y+(right[0].y+right[1].y)/2,
       n:pts.length,diff:Math.abs(right[0].x-right[1].x)};
   });
   assert.equal(pair.n,6);assert.ok(pair.diff<.05);
   return pair;
 };
 const snap=async(cx,cy,width,height)=>{
   await frame();const clip={x:Math.round(cx-width/2),y:Math.round(cy-height/2),width,height};
   const bytes=await p.screenshot({clip,animations:'disabled'});
   return 'data:image/png;base64,'+bytes.toString('base64');
 };
 const write=async (id,w,h,images,arrow)=>{
   const fig=await context.newPage(),n=images.length;
   await fig.setViewportSize({width:w*n,height:h});
   try{
     await fig.setContent('<style>body{margin:0;display:flex}section{position:relative}section+section:before{content:"";position:absolute;left:0;top:18px;bottom:18px;width:1px;background:#dae2ea}img{display:block}span{position:absolute;top:12px;left:14px;width:22px;text-align:center;color:#fff;background:#b84016;border-radius:50%;font:700 14px/22px Arial}svg{position:absolute;overflow:visible}</style>'+
       images.map((image,i)=>'<section><img width="'+w+'" height="'+h+'" src="'+image+'"><span>'+(i+1)+'</span>'+
         (i===0&&arrow?'<svg style="top:'+arrow.y+'px;left:'+arrow.x+'px" width="62" height="14" viewBox="0 0 62 14"><path d="M4 7H58m-7-7 7 7-7 7" fill="none" stroke="#b84016" stroke-width="2.6" stroke-linejoin="round"/><circle cx="4" cy="7" r="5" fill="#b84016" stroke="white" stroke-width="1.6"/></svg>':'')+'</section>').join(''));
     await fig.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode()))});
     const raw=await fig.screenshot(),webp=await sharp(raw).webp({lossless:true,effort:6}).toBuffer();
     const pixels=buf=>sharp(buf).removeAlpha().raw().toBuffer();
     assert.ok((await pixels(raw)).equals(await pixels(webp)));
     fs.writeFileSync(path.join(out,id+'.webp'),webp,{flag:'wx'});console.log(id,webp.length);
   }finally{await fig.close()}
 };
 const q=await start(2.6),fuse=()=>snap(q.x,q.y,286,168);
 const origin=await fuse();
 await mouse.move(q.x,q.y);await mouse.down();await mouse.move(q.x+72,q.y,{steps:9});
 const midway=await fuse();
 assert.equal(await p.evaluate(()=>a.doc.atoms.size),6);
 await mouse.up();await away();await key('v');
 const done=await fuse();
 assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,a.doc.bonds.size,io.identifiers(a.doc).smiles]),[10,11,'c1ccc2ccccc2c1']);
 await write('drag-ring',286,168,[origin,midway,done],{x:139,y:77});
 const b=await start(1.85);await key('v');await mouse.dblclick(b.x,b.y);await frame();
 assert.equal(await p.evaluate(()=>a.editor.sel.atoms.size),6);
 const copy=async n=>snap(b.x-26+(n-1)*52.5,b.y-10,420,172);
 await kb.down('Control');await kb.down('Shift');await mouse.move(b.x,b.y);await mouse.down();await mouse.move(b.x+105,b.y+13,{steps:9});await mouse.up();await kb.up('Shift');await kb.up('Control');await away();
 const first=await copy(2);await key('Control+d');const second=await copy(3);
 const loc=await p.evaluate(()=>a.doc.fragments().map(f=>a.doc.atomBox(f)).sort((a,b)=>a.x1-b.x1));
 assert.equal(loc.length,3);assert.ok(Math.abs(loc[0].x1+loc[2].x1-2*loc[1].x1)<1e-6);
 assert.ok(loc.every(t=>Math.abs(t.y1-loc[0].y1)<1e-6));
 await write('drag-copy',420,172,[first,second]);
 await key('Control+n');
 const choose=p.waitForEvent('filechooser');await kb.press('Control+o');
 await(await choose).setFiles(path.resolve(__dirname,'../examples/aspirin.chemdoc'));
 await p.waitForFunction(()=>a.doc.atoms.size===13);await key('v');await away();
 await p.evaluate(()=>{a.editor.setZoom(2.15);});
 await frame();
 const info=()=>p.evaluate(()=>{
   const d=a.doc,e=a.editor,r=e.svg.getBoundingClientRect();
   const toClient=({x,y})=>[x+r.x,y+r.y],at=q=>toClient(e.toScreen(q));
   const box=e.selectionBox(),m=d.bonds.values().next().value;
   const j=d.atoms.get(m.a),k=d.atoms.get(m.b);
   return {end:at(d.atoms.get(2)),bond:at({x:(j.x+k.x)/2,y:(j.y+k.y)/2}),
     center:box&&at({x:(box.x1+box.x2)/2,y:(box.y1+box.y2)/2}),handle:e.rotHandle&&toClient(e.rotHandle),
     fixed:e.customPivot?.atom,angle:e.preview?.label?.text};
 });
 await mouse.dblclick(...(await info()).bond);await away();await frame();
 const from=await info();
 const turnPic=(shift=-18)=>snap(from.end[0]+shift,from.end[1]-65,320,326);
 await kb.down('Alt');await mouse.move(...from.center);await frame();
 const a1=await turnPic();
 await mouse.down();await mouse.move(...from.end,{steps:10});await mouse.up();
 await kb.up('Alt');await away();await frame();
 const fixed=await info();assert.equal(fixed.fixed,2);
 const a2=await turnPic();
 const [px,py]=fixed.end,[rx,ry]=fixed.handle,co=.5,si=Math.sqrt(3)/2;
 await mouse.move(rx,ry);await mouse.down();
 await mouse.move(px+co*(rx-px)-si*(ry-py),py+si*(rx-px)+co*(ry-py),{steps:12});await frame();
 assert.equal((await info()).angle,'60°');
 const a3=await turnPic(77);await mouse.up();await frame();assert.deepEqual((await info()).end,from.end);
 await write('drag-turn',320,326,[a1,a2,a3]);
},{width:1490,height:900,scale:2}).catch(e=>{console.error(e);process.exitCode=1});
