const assert=require('node:assert/strict'),path=require('node:path');
const out=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(()=>{
    const d=a.doc;io.addMolToDoc(d,io.smilesToMol('CCCOC'));
    a.editor.fit();for(const i of [...d.atoms.keys()].slice(1,-1))a.editor.sel.atoms.add(i);
    a.editor.selectionChanged();a.ui.refresh();
    window.operate=()=>a.ui.seriesCommands().find(x=>x.search.includes('SRU')).run();
    operate();
  });
  const dlg=p.locator('.dialog'),apply=dlg.locator('.dfoot .primary');
  await dlg.locator('.sru-preview svg').waitFor();await frame();
  if(out)await dlg.screenshot({path:path.join(out,'sru.png')});
  assert.match(await dlg.innerText(),/C₂H₄O/);
  await apply.click();await frame();
  const result=await p.evaluate(async()=>{
    const {docToCdxml}=await import('./js/cdxml.js'),{cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const {cdxToCdxml,cdxmlToCdx}=await import('./js/cdx.js');
    const {makeSvg}=await import('./js/exporter.js');
    const d=D.fromJSON(a.doc.toJSON()),rows=[];
    for(const connect of ['HT','EU','HH']){
      d.repeatUnits[0].connect=connect;
      const text=docToCdxml(d);
      for(const s of [text,cdxToCdxml(cdxmlToCdx(text))]){
        const {doc,notes}=cdxmlDrawing(s);
        rows.push([connect,doc.repeatUnits[0]?.connect,doc.repeatUnits[0]?.atoms.length,doc.graphics.size,/>n</.test(makeSvg(doc)),notes]);
      }
    }
    const broken=cdxmlDrawing(docToCdxml(d).replace(/InnerAtomID="\d+"/,'InnerAtomID="99999"'));
    const decorative=cdxmlDrawing(docToCdxml(d).replaceAll('BracketUsage="SRU"',''));
    return {rows,bad:broken.doc.repeatUnits.length,note:broken.notes,decorative:decorative.doc.repeatUnits.length};
  });
  for(const [k,c,n,g,visible,notes] of result.rows)assert.deepEqual([c,n,g,visible],[k,3,0,true],JSON.stringify(result));
  assert.equal(result.bad,0);assert.ok(result.note.length);assert.equal(result.decorative,0);
  await p.evaluate(()=>{a.editor.clearSelection();operate();});
  await dlg.locator('[aria-label="预览"]').selectOption('chain');await frame();
  if(out)await dlg.screenshot({path:path.join(out,'sru-chain.png')});
  assert.match(await dlg.innerText(),/C₈H₁₈O₃/);
  await apply.click();await frame();
  assert.deepEqual(await p.evaluate(()=>[a.doc.repeatUnits.length,a.doc.atoms.size]),[1,16]);
  await p.evaluate(()=>a.history.undo());await frame();
  assert.deepEqual(await p.evaluate(()=>[a.doc.repeatUnits.length,a.doc.atoms.size]),[1,5]);
  await p.evaluate(()=>a.history.undo());await frame();
  assert.equal(await p.evaluate(()=>a.doc.repeatUnits.length),0);
  console.log('Polymer dialog, CDXML and CDX, expanded chain, undo OK');
});
