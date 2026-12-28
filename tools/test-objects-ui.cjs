// Drawing objects as the user makes them: shapes, brackets, orbitals, symbols,
// links, ring fills, freehand curves, colours, groups, stacking order, scaling,
// own abbreviations and the keys over atoms and bonds. The chemistry must not
// notice any of it.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const pic=async name=>{if(proof)await p.screenshot({path:path.join(proof,name+'.png'),animations:'disabled'});};
  const near=(a,b,t=.6)=>assert(Math.abs(a-b)<=t,`${a} is not ${b}`);
  // drawing coordinates on the screen
  const at=q=>p.evaluate(q=>{const r=a.editor.svg.getBoundingClientRect(),s=a.editor.toScreen(q);return [r.left+s.x,r.top+s.y];},q);
  const click=async(q,o)=>{await p.mouse.click(...await at(q),o);await frame();};
  const drag=async(q,to,{via=[],steps=6,keys=[]}={})=>{
    const start=await at(q);await p.mouse.move(...start);await p.mouse.down();for(const k of keys)await p.keyboard.down(k);
    for(const m of [...via,to])await p.mouse.move(...await at(m),{steps});
    await frame();await p.mouse.up();for(const k of keys)await p.keyboard.up(k);await frame();
  };
  const tool=t=>p.evaluate(t=>{a.editor.setTool(t);a.editor.svg.focus();},t);
  const objects=()=>p.evaluate(()=>[...a.doc.graphics.values()].map(g=>JSON.parse(JSON.stringify(g))));
  const last=async()=>(await objects()).at(-1);
  const smiles=()=>p.evaluate(()=>a.doc.fragments().map(f=>io.identifiers(a.doc,new Set(f)).smiles).sort());
  const fresh=async(smi=[],zoom=2.4)=>{
    await p.evaluate(({smi,zoom})=>{
      a.ui.closeModal();a.tabs.create({doc:new D(),path:'',name:'x'},true);
      a.history.run(()=>{smi.forEach((s,i)=>io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:i*110,y:0}}));a.doc.touch();});
      a.editor.fit();a.editor.setZoom(zoom);a.ui.refresh();a.editor.svg.focus();
    },{smi,zoom});await frame();
  };
  const atom=(el,i=0)=>p.evaluate(([el,i])=>{const x=[...a.doc.atoms.values()].filter(x=>x.el===el&&!x.label)[i];return {id:x.id,x:x.x,y:x.y};},[el,i]);
  const centre=(i=0)=>p.evaluate(async i=>{const {analyze}=await import('./js/chem.js');return analyze(a.doc).rings.list[i].center;},i);
  const field=name=>p.locator('#inspector, .inspector').first().getByLabel(name,{exact:true});
  const menu=async(...names)=>{
    await p.getByRole('button',{name:names[0]==='收起为缩写'?'结构':'对象',exact:true}).click();
    if(names[0]==='收起为缩写')await p.locator('#popups .mi-label').getByText('缩写基团',{exact:true}).hover();
    for(const n of names){const item=p.locator('.menu .mi, .popover .mi, #popups .mi').filter({hasText:new RegExp('^'+n.replace(/[[\]()]/g,'\\$&'))}).last();await item.hover();await item.click();await frame();}
  };

  // ---- shapes: drawn, changed in the panel, resized, turned, undone
  await fresh(['c1ccccc1']);
  const plain=await smiles();
  await tool({kind:'shape',variant:'rect'});
  await drag({x:-60,y:40},{x:20,y:80});
  let g=await last();assert.equal(g.kind,'rect');near(g.w,80);near(g.h,40);near(g.x,-20);near(g.y,60);
  await tool({kind:'select'});
  assert.equal(await p.evaluate(()=>a.editor.sel.graphics.size),1);
  await drag({x:20,y:80},{x:40,y:100});g=await last();near(g.w,100);near(g.h,60);near(g.x,-10);
  const up=await p.evaluate(()=>{const g=[...a.doc.graphics.values()][0];return {x:g.x,y:g.y-g.h/2-24/a.editor.zpx};});
  await drag(up,{x:-10+60,y:70});g=await last();near(Math.abs(g.rot),90,.01);
  await press('Control+z');g=await last();assert(!g.rot);await press('Control+y');g=await last();near(Math.abs(g.rot),90,.01);
  await click({x:-10-30,y:70});assert.equal(await p.evaluate(()=>a.editor.sel.graphics.size),1,'taken by its outline');
  await press('Delete');assert.equal((await objects()).length,0);await press('Control+z');assert.equal((await objects()).length,1);
  await tool({kind:'shape',variant:'circle'});await drag({x:60,y:-40},{x:90,y:-20});g=await last();assert.equal(g.kind,'ellipse');near(g.w,g.h,.01);
  await tool({kind:'shape',variant:'arc'});await drag({x:60,y:20},{x:110,y:20});g=await last();assert.equal(g.kind,'path');assert.equal(g.pts.length,8);
  await tool({kind:'shape',variant:'dashline'});await drag({x:60,y:40},{x:110,y:43});g=await last();assert.equal(g.kind,'line');assert.equal(g.dash,'dash');near(g.y1,g.y2,.01); // level at once
  await tool({kind:'pen',variant:'arrow'});await drag({x:-70,y:-60},{x:-10,y:-60},{via:[{x:-55,y:-75},{x:-40,y:-60},{x:-25,y:-45}]});g=await last();assert.equal(g.kind,'path');assert.equal(g.head,'end');assert(g.pts.length>8);
  assert.deepEqual(await smiles(),plain);
  await pic('objects-shapes');

  // ---- brackets: round a structure with one click, with a subscript
  await fresh(['CC(=O)NCC']);
  const n=await atom('N');
  await tool({kind:'bracket',variant:'square'});await click(n);
  g=await last();assert.equal(g.kind,'bracket');
  const box=await p.evaluate(()=>a.doc.atomBox([...a.doc.atoms.keys()]));
  assert(g.x-g.w/2<box.x1&&g.x+g.w/2>box.x2&&g.y-g.h/2<box.y1&&g.y+g.h/2>box.y2);
  await tool({kind:'select'});
  await field('下标').fill('n');await field('下标').press('Enter');await frame();assert.equal((await last()).sub,'n');
  assert(await p.evaluate(()=>a.editor.currentScene().items.some(i=>i.t==='text'&&i.s==='n')));
  await press('Escape');await press('Control+a');await menu('加括号','过渡态');g=await last();assert.equal(g.sup,'‡');
  assert.equal((await objects()).length,2);

  // ---- rings: filled and with the delocalised circle, undone by a second click
  await fresh(['c1ccc2ccccc2c1']);
  const naphthalene=await smiles(),inside=await centre(0);
  await tool({kind:'ringfill',variant:'fill',color:'#ffe39a'});await click(inside);g=await last();assert.equal(g.kind,'ring');assert.equal(g.fill,'#ffe39a');assert.equal(g.atoms.length,6);
  await tool({kind:'ringfill',variant:'circle'});await click(inside);await click(await centre(1));
  const rings=await objects();assert.equal(rings.length,2);assert(rings.every(r=>r.circle));
  // a click inside selects the fill, one at the corner of its box does not
  await tool({kind:'select'});
  const corner=await p.evaluate(ids=>{const q=ids.map(i=>a.doc.atoms.get(i));return {x:Math.min(...q.map(p=>p.x))+.8,y:Math.min(...q.map(p=>p.y))+.8};},rings[0].atoms);
  const picked=()=>p.evaluate(()=>[a.editor.sel.graphics.size,a.editor.sel.atoms.size+a.editor.sel.bonds.size]);
  await click(inside);assert.deepEqual(await picked(),[1,0]);await click(corner);assert.deepEqual(await picked(),[0,0]);
  // the circle stands for the double bonds: single lines in both rings
  assert(await p.evaluate(()=>{const s=a.editor.currentScene();return [...a.doc.bonds.values()].every(b=>s.bondGeom.get(b.id).items.filter(i=>i.t==='line').length===1);}));
  assert.deepEqual(await smiles(),naphthalene);
  await pic('objects-rings');
  // moved with the structure
  const was=await centre(0);await tool({kind:'select'});await press('Control+a');await press('ArrowRight');await frame();
  const moved=await p.evaluate(()=>{const s=a.editor.currentScene(),g=[...a.doc.graphics.values()].find(x=>x.fill),b=s.graphicGeom.get(g.id).box;return (b.x1+b.x2)/2;});
  near(moved,(await centre(0)).x,.2);assert((await centre(0)).x>was.x);
  await tool({kind:'ringfill',variant:'circle'});await click(await centre(1));assert.equal((await objects()).length,1);

  // ---- electrons belong to the atom; signs and orbitals are drawings
  await fresh(['CCO','CC=C']);
  const o=await atom('O'),before=await smiles();
  await tool({kind:'symbol',variant:'lone-pair'});await click(o);await click(o);
  assert.equal(await p.evaluate(id=>a.doc.atoms.get(id).lp,o.id),2);assert.equal((await objects()).length,0);assert.deepEqual(await smiles(),before);
  await tool({kind:'symbol',variant:'delta-plus'});await click({x:60,y:-30});assert.equal((await last()).type,'delta-plus');
  await tool({kind:'orbital',variant:'p'});const c=await atom('C',3);await drag(c,{x:c.x,y:c.y-30});g=await last();assert.equal(g.type,'p');near(g.rot||0,0,.01);near(g.x,c.x,.01);
  await tool({kind:'select'});await p.getByRole('button',{name:'交换相位'}).click();await frame();assert.equal((await last()).flip,true);
  assert.deepEqual(await smiles(),before);
  await pic('objects-electrons');

  // ---- links from a metal to the middle of a ring follow both
  await fresh(['[cH-]1cccc1','[Fe]']);
  const fe=await atom('Fe'),cp=await centre(0);
  await tool({kind:'link',variant:'solid'});await drag(fe,cp);g=await last();assert.equal(g.kind,'link');assert.deepEqual([g.a.length,g.b.length].sort(),[1,5]);
  const ends=()=>p.evaluate(()=>{const g=[...a.doc.graphics.values()].at(-1),s=a.editor.currentScene().graphicGeom.get(g.id).box;return s.x2-s.x1;});
  const long=await ends();await tool({kind:'select'});await click(fe);await drag(fe,{x:fe.x+30,y:fe.y});assert((await ends())>long+20);
  await p.keyboard.press('Escape');await click(await atom('Fe'));await press('Delete');assert.equal((await objects()).length,0); // nothing left to hold on to

  // ---- colours and highlights
  await fresh(['CCO','c1ccccc1']);
  await press('Control+a');await menu('颜色','红');await menu('高亮','黄');
  assert(await p.evaluate(()=>[...a.doc.atoms.values(),...a.doc.bonds.values()].every(x=>x.color==='#c62828'&&x.hl==='#ffe39a')));
  const svg=await p.evaluate(async()=>{const E=await import('./js/exporter.js');return E.makeSvg(a.doc);});
  assert.match(typeof svg==='string'?svg:svg.svg,/#c62828/);assert.match(typeof svg==='string'?svg:svg.svg,/#ffe39a/);
  await menu('颜色','默认');assert(await p.evaluate(()=>[...a.doc.atoms.values()].every(x=>!x.color)));

  // ---- groups: one click takes all, Alt one
  await press('Control+g');await press('Escape');
  await click(await atom('O'));assert.equal(await p.evaluate(()=>a.editor.selectedAtomIds().size),9);
  await press('Escape');await p.keyboard.down('Alt');await click(await atom('O'));await p.keyboard.up('Alt');assert.equal(await p.evaluate(()=>a.editor.selectedAtomIds().size),1);
  await press('Escape');await click(await atom('O'));await press('Control+Shift+g');await press('Escape');await click(await atom('O'));assert.equal(await p.evaluate(()=>a.editor.selectedAtomIds().size),1);

  // ---- stacking: a filled box goes behind the structure and back
  await fresh(['CCO']);
  await tool({kind:'shape',variant:'rect'});await drag({x:-40,y:-30},{x:40,y:30});
  await p.evaluate(()=>{a.history.run(()=>{[...a.doc.graphics.values()][0].fill='#bfe0ff';a.doc.touch();});});
  const order=()=>p.evaluate(()=>{const it=a.editor.currentScene().items;return it.findIndex(i=>i.fill==='#bfe0ff')<it.findIndex(i=>i.t==='line');});
  await tool({kind:'select'});await press('Control+a');
  await menu('置于底层');const behind=await order();await menu('置于顶层');const front=await order();assert.deepEqual([behind,front],[true,false]);

  // ---- scaling by the dialog and by the corner, text and lines included
  await fresh(['CC(=O)Oc1ccccc1C(=O)O']);
  const bl=()=>p.evaluate(()=>{const b=[...a.doc.bonds.values()][0],A=a.doc.atoms.get(b.a),B=a.doc.atoms.get(b.b);return {length:Math.hypot(A.x-B.x,A.y-B.y),style:a.doc.styleOf(b).bondLength,line:a.doc.styleOf(b).lineWidth};});
  const one=await bl();await press('Control+a');await menu('缩放');
  await p.locator('.dialog input[data-number]').fill('50');await p.locator('.dialog .primary').click();await frame();
  const half=await bl();near(half.length,one.length/2,.02);near(half.style,one.style/2,.02);near(half.line,one.line/2,.02);
  await press('Control+z');near((await bl()).length,one.length,.01);

  // ---- an abbreviation of one's own: made from a substituent, typed, saved with the drawing
  await fresh(['CCOCCOC(=O)c1ccccc1']);
  const whole=await smiles();
  const side=await p.evaluate(()=>{const d=a.doc,C=[...d.atoms.values()].find(x=>x.el==='C'&&d.neighbors(x.id).some(n=>n.atom.el==='O'&&n.bond.order===2)),o=d.neighbors(C.id).find(n=>n.atom.el==='O'&&n.bond.order===1).atom;
    const set=new Set([o.id]),q=[o.id];while(q.length)for(const n of d.neighbors(q.pop()))if(n.atom.id!==C.id&&!set.has(n.atom.id)){set.add(n.atom.id);q.push(n.atom.id);}
    for(const id of set)a.editor.sel.atoms.add(id);for(const b of d.bondsWithin(set))a.editor.sel.bonds.add(b.id);a.editor.selectionChanged();return set.size;});
  assert.equal(side,6);
  await menu('收起为缩写');await p.locator('.dialog input[type=text]').fill('OEgl');await pic('objects-nickname');await p.locator('.dialog .primary').click();await frame();
  assert.equal(await p.evaluate(()=>[...a.doc.atoms.values()].filter(x=>x.label==='OEgl').length),1);assert.deepEqual(await smiles(),whole);
  const saved=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));assert.equal(JSON.parse(saved).version,2);
  // typed on another atom
  await fresh(['CC']);const c1=await atom('C');await p.mouse.move(...await at(c1));await frame();
  await p.evaluate(id=>a.editor.startLabelEdit?.(id),c1.id);
  if(!await p.evaluate(()=>!!a.editor.editing)){await click(c1);await press('Enter');}
  await p.keyboard.type('OEgl');await press('Enter');assert.deepEqual(await smiles(),['CCOCCOC']);
  // without the library the drawing still knows it
  await p.evaluate(()=>localStorage.removeItem('ss.nicknames'));
  assert.deepEqual(await p.evaluate(s=>{const d=D.fromJSON(JSON.parse(s));return d.fragments().map(f=>io.identifiers(d,new Set(f)).smiles);},saved),whole);
  // a name is refused for another group, and replaces one of the library only when confirmed
  const group=async(smi,picked,name)=>{
    await fresh([smi]);
    await p.evaluate(list=>{const ids=[...a.doc.atoms.keys()];for(const i of list)a.editor.sel.atoms.add(ids[i]);a.editor.selectionChanged();},picked);await frame();
    await menu('收起为缩写');await p.locator('.dialog input[type=text]').fill(name);await p.locator('.dialog .primary').click();await frame();
    return p.evaluate(()=>({open:!!a.ui.modal,labels:[...a.doc.atoms.values()].map(x=>x.label).filter(Boolean),own:JSON.parse(localStorage.getItem('ss.nicknames')||'[]').filter(x=>x.name!=='OEgl').map(x=>x.name+' '+x.def.atoms.map(q=>q[0]).sort().join(''))}));
  };
  assert.deepEqual(await group('CC(C)c1ccccc1',[0,1,2],'nPr'),{open:true,labels:[],own:[]});await press('Escape');
  assert.deepEqual(await group('CCc1ccc(F)cc1',[2,3,4,5,6,7,8],'Ar9'),{open:false,labels:['Ar9'],own:['Ar9 CCCCCCF']});
  assert.deepEqual(await group('CCc1ccc(Cl)cc1',[2,3,4,5,6,7,8],'Ar9'),{open:true,labels:[],own:['Ar9 CCCCCCF']});
  await p.locator('.dialog .primary').click();await frame();
  assert.deepEqual(await p.evaluate(()=>[!!a.ui.modal,JSON.parse(localStorage.getItem('ss.nicknames')).find(x=>x.name==='Ar9').def.atoms.map(q=>q[0]).sort().join('')]),[false,'CCCCCCCl']);
  await p.evaluate(()=>localStorage.removeItem('ss.nicknames'));
  // made an element by the atom tool it keeps nothing of the definition
  const own=await p.evaluate(()=>{const q=[...a.doc.atoms.values()].find(x=>x.nick);a.editor.setTool({kind:'atom',el:'N'});return q;});
  await click(own);
  assert.deepEqual(await p.evaluate(()=>[[...a.doc.atoms.values()].filter(x=>x.nick).length,a.doc.toJSON().version]),[0,1]);
  // structures alone keep the format older versions open
  await fresh(['CCO']);assert.equal(await p.evaluate(()=>a.doc.toJSON().version),1);

  // ---- keys over an atom and a bond
  await fresh(['CC']);
  const over=async q=>{await p.mouse.move(...await at({x:q.x+60,y:q.y+60}));await p.mouse.move(...await at(q));await frame();};
  await over(await atom('C'));await press('o');assert.deepEqual(await smiles(),['CO']);
  await over(await atom('C'));await press('1');assert.deepEqual(await smiles(),['CCO']);
  const mid=await p.evaluate(()=>{const b=[...a.doc.bonds.values()].find(b=>a.doc.atoms.get(b.a).el==='C'&&a.doc.atoms.get(b.b).el==='C'),A=a.doc.atoms.get(b.a),B=a.doc.atoms.get(b.b);return {x:(A.x+B.x)/2,y:(A.y+B.y)/2};});
  await over(mid);await press('2');assert.deepEqual(await smiles(),['C=CO']);
  await over(mid);await press('1');await over(mid);await press('w');assert.equal(await p.evaluate(()=>[...a.doc.bonds.values()].filter(b=>b.stereo==='wedge').length),1);
  await over(mid);await press('a');assert.equal(await p.evaluate(()=>a.doc.atoms.size),7); // a benzene ring on the bond
  await fresh(['CC']);await over(await atom('C'));await press('a');assert.deepEqual(await smiles(),['CCc1ccccc1']);
  // a key of one's own
  await p.evaluate(()=>{localStorage.setItem('ss.hotkeys',JSON.stringify({t:'OTBS'}));});
  console.log('Drawing objects: shapes, brackets, rings, electrons, orbitals, links, colours, groups, order, scaling, own abbreviations and hover keys passed; structures unchanged.');
  void fs;
});
