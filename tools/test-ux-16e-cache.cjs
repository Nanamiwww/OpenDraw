// A chemistry sheet with a gap in the centre for the arrow and its label.
// All edits go through the canvas and public controls. Compare every stage
// with a fresh rendering, including actual SVG nodes, not just atom counts.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const probe=require('./browser-local.cjs'),root=path.resolve(__dirname,'..');
const source=JSON.parse(fs.readFileSync(path.join(root,'examples/aspirin.chemdoc'),'utf8'));
function sheet(n) {
  const d={...source,atoms:[],bonds:[]},m=Math.floor(n/2);
  for(let i=0;i<n*n;i++){
    const x=i%n-m,y=Math.floor(i/n)-m;
    if(!x&&!y)continue;
    const j=i*source.nextId;
    for(const a of source.atoms)d.atoms.push({...a,id:j+a.id,x:x*132+a.x,y:y*106+a.y});
    for(const b of source.bonds)d.bonds.push({...b,id:j+b.id,a:b.a+j,b:b.b+j});
  }
  const id=n*n*source.nextId;
  d.arrows=[{id,x1:-36,y1:0,x2:36,y2:0,kind:'arrow',curv:0}];
  d.texts=[{id:id+1,x:0,y:-16,text:'H2O',size:null,align:'center',chem:true,arrowAnchor:{id,side:'above'}}];
  d.nextId=id+2;
  return {name:'Sheet-'+n+'.chemdoc',mimeType:'application/octet-stream',buffer:Buffer.from(JSON.stringify(d))};
}

