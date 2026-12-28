// Compare the frozen 2301 trial and the current reader. Both runs use
// browser downloads and in-memory file input only. No native Save target.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {createHash}=require('node:crypto'),probe=require('./browser-local.cjs');
const trial=process.env.OPENDRAW_TEST_QC_LEGACY,pairs=process.env.OPENDRAW_TEST_QC_PAIRS;
const proof=process.env.OPENDRAW_TEST_QC_PROOF;
const previousRoot=process.env.OPENDRAW_TEST_QC_V1;
const sampleRoot=trial||process.env.OPENDRAW_TEST_QC_LEGACY_SAMPLE,prior16B=process.env.OPENDRAW_TEST_QC_16B;
if(!sampleRoot||!pairs){
  console.log('Set OPENDRAW_TEST_QC_LEGACY to the C14G package root and OPENDRAW_TEST_QC_PAIRS to the public logs.');
  process.exit(0);
}
const notes=raw=>JSON.parse(raw).drawing.notebook.flatMap(n=>n.calculations||[]);
const sha=b=>createHash('sha256').update(b).digest('hex');
const source=path.join(sampleRoot,'复测图稿','06-正戊烷构象对照.chemdoc');
const manifest=require('./calculation-paired-samples.json').slice(2);
const load=(p,Text)=>p.evaluate(Text=>a.loadFileData({Name:'test.chemdoc',Text}),Text);
const snapshot=p=>p.evaluate(()=>a.doc.toJSON());
const save=async p=>{
  const pending=p.waitForEvent('download');await p.keyboard.press('Control+Shift+s');
  const f=await pending;assert.match(f.suggestedFilename(),/\.chemdoc$/);
  const text=await fs.readFile(await f.path(),'utf8');
  assert.equal(JSON.parse(text).format,'OpenDraw.Document');
  assert.ok(JSON.parse(text).requires.includes('calculationDetails'));
  assert.doesNotMatch(text,/ORCA TERMINATED NORMALLY|pair-[23]\.out|[A-Za-z]:\\\\Users/);
  return text;
};

