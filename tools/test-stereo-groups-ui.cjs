// Group numbering, round trips and inspector edits in the real drawing surface.
const assert = require('node:assert/strict');
const probe = require('./browser-local.cjs');
probe(async ({p,frame}) => {
  const select = async which => {
    await p.evaluate(which => {
      const ed = a.editor;
      ed.setTool({kind:'select'}); ed.clearSelection(false);
      const ids = a.doc.stereoCenters(a.doc.atoms.keys());
      for (const index of which) ed.sel.atoms.add(ids[index]);
      ed.selectionChanged(); a.ui.refresh();
    }, which);
    await frame();
  };
  const groups = () => p.evaluate(() => [...a.doc.stereoGroupLabels().values()]);
  const labels = () => p.evaluate(() => [...a.editor.overLayer.querySelectorAll('text')].map(x => x.textContent));
  const change = async (name, value) => {
    const field = p.locator('#inspector .stereo-' + name);
    if (!await field.isVisible()) await p.evaluate(() => {
      const panel = document.querySelector('.stereo-type')?.closest('details');
      if (panel) panel.open = true;
    });
    await field.selectOption(String(value)); await frame();
  };
  const result = await p.evaluate(async () => {
    const { makeMol,makeCdxml } = await import('./js/exporter.js');
    const { parseMolfile } = await import('./js/molfile.js');
    const { cdxmlDrawing } = await import('./js/cdxml-reader.js');
    const d = new D();
    io.addMolToDoc(d, io.smilesToMol('F[C@H](Cl)[C@@H](Br)I |&1:1,o1:3|'));
    const text = makeMol(d, null, {version:'V3000'}).replace(/STEREL\d+/, 'STEREL1');
    if (!text.includes('STERAC1') || !text.includes('STEREL1')) throw Error('fixture needs both kinds');
    const open = s => { const doc=new D(); io.addMolToDoc(doc,parseMolfile(s)); return doc; };
    const doc = open(text);
    const roundTrips = [doc, open(makeMol(doc,null,{version:'V3000'})),
      cdxmlDrawing(makeCdxml(doc)).doc, D.fromJSON(JSON.parse(JSON.stringify(doc.toJSON())))];
    a.replaceDoc(doc); a.editor.fit(); a.editor.requestRender();
    return roundTrips.map(x=>[...x.stereoGroupLabels().values()].sort());
  });
  assert.deepEqual(result, Array(4).fill(['&1','or1']));
  await frame();
  assert.deepEqual((await labels()).sort(), ['&1','or1']);
  await p.evaluate(()=>a.ui.toggleSetting('showStereo')); await frame();
  assert.deepEqual((await labels()).sort().map(t=>t.replace(/^[RS] /,'')).sort(), ['&1','or1']);
  assert((await labels()).every(t=>/^[RS] (?:&|or)1$/.test(t)),'one combined descriptor per center');
  await p.evaluate(()=>a.ui.toggleSetting('showStereo')); await frame();
  await select([1]); await change('type',1);
  assert.deepEqual(await groups(), ['&1','&2']);
  const first = await p.evaluate(()=>document.querySelector('.stereo-group').options[0].value);
  await change('group',first);
  assert.deepEqual(await groups(), ['&1','&1']);
  await select([0]); await change('group',0);
  assert.deepEqual(await groups(), ['&1','&2'],'splitting off the former owner does not reuse a live group');
  await select([0,1]); await change('type',-1);
  assert.deepEqual(await groups(), ['or1','or1']);
  await p.evaluate(()=>a.history.undo()); await frame();
  assert.deepEqual(await groups(), ['&1','&2']);
  await p.evaluate(()=>a.history.redo()); await frame();
  assert.deepEqual(await groups(), ['or1','or1']);
  const check = await p.evaluate(async () => {
    const {makeMol} = await import('./js/exporter.js');
    const {parseMolfile} = await import('./js/molfile.js');
    const d=new D(); io.addMolToDoc(d,io.smilesToMol('C[C@H](Br)[C@@H](Cl)F'));
    const lines=makeMol(d,null,{version:'V2000'}).split('\n');
    lines[3]=lines[3].slice(0,12)+'  0'+lines[3].slice(15);
    const doc=new D();io.addMolToDoc(doc,parseMolfile(lines.join('\n')));
    a.replaceDoc(doc);a.editor.fit();a.editor.requestRender();
    return io.identifiers(doc).relativeStereo;
  });
  assert.equal(check,true); assert.deepEqual(await groups(),['&1','&1']);
  await select([0,1]); await change('type',0);
  assert.deepEqual(await groups(),[]);
  const after = await p.evaluate(async () => {
    const {namingInput}=await import('./js/namer.js'),x=io.identifiers(a.doc);
    return [x.smiles,x.inchi,namingInput(a.doc,a.doc.fragments()[0]).reason||'',a.doc.usedChecks().length];
  });
  assert.match(after[0],/@/); assert.match(after[1],/^InChI=1S\//); assert.deepEqual(after.slice(2),['',0]);
  const multi = await p.evaluate(() => {
    const doc=new D();
    for(const type of ['&','&','o']) io.addMolToDoc(doc,io.smilesToMol('Br[C@@H](F)Cl |'+type+'1:1|'));
    a.replaceDoc(doc); a.editor.fit();
    return [...doc.stereoGroupLabels().values()];
  });
  assert.deepEqual(multi,['&1','&1','or1']);
  await select([0,1,2]); await change('type',1);
  assert.deepEqual(await groups(),['&1','&1','&1']);
  assert.equal(await p.evaluate(()=>new Set([...a.doc.atoms.values()].map(x=>x.mdlRelative).filter(Boolean)).size),3);
  console.log('AND/OR overlays, V3000, CDXML, chemdoc, splitting, joining, history and V2000 absolute recovery passed.');
}).catch(e=>{console.error(e);process.exitCode=1});
