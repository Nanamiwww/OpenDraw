const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const pick=async text=>{
    await p.evaluate(label=>{a.ui.menuActions().find(it=>it.label===label).run();},text);
    await frame();
  };
  const shot=async k=>{if(proof)await p.screenshot({path:path.join(proof,'journal-'+k+'.png')});};
  const font=[path.join(process.env.SystemRoot||'C:\\Windows','Fonts','arial.ttf'),'/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf'].find(f=>fs.existsSync(f));
  if(font)await p.evaluate(s=>{
    const bytes=Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
    be.fonts=()=>({find:async family=>family==='Arial'?{key:'regular',read:async(i,n)=>bytes.slice(i,i+n)}:null});
  },fs.readFileSync(font,'base64'));
  await p.evaluate(async()=>{
    window.style=await import('./js/styles.js');
    const d=a.doc;window.seed=['COc1ccc(F)cc1','CN1C(=O)c2ccc3c4c(ccc(c24)C1=O)C(=O)N(C)C3=O','Fc1ccc(-c2ccc(F)cc2)cc1','COc1ccc(-n2c3ccccc3c3ccccc32)cc1'];
    let i=0;
    for(const s of seed){
      const x=115*(i++%2),y=i>2?125:0;
      const ids=io.addMolToDoc(d,io.smilesToMol(s),{center:{x,y}}).atoms;
      if(i===1){
        const sid=d.ensureStyle({...style.presetById('slides'),labelFont:'Times New Roman'});
        for(const id of ids){const t=d.atoms.get(id);t.x=x+1.8*(t.x-x);t.y=y+1.8*(t.y-y);t.sid=sid;}
        for(const b of d.bonds.values())b.sid=sid;
      }
    }
    d.touch();
    a.editor.clearSelection(false);a.editor.fit();a.editor.render();a.ui.refresh();
    window.data=()=>JSON.parse(JSON.stringify(a.doc.toJSON()));
    window.names=()=>[...a.doc.texts.values()].filter(t=>t.panelFor).map(t=>t.text);
    window.imgs=[];a.queueFileSave=async opts=>{imgs.push(opts);return true;};
    window.inspect=async()=>{
      const {inspectScope}=await import('./js/preflight.js'),{exportScope}=await import('./js/exporter.js');
      return inspectScope(a.doc,exportScope(a,false),a.editor.currentScene()).map(c=>c[0]);
    };
  });
  const issues=await p.evaluate(()=>inspect());
  assert(issues.includes('mixed-font')&&issues.includes('mixed-b'),JSON.stringify(issues));
  const initial=await p.evaluate(()=>data());
  await pick('统一图稿样式');
  assert(!(await p.evaluate(()=>inspect())).some(k=>k.startsWith('mixed')));
  await press('Control+z');assert.deepEqual(await p.evaluate(()=>data()),initial);
  const primary=p.locator('.dialog .dfoot .primary');
  const grid=()=>pick('结构网格排版…');
  await grid();await p.locator('.panel-settings input').check();
  await p.locator('.panel-settings select').selectOption('a');
  await p.locator('.grid-inputs input[data-number]').first().fill('2');
  await p.locator('.grid-preview img').evaluate(e=>e.decode());
  await shot('preview');assert.deepEqual(await p.evaluate(()=>data()),initial);
  await primary.click();await frame();await press('Escape');await press('Control+0');await shot('sheet');
  assert.deepEqual(await p.evaluate(()=>names()),['a','b','c','d']);
  const lengths=await p.evaluate(()=>a.doc.fragments().map(ids=>a.doc.medianBondLength(ids)));
  assert(lengths.every(v=>Math.abs(v-14.4)<.002),lengths);
  const sheet=await p.evaluate(async()=>(await import('./js/native-file.js')).nativeText(a.doc,D.fromJSON));
  if(proof)fs.writeFileSync(path.join(proof,'journal.chemdoc'),sheet);
  await press('Control+z');assert.deepEqual(await p.evaluate(()=>data()),initial);
  await press('Control+y');
  await p.evaluate(Text=>a.loadFileData({Name:'journal.chemdoc',Text}),sheet);await frame();
  const once=await p.evaluate(()=>data());
  await grid();await primary.click();await frame();
  assert.deepEqual(await p.evaluate(()=>data()),once,'Repeated panel placement shifted a structure');
  await grid();await p.locator('.panel-settings select').selectOption('A');await primary.click();await frame();
  assert.deepEqual(await p.evaluate(()=>names()),['A','B','C','D']);
  await press('Control+z');assert.deepEqual(await p.evaluate(()=>names()),['a','b','c','d']);
  await pick('期刊样式…');
  assert((await p.locator('.sp-item').count())>=9);
  await p.locator('.sp-item').filter({hasText:'Science'}).click();await shot('science');await press('Escape');
  await pick('编辑样式参数…');
  const f=p.locator('.style-parameters');
  await f.locator('[data-param=headLength]').fill('7.4');await f.locator('[data-param=headWidth]').fill('5.2');
  await f.locator('[data-column="0"]').fill('9');await f.locator('[data-column="1"]').fill('18');
  await f.locator('input[type=text]').fill('Trial');await shot('own');
  await p.getByRole('button',{name:'保存为自定义样式'}).click();await frame();
  const user=await p.evaluate(()=>style.loadCustomStyles().find(s=>s.name==='Trial'));
  assert.equal(user.headLength,7.4);assert.equal(user.headWidth,5.2);assert.deepEqual(user.columns,[9,18]);
  const actual=await p.evaluate(async()=>{
    const {makeSvg,makePdf}=await import('./js/exporter.js'),out={};
    for(const k of ['acs1996','rsc','nature','wiley','elsevier','science']){
      const s=style.presetById(k);out[k]=[];
      for(const w of [...s.columns,...(k==='science'?[18.4]:[])]){
        const d=a.doc.clone(),params={targetWidthCm:w};
        const svg=makeSvg(d,null,params),root=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement;
        const {pdf}=await makePdf(d,null,params),box=new TextDecoder().decode(pdf).match(/\/MediaBox\s*\[\s*0\s+0\s+([0-9.]+)/);
        out[k].push([parseFloat(root.getAttribute('width')),Number(box?.[1]),root.querySelectorAll('text').length]);
      }
    }
    return out;
  });
  const targets={acs1996:[240,504],rsc:[83,171],wiley:[85,178],elsevier:[90,190],nature:[89,183],science:[57,121,184]};
  for(const [key,row] of Object.entries(actual))for(const [i,[svg,pdf,n]] of row.entries()){
    const want=targets[key][i]*(key==='acs1996'?1:72/25.4);
    assert(Math.abs(svg-want)<.01&&Math.abs(pdf-want)<.01&&n>=4,key+' '+JSON.stringify(row));
  }
  await press('Escape');await press('Control+e');
  const dlg=p.locator('.dialog:has(.xdlg)');
  await dlg.locator('select').first().selectOption('svg');
  await dlg.locator('#export-width-mode').selectOption('single');
  await dlg.locator('.x-actual input[type=checkbox]').check();
  const adjust=dlg.locator('.x-calibration input');await adjust.fill('118');await adjust.blur();await frame();
  const [width,rule]=await Promise.all([dlg.locator('.xprev img').boundingBox(),dlg.locator('.x-actual-rule').boundingBox()]);
  assert(Math.abs(width.width-240*96/72*1.18)<.1&&Math.abs(rule.width-5*96/2.54*1.18)<.1);
  await shot('size');await primary.click();await frame();
  assert.match(await p.evaluate(()=>String(imgs.at(-1)?.data).slice(0,241)),/width="240(?:\.0*)?pt"/);
  await press('Escape');await frame();
  await p.evaluate(()=>{a.editor.clearSelection(false);a.editor.selectionChanged();
    a.history.run(()=>a.doc.addText(-65,230,'private review',{chem:false}));});
  await pick('出图区域与批量导出…');
  const panel=p.locator('.region-editor');
  await panel.getByRole('button',{name:'按结构逐一添加'}).click();
  const checks=panel.locator('.region-choice input');
  assert.equal(await checks.count(),4);
  await panel.getByRole('button',{name:'按结构逐一添加'}).click();assert.equal(await checks.count(),4);
  await panel.locator('select[aria-label="导出宽度"]').selectOption('0');await checks.nth(1).uncheck();
  await panel.getByRole('button',{name:'统一导出设置'}).click();await frame();
  await shot('regions');
  await p.getByRole('button',{name:'导出 ZIP'}).click();await frame();
  const zipped=await p.evaluate(()=>{
    const b=imgs.at(-1).data,v=new DataView(b.buffer,b.byteOffset,b.byteLength),dec=new TextDecoder(),out=[];
    for(let i=0;v.getUint32(i,true)===0x04034b50;){
      const start=i+30+v.getUint16(i+26,true),size=v.getUint32(i+18,true),payload=dec.decode(b.slice(start,start+size));
      if(payload.includes('private review'))throw Error('unselected note');
      const file=dec.decode(b.slice(i+30,start));
      if(file.endsWith('.svg')){
        const doc=new DOMParser().parseFromString(payload,'image/svg+xml');
        out.push([file,parseFloat(doc.documentElement.getAttribute('width')),[...doc.querySelectorAll('text')].map(e=>e.textContent).filter(s=>/^[a-d]$/.test(s))]);
      }
      i=start+size;
    }
    return {out,data:[...b]};
  });
  assert.deepEqual(zipped.out,[['Figure-001.svg',240,['a']],['Figure-003.svg',240,['c']],['Figure-004.svg',240,['d']]]);
  if(proof)fs.writeFileSync(path.join(proof,'journal-parts.zip'),Buffer.from(zipped.data));
  await primary.click();await frame();
  const widths=await p.evaluate(()=>a.doc.regions.map(r=>r.width));
  assert.deepEqual(widths,[240*2.54/72,null,240*2.54/72,240*2.54/72]);
  // Exact stability includes callouts around the atoms. Check both an
  // unchanged sheet and a selection where only the right molecule resizes.
  const attached=await p.evaluate(async()=>{
    const {normalizeArtwork}=await import('./js/artwork.js');
    const {nativeText}=await import('./js/native-file.js');
    const doc=new D(),u=doc.addAtom(0,0),v=doc.addAtom(14.4,0);
    doc.addBond(u.id,v.id);
    doc.addGraphic('symbol',{type:'delta-minus',x:-9,y:-4,size:8});
    doc.addGraphic('orbital',{type:'p',x:-6,y:-5,size:15,rot:25});
    for(const kind of ['curved','fishhook'])doc.addArrow(-6,-5,15.4,-3,{kind,curv:.45});
    for(const kind of ['bracket','rect'])doc.addGraphic(kind,{x:6.2,y:-.8,w:41.7,h:28.3});
    const text=doc.addText(-9,-4,'1');u.grp=v.grp=text.grp=11;
    const all=()=>Object.fromEntries(['atoms','bonds','texts','graphics','arrows'].map(k=>[k,new Set(doc[k].keys())]));
    const file=()=>nativeText(doc,D.fromJSON);
    const stable=file();
    normalizeArtwork(doc,all());normalizeArtwork(doc,all());
    const exact=file()===stable;
    const original=JSON.parse(stable);
    const w=doc.addAtom(100,0),r=doc.addAtom(124,0);
    doc.addBond(w.id,r.id);const mark=doc.addGraphic('symbol',{type:'delta-plus',x:94,y:-5,size:8});
    normalizeArtwork(doc,all());
    const moved=file(),paper=JSON.parse(moved);
    normalizeArtwork(doc,all());
    return {exact,again:file()===moved,same:['arrows','graphics','texts'].every(k=>
      JSON.stringify(paper[k].slice(0,original[k].length))===JSON.stringify(original[k])),
      follows:Math.abs((mark.x-w.x)+6)<1e-9&&w.x>100&&Math.abs(r.x-w.x-14.4)<1e-9};
  });
  assert.deepEqual(attached,{exact:true,again:true,same:true,follows:true});
  console.log('Series ZIP: three of four panels exported at 240 pt, individual letters, private notes excluded');
  console.log('Read back 13 sizes each in real SVG/PDF. Verified screen reference, full-size preview, personal style, font check, normalized grid, relettering and native undo.');
});
