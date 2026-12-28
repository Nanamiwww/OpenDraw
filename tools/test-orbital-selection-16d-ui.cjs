// Use the public two-site drawing as a deterministic five-structure input.
// Only the second and fifth rings have their R placeholders removed. The
// first check needs no engine. The mixed batch replays TestOrbitalSeries
// when OPENDRAW_TEST_ORBITALS is supplied.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs');
const example=JSON.parse(fs.readFileSync('examples/series-sites.chemdoc','utf8'));
const drawing={...example,atoms:[],bonds:[],nextId:5*example.nextId+1};
for(let i=0;i<5;i++){
  const offset=i*example.nextId;
  const atoms=example.atoms.filter(a=>![1,4].includes(i)||!a.label);
  const ids=new Set(atoms.map(a=>a.id));
  drawing.atoms.push(...atoms.map(a=>({...a,x:a.x+92*i,id:offset+a.id})));
  drawing.bonds.push(...example.bonds.filter(b=>ids.has(b.a)&&ids.has(b.b))
    .map(b=>({...b,id:b.id+offset,a:b.a+offset,b:b.b+offset})));
}
const dir=process.env.OPENDRAW_TEST_ORBITALS;
const saved=dir?JSON.parse(fs.readFileSync(path.join(dir,'benzene.json'),'utf8')):null;
probe(async({p,frame})=>{
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const [open]=await Promise.all([p.waitForEvent('filechooser'),press('Control+o')]);
  await open.setFiles({name:'selection.chemdoc',buffer:Buffer.from(JSON.stringify(drawing)),mimeType:'application/json'});
  await probe.until(p,n=>a.doc.atoms.size===n&&!a.history.pending,drawing.atoms.length);
  await press('Escape');await press('Control+0');
  const centres=await p.evaluate(({offset,saved})=>{
    const e=a.editor,r=e.svg.getBoundingClientRect();
    window.requests=[];
    window.go={main:{App:{
      HasOrbitalRuntime:async()=>true,HasOrbitalEngine:async()=>true,
      GenerateOrbitalConformers:async(_,s)=>{requests.push(s);return JSON.stringify(saved?.model);},
      CalculateOrbitals:async(_,raw)=>{requests.push(JSON.parse(raw));return JSON.stringify(saved?.result);}
    }}};
    return Array.from({length:5},(_,i)=>{
      const q=e.toScreen(a.doc.atoms.get(3+i*offset));
      return [q.x+r.left,q.y+r.top];
    });
  },{offset:example.nextId,saved});
  async function batch(ordinals){
    await press('Escape');
    await p.mouse.click(...centres[ordinals[0]-1]);await p.keyboard.down('Shift');
    for(const n of ordinals.slice(1))await p.mouse.click(...centres[n-1]);
    await p.keyboard.up('Shift');await frame();
    await p.locator('#menubar button').getByText('分析',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('分子轨道…',{exact:true}).click();
    const pane=p.locator('.orbital-pane'),select=n=>pane.getByLabel(n,{exact:true});
    assert.deepEqual(await select('结构').locator('option').evaluateAll(all=>all.map(o=>Number(o.value))),ordinals);
    await pane.getByText('计算选项',{exact:true}).click();await select('计算范围').selectOption('structures');
    await pane.getByRole('button',{name:'计算',exact:true}).click();
    await probe.until(p,()=>document.querySelector('.orbital-pane').innerText.includes('未完成'));
    const warning=(await pane.innerText()).split('\n').find(s=>s.includes('未完成'));
    const failed=Array.from(warning.matchAll(/#(\d+)/g),m=>Number(m[1]));
    assert.deepEqual(failed,ordinals.filter(n=>[1,3,4].includes(n)),warning);
    const labels=await pane.locator('.mo-comparison tbody tr td:nth-child(2)').allTextContents();
    assert.deepEqual(labels.map(s=>Number(s.trim().split(/\s/)[0])),ordinals.filter(n=>[2,5].includes(n)));
    for(const text of labels)assert.match(text,/#1$/); // conformer number, not canvas number
    await press('Escape');
    return warning;
  }
  console.log(await batch([3,4]));
  assert.deepEqual(await p.evaluate(()=>requests),[]);
  console.log(await batch([1,3,4]));
  assert.deepEqual(await p.evaluate(()=>requests),[]);
  if(saved){
    console.log(await batch([2,4,5]));
    const requests=await p.evaluate(()=>window.requests);
    assert.equal(requests.length,2); // identical benzene jobs share the cache
    assert.equal(requests[0],saved.model.smiles);
    assert.deepEqual(requests[1].atoms,saved.model.atoms.map(([el],i)=>({el,xyz:saved.model.conformers[0].xyz[i]})));
  }else console.log('Set OPENDRAW_TEST_ORBITALS to include the mixed batch.');
},{width:1440,height:940,secure:true,scale:1});
