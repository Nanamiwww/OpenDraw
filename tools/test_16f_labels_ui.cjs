// Draw para-xylene from the ring tool. Use the real canvas shortcuts,
// menu, file chooser and SVG exporter. Inspect coordinates and saved state.
const assert=require('node:assert/strict'),probe=require('./browser-local.cjs');
const path=require('node:path'),fs=require('node:fs/promises');
const destination=process.env.OD16F_PROOF;
probe(async({p,frame})=>{
  const area=await p.locator('.canvas-svg').boundingBox(), m=p.mouse,k=p.keyboard;
  const blank=()=>m.move(area.x+24,area.y+35);
  const key=async s=>{await k.press(s);await frame();};
  const point=async xy=>{await m.move(...xy);await frame();};
  const pick=async(pos,extra=false)=>{
    if(extra)await k.down('Shift');
    await m.click(...pos);
    if(extra)await k.up('Shift');
    await frame();
  };
  const state=()=>p.evaluate(async()=>{
    const {analyze}=await import('./js/chem.js');
    const d=a.doc,e=a.editor,r=e.svg.getBoundingClientRect(),at=[...d.atoms.values()];
    const xy=q=>{const pt=e.toScreen(q);return [r.x+pt.x,r.y+pt.y];};
    return {n:at.length,pos:at.map(xy),doc:d.toJSON(),u:a.history.undoStack.length,sel:[...e.sel.atoms],
      pending:!!a.history.pending,labels:at.filter(x=>x.label||x.el!=='C').map(x=>x.label||x.el),
      smiles:io.identifiers(d)?.smiles,issues:[...analyze(d).info].filter(([,v])=>v.warn||v.err).length};
  });
  const same=async prior=>{
    const s=await state();
    assert.deepEqual(s.doc,prior.doc);assert.equal(s.u,prior.u);assert.ok(!s.pending);
  };
  const capture=async n=>{
    if(destination)await p.screenshot({path:path.join(destination,n+'.png')});
  };
  const save=async(name,svg=false)=>{
    if(svg){await key('Control+e');await p.locator('#export-format').selectOption('svg');await frame();}
    const d=p.waitForEvent('download');
    if(svg)await p.locator('.dialog .dfoot .primary').click();else await key('Control+Shift+s');
    const bytes=await fs.readFile(await(await d).path());await frame();
    if(destination)await fs.writeFile(path.join(destination,name+(svg?'.svg':'.chemdoc')),bytes);
    return bytes;
  };
  await blank();await key('b');await pick([area.x+area.width*.35,area.y+area.height*.44]);await blank();await key('v');
  const base=await state();assert.equal(base.n,6);
  await point(base.pos[0]);await key('Shift+o');await same(base);
  await key('1');const branch=await state();assert.equal(branch.n,7);
  await key('o');await same(branch);
  await point(base.pos[3]);await key('1');
  const para=await state();assert.equal(para.smiles,'Cc1ccc(C)cc1');
  await pick(para.pos[6]);await pick(para.pos[7],true);
  const selected=await state();assert.equal(selected.sel.length,2);
  await key('n');const amine=await state();
  assert.deepEqual(amine.labels,['N','N']);assert.equal(amine.smiles,'Nc1ccc(N)cc1');assert.equal(amine.issues,0);
  assert.equal(amine.u,para.u+1);assert.deepEqual(amine.sel,selected.sel);
  await capture('diamine');
  await blank();await key('Shift+o');const ether=await state();
  assert.deepEqual(ether.labels,['OMe','OMe']);assert.equal(ether.issues,0);
  assert.equal(ether.u,amine.u+1);await key('Control+z');await same(amine);
  await key('Control+y');await same(ether);
  await key('Escape');await pick(para.pos[6]);await pick(para.pos[1],true);
  const reject=await state();await blank();await key('f');
  await same(reject);assert.deepEqual((await state()).sel,reject.sel);
  await key('Escape');await key('Control+a');const all=await state();await key('n');await same(all);
  await key('Escape');await capture('dimethoxy');
  const doc=await save('dimethoxy'),svg=await save('dimethoxy',true);
  await key('Control+n');const chooser=p.waitForEvent('filechooser');await k.press('Control+o');
  await(await chooser).setFiles({name:'dimethoxy.chemdoc',buffer:doc,mimeType:'application/octet-stream'});
  await probe.until(p,()=>a.doc.atoms.size===8&&!a.history.pending);await frame();
  assert.deepEqual((await state()).doc,ether.doc);
  assert.deepEqual(await save('dimethoxy-reopened',true),svg);
  await key('Control+a');await key('Control+Shift+p');
  await p.locator('.cmd-query input').fill('展开缩写基团');await frame();await key('Enter');
  const full=await state();
  assert.equal(full.n,10);assert.deepEqual(full.labels,['O','O']);assert.equal(full.issues,0);
  assert.equal(full.smiles,ether.smiles);await key('Escape');await capture('expanded');
  await save('expanded');await save('expanded',true);

  // Select two different atom labels. The short placeholder must leave
  // the scope visible and Enter must remain an explicit, single edit.
  await key('Control+0');
  const fitted=await state(),{atoms,bonds}=fitted.doc;
  const oxygen=atoms.findIndex(t=>t.el==='O');
  const end=atoms.findIndex(t=>t.el==='C'&&bonds.filter(b=>b.a===t.id||b.b===t.id).length===1);
  await pick(fitted.pos[oxygen]);await pick(fitted.pos[end],true);
  const mixed=await state(),panel=p.locator('#inspector');
  const label=panel.getByRole('textbox',{name:'元素或标签',exact:true});
  assert.equal(await label.getAttribute('placeholder'),'多个值');
  assert.match(await label.getAttribute('aria-description'),/回车/);
  assert.equal(await label.getAttribute('title'),await label.getAttribute('aria-description'));
  assert.equal(await panel.locator('.scope-note').first().textContent(),'新值将应用于所选 2 个原子');
  await label.press('Enter');await frame();await same(mixed);
  await label.fill('N');await label.press('Enter');await frame();
  const changed=await state();assert.equal(changed.u,mixed.u+1);
  assert.deepEqual(changed.doc.atoms.filter(t=>t.el==='N').map(t=>t.id).sort(),mixed.sel.slice().sort());
  await key('Control+z');await same(mixed);

  // A mixed font still exposes the font list and its accessible name.
  const captions=await p.evaluate(async()=>{
    const d=new D();
    d.addText(-30,0,'1a',{font:'Arial'});d.addText(30,0,'2a',{font:'Times New Roman'});
    return (await import('./js/native-file.js')).nativeText(d);
  });
  const open=p.waitForEvent('filechooser');await k.press('Control+o');
  await(await open).setFiles({name:'captions.chemdoc',buffer:Buffer.from(captions),mimeType:'application/octet-stream'});
  await probe.until(p,()=>a.doc.texts.size===2&&!a.history.pending);
  await key('Control+a');
  const font=panel.getByRole('combobox',{name:'段落字体',exact:true});
  assert.equal(await font.getAttribute('placeholder'),'混合');
  assert.equal(await font.getAttribute('title'),'多个值');
  assert(await font.evaluate(f=>f.list.options.length>1));
  await font.fill('Arial');await font.press('Tab');await frame();
  const fonts=()=>p.evaluate(()=>[...a.doc.texts.values()].map(t=>t.font));
  assert.deepEqual(await fonts(),['Arial','Arial']);
  await key('Control+z');assert.deepEqual(await fonts(),['Arial','Times New Roman']);
  console.log(JSON.stringify({start:para.smiles,amine:amine.smiles,ether:ether.smiles,expanded:full.smiles,
    checks:['shortcut','invalid attachment','batch rollback','undo','redo','whole selection','reopen','SVG','mixed labels','mixed fonts']}));
},{width:1330,height:865,scale:1.25,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
