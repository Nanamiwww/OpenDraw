// Offline browser. Draw, tilt, save, reopen, and export through the user controls.
const assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');

probe(async({p,frame,initialize,closeSavedTab})=>{
  p.setDefaultTimeout(15000);
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const canvas=await p.locator('.canvas-svg').boundingBox(),mouse=p.mouse;
  const point=(cx,x,y,k=2.5)=>[Math.round(canvas.x+canvas.width*cx+k*x),Math.round(canvas.y+canvas.height*.4+k*y)];
  const clear=async()=>{await mouse.move(canvas.x+14,canvas.y+14);await frame();};
  const ready=async()=>{
    await p.waitForFunction(()=>a.tabs.available()&&!a.tabs.active.pendingFileSave&&!a.ui.modal);await frame();
  };
  const drag=async(from,to,free=false)=>{
    await mouse.move(...from);await frame();await mouse.down();
    if(free){await p.keyboard.down('Shift');await p.keyboard.down('Alt');}
    await mouse.move(...to,{steps:6});await frame();await mouse.up();
    if(free){await p.keyboard.up('Shift');await p.keyboard.up('Alt');}
    await frame();
  };
  const bond=async(s,t,kind='单键')=>{
    await p.locator('#palette .tool[aria-label="'+kind+'"]').click();await drag(s,t,true);
  };
  const snapshot=()=>p.evaluate(()=>({
    model:a.doc.toJSON(),lines:document.querySelectorAll('.layer-scene line').length,
    ids:a.doc.fragments().map(ids=>{const r=io.identifiers(a.doc,ids);return [r.smiles,r.inchi];}),
  }));
  const download=async fmt=>{
    await ready();
    if(fmt){await key('Control+e');await p.locator('#export-format').selectOption(fmt);}
    const waiting=p.waitForEvent('download');
    if(fmt)await p.locator('.dialog .dfoot .primary').click();else await key('Control+Shift+s');
    const data=[];
    for await(const chunk of await (await waiting).createReadStream())data.push(chunk);
    await ready();return Buffer.concat(data);
  };
  const roundTrip=async()=>{
    await clear();await key('Escape');
    const old=await snapshot(),file=await download(),vector=await download('svg');
    await closeSavedTab();await initialize();
    const picker=p.waitForEvent('filechooser');await key('Control+o');
    await (await picker).setFiles({name:'figure.chemdoc',mimeType:'application/json',buffer:file});
    await p.waitForFunction(()=>a.doc.atoms.size>0);await ready();
    assert.deepEqual(await snapshot(),old);
    assert(vector.equals(await download('svg')));
    return vector.toString('utf8');
  };
  const compare=async svg=>{
    const result=await p.evaluate(async source=>{
      const vector=new DOMParser().parseFromString(source,'image/svg+xml').documentElement;
      const attrs=(root,tag,keys)=>[...root.querySelectorAll(tag)].map(el=>keys.map(k=>el.getAttribute(k)));
      const screen=document.querySelector('.layer-scene');
      const keys=['x1','y1','x2','y2','stroke-width','stroke-linecap'];
      const render=async text=>{
        const img=new Image();
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(text);await img.decode();
        const canvas=document.createElement('canvas');
        canvas.width=img.width*3;canvas.height=img.height*3;
        const c=canvas.getContext('2d');c.drawImage(img,0,0,canvas.width,canvas.height);
        return c.getImageData(0,0,canvas.width,canvas.height).data;
      };
      const pixels=await render(source),flat=await render(source.replace(/<\/?g>/g,''));
      return {paper:attrs(vector,'line',keys),screen:attrs(screen,'line',keys),
        same:pixels.length===flat.length&&pixels.every((v,i)=>v===flat[i])&&pixels.some(v=>v!==0),
        groups:vector.querySelectorAll('g').length,
        private:vector.querySelectorAll('[id],[data-ref],[href]').length};
    },svg);
    assert.deepEqual(result.paper,result.screen);assert(result.same);assert(!result.private);
    return result.groups;
  };

  // A single folded ring. The opening must not appear/disappear when a
  // second molecule is added. The right double bond stays in front.
  const shape=[[-32,-13],[-13,-13],[13,13],[32,13],[43,0],[32,-13],[13,-13],[-13,13],[-32,13],[-43,0]];
  for(const [j,cx]of [.28,.65].entries()){
    const points=shape.map(([x,y])=>point(cx,x,y));
    for(let i=0;i<points.length;i++)await bond(points[i],points[(i+1)%points.length],j&&i===1?'双键':'单键');
    await mouse.move(...points[9]);await frame();await key('o');await clear();
    const s=await snapshot();
    assert.equal(s.model.bonds.length,10*(j+1));
    assert.equal(s.lines,j?23:11);
  }
  await key('a');await drag(point(.465,-17,0),point(.465,17,0));
  await clear();await key('t');await mouse.click(...point(.44,-12,24));
  await p.locator('.caption-editor textarea').fill('Φ_{PL}   τ_{av}\nH2O   AgNO3   SO4^{2−}');
  await key('Control+Enter');await clear();await key('v');
  const vector=await roundTrip();assert.equal(await compare(vector),5);
  const distance=await p.evaluate(()=>{
    const [phi,pl]=[...document.querySelectorAll('.layer-scene tspan')].filter(e=>['Φ','PL'].includes(e.textContent));
    return (+pl.getAttribute('x'))-(+phi.getAttribute('x'))-phi.getComputedTextLength();
  });
  assert(Math.abs(distance)<.06);
  await key('Control+a');await key('Control+2');
  const before=await snapshot(),handle=await p.locator('.tilt-handle circle').boundingBox();
  const x=handle.x+handle.width/2,y=handle.y+handle.height/2;
  await mouse.move(x,y);await mouse.down();await mouse.move(x+35,y+60,{steps:8});await frame();
  assert.equal(await p.locator('.tilt-readout').count(),1);await mouse.up();await frame();
  const after=await snapshot();
  assert.deepEqual(after.ids,before.ids);assert.deepEqual(after.model.bonds,before.model.bonds);
  assert.notDeepEqual(after.model.atoms,before.model.atoms);
  await key('Control+z');assert.deepEqual(await snapshot(),before);
  await key('Control+y');assert.deepEqual(await snapshot(),after);
  const tilted=await roundTrip();assert.notEqual(tilted,vector);await compare(tilted);

  // Edit a protected amine at both ends of the visible word at 1600%.
  await closeSavedTab();await initialize();
  const chain=[[0,0],[-18,0],[-31,-12],[-24,-28],[-5,-31],[14,-29],[27.2,-15],[27.2,15],[12,24]].map(([x,y])=>point(.45,x,y));
  for(let i=1;i<chain.length;i++)await bond(chain[i-1],chain[i]);
  await mouse.move(...chain[0]);await frame();await key('F2');const input=p.locator('input.label-edit');
  await input.fill('NHBoc');await key('Enter');await clear();await key('v');await key('Control+0');
  const locate=()=>p.evaluate(()=>{
    const ed=a.editor,atom=[...a.doc.atoms.values()].find(v=>v.label==='NHBoc');
    const l=ed.scene.labels.get(atom.id),box=l.box,r=document.querySelector('.canvas-svg').getBoundingClientRect();
    const pos=(x,y)=>{const pt=ed.toScreen({x,y});return [r.left+pt.x,r.top+pt.y];};
    const text=[...document.querySelectorAll('.layer-scene tspan')].find(t=>t.textContent==='NHBoc');
    const letter=i=>{const ext=text.getExtentOfChar(i);return pos(ext.x+ext.width/2,atom.y);};
    return {id:atom.id,fit:!!l.unfitted,
      mid:letter(2),first:letter(0),last:letter(4),
      a:pos(box.x1-2,box.y1-3),b:pos(box.x2+.8,box.y2+3)};
  });
  const tip=await locate();assert(tip.fit);await mouse.move(...tip.mid);await p.keyboard.down('Control');
  await mouse.wheel(0,-3100);await p.keyboard.up('Control');await p.waitForFunction(()=>a.editor.zoom===16);await frame();
  const high=await locate(),original=await snapshot();
  for(const at of [high.first,high.last,null]){
    if(at)await mouse.click(...at);else await drag(high.a,high.b);
    await frame();assert.deepEqual(await p.evaluate(()=>[...a.editor.sel.atoms]),[tip.id]);await key('Escape');
  }
  await mouse.move(...high.last);await frame();await key('F2');assert.equal(await input.inputValue(),'NHBoc');
  await input.fill('CO2Et');await key('Enter');
  const changed=await snapshot();assert.notDeepEqual(changed.ids,original.ids);
  await key('Control+z');assert.deepEqual(await snapshot(),original);
  await key('Control+y');assert.deepEqual(await snapshot(),changed);await key('Control+z');
  await compare(await roundTrip());
  // In the template's normal projection the shorter stubs sit inside
  // the neighbouring atom pick circles. Point edits must leave the
  // endpoint, its other bonds, and the foreground bond alone.
  await closeSavedTab();await initialize();
  await p.locator('#palette .tool[aria-label="结构模板库"]').first().click();
  await p.locator('.tp-search').fill('金刚烷');
  await p.locator('.tp-pick[aria-label="金刚烷"]').first().click();await frame();
  await mouse.move(520,387);await frame();await mouse.click(520,387);await frame();
  await key('Escape');await key('v');await clear();
  const cage=await snapshot();
  assert.equal(cage.model.atoms.length,10);assert.equal(cage.model.bonds.length,12);
  const stubs=await p.evaluate(()=>{
    const e=a.editor,box=e.svg.getBoundingClientRect();
    const split=[...e.scene.bondGeom].filter(([,g])=>g.items.length===2);
    return split.map(([id,g])=>({id,mid:g.items.map(s=>{
      const m=e.toScreen({x:(s.x1+s.x2)/2,y:(s.y1+s.y2)/2});
      return [m.x+box.left,m.y+box.top];
    })}));
  });
  assert.equal(stubs.length,1);
  const erased=async(before,id)=>{
    const now=(await snapshot()).model;
    assert.deepEqual(now.atoms,before.model.atoms);
    assert.deepEqual(now.bonds,before.model.bonds.filter(b=>b.id!==id));
    await key('Control+z');assert.deepEqual(await snapshot(),before);
  };
  for(const mid of stubs[0].mid){
    await key('v');await mouse.click(...mid);await frame();
    assert.deepEqual(await p.evaluate(()=>[...a.editor.sel.bonds]),[stubs[0].id]);await key('Escape');
    await key('e');await mouse.move(...mid);await mouse.down();
    await mouse.move(mid[0]+4,mid[1]+1,{steps:3});await mouse.up();await frame();
    await erased(cage,stubs[0].id);
  }
  await key('v');await roundTrip();

  // Import a cage whose rear strokes precede both overpasses in the file.
  // A point on the front line is *also* on the invisible rear bond axis.
  await closeSavedTab();await initialize();
  const cube=await p.evaluate(async()=>{
    const d=new D(),L=d.style.bondLength;
    for(const [dx,dy]of [[0,0],[.45,-.45]])for(const [x,y]of [[0,0],[1,0],[1,1],[0,1]])d.addAtom((x+dx)*L,(y+dy)*L);
    for(let i=0;i<4;i++){
      d.addBond(1+i,1+(i+1)%4);
      d.addBond(5+i,5+(i+1)%4);
      d.addBond(1+i,5+i);
    }
    return (await import('./js/native-file.js')).nativeText(d,D.fromJSON);
  });
  const picker=p.waitForEvent('filechooser');await key('Control+o');
  await(await picker).setFiles({name:'cube.chemdoc',mimeType:'application/json',buffer:Buffer.from(cube)});
  await p.waitForFunction(()=>a.doc.bonds.size===12);await ready();await key('Escape');await key('v');await key('Control+0');
  const orig=await snapshot();
  const targets=()=>p.evaluate(()=>{
    const e=a.editor,L=a.doc.style.bondLength,r=e.svg.getBoundingClientRect();
    const first=[...a.doc.atoms.values()][0];
    return [[.45,0,8,5],[1,.55,7,8]].map(([x,y,i,j])=>{
      const w=e.toScreen({x:first.x+x*L,y:first.y+y*L});
      const bond=[...a.doc.bonds.values()].find(b=>b.a===i&&b.b===j);
      return [r.x+w.x,r.y+w.y,bond.id];
    });
  });
  for(const times of [0,5]){
    for(let i=0;i<times;i++)await key('Control+=');
    const [[x,y,front],[u,v,other]]=await targets();
    for(const [cx,cy,id]of [[x+1,y,front],[x-1,y,front],[u,v+1,other],[u,v-1,other]]){
      await mouse.click(cx,cy);await frame();
      assert.deepEqual(await p.evaluate(()=>[...a.editor.sel.bonds]),[id]);await key('Escape');
    }
    await mouse.move(x+1,y);await frame();
    assert.equal(await p.evaluate(()=>a.editor.hover.id),front);
    await key('2');
    const changed=await snapshot();
    assert.deepEqual(changed.model.bonds.filter(b=>b.order===2).map(b=>b.id),[front]);
    await key('Control+z');assert.deepEqual(await snapshot(),orig);
    await key('Control+y');assert.deepEqual(await snapshot(),changed);await key('Control+z');
    await key('w');await mouse.click(x+1,y);await frame();
    assert.deepEqual((await snapshot()).model.bonds.filter(b=>b.stereo==='wedge').map(b=>b.id),[front]);
    await key('Control+z');assert.deepEqual(await snapshot(),orig);
    await key('e');await mouse.move(x,y-3);await mouse.down();
    await mouse.move(x,y+5,{steps:8});await mouse.up();await frame();await erased(orig,front);
    await key('v');await clear();
  }
  await roundTrip();
  console.log('Crossings: foreground, rear stubs, eraser sweep, bond order and wedge edits preserved after undo and file round trip.');

  // Tilt the same cage with its handle, then erase across the visible
  // intersection. A denser sequence of pointer events must not pick up
  // the next bond exposed by the first two deletions.
  await key('v');await key('Control+0');await key('Control+a');
  const knob=await p.locator('.tilt-handle').boundingBox();
  const pos=[knob.x+knob.width/2,knob.y+knob.height/2];
  await drag(pos,[pos[0]+61,pos[1]-32]);
  await clear();await key('Escape');await key('Control+0');
  for(let i=0;i<3;i++)await key('Control+-');
  const tiltOrig=await snapshot();
  const sweep=await p.evaluate(()=>{
    const e=a.editor,r=e.svg.getBoundingClientRect(),g=e.scene.bondGeom;
    const xy=(x,y)=>{const s=e.toScreen({x,y});return [s.x+r.left,s.y+r.top];};
    const id=(i,j)=>[...a.doc.bonds.values()].find(b=>b.a===i&&b.b===j).id;
    const front=id(1,2),rear=id(8,5),third=id(1,5),f=g.get(front).main,b=g.get(rear).main;
    const dx=b.q.x-b.p.x,dy=b.q.y-b.p.y,s=f.q.x-f.p.x,t=f.q.y-f.p.y;
    const k=((f.p.x-b.p.x)*t-(f.p.y-b.p.y)*s)/(dx*t-dy*s);
    const mid=l=>xy((l.x1+l.x2)/2,(l.y1+l.y2)/2);
    return {front,rear,third,start:xy(b.p.x+k*dx,b.p.y+k*dy),
      stop:mid(g.get(rear).items[1]),next:mid(g.get(third).items[0])};
  });
  await mouse.move(...sweep.start);await frame();await key('e');
  assert.equal(await p.evaluate(()=>a.editor.hover.id),sweep.front);
  for(const steps of [1,6,24])for(const mode of ['stop','through','cancel']){
    await mouse.move(...sweep.start);await mouse.down();
    await mouse.move(...sweep.stop,{steps});
    if(mode==='through')await mouse.move(...sweep.next,{steps:6});
    if(mode==='cancel')await key('Escape');
    await mouse.up();await frame();
    if(mode!=='cancel'){
      const cut=await snapshot(),removed=[sweep.front,sweep.rear];
      if(mode==='through')removed.push(sweep.third);
      assert.deepEqual(cut.model.bonds,tiltOrig.model.bonds.filter(b=>!removed.includes(b.id)));
      assert.equal(cut.model.atoms.length,8);
      await key('Control+z');await key('Control+y');
      assert.deepEqual(await snapshot(),cut);await key('Control+z');
    }
    assert.deepEqual(await snapshot(),tiltOrig);
  }
  // Scrolling with the button held must not sweep across unrelated ink.
  await mouse.move(...sweep.start);await mouse.down();await mouse.move(...sweep.stop,{steps:3});await frame();
  const paused=await snapshot(),pan=await p.evaluate(()=>a.editor.pan.y);
  await mouse.wheel(0,64);
  await p.waitForFunction(y=>a.editor.pan.y!==y,pan);
  await mouse.up();await frame();
  assert.deepEqual(await snapshot(),paused,'scrolling extended an eraser stroke');
  await key('Control+z');assert.deepEqual(await snapshot(),tiltOrig);
  console.log('Tilted cage: sparse and dense eraser paths, cancellation, undo and redo passed.');
  console.log('16E manual drawing, tilt, selection, 1600% label edits, identity, history, save and SVG playback passed.');
},{width:1450,height:920,scale:1,secure:true,
  init:p=>p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true})),
}).catch(e=>{console.error(e);process.exitCode=1;});
