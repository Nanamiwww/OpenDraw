const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');

async function run() {
  const dist=path.resolve(__dirname,'../frontend/dist');
  const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
  try {
    const page=await browser.newPage({viewport:{width:1200,height:760}});
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    const origin='http://opendraw-caption.test';
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      const p=path.resolve(dist,'.'+(u.pathname==='/'?'/index.html':u.pathname));
      if(u.origin!==origin||!p.startsWith(dist+path.sep)) return route.abort();
      const types={'.js':'text/javascript','.wasm':'application/wasm','.css':'text/css','.html':'text/html'};
      try { await route.fulfill({body:await fs.readFile(p),contentType:types[path.extname(p)]||'application/octet-stream'}); }
      catch { await route.abort(); }
    });
    await page.goto(origin); await page.waitForFunction(()=>window.__app?.editor?.editText);
    const edit=(text,runs,props={})=>page.evaluate(({text,runs,props})=>{
      const {editor,doc}=window.__app;
      const t=doc.addText(0,0,text,{chem:false,runs,...props}); window.caption=t.id;
      editor.editText(t.id);
    },{text,runs,props});
    const input=page.locator('.text-edit');
    const range=(a,b=a)=>input.evaluate((ta,[a,b])=>{ta.focus();ta.setSelectionRange(a,b);},[a,b]);
    const read=()=>page.evaluate(()=>window.__app.doc.texts.get(window.caption));
    const commit=()=>page.keyboard.press('Control+Enter');
    const b={bold:true}, c={color:'#a12615'}, i={italic:true};
    const R=(start,end,style)=>({start,end,...style});
    for(const [text,spans,key,pos,end,expected,remaining] of [
      ['aaa',[R(0,1,b),R(1,2,c),R(2,3,i)],'Backspace',1,1,'aa',[R(0,1,c),R(1,2,i)]],
      ['aaa',[R(0,1,b),R(1,2,c),R(2,3,i)],'Delete',1,1,'aa',[R(0,1,b),R(1,2,i)]],
      ['aaa',[R(0,1,b),R(1,2,c),R(2,3,i)],'Backspace',2,2,'aa',[R(0,1,b),R(1,2,i)]],
      ['🧪🧪🧪',[R(0,2,b),R(2,4,c),R(4,6,i)],'Backspace',2,2,'🧪🧪',[R(0,2,c),R(2,4,i)]],
      ['a\u0301a\u0301a\u0301',[R(0,2,b),R(2,4,c),R(4,6,i)],'Delete',2,2,'a\u0301a\u0301',[R(0,2,b),R(2,4,i)]],
      ['aaaa',[R(0,1,b),R(1,3,c),R(3,4,i)],'a',1,3,'aaa',[R(0,1,b),R(1,2,c),R(2,3,i)]],
    ]) {
      await edit(text,spans);await range(pos,end);await page.keyboard.press(key);await commit();
      const model=await read(); assert.equal(model.text,expected);assert.deepEqual(model.runs,remaining);
    }
    await edit('H2O α',[],{align:'center'}); await range(1,2);
    await page.getByRole('button',{name:'下标',exact:true}).click();
    assert.equal(await page.locator('.caption-preview sub').textContent(),'2');
    await page.keyboard.press('Control+z'); assert.equal(await page.locator('.caption-preview sub').count(),0);
    await page.keyboard.press('Control+y'); assert.equal(await page.locator('.caption-preview sub').textContent(),'2');
    await range(4,5); await page.getByRole('combobox',{name:'选中字符字体'}).selectOption('Georgia');
    await range(5); await page.getByRole('combobox',{name:'插入科研符号'}).selectOption('→'); await commit();
    const saved=await read(); assert.equal(saved.text,'H2O α→');
    assert.deepEqual(saved.runs,[R(1,2,{script:'sub'}),R(4,6,{font:'Georgia'})]);
    await page.evaluate(()=>window.__app.history.undo()); assert.equal((await read()).text,'H2O α');
    await page.evaluate(()=>window.__app.history.redo()); assert.deepEqual((await read()).runs,saved.runs);
    const roundtrip=await page.evaluate(async()=>{
      const {doc}=window.__app,{Doc,normalizeTextRuns}=await import('./js/model.js');
      const t=doc.texts.get(window.caption);
      Object.assign(t,{lineHeight:1.5,rotation:-30,maxWidth:80,color:'#123456',font:'Georgia'});
      const copy=Doc.fromJSON(doc.toJSON()).texts.get(t.id);
      return {copy,clean:normalizeTextRuns('a🧪b',[{start:2,end:3,bold:true},{start:0,end:1,font:'url(x)'},{start:3,end:5,script:'bad'}])};
    });
    assert.deepEqual(roundtrip.clean,[R(1,3,b)]);
    for(const [k,v] of Object.entries({lineHeight:1.5,rotation:-30,maxWidth:80,color:'#123456',font:'Georgia',runs:saved.runs})) assert.deepEqual(roundtrip.copy[k],v);
    await page.evaluate(()=>window.__app.editor.editText(window.caption)); await input.fill('未确认编辑'); await page.keyboard.press('Escape');
    assert.equal((await read()).text,'H2O α→');
    await page.evaluate(()=>{
      const ed=window.__app.editor;
      ed.clearSelection(false);ed.sel.texts.add(window.caption);ed.render();ed.selectionChanged();
    });
    const spacing=page.getByRole('spinbutton',{name:'行距（倍）'});
    await spacing.fill('1.8');await spacing.press('Tab');assert.equal((await read()).lineHeight,1.8);
    const bounds=()=>page.evaluate(()=>window.__app.editor.currentScene().textGeom.get(window.caption).box);
    const oldBounds=await bounds();
    await page.locator('button[title="右对齐"]').last().click();
    const newBounds=await bounds();
    for(const k of Object.keys(oldBounds)) assert.ok(Math.abs(oldBounds[k]-newBounds[k])<1e-7,`alignment bounds ${k}`);
    await page.evaluate(()=>window.__app.editor.rotateSelection(90));
    assert.equal((await read()).rotation,60);
    const rotated=await bounds();
    for(const [a,b] of [['x1','x2'],['y1','y2']]) assert.ok(Math.abs(rotated[a]+rotated[b]-newBounds[a]-newBounds[b])<1e-7,'rotation center');
    await page.evaluate(()=>window.__app.editor.editText(window.caption)); await range(0,3);
    const copied=await input.evaluate(ta=>{
      const data=window.captionClipboard=new DataTransfer();
      ta.dispatchEvent(new ClipboardEvent('copy',{clipboardData:data,cancelable:true,bubbles:true}));
      return data.getData('text/plain');
    });assert.equal(copied,'H2O');await page.keyboard.press('Escape');
    await edit('x',[]);await range(1);
    await input.evaluate(ta=>ta.dispatchEvent(new ClipboardEvent('paste',{clipboardData:window.captionClipboard,cancelable:true,bubbles:true})));
    await commit();const pasted=await read(); assert.equal(pasted.text,'xH2O');
    assert.deepEqual(pasted.runs,[R(1,2,{font:'Georgia',color:'#123456'}),R(2,3,{font:'Georgia',color:'#123456',script:'sub'}),R(3,4,{font:'Georgia',color:'#123456'})]);
    const capped=await page.evaluate(async()=>{
      const {MAX_TEXT_RUNS:max,replaceTextRuns}=await import('./js/text-runs.js');
      const runs=Array.from({length:max},(_,i)=>({start:3*i,end:3*i+3,...(i%2?{italic:true}:{bold:true})}));
      const text='x'.repeat(3*max);
      try {replaceTextRuns(text,runs,1,2,'x',[{start:0,end:1,color:'#111111'}]);return false;}
      catch(e) {return e instanceof RangeError;}
    });assert.equal(capped,true);
    assert.deepEqual(errors,[]);
    console.log('PASS caption editing, Unicode deletion, paragraph inspector, rotated alignment, selection rotation, rich clipboard, range cap, undo/redo, cancellation, and native format');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
