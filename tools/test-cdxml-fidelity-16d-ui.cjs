// Exercise the editor's Open, Export, selection nudge, Save and reopen
// routes. Only generated fixtures and the repository's public example.
// No Office process, OS clipboard or ChemDraw installation is involved.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const open=async(file,count)=>{
    await p.waitForFunction(()=>a.tabs.available());
    const event=p.waitForEvent('filechooser');
    await press('Control+o');await(await event).setFiles(file);
    if(count!=null)await p.waitForFunction(n=>a.doc.atoms.size===n,count);
    await frame();
  };
  const save=async fmt=>{
    if(fmt){await press('Control+e');await p.locator('#export-format').selectOption(fmt);await frame();}
    const done=p.waitForEvent('download');
    if(fmt)await p.locator('.dialog .dfoot .primary').click();else await press('Control+s');
    const file=await done,buffer=fs.readFileSync(await file.path());
    await frame();
    return {name:file.suggestedFilename(),mimeType:'application/octet-stream',buffer};
  };
  const fresh=async (file,n)=>{await press('Control+n');await open(file,n);};
  await p.evaluate(async()=>{
    const [cdxml,cdx,render,exporter,exchange,chem,namer,native]=await Promise.all(
      ['cdxml-reader','cdx','render','exporter','exchange','chem','namer','native-file'].map(k=>import('./js/'+k+'.js')));
    // Supply invalid binary properties independently of the now guarded
    // writer. 0x0421 is Charge and this generated atom carries +1.
    const binaryCharge=(body,extra=[])=>{
      const b=cdx.cdxmlToCdx('<CDXML><page><fragment><n id="17" Element="77" p="0 0" Charge="1"/></fragment></page></CDXML>');
      const pos=b.findIndex((v,i)=>v===33&&b[i+1]===4&&b[i+2]===1&&!b[i+3]&&b[i+4]===1);
      if(pos<0)throw Error('synthetic Charge property not found');
      return Uint8Array.from([...b.slice(0,pos+2),body.length,0,...body,...extra,...b.slice(pos+5)]);
    };
    window.fidelity={cdxml,cdx,render,exporter,exchange,chem,namer,native,binaryCharge};
  });
  const inspect=()=>p.evaluate(()=>{
    const d=a.doc,scene=fidelity.render.buildScene(d),atoms=[...d.atoms.values()];
    const mid=key=>atoms.reduce((s,v)=>s+v[key],0)/atoms.length,x=mid('x'),y=mid('y');
    const at=i=>{const v=d.atoms.get(i);return [v.x-x,v.y-y];};
    return {smiles:io.identifiers(d).smiles,tilt:atoms.filter(v=>v.tilt).length,x,
      strokes:[...d.bonds.values()].map(b=>{
        const lines=scene.bondGeom.get(b.id).items.filter(it=>it.t==='line');
        return {order:b.order,stereo:b.stereo||'',start:at(b.a),end:at(b.b),widths:lines.map(it=>it.w)};
      })};
  });
  const sameStrokes=(before,after)=>{
    assert.equal(after.smiles,before.smiles);
    assert.equal(after.tilt,0,'fixed paper strokes must not create a camera');
    const remaining=[...after.strokes];
    const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.02;
    for(const old of before.strokes){
      const index=remaining.findIndex(b=>near(old.start,b.start)&&near(old.end,b.end));
      assert.notEqual(index,-1,'the projected bond and its direction must survive');
      const [b]=remaining.splice(index,1);
      assert.equal(b.order,old.order);assert.equal(b.stereo,old.stereo);
      assert.equal(b.widths.length,old.widths.length);
      b.widths.forEach((w,i)=>assert.ok(Math.abs(old.widths[i]-w)<.00015,'bond line width changed'));
    }
    assert.equal(remaining.length,0);
  };
  const file=path.join(__dirname,'../examples/perspective-after.chemdoc');
  await open(file,8);
  const original=await inspect();
  assert.equal(original.smiles,'C[C@@H]1CCC[C@@H](C)C1');
  assert.equal(original.tilt,8);
  const expected=original.strokes.flatMap(b=>b.widths).map(w=>+w.toFixed(3)).sort((u,v)=>u-v);
  assert.ok(new Set(expected).size>=5);
  const output={cdxml:await save('cdxml'),cdx:await save('cdx')};
  for(const [fmt,source] of Object.entries(output)){
    const xml=fmt==='cdxml'?source.buffer.toString('utf8'):
      await p.evaluate(bytes=>fidelity.cdx.cdxToCdxml(Uint8Array.from(bytes)),[...source.buffer]);
    assert.ok((xml.match(/<b [^>]*LineWidth="/g)||[]).length>=4,'visible weights use standard bond attributes');
    assert.doesNotMatch(xml,/Display="Bold"|\btilt\b|OpenDraw\.Perspective/);
    await fresh(source,8);const loaded=await inspect();sameStrokes(original,loaded);
    await press('Control+a');await press('ArrowRight');
    const moved=await inspect();
    assert.ok(moved.x>loaded.x);sameStrokes(original,moved);
    await press('Control+z');assert.equal((await inspect()).x,loaded.x);
    await press('Control+y');sameStrokes(original,await inspect());
    const native=await save();await fresh(native,8);sameStrokes(original,await inspect());
    const svg=(await save('svg')).buffer.toString('utf8');
    const widths=[...svg.matchAll(/<line [^>]*stroke-width="([0-9.]+)"/g)].map(m=>+m[1]).sort((u,v)=>u-v);
    assert.equal(widths.length,expected.length);
    widths.forEach((w,i)=>assert.ok(Math.abs(w-expected[i])<.0011));
    const other=await save(fmt==='cdxml'?'cdx':'cdxml');
    await fresh(other,8);sameStrokes(original,await inspect());
  }
  // Rejected imports must not replace the user's active document.
  for(const [charge,ext] of [[9,'cdxml'],[-10,'cdx']]){
    const xml='<CDXML><page><fragment><n id="17" Element="77" p="0 0" Charge="'+charge+'"/></fragment></page></CDXML>';
    const buffer=ext==='cdxml'?Buffer.from(xml):Buffer.from(await p.evaluate(q=>[...fidelity.binaryCharge([q])],charge));
    const name='bad-charge.'+ext;
    const before=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
    await open({name,mimeType:'application/octet-stream',buffer});
    await p.waitForFunction(n=>document.querySelector('#toasts')?.innerText.includes(n),name);
    assert.match(await p.locator('#toasts').innerText(),/−8.*\+8/);
    assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),before);
  }
  const matrix=await p.evaluate(()=>{
    const {cdxml,cdx,render,exporter,exchange,chem,namer,native,binaryCharge}=fidelity;
    const requireOk=(v,key)=>{if(!v)throw Error(key);};
    const refuses=f=>{try{f();return false;}catch{return true;}};
    const scope=doc=>exporter.exportScope({doc},false);
    const cycle=d=>D.fromJSON(JSON.parse(native.nativeText(d,D.fromJSON)));
    const wrap=(xml,bin)=>bin?cdx.cdxToCdxml(cdx.cdxmlToCdx(xml)):xml;
    const read=(xml,bin)=>cdxml.cdxmlDrawing(wrap(xml,bin));
    const frag=(body,extra='')=>'<CDXML '+extra+'><page><fragment>'+body+'</fragment></page></CDXML>';
    const atom=props=>'<n id="1" p="0 0" '+props+'/>';
    const pair=extra=>atom(extra)+'<n id="2" p="25 0"/><b B="1" E="2"/>';
    for(const q of [-257,-256,-9,9,255,256,257,.000001,1.5,NaN,'','abc']){
      const d=new D();d.addAtom(0,0,{el:'Ir',charge:q});
      const xml=frag(atom('Element="77" Charge="'+q+'"'));
      for(const make of [exporter.makeCdxml,exporter.makeCdx])
        requireOk(refuses(()=>make(d,scope(d))),'exported invalid formal charge '+q);
      requireOk(refuses(()=>cdx.cdxmlToCdx(xml))&&refuses(()=>cdxml.cdxmlDrawing(xml)),'coerced charge '+q);
    }
    for(const bytes of [[],[1,0,0],[1,0,0,0],[0,0,0,9],[0,0,0,247],[0,0,0,0,0]])
      requireOk(refuses(()=>cdx.cdxToCdxml(binaryCharge(bytes))),'malformed binary charge '+bytes);
    requireOk(refuses(()=>cdx.cdxToCdxml(binaryCharge([1],[33,4,1,0,2]))),'duplicate charge');
    for(const bytes of [[1],[1,0],[0,0,0,1]])
      requireOk([...cdxml.cdxmlDrawing(cdx.cdxToCdxml(binaryCharge(bytes))).doc.atoms.values()][0].charge===1,'valid encoded charge');
    let ions=0,queries=0;
    for(const bin of [false,true]){
      const fmt=bin?'cdx':'cdxml';
      const back=d=>read(exporter.makeCdxml(d,scope(d)),bin).doc;
      for(const q of [-8,8]){
        const d=read(frag(atom('Element="77" Charge="'+q+'"')),bin).doc;
        requireOk([...back(d).atoms.values()][0].charge===q,'in-range formal charge');
      }
      for(const q of [1,-2]){
        const source=frag(pair('NodeType="ElementList" ElementList="6 7" Charge="'+q+'"'));
        const d=cycle(read(source,bin).doc);
        const document=JSON.parse(native.nativeText(d,D.fromJSON));
        const fragment=native.clipboardDrawing(d.extract({atoms:[...d.atoms.keys()]}));
        for(const envelope of [document,fragment]){
          requireOk(envelope.minimumReader==='2.0.0.2301'&&envelope.requires.includes('chargedElementList')&&
            envelope.requires.includes('cdxDetails'),'charged list feature gate');
          const broken=structuredClone(envelope);
          broken.requires=broken.requires.filter(k=>k!=='chargedElementList');
          broken.minimumReader='1.0.44.2201';
          requireOk(refuses(()=>native.openEnvelope(broken)),'missing list feature marker');
          requireOk(refuses(()=>native.openEnvelope({...envelope,minimumReader:'1.0.44.2201'})),'downgraded feature gate');
        }
        const saved=wrap(exporter.makeCdxml(d,scope(d)),bin);
        requireOk(saved.includes('ElementList="6 7"')&&saved.includes('Charge="'+q+'"'),'charged query XML');
        for(const copy of [d,cycle(cdxml.cdxmlDrawing(saved).doc)]){
          const site=[...copy.atoms.values()].find(x=>x.cdElements);
          requireOk(site?.charge===q&&site.cdElements==='6 7','charged list');
          const ink=render.buildScene(copy).items.filter(i=>i.t==='text').map(i=>i.s).join('');
          requireOk(ink.includes('[C,N]')&&ink.includes(q>0?'+':'2−'),'visible charged query '+ink);
          requireOk(!io.identifiers(copy).smiles&&chem.composition(copy,[...copy.atoms.keys()]).unknown.length,'specific SMILES or mass');
          requireOk(namer.namingInput(copy,[...copy.atoms.keys()]).reason.includes('确定'),'specific name');
          requireOk(refuses(()=>io.docToMolfile(copy)),'concrete MOL');
          io.applyLabel(copy,site,'O');
          requireOk(!exporter.makeCdxml(copy,scope(copy)).includes('ElementList='),'stale query after edit');
        }
        queries++;
      }
      const dropped=read(frag(pair('NodeType="ElementList" ElementList="6 7" Isotope="13"')),bin);
      requireOk(dropped.notes.some(s=>s.includes('没有保留')),'unsupported list restriction requires a warning');
      // Equal H counts have different meanings after editing an O-C bond.
      for(const fixed of [false,true]){
        const source=new D(),o=source.addAtom(0,0,{el:'O',hc:fixed?1:null}),c=source.addAtom(20,0);
        source.addBond(o.id,c.id);
        const d=cycle(back(source)),oxygen=[...d.atoms.values()].find(x=>x.el==='O');
        requireOk(oxygen.hc===(fixed?1:null),'hydrogen lock');
        const c2=d.addAtom(-20,0);d.addBond(oxygen.id,c2.id);
        requireOk(chem.analyze(d).info.get(oxygen.id).h===(fixed?1:0),'H response after editing');
      }
      const external=read(frag(pair('Element="8" NumHydrogens="1"'),'CreationProgram="ChemDraw"'),bin).doc;
      requireOk([...external.atoms.values()][0].hc==null,'do not force matching H in third-party drawings');
      for(const smi of ['[Fe+3]','[Cu+2]','[Co+2]','[Cr+3]','[Ru+3]','[Mn+2]','[Gd+3]','[Fe+3].[Cl-].[Cl-].[Cl-]']){
        const d=new D();io.addMolToDoc(d,io.smilesToMol(smi));
        const report=exchange.verifyExchange(d,scope(d),fmt);
        requireOk(report.rows.find(r=>r.key==='graph')?.state==='same'&&!exchange.chemicalLoss(report,fmt),smi+' '+fmt);
        ions++;
      }
      // Mix precise widths, including a local override very close to
      // the base style, and bonds without IDs in an external drawing.
      const weights=frag('<n id="1" p="0 0"/><n id="2" p="20 0"/><n id="3" p="30 12"/>'+
        '<b B="1" E="2" LineWidth="0.6101"/><b B="2" E="3"/>','LineWidth="0.595" CreationProgram="ChemDraw"');
      const plain=read(weights,bin).doc;
      for(const d of [plain,cycle(back(plain))]){
        const lines=[...d.bonds.values()].map(b=>d.styleOf(b).lineWidth).sort();
        requireOk(Math.abs(lines[0]-.595)<.00005&&Math.abs(lines[1]-.6101)<.00005,'foreign line widths '+lines);
        requireOk([...d.atoms.values()].every(a=>!a.tilt)&&[...d.bonds.values()].every(b=>!b.stereo),'false projection or stereochemistry');
      }
      requireOk(refuses(()=>cdxml.cdxmlDrawing(weights,{limits:{entities:7}})),'style bypassed graph budget');
    }
    // More than 512 independently weighted strokes. Each local style is
    // counted once, and a second paste must still resolve the same IDs.
    const count=640,width=i=>+(.7+i/10000).toFixed(4);
    const many=frag(Array.from({length:count+1},(_,i)=>'<n id="'+(i+1)+'" p="'+i*20+' '+(i%2)*10+'"/>').join('')+
      Array.from({length:count},(_,i)=>'<b B="'+(i+1)+'" E="'+(i+2)+'" LineWidth="'+width(i)+'"/>').join(''));
    const sample=cycle(read(many,true).doc),target=new D();
    const high=frag('<n id="1" p="0 0"/><b B="1" E="4294967295"/><n id="4294967295" Element="8" p="20 0"/>');
    requireOk(io.identifiers(read(high,true).doc).smiles==='CO','generated ID shadowed a later explicit atom');
    requireOk(refuses(()=>read(high.replace('id="4294967295"',''),true)),'missing atom ID became a valid bond');
    const piece=sample.extract({atoms:[...sample.atoms.keys()]});
    target.insertFragment(piece);target.insertFragment(piece,0,40);
    requireOk(Object.keys(target.styles).length===count&&target.bonds.size===count*2,'style duplication');
    requireOk([...target.bonds.values()].every((b,i)=>Math.abs(target.styleOf(b).lineWidth-width(i%count))<.00005),'lost line weight');
    const one=new D(),batch=new D(),index={};
    for(const d of [one,batch]){
      d.ensureStyle({...d.style,id:'local',lineWidth:.4});
      d.ensureStyle({...d.style,id:'local',lineWidth:.8});
      d.ensureStyle({...d.style,id:'local',lineWidth:1.2});
      delete d.styles['local-2'];
    }
    for(const lineWidth of [1.2,.7,.8,.8,.4,1.2,1.5]){
      const style={...one.style,id:'local',lineWidth};
      requireOk(one.ensureStyle(style)===batch.ensureStyle(style,index),'style ID mismatch');
    }
    requireOk(JSON.stringify(one.styles)===JSON.stringify(batch.styles),'batch registration changed aliases');
    return {ions,queries};
  });
  assert.deepEqual(matrix,{ions:16,queries:4});
  console.log('CDXML/CDX: 2 projected editor round trips, nudge, undo, native save/reopen, SVG and cross-format checks, 16 ion identities, 4 charged queries, explicit H edits, foreign widths and charge bounds passed.');
});
