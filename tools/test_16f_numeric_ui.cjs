// Locale of the browser need not match the notation typed or pasted by the user.
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
probe(async({p,frame})=>{
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const modal=p.locator('.dialog'),ok=modal.locator('.dfoot .primary');
  const state=()=>p.evaluate(()=>a.doc.toJSON());
  await press('6');
  const point=await p.evaluate(()=>{const r=a.editor.svg.getBoundingClientRect();return [r.x+r.width*.4,r.y+r.height*.45];});
  await p.mouse.click(...point);await press('Escape');await press('Control+0');await press('v');
  const original=await state();
  assert.equal(original.atoms.length,6);
  const turn=modal.locator('[data-turn-angle]');
  const line=()=>p.evaluate(()=>{
    const bond=[...a.doc.bonds.values()][0],u=a.doc.atoms.get(bond.a),v=a.doc.atoms.get(bond.b);
    const ed=a.editor,r=ed.svg.getBoundingClientRect(),pt=ed.toScreen({x:(u.x+v.x)/2,y:(u.y+v.y)/2});
    return {x:pt.x+r.x,y:pt.y+r.y,angle:Math.atan2(v.y-u.y,v.x-u.x)};
  });
  const before=await line();
  await p.mouse.click(before.x,before.y);await press('Control+r');
  await modal.locator('.precise-turn select').selectOption('turn');await turn.waitFor();
  const aligned=await turn.evaluate(input=>{
    const label=input.closest('label'),text=[...label.childNodes].find(t=>t.nodeType===3&&t.data.includes('°'));
    const range=document.createRange();range.selectNodeContents(text);
    const unit=range.getBoundingClientRect(),r=input.getBoundingClientRect();
    const select=label.closest('.fine-row').querySelector('select').getBoundingClientRect(),center=b=>b.y+b.height/2;
    return [unit.left-r.right,Math.abs(center(r)-center(unit)),Math.abs(center(r)-center(select))];
  });
  assert.ok(aligned[0]>=1&&aligned[0]<=20&&aligned[1]<4&&aligned[2]<3,JSON.stringify(aligned));
  for(const text of ['1,5.5','1.2,3','-','1e','3e999','12abc','360,1']){
    await turn.fill(text);await frame();assert.equal(await ok.isDisabled(),true,text);
    assert.deepEqual(await state(),original);
  }
  await turn.fill('1,5');await press('ArrowUp');assert.equal(await turn.inputValue(),'2,5');
  assert.equal(await turn.getAttribute('aria-valuenow'),'2.5');
  await turn.selectText();await p.keyboard.type('-2,5');await press('Enter');await modal.waitFor({state:'detached'});
  const delta=(await line()).angle-before.angle;
  assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI+2.5)<1e-6);
  await press('Control+z');assert.deepEqual(await state(),original);

  const specs={bondLength:[2,300],lineWidth:[.05,20],boldWidth:[.1,40],marginWidth:[0,40],
    hashSpacing:[.3,40],headLength:[.1,200],headWidth:[.1,200]};
  const edit=async()=>{
    const label=await p.evaluate(async()=>(await import('./js/locale-core.js')).tr('编辑样式参数…'));
    await press('Control+Shift+p');await p.locator('.cmd-query input').fill(label);await frame();await press('Enter');
    await modal.locator('.style-parameters select').first().selectOption('cm');
  };
  for(const end of [0,1]){
    await edit();
    const head=modal.locator('[data-param=headLength]'),bound=end?'aria-valuemax':'aria-valuemin';
    const over=Number(await head.getAttribute(bound))+(end?.0001:-.0001);
    await head.fill(String(over).replace('.',','));await ok.click();await frame();
    assert.equal(await head.getAttribute('aria-invalid'),'true');
    assert.ok(await modal.locator('.err').innerText());assert.deepEqual(await state(),original);
    for(const key of Object.keys(specs)){
      const input=modal.locator('[data-param='+key+']');
      await input.fill((await input.getAttribute(bound)).replace('.',','));
      assert.equal(await input.getAttribute('aria-invalid'),null,key);
    }
    await ok.click();await modal.waitFor({state:'detached'});
    const s=await p.evaluate(()=>a.doc.style);
    for(const [k,ends] of Object.entries(specs))assert.equal(s[k],ends[end],k);
    await press('Control+z');assert.deepEqual(await state(),original);
  }
  console.log('Editor angle units, decimal entry, invalid input, 14 exact cm limits, out-of-range and undo verified.');
},{width:1130,height:805,scale:1.25,locale:'de-DE',secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
