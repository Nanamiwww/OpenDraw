// Named drawing, actual hit testing, editing selection, native save and
// re-open. The link is a screen-only aid, never drawn into an export.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const out=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,context,frame})=>{
  let sent=0;
  await context.route('https://pubchem.ncbi.nlm.nih.gov/**',r=>{sent++;return r.abort();});
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const shot=async key=>{if(out)await p.screenshot({path:path.join(out,'caption-'+key+'.png')});};
  const count=async n=>{
    await p.waitForFunction(n=>document.querySelectorAll('.layer-over .caption-atoms circle').length===n,n,{timeout:5500});
    await frame();
  };
  const point=async(word,lang='zh')=>p.evaluate(async({word,lang})=>{
    const {textWidth}=await import('./js/textmetrics.js');
    const ed=a.editor,t=[...a.doc.texts.values()].find(t=>t.gen?.lang===lang&&t.text.includes(word));
    const at=t?.text.indexOf(word);
    if(!(at>=0))throw Error('Missing '+word+' in '+t?.text);
    let i=at+Math.floor(word.length/2);
    for(const r of ed.scene.textGeom.get(t.id).items){
      if(i>=r.s.length){i-=r.s.length;continue;}
      const w=k=>textWidth(r.s.slice(0,k),r.size,{family:r.font,bold:r.bold,italic:r.italic});
      let x=r.x+(w(i)+w(i+1))/2,y=r.y-r.size*.34;
      if(t.rotation){
        const d=t.rotation*Math.PI/180;
        [x,y]=[t.x+Math.cos(d)*(x-t.x)-Math.sin(d)*(y-t.y),t.y+Math.sin(d)*(x-t.x)+Math.cos(d)*(y-t.y)];
      }
      const q=ed.toScreen({x,y}),box=ed.svg.getBoundingClientRect();
      return [q.x+box.left,q.y+box.top];
    }
  },{word,lang});
  const hover=async(word,n,lang='zh')=>{
    await p.mouse.move(...await point(word,lang));await frame();
    await count(n);
    assert.ok(await p.locator('.caption-fragments rect').count(),word);
    console.log('caption',lang,word,n);
  };
  const state=async()=>p.evaluate(async()=>{
    const {makeSvg}=await import('./js/exporter.js');
    return [JSON.stringify(a.doc.toJSON()),a.history.position(),makeSvg(a.doc)];
  });
  const insert=async text=>{
    await press('Control+n');await press('Control+Shift+n');
    const dlg=p.locator('.dialog'),online=dlg.locator('input[type=checkbox]');
    if(await online.isChecked())await online.click();
    await dlg.locator('input:not([type=checkbox])').first().fill(text);
    await dlg.locator('.lookup-preview img').waitFor({timeout:12000});
    await dlg.locator('.dfoot .primary').click();
    await p.waitForFunction(()=>a.doc.atoms.size);
    await press('Escape');await press('Control+0');
  };
  const name=async(lang='zh')=>{
    await press('Control+a');
    await p.mouse.click(643,126,{button:'right'});
    const what=(lang==='zh'?'生成中文名称':'生成英文名称');
    await p.locator('#popups .mi-label').getByText(what,{exact:true}).click();
    await p.waitForFunction(lang=>[...a.doc.texts.values()].some(t=>t.gen?.lang===lang),lang);
    await press('Escape');await press('Control+0');
  };
  const fluorene='2,7-二溴-9,9-二辛基芴';
  await insert(fluorene);await name();
  const action=p.locator('.sb-name-action');
  assert.equal(await action.textContent(),'复制中文名称');
  await name('en');
  assert.equal(await action.count(),1);
  assert.equal(await action.textContent(),'复制英文名称');
  assert.equal(await p.locator('#toasts .toast.ok').count(),0);
  const before=await state();
  assert.equal(typeof before[2],'string');
  const items=[['2,7-',2],['二溴',2],['9,9-',1],['二辛基',16],['芴',13]];
  for(const [part,n] of items){
    await hover(part,n);if(part==='二辛基')await shot('chains');
    assert.deepEqual(await state(),before);
  }
  await hover('dibromo',2,'en');
  const pos=await p.evaluate(()=>{
    const atom=[...a.doc.atoms.values()].find(x=>x.el==='Br');
    const pt=a.editor.toScreen(atom),box=a.editor.svg.getBoundingClientRect();return [pt.x+box.left,pt.y+box.top];
  });
  await p.mouse.move(...pos);await frame();await count(0);
  assert.equal(await p.locator('.caption-fragments').count(),2);
  assert.deepEqual(await state(),before);await shot('atom');
  // Capture the text passed to the clipboard adapter without touching
  // a user's clipboard, including when this is run on Windows.
  await p.evaluate(()=>{window.originalCopy=be.copyText;be.copyText=async text=>{window.captured=text;};});
  await action.click();
  assert.equal(await action.textContent(),'已复制名称');
  assert.equal(await p.evaluate(()=>window.captured),await p.evaluate(()=>[...a.doc.texts.values()].find(t=>t.gen?.lang==='en').text));
  await p.evaluate(()=>{be.copyText=window.originalCopy;});
  const xy=await point('9,9-');
  await p.mouse.dblclick(...xy);await p.waitForFunction(()=>a.editor.editing?.type==='text');
  await press('Home');
  for(let i=0;i<fluorene.indexOf('9,9-');i++)await press('ArrowRight');
  for(let i=0;i<'9,9-二辛基'.length;i++)await press('Shift+ArrowRight');
  assert.equal(await p.evaluate(()=>{const t=a.editor.editing.input;return t.value.slice(t.selectionStart,t.selectionEnd);}), '9,9-二辛基');
  await count(16);await shot('selection');
  await p.keyboard.insertText('X');await count(0);await press('Escape');await p.mouse.move(200,180);await frame();
  assert.deepEqual(await state(),before);
  const saving=p.waitForEvent('download');await press('Control+s');
  const file=await saving,buffer=await fs.readFile(await file.path());
  if(out)await file.saveAs(path.join(out,'caption.chemdoc'));
  assert.doesNotMatch(buffer.toString(),/caption-(fragments|atoms)|"assignments"/);
  await press('Control+n');assert.equal(await action.count(),0);const choose=p.waitForEvent('filechooser');await press('Control+o');
  await (await choose).setFiles({name:'fluorene.chemdoc',mimeType:'application/json',buffer});
  await p.waitForFunction(()=>a.doc.texts.size===2);
  await press('Escape');await press('Control+0');
  await hover('二溴',2);
  // Soft breaks and rotation use drawing geometry, not the width of
  // the host application's textarea.
  await p.evaluate(()=>{
    const t=[...a.doc.texts.values()].find(t=>t.gen.lang==='zh');
    t.maxWidth=66;t.rotation=12;t.y+=38;a.doc.touchGeometry();a.editor.render();
  });
  await press('Control+0');await hover('二辛基',16);
  await p.evaluate(()=>{
    const atom=[...a.doc.atoms.values()].find(x=>x.el==='Br');
    a.editor.begin();atom.el='Cl';a.doc.touchGeometry();a.editor.commit();a.editor.render();
  });
  await count(0);await p.waitForTimeout(250);await count(0);
  assert.ok(await p.locator('.name-stale').count());
  await press('Control+z');await hover('二辛基',16);
  await insert('(S)-2-羟基丙酸');await name();await hover('(S)',1);
  await insert('三(2,2′-联吡啶)合钌(II)离子');await name();
  await hover('联吡啶',36);
  await insert('二水·(4,4′-二甲基-2,2′-联吡啶-κ²N,N′)合锌(II)离子');await name();
  await hover('κ²N,N′',2);
  assert.equal(await p.locator('.caption-atoms line').count(),2);
  await shot('donors');
  // N-acyl aziridine. The previous spelling omits the locant. Resolve
  // it to C-2 and demonstrate that the label links to carbon, not nitrogen.
  await insert('(S)-2-环己基氮杂环丙烷-1-甲酸苯甲酯');await name();
  await hover('(2S)',1);await shot('aziridine');
  const selectedElements=()=>p.evaluate(()=>[...document.querySelectorAll('.layer-over .caption-atoms circle')].map(c=>
    [...a.doc.atoms.values()].find(t=>t.x===+c.getAttribute('cx')&&t.y===+c.getAttribute('cy'))?.el));
  assert.deepEqual(await selectedElements(),['C']);
  await hover('苯甲',7);await hover('环己基',6);
  await name('en');
  await hover('benzyl',7,'en');await hover('cyclohexyl',6,'en');
  await hover('(2S)',1,'en');assert.deepEqual(await selectedElements(),['C']);
  const axis=async()=>assert.ok(await p.evaluate(()=>{
    const b=[...a.doc.atoms.values()].filter(t=>t.el==='B'&&a.doc.neighbors(t.id).filter(n=>n.atom.el==='N').length===2);
    if(b.length!==1)return false;
    const c=a.doc.neighbors(b[0].id).find(n=>n.atom.el==='C')?.atom;
    return c&&c.y>b[0].y&&Math.abs(c.x-b[0].x)<.005;
  }),'central B-C axis');
  const core='8H,9H-8,9-二氮杂-8a-硼杂苯并[fg]并四苯';
  const dichloro='2-叔丁基-7,10-二氯-'+core;
  const diboron='2-叔丁基-7,10-二(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基)-'+core;
  for(const text of [dichloro,diboron]){
    await insert(text);await name();await name('en');
    const emitted=await p.evaluate(()=>[...a.doc.texts.values()].find(t=>t.gen?.lang==='zh')?.text);
    assert.equal(emitted,text);
    const expected=text===dichloro?27:43;
    assert.equal(await p.evaluate(()=>a.doc.atoms.size),expected);
    const fragment=text===dichloro?'二氯':'四甲基';
    const n=expected-25;
    const initial=await state();
    await shot(text===dichloro?'nbn6':'nbn7');
    await hover(fragment,n);
    await shot(text===dichloro?'nbn6-linked':'nbn7-linked');
    assert.deepEqual(await state(),initial);
    assert.doesNotMatch(initial[2],/caption-(fragments|atoms)/);
    await axis();
    await hover(text===dichloro?'dichloro':'tetramethyl',n,'en');
    await hover('8H,9H',2);
    assert.deepEqual(await selectedElements(),['N','N']);
    await hover('硼杂苯并',21);
    await hover('borabenzo',21,'en');
    const key='nbn-'+(expected===27?'6':'7');
    const saving=p.waitForEvent('download');await press('Control+s');
    const download=await saving,buf=await fs.readFile(await download.path());
    assert.doesNotMatch(buf.toString(),/caption-(fragments|atoms)|"assignments"/);
    if(out){
      await fs.writeFile(path.join(out,key+'.svg'),initial[2]);
      await fs.writeFile(path.join(out,key+'.chemdoc'),buf);
    }
    await press('Control+n');
    const choose=p.waitForEvent('filechooser');await press('Control+o');
    await (await choose).setFiles({name:key+'.chemdoc',mimeType:'application/json',buffer:buf});
    await p.waitForFunction(()=>a.doc.texts.size===2);await press('Escape');await press('Control+0');
    await axis();await hover(fragment,n);
    assert.equal((await state())[2],initial[2]);
  }
  await insert('7-溴-10-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基)-'+core+'-2-甲腈');
  await name();await name('en');
  await hover('甲腈',2);assert.deepEqual((await selectedElements()).sort(),['C','N']);
  await hover('carbonitrile',2,'en');
  await hover('8H,9H',2);assert.deepEqual(await selectedElements(),['N','N']);
  await hover('硼杂苯并',21);await shot('parent');
  await press('Control+n');const examples=p.waitForEvent('filechooser');await press('Control+o');
  await (await examples).setFiles(path.resolve('examples/nbn-series.chemdoc'));
  await p.waitForFunction(()=>a.doc.texts.size===4&&a.doc.atoms.size===70);
  await press('Escape');await press('Control+0');await p.mouse.move(203,142);await frame();
  const opened=await state();await shot('nbn-pair');
  await hover('二氯',2);assert.deepEqual(await selectedElements(),['Cl','Cl']);
  await hover('四甲基',18);await shot('nbn-pair-linked');
  await hover('tetramethyl',18,'en');await hover('dichloro',2,'en');
  assert.deepEqual(await state(),opened);
  assert.equal(sent,0);
  console.log('Canvas links: hover, reverse, keyboard, cancel, save/reopen, stale, undo, soft wrapping, rotation, stereo, coordination. No exports changed.');
},{width:1420,height:910,scale:1.25});
