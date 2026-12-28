// Native-size artwork, action bindings and locale checks, with no external requests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const probe=require('./browser-local.cjs'),dir=process.env.QA_DIR;
const focus=['props','compare','desk','series'];
(async()=>{
 const results=[];
 for(const scale of [1,1.25,1.5,1.75,2])await probe(async({p,frame})=>{
  // Let browser startup finish detecting the absent native host before simulating OLE.
  await probe.until(p,()=>!!a.startupRecovery);
  const test=await p.evaluate(async focus=>{
   const {icon,ICONS}=await import('./js/icons.js'),{commandIcon,commandIcons,copyIcon}=await import('./js/command-icons.js');
   const {useLanguage,languages,shortcut,tr}=await import('./js/i18n.js');
   const ui=a.ui,actions=Object.keys(commandIcons),modes=Object.keys(languages),errors=[];
   const expect=(ok,x)=>{if(!ok)errors.push(x);};
   expect(icon('constructor')===''&&icon('__proto__')===''&&commandIcon('toString')==='','non-action keys');
   expect(new Set(actions.map(id=>icon(commandIcon(id)))).size===actions.length,'duplicate command paths');
   for(const [id,svg] of Object.entries(ICONS)){
    const box=document.createElement('div');box.innerHTML=svg;
    expect(box.childElementCount===1&&box.firstChild?.localName==='svg'&&svg.includes('currentColor')&&
     !/#[0-9a-f]{3}|<script|onload|<image|href=/i.test(svg),'non-theme artwork '+id);
   }
   const source=JSON.stringify(a.doc.toJSON());
   const menu=()=>ui.menuActions().filter(x=>x.cmd);
   const bar=(ids)=>{
    ui.views.screens[ui.views.mode].bar=ids;
    ui.buildQuickbar();ui.updateUndo();ui.layoutTopbar();
   };
   const matrix={},localized={},related={};
   for(const lang of (devicePixelRatio===1.25?modes:['zh-CN'])){
    await useLanguage(lang,false);
    const available=menu();
    localized[lang]={};
    const analysis=ui.rawMenuDefs().find(m=>m.label===tr('分析')).items.filter(v=>v!=='-');
    const reaction=analysis.find(v=>v.sub);
    const allAnalysis=analysis.concat(reaction.sub);
    expect(analysis.length===14&&reaction.sub.length===4&&reaction.icon==='reactionAnalysis',lang+' analysis menu');
    expect(allAnalysis.every(v=>v.icon&&icon(v.icon)&&(!v.cmd||v.icon===commandIcon(v.cmd))),lang+' missing analysis glyph');
    expect(new Set(allAnalysis.map(v=>icon(v.icon))).size===18,lang+' duplicate analysis glyph');
    const tools=ui.paletteDefs().flatMap(g=>g.items).flatMap(s=>s.variants||[s]);
    const relatedTools=tools.filter(t=>['charge','symbol','bracket','orbital'].includes(t.tool?.kind));
    const brackets=ui.rawMenuDefs().flatMap(g=>g.items).find(v=>v.icon==='bracket'&&Array.isArray(v.sub)).sub.filter(v=>v.icon);
    const lookup=(kind,variant)=>relatedTools.find(t=>t.tool.kind===kind&&(t.tool.variant??t.tool.delta)===variant);
    expect(lookup('charge',1)?.icon==='chargePlus'&&lookup('charge',-1)?.icon==='chargeMinus',lang+' charges');
    expect(lookup('symbol','circle-plus')?.icon==='plus'&&lookup('symbol','circle-minus')?.icon==='minus',lang+' symbols');
    expect(lookup('orbital','p')?.icon==='orbitalP'&&commandIcon('orbital')!=='orbitalP',lang+' molecular orbital');
    expect(brackets.map(t=>t.icon).join(',')==='bracket,bracketRound,bracketCurly,polymerBracket,transitionBracket',lang+' brackets');
    expect(new Set(brackets.map(t=>t.label)).size===5&&brackets.every(t=>t.label&&icon(t.icon)),lang+' bracket labels');
    expect(relatedTools.every(t=>t.title&&t.name&&t.title.includes(t.name)&&icon(t.icon)),lang+' palette titles');
    related[lang]={tools:relatedTools.map(({icon,name,title,key})=>({icon,name,title,key})),
      brackets:brackets.map(({icon,label})=>({icon,label}))};
    const labels={};
    for(const item of available){
     if(item.icon)expect(item.icon===commandIcon(item.cmd),'menu '+item.cmd);
     labels[item.cmd]=item.label;
    }
    for(let i=0;i<actions.length;i+=14){
     const batch=actions.slice(i,i+14);
     bar(batch);
     for(const id of batch){
      const el=document.querySelector('#quickbar [data-command="'+id+'"]');
      if(!el){expect(!labels[id]&&!['copy','find'].includes(id),'missing '+id);continue;}
      const b=el.matches('button')?el:el.querySelector('button');
      expect(!!b?.title&&!!(b.getAttribute('aria-label')||b.textContent.trim()),lang+' label '+id);
      const ref=document.createElement('div');ref.innerHTML=icon(commandIcon(id));
      expect(b?.querySelector('svg')?.isEqualNode(ref.firstChild),lang+' svg '+id);
      const item=available.find(x=>x.cmd===id);
      if(item?.key)expect(b.title.includes(shortcut(item.key)),lang+' shortcut '+id+' '+b.title);
      if(lang==='de')expect(!/\bCtrl\+/.test(b.title),lang+' key '+b.title);
      const accessible=b.getAttribute('aria-label')||b.textContent.trim();
      const record={icon:commandIcon(id),name:labels[id]||accessible||b.title,tooltip:b.title,
        key:b.getAttribute('aria-keyshortcuts')||el.getAttribute('aria-keyshortcuts')||'',accessible};
      localized[lang][id]=record;
      if(lang==='zh-CN')matrix[id]=record;
     }
    }
    expect(new Set(focus.map(k=>labels[k])).size===4,lang+' focus labels');
    // Exercise both modes of the same saved toolbar item with no native clipboard or Office.
    ui.desktop=true;
    bar(['copy']);
    const copies={};
    for(const kind of ['ole','image']){
     a.settings.copyMain=kind;ui.updateCopyButton();
     const ole=kind==='ole',name=ole?tr('复制可编辑对象'):tr('复制图片'),key=ole?'Ctrl+J':'Ctrl+C';
     const expected=ole?'copyObject':'copyImage',ref=document.createElement('div');ref.innerHTML=icon(expected);
     const main=ui.qCopyMain,entry=ui.qbItems.find(x=>x.id==='copy');
     expect(entry?.icon===expected&&copyIcon(kind)===expected&&main.querySelector('svg')?.isEqualNode(ref.firstChild),lang+' copy '+kind);
     expect(main.textContent===name&&main.title.includes(shortcut(key))&&main.getAttribute('aria-keyshortcuts')===key.replace('Ctrl','Control'),lang+' copy labels '+kind);
     const action=ui.menuActions().find(v=>v.key===key);
     expect(action?.label===name&&action.icon===expected,lang+' copy menu '+kind);
     ui.openCopyMenu(ui.qCopyArrow);
     const choices=[...ui.popup.el.querySelectorAll('.mi[aria-checked]')],on=choices.filter(v=>v.getAttribute('aria-checked')==='true');
     expect(choices.length===2&&on.length===1&&on[0].querySelector('svg')?.isEqualNode(ref.firstChild)&&
       getComputedStyle(on[0].querySelector('.mi-label'),'::after').content==='""',lang+' copy format '+kind);
     copies[kind]={name,icon:expected,tooltip:main.title,key,accessible:main.textContent};
     ui.closePopup();
    }
    related[lang].copies=copies;
    a.settings.copyMain='ole';ui.desktop=false;ui.updateCopyButton();
    expect(ui.copyMainKind()==='image'&&ui.qCopyItem.icon==='copyImage'&&ui.qCopyMain.textContent===tr('复制图片'),lang+' browser copy fallback');
    a.settings.copyMain='image';
   }
   await useLanguage('de',false);ui.views.keys={'Ctrl+Shift+7':'compare'};bar(focus);
   expect(document.querySelector('#quickbar [data-command="compare"]').title.includes('Strg+Shift+7'),'German binding');
   ui.views.keys={};await useLanguage('zh-CN',false);bar(focus);
   const sz=[...document.querySelectorAll('#quickbar [data-command] svg')].map(e=>e.getBoundingClientRect().width);
   expect(sz.length===4&&sz.every(x=>x===sz[0]&&x>10),'size '+sz);
   expect(source===JSON.stringify(a.doc.toJSON()),'mutated document');
   return {matrix,localized,related,errors,commands:actions.length,registered:Object.keys(ICONS).length,sz};
  },focus);
  assert.deepEqual(test.errors,[]);
  assert.equal(test.commands,52);
  const metrics=await p.evaluate(async focus=>{
   const {icon}=await import('./js/icons.js'),{commandIcon,commandIcons}=await import('./js/command-icons.js');
   const results=[];
   for(const size of [14,16,18,20,24]){
    const n=Math.round(size*devicePixelRatio),cn=document.createElement('canvas');cn.width=cn.height=n;
    const ctx=cn.getContext('2d',{willReadFrequently:true});
    const px={},pairs=[['chargePlus','plus'],['chargeMinus','minus'],['polymerBracket','transitionBracket'],
      ['bracket','polymerBracket'],['bracket','transitionBracket'],['orbitalP','orbitalLevels'],
      ['returnPane','clearField'],['returnPane','deleteTemplate'],['clearField','deleteTemplate'],
      ['locate','fit'],['palette','colorAtoms'],['conditionAbove','reactionConditions'],
      ['line','patternSolid'],['patternSolid','patternDash'],['patternSolid','patternDot'],['patternDash','patternDot'],
      ['copyImage','copyObject'],['copyObject','copy'],['copyImage','scanImage'],
      ['reactionAnalysis','reviewRoute'],['isotope','compareBars'],['copyImage','copy'],['copyObject','naming']];
    const ids=Object.keys(commandIcons);
    for(const id of [...ids,...new Set(pairs.flat().map(k=>'#'+k))]){
     const image=new Image(n,n);
     const s=icon(id.startsWith('#')?id.slice(1):commandIcon(id)).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace('width="20" height="20"','width="'+n+'" height="'+n+'"');
     image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);await image.decode();
     ctx.clearRect(0,0,n,n);ctx.drawImage(image,0,0,n,n);
     px[id]=ctx.getImageData(0,0,n,n).data.filter((v,i)=>i%4===3);
    }
    let near=1,focusMin=1,pair;
    for(let i=0;i<ids.length;i++){
     const a=px[ids[i]];if(!a.some(x=>x>100))throw Error('Empty '+ids[i]);
     for(const j of ids.slice(0,i)){
      const b=px[j];let d=0,k=0;
      for(let l=0;l<a.length;l++){d+=Math.abs(a[l]-b[l]);k+=Math.max(a[l],b[l]);}
      if(d/k<near){near=d/k;pair=[ids[i],j];}
      if(focus.includes(ids[i])&&focus.includes(j))focusMin=Math.min(focusMin,d/k);
     }
    }
    const related=pairs.map(([x,y])=>{
      const a=px['#'+x],b=px['#'+y];let d=0,total=0;
      for(let j=0;j<a.length;j++){d+=Math.abs(a[j]-b[j]);total+=Math.max(a[j],b[j]);}
      return [x,y,d/total];
    });
    results.push({size,n,near,pair,focusMin,related});
   }
   return results;
  },focus);
  for(const x of metrics){assert(x.near>.12,JSON.stringify(x));assert(x.focusMin>.45,JSON.stringify(x));
    assert(x.related.every(([, ,v])=>v>.30),JSON.stringify(x.related.filter(p=>p[2]<=.30)));}
  for(const theme of ['light','dark']){
   await p.mouse.move(500,500);
   await p.evaluate(()=>document.activeElement?.blur());
   await p.evaluate(theme=>{if(theme==='dark')document.documentElement.dataset.theme=theme;else delete document.documentElement.dataset.theme;},theme);
   await frame();
   for(const name of ['charge','symbol','orbital','bracket']){
     const stats=await p.evaluate(name=>{
       const ui=a.ui, b=ui.toolButtons.find(x=>x._split?.split===name);
       ui.openToolFlyout(b);
       const items=[...ui.popup.el.querySelectorAll('.mi')].filter(x=>x.querySelector('.mi-ic svg'));
       const fits=items.every(x=>x.clientWidth>0&&x.scrollWidth<=x.clientWidth+1&&x.querySelector('.mi-label').innerText.trim());
       const count=new Set(items.map(x=>x.querySelector('svg').outerHTML)).size;
       return {expected:b._split.variants.length,count,fits};
     },name);
     assert.equal(stats.count,stats.expected,name);assert(stats.fits,name);
     if(dir&&scale===1.25)await p.locator('.menu.flyout').screenshot({path:path.join(dir,name+'-'+theme+'.png')});
     await p.evaluate(()=>a.ui.closePopup());
   }
   const variants=await p.evaluate(()=>{
     const ui=a.ui,sub=ui.rawMenuDefs().flatMap(g=>g.items).find(v=>v.icon==='bracket'&&Array.isArray(v.sub)).sub;
     const box=ui.renderMenu(sub,true);box.id='bracket-variants';
     Object.assign(box.style,{left:'140px',top:'120px'});document.body.append(box);
     const items=[...box.querySelectorAll('.mi')].filter(x=>x.querySelector('.mi-ic svg'));
     return {n:items.length,distinct:new Set(items.map(x=>x.querySelector('svg').outerHTML)).size,
       fits:items.every(x=>x.clientWidth>0&&x.scrollWidth<=x.clientWidth+1&&x.querySelector('.mi-label').innerText.trim())};
   });
   assert.deepEqual(variants,{n:5,distinct:5,fits:true});
   if(dir&&scale===1.25)await p.locator('#bracket-variants').screenshot({path:path.join(dir,'bracket-menu-'+theme+'.png')});
   await p.evaluate(()=>document.getElementById('bracket-variants').remove());
   const state=await p.evaluate(()=>[...document.querySelectorAll('#quickbar [data-command]')].map(b=>{
    const s=b.querySelector('svg'),c=getComputedStyle(s);return [b.title,c.color,c.stroke,b.hidden,b.getBoundingClientRect().width];
   }));
   assert(state.every(([name,c,s,hidden,w])=>name&&c===s&&!hidden&&w>14),JSON.stringify(state));
   const bar=p.locator('#quickbar'),compare=bar.locator('[data-command=compare]');
   const snap=async tag=>{await frame();if(dir)await bar.screenshot({path:path.join(dir,tag+'-'+theme+'-'+scale+'.png')});};
   await snap('commands');await compare.hover();await snap('hover');
   assert(await compare.evaluate(b=>b.matches(':hover')));
   await p.mouse.move(500,500);await compare.focus();
   await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');
   assert(await compare.evaluate(b=>b===document.activeElement&&b.matches(':focus-visible')));
   await snap('focus');
   await compare.blur();
   const live=bar.locator('[data-command=props]');
   await live.click();await p.mouse.move(400,450);await frame();
   assert.equal(await p.evaluate(()=>a.ui.live.mode),'properties');
   assert.equal(await live.getAttribute('aria-pressed'),'true','live panel open');
   await p.getByRole('button',{name:'分析',exact:true}).first().click();
   const item=p.locator('.menu [aria-checked="true"]').filter({hasText:'实时分子性质'}).first();
   await item.waitFor();
   assert(await item.evaluate(b=>getComputedStyle(b.querySelector('.mi-label'),'::after').content==='""'));
   assert(await item.evaluate(b=>{
     const box=b.closest('.menu-text');
     return box&&!box.querySelector('.mi-ic')&&box.querySelectorAll('.mi').length===14&&
       box.querySelectorAll('.msep').length===4&&box.querySelector('.mi-key')&&
       b.getAttribute('role')==='menuitemcheckbox'&&b.scrollWidth<=b.clientWidth+1;
   }));
   if(dir)await item.screenshot({path:path.join(dir,'selected-'+theme+'-'+scale+'.png')});
   await p.keyboard.press('Escape');
   await p.evaluate(()=>a.ui.live.open(''));await frame();
   assert.equal(await live.getAttribute('aria-pressed'),'false','live panel closed');
   await p.evaluate(()=>{const ui=a.ui;ui.views.screens[ui.views.mode].bar=['undo','redo','naming','props','compare'];ui.buildQuickbar();ui.updateUndo();ui.layoutTopbar();});
   assert(await bar.locator('[data-command=undo]').isDisabled());
   await snap('disabled');
   if(scale===1.25){
    await p.evaluate(()=>{const ui=a.ui;ui.desktop=true;ui.views.screens[ui.views.mode].bar=['naming','copy','export'];ui.buildQuickbar();ui.layoutTopbar();});
    for(const kind of ['ole','image']){
     await p.evaluate(kind=>{a.settings.copyMain=kind;a.ui.updateCopyButton();},kind);
     await p.mouse.move(500,500);await p.evaluate(()=>document.activeElement?.blur());
     await snap('copy-'+kind);
     await p.locator('#quickbar .split-arrow').click();
     const choices=p.locator('#popups .menu [aria-checked]');
     assert.equal(await choices.count(),2);
     assert.equal(await choices.filter({hasText:kind==='ole'?'可编辑对象':'图片'}).getAttribute('aria-checked'),'true');
     if(dir)await p.locator('#popups .menu').screenshot({path:path.join(dir,'formats-'+kind+'-'+theme+'.png')});
     await p.keyboard.press('Escape');
    }
    await p.evaluate(()=>{a.ui.desktop=false;});
   }
   await p.evaluate(ids=>{const ui=a.ui;ui.views.screens[ui.views.mode].bar=ids;ui.buildQuickbar();ui.updateUndo();ui.layoutTopbar();},focus);
  }
  if(dir&&scale===1.25){
   const analysis=p.getByRole('button',{name:'分析',exact:true}).first();
   await analysis.click();
   await p.locator('.menu .mi').first().waitFor();
   await p.locator('.menu').first().screenshot({path:path.join(dir,'analysis-menu.png')});
   assert.equal(Object.keys(test.localized).length,10);
   for(const v of Object.values(test.localized))assert.equal(Object.keys(v).length,52);
   fs.writeFileSync(path.join(dir,'commands.json'),JSON.stringify(test,null,2)+'\n');
  }
  await p.keyboard.press('Escape');
  await p.evaluate(()=>{
    const d=new D();d.addGraphic('line',{x1:35,y1:20,x2:100,y2:50});
    a.replaceDoc(d);a.editor.selectAll();a.editor.render();a.ui.refresh();
  });
  const group=p.locator('.graphic-props'),pattern=group.locator('.seg[aria-label="线型"]');
  await group.waitFor();
  for(const theme of ['light','dark']){
    await p.evaluate(theme=>{document.documentElement.dataset.theme=theme;},theme);
    for(const [label,value] of [['虚线','dash'],['点线','dot'],['实线','']]){
      await pattern.getByRole('button',{name:label,exact:true}).click();
      await frame();
      assert.equal(await p.evaluate(()=>[...a.doc.graphics.values()][0].dash||''),value);
    }
    assert.equal(new Set(await group.locator('.seg:is([aria-label="线型"],[aria-label="样式"]) button svg').evaluateAll(icons=>icons.map(i=>i.outerHTML))).size,6);
    if(dir&&scale===1.25)await group.screenshot({path:path.join(dir,'pattern-'+theme+'.png')});
  }
  results.push({scale,metrics,rendered:Object.keys(test.matrix).length,registered:test.registered});
 },{width:1490,height:930,scale});
 if(dir)fs.writeFileSync(path.join(dir,'command-sizes.json'),JSON.stringify(results,null,2)+'\n');
 console.log('Command artwork, accessible names, localization and matching bindings',JSON.stringify(results));
})().catch(e=>{console.error(e);process.exitCode=1;});
