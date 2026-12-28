const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  const shot=async(key,el)=>{if(process.env.QA_DIR)await el.screenshot({path:path.join(process.env.QA_DIR,key+'.png'),scale:'css'});};
  const loadJSON=file=>JSON.parse(require('node:fs').readFileSync(path.join(__dirname,file),'utf8'));
  const specimens=[loadJSON('../examples/rule-21.chemdoc'),loadJSON('../examples/rule-21-biochemical.chemdoc')];
  const {currentExample}=await import('./rule22/revisions.mjs');
  const expected=loadJSON('rule21/showcase.json').map(currentExample).map(({zh,en})=>({zh,en}));
  const initial=await p.evaluate(async()=>{
    window.localeModule=await import('./js/i18n.js');
    const saved=window.go, log=[];
    window.go={main:{App:{SetDialogLanguage:async code=>{
      if(code==='ko')throw Error('disconnected');
      await new Promise(resolve=>setTimeout(resolve,code==='de'?20:0));
      log.push(code);
    }}}};
    try {
      await Promise.all(['de','ko','fr'].map(code=>be.setDialogLanguage(code)));
      if(log.join(',')!=='de,fr')throw Error('host language order');
    } finally {window.go=saved;}
    window.nativeLocales=[];
    be.setDialogLanguage=code=>nativeLocales.push(code);
    const desktop=a.ui.desktop;
    a.ui.setDesktop(true);
    a.ui.setDesktop(desktop);
    window.menus=()=>[...document.querySelectorAll('#menubar button')].map(x=>x.textContent);
    window.snapshot=()=>JSON.stringify([a.doc.toJSON(),a.fileName,a.filePath,a.history.canUndo(),a.dirty,[...a.editor.sel.atoms]]);
    window.blank=a.tabs.active;
    window.second=a.tabs.create();
    window.literal=a.tabs.create({name:'未命名 2'});
    a.tabs.create();
    a.fileName='文件';a.filePath='C:/example/文件.chemdoc';
    a.history.begin();
    io.addMolToDoc(a.doc,io.smilesToMol('CC(=O)OCC'));
    a.doc.addText(8,100,'文件 / 复制 / Structure / 生成中文名称 / {0}');
    a.history.commit();
    a.editor.sel.atoms.add([...a.doc.atoms.keys()][0]);a.editor.render();a.ui.refresh();
    window.originalDoc=a.doc;window.originalHistory=a.history;
    // Force manual navigation before the first layout frame. A deferred
    // fit must never replace this zoom or pan when the language changes.
    a.editor.setZoom(1.75);a.editor.centerOn({x:42,y:15});
    window.originalView={zoom:a.editor.zoom,...a.editor.pan};
    return snapshot();
  });
  await frame();
  assert(await p.evaluate(()=>a.editor.zoom===1.75&&a.editor.pan.x===originalView.x&&a.editor.pan.y===originalView.y),
    'a late fit replaced an explicit zoom or pan');
  for(const code of ['en','ja','ko','zh-TW','fr','pt','es','de','ru','zh-CN']){
    await p.locator('#menubar button').nth(2).click();
    await p.getByText(/Language…$/i).first().click();
    await frame();
    if(code==='en')await shot('language-chooser',p.locator('.lang-choices').locator('..').locator('..').locator('..'));
    await p.locator('[data-locale="'+code+'"]').click();
    await p.waitForFunction(id=>document.documentElement.lang===id&&!a.ui.modal,code);
    await frame();
    assert.equal(await p.evaluate(()=>nativeLocales.at(-1)),code);
    assert(await p.evaluate(()=>{
      const controls=[...document.querySelectorAll('#sbZoom button')];
      const keys=['缩小 (Ctrl+-，或 Ctrl+滚轮)','缩放比例','放大 (Ctrl+=，或 Ctrl+滚轮)','适合窗口 (Ctrl+0)'];
      return controls.length===4 && a.editor.zoom===1.75 && controls[1].textContent==='175%' &&
        controls.every((b,i)=>b.title===localeModule.tr(keys[i]) && (i===1||b.getAttribute('aria-label')===b.title));
    }),code+' zoom and localized tooltips');
    assert.equal(await p.evaluate(()=>nativeLocales[0]),'zh-CN');
    assert.equal(await p.evaluate(()=>snapshot()),initial);
    assert(await p.evaluate(()=>originalDoc===a.doc&&originalHistory===a.history));
    assert(await p.evaluate(()=>blank.fileName===localeModule.tr('未命名')&&second.fileName===localeModule.tr('未命名 {0}',2)&&literal.fileName==='未命名 2'));
    assert(await p.evaluate(()=>menus().every((s,i)=>s===localeModule.tr(['文件','编辑','视图','结构','对象','分析','帮助'][i]))));
    if(code==='en')assert.equal(await p.locator('#menubar button').first().textContent(),'File');
    const localized=await p.evaluate(async code=>{
      const {tr}=localeModule, ui=a.ui;
      const {formulaHtml}=await import('./js/chem.js');
      const {saveCustomStyle,deleteCustomStyle}=await import('./js/styles.js');
      const strings=[];
      const read=()=>{
        if(!ui.modal?.dlg)throw Error('expected localized dialog');
        const body=ui.modal.dlg.innerText;
        strings.push(body);ui.closeModal();
        return body;
      };
      for(const state of ['changed','gone','rules']){
        for(const n of [1,2]){
          ui.askStaleNames(n,tr('复制'),[state]);
          const body=read();
          if(state==='changed'&&code==='en'&&!body.includes(n===1?'1 name no longer matches its structure.':'2 names no longer match their structures.'))throw Error(body);
          if(!body.includes(String(n)))throw Error(body);
        }
      }
      ui.askStaleOnClose(2,'Word',['changed']);read();
      ui.askStaleOnUpdate(1,'Word',['rules']);read();
      const d=new D(),rec=d.addRecord('Test',[]);
      io.addMolToDoc(d,io.smilesToMol('CCO'));
      for(const atom of d.atoms.values())atom.rec=rec.id;
      ui.editSolventRatio(d,rec,()=>{throw Error('unexpected edit')});
      const solvent=read();
      if(!solvent.includes(tr('乙醇')+' × 1')||!solvent.includes(tr('所画主体份数')))throw Error(solvent);
      strings.push(formulaHtml({unknown:['R']}),tr('部分内容有简化'),tr('{0}%',125));
      const custom=saveCustomStyle({...a.doc.style,name:'Test style'});
      try{
        ui.toggleStylePopover(true);
        const row=[...document.querySelectorAll('.sp-item')].find(r=>r.innerText.includes('Test style'));
        row.click();
        const desc=document.querySelector('.sp-details p').textContent;
        if(desc!==tr('用户自定义样式'))throw Error(desc);
        strings.push(desc);
      }finally{ui.closePopup();deleteCustomStyle(custom.id);}
      const saved=be.oleStatus;
      try{
        be.oleStatus=async()=>({Supported:true,Registered:false});
        await ui.showOleSettings();
        if(ui.modal.dlg._primary?.textContent!==tr('启用'))throw Error('wrong Office primary action');
        read();
      }finally{be.oleStatus=saved;}
      const titles=[...document.querySelectorAll('#quickbar [title],#palette [title]')].map(t=>t.title);
      if(code==='en'&&!titles.some(t=>/^Copy image: .+ \(Ctrl\+C\)$/.test(t)))throw Error(titles.join('|'));
      return [...strings,...titles];
    },code);
    if(!['zh-CN','zh-TW','ja'].includes(code))assert.deepEqual(localized.filter(s=>/[\p{Script=Han}　，。；：（）「」《》、]/u.test(s)),[],code);
    // A translated button can overrun its own cell without making the
    // inspector scroll. Check each control, including the compact groups.
    const inspector=await p.evaluate(()=>{
      const ed=a.editor, first=a.doc.atoms.keys().next().value;
      const dbl=[...a.doc.bonds.values()].find(b=>b.order===2).id;
      const results=[];
      const old=a.settings.inspectorWidth;
      for(const width of [240,280,284,296,410,540]){
        a.settings.inspectorWidth=width;a.ui.applyInspectorWidth();
        for(const kind of ['whole','bond','text']){
          ed.clearSelection(false);
          if(kind==='whole')ed.selectFragment(first);
          if(kind==='bond')ed.sel.bonds.add(dbl);
          if(kind==='text')ed.sel.texts.add(a.doc.texts.keys().next().value);
          ed.selectionChanged();a.ui.refresh();
          const pane=document.getElementById('inspectorFloat');
          const expect={whole:'.opgrid button',bond:'.bond-offset button',text:'.caption-props .seg button[aria-pressed]'};
          const controls=[...pane.querySelectorAll(expect[kind])];
          if(controls.length!==({whole:5,bond:4,text:5})[kind]||!controls[0]?.offsetWidth)
            results.push([width,kind,'missing controls',controls.length]);
          if(kind==='whole'&&(!pane.querySelector('.tilt-action')||!pane.querySelector('.ins-formula')||
            pane.querySelector('.ins-count')))results.push([width,kind,'single molecule header or perspective']);
          if(kind==='whole'){
            ed.sel.texts.add(a.doc.texts.keys().next().value);
            ed.selectionChanged();a.ui.refresh();
            const title=pane.querySelector('.ins-title');
            if(!title?.title||title.innerText!==localeModule.tr('已选 {0} 项',2)||pane.querySelector('.ins-formula,.ins-head .field'))
              results.push([width,kind,'mixed selection header',title?.innerText]);
          }
          for(const el of pane.querySelectorAll('.ins-tab,.opgrid,.opbtn,.bond-offset,.seg button,.ins-count,.ins-name')){
            if(!el.clientWidth)continue;
            if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)
              results.push([width,kind,el.className,el.textContent,el.clientWidth,el.scrollWidth]);
          }
          if(kind==='text'&&controls.some(b=>!b.title||!b.querySelector('svg')||b.title!==b.getAttribute('aria-label')))
            results.push([width,kind,'missing formatting or alignment controls']);
        }
      }
      a.settings.inspectorWidth=old;a.ui.applyInspectorWidth();
      ed.clearSelection(false);ed.sel.atoms.add(first);ed.selectionChanged();a.ui.refresh();
      return results;
    });
    assert.deepEqual(inspector,[],code+' '+JSON.stringify(inspector));
    assert.equal(await p.evaluate(()=>snapshot()),initial);
    const ole=await p.evaluate(()=>{
      // Synthetic Go errors only. Never call the OS association methods.
      const ui=a.ui, tr=localeModule.tr, show=ui.toast, records=[];
      try {
        ui.toast=(message,kind,action,ms,opts)=>records.push({message,kind,detail:opts?.detail});
        for(const [scope,summary] of [['machine','无法更新全电脑关联。'],['user','无法更新当前用户的设置。']]){
          const issue=unchanged=>Object.assign(new Error('file locked'),{code:'office.register',scope,unchanged});
          ui.oleError(tr('启用'),issue(true));
          const record=records.at(-1);
          if(record.message!==tr('{0}失败：{1}',tr('启用'),tr(summary))||record.detail!==tr('{0}\n设置没有改动。','file locked'))return false;
          ui.oleError(tr('启用'),issue(false));
          if(records.at(-1).detail!=='file locked')return false;
          ui.oleError(tr('启用'),issue(undefined));if(records.at(-1).detail!=='file locked')return false;
        }
        return records.every(r=>r.kind==='err');
      }finally{ui.toast=show}
    });
    assert(ole,'localized association diagnostics '+code);
    const generated=await p.evaluate(async specs=>{
      const {namingGroups,namingInputGroup}=await import('./js/namer.js');
      const {bilingualName}=await import('./js/naming-pair.js');
      return specs.flatMap((data,i)=>{
        const doc=D.fromJSON(data),biochemical=!!i;
        return namingGroups(doc,doc.atoms.keys()).map(g=>
          bilingualName(namingInputGroup(doc,g,{biochemical}),biochemical).names);
      });
    },specimens);
    assert.deepEqual(generated,expected,code+' must not localize molecule names');
    const templates=await p.evaluate(()=>{
      const all=a.ui.allTemplates(),find=t=>a.ui.searchTemplates(all,t)[0]?.tpl.name;
      const alias=localeModule.tr('吲哚');
      return [alias,find(alias),find('indole'),find('吲哚')];
    });
    assert.deepEqual(templates.slice(1),['吲哚','吲哚','吲哚']);
    if(code==='de')assert.equal(templates[0],'Indol');
    if(code==='ja')assert.equal(templates[0],'インドール');
    if(['en','de','ru','zh-TW'].includes(code))await shot('drawing-'+code,p.locator('#app'));
    await p.evaluate(()=>{a.ui.showSpectra('nmr');});
    await p.locator('.rx-chart svg').waitFor();
    for(const width of [1280,1133,1100,1068,1063,1050,960,875,800]){
      await p.setViewportSize({width,height:width>=1060?800:660});await frame();
      const out=await p.evaluate(()=>[...document.querySelectorAll('.topbar,.rx-nmr .sp-head,.rx-nmr .sp-line,.rx-nmr .dfoot,.rx-nmr .sp-instrument,.sp-controls,.rx-nmr .sp-tools')].filter(x=>x.clientWidth>0&&x.scrollWidth>x.clientWidth+1).map(x=>[x.className,x.clientWidth,x.scrollWidth]));
      assert.deepEqual(out,[],code+' at '+width+'px '+JSON.stringify(out));
      const measurements=await p.locator('.sp-quantities').first().evaluate(el=>{
        const a=[...el.children].map(c=>c.getBoundingClientRect());
        return [el.scrollWidth-el.clientWidth,Math.abs(a[0].bottom-a[1].bottom)];
      });
      assert(measurements[0]<2&&measurements[1]<=5,code+' '+width+' '+measurements);
      if([1280,875].includes(width)&&['en','de','ru','fr'].includes(code))await shot('toolbar-'+code+'-'+width,p.locator('.rx-dialog'));
    }
    await p.setViewportSize({width:1280,height:800});await p.locator('.rx-dialog .dfoot button').last().click();await frame();
    assert.equal(await p.evaluate(()=>snapshot()),initial);
    console.log(code,await p.evaluate(()=>menus().join(' ')));
  }
},{scale:1});
