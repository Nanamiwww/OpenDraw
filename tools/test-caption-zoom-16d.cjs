// Exercise native textarea input, palette, ruler, inspector, actual file
// chooser and downloaded SVG. The manuscript is always read back from UI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const probe = require('./browser-local.cjs');

probe(async ({p,frame}) => {
  p.setDefaultTimeout(12000);
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const hover=async point=>{await p.mouse.move(158,175);await p.mouse.move(...point);await frame();};
  const click=async point=>{await hover(point);await p.mouse.click(...point);await frame();};
  const input=p.locator('.caption-editor textarea');
  const controls=p.locator('.caption-tools');
  const preview=p.getByRole('group',{name:'格式预览',exact:true});
  const subscript=controls.getByRole('button',{name:'下标',exact:true});
  const superscript=controls.getByRole('button',{name:'上标',exact:true});
  const one=async n=>{
    await p.keyboard.press('Control+Home');
    for(let i=0;i<n;i++) await p.keyboard.press('ArrowRight');
    await key('Shift+ArrowRight');
  };
  const shot=async name=>{
    if(process.env.QA_DIR)await p.screenshot({path:path.join(process.env.QA_DIR,'caption-16d-'+name+'.png'),scale:'css'});
  };
  const zoom=async (point,pixels)=>{
    await hover(point);await p.keyboard.down('Control');
    await p.mouse.wheel(0,pixels);await p.keyboard.up('Control');
    await p.waitForFunction(z=>z===16?a.editor.zoom===16:Math.abs(a.editor.zoom-z)<.01,pixels<-1000?16:1.875);
    await frame();
  };
  const doc=()=>p.evaluate(()=>a.doc.toJSON());
  const mid=kind=>p.evaluate(kind=>{
    const ed=a.editor, r=ed.svg.getBoundingClientRect();
    const box=kind==='text'?ed.currentScene().textGeom.values().next().value.box:a.doc.arrows.values().next().value;
    const q=ed.toScreen({x:(box.x1+box.x2)/2,y:(box.y1+box.y2)/2});
    return [r.x+q.x,r.y+q.y];
  },kind);
  const download=async action=>{
    const done=p.waitForEvent('download');await action();
    return fs.readFileSync(await (await done).path());
  };
  const open=async (file,ready)=>{
    await key('Control+n');await p.waitForFunction(()=>a.tabs.available());
    const done=p.waitForEvent('filechooser');await key('Control+o');await (await done).setFiles(file);
    await p.waitForFunction(ready);await frame();
  };
  const reopen=async ready=>{
    const buffer=await download(()=>key('Control+s'));
    await open({name:'caption.chemdoc',mimeType:'application/octet-stream',buffer},ready);
  };
  const exported=async()=>{
    await key('Control+e');await p.locator('#export-format').click();
    await p.locator('.format-list .format-row').filter({hasText:/SVG/}).first().click();await frame();
    const svg=await download(()=>p.locator('.dialog .dfoot .primary').click());
    const result=await p.evaluate(source=>{
      const xml=new DOMParser().parseFromString(source,'image/svg+xml');
      return {valid:xml.documentElement.localName==='svg'&&!xml.querySelector('parsererror'),
        runs:[...xml.querySelectorAll('tspan')].map(r=>({s:r.textContent,x:+r.getAttribute('x'),y:+r.getAttribute('y'),
          size:+r.getAttribute('font-size'),font:r.getAttribute('font-family'),weight:r.getAttribute('font-weight'),
          italic:r.getAttribute('font-style'),rotate:r.closest('[transform]')?.getAttribute('transform')}))};
    },svg.toString());
    assert.ok(result.valid);return result.runs;
  };
  const bounds=async()=>{
    const data=await input.evaluate(ta=>{
      const ed=a.editor,t=ed.doc.texts.get(ed.editing.id),pt=ed.toScreen(t);
      const origin=ed.svg.getBoundingClientRect(),view=ed.viewRectScreen();
      const els=[ta,ta.parentElement.querySelector('.caption-tools'),ta.parentElement.querySelector('.caption-preview')];
      const boxes=els.map(e=>e.getBoundingClientRect()).sort((a,b)=>a.top-b.top);
      const issues=[];
      for (const [i,b] of boxes.entries()) {
        if(!b.height || b.left<origin.x-1 || b.right>origin.x+view.width+1 ||
          b.top<origin.y-1 || b.bottom>origin.y+view.height+1 || (i && boxes[i-1].bottom>b.top+1)) issues.push(i);
      }
      const rect=ta.getBoundingClientRect();
      return {issues,offset:[rect.x-origin.x-pt.x,rect.y-origin.y-pt.y],natural:(t.size||ed.doc.styleOf(t).captionSize)*ed.zpx,
        size:parseFloat(getComputedStyle(ta).fontSize),selection:[ta.selectionStart,ta.selectionEnd],
        overflow:ta.scrollHeight-ta.clientHeight,bottom:[ta,els[2]].map(e=>e.scrollHeight-e.clientHeight-e.scrollTop)};
    });
    assert.deepEqual(data.issues,[]);assert.ok(data.size>=11 && data.size<=50);
    return data;
  };
  const menu=async name=>{
    await p.locator('#menubar button').nth(2).click();
    await p.locator('#popups').getByText(name,{exact:true}).click();await frame();
  };
  await p.locator('#emptyState [data-act=draw]').click();await menu('深色模式');await menu('标尺');
  await key('Control+1');await p.locator('#palette .tool[aria-label="文字"]').click();
  const raw='SO4^2-  λ_{em} = 510 nm\nTHF\\_dry L1  ΔE = 12.35 kJ mol^{-1}';
  const shown='SO42−  λem = 510 nm\nTHF_dry L1  ΔE = 12.35 kJ mol−1';
  await p.mouse.click(330,303);await input.waitFor();await p.keyboard.insertText(raw);
  await one(2);
  assert.equal(await subscript.getAttribute('aria-pressed'),'true');
  await subscript.click();assert.deepEqual(await preview.locator('sub').allTextContents(),['em']);
  await subscript.click();assert.deepEqual(await preview.locator('sub').allTextContents(),['4','em']);
  await one(3);assert.ok(await superscript.isDisabled()); // the invisible ^ marker
  await one(4);assert.equal(await superscript.getAttribute('aria-pressed'),'true');
  await superscript.click();assert.deepEqual(await preview.locator('sup').allTextContents(),['−','−1']);
  await superscript.click();assert.deepEqual(await preview.locator('sup').allTextContents(),['2−','−1']);
  await shot('charge');
  await key('Control+Home');await key('Shift+ArrowRight');await key('Shift+ArrowRight');
  await key('Control+b');await controls.getByLabel('选中字符字体').selectOption('Georgia');
  assert.equal(await preview.textContent(),shown);
  assert.equal(await preview.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
  const pair=await preview.locator('.script-pair :is(sub,sup)').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().toJSON()));
  assert.equal(pair.length,2);assert.ok(pair[1].y<pair[0].y && pair[1].x===pair[0].x && pair[1].height>0);
  for(const percent of [100,188,1600]) {
    if(percent!==100)await zoom([355,433],percent===188?-437:-3100);
    const data=await bounds();
    assert.deepEqual(data.selection,[0,2]);assert.equal(data.overflow,0);
    if(percent!==1600) {
      assert.ok(Math.abs(data.size-data.natural)<.01);
      assert.ok(Math.abs(data.offset[0]+5)<1 && Math.abs(data.offset[1]+2)<1);
    } else assert.ok(data.natural>210 && data.size<=50);
    await shot('scale-'+percent);
  }
  await key('Control+Enter');await key('v');await key('Control+0');await click(await mid('text'));
  const chem=p.locator('#inspector').getByRole('checkbox',{name:'化学式格式'});
  await chem.uncheck();await key('Escape');await key('Control+1');await hover(await mid('text'));await key('F2');
  assert.equal(await preview.textContent(),raw);assert.equal(await preview.locator('sub,sup').count(),0);
  await key('Escape');await click(await mid('text'));await chem.check();await frame();await key('Escape');
  const original=(await doc()).texts;
  assert.equal(original[0].text,raw);
  assert.deepEqual(original[0].runs,[{start:0,end:2,bold:true,font:'Georgia'}]);
  await reopen(()=>a.doc.texts.size===1);
  assert.deepEqual((await doc()).texts,original);
  const runs=await exported(),face=runs.find(x=>x.s==='SO'),sub=runs.find(x=>x.s==='4'),charge=runs.find(x=>x.s==='2−');
  assert.ok(face.font.includes('Georgia') && /bold|700/.test(face.weight));
  assert.deepEqual([face.size,sub.size,charge.size],[10,7.2,7.2]);
  assert.ok(sub.x===charge.x && sub.y>face.y && charge.y<face.y);
  assert.equal(runs.map(x=>x.s).join(''),shown.replace('\n',''));
  await hover(await mid('text'));await key('F2');assert.equal(await preview.textContent(),shown);
  await one(2);await subscript.click();await key('Escape');assert.deepEqual((await doc()).texts,original);
  await hover(await mid('text'));await key('F2');
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Input.imeSetComposition',{text:'shui',selectionStart:0,selectionEnd:4});
  assert.equal(await input.inputValue(),'shui');
  await cdp.send('Input.insertText',{text:'水溶液 H2O'});await cdp.detach();await frame();
  assert.equal(await input.inputValue(),'水溶液 H2O');assert.equal(await preview.locator('sub').textContent(),'2');
  await key('Control+Enter');assert.equal((await doc()).texts[0].text,'水溶液 H2O');
  await key('Control+z');assert.deepEqual((await doc()).texts,original);
  await hover(await mid('text'));await key('F2');await input.waitFor();
  const long='start\n'+'H2O λ_{em} 510 nm\n'.repeat(150)+'last';
  await p.keyboard.insertText(long);await key('Control+Home');assert.ok((await preview.textContent()).startsWith('start'));
  await preview.click();await frame();
  assert.ok(await input.evaluate(t=>t===document.activeElement && t.selectionStart===0));
  const pathLabels=[];
  for(let i=0;i<10;i++){
    await key('Tab');pathLabels.push(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')));
    if(pathLabels.at(-1)==='格式预览')break;
  }
  assert.deepEqual(pathLabels,['粗体','斜体','上标','下标','选中字符字体','选中字符颜色','插入科研符号','格式预览']);
  const was=await preview.evaluate(e=>e.scrollTop);
  await key('PageDown');await p.waitForFunction(was=>document.activeElement.scrollTop>was,was);
  await key('Enter');
  assert.ok(await input.evaluate(t=>t===document.activeElement && t.selectionStart===0));
  assert.ok((await input.inputValue())===long);
  await key('Control+End');assert.ok((await preview.textContent()).endsWith('last'));
  assert.ok((await preview.textContent()).length<2049);
  await key('Control+z');assert.equal(await input.inputValue(),raw);assert.equal(await preview.textContent(),shown);
  await key('Control+y');assert.ok((await input.inputValue())===long);
  // A single insertion should remain one operation even when Chromium
  // would otherwise emit a separate input event for every line break.
  const manuscript='begin\n'+'🧪H2O\n'.repeat(16665)+'last';
  await key('Control+a');
  let timer;
  try {
    await Promise.race([p.keyboard.insertText(manuscript),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Multiline insertion timed out')),12000);})]);
  } finally { clearTimeout(timer); }
  await frame();assert.ok((await input.inputValue())===manuscript);
  await key('Backspace');
  const end=await preview.textContent();
  assert.ok(end.length<=2050 && end.isWellFormed() && end.endsWith('las'));
  await key('Control+z');assert.ok((await input.inputValue())===manuscript);
  await key('Control+z');assert.ok((await input.inputValue())===long);
  await key('Escape');assert.deepEqual((await doc()).texts,original);

  // A real file-open path for a rotated and wrapped paragraph, with the
  // same raw characters and a different manuscript font size.
  const drawing=await doc();
  Object.assign(drawing.texts[0],{x:0,y:0,size:16,maxWidth:105,rotation:36,align:'center',lineHeight:1.4});
  await open({name:'rotation.chemdoc',mimeType:'application/octet-stream',buffer:Buffer.from(JSON.stringify(drawing))},
    ()=>a.doc.texts.values().next().value?.rotation===36);
  const rotated=(await doc()).texts;
  await key('v');await key('Control+1');await hover(await mid('text'));await key('F2');
  await zoom([250,588],-3100);await key('Control+End');
  for(const [width,height] of [[640,380],[340,250],[1250,760]]) {
    await p.setViewportSize({width,height});await frame();
    const data=await bounds();assert.deepEqual(data.selection,[raw.length,raw.length]);
    assert.ok(data.bottom.every(v=>Math.abs(v)<2));await shot('rotate-'+width);
  }
  await key('Control+Enter');assert.deepEqual((await doc()).texts,rotated);
  const rotatedRuns=await exported();
  assert.ok(rotatedRuns.some(x=>x.size===16 && x.rotate?.includes('rotate(36')));

  await open(path.join(__dirname,'../examples/reaction-worksheet.chemdoc'),()=>a.doc.arrows.size===1);
  await key('v');
  const inspector=name=>p.locator('#inspector').getByRole('button',{name,exact:true});
  const arrow=await mid('arrow');await click(arrow);
  await inspector('上方条件').click();await input.fill('H2SO4 (cat.)');
  await key('Control+End');await key('ArrowLeft');await key('ArrowLeft');
  for(let i=0;i<3;i++)await key('Shift+ArrowLeft');
  await key('Control+i');assert.deepEqual(await preview.locator('sub').allTextContents(),['2','4']);
  await key('Control+Enter');await key('Escape');await click(arrow);
  await inspector('下方条件').click();await input.fill('甲醇, 60 °C\n2 h, 85.1%');await key('Control+Enter');await key('Escape');
  const bound=async()=>(await doc()).texts.filter(t=>t.arrowAnchor);
  const previous=await bound();await hover(arrow);await p.mouse.down();
  await p.mouse.move(arrow[0]+41,arrow[1]+90,{steps:8});await p.mouse.up();await frame();
  const moved=await bound();assert.equal(moved.length,2);
  for(const t of moved){
    const source=previous.find(x=>x.id===t.id),scale=await p.evaluate(()=>a.editor.zpx);
    assert.ok(Math.abs((t.x-source.x)*scale-41)<.1 && Math.abs((t.y-source.y)*scale-90)<.1);
  }
  await key('Control+d');const copied=await bound();
  assert.equal(copied.length,4);assert.equal(new Set(copied.map(t=>t.arrowAnchor.id)).size,2);
  await key('Control+z');assert.deepEqual(await bound(),moved);
  await key('Control+y');await key('Escape');await reopen(()=>a.doc.arrows.size===2);
  assert.deepEqual(await bound(),copied);
  const output=await exported();assert.equal(output.filter(x=>x.s==='cat' && x.italic==='italic').length,2);
  assert.equal(output.filter(x=>x.s==='2 h, 85.1%').length,2);
  const target=await mid('arrow');await click(target);await zoom(target,-3100);await inspector('上方条件').click();
  assert.equal(await input.inputValue(),'H2SO4 (cat.)');await bounds();await shot('condition');await key('Escape');
  assert.deepEqual(await bound(),copied);
  console.log('PASS 100/188/1600% captions, rich formula/literal preview, rotation, narrow reflow, conditions, movement, duplication, native reopen and SVG');
},{width:1250,height:760,scale:1.25,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
