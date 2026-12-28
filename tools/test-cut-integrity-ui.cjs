// Real commands, imports, image renderer, history and native reader. Every
// file, recovery, Office and clipboard destination stays inside this page.
const assert=require('node:assert/strict'),fs=require('node:fs');
const browser=require('./browser-local.cjs');
browser(async({p,frame})=>{
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const cut=async()=>{await press('Control+x');await browser.until(p,()=>!a._cutting);await frame();};
  const state=()=>p.evaluate(()=>probe.state());
  await p.evaluate(async()=>{
    const native=await import('./js/native-file.js');
    const {recordStates}=await import('./js/compound-records.js');
    const {embeddedGraph,imageWithGraph}=await import('./js/image-graph.js');
    const {exportScope,makeSvg}=await import('./js/exporter.js');
    const read=s=>D.fromJSON(native.parseDrawingText(s));
    window.probe={
      native,read,recordStates,embeddedGraph,imageWithGraph,exportScope,makeSvg,
      backups:[],events:[],clipboard:'previous',copies:[],saves:[],ole:[],raster:0,autosaves:0,
      reset(){
        this.events=[];this.copies=[];this.saves=[];this.ole=[];this.raster=0;
        this.clipboard='previous';this.mode='';this.release=null;
        a.editor.svg.focus();
      },
      state(){
        const h=a.history;
        return [JSON.parse(h.snapshot()),a.doc.version,a.doc.chemVersion,a.editSeq,a.dirty,
          h.position(),h.savedMark,h.serial,h.clickCheckpoint(),!!h.pending,h.hidden,
          Object.entries(a.editor.sel).map(([k,s])=>[k,[...s]]),
          this.backups.length,this.autosaves,a.recSession,a.recCur?.revision,this.clipboard];
      },
      pick(kind,ids){
        const ed=a.editor;ed.clearSelection(false);
        for(const id of ids)ed.sel[kind].add(id);
        ed.selectionChanged();ed.svg.focus();
      },
      guard(label){
        const item=a.ui.menuDefs().find(m=>m.label==='对象').items.find(m=>m.label==='锁定与隔离').sub.find(m=>m.label===label);
        if(!item||item.disabled)throw Error(label);
        item.run();a.editor.svg.focus();
      },
      load(doc){
        a.replaceDoc(read(native.nativeText(doc,D.fromJSON)));
        a.setDirty(false);a.editor.fit();a.editor.selectAll(true);
        this.reset();
      },
      simple(){
        const d=new D();d.addText(0,0,'Original');d.addText(80,0,'Other');
        this.load(d);this.pick('texts',[1]);
      }
    };
    const ImageClass=window.Image;
    window.Image=function(...args){probe.raster++;return new ImageClass(...args);};
    a.ui.toast=(msg,kind)=>probe.events.push([kind,msg,a.doc.atoms.size,a.doc.texts.size]);
    a.settings.clipDpi=150;
    a.autosave=()=>{probe.autosaves++;};
    a.queueFileSave=async payload=>{probe.saves.push(payload.data);return '';};
    a.putCopy=async(meta,json)=>{probe.backups.push(json);return meta;};
    a.pruneRecovery=async()=>[];
    be.copy=async payload=>{
      probe.copies.push(payload);
      if(probe.mode==='denied')throw Error('permission denied');
      if(probe.mode==='wait')await new Promise(resolve=>{probe.release=resolve;});
      probe.clipboard=payload.fragment;
      return {};
    };
    be.paste=async()=>({fragment:probe.clipboard});
    be.copyOle=async payload=>{probe.ole.push(payload);};
    be.oleStatus=async()=>({Supported:true,Registered:true,Current:true});
    a.ui.oleCopied=async()=>{};
  });
  const open=async name=>{
    const dat=name==='phen2',file=name+(dat?'.mol':'.chemdoc');
    const buffer=fs.readFileSync((dat?'tools/fixtures/atom-data/':'examples/')+file);
    const choosing=p.waitForEvent('filechooser');
    await press('Control+o');
    await (await choosing).setFiles({name:file,buffer,mimeType:'application/octet-stream'});
    await p.waitForFunction(name=>a.fileName.includes(name),name);
    await p.evaluate(async()=>{await a.recQueue;a.editor.setTool(a.selectTool());a.editor.clearSelection();probe.reset();});
    await frame();
  };
  let refusals=0;
  async function refused(why){
    await p.evaluate(()=>probe.reset());
    const before=await state();
    await cut();
    assert.deepEqual(await state(),before,'blocked cut changed a drawing, selection, history, recovery or clipboard');
    const [n,raster,notes]=await p.evaluate(()=>[probe.copies.length,probe.raster,probe.events]);
    assert.deepEqual([n,raster],[0,0]);assert.equal(notes.length,1);
    assert.match(notes[0][1],why);assert.notEqual(notes[0][0],'ok');
    if(!/锁定/.test(notes[0][1]))assert.match(notes[0][1],/拖动.*方向键/);
    await press('Control+s');
    assert.deepEqual(await p.evaluate(()=>probe.read(probe.saves.at(-1)).toJSON()),before[0]);
    refusals++;
  }
  const pickCanvas=async mode=>{
    const point=await p.evaluate(mode=>{
      const e=a.editor,d=a.doc,box=e.svg.getBoundingClientRect();
      const arrow=d.arrows.values().next().value;
      const at=mode==='dat'?d.atoms.get(d.dataGroups[0].atoms[0]):
        {x:(arrow.x1+arrow.x2)/2,y:(arrow.y1+arrow.y2)/2};
      const screen=e.toScreen(at);
      return [box.left+screen.x,box.top+screen.y];
    },mode);
    await p.mouse.click(...point);await frame();
    assert.deepEqual(await p.evaluate(()=>Object.values(a.editor.sel).map(s=>s.size).sort()),[0,0,0,0,1]);
  };
  for(const [file,why] of [['linked-yield',/计量表.*收率关联/],['reaction-worksheet',/计量表/],
      ['allocation',/用量分配/],['stepwise',/用量分配/],['synthetic-record',/实验档案/],
      ['ndi-series',/实验档案/],['phen2',/原子数据/]]){
    await open(file);
    if(file==='linked-yield'){
      await pickCanvas('arrow');assert(await p.evaluate(()=>a.editor.sel.arrows.size===1));
      await refused(why);
      await p.evaluate(()=>probe.pick('texts',[a.doc.yieldLinks[0].id]));
      await refused(/收率关联/);
      await p.evaluate(()=>probe.pick('bonds',[[...a.doc.bonds.keys()][0]]));
      await refused(why);
    }
    if(file==='phen2'){await pickCanvas('dat');await refused(why);}
    if(file==='synthetic-record'||file==='ndi-series'){
      await p.evaluate(()=>probe.pick('texts',[a.doc.notebook[0].caption]));await refused(why);
      await p.evaluate(()=>probe.pick('atoms',[a.doc.notebook[0].ids[0]]));await refused(why);
    }
    // An existing redo branch and the latest dirty recovery must survive.
    await press('Control+a');await press('ArrowRight');
    await p.evaluate(async()=>{
      a.history.run(()=>a.doc.addText(0,200,'Temporary'));
      a.history.undo();await a.writeAutosave();await a.recQueue;
      a.editor.selectAll(true);
    });
    assert(await p.evaluate(()=>a.dirty&&a.history.canUndo()&&a.history.canRedo()&&!!a.recCur));
    await refused(why);
    assert.deepEqual(await p.evaluate(()=>probe.read(probe.backups.at(-1)).toJSON()),(await state())[0]);
    assert(await p.evaluate(()=>probe.recordStates(a.doc).filter(r=>r.record).every(r=>!r.orphan&&!r.stale)));
    // Copy the original privately and compare it with default Office data
    // and actual editable PNG/SVG. None may disclose document attachments.
    assert.deepEqual(await p.evaluate(async()=>{
      const before=a.history.snapshot(),desk=Object.getOwnPropertyDescriptor(be,'desktop');
      Object.defineProperty(be,'desktop',{value:true,configurable:true});
      const choose=a.ui.chooseOfficeData;
      a.ui.chooseOfficeData=async()=>({});
      try{
        if(!await a.copy(false)||!await a.copyOle())throw Error('copy failed');
        const {png,fragment}=probe.copies.at(-1),office=probe.ole.at(-1);
        const scope=probe.exportScope(a,true),svg=probe.makeSvg(a.doc,scope);
        const images=[['svg',svg],['png',png]].map(([fmt,image])=>{
          const data=probe.imageWithGraph(fmt,image,a.doc,scope);
          const r=probe.embeddedGraph(typeof data==='string'?new TextEncoder().encode(data):data);
          if(!r||r.atoms.size!==a.doc.atoms.size)throw Error('empty editable picture');
          return r.toJSON();
        });
        const drawings=[fragment,office.doc,office.fragment].map(s=>D.fromJSON(JSON.parse(s)).toJSON());
        const leaked=[...drawings,...images].some(d=>['measurements','routePlans','yieldLinks','dataGroups','notebook','regions','editRules']
          .some(k=>d[k])||JSON.stringify(d).includes('Ha-2 7.15 ppm'));
        return [leaked,a.history.snapshot()===before];
      }finally{
        a.ui.chooseOfficeData=choose;
        if(desk)Object.defineProperty(be,'desktop',desk);else delete be.desktop;
      }
    }),[false,true]);
  }
  // The last file is the real two-DAT MOL. Use both physical shortcuts and
  // the Edit menu, with an in-memory Office sink and no system registration.
  await p.evaluate(()=>{
    probe.reset();probe.desktop=Object.getOwnPropertyDescriptor(be,'desktop');
    Object.defineProperty(be,'desktop',{value:true,configurable:true});
    probe.choose=a.ui.chooseOfficeData;a.ui.chooseOfficeData=async()=>({});
  });
  await press('Control+c');await browser.until(p,()=>probe.copies.length===1);
  await press('Control+j');await browser.until(p,()=>probe.ole.length===1);
  assert.deepEqual(await p.evaluate(async()=>{
    const prior=probe.clipboard;
    const menu=a.ui.menuDefs().find(m=>m.label==='编辑').items.find(m=>m.label==='剪切');
    if(!menu||menu.disabled)throw Error('no cut menu command');
    await menu.run();
    if(probe.desktop)Object.defineProperty(be,'desktop',probe.desktop);else delete be.desktop;
    a.ui.chooseOfficeData=probe.choose;
    return [probe.clipboard===prior,probe.copies.length,probe.ole.length,a.doc.dataGroups.length,
      [prior,probe.ole[0].doc,probe.ole[0].fragment].some(s=>/dataGroups|Ha-2 7\.15 ppm/.test(s))];
  }),[true,1,1,2,false]);
  await open('aspirin');await press('Control+a');
  await p.evaluate(()=>probe.guard('锁定选区'));await refused(/锁定或隐藏/);
  await p.evaluate(()=>{probe.guard('全部解锁');probe.guard('固定原子位置');});
  await refused(/锁定位置/);
  await p.evaluate(()=>probe.guard('解除全部固定'));
  // A hidden or locked panel label still refers to the visible atom.
  for(const label of ['隐藏选区','锁定选区']){
    await p.evaluate(label=>{
      const d=new D(),atom=d.addAtom(0,0),tag=d.addText(40,0,'a',{panelFor:atom.id});
      probe.load(d);probe.pick('texts',[tag.id]);probe.guard(label);probe.pick('atoms',[atom.id]);
    },label);
    await refused(/锁定或隐藏/);
  }

  // A blocked cut is local to what would actually disappear. The second
  // molecule and the free caption remain editable on the same page.
  await p.evaluate(()=>{
    const d=new D(),atom=d.addAtom(0,0),other=d.addAtom(20,0,{el:'O'});
    d.addBond(atom.id,other.id);d.dataGroups=[{name:'Site',value:'private',atoms:[atom.id]}];
    d.addText(30,50,'Free');d.addAtom(130,0,{el:'N'});
    probe.load(d);probe.pick('atoms',[other.id]);
  });
  await refused(/原子数据/);
  await p.evaluate(()=>probe.pick('texts',[4]));await cut();
  assert.deepEqual(await p.evaluate(()=>[a.doc.dataGroups[0].value,a.doc.texts.size,probe.events.at(-1).slice(0,2)]),['private',0,['ok','已剪切']]);
  await p.evaluate(()=>probe.pick('atoms',[5]));await cut();
  assert.deepEqual(await p.evaluate(()=>[a.doc.dataGroups[0].value,a.doc.atoms.size,JSON.parse(probe.clipboard).atoms[0].el]),['private',2,'N']);

  for(const file of ['aspirin','objects','figure-text','repeat-unit']){
    await open(file);await press('Control+a');
    const counts=()=>p.evaluate(()=>[a.doc.atoms.size,a.doc.bonds.size,a.doc.texts.size,a.doc.arrows.size,
      a.doc.graphics.size,a.doc.repeatUnits.length,a.doc.arrowCaptions.size]);
    const before=await counts();
    await cut();
    assert.deepEqual(await counts(),before.map(()=>0));
    assert.deepEqual(await p.evaluate(()=>probe.events.at(-1)),['ok','已剪切',0,0]);
    await press('Control+v');assert.deepEqual(await counts(),before);
    await press('Control+s');
    assert.deepEqual(await p.evaluate(()=>probe.read(probe.saves.at(-1)).toJSON()),(await state())[0]);
    await press('Control+z');await press('Control+z');assert.deepEqual(await counts(),before);
    await press('Control+y');await press('Control+y');assert.deepEqual(await counts(),before);
  }
  await p.evaluate(()=>{probe.simple();a.editor.clearSelection();});await cut();
  assert.deepEqual(await p.evaluate(()=>[a.doc.texts.size,JSON.parse(probe.clipboard).texts.length,a.history.canUndo()]),[2,2,false]);
  assert.match(await p.evaluate(()=>probe.events.at(-1)[1]),/没有删除/);
  await p.evaluate(()=>{probe.simple();probe.mode='denied';});
  const before=await state();await cut();assert.deepEqual(await state(),before);
  assert.match(await p.evaluate(()=>probe.events.at(-1)[1]),/剪切失败.*permission denied/);

  // While the host is writing, a user action has priority. Losing permission
  // to commit must never get a success notice or replace the newer state.
  const conflicts=['edit','selection','reselect','undo','redo','hidden','draft','guard','field','pending','tab','reject'];
  for(const mode of conflicts){
    await p.evaluate(mode=>{
      const d=new D();d.addAtom(0,0,{el:'N'});d.addText(80,0,'Keep');
      probe.load(d);
      if(mode==='undo'||mode==='redo'){
        a.history.run(()=>a.doc.addText(20,20,'Next'));
        if(mode==='redo')a.history.undo();
      }
      probe.pick('atoms',[1]);probe.mode='wait';probe.owner=a.tabs.active;
    },mode);
    await press('Control+x');await browser.until(p,()=>!!probe.release);
    await press('Control+x');
    assert.equal(await p.evaluate(()=>probe.copies.length),1);
    await p.evaluate(async mode=>{
      if(mode==='edit')a.history.run(()=>a.doc.addText(40,20,'Later'));
      if(mode==='undo'||mode==='redo')a.history[mode]();
      if(mode==='selection')probe.pick('texts',[2]);
      if(mode==='reselect'){probe.pick('texts',[2]);probe.pick('atoms',[1]);}
      if(mode==='hidden')a.history.hidden={atoms:[1]};
      if(mode==='draft')a.history.worksheetDrafts=new Map([['1',{step:0,ids:[1]}]]);
      if(mode==='guard')probe.guard('锁定选区');
      if(mode==='field'){
        const input=document.createElement('input');document.body.append(input);
        input.value='Uncommitted';input.focus();probe.input=input;
      }
      if(mode==='pending')a.history.begin();
      if(mode==='tab')await a.newDoc();
      if(mode==='reject'){probe.check=a.checkEdit;a.checkEdit=()=>false;}
      await a.recQueue;
    },mode);
    const changed=await state();
    await p.evaluate(()=>probe.release());await browser.until(p,()=>!a._cutting);await frame();
    assert.deepEqual((await state()).slice(0,-1),changed.slice(0,-1),mode);
    assert.deepEqual(await p.evaluate(()=>[probe.owner.doc.atoms.size,JSON.parse(probe.clipboard).atoms.length,
      probe.events.some(([,msg])=>msg==='已剪切'),probe.events.some(([,msg])=>/已复制.*原内容已保留/.test(msg))]),[1,1,false,true],mode);
    await p.evaluate(mode=>{
      if(mode==='field'){if(document.activeElement!==probe.input)throw Error('input lost focus');probe.input.remove();}
      if(mode==='pending')a.history.cancel();
      if(mode==='reject')a.checkEdit=probe.check;
    },mode);
  }
  console.log('Cut UI passed:',refusals,'pre-write refusals, 7 attachment/privacy cases, 4 full transfers, partial and no-selection controls, permission denial and',conflicts.length,'in-flight conflicts.');
},{secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
