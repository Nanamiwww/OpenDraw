// Current editor menus and panels. Always launch through the same isolated
// browser and bundled examples as the rest of the guide.
const assert=require('node:assert/strict');
async function single(k,target){
  await k.p.locator(target).first().waitFor({timeout:4800});
  await k.still();await k.alone(target);
  return {clip:(await k.rect(target)).box};
}
module.exports={
  grid:async k=>{
    await k.open('series.chemdoc');
    await k.x(()=>{a.editor.selectAll();a.ui.refresh();a.ui.menuActions().find(i=>i.cmd==='grid').run();});
    const {clip}=await single(k,'.dialog');
    const cols=await k.rect('.grid-inputs input'),gap=await k.rect('.grid-inputs input',1),action=await k.rect('.dfoot .primary');
    return {clip,left:40,top:40,bottom:40,marks:[
      {at:[clip[0]+11,cols.cy]},
      {at:[gap.cx,clip[1]+8],side:'top'},
      {at:[action.cx,action.b+4],side:'bottom'}]};
  },
  languages:async k=>{
    await k.p.locator('#menubar button').nth(2).click();
    await k.p.locator('#popups .mi-label').filter({hasText:/Language…$/i}).first().click();
    return single(k,'.dialog');
  },
  table:async k=>{
    await k.x(()=>a.ui.showPeriodicTable());
    return single(k,'.dialog');
  },
  switcher:async k=>{
    for(const f of ['aspirin','spectra','series','ndi-series','esterification'])await k.open(f+'.chemdoc');
    await k.p.keyboard.press('Control+Shift+L');
    const m=await single(k,'.doc-switcher');
    assert((await k.p.locator('.doc-switcher').innerText()).includes('aspirin'));
    return m;
  },
  text:async k=>{
    await k.x(()=>{
      a.editor.setZoom(2.2);
      const t=a.doc.addText(0,0,'2a (85%)',{chem:false,align:'center',runs:[{start:0,end:2,bold:true},{start:4,end:7,color:'#22659a'}]});
      a.editor.editText(t.id);a.editor.editing.input.setSelectionRange(0,2);
    });
    await k.still();await k.alone('.caption-editor');
    const b=await Promise.all(['.caption-tools','.text-edit','.caption-preview'].map(s=>k.rect(s)));
    const x=Math.min(...b.map(a=>a.x))-6,y=Math.min(...b.map(a=>a.y))-6;
    assert(x>=0&&y>=0);
    return {clip:[x,y,Math.max(...b.map(a=>a.r))-x+6,Math.max(...b.map(a=>a.b))-y+6]};
  },
  viewdata:async k=>{
    await k.open('aspirin.chemdoc');await k.select();await k.still();
    const panel=k.p.locator('#inspector');
    await k.p.locator('#ins-tab-data').click();
    await panel.getByRole('button',{name:await k.tr('添加字段'),exact:true}).click();
    const {clip}=await single(k,'#inspectorFloat');
    const tab=await k.rect('#ins-tab-data'),key=await k.rect('.ditem input:visible'),value=await k.rect('.ditem textarea:visible');
    const ok=await k.rect(panel.getByRole('button',{name:await k.tr('完成'),exact:true}));
    return {clip,left:40,right:40,r:10,
      marks:[{at:[clip[0]+clip[2]-8,tab.cy],side:'right'},...[key,value,ok].map(b=>({at:[clip[0]+7,b.cy]}))]};
  },
  bond:async k=>{
    await k.open('aspirin.chemdoc',3);
    await k.place(3,450,350);
    const pos=await k.x(()=>{
      const b=[...a.doc.bonds.values()].find(b=>b.order===2),u=a.doc.atoms.get(b.a),v=a.doc.atoms.get(b.b);
      const r=a.editor.svg.getBoundingClientRect(),q=a.editor.toScreen({x:(u.x+v.x)/2,y:(u.y+v.y)/2});
      return [r.left+q.x,r.top+q.y];
    });
    await k.p.mouse.click(...pos,{button:'right'});
    const labels=['立体键与线型','双键位置','删除键'];
    await (await k.entry(labels[0])).hover({timeout:3500});
    await k.p.locator('#popups .menu').nth(1).waitFor({timeout:3500});
    await k.still();await k.alone('#popups');
    const a=await k.rect('#popups .menu'),b=await k.rect('#popups .menu',1);
    const y=Math.min(a.y,b.y);
    assert(b.x>a.x);
    return {clip:[a.x,y,b.r-a.x,Math.max(a.b,b.b)-y],left:40,marks:await k.menuMarks(labels)};
  },
};
