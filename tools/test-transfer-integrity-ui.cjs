// Real renderer, native-format reader and IndexedDB. No system clipboard,
// program associations or files outside the test browser are touched.
const assert=require('node:assert/strict'),fs=require('node:fs');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(async()=>{
    await a.newDoc();
    a.history.run(()=>a.doc.addText(0,0,'BRAVO'));
    window.other=a.tabs.active;
    await a.newDoc();
    a.history.run(()=>a.doc.addText(0,0,'ALPHA'));
    window.source=a.tabs.active;
    Object.defineProperty(be,'desktop',{configurable:true,value:true});
  });
  for(const cut of [false,true]){
    const onCopy=await p.evaluate(async cut=>{
      const {cdxToCdxml}=await import('./js/cdx.js');
      a.tabs.activate(source);a.editor.selectAll();
      const NativeImage=window.Image,set=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src').set;
      let captured,encoded,release,started;
      const rendering=new Promise(r=>{started=r;});
      window.Image=function(){
        const img=new NativeImage();
        Object.defineProperty(img,'src',{set(v){
          encoded=decodeURIComponent(v);
          release=()=>set.call(img,v);started();
        }});
        return img;
      };
      be.copy=async data=>{captured=data;return {};};
      try{
        const pending=a.copy(cut);
        await Promise.race([rendering,pending.then(()=>{throw Error('no raster stage');})]);
        if(!a.tabs.activate(other))throw Error('cannot switch tabs during copy');
        release();
        const ok=await pending;
        return {ok,picture:encoded.match(/ALPHA|BRAVO/g),fragment:captured.fragment.match(/ALPHA|BRAVO/g),
          cdx:cdxToCdxml(captured.cdx).match(/ALPHA|BRAVO/g),png:!!captured.png?.length,emf:!!captured.emf?.length,
          text:[source,other].map(tab=>[...tab.doc.texts.values()].map(t=>t.text))};
      }finally{window.Image=NativeImage;}
    },cut);
    assert.deepEqual(onCopy,{ok:true,picture:['ALPHA'],fragment:['ALPHA'],cdx:['ALPHA'],
      png:true,emf:true,text:[['ALPHA'],['BRAVO']]});
  }
  const example=fs.readFileSync('examples/linked-yield.chemdoc','utf8');
  await p.evaluate(async Text=>{
    for(const t of a.tabs.items)t.dirty=false;
    await a.newDoc();a.loadFileData({Name:'sample.chemdoc',Text});
    a.editor.clearSelection();a.ui.showAnalysis('reaction');
  },example);
  const fields=p.locator('.lab-amount');
  await fields.nth(3).waitFor();await frame();
  const product=fields.nth((await fields.evaluateAll(inputs=>inputs.map(e=>e.value))).indexOf('75'));
  const paste=async s=>product.evaluate((field,s)=>{
    field.focus();field.select();
    const clipboardData=new DataTransfer();clipboardData.setData('text/plain',s);
    const event=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData});
    field.dispatchEvent(event);
    return [field.value,event.defaultPrevented];
  },s);
  for(const value of ['70\t80','7\r\n0','7'.repeat(19),'\t'])assert.deepEqual(await paste(value),['75',true]);
  assert.deepEqual(await paste('\t70\r\n'),['70',true]);
  await p.keyboard.press('Escape');await frame();
  assert.deepEqual(await p.evaluate(async()=>{
    const {nativeText}=await import('./js/native-file.js');
    const read=()=>{
      const doc=D.fromJSON(JSON.parse(nativeText(a.doc,D.fromJSON)));
      return [doc.measurements.size,doc.toJSON().measurements[2].amount];
    };
    const updated=read();a.history.undo();const original=read();a.history.redo();
    return [updated,original,read()];
  }),[[4,'70'],[4,'75'],[4,'70']]);
  const ole=await p.evaluate(async()=>{
    const caption=[...a.doc.texts.values()].find(t=>t.parts);
    a.editor.clearSelection(false);a.editor.sel.texts.add(caption.id);a.editor.selectionChanged();
    be.oleStatus=async()=>({Supported:true,Registered:true,Current:true});
    a.ui.oleCopied=async()=>{};
    let data;
    be.copyOle=async o=>{data=o;};
    const copied=await a.copyOle(),d=D.fromJSON(JSON.parse(data.doc)),t=d.texts.get(caption.id);
    return [copied,t.text===caption.text,!!t.parts,!!t.arrowAnchor,d.arrows.size,d.atoms.size];
  });
  assert.deepEqual(ole,[true,true,false,false,0,0]);
  const order=await p.evaluate(async()=>{
    const events=[],orig=IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction=function(...args){
      const tx=orig.apply(this,args);
      if(this.name==='OpenDraw.History'&&args[1]==='readwrite')tx.addEventListener('complete',()=>events.push('commit'));
      return tx;
    };
    try{
      a.settings.localHistory=true;
      a.ui.askSave=async()=>'save';
      be.saveFile=async p=>{events.push('save');return 'sample.chemdoc';};
      be.forceQuit=()=>events.push('quit');
      await a.tabs.closeWindow();await a.snapshotQueue;
      const {listSnapshots,snapshotDoc}=await import('./js/document-history.js');
      const entries=await listSnapshots();
      const doc=await snapshotDoc(entries[0].id);
      return [events,entries.length,doc.toJSON().measurements[2].amount,doc.measurements.size];
    }finally{IDBDatabase.prototype.transaction=orig;}
  });
  assert.deepEqual(order,[['save','commit','quit'],1,'70',4]);
  console.log('Clipboard races, worksheet paste, isolated caption and history on exit passed.');
},{width:1210,height:740,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
