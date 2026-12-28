// Drive atom attachment from the SMILES dialog and template palette.
// Host chemistry is read after the pointer event, not injected or edited.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const data=[],failures=[];
  const state=()=>p.evaluate(async()=>{
    const d=a.doc,history=a.history,g=io.identifiers(d);
    const {nativeText}=await import('./js/native-file.js');
    return {canonical:rd.canonicalSmiles(io.docToMolfile(d).molblock),stereo:g.stereo,
      count:d.atoms.size,bonds:d.bonds.size,text:nativeText(d),mark:history.position(),dirty:history.position()!==history.savedMark,
      undo:history.undoStack.length,redo:history.redoStack.length,pending:!!history.pending};
  });
  const pyr='吡啶',ad='金刚烷';
  const cases=[
    ['ethyl','CC',0,pyr,'Cc1ccccn1'],
    ['vinyl','C=C',0,pyr,'C=Cc1ccccn1'],
    ['ethynyl','C#C',0,pyr,'C#Cc1ccccn1'],
    ['cyano','N#C',1,pyr,'N#Cc1ccccn1'],
    ['vinyl-ad','C=C',0,ad,'C=CC12CC3CC(CC(C3)C1)C2'],
    ['ethynyl-13C','[13CH]#C',0,pyr,'C#[13C]c1ccccn1'],
    ['dimethylammonium','C[NH2+]C',1,pyr,'C[NH+](C)c1ccccn1'],
    ['alkene-E','C/C=C/C',0,pyr,'C/C=C/c1ccccn1'],
    ['wedge','C[C@H](F)Cl',0,pyr,'c1cccnc1[C@H](F)Cl'],
    ['hashed-wedge','N[C@@H](C)C(=O)O',2,pyr,'N[C@@H](c1ccccn1)C(=O)O'],
    ['quaternary','CC(C)(C)C',1,pyr,null],
    ['quaternary-13C','[13C](C)(C)(C)C',0,ad,null],
    ['internal-13C','C[13C]#C',1,pyr,null],
    ['tetramethylammonium','C[N+](C)(C)C',1,pyr,null],
    ['anion','C[O-]',1,pyr,null]
  ];
  await p.evaluate(async()=>{window.rd=await import('./js/rdkit.js');});
  for(const [key,smiles,index,template,reference] of cases){
    await press('Escape');await press('Control+n');await press('Control+i');
    await p.locator('.dialog textarea').fill(smiles);
    await p.locator('.dialog .dfoot .primary').click();
    await probe.until(p,()=>a.doc.atoms.size>=2&&!a.history.pending);
    await press('Escape');
    const xy=await p.evaluate(i=>{
      const ed=a.editor,b=ed.svg.getBoundingClientRect(),atom=[...a.doc.atoms.values()][i],q=ed.toScreen(atom);
      return [q.x+b.left,q.y+b.top];
    },index);
    await p.locator('#palette [data-action=templates]').click();
    await p.locator('.tp-search').fill(template);
    await p.getByRole('button',{name:template,exact:true}).click();
    const before=await state();
    const target=reference?await p.evaluate(s=>rd.canonicalSmiles(s),reference):before.canonical;
    assert(target&&before.canonical,key);
    await p.mouse.move(...xy);await frame();
    const preview=await p.locator('.template-preview').count();
    assert.deepEqual(await state(),before,key+' preview edited the document');
    await p.mouse.click(...xy);await p.mouse.move(5,5);await frame();
    const after=await state(),notice=await p.locator('#toasts').innerText();
    const row={key,smiles,index,template,target,blocked:!reference,preview,notice,actual:after.canonical,
      atoms:after.count,bonds:after.bonds,unchanged:before.text===after.text,historyDelta:after.undo-before.undo};
    if(process.env.QA_DIR){
      if(['vinyl','ethynyl','vinyl-ad','quaternary','wedge'].includes(key)){
        await p.screenshot({path:path.join(process.env.QA_DIR,key+'.png'),scale:'css'});
        await fs.writeFile(path.join(process.env.QA_DIR,key+'.mol'),await p.evaluate(()=>io.docToMolfile(a.doc).molblock));
      }
    }
    try{
      assert.equal(after.canonical,target,'product SMILES');
      assert.equal(preview,reference?1:0,'preview');
      if(!reference){
        assert.deepEqual(after,before,'blocked edit mutated the document or its history');
        assert.match(notice,/没有可用的连接位点/,'no refusal message');
      }else{
        assert.equal(row.historyDelta,1,'one history entry');
        await press('Control+z');assert.deepEqual(JSON.parse((await state()).text),JSON.parse(before.text),'undo');
        await press('Control+y');assert.deepEqual(JSON.parse((await state()).text),JSON.parse(after.text),'redo');
      }
    }catch(e){
      row.problem=e.message.split('\n')[0];failures.push(key+': '+row.problem+' ('+row.actual+')');
    }
    data.push(row);
    if(process.env.QA_DIR)await fs.writeFile(path.join(process.env.QA_DIR,'endpoints.json'),JSON.stringify(data,null,2));
  }
  assert.deepEqual(failures,[]);
  console.log(data.length,'template endpoint UI tests passed. Preview, host chemistry, saturated and ionic sites, isotopes, CIP, E/Z, native undo/redo.');
},{width:1350,height:900,secure:true,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
