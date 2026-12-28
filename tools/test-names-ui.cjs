// Structures from names: read on this computer without the network, PubChem
// only for the rest and only when it may be asked.
const assert=require('node:assert/strict'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,context,frame})=>{
  const asked=[];
  await context.route('https://pubchem.ncbi.nlm.nih.gov/**',r=>{
    const name=decodeURIComponent(/\/name\/([^/]+)\//.exec(r.request().url())?.[1]||'');asked.push(name);
    const known={Aspro:{CID:2244,SMILES:'CC(=O)OC1=CC=CC=C1C(=O)O',IUPACName:'2-acetyloxybenzoic acid'},'50-78-2':{CID:2244,SMILES:'CC(=O)OC1=CC=CC=C1C(=O)O'}}[name];
    return r.fulfill(known?{status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({PropertyTable:{Properties:[known]}})}:{status:404,headers:{'access-control-allow-origin':'*'},body:'{"Fault":{"Message":"No CID found"}}'});
  });
  const dlg=p.locator('.dialog'),input=dlg.locator('input[type=text]'),error=dlg.locator('.err');
  const find=async(name,{online=true,record=true}={})=>{
    await p.keyboard.press('Control+Shift+n');await input.waitFor();
    const box=dlg.locator('input[type=checkbox]');if(await box.isChecked()!==online)await box.click();
    if(name!=null)await input.fill(name);
    if(name==='phenol sodium salt'||name==='二正丙醇镁'){
      await dlg.locator('.lookup-preview img').waitFor({timeout:15000});
      assert.equal(await dlg.locator('.lookup-formula').textContent(),name==='二正丙醇镁'?'C6H14MgO2':'C6H5NaO');
    }
    if(name==='hydroquinone sodium salt'){
      await dlg.locator('.lookup-preview').getByText('请核对成盐位点和离子配比').waitFor({timeout:15000});
    }
    if(name==='甲基-λ⁶-硫烷'){
      const image=dlg.locator('.lookup-preview img');
      await image.waitFor({timeout:15000});
      const size=await image.evaluate(async img=>{
        await img.decode();
        const x=new DOMParser().parseFromString(decodeURIComponent(img.src.split(',').slice(1).join(',')),'image/svg+xml');
        return img.getBoundingClientRect().width/x.documentElement.viewBox.baseVal.width;
      });
      assert.ok(size>1&&size<3,'Small molecule preview must not fill the dialog');
    }
    await dlg.locator('.dfoot .primary').click();
    await p.waitForFunction(()=>!document.querySelector('.dialog')||/本机无法|查询失败|请核对成盐位点|请核对成键数|请核对同位素|无法无损绘制/.test(document.querySelector('.dialog .err').textContent),null,{timeout:20000});
    const left=await dlg.count()?await error.textContent():'';
    if(proof&&left&&record)await dlg.screenshot({path:path.join(proof,'names-failed.png')});
    await p.keyboard.press('Escape');await frame();
    return left;
  };
  const drawing=()=>p.evaluate(()=>({smiles:a.doc.fragments().map(f=>io.identifiers(a.doc,new Set(f)).smiles).sort(),
    records:[...a.doc.atoms.values()].map(x=>x.rec).filter((x,i,l)=>x&&l.indexOf(x)===i).length,names:(a.doc.records?[...a.doc.records.values()]:[]).map(r=>r.name),
    groups:a.doc.importChecks?.map?.(c=>c.kind)||[]}));
  const canonical=s=>p.evaluate(async s=>{const r=await import('./js/rdkit.js'),m=r.rdkit().get_mol(s);try{return m.get_smiles();}finally{m.delete();}},s);
  // Each assay uses a fresh document in this isolated browser. Avoid
  // accumulating unrelated dirty tabs beyond the 32-document limit.
  const clear=async()=>{await p.evaluate(()=>{a.ui.closeModal();a.replaceDoc(new D());a.setDirty(false);});await frame();};

  // The emitted short Chinese name must work offline. An ambiguous
  // residue boundary must not append a molecule to the active drawing.
  await clear();
  assert.equal(await find('硫酸乙甲酯',{online:false}),'');
  assert.deepEqual((await drawing()).smiles,[await canonical('COS(=O)(=O)OCC')]);
  await p.keyboard.press('Control+z');await frame();assert.deepEqual((await drawing()).smiles,[]);
  await p.keyboard.press('Control+y');await frame();
  assert.deepEqual((await drawing()).smiles,[await canonical('CCOS(=O)(=O)OC')]);
  await p.keyboard.press('Control+Shift+n');await input.waitFor();
  assert.equal(await dlg.locator('input[type=checkbox]').isChecked(),false);
  await input.fill('硫酸乙烯丙酯');await dlg.locator('.dfoot .primary').click();
  await p.waitForFunction(()=>!!document.querySelector('.dialog .err')?.textContent);
  assert.deepEqual((await drawing()).smiles,[await canonical('CCOS(=O)(=O)OC')]);
  await p.keyboard.press('Escape');await frame();
  await clear();assert.equal(await find('碳酸氢乙酯',{online:false}),'');
  assert.deepEqual((await drawing()).smiles,[await canonical('CCOC(=O)O')]);
  await clear();assert.equal(await find('碳酸氢乙炔基酯',{online:false}),'');
  assert.deepEqual((await drawing()).smiles,[await canonical('C#COC(=O)O')]);
  await p.keyboard.press('Control+z');await frame();
  assert.deepEqual((await drawing()).smiles,[]);
  assert.deepEqual(asked,[]);
  // Local preview through the real command. No lookup as a side effect
  // of typing, even if remote fallback has been enabled.
  await clear();await p.keyboard.press('Control+Shift+n');await input.waitFor();
  assert.equal(await dlg.locator('input[type=checkbox]').isChecked(),false);
  await dlg.locator('.lookup-example').first().click();
  const image=dlg.locator('.lookup-preview img');
  await image.waitFor({timeout:20000});
  assert.equal(await dlg.locator('.lookup-formula').textContent(),'C9H8O4');
  await input.fill('2,7-二溴-9,9-二辛基芴');await image.waitFor({timeout:20000});
  assert.equal(await dlg.locator('.lookup-formula').textContent(),'C29H40Br2');
  if(proof)await dlg.screenshot({path:path.join(proof,'names-zh.png')});
  await dlg.locator('input[type=checkbox]').click();
  await input.fill('Aspro');await dlg.locator('.lookup-message',{hasText:'暂无'}).waitFor();
  assert.deepEqual(asked,[]);
  await input.fill('二氯苯');
  await dlg.locator('.dfoot .primary').click();
  await p.waitForFunction(()=>document.querySelector('.dialog .err')?.textContent.includes('唯一结构'));
  assert.equal((await drawing()).smiles.length,0);
  await clear();
  await p.evaluate(()=>{a.history.run(()=>{const t=a.doc.addText(0,0,'2-(乙酰氧基)苯甲酸');a.editor.sel.texts.add(t.id);});a.editor.requestRender();a.editor.svg.focus();});
  assert.equal(await find(null),'');
  assert.deepEqual((await drawing()).smiles,[await canonical('CC(=O)Oc1ccccc1C(=O)O')]);
  assert.deepEqual(asked,[]);
  // systematic names, as typed and as printed, without a request
  for(const [name,smiles] of [
    ['2-(乙酰氧基)苯甲酸','CC(=O)Oc1ccccc1C(=O)O'],
    ['(S)-2-羟基丙酸','C[C@H](O)C(=O)O'],
    ['(4R)-对-薄荷-1,8-二烯-6-酮','C=C(C)[C@@H]1CC=C(C)C(=O)C1'],
    ['(3S,6E)-金合欢-1,6,10-三烯-3-醇','C=C[C@@](C)(O)CC/C=C(\\C)CCC=C(C)C'],
    ['(8S)-3-甲氧基-苄基四氢异喹啉-2,12-二醇','COc1cc2c(cc1O)[C@H](Cc1ccc(O)cc1)NCC2'],
    ['(R)-香芹酮','C=C(C)[C@@H]1CC=C(C)C(=O)C1'],
    ['2-acetoxybenzoic acid','CC(=O)Oc1ccccc1C(=O)O'],
    ['(2S,3R)-2-amino-3-hydroxybutanoic acid','C[C@@H](O)[C@H](N)C(=O)O'],
    ['N,N′-dicyclohexylcarbodiimide','C1CCC(CC1)N=C=NC1CCCCC1'],
    ['(E)-1-(4-Methoxyphenyl)-3-phenylprop-2-en-1-one','COc1ccc(cc1)C(=O)/C=C/c1ccccc1'],
    ['1,3,7-trimethylpurine-2,6-dione','Cn1cnc2c1c(=O)n(C)c(=O)n2C'],
  ]){
    await clear();assert.equal(await find(name),'',name);
    const d=await drawing();assert.deepEqual(d.smiles,[await canonical(smiles)],name);assert.deepEqual(d.names,[name]);
  }
  assert.deepEqual(asked,[]);
  // a racemate stays one
  await clear();assert.equal(await find('rac-2-bromobutane'),'');
  assert((await p.evaluate(()=>[...a.doc.atoms.values()].some(x=>x.stGroup||x.mdlRelative))),'racemic mark kept');
  const notice=p.locator('#toasts .toast',{hasText:'已保留混合立体分组'});
  await notice.waitFor();
  if(proof){
    await notice.evaluate(t=>Promise.all(t.getAnimations().map(a=>a.finished)));
    const {x,y,width,height}=await notice.boundingBox();
    await p.screenshot({path:path.join(proof,'import-stereo.png'),clip:{x:x-10,y:y-10,width:width+20,height:height+20}});
  }
  assert.equal(await p.locator('#toasts .toast').count(),1);
  await p.evaluate(()=>{a.editor.setTool({kind:'select'});a.editor.selectAll();a.ui.refresh()});await frame();
  const side=p.locator('.warnline',{hasText:'已保留混合立体分组'});
  await side.waitFor();
  const line=await side.evaluate(t=>{
    const label=t.querySelector('span').getBoundingClientRect(),actions=t.querySelector('.wl-acts').getBoundingClientRect();
    return {overflow:t.scrollWidth>t.clientWidth+1,same:Math.abs(label.y+label.height/2-actions.y-actions.height/2)<2};
  });
  if(proof)await side.screenshot({path:path.join(proof,'check-line.png'),animations:'disabled'});
  assert.deepEqual(line,{overflow:false,same:true});
  const button=notice.getByRole('button',{name:'查看',exact:true});
  const rect=await notice.locator('.toast-msg').boundingBox(), b=await button.boundingBox();
  assert(rect.height<24&&b.x>=rect.x+rect.width&&Math.abs(rect.y+rect.height/2-b.y-b.height/2)<2);
  await button.click();await dlg.waitFor();
  assert.match(await dlg.innerText(),/混合（AND）/);
  assert.match(await dlg.innerText(),/唯一立体异构体/);
  await p.keyboard.press('Escape');await frame();
  // A recognised synonym stays local even with the online box checked.
  for(const [name,smiles] of [['aspirin','CC(=O)Oc1ccccc1C(=O)O'],['Acetaminophen','CC(=O)Nc1ccc(O)cc1']]){
    await clear();assert.equal(await find(name),'');assert.deepEqual(asked,[]);
    assert.deepEqual((await drawing()).smiles,[await canonical(smiles)]);
  }
  // The unknown trade name and CAS number still go to the stub.
  await clear();assert.equal(await find('Aspro'),'');assert.deepEqual(asked,['Aspro']);
  assert.deepEqual((await drawing()).smiles,[await canonical('CC(=O)Oc1ccccc1C(=O)O')]);
  await clear();assert.equal(await find('50-78-2'),'');assert.deepEqual(asked,['Aspro','50-78-2']);
  // where reading stopped; nothing sent when that is switched off, and the choice stays
  await clear();assert.match(await find("tris(2,2'-bipyridine)ruthenium(II)",{online:false}),/“ruthenium\(II\)”无法识别/);
  assert.equal(asked.length,2);
  assert.equal(await p.evaluate(()=>a.settings.namesOnline),false);
  assert.match(await find('4-methyl-nonsense'),/“nonsense”无法识别|“.*sense”无法识别/);assert.equal(asked.length,3);
  assert.equal((await drawing()).smiles.length,0);
  // a name written in the drawing and selected is taken over, its line breaks mended
  await clear();
  await p.evaluate(()=>{a.history.run(()=>{const t=a.doc.addText(0,0,'3-(4-chlorophenyl)-\n2-methylpropanoic\nacid',{align:'center'});a.editor.sel.texts.add(t.id);});a.editor.requestRender();a.editor.svg.focus();});
  await p.keyboard.press('Control+Shift+n');await input.waitFor();assert.equal(await input.inputValue(),'3-(4-chlorophenyl)-2-methylpropanoic acid');
  if(proof)await dlg.screenshot({path:path.join(proof,'names.png')});
  await dlg.locator('.dfoot .primary').click();await dlg.waitFor({state:'detached',timeout:20000});
  assert.deepEqual((await drawing()).smiles,[await canonical('CC(Cc1ccc(Cl)cc1)C(=O)O')]);
  // An offline coordination name is still one connected, editable graph.
  const metal='Δ-三(2,2′-联吡啶)合钌(II)离子';
  await p.evaluate(()=>a.ui.toast('old-check','info',{label:'查看',run:()=>{throw Error('stale action');}},12000,{owner:a.doc}));
  assert.equal(await p.locator('#toasts .toast',{hasText:'old-check'}).count(),1);
  await clear();
  assert.equal(await p.locator('#toasts .toast',{hasText:'old-check'}).count(),0);
  assert.equal(await find(metal,{online:false}),'');
  const geometry=await p.evaluate(async()=>{
    const {namingGroups,namingInputGroup}=await import('./js/namer.js');
    const {namePreparedStructure}=await import('./js/naming.js');
    const {makeSdf}=await import('./js/exporter.js');
    const again=D.fromJSON(JSON.parse(JSON.stringify(a.doc.toJSON())));
    const gs=namingGroups(again,[...again.atoms.keys()]);
    const rec=namingInputGroup(again,gs[0],{});
    return {count:gs.length,name:namePreparedStructure(rec,'zh').name,sdf:makeSdf(again)};
  });
  assert.equal(geometry.count,1);
  assert.equal(geometry.name,metal);
  assert.match(geometry.sdf,/OPENDRAW_COORD_GEOMETRY>\s+delta/);
  if(proof)await p.screenshot({path:path.join(proof,'names-coordination.png')});
  // A 7-membered fused phosphane and an oxaphosphane. Both used to
  // insert the opposite enantiomer even though the preview looked plausible.
  for(const [label,source] of [
    ['(R)-1-苯基-2,3,4,5-四氢-1H-1-苯并磷杂环庚熳','c1ccc([P@@]2CCCCc3ccccc32)cc1'],
    ['(5S)-5-phenyl-2,3,4,5-tetrahydro-1,5-benzoxaphosphepine','c1ccc([P@]2CCCOc3ccccc32)cc1']
  ]){
    await clear();
    const prior=asked.length;
    assert.equal(await find(label,{online:false}),'');
    assert.deepEqual((await drawing()).smiles,[await canonical(source)]);
    assert.equal(asked.length,prior);
  }
  const esterSites=[
    ['1,1,1-叁(羟甲基)乙烷','CC(CO)(CO)CO'],
    ['1,1,2,2-肆(羟甲基)乙烷','OCC(CO)C(CO)CO'],
    ['膦酸二甲(基)酯','CO[PH](=O)OC'],
    ['环己甲酸乙(基)酯','CCOC(=O)C1CCCCC1'],
    ['甲基膦酸二乙(基)酯','CCOP(C)(=O)OCC'],
    ['4-乙基苯磺酸甲(基)酯','CCc1ccc(S(=O)(=O)OC)cc1'],
    ['己硫代酸-S-乙(基)酯','CCCCCC(=O)SCC'],
    ['己硒代酸-O-乙(基)酯','CCCCCC(=[Se])OCC'],
    ['4-hydroxybenzoic acid acetate','CC(=O)Oc1ccc(C(=O)O)cc1'],
    ['4-羟基苯甲酸乙酸酯','CC(=O)Oc1ccc(C(=O)O)cc1'],
    ['4-乙酰氧基苯甲酸','CC(=O)Oc1ccc(C(=O)O)cc1'],
    ['4-acetylbenzoic acid','CC(=O)c1ccc(C(=O)O)cc1'],
    ['水杨酸乙酸酯','CC(=O)Oc1ccccc1C(=O)O'],
    ['3-氯-邻苯二甲酸氢-1-乙(基)酯','CCOC(=O)c1cccc(Cl)c1C(=O)O'],
    ['硫酸氢乙(基)酯','CCOS(=O)(=O)O'],
    ['丁二酸(2-乙酰氧基乙基)甲基酯','COC(=O)CCC(=O)OCCOC(C)=O'],
    ['3-苯甲酰氧基丙酸','O=C(O)CCOC(=O)c1ccccc1'],
    ['(S)-乳酸乙酸酯','CC(=O)O[C@@H](C)C(=O)O'],
  ];
  for(const [name,formula]of [
    ['calcium bis [ethyl malonate]','C10H14CaO8'],
    ['calcium bis(methyl hydrogen phosphate)','C2H8CaO8P2'],
    ['叁(磷酸氢甲酯根)铝','C3H12AlO12P3'],
    ['4-hydroxybenzoic acid acetate','C9H8O4'],
    ['4-acetylbenzoic acid','C9H8O3'],
  ]){
    await clear();
    const prior=asked.length;
    await p.keyboard.press('Control+Shift+n');await input.waitFor();
    await input.fill(name);
    await dlg.locator('.lookup-formula',{hasText:formula}).waitFor({timeout:12000});
    assert.equal(await dlg.locator('.lookup-formula').textContent(),formula,name);
    assert.equal(asked.length,prior,name);
  }
  const saltSites=[
    ['甲铵离子','C[NH3+]'],
    ['硝酰基正离子','O=[N+]=O'],
    ['氯化硝基正离子','O=[N+]=O.[Cl-]'],
    ['硝酰氯','O=[N+]([O-])Cl'],
    ['(phenylethynyl)trimethylammonium chloride','C[N+](C)(C)C#Cc1ccccc1.[Cl-]'],
    ['{[1-(叔丁氧羰基)哌啶-4-亚基](氟)甲基}(4-甲氧基苯基)碘正离子','COc1ccc([I+]C(F)=C2CCN(C(=O)OC(C)(C)C)CC2)cc1'],
    ['溴化[2-(乙氧羰基)乙基]三甲基铵','CCOC(=O)CC[N+](C)(C)C.[Br-]'],
    ['methyl(cyclobutyl)iodonium bromide','C[I+]C1CCC1.[Br-]'],
    ['[(cyclobutyl)methyl]iodonium bromide','[IH+]CC1CCC1.[Br-]'],
    ['二苯基碘正离子','c1ccccc1[I+]c1ccccc1'],
    ['二甲基甲氧烷正离子','C[OH+]C'],
    ['溴化四乙基甲磷烷正离子','CC[P+](CC)(CC)CC.[Br-]'],
    ['trimethylsulfonium iodide','C[S+](C)C.[I-]'],
    ['二烯丙基二甲基氯化铵','C=CC[N+](C)(C)CC=C.[Cl-]'],
    ['diallyldimethylammonium chloride','C=CC[N+](C)(C)CC=C.[Cl-]'],
    ['双(2-羟乙基)二甲基溴化铵','C[N+](C)(CCO)CCO.[Br-]'],
    ['[dimethyl(bis(2-hydroxyethyl))ammonium] bromide','C[N+](C)(CCO)CCO.[Br-]'],
    ['methyl(tris(2-hydroxyethyl))ammonium bromide','C[N+](CCO)(CCO)CCO.[Br-]'],
    ['diisopropyldimethylammonium chloride','CC(C)[N+](C)(C)C(C)C.[Cl-]'],
    ['十六烷基(三甲基)铵','CCCCCCCCCCCCCCCC[N+](C)(C)C'],
    ['十六烷基三甲基溴化铵','CCCCCCCCCCCCCCCC[N+](C)(C)C.[Br-]'],
    ['hexadecyltrimethylammonium bromide','CCCCCCCCCCCCCCCC[N+](C)(C)C.[Br-]'],
    ['溴化二(十二烷基)二甲基铵','CCCCCCCCCCCC[N+](CCCCCCCCCCCC)(C)C.[Br-]'],
    ['tetradecylammonium bromide','CCCCCCCCCCCCCC[NH3+].[Br-]'],
    ['十四烷基二甲基苄基氯化铵','CCCCCCCCCCCCCC[N+](C)(C)Cc1ccccc1.[Cl-]'],
    ['溴化(3-乙氧基-3-氧亚基丙基)(三甲基)铵','CCOC(=O)CC[N+](C)(C)C.[Br-]'],
    ['硝酸四甲基铵','C[N+](C)(C)C.[O-][N+](=O)[O-]'],
    ['氯化[2-(乙酰氧基)乙基](三甲基)铵','CC(=O)OCC[N+](C)(C)C.[Cl-]'],
    ['四丁基氟化铵','CCCC[N+](CCCC)(CCCC)CCCC.[F-]'],
    ['四氯合锌(II)酸钾','[K+].[K+].[Zn-2](Cl)(Cl)(Cl)Cl'],
    ['potassium bromidotrichloridoaluminate(III)','[K+].[Al-](Cl)(Cl)(Cl)Br'],
    ['四氯合铝(III)酸钙','Cl[Al-](Cl)(Cl)Cl.Cl[Al-](Cl)(Cl)Cl.[Ca+2]'],
    ['calcium bis(tetrafluoroborate)','F[B-](F)(F)F.F[B-](F)(F)F.[Ca+2]'],
    ['calcium bis [ethyl malonate]','CCOC(=O)CC(=O)[O-].CCOC(=O)CC(=O)[O-].[Ca+2]'],
    ['calcium ethylmalonate','CCC(C(=O)[O-])C(=O)[O-].[Ca+2]'],
    ['calcium bis(methyl hydrogen phosphate)','COP(=O)(O)[O-].COP(=O)(O)[O-].[Ca+2]'],
    ['双(磷酸氢甲酯根)锌','COP(=O)(O)[O-].COP(=O)(O)[O-].[Zn+2]'],
    ['aluminium tris(methyl butanedioate)','COC(=O)CCC(=O)[O-].COC(=O)CCC(=O)[O-].COC(=O)CCC(=O)[O-].[Al+3]'],
    ['叁(磷酸氢甲酯根)铝','COP(=O)(O)[O-].COP(=O)(O)[O-].COP(=O)(O)[O-].[Al+3]'],
    ['溴化[2-(乙氧羰基)乙基]三甲铵','CCOC(=O)CC[N+](C)(C)C.[Br-]'],
    ['[2-(乙氧羰基)乙基]三甲胺溴盐','CCOC(=O)CC[N+](C)(C)C.[Br-]'],
    ['benzyl alcohol calcium salt','[O-]Cc1ccccc1.[O-]Cc1ccccc1.[Ca+2]'],
    ['二(氯乙酸)钙','ClCC(=O)[O-].ClCC(=O)[O-].[Ca+2]'],
    ['二氯乙酸钙','ClC(Cl)C(=O)[O-].ClC(Cl)C(=O)[O-].[Ca+2]'],
    ['琥珀酸钠乙(基)酯','CCOC(=O)CCC(=O)[O-].[Na+]'],
    ['calcium bis(ethyl butanedioate)','CCOC(=O)CCC(=O)[O-].CCOC(=O)CCC(=O)[O-].[Ca+2]'],
    ['二(苯基甲醇)钙','[O-]Cc1ccccc1.[O-]Cc1ccccc1.[Ca+2]'],
    ['二苯基甲醇钙','[O-]C(c1ccccc1)c1ccccc1.[O-]C(c1ccccc1)c1ccccc1.[Ca+2]'],
    ['二[(R)-丁-2-醇]镁','C[C@H](CC)[O-].C[C@H](CC)[O-].[Mg+2]'],
    ['二[(Z)-丁-2-烯-1-醇]钙','C/C=C\\C[O-].C/C=C\\C[O-].[Ca+2]'],
    ['丁二(硫代酸)锂-S-乙(基)酯','CCSC(=O)CCC(=S)[O-].[Li+]'],
    ['柠檬酸氢钾-5-乙(基)酯','CCOC(=O)CC(O)(CC(=O)O)C(=O)[O-].[K+]'],
    ['phenol sodium salt','[O-]c1ccccc1.[Na+]'],
    ['sodium phenolate','[O-]c1ccccc1.[Na+]'],
    ['苯酚钠','[O-]c1ccccc1.[Na+]'],
    ['methanethiol sodium salt','C[S-].[Na+]'],
    ['methylsulfane sodium salt','C[S-].[Na+]'],
    ['sodium ethylsulfide','CC[S-].[Na+]'],
    ['乙(基)硫(化)钠','CC[S-].[Na+]'],
    ['二正丙醇镁','CCC[O-].CCC[O-].[Mg+2]'],
    ['magnesium dipropoxide','CCC[O-].CCC[O-].[Mg+2]'],
    ['propan-2-ol magnesium salt','CC(C)[O-].CC(C)[O-].[Mg+2]'],
    ['4-hydroxybenzoic acid calcium salt','Oc1ccc(C(=O)[O-])cc1.Oc1ccc(C(=O)[O-])cc1.[Ca+2]'],
    ['2,4-dinitrophenol potassium salt','[O-]c1ccc([N+](=O)[O-])cc1[N+](=O)[O-].[K+]'],
    ['(2R)-butan-2-ol sodium salt','C[C@H](CC)[O-].[Na+]'],
    ['甲氧(化)钠','C[O-].[Na+]'],
    ['sodium salt of ethanol','CC[O-].[Na+]'],
  ];
  for(const [label,src]of [...saltSites,...esterSites]){
    await clear();
    const prior=asked.length;
    assert.equal(await find(label,{online:true,record:false}),'',label);
    assert.deepEqual((await drawing()).smiles,(await canonical(src)).split('.').sort(),label);
    assert.equal(asked.length,prior,label);
  }
  console.log('Ester lookup:',esterSites.length,'inserted, 5 local formula previews');
  const invalidSalts=[
    'magnesium tris(tetrafluoroborate)',
    'lithium tris(tetraethylboranuide)',
    'calcium bis(ethyl-malonate)',
    'calcium bis(ethylmalonate)',
    'calcium tris(methyl hydrogen phosphate)',
    'calcium(III) bis(ethyl malonate)',
    'sodium bis(ethyl sulfate)',
    'aluminium bis(methyl succinate)',
    'calcium bis(ethyl malonate) hydrate',
    'hydroquinone sodium salt',
    'ethane-1,2-diol sodium salt',
    'benzene sodium salt',
    'methanol disodium salt',
    '2-mercaptoethanol potassium salt',
    'ferrocene sodium salt',
    'phenol disodium salt',
    'sodium dimethylsulfide',
    'phenol zinc salt',
    'phenol copper salt',
    'phenol iron(II) salt',
    'phenol ammonium salt',
  ];
  for(const label of invalidSalts){
    await clear();
    const prior=asked.length;
    assert.match(await find(label,{online:true,record:false}),/成盐位点/,label);
    assert.deepEqual((await drawing()).smiles,[],label);
    assert.equal(asked.length,prior,label);
  }
  console.log('Offline salts:',saltSites.length,'inserted,',invalidSalts.length,'refused without PubChem');
  // Even with remote fallback enabled and a replacement selected,
  // ambiguous, non-stoichiometric or unrepresentable input leaves
  // the original record and its undo history alone.
  await clear();assert.equal(await find('乙醇',{online:false}),'');
  await p.keyboard.press('Control+a');await frame();
  const snapshot=()=>p.evaluate(()=>[a.doc.version,[...a.doc.atoms.values()],[...a.doc.bonds.values()],
    [...a.doc.records.values()],[...a.editor.selectedAtomIds()].sort()]);
  const kept=await snapshot(),nRequests=asked.length;
  assert(kept.at(-1).length>=3);
  let rejections=0,insertions=0;
  for(const [word,reason]of [
    ['2,4,6,8-tetrahydronaphthalene','请补充位次或构型'],
    ['2,4,6,8-四氢化萘','请补充位次或构型'],
    ['2,4,6,8-tetrahydroquinoline N-oxide','请补充位次或构型'],
    ['2,4,6,8-tetrahydro-1-cyclohexylnaphthalene','请补充位次或构型'],
    ['pyrazine-2-carboxylic acid N-oxide','请补充位次或构型'],
    ['吡嗪-2-甲酸N-氧化物','请补充位次或构型'],
    ['pyrazine-2-carboxylic acid N-oxide hydrochloride','请补充位次或构型'],
    ['3-methylfurazan N-oxide','请补充位次或构型'],
    ['pyrazine-2-thiol oxide','请补充位次或构型'],
    ['iron(III) monolactate','请核对成盐位点和离子配比'],
    ['iron(III) dilactate','请核对成盐位点和离子配比'],
    ['iron(III) tetralactate','请核对成盐位点和离子配比'],
    ['magnesium(II) monolactate dihydrate','请核对成盐位点和离子配比'],
    ['copper(II) monosalicylate','请核对成盐位点和离子配比'],
    ['magnesium(II) disuccinate','请核对成盐位点和离子配比'],
    ['triiron(III) dicitrate','请核对成盐位点和离子配比'],
    ['pyridinium dilactate','请核对成盐位点和离子配比'],
    ['tetramethylammonium disalicylate','请核对成盐位点和离子配比'],
    ['triammonium dihydrogen citrate','请核对成盐位点和离子配比'],
    ['三水合二乳酸铁(III)','请核对成盐位点和离子配比'],
    ['柠檬酸氢三钠','请核对成盐位点和离子配比'],
    ['sodium disilicate','暂不支持该缩合阴离子的结构'],
    ['sodium tetraborate','暂不支持该缩合阴离子的结构'],
    ['iron(III) mononitrate trihydrate','请核对成盐位点和离子配比'],
    ['iron(II) tetranitrate dihydrate','请核对成盐位点和离子配比'],
    ['magnesium(II) mononitrate dihydrate','请核对成盐位点和离子配比'],
    ['pyridine chloride dihydrate','请核对成盐位点和离子配比'],
    ['tetramethylammonium dichloride dihydrate','请核对成盐位点和离子配比'],
    ['spirobi[1,3-thiazolidine]','请核对成键数和位次'],
    ['pentamethylpyrrole chloride dihydrate','请核对成盐位点和离子配比'],
    ['1,1-二磷杂环辛-1,3,5,7-四烯','请补充位次或构型'],
    ['1-甲基吡啶','请核对成键数和位次'],
    ['1-methyl-3-picoline N-oxide','请补充位次或构型'],
    ['1-methylnicotinic acid','请补充位次或构型'],
    ['1-ethylpyrazino[2,3-b]pyrazine','请补充位次或构型'],
    ['nicotinonitrile N-oxide','请补充位次或构型'],
    ['hexamethylpyrrole','请补充位次或构型'],
    ['pyridine chloride','请核对成盐位点和离子配比'],
    ['1-甲基吡啶N-氧化物','请核对成键数和位次'],
    ['N-ethylpyridine','请核对成键数和位次'],
    ['1-methylquinoline N-oxide','请核对成键数和位次'],
    ['3-methyloxazole','请核对成键数和位次'],
    ['2-(pyridin-1-yl)ethanol','请核对成键数和位次'],
    ['1-乙基噻吩','请核对成键数和位次'],
    ['3-甲基哒嗪N-氧化物','请补充位次或构型'],
    ['(1-methylphenyl) acetate','请补充位次或构型'],
    ['ethanesulfonothioic acid','请补充位次或构型'],
    ['(adamantyl)trimethylammonium chloride','请补充位次或构型'],
    ['dichlorobenzene','请补充位次或构型'],['bromobutane','请补充位次或构型'],
    ['甲酸(三甲硅基甲基)酯','请补充位次或构型'],['三甲硅基甲醇','请补充位次或构型'],
    ['己二(硫代)酸','请补充位次或构型'],['hexanedithioic S-acid','请补充位次或构型'],
    ['hexaneselenothioic acid','请补充位次或构型'],
    ['ethane-1,2-diaminium chloride','请核对成盐位点和离子配比'],
    ['[²H]甲烷','请核对同位素标记的位置和原子数'],
    ['[O,2-2H]ethanol','请核对同位素标记的位置和原子数'],
    ['tetrabutylammonium tribromide','无法无损绘制三溴离子']
  ]){
    await p.keyboard.press('Control+Shift+n');await input.waitFor();
    await dlg.locator('.replace-molecule input').check();
    await dlg.locator('label.check:not(.replace-molecule) input').check();
    await input.fill(word);
    await dlg.locator('.lookup-message',{hasText:reason}).waitFor({timeout:16000});
    assert.equal(await dlg.locator('.lookup-preview img').count(),0,word);
    await dlg.locator('.dfoot .primary').click();
    await p.waitForFunction(()=>!!document.querySelector('.dialog input[type=text]:not([readonly])')&&
      !document.querySelector('.dialog .err')?.textContent.includes('正在'));
    assert.match(await error.textContent(),/请核对|唯一结构|无法无损绘制|暂不支持该缩合阴离子的结构/,word);
    await p.keyboard.press('Escape');await frame();
    assert.deepEqual(await snapshot(),kept,word);
    assert.equal(asked.length,nRequests,word);
    rejections++;
  }
  await p.keyboard.press('Control+z');await frame();assert.equal((await drawing()).smiles.length,0);
  for(const [word,formula,sample,preview=formula,waters]of [
    ['1,2,3,4-四氢化萘','C10H12',false],
    ['2,2′(1H,1′H)-螺二萘','C19H16',false],
    ['3-羧基-1-甲基吡啶氯化盐','C7H8ClNO2',false],
    ['3-(过氧羧基)-1-甲基吡啶氯化盐','C7H8ClNO3',false],
    ['二水合柠檬酸锌','C12H14O16Zn3',false,'C12H10O14Zn3·2H2O',2],
    ['四水合柠檬酸钙','C12H18Ca3O18',false,'C12H10Ca3O14·4H2O',4],
    ['magnesium(II) bis(citrate) dihydrate','C12H14Mg3O16',false,'C12H10Mg3O14·2H2O',2],
    ['苯基硼酸二钠','C6H5BNa2O2',false],
    ['硼酸二钠苯酯','C6H5BNa2O3',false],
    ['三氟(甲基)硼酸钾','CH3BF3K',false],
    ['(三氟甲基)硼酸二钾','CBF3K2O2',false],
    ['四苯硼钠','C24H20BNa',false],
    ['三羟基·(4-氟苯基)合硼(III)酸钠','C6H7BFNaO3',false],
    ['lithium triethylborohydride','C6H16BLi',false],
    ['二(甲基次硼酸)镁','C2H8B2MgO2',false],
    ['二(二甲基次硼酸)镁','C4H12B2MgO2',false],
    ['二(甲基次膦酸)镁','C2H8MgO4P2',false],
    ['二(二甲基次膦酸)镁','C4H12MgO4P2',false],
    ['苯基硼酸钠甲酯','C7H8BNaO2',false],
    ['叁(甲基硼酸甲酯根)铁(III)','C6H18B3FeO6',false],
    ['2,4-二氯苯氧乙酸钠','C8H5Cl2NaO3',false],
    ['LiBOB','C4BLiO8',false],
    ['NaDFOB','C2BF2NaO4',false],
    ['氯(二氟)(甲基)硼酸钠','CH3BClF2Na',false],
    ['二氟二(4-氟苯基)硼酸钠','C12H8BF4Na',false],
    ['氯·二氟·羟基合硼(III)酸钠','BClF2HNaO',false],
    ['二[氯·三氟合硼(III)酸]镁','B2Cl2F6Mg',false],
    ['六水合乳酸镁','C6H22MgO12',false,'C6H10MgO6·6H2O',6],
    ['iron(III) lactate','C9H15FeO9',false],
    ['iron(III) tris(succinate)','C12H12Fe2O12',false],
    ['水杨酸镁','C14H10MgO6',false],
    ['二氯乙酸钠','C2HCl2NaO2',false],
    ['硼砂','B4H20Na2O17',false,'Na2[B4O5(OH)4]·8H2O',8],
    ['五水合四硼酸钠','B4H10Na2O12',false,'Na2[B4O5(OH)4]·3H2O',3],
    ['iron(III) nitrate trihydrate','FeH6N3O12',false,'Fe(NO3)3·3H2O',3],
    ['magnesium dinitrate dihydrate','H4MgN2O8',false,'Mg(NO3)2·2H2O',2],
    ['7,8-双脱氢胆固醇','C27H44O',false],
    ['氯化钙二水合物','CaCl2H4O2',false,'CaCl2·2H2O',2],
    ['六水合氯化铁(Ⅲ)','Cl3FeH12O6',false,'FeCl3·6H2O',6],
    ['pyrazine-2-carboxylic acid 1-oxide','C5H4N2O3',false],
    ['3-methylfurazan 5-oxide','C3H4N2O2',false],
    ['氮杂环丙烯','C2H3N',false],
    ['1,3,5-三磷杂环己熳','C3H3P3',false],
    ['4-甲基-1,5-二磷杂-3,7-二硼杂环辛-1,3,5,7-四烯','C5H6B2P2',false],
    ['1-硫杂-4-氮杂环庚-2,4,6-三烯','C5H5NS',false],
    ['iron(III) chloride hexahydrate','Cl3FeH12O6',false,'FeCl3·6H2O',6],
    ['五水合硫酸铜','CuH10O9S',false,'CuSO4·5H2O',5],
    ['硫酸钠·10H₂O','H20Na2O14S',false,'Na2SO4·10H2O',10],
    ['六水合硝酸钴(II)','CoH12N2O12',false,'Co(NO3)2·6H2O',6],
    ['2-甲基吡啶N-氧化物','C6H7NO',false],
    ['1-甲基-1,2-二氢吡啶N-氧化物','C6H9NO',false],
    ['1-甲基哌啶N-氧化物','C6H13NO',false],
    ['3-甲基哒嗪1-氧化物','C5H6N2O',false],
    ['3-甲基哒嗪2-氧化物','C5H6N2O',false],
    ['萘-2-二氨亚基替磺酸','C10H10N2OS',false],
    ['乙羟氨亚基替磺酸','C2H7NO3S',false],
    ['4-苯基-4H-二噻吩并[3,2-b:2′,3′-d]磷杂环戊二烯 4-氧化物','C14H9OPS2',false],
    ['1-methyl-1,2-dihydro-3-picoline N-oxide','C7H11NO',false],
    ['3-氰基吡啶1-氧化物','C6H4N2O',false],
    ['3-氧氰基吡啶','C6H4N2O',false],
    ['五甲基吡咯','C9H15N',false],
    ['butane-2-dithiosulfinic acid','C4H10S3',false],
    ['乙硫代磺-S-酸','C2H6O2S2',false],
    ['乙硫代磺-O-酸','C2H6O2S2',false],
    ['乙酸2-氟苯酯','C8H7FO2',false],
    ['乙酸2-氟苄酯','C9H9FO2',false],
    ['(¹³C)甲烷','¹³CH4',false],['[¹³C]甲烷','[¹³C]H4',true],
    ['[O,2,2,2-²H₄]乙醇','C2H2[²H4]O',true],['[²H₁]甲烷','CH3[²H]',true],
    ['氯化甲基(三甲基硅基)碘正离子','C4H12ClISi',false],['氯化叔丁基(甲基)碘正离子','C5H12ClI',false],
    ['环丁基自由基','C4H7',false],['3-甲基三硅硫烷','CH10S2Si3',false]
  ]){
    await clear();await p.keyboard.press('Control+Shift+n');await input.waitFor();
    await input.fill(word);await dlg.locator('.lookup-preview img').waitFor({timeout:16000});
    assert.equal(await dlg.locator('.lookup-formula').textContent(),preview,word);
    if(waters)assert.equal(await dlg.locator('.lookup-formula sub').last().textContent(),'2');
    await dlg.locator('.dfoot .primary').click();await dlg.waitFor({state:'hidden'});await frame();
    if(word==='三氟(甲基)硼酸钾'){
      const observed=await p.evaluate(async()=>{
        const {buildScene}=await import('./js/render.js');
        const d=a.doc,scene=buildScene(d);
        const methyl=[...d.atoms.values()].find(x=>x.el==='C');
        const potassium=[...d.atoms.values()].find(x=>x.el==='K');
        const link=d.neighbors(methyl.id)[0],g=scene.bondGeom.get(link.bond.id).main;
        const box=scene.labels.get(methyl.id).box,ion=scene.labels.get(potassium.id).box;
        return [methyl.cshow,link.atom.el,scene.labels.get(methyl.id).runs.map(r=>r.s).join(''),
          Math.hypot(g.p.x-g.q.x,g.p.y-g.q.y)>2.5*d.style.lineWidth,
          box.x2<ion.x1||ion.x2<box.x1||box.y2<ion.y1||ion.y2<box.y1,d.degree(potassium.id)];
      });
      assert.deepEqual(observed,[true,'B','CH3',true,true,0]);
    }
    if(waters){
      const [declaration,count,separated,noOverlap]=await p.evaluate(async()=>{
        const {displayFormula,composition}=await import('./js/chem.js');
        const {buildScene}=await import('./js/render.js'),{atomsBox}=await import('./js/arrange.js');
        const d=a.doc,sc=buildScene(d),w=[],host=[];
        for(const ids of d.fragments()){
          const group=displayFormula(composition(d,ids))==='H2O'?w:host;
          group.push(atomsBox(d,sc,ids));
        }
        const all=w.concat(host);
        return [[...d.records.values()].flatMap(r=>r.props||[]).find(([k])=>k==='OPENDRAW_SOLVATE')?.[1],
          w.length,Math.min(...w.map(b=>b.x1))>Math.max(...host.map(b=>b.x2)),all.every((b,i)=>
            all.slice(0,i).every(t=>b.x2<t.x1||b.x1>t.x2||b.y2<t.y1||b.y1>t.y2))];
      });
      assert.deepEqual([declaration,count,separated,noOverlap],['water '+waters,waters,true,true],word);
    }
    const actual=await p.evaluate(async()=>{
      const {displayFormula,summarize}=await import('./js/chem.js');
      const claim=[...a.doc.records.values()].some(r=>r.props?.some(([k,v])=>k==='OPENDRAW_ISOTOPE_LABEL'&&v==='specific'));
      return [displayFormula(summarize(a.doc).total),claim];
    });
    assert.deepEqual(actual,[formula,sample],word);
    assert.equal(asked.length,nRequests,word);
    insertions++;
  }
  console.log('Lookup:',rejections,'rejected replacements preserved the original,',insertions,'additional formula and insert checks');
  const validSites=[
    ["甲酸[三(甲硅基)甲基]酯","O=COC([SiH3])([SiH3])[SiH3]"],
    ["甲酸[(三甲基硅基)甲基]酯","O=COC[Si](C)(C)C"],
    ["己二(二硫代)酸","S=C(S)CCCCC(=S)S"],
    ["4-[(甲硫基)羰基]苯甲酸","OC(=O)c1ccc(C(=O)SC)cc1"],
    ["4-[甲氧基(硫代羰基)]苯甲酸","OC(=O)c1ccc(C(=S)OC)cc1"],
    ["4-[(甲硫基)(硫代羰基)]苯甲酸","OC(=O)c1ccc(C(=S)SC)cc1"],
    ["己二(硫代)-S-酸","O=C(S)CCCCC(=O)S"],
    ["己二(硫代)-O-酸","OC(=S)CCCCC(O)=S"],
    ["4-[羟基(硫代羰基)]吡啶-2-甲酸","O=C(O)c1cc(C(O)=S)ccn1"],
    ["4-(巯基羰基)吡啶-2-甲酸","O=C(O)c1cc(C(=O)S)ccn1"],
    ["4-(氢硒基羰基)苯甲酸","OC(=O)c1ccc(C(=O)[SeH])cc1"],
    ["4-[羟基(硒代羰基)]苯甲酸","OC(=O)c1ccc(C(=[Se])O)cc1"],
    ['trimethylamine oxide','C[N+](C)(C)[O-]'],
    ['pyridine N-oxide','[O-][n+]1ccccc1'],
    ['triphenylphosphine oxide','O=P(c1ccccc1)(c1ccccc1)c1ccccc1'],
    ['methylphosphane oxide','C[PH2]=O'],
    ['dimethyl sulfoxide','CS(=O)C'],
    ['methyl-λ<4>-sulfane','C[SH3]'],
    ['methyl-λ<5>-phosphane','C[PH4]'],
    ['1-methyl-1λ<6>-thiane','C[SH3]1CCCCC1'],
    ['甲基-λ<6>-硫烷','C[SH5]'],
    ['1λ(sup 4),3-噻嗪','[SH]1=CN=CC=C1'],
    ['甲基λ4硫烷','C[SH3]'],['METHYL-Λ4-SULFANE','C[SH3]'],
    ['triphenyl-λ⁵-phosphane oxide','O=P(c1ccccc1)(c1ccccc1)c1ccccc1'],
    ['methyl-λ 6-sulfane','C[SH5]'],
    ['methylλ4sulfane','C[SH3]'],
    ['methyl-lambda5-phosphane','C[PH4]'],
    ['1,1-dioxo-3,4-dihydro-2H-1λ⁶,2-benzothiazine','O=S1(=O)NCCc2ccccc21'],
    ['3,3-dimethyl-1,1-dioxo-3,4-dihydro-2H-1λ⁶,2-benzothiazine','O=S1(=O)NC(C)(C)Cc2ccccc21'],
    ['4,4-二乙基-1,1-二氧亚基-3,4-二氢-2H-1λ⁶,2-苯并噻嗪','O=S1(=O)NCC(CC)(CC)c2ccccc21'],
    ['1-氧亚基-3,4-二氢-2H-1λ⁴,2-苯并硫氮杂环己熳','O=S1NCCc2ccccc21'],
    ['甲基-λ⁶-硫烷','C[SH5]'],
    ['三苯基-λ⁵-磷烷','c1ccc([PH2](c2ccccc2)c2ccccc2)cc1'],
    ['1λ⁴,3-噻嗪','[SH]1=CN=CC=C1'],
    ['8δ²-苯并[9]轮烯','C1=CC=C2C(=C1)C=CC=C=CC=C2'],
    ['2λ⁴δ²,5λ⁴δ²-噻吩并[3,4-c]噻吩','C12=C(C=S=C1)C=S=C2'],
    ['2λ⁴δ²-噻吩并[3,4-c]噻吩','C1=S=Cc2cscc21'],
    ['5λ⁵δ²-磷杂环戊熳并[3,4-c]噻吩','C1=[PH]=Cc2cscc21'],
    ['5H-3δ²-噻吩','S1C=C=CC1'],
    ['2,4-二甲基-1λ⁴,3-噻嗪','[SH]1=C(C)N=C(C)C=C1'],
    ['1-溴-6-氯-4-乙基-2λ⁴δ²-噻吩并[3,4-c]噻吩','C1(Br)=S=Cc2c(CC)sc(Cl)c21'],
    ['1λ⁴,3-硫氮杂己(熳)环','[SH]1=CN=CC=C1'],
    ['methyl-λ⁶-sulfane','C[SH5]'],
    ['triphenyl-λ⁵-phosphane','c1ccc([PH2](c2ccccc2)c2ccccc2)cc1'],
    ['1λ⁴,3-thiazine','[SH]1=CN=CC=C1'],
    ['8δ²-benzo[9]annulene','C1=CC=C2C(=C1)C=CC=C=CC=C2'],
    ['2λ⁴δ²,5λ⁴δ²-thieno[3,4-c]thiophene','C12=C(C=S=C1)C=S=C2'],
    ['4-{(1E)-2-[7-(庚氧基)-4,4-二甲基-1,1-二氧亚基-3,4-二氢-2H-1λ⁶-1-苯并噻喃-6-基]丙-1-烯-1-基}苯甲酸','CCCCCCCOc1cc2c(cc1/C(C)=C/c1ccc(C(=O)O)cc1)C(C)(C)CCS2(=O)=O'],
    ['4,4-dimethylthiochroman 1,1-dioxide','CC1(C)CCS(=O)(=O)c2ccccc21'],
    ['1，2-difluorobenzene','Fc1ccccc1F'],
    ['２，７－二溴－９，９－二辛基芴','CCCCCCCCC1(CCCCCCCC)c2cc(Br)ccc2-c2ccc(Br)cc21'],
    ['cyclopenta【4，5】pyrrolo［2，3-c］pyridine','C1=CC2=c3ccncc3=NC2=C1'],
    ['2-bromopyrazolo［1，5-a］pyridine','Brc1cc2ccccn2n1'],
    ['3-methylpyridin-2-ol','Cc1cccnc1O'],
    ['2-methyl-1,2-dihydropyridin-2-ol','CC1(O)C=CC=CN1'],
    ['3，3-二甲基-3H-吲哚','CC1(C)C=Nc2ccccc21'],
    ['pyridine 1-oxide','[O-][n+]1ccccc1'],
    ['9, 9-dibromofluorene','BrC1(Br)c2ccccc2-c2ccccc21'],
    ['10H-phenoselenazine','c1ccc2c(c1)Nc1ccccc1[Se]2'],
    ['1-methyl-1H-indole','Cn1ccc2ccccc21'],
    ['环戊熳并[4,5]吡咯并[2,3-c]吡啶','C1=CC2=c3ccncc3=NC2=C1'],
    ['benzo[4,5]imidazo[1,2-a]pyridine','c1ccc2c(c1)nc1ccccn12'],
    ['4H-二苯并[f,i]喹唑啉','C1=CC2=Cc3ccccc3C3=CN=CNC23C=C1'],
    ['5,6-dihydro-4H-dibenzo[f,i]cinnoline','C1=CC2=Cc3ccccc3C3=CC=NNC23CC1'],
    ['1H-吡咯','c1cc[nH]c1'],
    ['9H-芴-9-酮','O=C1c2ccccc2-c2ccccc21'],
    ['2,2′-spirobi[1,3-benzodioxole]','c1ccc2c(c1)OC1(O2)Oc2ccccc2O1'],
    ['2,2′-spirobi[1,3-benzodithiole]','c1ccc2c(c1)SC1(S2)Sc2ccccc2S1'],
    ['2,2′-spirobi[1,3-benzoxathiole]','c1ccc2c(c1)OC1(S2)Oc2ccccc2S1'],
    ['2,2′-spirobi[1,3-dithiolane]','S1C2(SCC1)SCCS2'],
    // ChEBI 70790. Keep the lettered junction in both input languages.
    ['(2R,4a′S,7′S,7a′R,9a′R)-6′,7′-二甲基-3′-氧亚基-1′,7′,7a′,9a′-四氢-3′H-螺[氧杂环丙烷-2,4′-并环戊二烯并[1,6a-c]吡喃]-9′-甲酸根离子','CC1=C[C@@]23[C@H](C=C(C(=O)[O-])[C@@H]2COC(=O)[C@]32CO2)[C@@H]1C'],
    ['(2R,4a′S,7′S,7a′R,9a′R)-6′,7′-dimethyl-3′-oxo-1′,7′,7a′,9a′-tetrahydro-3′H-spiro[oxirane-2,4′-pentaleno[1,6a-c]pyran]-9′-carboxylate','CC1=C[C@@]23[C@H](C=C(C(=O)[O-])[C@@H]2COC(=O)[C@]32CO2)[C@@H]1C'],
    // A shared corner, distinct paths, and retained parents with indicated H.
    ['呋喃并[3″,2″:4′,5′]吡咯并[2′,3′:4,5]吡喃并[4′,3′:5,6]吡喃并[3,2-b]吡啶','C1=CC23C(=CO1)Oc1cccnc1C2=Nc1occc13'],
    ['1H-咪唑并[5,1-c][1,2,4]三唑','[NH]1N=CN2C=NC=C12'],
    ['二呋喃并[3,2-b:3′,4′-e]吡啶','O1C=CC2=NC=3C(C=C21)=COC3'],
    ['二苯并[4,5:6,7]环辛熳并[1,2-c]呋喃','C=1OC=C2C1C=C1C(=C3C(=C2)C=CC=C3)C=CC=C1'],
    ['N,N-diphenyl[1,1′-biphenyl]-4-amine','c1ccc(N(c2ccccc2)c2ccc(-c3ccccc3)cc2)cc1'],
    ['[1,1′-联哌啶]-4-甲酸甲酯','COC(=O)C1CCN(N2CCCCC2)CC1'],
    ['1H-二苯并[b,c]呋喃','C1=CCC23C=CC=CC2=COC3=C1'],
    // NMRexp L0016a (see rule22/README.md), and a synthetic tripyrido case.
    ['2-(二甲氨基)-4-(萘-2-基)-10H-二苯并[2,3:6,7]氧杂环辛熳并[5,4-d]嘧啶-10-酮','CN(C)c1nc(-c2ccc3ccccc3c2)c2c(n1)-c1ccccc1C(=O)Oc1ccccc1-2'],
    ['4-甲基三吡啶并[4′,3′:3,4;4′′,3′′:5,6;4′′′,3′′′:7,8]环辛熳并[1,2-d]嘧啶-2-胺','Nc1nc(C)c2c(n1)-c1cnccc1-c1cnccc1-c1cnccc1-2'],
    ['2,7-二溴-9,9-二辛基芴','CCCCCCCCC1(CCCCCCCC)c2cc(Br)ccc2-c2ccc(Br)cc21'],
    ['9,9-二溴芴','BrC1(Br)c2ccccc2-c2ccccc21'],
    ['2,7-二溴-9-氧代芴','O=C1c2cc(Br)ccc2-c2ccc(Br)cc21'],
    ['N-ethyl-2,7-dibromocarbazole','CCn1c2cc(Br)ccc2c2ccc(Br)cc21'],
    ['3-溴吡啶-2-甲酸','n1c(C(=O)O)c(Br)ccc1'],
    ['9-溴芴-9-甲酸','O=C(O)C1(Br)c2ccccc2-c2ccccc21'],
    ['2,2-二氟-2,3-二氢-1H-吲哚','FC1(F)Cc2ccccc2N1'],
    ['2,2-二溴-3,3-二甲基-2,3-二氢-1H-吲哚','CC1(C)c2ccccc2NC1(Br)Br'],
    ['2,2-dibromo-3,3-dimethyl-2,3-dihydro-1H-indole','CC1(C)c2ccccc2NC1(Br)Br'],
    ['2,2-二溴-3,3-二甲基-2,3-二氢苯并呋喃','CC1(C)c2ccccc2OC1(Br)Br'],
    ['2,2-二溴-3,3-二甲基-2,3-二氢苯并噻吩','CC1(C)c2ccccc2SC1(Br)Br'],
    ['1,2-二氯-3,4-二溴芘','Clc1c(Cl)c2ccc3cccc4cc(Br)c(c1Br)c2c34']
  ];
  for(const [label,source] of validSites){
    await clear();
    const prior=asked.length;
    assert.equal(await find(label,{online:false}),'');
    assert.deepEqual((await drawing()).smiles,[await canonical(source)]);
    assert.equal(asked.length,prior);
  }
  const invalidSites=[
    '三乙基三甲基砷正离子','二苯基二甲基碘正离子','三乙基二甲基硫正离子',
    'diethyltrimethylphosphonium bromide','triethyltrimethylamine',
    '(diethyl-trimethylammonium) bromide','diethyl(trimethylammonium) chloride',
    'dimethyl(tris(2-hydroxyethyl))ammonium bromide','二烯丙基三甲基氯化铵',
    'diallyltrimethylammonium chloride','diisopropyltrimethylammonium chloride',
    'dicyclohexyltrimethylammonium chloride','[diethyl-trimethylammonium] chloride monohydrate',
    'triethyl-trimethylammonium bromide','trimethyl-triethylammonium bromide',
    'diethyl trimethylammonium bromide','triethyl dimethylammonium bromide',
    'methylphosphane dioxide',
    'methylsilane oxide',
    'methylazane oxide',
    'methylazane dioxide',
    'methyloxidane dioxide',
    'methylammonia oxide',
    'methylgermane oxide',
    'methylborane oxide',
    'methyloxane dioxide',
    'methyl-λ<3>-sulfane',
    'methyl-λ<5>-sulfane',
    'methyl-λ<4>-phosphane',
    'methyl-λ<2>-phosphane',
    'methyl-λ<1>-sulfane',
    'methyl-λ<2>-azane',
    'methyl-λ<1>-oxidane',
    'methyl-.lambda.3-sulfane',
    'methyl-&lambda;3-sulfane',
    'methyl-&lambda;2-azane',
    'methyl-.lambda.2-methane',
    'methyl-λ{sup 3}-sulfane',
    'methyl-λ*3*-sulfane',
    'methyl-λ~3~-sulfane',
    'methyl-λ[SUP 3]-sulfane',
    '甲基-λ04-硫烷','METHYL-Λ7-SULFANE',
    'methyl-λ7-oxidane 1-oxide','methyl-λ6-azane 1,1-dioxide',
    'methyl-λ 3-sulfane','methyl-λ 5-sulfane','methyl-λ 4-phosphane',
    'methyl-λ 2-phosphane','methyl-λ 1-sulfane','methyl-λ 2-azane',
    'methyl-λ 1-oxidane','1,1-二氧亚基-3,4-二氢-2H-1λ⁴,2-苯并噻嗪','1-氧亚基-3,4-二氢-2H-1λ⁶,2-苯并噻嗪',
    '5,5-二甲基-1,1-二氧亚基-3,4-二氢-2H-1λ⁶,2-苯并噻嗪',
    '8-甲基-8δ²-苯并[9]轮烯','3-methyl-1λ⁴,3-thiazine','2λ⁴δ²,2λ⁴δ²-噻吩并[3,4-c]噻吩','甲基-λ⁴-磷烷','methyl-λ⁶-oxidane','1λ⁶,3-噻嗪',
    '2，2-difluorobenzene','2，2-dibromo-9，9-dioctylfluorene',
    'cyclopenta[4，4，5]pyrrolo[2,3-c]pyridine','2-bromopyrazolo［1,1,5-a］pyridine',
    '2-甲基-1H-吡啶-2-醇','2-methyl-1H-pyridin-2-yl',
    '6-methyl-1H-pyridin-6-amine','2，2-二溴-9，9-二辛基芴',
    '1H-pyridinium','1H-吡啶-1-氧化物','2, 2-dibromofluorene','2,2—dibromofluorene',
    '1H–benzene','(1H)-benzene','1H-硒吩','1H-碲吩',
    'cyclopenta[4,4,5]pyrrolo[2,3-c]pyridine',
    '环戊熳并[4,5,5]吡咯并[2,3-c]吡啶',
    '苯并[4,4,5]咪唑并[1,2-a]吡啶',
    '1H-苯',
    '1H-pyridine',
    '9H-蒽',
    '3H-二苯并[f,i]喹唑啉',
    '6H-dibenzo[f,i]cinnoline',
    '1H-furan',
    '4aH-二苯并[f,i]噌啉',
    '3-(3-fluorophenyl)-1′-methyl-1H,1′H-spiro[quinazoline-4,4,2′-quinolin]-2(3H)-one','(3R,3aR,3a¹R,5aR,10bR)-3-羟基-3a,10b-二甲基-3,3a,3a¹,5a,7,10b-六氢-4H,9H-呋喃并[2′,2′,3′,4′:4,5]萘并[2,1-c]吡喃-4,9-二酮',
    'ethyl (1R,5S)-1′-acetyl-5-(naphthalen-1-yl)-2′-oxo-1′,2′-dihydrospiro[cyclopent-2,2-ene-1,3′-indole]-2-carboxylate',
    '(2R,4a′S,7′S,7a′R,9a′R)-6′,7′-二甲基-3′-氧亚基-1′,7′,7a′,9a′-四氢-3′H-螺[氧杂环丙烷-2,4′-并环戊二烯并[1,6a,6a-c]吡喃]-9′-甲酸根离子',
    '(2R,4a′S,7′S,7a′R,9a′R)-6′,7′-dimethyl-3′-oxo-1′,7′,7a′,9a′-tetrahydro-3′H-spiro[oxirane-2,4′-pentaleno[1,1,6a-c]pyran]-9′-carboxylate',
    ...['2-(二甲氨基)-4-(萘-2-基)-10H-二苯并[2,3:6,7]氧杂环辛熳并[5,4-d]嘧啶-10-酮',
      '2-(dimethylamino)-4-(naphthalen-2-yl)-10H-dibenzo[2,3:6,7]oxocino[5,4-d]pyrimidin-10-one']
      .flatMap(label=>['2,3:6,6,7','2,3:6,8','2,3:3,4'].map(m=>label.replace('2,3:6,7',m))),
    '2-苯基菲并[9,10,10-b]呋喃-3-甲腈','2-bromopyrazolo[1,1,5-a]pyridine','1H-咪唑并[5,1-d][1,2,4]三唑',
    '2,2-二溴-9,9-二辛基芴','2,2-dibromofluorene','2,2-二氟吲哚','1,1-二氯苯','1,1-dichlorobenzene','4-溴苯-1,2-二甲酸乙甲酯',
    '2,2-二溴-9-氧代芴','N-ethyl-2,2-dibromocarbazole','2-溴吡啶-2-甲酸','2-溴-9,9-二辛基芴-2-甲酸','4a-bromonaphthalene',
    '2,2-二溴-3,3-二甲基-1H-吲哚','2,2-dibromo-3,3-dimethyl-1H-indole','2,2-二氯-3,3-二溴芘',
    '2,2-dibromo-3,3-dimethylbenzothiophene','2,2,3,3,6,6,7,7-octafluoro-1H-indole'
  ];
  for(const label of invalidSites){
    await clear();
    const prior=asked.length;
    assert.match(await find(label,{online:true,record:false}),/唯一结构|无法解析|请核对成键数/);
    assert.deepEqual((await drawing()).smiles,[]);
    assert.equal(asked.length,prior);
  }
  const earlierBridge='(3aR,3a¹S,9R,9aS)-9a-羟基-5-甲氧基-10-甲基-1,8,9,9a-四氢-2H-9,3a¹-(亚氨乙叉基)菲并[4,5-bcd]呋喃-3(3aH)-酮';
  const largerParent='(4R,4aS,7aR,12bS)-4a-羟基-9-甲氧基-3-甲基-2,3,4,4a,5,6-六氢-1H-4,12-甲桥[1]苯并呋喃并[3,2-e]异喹啉-7(7aH)-酮';
  // MinimalLib can drop an explicit nitrogen sign in canonical SMILES.
  // Read the locant and the stereobond on a saved and reopened drawing.
  for(const label of [
    '(1S,3S,4S,6S)-3-ethenyl-6-[(R)-hydroxy(6-methoxyquinolin-4-yl)methyl]-1-azabicyclo[2.2.2]octan-3-ol',
    '(1r,4r)-环己-1,4-二醇','(1s,4s)-4-chloro-4-methylcyclohexan-1-ol',
    '4,4′-二溴-1,1′-联苯',
    earlierBridge,largerParent
  ]){
    await clear();
    const prior=asked.length;
    assert.equal(await find(label,{online:false}),'');
    if(label===earlierBridge||label===largerParent)
      assert.deepEqual((await drawing()).smiles,[await canonical('O[C@]12CCC([C@H]3[C@]24C2=C(O3)C(=CC=C2C[C@H]1N(CC4)C)OC)=O')]);
    const restored=await p.evaluate(async lang=>{
      const {namingGroups,namingInputGroup}=await import('./js/namer.js');
      const {namePreparedStructure}=await import('./js/naming.js');
      const doc=D.fromJSON(JSON.parse(JSON.stringify(a.doc.toJSON())));
      const parts=namingGroups(doc,[...doc.atoms.keys()]);
      if(parts.length!==1)return null;
      const v=namePreparedStructure(namingInputGroup(doc,parts[0]),lang);
      return v.name||v.reason;
    },/\p{Script=Han}/u.test(label)?'zh':'en');
    assert.equal(restored,label===earlierBridge?largerParent:label);
    assert.equal(asked.length,prior);
  }
  console.log('Offline entry:',invalidSites.length,'invalid names blocked,',validSites.length,'controls inserted and 6 numbered drawings reopened.');
  // The local reader may resolve between a click and the next key event.
  // Pause a real benzene result at each asynchronous boundary so Escape
  // always reaches the dialog while it is busy, even on a warm cache.
  for(const atReader of [true,false]){
    await clear();
    await p.evaluate(atReader=>{
      const original=a.lookupName;
      const probe=window.pendingNameTest={ready:false,done:false};
      const gate=new Promise(resolve=>{probe.resume=resolve;});
      const hold=async answer=>{
        if(!answer?.smiles)throw Error('Expected a local benzene result');
        probe.ready=true;await gate;return answer;
      };
      a.lookupName=async function(name,options){
        a.lookupName=original;
        const {reader,signal}=options;
        probe.signal=signal;
        try{
          if(atReader){
            const delayed={read:async value=>hold(await reader.read(value))};
            return await original.call(this,name,{...options,reader:delayed});
          }
          // Deliver a successful reply after the next dialog has opened.
          return await hold(await original.call(this,name,options));
        }finally{probe.done=true;}
      };
    },atReader);
    await p.keyboard.press('Control+f');await input.waitFor();await input.fill('benzene');
    await dlg.locator('.dfoot .primary').click();
    await p.waitForFunction(()=>pendingNameTest.ready||pendingNameTest.done);
    assert(await p.evaluate(()=>pendingNameTest.ready&&!pendingNameTest.done));
    await p.keyboard.press('Escape');await dlg.waitFor({state:'detached'});
    assert(await p.evaluate(()=>pendingNameTest.signal.aborted));
    if(!atReader){
      await p.keyboard.press('Control+Shift+n');await input.waitFor();await input.fill('ethanol');
    }
    await p.evaluate(()=>pendingNameTest.resume());
    await p.waitForFunction(()=>pendingNameTest.done);await frame();
    assert.equal((await drawing()).smiles.length,0);
    if(!atReader){
      assert.equal(await input.inputValue(),'ethanol');assert.equal(await error.textContent(),'');
      await p.keyboard.press('Escape');
    }
    assert.equal(await dlg.count(),0);
    await p.evaluate(()=>{delete window.pendingNameTest;});
  }
  console.log('Cancellation: pending local read aborted and late success ignored after reopening.');
  console.log('Names: systematic names read offline, racemates, PubChem for the rest, the switch, names from the drawing and cancelling passed.');
});
