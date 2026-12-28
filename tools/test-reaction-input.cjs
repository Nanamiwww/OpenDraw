const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const pathRx=path.resolve(__dirname,'../examples/esterification.rsmi');
require('./browser-local.cjs')(async({p,frame,closeSavedTab})=>{
  const original=(await fs.readFile(pathRx,'utf8')).trim();
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const type=async s=>{await press('Control+i');await p.locator('.dialog textarea').fill(s);await press('Enter');};
  const load=async(file,n)=>{
    await p.waitForFunction(()=>a.tabs.available()); // (a dialog or a save may still be closing)
    const done=p.waitForEvent('filechooser');await press('Control+o');await(await done).setFiles(file);
    await p.waitForFunction(n=>a.doc.atoms.size===n,n,{timeout:4800});await frame();
  };
  const saved=async()=>{
    const done=p.waitForEvent('download',{timeout:5500});await press('Control+s');
    return fs.readFile(await(await done).path());
  };
  const snap=async()=>p.evaluate(()=>JSON.parse(JSON.stringify(a.doc.toJSON())));
  const shot=async name=>{if(process.env.OD_VIEW_PROOF)await p.screenshot({path:path.join(process.env.OD_VIEW_PROOF,name+'.png')});};
  const button=name=>p.getByText(name,{exact:true}).first();
  const show=async()=>{
    await button('分析').click();await button('反应分析').hover();await button('反应原子映射…').click();
    await p.locator('.rx-map-board').waitFor({timeout:4600});await frame();
  };
  const copy=async()=>{
    await p.evaluate(()=>window.clip='');await button('复制反应 SMILES').click({timeout:3400});
    return p.evaluate(()=>window.clip);
  };
  const close=async()=>{await p.locator('.rx-dialog .dfoot button').last().click();await frame();};
  await p.evaluate(()=>{be.copyText=async s=>window.clip=s;});
  await type(original);
  const doc=await snap();
  assert.equal(doc.arrows.length,1);assert.equal(doc.atoms.length,14);
  assert.deepEqual(doc.texts.map(t=>t.text),['+','+']);
  for(const t of doc.texts)assert(Math.abs(t.y+t.size*.58-doc.arrows[0].y1)<.5);
  assert.deepEqual(doc.arrows[0].rxn.map(side=>side.map(p=>p[1])),[[1,2,3,4,5,6,7],[],[1,2,3,7,6,5,4]]);
  await press('Control+z');assert.equal((await snap()).atoms.length,0);
  await press('Control+y');assert.deepEqual((await snap()).arrows,doc.arrows);
  await press('Control+a');await press('Control+2');await shot('reaction-paper');
  assert.equal(await p.locator('.ins-head').innerText(),'已选 7 项');
  assert.equal(await p.locator('.ins-head .ins-title').getAttribute('title'),'4 个结构、2 段文字、1 个箭头');
  await show();assert.equal(await copy(),original);
  await button('原子对应').click();await frame();
  assert.equal(await p.locator('.rx-data input:checked').count(),7);
  assert.match(await p.locator('.rx-status').innerText(),/7 对原子/);
  assert.doesNotMatch(await p.locator('.rx-status').innerText(),/·/);await shot('reaction-stored');
  await button('清除固定').click();
  await p.waitForFunction(()=>document.querySelectorAll('.rx-bar select option').length===2);
  await button('恢复原始映射').click();assert.equal(await copy(),original);
  await close();
  const bytes=await saved();
  await closeSavedTab();await load({name:'reaction.chemdoc',mimeType:'application/json',buffer:bytes},14);
  await show();assert.equal(await copy(),original);await close();
  await press('Control+a');await press('Control+d');
  const two=await snap();assert.equal(two.arrows.length,2);
  const [one,other]=two.arrows.map(r=>r.rxn.flat().map(v=>v[0]));
  assert(!one.some(id=>other.includes(id)));
  await show();assert.equal(await copy(),original);await close();
  await press('Control+z');await press('Control+w');
  await load(pathRx,14);await show();assert.equal(await copy(),original);await close();
  await press('Control+e');
  const format=p.locator('.xdlg select').first(),tip=p.locator('.xdlg .hint');
  for(const f of ['cdxml','mol','sdf','smi']){
    await format.selectOption(f);assert.match(await tip.innerText(),/原子映射.*反应 SMILES/);
  }
  await format.selectOption('svg');assert.doesNotMatch(await tip.innerText(),/原子映射/);
  await press('Escape');
  await press('Control+n');
  const sm='[CH3:31][CH2:2][OH:88]>O.CC>[CH3:31][CH2:2][OH:88]';
  await type(sm);
  await show();assert.equal(await p.locator('.rx-roles select').evaluateAll(nodes=>nodes.filter(s=>s.value==='agent').length),2);
  const value=await copy();assert.match(value,/>O.CC>/);assert.match(value,/:88\]/);
  assert.equal(value.split('>')[0],value.split('>')[2]);await close();
  const before=await snap();
  for(const s of ['[CH3:1][OH:1]>>CO','[CH4:1234]>>[CH4:1234]','[13CH4:2]>>[CH4:2]','[OH2:22]>>[CH4:22]','CC>>CO'+'\nCC>>','CC>O>','C>.O>C','[CH3:1]C>[OH2:4]>[CH3:1]C']){
    await type(s);assert((await p.locator('.dialog .err').innerText()).trim());
    await press('Escape');assert.deepEqual(await snap(),before);
  }
  const more=await p.evaluate(async()=>{
    const {reactionDrawing,containsReaction}=await import('./js/reaction-input.js');
    const pure=['[CH3:10][C@@H:202]([OH:57])[C:88]([OH:8])=[O:111]','[F:8]/[CH:30]=[CH:5]/[Cl:100]','[cH:33]1ccccc1','[2H:2]CO'];
    const doc=reactionDrawing(pure.map(s=>s+'>>'+s)).doc;
    return [doc.arrows.size,doc.atoms.size,containsReaction(['N->[Zn+2](<-N)(<-N)<-O']),containsReaction(['C molecule > 10'])];
  });
  assert.deepEqual(more,[4,38,false,false]);
  // An oxygen deficit in one step and a surplus in the next must never
  // cancel each other out just because both arrows point to the right.
  const table=p.locator('.lab-view tbody tr');
  const openTable=async()=>{
    await button('分析').click();await button('反应分析').hover();await button('反应计量表…').click();
    await table.first().waitFor();await frame();
    return table.evaluateAll(rs=>rs.map(r=>r.querySelector('select').value));
  };
  const closeTable=async()=>{await p.locator('.lab-dialog .dfoot button').last().click();await frame();};
  const clickArrow=async index=>{
    await press('v');await press('Escape');await press('Control+0');
    const target=await p.evaluate(i=>{
      const ed=a.editor,b=ed.svg.getBoundingClientRect(),r=[...a.doc.arrows.values()][i];
      const q=ed.toScreen({x:(r.x1+r.x2)/2,y:(r.y1+r.y2)/2});
      return [b.x+q.x,b.y+q.y];
    },index);
    await p.mouse.click(...target);await frame();
    assert.deepEqual(await p.evaluate(()=>[a.editor.sel.arrows.size,a.editor.sel.atoms.size]),[1,0]);
  };
  await clickArrow(0);
  assert.deepEqual((await openTable()).sort(),['in','omit','omit','out']);
  await closeTable();
  await press('Control+n');
  await type('[CH3:11][CH3:12]>>[CH3:11][CH2:12]O 1\nCO>>C 2');
  await clickArrow(0);
  await show();
  const roles=await p.locator('.rx-roles select').evaluateAll(nodes=>nodes.map(n=>n.value));
  assert.deepEqual(roles,['in','out','omit','omit']);
  await close();
  assert.deepEqual(await openTable(),roles);
  for(const i of [0,1])await table.nth(i).locator('.lab-amount').fill('11');
  for(const i of [2,3])assert(await table.nth(i).locator('.lab-amount').isDisabled());
  assert.match(await p.locator('.lab-status').innerText(),/两侧不守恒.*O/);
  assert.equal(await table.nth(1).locator('td').last().innerText(),'—');
  assert(await p.locator('.lab-dialog .dfoot button').first().isDisabled());
  await table.nth(0).locator('select').first().selectOption('omit');await closeTable();
  await clickArrow(1);
  assert.deepEqual(await openTable(),['omit','omit','in','out']);
  await closeTable();await clickArrow(0);
  assert.deepEqual(await openTable(),['omit','out','omit','omit']);
  assert.equal(await table.nth(1).locator('.lab-amount').inputValue(),'11');
  await closeTable();
  // Drawings without source records need an explicit step selection.
  await p.evaluate(()=>{for(const r of a.doc.arrows.values())delete r.rxn;a.doc.touch();});
  assert.deepEqual(await openTable(),Array(4).fill('omit'));
  assert.match(await p.locator('.lab-info').innerText(),/框选当前步骤/);await closeTable();
  console.log('Reaction import via keyboard, native save/reopen, copy and .rsmi. Verified imported map, agents, isotopes, stereochemistry, remapping, failure rollback.');
},{width:1348,height:854,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
