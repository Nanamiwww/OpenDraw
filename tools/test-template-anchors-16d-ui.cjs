// Use palette, template search, atom/edge hits, native save/open and MOL/SVG
// downloads. The editor model is read only to locate atoms and check results.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const base=await p.evaluate(async()=>{
    window.rd=await import('./js/rdkit.js');
    const b=a.editor.svg.getBoundingClientRect();
    // The export notifications temporarily occupy the centre column.
    return [b.left+.22*b.width,b.top+.45*b.height];
  });
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const save=async(name,action)=>{
    const [dl]=await Promise.all([p.waitForEvent('download'),action()]);
    const bytes=await fs.readFile(await dl.path());
    if(process.env.QA_DIR)await fs.writeFile(path.join(process.env.QA_DIR,name),bytes);
    return bytes;
  };
  const format=async(label,type)=>{
    await press('Control+e');
    await p.locator('.dialog select').first().selectOption(type);
    return (await save(label+'.'+type,()=>p.locator('.dialog .dfoot .primary').click())).toString();
  };
  const locate=mode=>p.evaluate(mode=>{
    const ed=a.editor,d=a.doc,b=[...d.bonds.values()][0],r=ed.svg.getBoundingClientRect();
    const u=d.atoms.get(b.a),v=d.atoms.get(b.b);
    const point=mode==='atom'?(u.x>v.x?u:v):{x:(u.x+v.x)/2,y:(u.y+v.y)/2};
    const q=ed.toScreen(point);
    return [q.x+r.x,q.y+r.y];
  },mode);
  const snapshot=()=>p.evaluate(()=>{
    const {smiles,inchi,rdkitOk,stereo}=io.identifiers(a.doc);
    return {smiles,inchi,rdkitOk,stereo,wedges:[...a.doc.bonds.values()].filter(b=>b.stereo).map(b=>[b.a,b.b,b.stereo]),
      charges:[...a.doc.atoms.values()].map(a=>a.charge).filter(Boolean)};
  });
  const cases=[
    ['phen','1,10-菲咯啉','atom','n1c(C)ccc2ccc3cccnc3c12'],
    ['aq','蒽醌','atom','O=C1c2cc(C)ccc2C(=O)c2ccccc21'],
    ['dpp','吡咯并吡咯二酮 (DPP)','atom','O=C1NC(C)=C2C1=CNC2=O'],
    ['dpp-fallback','吡咯并吡咯二酮 (DPP)','bond','O=C1NC(C)=C2C1=CNC2=O'],
    ['fluorescein','荧光素（二负离子）','atom','[O-]C=1C=C2OC3=CC(C=CC3=C(C2=CC1)C1=C(C(=O)[O-])C=C(C)C=C1)=O'],
    ['isoleucine','L-异亮氨酸','atom','CCN[C@@H]([C@@H](C)CC)C(=O)O'],
    ['threonine','L-苏氨酸','atom','CCN[C@@H]([C@H](O)C)C(=O)O'],
    ['cage','金刚烷','atom','C1C2CC3CC1(C)CC(C2)C3'],
    ['indole','吡咯','benzene','c1ccc2[nH]ccc2c1'],
    ['quinoline','吡啶','benzene','c1ccc2ncccc2c1'],
    ['anthracene','萘','benzene','c1ccc2cc3ccccc3cc2c1']
  ];
  for(const [key,name,mode,expected] of cases){
    const aromatic=mode==='benzene';
    await p.mouse.move(10,10);await press(aromatic?'b':'1');
    assert.equal(await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest('.toast'),base),false,key);
    await p.mouse.click(...base);await frame();
    assert.equal(await p.evaluate(()=>a.doc.atoms.size),aromatic?6:2,key+' host');
    const seed=await snapshot();
    assert.equal(seed.smiles,aromatic?'c1ccccc1':'CC',key);
    await p.locator('#palette [data-action=templates]').click();
    await p.locator('.tp-search').fill(name);
    await p.getByRole('button',{name,exact:true}).click();
    const at=await locate(mode);
    await p.mouse.move(...at);await frame();
    assert.equal(await p.locator('.template-preview').count(),1,key);
    assert.deepEqual(await snapshot(),seed,key);
    await p.mouse.click(...at);await p.mouse.move(10,10);await frame();
    const result=await snapshot(),target=await p.evaluate(s=>rd.canonicalSmiles(s),expected);
    assert(result.rdkitOk&&target,key);
    assert.equal(result.smiles,target,key);
    if(expected.includes('@@')){
      assert.equal(result.wedges.length,2);
      assert.deepEqual(result.stereo.atoms.map(x=>x[1]),key==='isoleucine'?['(S)','(S)']:['(S)','(R)']);
    }
    if(key==='fluorescein')assert.deepEqual(result.charges,[-1,-1]);
    await press('Control+z');assert.deepEqual(await snapshot(),seed,key);
    await press('Control+y');assert.deepEqual(await snapshot(),result,key);
    const mol=await format(key,'mol'),svg=await format(key,'svg');
    assert.equal(await p.evaluate(s=>rd.canonicalSmiles(s),mol),target,key);
    assert.match(svg,/<svg/);assert(!/NaN|undefined/.test(svg));
    const bytes=await save(key+'.chemdoc',()=>press('Control+s'));
    await press('Control+n');await probe.until(p,()=>a.doc.atoms.size===0&&!a.history.pending);
    const [chooser]=await Promise.all([p.waitForEvent('filechooser'),press('Control+o')]);
    await chooser.setFiles({name:'reopen-'+key+'.chemdoc',buffer:bytes,mimeType:'application/json'});
    await probe.until(p,()=>a.doc.atoms.size>2&&!a.history.pending);
    assert.deepEqual(await snapshot(),result,key);
    assert.equal(await format(key+'-reopened','svg'),svg,key);
    await press('Control+n');await probe.until(p,()=>a.doc.atoms.size===0&&!a.history.pending);
  }
  console.log(cases.length,'template placements passed. Attachment, C–C fallback, fused benzene, CIP, charges, preview, undo/redo, native save/open and matching SVG/MOL.');
},{width:1400,height:900,secure:true,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