(async()=>{
  const old=await fs.readFile(source,'utf8'),before=notes(old);
  assert.equal(sha(old),'0ebc2815cfab6b0149fba61ee81c7f36e1268b679e42b11b3ba3d2d3e910a869');
  assert.deepEqual(before.map(r=>r.digest),manifest.map(e=>e.sha256));
  assert.ok(before.every(r=>r.analysis.energyLineChecked&&r.analysis.settings.checked&&!('reviewRevision'in r.analysis)));
  const inputs=await Promise.all(manifest.map(async (e,i)=>{
    const buffer=await fs.readFile(path.join(pairs,e.file));
    assert.equal(buffer.length,e.bytes);assert.equal(sha(buffer),e.sha256);
    const rows=buffer.toString('utf8').split(/\r?\n/),r=before[i],a=r.analysis;
    assert.equal(a.geometryLine,e.lines.geometry);
    assert.match(rows[a.optLine-1],/THE OPTIMIZATION HAS CONVERGED/i);
    assert.ok(a.optLine<a.geometryLine&&a.geometryLine<a.levelLine&&a.levelLine<a.energyLine);
    assert.equal(a.energyLine,e.lines.energy);assert.equal(a.levelLine,e.lines.orbitalHeader);
    assert.equal(a.energy,+rows[a.energyLine-1].trim().split(/\s+/).at(-1));
    assert.match(rows[a.stateLine-1],/Multiplicity\s+Mult\s+\.+\s+1\s*$/);
    assert.deepEqual([r.engine,r.geometry,r.charge,r.multiplicity,r.assignment.canvasMultiplicity],['ORCA','opt',0,1,1]);
    const xyz=rows.slice(a.geometryLine+1,a.geometryLine+18).map(row=>{
      const [s,...v]=row.trim().split(/\s+/);return [s,...v.map(Number)];
    });
    assert.deepEqual(r.centres,xyz);
    return {name:e.file,mimeType:'text/plain',buffer};
  }));
  let copy,mixed;
  await probe(async({p,frame})=>{
    const dlg=p.locator('.dialog:has(.notebook)'),pane=dlg.locator('.qc-lab');
    const field=name=>pane.getByLabel(name,{exact:true});
    const open=async()=>{
      await p.locator('#menubar button').getByText('分析',{exact:true}).click();
      await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
      await dlg.locator('[data-tab=calculations]').click();await pane.waitFor();await frame();
    };
    const apply=async()=>{await dlg.locator('.dfoot .primary').click();await dlg.waitFor({state:'hidden'});await frame();};
    const select=async i=>{await field('计算记录').selectOption(String(i));await frame();};
    const oldRecords=async()=>{
      for(const i of [0,1]){
        await select(i);
        assert.match(await pane.innerText(),/旧核对规则/);
        assert.ok(!await field('相对能参照').isVisible());
        await field('格式').selectOption('tsv');
        const pending=p.waitForEvent('download');
        await pane.getByRole('button',{name:'导出…',exact:true}).click();
        const t=await fs.readFile(await (await pending).path(),'utf8');
        assert.match(t,/Earlier verification rules/);assert.ok(t.includes(String(before[i].analysis.energy)));
        assert.doesNotMatch(t,/[EG] - [EG]_ref|Verification revision/);
      }
    };
    assert.ok(await load(p,old));await frame();await open();await oldRecords();await apply();
    copy=await save(p);
    assert.deepEqual(JSON.parse(copy),JSON.parse(old));
    assert.ok(await load(p,copy));await frame();await open();
    for(const [i,f] of inputs.entries()){
      await pane.locator('input[type=file]').setInputFiles(f);
      const add=pane.getByRole('button',{name:'添加到档案',exact:true});
      await add.click();await frame();assert.equal(await field('计算记录').inputValue(),String(i+2));
      await field('记录名称').fill(before[i].label+' · 复核');await frame();
    }
    await apply();mixed=await save(p);
    const records=notes(mixed);
    assert.equal(records.length,4);assert.deepEqual(records.slice(0,2),before);
    for(const [i,r] of records.slice(2).entries()){
      const expected=structuredClone(before[i]);
      expected.label+=' · 复核';expected.analysis.reviewRevision=2;
      const proof=r.analysis.scf,source=inputs[i].buffer.toString('utf8').split(/\r?\n/);
      assert.match(source[proof.convergedLine-1],/SCF CONVERGED AFTER/);
      for(const key of ['total','d4','gcp']){
        const [at,x]=proof[key];
        assert.equal(+source[at-1].trim().split(/\s+/)[key==='total'?3:2],x);
      }
      expected.analysis.scf=proof;
      assert.deepEqual(r,expected);
    }
    assert.ok(await load(p,mixed));await frame();
    assert.deepEqual((await snapshot(p)).notebook,JSON.parse(mixed).drawing.notebook);
    await open();await oldRecords();
    for(const i of [2,3]){
      await select(i);
      const ref=field('相对能参照');
      assert.equal(await ref.locator('option').count(),2);
      assert.match(await ref.locator('option').last().innerText(),/复核/);
      await ref.selectOption('0');await frame();
      assert.match(await pane.innerText(),i===3?/ΔE = \+0\.8535/:/ΔE = −0\.8535/);
      assert.match(await pane.innerText(),i===3?/ΔG = \+1\.4466/:/ΔG = −1\.4466/);
    }
    await apply();
  },{secure:true,width:1350,height:850});
  if(trial)await probe(async({p,frame})=>{
    assert.ok(await load(p,copy));await frame();
    const active=await snapshot(p);assert.deepEqual(active.notebook,JSON.parse(old).drawing.notebook);
    assert.equal(await load(p,mixed),false);await frame();
    assert.deepEqual(await snapshot(p),active);
    assert.ok(await load(p,old),'legacy reader is still able to open its own output');
  },{secure:true,root:path.join(trial,'OpenDraw')});
  if(prior16B)await probe(async({p,frame})=>{
    for(const text of [copy,mixed]){
      assert.ok(await load(p,text));await frame();
      assert.deepEqual((await snapshot(p)).notebook,JSON.parse(text).drawing.notebook);
      assert.deepEqual(notes(await save(p)),notes(text));
    }
  },{secure:true,root:prior16B});
  if(previousRoot){
    // The unchanged sample document alone cannot demonstrate a revision-1
    // reader. Have the previous UI write two new records from the logs.
    const root=path.join(previousRoot,'OpenDraw'),prior=path.join(previousRoot,'复测图稿',path.basename(source));
    const priorText=await fs.readFile(prior,'utf8');assert.equal(sha(priorText),sha(old));
    let v1,copy1,v2;
    const addPair=async(p,frame,text,expected)=>{
      assert.ok(await load(p,text));await frame();
      const dlg=p.locator('.dialog:has(.notebook)'),pane=dlg.locator('.qc-lab');
      const field=name=>pane.getByLabel(name,{exact:true});
      await p.locator('#menubar button').getByText('分析',{exact:true}).click();
      await p.locator('#popups .mi-label').getByText('化合物档案…',{exact:true}).click();
      await dlg.locator('[data-tab=calculations]').click();await pane.waitFor();await frame();
      if(expected===2)for(const i of ['2','3']){
        await field('计算记录').selectOption(i);await frame();
        assert.match(await pane.innerText(),/旧核对规则/);
        assert.ok(!await field('相对能参照').isVisible());
      }
      for(const f of inputs){
        await pane.locator('input[type=file]').setInputFiles(f);
        await pane.getByRole('button',{name:'添加到档案',exact:true}).click();await frame();
      }
      const ref=field('相对能参照');
      assert.equal(await ref.locator('option').count(),2);
      await ref.selectOption('0');await frame();
      assert.match(await pane.innerText(),/ΔG = \+1\.4466/);
      await dlg.locator('.dfoot .primary').click();await dlg.waitFor({state:'hidden'});await frame();
      const saved=await save(p),added=notes(saved).slice(-2);
      assert.deepEqual(notes(saved).slice(0,-2),notes(text));
      assert.ok(added.every(r=>r.analysis.reviewRevision===expected&&!!r.analysis.scf===(expected===2)));
      assert.deepEqual(added.map(v=>v.digest),manifest.map(v=>v.sha256));
      return saved;
    };
    await probe(async({p,frame})=>{v1=await addPair(p,frame,priorText,1);},{secure:true,root});
    await probe(async({p,frame})=>{
      assert.ok(await load(p,v1));await frame();copy1=await save(p);
      assert.deepEqual(JSON.parse(copy1),JSON.parse(v1));
      v2=await addPair(p,frame,copy1,2);
      assert.ok(await load(p,v2));await frame();
      assert.deepEqual((await snapshot(p)).notebook,JSON.parse(v2).drawing.notebook);
    },{secure:true});
    await probe(async({p,frame})=>{
      assert.ok(await load(p,copy1));await frame();
      const current=await snapshot(p);
      assert.equal(await load(p,v2),false);await frame();
      assert.deepEqual(await snapshot(p),current);
      assert.ok(await load(p,v1));await frame();
    },{secure:true,root});
    assert.equal(sha(await fs.readFile(prior)),sha(priorText));
    console.log(JSON.stringify({original:sha(priorText),v1:sha(v1),copy:sha(copy1),mixedV2:sha(v2),
      previous:'writes v1, reads v1 copy, rejects v2 without changing active drawing',current:'preserves v1, compares reimports only'}));
    if(proof)for(const [name,data] of [['v1',v1],['v1-copy',copy1],['v2',v2]])
      await fs.writeFile(path.join(proof,'ORCA-review-'+name+'.chemdoc'),data,{flag:'wx'});
  }
  assert.equal(await fs.readFile(source,'utf8'),old);
  console.log(JSON.stringify({old:sha(old),copy:sha(copy),mixed:sha(mixed),centresChecked:34,records:4,
    oldOnly:'unchanged, unverified, readable',reimport:'only new records compare in both directions',
    reader16B:prior16B?'read and save both documents':'not supplied',
    oldReader:trial?'mixed file rejected, active drawing intact':'C14G reader not supplied'}));
  if(proof)await fs.writeFile(path.join(proof,'ORCA-pentane-review.chemdoc'),mixed,{flag:'wx'});
})();
