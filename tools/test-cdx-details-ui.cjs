// Independently exercise the editor's File/Open and export actions, then
// probe exact membership, stale edits and damaged data at format boundaries.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
require('./browser-local.cjs')(async({p,frame})=>{
  const dir=path.join(__dirname,'fixtures/chemdraw');
  const open=async(name,expected)=>{
    const event=p.waitForEvent('filechooser');
    await p.keyboard.press('Control+o');
    await (await event).setFiles(typeof name==='string'?path.join(dir,name):name);
    await p.waitForFunction(n=>a.doc.atoms.size===n,expected);await frame();
  };
  await open('element-list.cdxml',3);
  const save=async key=>{
    const done=p.waitForEvent('download');
    if(key)await p.keyboard.press(key);else await p.locator('.dialog .dfoot .primary').click();
    const d=await done;return {name:d.suggestedFilename(),buffer:fs.readFileSync(await d.path()),mimeType:'application/octet-stream'};
  };
  const data=await save('Control+s');
  const doc=JSON.parse(data.buffer.toString('utf8'));
  assert.ok(doc.requires.includes('cdxDetails'));assert.ok(doc.drawing.atoms.some(a=>a.cdElements==='6 7 8 16'));
  await p.keyboard.press('Control+n');await frame();await open(data,3);
  await p.keyboard.press('Control+e');
  const fmt=p.locator('.xdlg select').first();
  await fmt.selectOption('mol');
  assert.ok(await p.locator('.dialog .dfoot .primary').isDisabled());
  await fmt.selectOption('cdx');
  assert.match(await p.locator('.xdlg .hint').first().innerText(),/Indigo/);
  await fmt.selectOption('cdxml');
  const exchanged=await save();
  assert.match(exchanged.buffer.toString('utf8'),/NodeType="ElementList" ElementList="6 7 8 16"/);
  await open('reactions_with_brackets_2801.cdxml',35);
  const rg=await save('Control+s');
  assert.ok(JSON.parse(rg.buffer.toString()).requires.includes('multipleGroups'));
  await p.keyboard.press('Control+n');await frame();await open(rg,35);
  assert.deepEqual(await p.evaluate(()=>a.doc.repeatUnits.map(u=>[u.label,u.multiple,u.atoms.length])),
    [['1',true,3],['15',true,8],['1',true,3],['15',true,8]]);
  await p.keyboard.press('Control+e');await fmt.selectOption('cdxml');
  const back=(await save()).buffer.toString('utf8');
  assert.equal((back.match(/<bracketedgroup [^>]*BracketUsage="MultipleGroup"/g)||[]).length,4);
  assert.equal((back.match(/<crossingbond /g)||[]).length,8);
  const passed=await p.evaluate(async()=>{
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js'),{docToCdxml}=await import('./js/cdxml.js');
    const {cdxmlToCdx,cdxToCdxml}=await import('./js/cdx.js');
    const {namingInput}=await import('./js/namer.js'),{composition}=await import('./js/chem.js');
    const {nativeText}=await import('./js/native-file.js');
    const {documentText}=await import('./js/backend.js');
    const {exchangeDiff,chemicalLoss}=await import('./js/exchange.js');
    const check=(v,why)=>{if(!v)throw new Error(why);};
    const root=s=>'<CDXML><page><fragment>'+s+'</fragment></page></CDXML>';
    const line=(x,y)=>root('<n id="1" p="0 0" '+x+'/><n id="2" p="10 0"/><b id="3" B="1" E="2" '+y+'/>');
    const read=s=>cdxmlDrawing(s).doc,round=d=>D.fromJSON(JSON.parse(nativeText(d)));
    const fail=f=>{try{f();return false;}catch{return true;}};
    const tests=[
      ['NodeType="ElementList" ElementList="NOT 6 7"','','ElementList="NOT 6 7"'],
      ['','Order="1 2"','Order="1 2"'],['','Order="any"','Order="any"'],['','Order="1.5"','Order="1.5"'],
      ['','Order="4"','Order="4"'],['','Topology="Ring"','Topology="Ring"'],
      ['','Order="2.5"','Order="2.5"'],['','Order="5.5"','Order="5.5"']
    ];
    for(const [x,y,attr] of tests){
      const d=round(read(line(x,y))),ids=[...d.atoms.keys()];
      check(!io.identifiers(d).smiles,'query cannot have a SMILES '+attr);
      check(composition(d,ids).unknown.length,'query cannot be weighed '+attr);
      check(namingInput(d,ids).reason.includes('确定'),'no names for '+attr);
      check(fail(()=>io.docToMolfile(d)),'no implicit concrete molfile');
      for(const xml of [docToCdxml(d),cdxToCdxml(cdxmlToCdx(docToCdxml(d)))]){
        check(xml.includes(attr),attr);check(!io.identifiers(round(read(xml))).smiles,'query degraded');
      }
      const clear=read(line('',''));
      check(chemicalLoss(exchangeDiff(d,null,{doc:clear}), 'cdxml'),'missing-query detection');
      const copy=d.clone();
      if(x)io.applyLabel(copy,[...copy.atoms.values()][0],'O');
      else{[...copy.bonds.values()][0].order=3===d.bonds.values().next().value.order?1:3;copy.touch();}
      check(!docToCdxml(round(copy)).includes(attr),'edited query resurrected');
    }
    for(const [xml,needle] of [['Order="ionic"','ionic'],['Order="threecenter"','threecenter'],
      ['Order="hydrogen"','hydrogen'],['Order="2" Display="Bold"','Display="Bold"'],['RxnParticipation="MakeOrBreak"','MakeOrBreak']]){
      const d=round(read(line('',xml)));check(cdxToCdxml(cdxmlToCdx(docToCdxml(d))).includes(needle),needle);
    }
    const previous=a.doc;
    try{
      for(const query of ['Order="any"','Topology="Ring" RxnParticipation="MakeOrBreak"']){
        for(const display of ['WedgeBegin','WedgedHashEnd','HollowWedgeBegin']){
          const source=line('',query+' Display="'+display+'"');
          for(const format of [source,cdxToCdxml(cdxmlToCdx(source))]){
            a.replaceDoc(read(format));a.editor.selectAll();a.editor.render();
            for(const dir of ['h','v']){
              a.editor.flipSelection(dir);
              const next=round(a.doc),xml=docToCdxml(next),binary=cdxToCdxml(cdxmlToCdx(xml));
              for(const text of [xml,binary])for(const part of query.split(' '))check(text.includes(part),'reflection lost '+part);
              check(!io.identifiers(next).smiles&&!io.identifiers(read(binary)).smiles,'a reflection turned a query into a compound');
              check(!xml.includes('HollowWedgeBegin'),'stale wedge display');
            }
          }
        }
      }
    }finally{a.replaceDoc(previous);a.editor.clearSelection();a.editor.render();}
    const d=read(line('','Order="any"')),protectedDoc=JSON.parse(nativeText(d));
    protectedDoc.drawing.bonds[0].cdBond.order='any" fake="leak';
    check(fail(()=>D.fromJSON(protectedDoc)),'unsafe descriptor');
    const hidden=read(line('Element="8" NumHydrogens="0"','Order="hydrogen"'));
    check(!/<n [^>]*Element="8"[^>]*NeedsClean/.test(docToCdxml(hidden)),'explicit hydrogen changed');
    const iso=read(line('Isotope="13"',''));check(docToCdxml(iso).includes('Isotope="13"'),'isotope lost');
    const nested=root('<n id="1" p="0 0" Element="8"/><n id="2" p="20 0" NodeType="Nickname">'+
      '<fragment><n id="4" NodeType="ExternalConnectionPoint" p="0 0"/><n id="5" p="20 0"/>'+
      '<n id="6" p="40 0"/><n id="7" p="60 0"/><b B="4" E="5"/><b B="5" E="6"/><b B="6" E="7"/></fragment>'+
      '<t p="20 0"><s>iPr</s></t></n><b B="1" E="2"/>');
    const actual=round(read(nested));
    check(io.identifiers(actual).smiles==='CCCO','same composition, incorrect attachment '+io.identifiers(actual).smiles);
    const b=(s)=>Uint8Array.from(s,c=>c.charCodeAt(0));
    const head='<?xml version="1.0" encoding="windows-1252" ?>';
    check(documentText(b(head+'<CDXML>caf\xe9</CDXML>'),'a.cdxml').includes('café'),'XML encoding');
    check(fail(()=>documentText(b('<CDXML><t>caf\xe9</t></CDXML>'),'a.cdxml')),'malformed caption refused');
    check(fail(()=>documentText(b(head+'<CDXML>caf\xe9</CDXML>'),'a.chemdoc')),'native encoding bypass');
    const ignored=b('<CDXML><n Warning="can\x92t" id="1"/></CDXML>');
    check(!documentText(ignored,'a.cdxml').includes('\ufffd')&&fail(()=>documentText(ignored,'a.sdf')),'isolated warning');
    return tests.length;
  });
  console.log('CDX details:',passed,'non-concrete queries, CTAB safeguards, closed paths, explicit hydrogens, encodings, isomer and finite groups passed.');
});