probe(async({p,frame,waitForStartupRecovery,closeSavedTab})=>{
  await waitForStartupRecovery();p.setDefaultTimeout(20000);
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const open=async file=>{
    await p.waitForFunction(()=>a.tabs.available());const old=await p.evaluate(()=>a.docEpoch);
    const choose=p.waitForEvent('filechooser');await key('Control+o');await(await choose).setFiles(file);
    await p.waitForFunction(v=>a.docEpoch!==v&&a.tabs.available(),old);await frame();
  };
  const save=async svg=>{
    if(svg){await key('Control+e');await p.locator('#export-format').selectOption('svg');await frame();}
    const next=p.waitForEvent('download');
    if(svg)await p.locator('.dialog .dfoot .primary').click();else await key('Control+s');
    const file=await next,b=fs.readFileSync(await file.path());await frame();return b;
  };
  const mouse=p.mouse;
  const at=async kind=>p.evaluate(kind=>{
    const d=a.doc,e=a.editor,r=e.svg.getBoundingClientRect();
    const arrow=[...d.arrows.values()][0],label=[...d.texts.values()][0],box=e.scene.textGeom.get(label.id).box;
    const q=kind==='arrow'?{x:(arrow.x1+arrow.x2)/2,y:(arrow.y1+arrow.y2)/2}:
      kind==='label'?{x:(box.x1+box.x2)/2,y:(box.y1+box.y2)/2}:
      [...d.atoms.values()].filter(a=>a.el==='O').sort((u,v)=>Math.hypot(u.x,u.y)-Math.hypot(v.x,v.y))[0];
    const pt=e.toScreen(q);return [pt.x+r.x,pt.y+r.y];
  },kind);
  const snapshot=async where=>{
    const v=await p.evaluate(async()=>{
      const {buildScene}=await import('./js/render.js'),{itemsToSvg}=await import('./js/svgout.js');
      const {screenInk}=await import('./js/appearance.js');
      const e=a.editor,d=a.doc,fresh=buildScene(d),ref=document.createElementNS('http://www.w3.org/2000/svg','g');
      const dark=a.settings.darkMode===true&&a.settings.whiteCanvas!==true;
      ref.innerHTML=itemsToSvg(fresh.items,dark?screenInk:null);
      const arrow=[...d.arrows.values()][0],label=[...d.texts.values()][0];
      return {same:e.sceneLayer.innerHTML===ref.innerHTML,items:fresh.items.length,atoms:d.atoms.size,
        attr:label.arrowAnchor?.id===arrow.id,arrow:[arrow.x1,arrow.y1],text:[label.x,label.y,label.text],
        zoom:e.zoom,dark,style:d.style.id,dirty:a.dirty,edit:a.history.position(),redo:a.history.canRedo()};
    });
    assert(v.same,where+' differs from full SVG');assert(v.attr,where+' lost anchored label');return v;
  };
  const drag=async (pt,x,y)=>{
    await mouse.move(...pt);await mouse.down();await mouse.move(pt[0]+x,pt[1]+y,{steps:7});await frame();
    await snapshot('in motion');await mouse.up();await frame();
  };
  const toggle=async()=>{
    await key('Control+Shift+p');await p.locator('.cmd-query input').fill('深色模式');
    await key('Enter');await frame();
  };
  const checkHits=async indexed=>{
    const result=await p.evaluate(async()=>{
      const ed=a.editor,{hitCandidates}=await import('./js/hit-index.js');
      hitCandidates(ed);const index=hitCandidates(ed),plain=Object.create(ed);
      // An uncached view of the exact same scene, no mutation of live history.
      Object.defineProperty(plain,'history',{value:{pending:true,hidden:ed.history.hidden}});
      let count=0;
      for(const b of [...ed.doc.bonds.values()].slice(0,160)){
        const [u,v]=ed.bondLine(b);
        for(const t of [0,.23,.5,.88,1]){
          const q={x:u.x+(v.x-u.x)*t,y:u.y+(v.y-u.y)*t};
          const a=ed.hitTest(q),z=plain.hitTest(q);
          if(JSON.stringify(a)!==JSON.stringify(z))throw Error(JSON.stringify({q,a,z}));
          count++;
        }
      }
      return {count,indexed:!!index};
    });
    assert.equal(result.indexed,indexed);return result.count;
  };
  const sheet3=sheet(3);await open(sheet3);assert.equal((await snapshot('small')).atoms,104);
  let hits=await checkHits(false);
  await open(sheet(5));assert.equal((await snapshot('medium')).atoms,312);hits+=await checkHits(true);
  await key('Control+1');await p.locator('#palette button[aria-keyshortcuts=V]').click();
  await drag(await at('oxygen'),9,-12);await snapshot('medium gesture');await key('Control+z');
  assert(!(await snapshot('medium undo')).dirty);
  await open(sheet(9));const start=await snapshot('start');assert.equal(start.atoms,1040);assert(start.items>800);
  hits+=await checkHits(true);
  const svg=await save(true);
  await toggle();const dark=await snapshot('dark');assert(dark.dark);assert.equal(dark.edit,start.edit);
  assert(svg.equals(await save(true)),'paper SVG changed with display theme');
  await key('Control+1');const centre=await at('arrow');
  await mouse.move(...centre);await p.keyboard.down('Control');
  for(let i=0;i<7;i++)await mouse.wheel(0,-135);
  await p.keyboard.up('Control');await frame();
  assert((await snapshot('zoom')).zoom>4);hits+=await checkHits(true);
  await drag(await at('arrow'),36,18);const moved=await snapshot('moved arrow');
  assert.notDeepEqual(moved.arrow,start.arrow);assert.notDeepEqual(moved.text,start.text);
  await key('Control+z');assert.deepEqual((await snapshot('arrow undo')).text,start.text);
  await key('Control+y');assert.deepEqual((await snapshot('arrow redo')).text,moved.text);
  const label=await at('label');await mouse.move(...label);await mouse.dblclick(...label);
  const editor=p.locator('textarea.text-edit');await editor.fill('CH2Cl2');await key('Control+Enter');
  assert.equal((await snapshot('caption')).text[2],'CH2Cl2');
  await key('Control+z');assert.equal((await snapshot('caption undo')).text[2],'H2O');
  await key('Control+y');assert.equal((await snapshot('caption redo')).text[2],'CH2Cl2');
  await key('Escape');await p.locator('#styleSwitch').click();
  await p.locator('.sp-item').filter({hasText:'RSC'}).first().click();
  await p.getByRole('button',{name:'应用到整个文档',exact:true}).click();await frame();
  assert.notEqual((await snapshot('style')).style,start.style);
  await key('Control+z');assert.equal((await snapshot('style undo')).style,start.style);
  await toggle();assert(!(await snapshot('light')).dark);
  await key('Control+1');await drag(await at('oxygen'),-10,8);await snapshot('moved oxygen');
  await key('Control+z');await snapshot('undo oxygen');
  await key('Escape');await key('Control+0');
  const doc=await save(false),final=await save(true);
  await closeSavedTab();await open({name:'Reopened.chemdoc',mimeType:'application/octet-stream',buffer:doc});
  assert.equal((await snapshot('reopened')).text[2],'CH2Cl2');
  assert(final.equals(await save(true)),'different SVG after native reopen');
  // Directly reuse one display object to detect an invalid cache hit even
  // when a caller changes its attributes without replacing the instance.
  const changed=await p.evaluate(async()=>{
    const {drawSvgLayer,itemsToSvg}=await import('./js/svgout.js');
    const g=()=>document.createElementNS('http://www.w3.org/2000/svg','g'),screen=g(),ref=g();
    const glyph={t:'text',textLine:'atom:123',x:2,y:7,s:'O',font:'Arial',size:11,c:'#234567'};
    const items=Array.from({length:801},(_,i)=>({t:'line',x1:i,y1:0,x2:i,y2:17,c:'black',w:1}));
    items.push(glyph);
    let n=0;
    const redraw=(map=null)=>{
      drawSvgLayer(screen,items,map);ref.innerHTML=itemsToSvg(items,map);
      if(screen.innerHTML!==ref.innerHTML)throw Error('stale run '+n);
      n++;
    };
    redraw();redraw();
    for(const patch of [{x:3},{y:4},{size:14},{font:'Times New Roman'},{bold:true},{italic:true},
      {c:'red'},{s:'<Ca>'},{textLength:24},{rotation:17,originX:3,originY:4}]){Object.assign(glyph,patch);redraw();}
    const next={...glyph,s:'2'};items.push(next);redraw();next.textLine='atom:145';redraw();
    next.textLine='condition:1';next.y=15;redraw();redraw(()=> '#111111');redraw();
    return n;
  });
  console.log(hits+' canvas hit comparisons, '+changed+' live SVG cache comparisons, dark paper, styles, linked label, undo and file reopen passed.');
},{root,width:1360,height:840,scale:1,secure:true,
   init:p=>p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}))})
.catch(e=>{console.error(e);process.exitCode=1;});
