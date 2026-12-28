const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const sample=path.resolve(__dirname,'../examples/perspective-before.chemdoc');
require('./browser-local.cjs')(async({p,frame,closeSavedTab})=>{
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const open=async (input,n)=>{
    await p.waitForFunction(()=>a.tabs.available()); // (a dialog or a save may still be closing)
    const event=p.waitForEvent('filechooser');
    await press('Control+o');await(await event).setFiles(input);
    await p.waitForFunction(n=>a.doc.atoms.size===n,n);await frame();
  };
  const download=async (k,fmt)=>{
    const done=p.waitForEvent('download');
    await press(k);
    if(fmt){await p.locator('.dialog select').first().selectOption(fmt);await p.locator('.dialog .dfoot .primary').click();}
    const data=await done;
    return {name:data.suggestedFilename(),mimeType:'application/octet-stream',buffer:await fs.readFile(await data.path())};
  };
  const loadXml=async xml=>{
    await press('Control+n');
    await open(xml,26);await press('Control+a');
  };
  // Check actual line coordinates rather than reader/writer constants
  // agreeing with one another. The short line must be nearer the centre.
  const inspect=async label=>{
    const values=await p.evaluate(async()=>{
      const {analyze}=await import('./js/chem.js'),{buildScene}=await import('./js/render.js');
      const doc=a.doc,rings=analyze(doc).rings,scene=buildScene(doc),depth=[],centres=[];
      for(const b of doc.bonds.values()){
        if(b.order!==2)continue;
        const g=scene.bondGeom.get(b.id),ring=rings.list[rings.byBond.get(b.id)?.[0]];
        if(!ring){centres.push(g.double.mode);continue;}
        const dist=r=>Math.hypot((r.x1+r.x2)/2-ring.center.x,(r.y1+r.y2)/2-ring.center.y);
        const [outer,inner]=g.items.filter(t=>t.t==='line');
        depth.push(inner?dist(outer)-dist(inner):-1);
      }
      return {depth,centres,mols:doc.fragments().map(f=>io.identifiers(doc,new Set(f)).smiles)};
    });
    assert.equal(values.depth.length,6,label);
    assert(values.depth.every(v=>v>0),label+' '+values.depth);
    assert.deepEqual(values.centres,Array(4).fill('center'));
    assert.deepEqual(values.mols,Array(2).fill('CC(=O)Oc1ccccc1C(=O)O'));
  };
  await press('Control+i');
  await p.locator('.dialog textarea').fill('CC(=O)Oc1ccccc1C(=O)O\nCC(=O)Oc1ccccc1C(=O)O');
  await press('Enter');await press('Control+a');
  await inspect('original');
  const exported=await download('Control+e','cdxml');
  assert.equal((exported.buffer.toString('utf8').match(/DoublePosition="(Left|Right)"/g)||[]).length,6);
  await loadXml(process.env.OD_CDX_FIXTURE||exported);
  await inspect('import');
  for(const key of ['Control+Shift+h','Control+Shift+v','Control+Shift+v','Control+Shift+h']){
    await press(key);await inspect(key);
  }
  await p.getByText('顺时针 90°',{exact:true}).first().click();await frame();
  await inspect('rotate');
  const again=await download('Control+e','cdxml');
  await loadXml(again);await inspect('second CDXML');
  const native=await download('Control+s');assert.match(native.name,/\.chemdoc$/i);
  await closeSavedTab();await press('Control+n');
  await open(native,26);await inspect('native');
  const snapshot=JSON.stringify(await p.evaluate(()=>a.doc.toJSON()));
  // Import into a nonempty document should be a single independent undo.
  await p.evaluate(text=>a.importFileData({Name:'import.cdxml',Text:text}),exported.buffer.toString('utf8'));
  await frame();assert.equal(await p.evaluate(()=>a.doc.atoms.size),52);
  await press('Control+z');assert.equal(JSON.stringify(await p.evaluate(()=>a.doc.toJSON())),snapshot);

  assert.equal(await p.evaluate(()=>{
    const d=new D(),out=new D();
    io.addMolToDoc(d,io.smilesToMol('CCO'));
    const mol=io.docToMolfile(d).molblock.replace(/^[^\r\n]*/,'<batch-01> Ethanol');
    a.insertChemText(out,mol,{x:0,y:0},{source:'batch.mol'});
    return io.identifiers(out).smiles;
  }),'CCO');
  const checks=await p.evaluate(async()=>{
    const {docToCdxml}=await import('./js/cdxml.js'),{cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const {layoutText,buildScene}=await import('./js/render.js');
    const get=s=>cdxmlDrawing(s).doc;
    const xml=content=>'<CDXML><page><fragment id="1">'+content+'</fragment></page></CDXML>';
    const read=content=>get(xml(content));
    const nodes='<n id="2" p="0 0"/><n id="3" p="20 0"/>';
    const one=extra=>read(nodes+'<b B="2" E="3" '+extra+'/>');
    const geom=side=>buildScene(one('Order="2" DoublePosition="'+side+'"')).items.filter(it=>it.t==='line')[1].y1;
    const styles=['WedgeBegin','WedgeEnd','WedgedHashBegin','WedgedHashEnd','Wavy','Dash','Hash','Bold'].map(what=>{
      const d=one('Display="'+what+'"'),b=[...d.bonds.values()][0];return [b.stereo,d.atoms.get(b.a).x];
    });
    const chiral=[];
    for(const s of ['[13CH3][C@H](O)C(=O)[O-]','C[C@@H]1CCC[C@@H](C)C1','F/C=C/Cl','F/C=C\\Cl','c1ccc2ccccc2c1']){
      const d=new D();io.addMolToDoc(d,io.smilesToMol(s));
      const d2=get(docToCdxml(d));
      chiral.push(io.identifiers(d).smiles===io.identifiers(d2).smiles&&!!io.identifiers(d2).inchi);
    }
    const plain=new D(),t=plain.addText(10,12,'α′中文2\nH2O & <x> X_a^b',{chem:false,size:12,font:'Times New Roman',rotation:30,maxWidth:55,lineHeight:1.5,align:'right',
      runs:[{start:0,end:2,bold:true,italic:true,color:'#2468ac'},{start:2,end:4,font:'Microsoft YaHei'},{start:4,end:5,script:'super'},{start:7,end:8,script:'sub'}]});
    const kinds=['arrow','equil','resonance','retro','dashed','noreact','curved','fishhook'];
    kinds.forEach((kind,i)=>plain.addArrow(i*75,20,i*75+50,47,{kind,curv:i===6?.32:i===7?-.56:0}));
    const restored=get(docToCdxml(plain)),cap=[...restored.texts.values()][0];
    const rich=layoutText(restored,cap).items.map(it=>[it.s,it.bold,it.italic,it.c,it.script]);
    const custom=read('<n id="2" p="1 2" Element="7" Charge="1" Isotope="15" NumHydrogens="4"/><n id="3" p="25 2" Element="17" Charge="-1"/>');
    const wedge=read(nodes.replace('id="2"','id="2" EnhancedStereoType="Or" EnhancedStereoGroupNum="4"')+'<b B="2" E="3" Display="WedgeBegin"/>');
    const aromatic=read(Array.from({length:6},(_,i)=>'<n id="'+(i+2)+'" p="'+20*Math.cos(Math.PI*i/3)+' '+20*Math.sin(Math.PI*i/3)+'"/><b B="'+(i+2)+'" E="'+((i+1)%6+2)+'" Order="1.5"/>').join(''));
    const abb=new D(),left=abb.addAtom(0,0),right=abb.addAtom(15,0,{label:'Ph'});
    abb.addBond(left.id,right.id);const expanded=get(docToCdxml(abb));
    const pages=get('<CDXML><page><group><fragment><n id="11" p="0 0"/></fragment></group></page><page><fragment><n id="12" p="0 0"/></fragment></page></CDXML>');
    const page=items=>'<CDXML><page>'+items+'</page></CDXML>';
    const shaft=flags=>'<arrow id="10" Tail3D="0 0 0" Head3D="72 0 0" '+flags+'/>';
    const graphic=flags=>'<graphic id="11" BoundingBox="72 0 0 0" GraphicType="Line" '+flags+'/>';
    const variants=[shaft('NoGo="Cross"'),shaft('NoGo="Hash"'),graphic('ArrowType="FullHead NoGo"'),
      graphic('ArrowType="NoGo"'),graphic('ArrowType="FullHead" NoGo="Cross"'),
      graphic('ArrowType="FullHead" SupersededBy="10"')+shaft('NoGo="Cross"'),
      shaft('ArrowheadHead="HalfLeft" ArrowheadTail="HalfRight"'),shaft('ArrowheadTail="Full"'),
      shaft('LineType="Double" ArrowheadType="Angle"'),shaft('ArrowheadHead="None" ArrowheadTail="Full"'),
      shaft('ArrowheadHead="HalfRight"'),shaft('NoGo="None"'),
      shaft('ArrowheadHead="Full" ArrowheadTail="Full"'),shaft('ArrowheadHead="Full" LineType="Double" ArrowheadType="Angle"'),shaft('ArrowheadHead="Full" NoGo="None"')].map(el=>{
      const {doc,simplified}=cdxmlDrawing(page(el)),r=[...doc.arrows.values()][0];
      if(!r)return [...doc.graphics.values()].map(g=>g.kind+' '+[g.x1,g.x2])[0];
      const saved=D.fromJSON(doc.toJSON()),exported=docToCdxml(saved),ar=[...get(exported).arrows.values()][0];
      return [r.kind,simplified,r.x1>r.x2,ar.kind,ar.x1>ar.x2,exported.includes('NoGo="Cross"'),!!ar.flatHeadRight];
    });
    const label=(props,text)=>'<n id="27" p="0 0" '+props+'><t><s>'+text+'</s></t></n>';
    const labels=[['Isotope="13"','¹³CH₄'],['Element="7" Charge="1"','NH₄⁺'],
      ['Element="8" Charge="-1" NumHydrogens="1"','−OH'],['Element="26" Charge="3"','Fe³⁺'],
      ['Element="1" Isotope="2" NumHydrogens="0"','D'],['Element="8"','H₂O']].map(([props,text])=>{
      const d=read(label(props,text)),a=[...d.atoms.values()][0];
      return [a.el,a.charge,a.iso,JSON.stringify(d.toJSON()).includes('displayText')];
    });
    const deuterium=read(label('Element="1" Isotope="2"','D')+'<n id="28" p="20 0"/><b B="27" E="28"/>');
    // a visible atom number is grouped with its structure and follows its atom
    const {cleanDocument}=await import('./js/cleanup.js');
    const numbered=read('<n id="2" p="0 0"><objecttag TagType="Unknown" Name="number"><t p="-9 2"><s size="7.5">1</s></t></objecttag></n><n id="3" p="12.5 7.2"/><n id="4" p="20 -9"/><n id="5" p="40 -2"/><b B="2" E="3"/><b B="3" E="4"/><b B="4" E="5"/>');
    const mark=()=>{const t=[...numbered.texts.values()][0],q=[...numbered.atoms.values()],sizes=[...numbered.bonds.values()].map(b=>{const u=numbered.atoms.get(b.a),w=numbered.atoms.get(b.b);return Math.hypot(u.x-w.x,u.y-w.y);});return [t.grp>0&&q.every(at=>at.grp===t.grp),Math.hypot(t.x-q[0].x,t.y-q[0].y),Math.max(...sizes)-Math.min(...sizes)];};
    const tagged=[mark(),cleanDocument(numbered,numbered.fragments()).changed,mark()];
    // a label without a structure in the file, on either side of its bond
    const sided=[['NCS','Right'],['SCN','Right'],['SCN','Left'],['OCN','Right'],['MeO2C','Right'],['CH3O','Right']].map(([s,side])=>
      io.identifiers(read('<n id="27" p="0 0" NodeType="Unspecified"><t LabelJustification="'+side+'" LabelAlignment="'+side+'"><s>'+s+'</s></t></n><n id="28" p="'+(side==='Right'?20:-20)+' 0"/><b B="27" E="28"/>')).smiles);
    // Files that hold more than the editor can draw are read, with a note of
    // what was changed; only broken or unsafe ones are refused.
    const bad=[xml(nodes+'<b B="2" E="2"/>'),xml(nodes+'<b B="2" E="4"/>'),xml(nodes+nodes),
      xml('<n id="3" Element="119" p="0 0"/>'),xml('<n id="3" p="NaN 0"/>'),
      '<CDXML><page>',xml(nodes).replace('<page>','<page><script/>'),'<html/>','<!DOCTYPE CDXML [<!ENTITY a "test">]>'+xml(nodes),
      '<?xml-stylesheet type="text/css" href="forbidden.css"?>'+xml(nodes),'<!DOCTYPE CDXML SYSTEM "unrelated.dtd">'+xml(nodes),
      '<CDXML><page>'+'<group>'.repeat(40)+'</group>'.repeat(40)+'</page></CDXML>'];
    const limited=[xml(nodes+'<b B="2" E="3" Order="1 2"/>'),
      ...['NoGo="Slash"','NoGo="Hash" ArrowheadHead="HalfLeft"','NoGo="Cross" LineType="Double" ArrowheadType="Angle"',
        'ArrowheadTail="Full" ArrowheadHead="HalfLeft"','ArrowheadHead="Full" ArrowheadTail="HalfRight"',
        'ArrowheadTail="unknown"','ArrowheadHead="None"','Dipole="yes"','LineType="Double"'].map(f=>page(shaft(f))),
      page(graphic('ArrowType="RetroSynthetic NoGo"')),page(graphic('ArrowType="FullHead NoGo" SupersededBy="10"')+shaft('')),
      page('<curve ArrowheadHead="Full" NoGo="Cross" CurvePoints="0 0 0 0 10 0 20 0 30 0 30 0"/>'),
      ...[['','13CH4'],['Element="1"','D'],['Element="7"','NH4+'],['Element="8"','O−'],
        ['Element="7"','O'],['Element="8" NumHydrogens="2"','OH'],['Element="7" Isotope="14"','¹⁵N'],
        ['Element="8" Charge="1"','O−']].map(([props,text])=>xml(label(props,text))),
      xml(nodes+'<b B="2" E="3" Display="Query"/>'),xml(nodes+'<b B="2" E="3" Order="1.5"/>'),xml('<n id="3" p="0 0" NodeType="ElementList"/>'),
      xml('<n id="3" p="0 0" Radical="Singlet"/>'),xml('<n id="3" p="0 0"><t><s>R1</s></t></n>')];
    const rejects=bad.map(v=>{try{get(v);return false;}catch(e){return e.message.includes('CDXML');}});
    const notes=limited.map(v=>{
      const {doc,notes,simplified}=cdxmlDrawing(v);
      return [[...doc.atoms.values()].map(a=>(a.iso||'')+(a.label||a.el)+(a.charge>0?'+'.repeat(a.charge):a.charge<0?'-'.repeat(-a.charge):'')).join(' '),
        [...doc.bonds.values()].map(b=>b.order+b.stereo).join(),[...doc.arrows.values()].map(r=>r.kind+(r.x1>r.x2?' reversed':'')).join(),[...doc.graphics.values()].map(g=>g.kind).join(),[...doc.texts.values()].map(t=>t.text).join(),
        notes.join(),simplified===notes.length>0&&doc.checks.size===(doc.atoms.size&&notes.length?1:0)];
    });
    return {styles,chiral,variants,labels,sided,tagged,deuterium:io.identifiers(deuterium).smiles,
      kind:[...restored.arrows.values()].map(r=>r.kind),curves:[...restored.arrows.values()].slice(-2).map(r=>r.curv),
      cap:[cap.text===t.text,cap.rotation,cap.align,cap.lineHeight,cap.maxWidth],rich,
      atoms:[...custom.atoms.values()].map(v=>[v.el,v.charge,v.iso]),group:[...wedge.atoms.values()][0].mdlRelative<0,
      arom:io.identifiers(aromatic).smiles,abbr:io.identifiers(expanded).smiles,spread:[...pages.atoms.values()][1].y>30,notes,
      positions:[geom('Left'),geom('Right')],dative:[...one('Order="dative"').bonds.values()][0].order,
      either:[...one('Order="2" Display="Wavy"').bonds.values()][0].stereo,rejects};
  });
  assert(checks.rejects.every(Boolean),JSON.stringify(checks.rejects));
  // (a shaft has no head unless the file gives it one)
  const kinds=[...Array(6).fill('noreact'),'equil','arrow',null,'arrow','fishhook',null,'resonance','retro','arrow'];
  assert.deepEqual(checks.variants,kinds.map((k,i)=>k?[k,i===1,i===7||i===9,k,i===7||i===9,i<6,i===10]:'line 0,72'));
  const query='1 处查询条件没有保留',arrow='1 个箭头的样式已简化',text='1 个原子的文字与文件中的元素数据不一致，按文字读入';
  assert.deepEqual(checks.notes,[['C C','1','','','','已保留 1 处查询条件，确定元素和键级后可计算'],
    ['','','noreact','','',arrow],['','','noreact','','',arrow],['','','noreact','','',arrow],['','','equil','','',arrow],['','','resonance','','',arrow],
    ['','','','line','',arrow],['','','','line','',''],['','','','line','',''],['','','','line','','1 个图形的阴影、渐变等效果已简化'],
    ['','','noreact','','',arrow],['','','noreact','','',''],['','','curved','','',arrow],
    ...['13C','2H','N+','O-','O','O','15N','O-'].map(s=>[s,'','','','',text]),
    ['C C','1','','','',query],['C C','1','','','','1 根 1.5 级键无法归属单双键，按单键读入'],['','','','','[]',query],
    ['C','','','','','1 个原子的部分属性没有保留'],['R1','','','','',text]].map(r=>[...r,true]));
  assert.deepEqual(checks.labels,[['C',0,13,false],['N',1,0,false],['O',-1,0,false],
    ['Fe',3,0,false],['H',0,2,false],['O',0,0,false]]);
  const [drawn,cleaned,tidy]=checks.tagged;
  assert(drawn[0]&&tidy[0]&&cleaned===1&&drawn[2]>3&&tidy[2]<.1&&Math.abs(tidy[1]-drawn[1])<3,JSON.stringify(checks.tagged));
  assert.deepEqual(checks.sided,['CSC#N','CN=C=S','CSC#N','CN=C=O','COC(C)=O','COC']);
  assert.match(checks.deuterium,/\[2H\]/);
  assert(checks.positions[0]<0&&checks.positions[1]>0);
  assert.deepEqual(checks.styles,[['wedge',0],['wedge',20],['hashw',0],['hashw',20],['wavy',0],['dash',0],['hash',0],['bold',0]]);
  assert(checks.chiral.every(Boolean));
  assert.deepEqual(checks.atoms,[['N',1,15],['Cl',-1,0]]);
  assert.equal(checks.dative,9);assert.equal(checks.either,'either');
  assert.equal(checks.arom,'c1ccccc1');assert.equal(checks.abbr,'Cc1ccccc1');
  assert(checks.group&&checks.spread);
  assert.deepEqual(checks.cap,[true,30,'right',1.5,55]);
  assert(checks.rich.some(([s,b,i,c])=>s.startsWith('α')&&b&&i&&c==='#2468ac'));
  for(const [s,script] of [['2','sup'],['2','sub']])assert(checks.rich.some(r=>r[0]===s&&r[4]===script));
  assert.deepEqual(checks.kind,['arrow','equil','resonance','retro','dashed','noreact','curved','fishhook']);
  assert(Math.abs(checks.curves[0]-.32)<.001&&Math.abs(checks.curves[1]+.56)<.001);
  await press('Control+n');await open(sample,8);
  const pre=await p.evaluate(()=>io.identifiers(a.doc).smiles);
  const prior=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  const badStep='<CDXML><page><fragment><n id="8" p="0 0"/></fragment><arrow Tail3D="0 0 0" Head3D="72 0 0" NoGo="Cross" LineType="Double" ArrowheadType="Angle"/></page></CDXML>';
  await p.evaluate(text=>a.importFileData({Name:'ambiguous.cdxml',Text:text}),badStep);
  await frame();
  // read beside the drawing, with the note kept for 结构 → 导入检查
  assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,[...a.doc.arrows.values()].map(r=>r.kind),[...a.doc.checks.values()].flatMap(c=>c.items.map(i=>i.kind))]),[9,['noreact'],['cdxml']]);
  await press('Control+z');assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),prior);
  const wedge=await download('Control+e','cdxml');
  await press('Control+n');await open(wedge,8);
  assert.equal(await p.evaluate(()=>io.identifiers(a.doc).smiles),pre);
  // Left/right in the property inspector agree with the visible side
  // looking from the first atom to the second, including after a flip.
  await press('Control+n');
  const simple='<CDXML><page><fragment><n id="2" p="0 0"/><n id="3" p="20 0"/><b B="2" E="3" Order="2"/></fragment></page></CDXML>';
  await open({name:'bond.cdxml',mimeType:'text/xml',buffer:Buffer.from(simple)},2);
  await p.evaluate(()=>{const ed=a.editor;ed.setTool(a.selectTool());ed.sel.bonds.add([...a.doc.bonds.keys()][0]);ed.selectionChanged();a.ui.refresh();});await frame();
  for(const opt of ['左','右']){
    await p.locator('.bond-offset button').getByText(opt,{exact:true}).click();await frame();
    const y=await p.evaluate(()=>a.editor.currentScene().items.filter(it=>it.t==='line')[1].y1);
    assert(opt==='左'?y<0:y>0);
  }
  await press('Control+n');await open(path.resolve(__dirname,'../examples/rule-17.chemdoc'),44);
  const fmt=p.locator('.xdlg select').first(),hint=p.locator('.xdlg .hint'),submit=p.locator('.dialog .dfoot .primary');
  await press('Control+e');await fmt.selectOption('cdxml');
  assert.match(await hint.innerText(),/结晶溶剂.*SDF/);assert(await submit.isEnabled());
  await fmt.selectOption('smi');assert(await submit.isDisabled());
  await fmt.selectOption('mol');assert(await submit.isEnabled());assert.match(await hint.innerText(),/结晶溶剂/);
  await fmt.selectOption('sdf');assert.match(await hint.innerText(),/OPENDRAW_SOLVATE/);
  const pending=p.waitForEvent('download');await submit.click();
  const sdf=await fs.readFile(await(await pending).path());
  assert.match(sdf.toString(),/OPENDRAW_SOLVATE/);
  await press('Control+n');await open({name:'with-solvent.sdf',mimeType:'chemical/x-mdl-sdfile',buffer:sdf},44);
  assert.deepEqual(await p.evaluate(()=>a.doc.toJSON().records.flatMap(r=>r.props).filter(([k])=>k==='OPENDRAW_SOLVATE')),[['OPENDRAW_SOLVATE','dmf 1']]);
  await p.evaluate(()=>a.editor.selectFragment([...a.doc.atoms.values()].find(t=>t.el==='O'&&t.rad===1).id));
  await press('Control+e');await fmt.selectOption('cdxml');assert.doesNotMatch(await hint.innerText(),/结晶溶剂/);
  await p.locator('.xdlg select').nth(1).selectOption('all');assert.match(await hint.innerText(),/结晶溶剂/);
  await press('Escape');
  // A generated name alone is filtered from picture exports. Do not
  // request an empty image or leave a stale preview when changing scope.
  await press('Control+n');await open(path.resolve(__dirname,'../examples/structure-and-naming.chemdoc'),9);
  await press('v');await press('Escape');await press('Control+0');
  const namePoint=await p.evaluate(()=>{
    const e=a.editor,b=e.svg.getBoundingClientRect(),t=[...a.doc.texts.values()].find(t=>t.gen);
    const g=e.currentScene().textGeom.get(t.id).box;
    const at=e.toScreen({x:(g.x1+g.x2)/2,y:(g.y1+g.y2)/2});
    return [at.x+b.left,at.y+b.top];
  });
  await p.mouse.click(...namePoint);await frame();await press('Control+e');
  const scope=p.locator('.xdlg select').nth(1),preview=p.locator('.xprev img');
  assert.equal(await scope.inputValue(),'sel');
  for(const kind of ['cdxml','png','svg','emf']){
    await fmt.selectOption(kind);
    const positions=[];
    for(const mode of ['sel','all','sel']){
      await scope.selectOption(mode);await frame();
      const empty=mode==='sel';
      assert.equal(await submit.isDisabled(),empty);
      assert.equal(await preview.isHidden(),empty);
      if(empty){
        assert.equal(await preview.getAttribute('src'),null);
        assert.match(await p.locator('.xdlg .xsize').innerText(),/完整结构.*自动名称/);
      }else await preview.evaluate(i=>i.decode());
      positions.push((await scope.boundingBox()).y);
    }
    assert(Math.max(...positions)-Math.min(...positions)<1,kind+' scope moved '+positions);
  }
  await press('Escape');
  console.log('CDXML: 6 ring strokes and 4 carbonyls after import, flips, rotation, re-export, save/reopen; wedge direction, E/Z, stereo groups, labels, 8 arrows, aromatic bonds, pages, '+checks.notes.length+' simplified and '+checks.rejects.length+' refused inputs passed.');
},{width:1310,height:835,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
