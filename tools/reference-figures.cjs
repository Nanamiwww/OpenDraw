// Additional reference pictures for chapters 15, 24, 27 and 35.
async function clean(k,what='.dialog') {
  await k.p.mouse.move(1,1);await k.p.evaluate(()=>document.activeElement?.blur());
  await k.alone(what);
  await k.style(what+' {box-shadow:none!important}');
}
async function salt(k,by){
  await k.x(()=>{
    const doc=new D(),rec=doc.addRecord('Salt-01',[['Batch','B01']]);
    doc.addAtom(0,0,{el:'Na',charge:1,rec:rec.id});
    doc.addAtom(28,0,{el:'Cl',charge:-1,rec:rec.id});
    a.replaceDoc(doc);a.editor.selectAll();a.ui.showExport();
  });
  await k.p.locator('#export-format').selectOption('sdf');
  await k.p.locator('#export-records').selectOption(by);
  await k.p.locator('.exchange-check summary').waitFor();
  await clean(k);
  return k.dialogFigure(['#export-format','#export-records','#export-mol']);
}
async function workbench(k,bio){
  await k.open(bio?'rule-20-biochemical.chemdoc':'rule-20.chemdoc');
  await k.p.keyboard.press('Control+k');
  const list=k.p.locator('.nw-list[aria-busy=false]');
  await list.waitFor({timeout:30000});
  if(bio)await k.p.locator('.nw-settings select').nth(1).selectOption('biochemical');
  await list.waitFor({timeout:30000});
  await k.p.locator('.nw-name[lang=en]').waitFor();
  await clean(k);
  const m=await k.rect('.dialog'),marks=[];
  const top=async(q,i=0)=>{const b=await k.rect(q,i);marks.push({at:[b.cx,b.y-4],side:'top'});};
  const edge=async(side,q,i=0)=>{const b=await k.rect(q,i);marks.push({at:[side==='right'?m.r-12:m.x+12,b.cy],side});};
  if(!bio)await edge('left','.nw-settings');
  await top('.nw-settings select',1);
  if(bio)await edge('left','.nw-row');
  else{
    await top('.nw-settings input');
    await edge('right','.nw-detail .nw-actions');
  }
  await edge('right','.nw-detail .nw-actions',1);
  if(!bio){
    await edge('right','.nw-mark');
    await edge('left','.nw-dialog .dfoot button');
  }
  return {clip:m.box,left:40,right:40,top:40,marks};
}
async function template(k){
  await k.open('aspirin.chemdoc');
  await k.select();
  await k.p.locator('#palette [data-action=templates]').click();
  await k.p.locator('.tp-search').fill('NDI');
  await k.p.locator('.tp-pick').first().waitFor();
  await k.p.mouse.move(1,1);
  await k.alone('.tplpop');await k.style('.tplpop {box-shadow:none!important}');
  const m=await k.rect('.tplpop'),b=await k.rect('.tp-search'),t=await k.rect('.tp-pick'),f=await k.rect('.tp-foot button');
  return {clip:m.box,left:40,right:40,marks:[{at:[m.x+6,b.cy]},{at:[m.x+6,t.cy]},{at:[m.r-6,f.cy],side:'right'}]};
}
module.exports={templates:template,workbench:k=>workbench(k,false),bio:k=>workbench(k,true),
  sdf:k=>salt(k,'record'),sdfSplit:k=>salt(k,'fragment')};
