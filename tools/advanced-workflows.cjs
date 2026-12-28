// Public, synthetic exercises used by screenshots and layout checks. All
// launches use the actual commands. The optional orbital fixture is an
// unmodified local calculation captured by the Go integration test.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {samples,exercise}=require('./research-samples.cjs');
const examples={
  ...samples,
  catalog:'allocation',desk:'ndi-series',derivatives:'ndi-series',figures:'ndi-series',
  plan:'stepwise',repeat:'repeat-unit',enumerate:'pyridine-r',orbital:'dimethyl-ndi',
  locants:'aspirin',lookup:'aspirin',guides:'aspirin',readback:'aspirin',
  spin:'spectra',emission:'synthetic-record',decay:'synthetic-record',quenching:'synthetic-record',quantumyield:'synthetic-record'
};
const photo={emission:'em',decay:'decay',quenching:'sv',quantumyield:'qy'};
const fixture=process.env.OPENDRAW_TEST_ORBITALS;
async function setup(p,kind){
  const file=examples[kind]+'.chemdoc';
  const src=fs.readFileSync(path.resolve(__dirname,'../examples',file),'utf8');
  await p.evaluate(async({file,src})=>{
    while(a.ui.modal)a.ui.closeModal();
    a.ui.closePopup();
    if(window.calculationHost){delete window.go;delete window.calculationHost;}
    const {parseDrawingText}=await import('./js/native-file.js');
    const d=D.fromJSON(parseDrawingText(src));
    a.replaceDoc(d);
    a.editor.setTool({kind:'select'});a.editor.clearSelection();a.editor.fit();a.ui.refresh();
    a.editor.svg.focus();
  },{file,src});
  const lookup=async tag=>p.evaluate(tag=>{
    const flat=items=>items.flatMap(i=>[i,...(Array.isArray(i.sub)?flat(i.sub):[])]);
    const item=flat(a.ui.menuDefs().flatMap(m=>m.items)).find(i=>i.search?.includes?.(tag));
    if(!item||item.disabled)throw Error('Unavailable: '+tag);
    item.run();
  },tag);
  const dlg=p.locator('.dialog');
  if(Object.hasOwn(samples,kind)){
    await exercise(p,kind,lookup);
  }else if(kind==='catalog'){
    await lookup('reaction database');
    await p.locator('.reaction-library .rl-tools').first().locator('button').first().click();
    await p.locator('.rl-preview svg').waitFor();
  }else if(['desk','derivatives','figures'].includes(kind)){
    await lookup('series R group design');
    await dlg.locator('.desk-overview .desk-mol').first().waitFor();
    if(kind==='derivatives'){
      await dlg.locator('[data-tab=design]').click();
      await dlg.locator('.desk-preview article').first().waitFor();
    }else if(kind==='figures'){
      await dlg.locator('[data-tab=figures]').click();
      await dlg.locator('.desk-content svg').waitFor();
    }
  }else if(kind==='plan'){
    await lookup('route demand');
    await p.locator('.plan-tabs button').last().click();
    assert.match(await p.locator('.plan-total').innerText(),/60%/);
    await p.locator('.plan-view tbody tr:nth-child(2)').waitFor();
  }else if(kind==='repeat'){
    await lookup('SRU');
    await p.locator('.sru-controls select').last().selectOption('chain');
    await p.locator('.sru-preview svg').waitFor();
  }else if(kind==='enumerate'){
    await lookup('enumerator');
    await p.locator('.dialog [aria-label="R2"]').fill('H F Me OMe');
    await p.locator('.enum-run button').click();
    const rows=p.locator('.enum-list tbody tr');
    await rows.nth(4).waitFor({timeout:30000});await rows.nth(4).click();
    assert.equal(await rows.count(),15);
  }else if(kind==='orbital'){
    if(fixture){
      const data=JSON.parse(fs.readFileSync(path.join(fixture,'ndi.json'),'utf8'));
      await p.evaluate(({model,result})=>{
        if(io.identifiers(a.doc).smiles!==model.smiles)throw Error('Orbital fixture mismatch');
        window.calculationHost=true;
        window.go={main:{App:{
          HasOrbitalRuntime:async()=>true,HasOrbitalEngine:async()=>true,GenerateOrbitalConformers:async()=>JSON.stringify(model),
          CalculateOrbitals:async()=>JSON.stringify(result)
        }}};
      },data);
    }
    await lookup('HOMO LUMO');
    if(fixture){
      await p.locator('.orbital-pane .primary').click();
      await p.waitForFunction(()=>document.querySelector('.mo-result:not([hidden]) canvas')&&
        !document.querySelector('.mo-panel.pending'),null,{timeout:16000});
    }
  }else if(kind==='locants'){
    await p.keyboard.press('Control+k');
    await p.locator('.nw-list[aria-busy=false]').waitFor({timeout:20000});
    await p.locator('.nw-locants').waitFor();
  }else if(kind==='lookup'){
    await p.keyboard.press('Control+Shift+n');
    await dlg.locator('input[type=text]').fill('2-(乙酰氧基)苯甲酸');
    await p.locator('.lookup-preview img').waitFor({timeout:25000});
    await p.locator('.lookup-preview img').evaluate(e=>e.decode());
  }else if(kind==='guides'){
    await lookup('guide ruler positions');
    const plus=p.locator('.manual-guide-editor > button');
    for(const [axis,n] of [['x','3'],['y','6.45']]){
      await plus.click();
      await p.locator('.manual-guide-list select').last().selectOption(axis);
      await p.locator('.manual-guide-list input').last().fill(n);
    }
  }else if(kind==='readback'){
    await p.evaluate(()=>{a.ui.showExport();});
    await p.locator('#export-format').selectOption('cdxml');
    await p.locator('.exchange-check summary').click();
    await p.locator('.exchange-check [data-key=atoms]').waitFor({timeout:14000});
  }else if(kind==='spin'){
    await p.evaluate(()=>{a.ui.showSpectra('nmr');});
    await p.locator('.sp-table tbody tr').first().waitFor({timeout:14000});
    await p.locator('.sp-gear').click();
    await p.locator('.sp-splitting select').selectOption('first');
    await p.locator('.rx-chart [data-peak]').nth(7).waitFor({state:'attached'});
    await p.locator('.rx-chart svg').waitFor();
    assert.match(await p.locator('.sp-table').innerText(),/7\.1/);
  }else if(photo[kind]){
    await lookup('TCSPC');
    await p.locator('[data-tab=optical]').click();
    await p.locator('.op-method').selectOption(photo[kind]);
    await p.locator('.op-run .linkbtn').click();
    await p.locator('.op-chart svg').waitFor({timeout:14000});
  }else throw Error(kind);
  await dlg.waitFor();
  await p.mouse.move(2,2);
  await p.evaluate(()=>document.activeElement?.blur());
}
module.exports={setup,examples};
