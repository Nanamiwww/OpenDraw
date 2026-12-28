const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  const draw=async(ss,breakAt)=>{
    await p.evaluate(({ss,breakAt})=>{
      a.tabs.create({name:'Reaction'});
      ss.forEach((s,i)=>io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:i*190,y:58}}));
      a.doc.addArrow((breakAt-1)*190+60,58,breakAt*190-60,58);
      a.editor.clearSelection();a.editor.fit();a.ui.refresh();
      a.queueFileSave=async o=>{window.saved=o.data;return 'example';};
    },{ss,breakAt});await frame();
  };
  const shot=async key=>{if(process.env.QA_DIR)await p.locator('.rx-dialog').screenshot({path:path.join(process.env.QA_DIR,key+'.png'),scale:'css'});};
  const board=p.locator('.rx-map-board'),foot=p.locator('.rx-dialog .dfoot button');
  const open=async()=>{
    await p.locator('#menubar button').filter({hasText:'分析'}).click();
    await p.locator('#popups .mi-label').getByText('反应分析',{exact:true}).hover();
    await p.getByText('反应原子映射…',{exact:true}).click();
    await board.waitFor({timeout:16000});await frame();
  };
  const list=['CCO','CC(=O)N','CC(F)CCl','C[SiH3]','CI','CBr','COP','CCSS','CCl','C(F)(F)F'];
  await draw([...list,...list],list.length);
  await open();await shot('reaction-grid');
  await foot.nth(2).click();
  const stats=await p.evaluate(()=>{
    const doc=document.createElement('div');
    const svg=new DOMParser().parseFromString(saved,'image/svg+xml').documentElement;
    doc.append(svg);document.body.append(doc);
    const results=[...document.querySelectorAll('.rx-map-board')].map(root=>{
      const rect=root.getBoundingClientRect();
      const labels=[...root.querySelectorAll(':scope > text')].map(el=>el.getBoundingClientRect());
      const bad=labels.filter((b,i)=>b.left<rect.left-1||b.right>rect.right+1||b.top<rect.top-1||b.bottom>rect.bottom+1||
        labels.slice(0,i).some(c=>c.right>b.left&&c.left<b.right&&c.bottom>b.top&&c.top<b.bottom));
      return {labels:labels.length,bad:bad.length,count:root.querySelectorAll(':scope > svg').length};
    });
    doc.remove();return results;
  });
  assert.equal(stats.length,2);
  assert(stats.every(r=>r.labels>=20&&r.bad===0&&r.count===20),JSON.stringify(stats));
  const controls=p.locator('.rx-map-controls button'),scheme=p.locator('.rx-scheme');
  await controls.nth(1).click();await frame();assert(await scheme.evaluate(e=>e.scrollHeight<=e.clientHeight+1));
  await controls.nth(2).click();await frame();assert(await scheme.evaluate(e=>e.scrollHeight>e.clientHeight));
  await foot.last().click();
  await draw(['CC(=O)O','CCO','CC(=O)OCC','O'],2);
  const initial=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  await open();await p.locator('.rx-bar select').selectOption('1');
  const atoms=board.locator('[data-id]');
  await atoms.nth(6).click();await atoms.nth(10).click();await board.waitFor();
  assert((await board.textContent()).includes('•'));
  await controls.last().click();
  const locked=p.locator('.rx-atom-pairs input:checked');
  assert.equal(await locked.count(),1);
  await foot.last().click();await open();assert.equal(await locked.count(),1);
  await shot('reaction-pairs');
  await locked.click();await board.waitFor();assert.equal(await locked.count(),0);
  assert(!(await board.textContent()).includes('•'));
  await p.locator('.rx-atom-pairs input').first().click();await board.waitFor();assert.equal(await locked.count(),1);
  const row=p.locator('.rx-atom-pairs tbody tr[tabindex="0"]');
  assert.equal(await row.count(),1);
  assert.equal(await locked.evaluate(n=>document.activeElement===n),true);
  await p.keyboard.press('End');
  assert.equal(await row.evaluate(n=>n.sectionRowIndex),6);
  await p.keyboard.press('ArrowUp');
  assert.equal(await row.evaluate(n=>n.sectionRowIndex),5);
  await row.focus();await p.keyboard.press('Space');await board.waitFor();
  assert.equal(await locked.count(),2);
  assert.equal(await row.evaluate(n=>n.sectionRowIndex),5);
  assert(await row.evaluate(n=>n===document.activeElement));
  await p.keyboard.press('Home');await frame();
  assert(await row.evaluate(n=>n.getBoundingClientRect().top>=n.closest('table').querySelector('th').getBoundingClientRect().bottom-1));
  await foot.last().click();assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),initial);
  await p.evaluate(()=>a.doc.touchGeometry());await open();assert(!(await board.textContent()).includes('•'));
  await foot.last().click();
  console.log('20-component mapping: no preview or SVG overlap. Zoom, pairs, in-memory pins and revision invalidation passed.');
},{width:960,height:600,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1;});
