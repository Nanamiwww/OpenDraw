// Screen precision and chemical notation are presentation choices.
// Copied and exported tables retain the original numerical/SMILES values.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const fixture=name=>({Name:name,Text:fs.readFileSync(path.join(__dirname,'..','examples',name),'utf8')});
const reaction=fixture('esterification.chemdoc'),series=fixture('series.chemdoc');
require('./browser-local.cjs')(async({p,frame})=>{
  const show=async (f,k)=>{
    await p.evaluate(({f,k})=>{
      const {tr}=window.i18n;
      if(!a.loadFileData(f))throw Error('cannot load '+f.Name);
      a.editor.clearSelection();a.editor.fit();a.ui.refresh();
      const entry=a.ui.menuActions().find(m=>k==='desk'?m.cmd===k:m.label===tr(k));
      if(!entry||entry.disabled)throw Error('missing menu '+k);
      entry.run();
    },{f,k});
    await frame();
  };
  const close=async()=>{await p.evaluate(()=>a.ui.closeModal());await frame();};
  await p.evaluate(async()=>{
    window.i18n=await import('./js/i18n.js');
    be.copyText=async text=>{window.tableClipboard=text;};
    a.queueFileSave=async opts=>{window.tableDownload=opts.data;return 'table.tsv';};
  });
  // Switch in the running application so the field list from the previous
  // language must be discarded. Exercise both worker failure paths locally.
  const languageTrace=[];
  for(const [i,lang] of ['de','ja','en','zh-TW','ko','fr','pt','es','ru','zh-CN'].entries()){
    await p.evaluate(()=>{a.ui.menuActions().find(x=>x.label.startsWith(i18n.tr('界面语言'))).run();});
    await p.locator('.lang-opt[data-locale="'+lang+'"]').click();
    await p.locator('.lang-opt').first().waitFor({state:'hidden'});await frame();
    const info=await p.evaluate(async()=>{
      const {DECLARATION_FIELDS}=await import('./js/record-declarations.js');
      const fields=Object.entries(DECLARATION_FIELDS).filter(([k])=>/_(AXIAL_STEREO|PLANAR_STEREO|HELICITY|MULTICENTRE)$/.test(k))
        .map(([k,label])=>[k,label,i18n.tr(label)]);
      const d=new D();io.addMolToDoc(d,io.smilesToMol('c1ccccc1'));a.replaceDoc(d);
      a.editor.selectFragment(a.doc.atoms.keys().next().value);a.ui.refresh();
      return {lang:i18n.language(),fields,add:i18n.tr('添加字段'),failure:i18n.tr('计算失败，请重试。')};
    });
    assert.equal(info.lang,lang);assert.equal(info.fields.length,4);
    await p.locator('#ins-tab-edit').click();
    const title=await p.locator('#inspector .tilt-action').getAttribute('title');
    if(lang==='de'){assert.match(title,/Strg\+Shift\+D/);assert(!title.includes('Ctrl+'));}
    await p.locator('#ins-tab-data').click();
    await p.locator('#inspector').getByRole('button',{name:info.add,exact:true}).click();
    await p.locator('#inspector .combo-arrow').first().click();
    for(const [id,source,label] of info.fields){
      if(lang!=='zh-CN')assert.notEqual(label,source,lang+' '+id);
      assert.equal(await p.locator('#sdf-field-names option[value="'+id+'"]').getAttribute('label'),label);
      const visible=p.locator('.field-names .mi').filter({hasText:id});
      assert.equal(await visible.count(),1,id);assert.equal(await visible.getAttribute('title'),label,lang+' '+id);
    }
    await p.keyboard.press('Escape');await p.locator('#ins-tab-edit').click();await frame();
    if(lang!=='zh-CN')assert.notEqual(info.failure,'计算失败，请重试。');
    try{
      await p.evaluate(reply=>{
        window.savedWorker=window.Worker;
        window.Worker=class extends savedWorker {
          constructor(url,options){
            if(!String(url).endsWith('/series-worker.js'))return new savedWorker(url,options);
            return {terminate(){},postMessage({id}){
              queueMicrotask(()=>reply?this.onmessage?.({data:{id,error:'计算失败，请重试。'}}):this.onmessageerror?.());
            }};
          }
        };
      },i%2===0);
      await show(series,'desk');
      await p.locator('.desk-warning').filter({hasText:info.failure}).waitFor();
      assert.equal(await p.locator('.desk-warning').innerText(),info.failure);
      await close();
    }finally{await p.evaluate(()=>{window.Worker=savedWorker;delete window.savedWorker;});}
    languageTrace.push({...info,title,mode:i%2===0?'message':'messageerror'});
  }
  if(process.env.OD_LANGUAGE_PROOF)fs.writeFileSync(process.env.OD_LANGUAGE_PROOF,JSON.stringify(languageTrace,null,2)+'\n');
  // Import in one language, serialize and reopen in another. Earlier
  // documents may have only a rendered description and no typed note.
  const samples=await p.evaluate(async xml=>{
    const {makeMol}=await import('./js/exporter.js');
    const {parseMolfile}=await import('./js/molfile.js');
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const d=new D();io.addMolToDoc(d,io.smilesToMol('F[C@H](Cl)[C@@H](Br)I |&1:1,o1:3|'));
    const stereo=new D();io.addMolToDoc(stereo,parseMolfile(makeMol(d,null,{version:'V3000'})));
    const check=stereo.usedChecks()[0].items[0];
    if(check.text)throw Error('retained counts must not be localized at import');
    const file=cdxmlDrawing(xml).doc;
    const old=structuredClone(file.toJSON());
    delete old.checks[0].items[0].notes;
    check.text='外消旋（AND）1 组、相对构型（OR）1 组';
    const both=[stereo.toJSON(),file.toJSON(),old];
    for(const lang of Object.keys(i18n.languages)){
      await i18n.useLanguage(lang,false);
      both.push(cdxmlDrawing(xml).doc.toJSON());
    }
    return both.map(x=>JSON.stringify(x));
  },fixture('aspirin.cdxml').Text.replace('<b ','<b Topology="1" ').replace('</CDXML>','<table/><UnknownTag/></CDXML>'));
  for(const lang of ['zh-CN','en','zh-TW','ja','ko','de','fr','es','pt','ru']){
    await p.evaluate(async l=>{
      await window.i18n.useLanguage(l,false);
      a.ui.buildMenubar();a.ui.buildQuickbar();a.ui.buildPalette();a.ui.refresh();
    },lang);
    const cross=await p.evaluate(async saved=>{
      const {tr,clauseSep,listSep}=i18n;
      const {cdxmlCheckText,legacyCdxmlText}=await import('./js/cdxml-reader.js');
      const list=tr('表格')+listSep()+'UnknownTag';
      const expected=tr('{0} 处查询条件没有保留',1)+clauseSep()+tr('未导入：{0}',list);
      for(const payload of saved.slice(1)){
        const d=D.fromJSON(JSON.parse(payload));
        const item=d.usedChecks()[0].items.find(it=>it.kind==='cdxml');
        if(cdxmlCheckText(item)!==expected)throw Error(cdxmlCheckText(item)+' expected '+expected);
      }
      if(cdxmlCheckText({text:'Original note 27'})!==null)throw Error('unknown record changed');
      for(const [i,lang] of Object.keys(i18n.languages).entries()){
        if(lang==='zh-CN')continue;
        const pack=(await import('./locales/'+lang+'.js')).default;
        const raw=JSON.parse(saved[3+i]).checks[0].items[0].text.replaceAll(' · ','；').replaceAll(', UnknownTag','、UnknownTag');
        if(legacyCdxmlText(raw,pack)!==expected)throw Error('legacy '+lang+' '+raw);
      }
      a.replaceDoc(D.fromJSON(JSON.parse(saved[0])));
      const before=JSON.stringify(a.doc.toJSON());
      a.ui.showImportChecks();
      const label=document.querySelector('.ick-items').innerText;
      a.ui.closeModal();
      const counts=[tr('混合（AND）{0} 组',1),tr('相对构型（OR）{0} 组',1)].join(listSep());
      return [label.includes(counts),before===JSON.stringify(a.doc.toJSON()),label];
    },samples);
    assert(cross[0]&&cross[1],lang+' '+cross[2]);
    if(lang==='en')assert.match(cross[2],/1 mixture \(AND\) group, 1 relative \(OR\) group/);
    // Old files can contain only the wording in another locale. A report
    // exported from this window should match its translated message and never
    // rewrite the underlying document or an unknown note supplied by a user.
    const legacy=await p.evaluate(saved=>{
      const codes=Object.keys(i18n.languages),other=(codes.indexOf(i18n.language())+codes.length-1)%codes.length;
      const payload=JSON.parse(saved[3+other]);
      const item=payload.checks[0].items.find(x=>x.kind==='cdxml');
      delete item.notes;
      const d=D.fromJSON(payload),{atoms}=io.addMolToDoc(d,io.smilesToMol('Br'));
      const userNote=d.addCheck('Other.cdxml',[{kind:'cdxml',text:'Original note 27'}]);
      for(const id of atoms)d.atoms.get(id).chk=userNote.id;
      a.replaceDoc(d);window.tableDownload='';
      const snapshot=JSON.stringify(a.doc.toJSON());a.ui.showImportChecks();
      const {tr,listSep,clauseSep}=i18n;
      return {snapshot,from:codes[other],expected:tr('{0} 处查询条件没有保留',1)+clauseSep()+tr('未导入：{0}',tr('表格')+listSep()+'UnknownTag')};
    },samples);
    const here=p.locator('.ick-items li').filter({hasText:legacy.expected});
    await here.waitFor();
    assert.equal(await here.innerText(),legacy.expected);
    await p.locator('.dialog .dfoot button').nth(1).click();
    await p.waitForFunction(()=>!!window.tableDownload);
    const report=await p.evaluate(()=>[tableDownload,JSON.stringify(a.doc.toJSON())]);
    assert(report[0].includes(legacy.expected),legacy.from+' to '+lang+' CDXML export '+report[0].slice(0,220));
    assert(report[0].includes('Original note 27'));assert.equal(report[1],legacy.snapshot);
    await close();
    await show(reaction,'反应计量表…');
    const rows=p.locator('.lab-view tbody tr'),foot=p.locator('.lab-dialog .dfoot button');
    await rows.nth(3).waitFor();
    const amounts=['100','60','110','10'];
    for(const [i,amount] of amounts.entries()){
      assert.equal(await rows.nth(i).locator('select').nth(1).inputValue(),'mg');
      await rows.nth(i).locator('.lab-amount').fill(amount);
    }
    const cells=await rows.evaluateAll(rs=>rs.map(r=>[...r.querySelectorAll('.lab-value')].map(el=>[el.textContent,el.title])));
    assert.deepEqual(cells.map(r=>r[0][0]),['1.665','1.302','1.248','0.5551'],lang);
    assert.deepEqual(cells.slice(2).map(r=>r[3][0]),['95.9','42.6'],lang);
    assert.equal(cells[3][0][1],'0.555093');
    assert.equal(cells[2][3][1],'95.8616');
    await foot.nth(0).click();await foot.nth(1).click();
    const [copied,downloaded]=await p.evaluate(()=>[tableClipboard,tableDownload]);
    for(const text of [copied,downloaded]){
      assert(text.includes('95.8616')&&text.includes('0.555093'),lang+' full precision');
      const data=text.trim().split(/\r?\n/).slice(1);
      assert.equal(data.length,4);
      for(const [index,line] of data.entries()){
        const cols=line.split('\t');assert.deepEqual(cols.slice(9,13),cells[index].map(c=>c[1]));
      }
    }
    await close();
    await show(series,'骨架与聚类分析…');
    const groups=p.locator('.sar-table tbody tr td:nth-child(5)');
    await groups.nth(5).waitFor();
    const labels=await groups.evaluateAll(el=>el.map(c=>[c.textContent,c.title]));
    assert.deepEqual(labels.map(row=>row[0]),['F','Cl','OMe','H','OEt','Br'],lang);
    assert.equal(labels[2][1],'CO[*:1]');
    const actions=p.locator('.rx-dialog .dfoot button');
    await actions.nth(0).click();await actions.nth(1).click();
    assert(await p.evaluate(()=>tableClipboard.includes('CO[*:1]')&&tableDownload.includes('CO[*:1]')));
    await close();
    console.log(lang,'worksheet 95.9/42.6, R groups, clipboard and TSV verified');
  }
  await p.evaluate(async()=>{
    await i18n.useLanguage('en',false);
    const d=new D();io.addMolToDoc(d,io.smilesToMol('CC(=O)Oc1ccccc1C(=O)O'));
    const ck=d.addCheck('Ethanol.cdxml',[{kind:'cdxml',text:'CDXML'}]);
    for(const atom of d.atoms.values())atom.chk=ck.id;
    a.loadFileData({Name:'example.chemdoc',Text:JSON.stringify(d.toJSON())});
    a.editor.selectFragment(a.doc.atoms.keys().next().value);a.ui.refresh();
  });
  assert((await p.locator('#inspector').innerText()).includes('Some content was simplified'));
  await p.locator('#ins-tab-chem').click();
  const copy=p.locator('#inspector button[title="Copy exact mass"]');
  // Monoisotopic mass of neutral C9H8O4, using 12C, 1H and 16O.
  const exact=(9*12+8*1.00782503223+4*15.99491461957).toFixed(6);
  assert.equal(await copy.getAttribute('data-copy'),exact);
  assert.match(await p.locator('#inspector').innerText(),/180\.0423 Da/);
  assert.equal(await p.locator('#inspector [title="180.042259 Da"]').count(),1);
  await copy.click();
  assert.equal(await p.evaluate(()=>tableClipboard),exact);
},{width:1366,height:830,scale:1,locale:'zh-CN'});
