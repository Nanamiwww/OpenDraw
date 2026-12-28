// A local workload and a correctness test. Timings are descriptive, not
// thresholds. Use the same browser and machine when comparing two runs.
const assert=require('node:assert/strict'),fs=require('node:fs'),probe=require('./browser-local.cjs');
const base=JSON.parse(fs.readFileSync('examples/aspirin.chemdoc','utf8'));
function sheet(count){
  const d={...base,atoms:[],bonds:[]};
  for(let i=0;i<count;i++){
    const shift=i*base.nextId,x=(i%20)*130,y=Math.floor(i/20)*106;
    for(const r of base.atoms)d.atoms.push({...r,id:r.id+shift,x:r.x+x,y:r.y+y});
    for(const b of base.bonds)d.bonds.push({...b,id:b.id+shift,a:b.a+shift,b:b.b+shift});
  }
  d.nextId=count*base.nextId;
  return d;
}
probe(async({p,frame})=>{
  p.setDefaultTimeout(30000);
  const timed=await p.evaluate(async base=>{
    const {buildScene}=await import('./js/render.js'),{reviewStructure}=await import('./js/structure-checks.js');
    const {inspectMarks}=await import('./js/preflight.js'),doc=D.fromJSON(base);
    const ms=()=>performance.now(),times=[];
    let count;
    for(let i=0;i<8;i++){
      doc.touchGeometry();
      const t0=ms(),sc=buildScene(doc),t1=ms(),report=reviewStructure(doc,sc),t2=ms(),result=inspectMarks(sc),t3=ms();
      if(!Number.isFinite(result.mainType)||!Number.isFinite(result.thinnestStroke))throw Error('missing drawing measures');
      if(report.items.length||report.partial)throw Error(JSON.stringify([report.items.slice(0,2),report.partial]));
      count=sc.items.length;
      if(i)times.push([t1-t0,t2-t1,t3-t2]);
    }
    const medians=[0,1,2].map(c=>Number(times.map(t=>t[c]).sort((a,b)=>a-b)[3].toFixed(2)));
    return {atoms:doc.atoms.size,bonds:doc.bonds.size,marks:count,sceneMs:medians[0],reviewMs:medians[1],typeAndLineMs:medians[2]};
  },sheet(256));
  console.log('Median of 7 warm runs',JSON.stringify(timed));
  assert.equal(timed.atoms,3328);
  const d=sheet(384);
  await p.evaluate(text=>{
    if(!a.loadFileData({Name:'grid.chemdoc',Text:text}))throw Error('grid');
    a.editor.fit();a.editor.clearSelection();a.ui.refresh();
    window.original=JSON.stringify(a.doc.toJSON());
    a.ui.menuActions().find(it=>it.label==='实时分子性质').run();
  },JSON.stringify(d));
  const panel=p.locator('.live-panel');
  await panel.getByText('结构较多，请先选择一个分子。').waitFor();
  await p.evaluate(()=>{a.editor.sel.atoms.add(1);a.editor.selectionChanged();});
  const ready=()=>panel.locator('[data-action=copy]:enabled').waitFor();
  await ready();assert.equal(await panel.locator('[data-value=formula]').innerText(),'C9H8O4');
  await panel.locator('.ins-tab').nth(1).click();await panel.getByText('未发现明显问题').waitFor();
  await panel.locator('.live-close').click();await frame();
  const stress=await p.evaluate(async()=>{
    const {reviewStructure}=await import('./js/structure-checks.js');
    const d=new D();
    for(let i=0;i<24001;i++)d.addAtom(i%100,i%77);
    const over=reviewStructure(d,null).partial;
    return {over,unmodified:!a.dirty&&JSON.stringify(a.doc.toJSON())===original,modal:!!a.ui.modal,atoms:a.doc.atoms.size};
  });
  assert.deepEqual(stress,{over:true,unmodified:true,modal:false,atoms:4992});
  console.log('4992 atoms: selection, whole molecule, checks and read-only behavior passed. Oversize review reports partial coverage.');
},{width:1366,height:768,scale:1}).catch(e=>{console.error(e);process.exitCode=1});
