// Open realistic entries from the same import dialog a chemist uses.
// Check the visible display, exported assignment indices and selection.
// The unlabelled H must not be merged with a separate deuterium.
const fs=require('node:fs/promises'),assert=require('node:assert/strict'),probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const panel=p.locator('.rx-dialog'),rows=panel.locator('.sp-table tbody tr');
  const check=async nucleus=>{
    await panel.locator('[data-nucleus="'+nucleus+'"]').click();
    await rows.first().waitFor({timeout:8500});await frame();
    const entries=await rows.evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent.trim())));
    const [save]=await Promise.all([p.waitForEvent('download'),panel.getByRole('button',{name:'导出 TSV…',exact:true}).click()]);
    const tsv=await fs.readFile(await save.path(),'utf8');
    for(const [ppm,hz,label,count,atoms] of entries){
      assert.ok(tsv.includes('\t'+label+'\t'+count+'\t'+atoms+'\r\n'),atoms);
      assert.ok(Number.isFinite(+ppm)&&Number.isFinite(+hz));
    }
    return entries;
  };
  const cases=[];
  for(const [s,n,h,c] of [['c1ccccc1',6,1,1],['[H]c1ccccc1',7,1,1],['[2H]c1ccccc1',7,3,4],
    ['CC(=O)C',4,1,2],['[H]CC(=O)C',5,1,2],['CC',2,1,1],['[H]CC',3,1,1]]){
    await press('Escape');await press('Control+n');await press('Control+i');
    await p.locator('.dialog textarea').fill(s);await p.locator('.dialog .dfoot .primary').click();
    await probe.until(p,n=>a.doc.atoms.size===n&&!a.history.pending,n);
    await press('Control+a');await press('Control+2');await press('Escape');
    const before=await p.evaluate(()=>a.doc.toJSON());
    const inchi=await p.evaluate(()=>io.identifiers(a.doc).inchi);
    await p.locator('#menubar button').getByText('分析',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('核磁共振预测…',{exact:true}).click();
    await rows.first().waitFor({timeout:8500});await frame();
    const proton=await check('1H'),carbon=await check('13C');
    assert.equal(proton.length,h,s);assert.equal(carbon.length,c,s);
    cases.push({inchi,proton,carbon});
    await press('Escape');
    if(await panel.count())await panel.locator('.dfoot button').last().click();
    assert.deepEqual(await p.evaluate(()=>a.doc.toJSON()),before);
  }
  for(const [i,j] of [[0,1],[3,4],[5,6]]){
    assert.equal(cases[i].inchi,cases[j].inchi);
    for(const k of ['proton','carbon']){
      const shifts=cs=>cs[k].map(r=>r.slice(0,4));
      assert.deepEqual(shifts(cases[i]),shifts(cases[j]));
    }
  }
  assert.equal(cases[1].proton[0][4],'2, 3, 4, 5, 6, 7');
  assert.equal(cases[1].carbon[0][4],'2, 3, 4, 5, 6, 7');
  assert.notEqual(cases[1].inchi,cases[2].inchi);
  assert.deepEqual(cases[2].proton.map(r=>Number(r[3])).sort(),[1,2,2]);
  console.log('Seven SMILES imports, fourteen ¹H / ¹³C displays and TSV exports, original indices, D and unmodified drawings passed.');
},{secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
