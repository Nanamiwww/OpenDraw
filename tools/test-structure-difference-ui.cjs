const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
 const dlg=p.locator('.dialog'),body=dlg.locator('.diff-view'),rows=body.locator('tbody tr');
 const key=async s=>{await p.keyboard.press(s);await frame();};
 const btn=s=>dlg.getByRole('button',{name:s,exact:true});
 const shot=async s=>{if(out)await dlg.screenshot({path:path.join(out,'difference-'+s+'.png')});};
 const menu=async(title,...labels)=>{
   await p.locator('#menubar button').getByText(title,{exact:true}).click();
   for(const [i,label] of labels.entries()){
    const item=p.locator('#popups .mi-label').getByText(label,{exact:true});
    if(i<labels.length-1)await item.hover();else await item.click();
   }
   await frame();
 };
 const grab=async(type,name)=>{
   const d=p.waitForEvent('download');await btn('导出 '+type+'…').click();const file=await d;
   if(out)await file.saveAs(path.join(out,'difference-'+name+'.'+type.toLowerCase()));
   return fs.readFile(await file.path(),'utf8');
 };
 await p.evaluate(()=>{
   for(const [i,s] of ['COc1ccc(Br)cc1','COc1cc(Br)ccc1','COc1ccc(Cl)cc1'].entries())
     io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:250*i,y:0}});
   a.editor.fit();a.ui.refresh();
 });
 const original=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
 await menu('结构','系列与聚合物设计','结构差异…');
 assert.match(await body.innerText(),/位置异构体/);
 await rows.filter({hasText:'成键'}).click();assert.equal(await rows.locator('[aria-selected=true]').count(),0);
 assert.equal(await body.locator('tbody tr[aria-selected=true]').count(),1);
 await btn('全部变化').click();await body.locator('input').check();await frame();await shot('position');
 const svg=await grab('SVG','position'),tsv=await grab('TSV','position');
 for(const data of [svg,tsv]){assert.match(data,/位置异构体/);assert.match(data,/成键/);assert.match(data,/断键/);}
 await body.locator('select').last().selectOption('2');await frame();
 assert.equal(await rows.count(),1);assert.match(await rows.innerText(),/元素.*Br.*Cl/);
 await shot('element');await btn('定位结构').click();await frame();
 assert.deepEqual(await p.evaluate(()=>[...a.editor.selectedAtomIds()].map(i=>a.doc.atoms.get(i).el).sort()),['Br','Cl']);
 assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),original);
 await key('Control+n');
 await p.evaluate(()=>{
    io.addMolToDoc(a.doc,io.smilesToMol('O=C(O)c1cccc(Br)c1-c1c(Br)cccc1C(=O)O'));
    a.editor.fit();a.ui.refresh();
 });
 const apply=async s=>{
    await menu('结构','轴、螺旋与平面手性…');
    await p.locator('[data-axis="'+s+'"]').click();await dlg.locator('.dfoot .primary').click();await frame();
 };
 const history=()=>menu('文件','历史与恢复','本机历史记录…');
 await apply('Ra');await history();await dlg.locator('.history-pane input[type=text]').fill('nonpublic-snapshot-label');
 await btn('保存快照').click();
 const compare=btn('与当前版本比较…');
 await p.waitForFunction(()=>!a.ui.modal.dlg._primary.disabled).catch(async e=>{
    console.error(await dlg.innerText(),await p.evaluate(()=>[a.doc.atoms.size,a.recSession,a.ui.modal.dlg._primary.outerHTML]));throw e;
 });
 assert.ok(await compare.isEnabled());await key('Escape');
 await apply('Sa');const changed=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
 await history();await compare.click();await frame();
 assert.match(await body.innerText(),/构型声明[\s\S]*Rₐ[\s\S]*Sₐ/);
 assert.match(await body.innerText(),/立体化学不同/);
 assert.equal(await body.locator('.diff-figure svg > g:first-child line').count(),2);
 assert.equal(await body.locator('.diff-figure svg > g:first-child circle').count(),4);
 assert.ok(await body.locator('input').last().isChecked());
 await shot('snapshot');await body.locator('input').last().uncheck();await frame();
 assert.equal(await rows.count(),1);await body.locator('input').last().check();await frame();
 const diff=await grab('TSV','snapshot');
 assert.match(diff,/Rₐ\tSₐ/);assert.ok(!diff.includes('nonpublic-snapshot-label'));
 await key('Escape');assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),changed);
 await key('Control+z');await history();await compare.click();await frame();
 assert.equal(await rows.count(),0);
 console.log('Positional isomers, changed attachment and atom, selection, SVG and TSV. Snapshot Ra to Sa, private label excluded, undo back to original verified.');
},{width:1110,height:750,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
