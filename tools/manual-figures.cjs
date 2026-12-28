// Pictures of the manual (frontend/dist/guide/figs), taken from the running
// program in each language and numbered.
//   node tools/manual-figures.cjs [--lang=zh-CN,en] [--out=folder] [name ...]
// Covers every localized screenshot. Eight text-free diagrams retain
// their original drawings. Three more come from manual-gestures.cjs.
// Needs Chrome and Playwright.
const fs=require('node:fs'),path=require('node:path');
const browser=require('./browser-local.cjs'),{shared}=require('./manual-assets.cjs');
const root=path.resolve(__dirname,'..'),guide=path.join(root,'frontend/dist/guide/figs');
const LANGS=['zh-CN','zh-TW','en','ja','ko','de','fr','es','pt','ru'];
const SCALE=1.5,RED='#b84016';
const options=Object.fromEntries(process.argv.slice(2).filter(x=>x.startsWith('--')).map(x=>x.includes('=')?x.slice(2).split('='):[x.slice(2),true]));
const wanted=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const langs=options.lang?options.lang.split(','):LANGS;
const example=name=>fs.readFileSync(path.join(root,'examples',name),'utf8');

// What a picture needs: the part of the window to show, white margins around
// it and the numbered marks. A mark points at `at` from the margin on `side`.
// Photograph the visible table, including its dock divider. Empty space
// below a short review is part of the workspace, not the table.
async function liveFigure(k){
  await k.p.mouse.move(1,1);await k.still();
  const panel=await k.rect('#inspectorFloat'),content=await k.rect('.live-panel');
  return {clip:[panel.x,panel.y,panel.width,Math.min(panel.b,content.b)-panel.y],
    after:()=>k.x(()=>{a.ui.live.open('');})};
}

const figures={
  ...require('./workflow-figures.cjs'),
  ...require('./editor-figures.cjs'),
  import:async k=>{
    await k.x(()=>a.ui.showImportSmiles());
    await k.p.locator('.dialog textarea').fill('CCO EtOH-01\nCC(=O)Oc1ccccc1C(=O)O ASA-01');
    await k.x(()=>document.activeElement.blur());await k.still();
    return k.dialogFigure(['.dialog textarea','.dialog details summary'],['.dialog .dfoot .primary']);
  },
  quick:async k=>{
    await k.open('aspirin.chemdoc');await k.select();
    await k.x(()=>{a.ui.setDesktop(true);a.ui.openCopyMenu(a.ui.qCopyArrow);});
    await k.alone('#popups');
    const m=await k.rect('#popups .menu');
    return {clip:m.box,left:40,marks:await k.menuMarks(['图片','其他格式'])};
  },
  'lab-search':async k=>{
    await k.open('series.chemdoc');
    await k.x(()=>{a.ui.showAnalysis('search');});
    await k.p.locator('.lab-chip').first().click();
    await k.p.locator('.lab-view tbody tr').last().waitFor();await k.still();
    await k.p.mouse.move(10,10);
    const m=await k.rect('.dialog'),query=await k.rect('.lab-pattern'),start=await k.rect('.lab-go'),all=await k.rect('.lab-bar button',1),pic=await k.rect('.lab-structure img');
    return {clip:m.box,r:10,marks:[{at:[query.cx,query.y-2],from:[0,-26]},
      {at:[start.cx,start.y-2],from:[0,-26]},{at:[pic.cx+16,pic.cy],from:[34,-6]},{at:[all.x+9,all.y-2],from:[-16,-26]}]};
  },
  'lab-compare':async k=>{
    await k.open('series.chemdoc');
    await k.x(()=>{a.ui.showAnalysis('compare');});
    const rows=k.p.locator('.lab-view tbody tr');
    await rows.last().waitFor();
    await k.p.locator('.lab-filter-toggle').click();
    const rules=k.p.locator('.lab-condition');
    await rules.first().locator('select').selectOption('mass');
    await rules.first().locator('input').first().fill('150');
    await rules.first().locator('input').last().fill('180');
    await k.p.locator('.lab-filter-add').click();
    await rules.nth(1).locator('select').selectOption('tpsa');
    await rules.nth(1).locator('input').first().fill('40');
    await k.x(()=>document.activeElement.blur());await k.still();
    await k.p.locator('.lab-view:not([aria-busy]) tbody tr').nth(1).waitFor({timeout:18000});
    if(await rows.count()!==2)throw Error('Expected two structures after filtering');
    const m=await k.rect('.dialog'),field=await k.rect('.lab-filter-toggle'),pic=await k.rect('.lab-structure'),head=await k.rect('.lab-sort[data-key=tpsa]'),out=await k.rect('.dialog .dfoot button',1);
    return {clip:m.box,left:36,bottom:34,r:10,marks:[{at:[pic.x,pic.cy]},{at:[head.cx,head.y-1],from:[32,0]},
      {at:[out.cx,out.b+2],side:'bottom'},{at:[field.cx,field.y-1],from:[0,-26]}]};
  },
  'lab-cluster':async k=>{
    await k.open('series.chemdoc');await k.analysis('骨架与聚类分析…');
    await k.p.locator('.sar-table tbody tr').first().waitFor();
    await k.p.locator('.rx-bar select').first().selectOption('matrix');
    await k.p.locator('.rx-bar select').last().selectOption('0.5');
    await k.p.locator('.sar-matrix [data-pair="0-1"]').click();
    await k.p.mouse.move(5,5);await k.still();
    const m=await k.rect('.dialog'),mode=await k.rect('.rx-bar select'),threshold=await k.rect(k.p.locator('.rx-bar select').last()),
      cell=await k.rect('.sar-matrix [data-pair="0-0"]'),signal=await k.rect('.rx-signal');
    return {clip:m.box,left:36,r:10,marks:[{at:[mode.x-2,mode.cy]},
      {at:[threshold.cx,threshold.y-1],from:[0,-25]},{at:[cell.x+1,cell.cy],from:[-30,-5]},{at:[signal.x,signal.cy]}]};
  },
  nmr:k=>k.nmrFigure('overlay'),
  'nmr-tools':k=>k.nmrFigure('distance'),
  'nmr-2d':k=>k.nmrFigure('HSQC'),
  details:async k=>{
    await k.x(()=>{
      a.newDoc();
      const t=a.doc.addText(10,20,'H2O');
      a.editor.clearSelection();a.editor.sel.texts.add(t.id);
      a.editor.selectionChanged();a.ui.refresh();
    });
    return k.panelFigure(['字号 (pt)','行距（倍）','旋转 (°)','化学式格式']);
  },
  saveTpl:async k=>{
    await k.open('aspirin.chemdoc');await k.select();
    await k.x(()=>{a.ui.showSaveTemplate();});await k.still();
    const m=await k.rect('.dialog'),name=await k.rect('.dialog input[type=text]'),save=await k.rect('.dialog .dfoot .primary');
    const nodes=k.p.locator('.tplsave-prev .apt');
    const index=await nodes.evaluateAll(list=>list.map((e,i)=>({i,b:e.getBoundingClientRect()}))
      .sort((a,b)=>(b.b.y+.4*b.b.x)-(a.b.y+.4*a.b.x))[0].i);
    const atom=await k.rect(nodes.nth(index));
    await nodes.nth(index).click();
    return {clip:m.box,left:40,bottom:40,marks:[{at:[m.x+11,name.cy]},{at:[atom.r,atom.cy],from:[36,-17]},{at:[save.cx,save.b+3],side:'bottom'}]};
  },
  style:async k=>{
    await k.open('aspirin.chemdoc');await k.select();
    await k.x(()=>a.ui.toggleStylePopover(true,{scope:'sel'}));await k.still();
    await k.p.locator('.stylepop .sp-item').filter({hasText:'Nature'}).first().click();await k.still();
    await k.alone('.stylepop');
    const m=await k.rect('.stylepop'),item=await k.rect('.sp-item.sel'),preview=await k.rect('.stylepop .sp-previews'),marks=[
      {at:[item.x+1,item.cy]},{at:[preview.r+2,preview.y+12],side:'right'}];
    for(const i of [0,1,2]){const btn=await k.rect('.sp-foot button',i);marks.push({at:[btn.cx,btn.b+2],side:'bottom'});}
    return {clip:m.box,left:40,right:40,bottom:40,marks};
  },
  updater:async k=>{
    await k.x(()=>{
      const u=a.updates;
      window.savedUpdateBridge=u.bridge;
      u.bridge={desktop:true};a.ui.showUpdates();
    });
    const d=k.p.locator('.dialog'),spec=await k.dialogFigure(['.update-panel select'],[d.locator('.dfoot button').nth(1)]);
    const privacy=await k.rect('.update-privacy summary');
    spec.marks.push({at:[privacy.x-2,privacy.cy]});spec.after=()=>k.x(()=>{a.updates.bridge=window.savedUpdateBridge;});
    return spec;
  },
  'lab-map':k=>k.mapFigure(false),
  'rx-input':k=>k.mapFigure(true),
  check:async({p,x,rect,still})=>{
    await x(()=>{
      a.newDoc();
      const {atoms}=io.addMolToDoc(a.doc,io.smilesToMol('CCO'));
      a.addRecordFor([atoms],'Ethanol');
      const check=a.doc.addCheck('Ethanol.mol',[{kind:'3d',text:''}]);
      check.t=new Date().setHours(10,0,0,0);
      for(const id of atoms)a.doc.atoms.get(id).chk=check.id;
      a.doc.touch();a.ui.showImportChecks();
    });
    await still();
    const m=await rect('.dialog'),tab=await rect('.ick-tabs'),locate=await rect('.ick-act button'),review=await rect('.ick-act button',1);
    return {clip:m.box,left:42,right:42,marks:[{at:[m.x+14,tab.cy]},{at:[m.r-14,locate.cy],side:'right'},{at:[m.r-14,review.cy],side:'right'}]};
  },
  bonds:async({p,x,rect,still,alone,menuMarks})=>{
    await x(()=>{
      const b=a.ui.toolButtons.find(b=>b._split?.variants.some(v=>v.tool?.variant==='dative'));
      if(!b)throw Error('bond flyout missing');
      a.ui.openToolFlyout(b);
    });
    await still();await alone('#popups');
    const menu=await rect('#popups .flyout');
    return {clip:menu.box,left:40,marks:await menuMarks(['虚键（平行）','波浪键（构型不定）','交叉双键（顺反未定）'])};
  },
  editor:async k=>{
    await k.open('aspirin.chemdoc');
    await k.x(()=>{a.ui.showStyleEditor();});
    const d=k.p.locator('.dialog');
    return k.dialogFigure([d.locator('input').first(),d.locator('input').last()],[d.locator('.dfoot button').nth(1)]);
  },
  files:async k=>{
    // Simulate an unregistered desktop only. Never inspect or change OS associations.
    await k.x(()=>{
      a.ui.setDesktop(true);
      be.fileAssociationStatus=async()=>({Supported:true,Types:['.chemdoc','.mol','.sdf','.sd','.smi','.smiles'].map(Extension=>({Extension}))});
      a.ui.showFileAssociations();
    });
    const buttons=k.p.locator('.dialog .dfoot button');
    return k.dialogFigure(['.fileassoc-row input'],[buttons.last(),buttons.nth(1)]);
  },
  chem:async k=>{
    await k.open('aspirin.chemdoc',3);await k.select();await k.still();
    await k.p.locator('#ins-tab-chem').click();
    await k.p.locator('[data-cg=props]').waitFor();await k.still();
    const tab=await k.rect('#ins-tab-chem'),m=await k.rect('#inspectorFloat'),formula=await k.rect('#ins-pane .copyline'),
      mass=await k.rect('[data-cg=hrms] summary'),props=await k.rect('[data-cg=props] summary');
    if(props.cy>=m.b)throw Error('chemical properties below fold');
    return {clip:m.box,left:40,marks:[{at:[tab.cx,tab.b-1],from:[32,21]},...[formula,mass,props].map(b=>({at:[m.x+9,b.cy]}))]};
  },
  office:async k=>{
    await k.x(async()=>{
      a.ui.setDesktop(true);
      be.oleStatus=async()=>({Supported:true,Registered:false,Regs:[]});
      await a.ui.showOleSettings();
    });
    return k.dialogFigure([],[k.p.locator('.dialog .dfoot button').first(),k.p.locator('.dialog .dfoot button').nth(1)]);
  },
  ms:async k=>{
    await k.open('spectra.chemdoc');
    await k.x(()=>{a.ui.showSpectra('hrms');});
    const choices=k.p.locator('.rx-bar select');
    await choices.first().selectOption('1');
    await choices.nth(3).selectOption('0.5');
    await k.p.locator('.rx-data tbody tr').first().waitFor();await k.still();
    const m=await k.rect('.dialog'),marks=[];
    for(const i of [1,2,3]){
      const field=await k.rect(choices.nth(i));
      marks.push({at:[field.cx,field.y-2],from:[0,-32]});
    }
    const cell=await k.rect(k.p.locator('.rx-data tbody tr').nth(2).locator('td').first());
    marks.push({at:[cell.x+Math.min(cell.width-14,90),cell.cy],from:[31,0]});
    return {clip:m.box,marks,r:10};
  },
  'lab-stoich':async k=>{
    await k.open('esterification.chemdoc');
    await k.x(()=>{a.ui.showAnalysis('reaction');});
    const row=k.p.locator('.lab-view tbody tr');
    await k.p.locator('.lab-go').click();
    await row.nth(0).locator('select').nth(1).selectOption('mmol');
    await row.nth(0).locator('.lab-amount').fill('1');
    await row.nth(1).locator('select').nth(1).selectOption('mL');
    await row.nth(1).locator('.lab-amount').fill('3');
    await row.nth(1).locator('.lab-strength').fill('0.5');
    await row.nth(2).locator('.lab-amount').fill('75');
    await k.x(()=>document.activeElement.blur());await k.still();
    const m=await k.rect('.dialog'),balance=await k.rect('.lab-go'),amount=await k.rect('.lab-amount'),
      theory=await k.rect(row.nth(2).locator('.lab-value').nth(2)),yieldCell=await k.rect(row.nth(2).locator('.lab-value').last());
    const view=await k.rect('.lab-view');
    if(yieldCell.r>view.r)throw Error('yield column clipped');
    const values=await row.nth(1).locator('.lab-ratio').allTextContents();
    if(values.join(',')!=='1.5,50')throw Error('check stoichiometric factor and excess');
    // Leave the title unobstructed even when the translated heading extends
    // beyond the centre of the auto-balance button.
    const titleEnd=await k.x(()=>{
      const range=document.createRange();
      range.selectNodeContents(document.querySelector('.lab-dialog h2').firstChild);
      return range.getBoundingClientRect().right;
    });
    const tip=Math.min(balance.r-6,Math.max(balance.cx,titleEnd+15));
    return {clip:m.box,right:34,r:10,marks:[{at:[tip,balance.y-1],from:[Math.max(0,titleEnd+23-tip),-26]},
      {at:[amount.cx,amount.b+1],from:[-15,25]},{at:[theory.r-39,theory.cy],from:[-25,17]},{at:[yieldCell.r-2,yieldCell.cy],side:'right'}]};
  },
  'lab-series':async k=>{
    await k.open('series.chemdoc');
    await k.analysis('骨架与聚类分析…');
    await k.p.locator('.sar-table tbody tr').first().waitFor();await k.still();
    const m=await k.rect('.dialog'),mode=await k.rect('.rx-bar select'),scope=await k.rect('.rx-bar select',1),
      column=await k.rect(k.p.locator('.sar-table thead th').last()),loc=await k.rect(k.p.locator('.rx-bar button').filter({hasText:await k.tr('定位结构')}).last());
    return {clip:m.box,left:40,r:10,marks:[{at:[mode.x-1,mode.cy]},{at:[scope.cx,scope.y-2],from:[0,-25]},
      {at:[column.x+24,column.cy],from:[29,0]},{at:[loc.x+8,loc.y-1],from:[-24,-26]}]};
  },
  overview:async({open,rect,menuButton,x,still})=>{
    await open('aspirin.chemdoc',3);
    await x(()=>{a.editor.setTool({kind:'bond',variant:'single'});a.editor.selectFragment(a.doc.atoms.keys().next().value);a.ui.refresh();});
    // The immediate scripted zoom can supersede the first automatic fit.
    // Frame this example after the properties panel has taken its place.
    await still();
    await x(()=>{a.editor.fit();a.editor.setZoom(3);});
    await still();
    await x(()=>{
      const ed=a.editor,b=ed.currentScene().bbox,r=ed.viewRectScreen();
      const c=ed.toScreen({x:(b.x1+b.x2)/2,y:(b.y1+b.y2)/2});
      if(Math.abs(c.x-r.width/2)>1||Math.abs(c.y-r.height/2)>1)throw Error('Overview drawing is off centre');
    });
    const menu=await menuButton(3),name=await rect('#quickbar .textbtn:not(.splitbtn)'),style=await rect('#styleSwitch'),all=await rect('#palette .all-tools'),panel=await rect('#inspectorFloat'),zoom=await rect('#sbZoom .zval');
    return {clip:[0,0,1250,830],top:46,r:14.3,marks:[
      {at:[menu.cx,menu.y+4],side:'top'},{at:[all.r+4,all.cy],from:[40,0]},{at:[name.cx,name.y-2],side:'top'},
      {at:[panel.x-2,panel.y+32],from:[-38,0]},{at:[style.cx,style.y-2],side:'top'},{at:[zoom.cx,zoom.y-4],from:[0,-36]}]};
  },
  file:k=>k.menuFigure(0,['打开…','历史与恢复','导入','本机资料库','导出…','首选项…'],'导入'),
  objmenu:async k=>{
    await k.open('objects.chemdoc');await k.x(()=>a.editor.selectAll());
    return k.menuFigure(4,['组合','置于顶层','颜色','加括号','缩放…'],'加括号');
  },
  view:k=>k.menuFigure(2,[]),
  help:k=>k.menuFigure(6,['查找命令…','图文使用手册…','Word / PPT 诊断…']),
  context:async k=>{
    await k.open('aspirin.chemdoc',3);await k.select();
    return k.contextFigure('更多命名方式',['生成中文名称','生成英文名称','更多命名方式'],['命名工作台…']);
  },
  record:async k=>{
    await k.open('aspirin.chemdoc',2);
    await k.x(()=>{const {atoms}=io.addMolToDoc(a.doc,io.smilesToMol('CCO'),{center:{x:90,y:0}});a.addRecordFor([atoms],'EtOH');a.doc.touch();a.editor.selectAll();});
    return k.contextFigure('分子信息与分组',['分子信息与分组'],['合并记录',{label:'移除记录（保留结构）',suffix:'…'}]);
  },
  arrowtools:async({x,p,still,rect,alone})=>{
    await x(()=>{a.newDoc();a.editor.setTool({kind:'arrow',variant:'arrow'});});await still();
    const at=await x(()=>{const r=a.ui.toolButtons.find(b=>b._split?.split==='arrow').getBoundingClientRect();return [r.right-4,r.bottom-4];});
    await p.mouse.click(...at);await still();await p.mouse.move(900,700);
    await alone('#popups');
    return {clip:(await rect('#popups .flyout')).box};
  },
  'guide-join':async k=>{
    const {p,x,still,rect}=k;
    await x(()=>{a.newDoc();a.editor.svg.focus();});
    await p.mouse.move(1,1);await p.keyboard.press('6');
    const canvas=await rect('.canvas-svg');
    for(const f of [.23,.49])await p.mouse.click(canvas.x+f*canvas.width,canvas.y+canvas.height*.46);
    await p.mouse.move(1,1);await p.keyboard.press('v');await p.keyboard.press('Control+0');await still();
    const sites=await x(()=>{
      const e=a.editor,r=e.svg.getBoundingClientRect();
      return a.doc.fragments().map((ids,i)=>{
        const t=ids.map(id=>a.doc.atoms.get(id)).sort((a,b)=>i?a.x-b.x:b.x-a.x);
        const q=e.toScreen(t[0]);
        return [q.x+r.left,q.y+r.top];
      });
    });
    if(sites.length!==2)throw Error('Need two separate rings');
    await p.mouse.click(...sites[0]);await p.keyboard.down('Shift');
    await p.mouse.click(...sites[1]);await p.keyboard.up('Shift');
    await p.locator('.join-action').click();await p.locator('.fragment-join [data-mode=merge]').click();
    await p.mouse.move(1,1);await p.locator('.fragment-join img').evaluate(i=>i.decode());
    if(await p.locator('.fragment-join .join-formula').textContent()!=='C11H20')throw Error('Expected two rings sharing just one atom');
    const m=await rect('.dialog'),options=await rect('.fragment-join .pivot-options'),
      preview=await rect('.fragment-join .fine-preview'),anchor=await rect('.fragment-join .join-origin'),apply=await rect('.dialog .primary');
    return {clip:m.box,left:38,right:38,bottom:37,r:11,marks:[
      {at:[options.x-2,options.cy]},{at:[preview.x-2,preview.cy]},
      {at:[anchor.r+2,anchor.cy],side:'right'},{at:[apply.cx,apply.b+3],side:'bottom'}]};
  },
  conditions:async k=>{
    await k.open('stepwise.chemdoc');
    await k.x(()=>{
      for(const id of a.doc.arrows.keys())a.editor.sel.arrows.add(id);
      a.editor.selectionChanged();
    });
    await k.p.click('.condition-open');
    await k.p.locator('.batch-conditions').waitFor();
    for(const [field,value] of Object.entries({'below-solvent':'THF','below-temperature':'25','below-time':'2'}))
      await k.p.fill('#condition-'+field,value);
    await k.x(()=>document.activeElement.blur());
    await k.p.locator('.conditions-editor img').evaluate(e=>e.decode());
    await k.still();
    return {clip:(await k.rect('.dialog')).box};
  },
  'live-props':async k=>{
    await k.open('series.chemdoc');
    await k.x(()=>{a.editor.clearSelection();a.ui.live.open('properties');});
    const ready=()=>k.p.waitForFunction(()=>document.querySelector('.live-panel:not([data-pending]) [data-action=copy]:enabled'));
    await ready();
    await k.p.click('[data-action=pin]');await ready();
    await k.p.click('[data-action=move1]');await ready();
    await k.x(()=>{document.getElementById('inspector').scrollTop=0;});
    await k.still();
    return liveFigure(k);
  },
  'structure-check':async k=>{
    await k.open('aspirin.chemdoc');
    await k.x(()=>{
      const d=new D(), c=d.addAtom(0,0);
      for(const [x,y] of [[19,0],[18,2],[0,24],[0,-24],[-24,0]])d.addBond(c.id,d.addAtom(x,y).id);
      a.replaceDoc(d);a.editor.clearSelection();a.ui.live.open('checks');
    });
    await k.p.locator('[data-kind=valence]').first().waitFor();await k.still();
    return liveFigure(k);
  },
  arrows:async({open,x,still,rect})=>{
    await open('figure-text.chemdoc');
    await x(()=>{a.editor.sel.arrows.add(a.doc.arrows.keys().next().value);a.editor.selectionChanged();});await still();
    return {clip:(await rect('#inspectorFloat')).box};
  },
  atom:async k=>{
    await k.open('aspirin.chemdoc');
    await k.x(()=>{const o=[...a.doc.atoms.values()].find(x=>x.el==='O'&&a.doc.degree(x.id)===2);a.editor.sel.atoms.add(o.id);a.editor.selectionChanged();});
    return k.panelFigure(['元素/标签',k.summary('更多原子属性'),'显示碳原子符号'],['更多原子属性']);
  },
  name:async k=>{
    await k.x(()=>{a.newDoc();io.addMolToDoc(a.doc,io.smilesToMol('Cl[Mg]c1ccccc1'),{center:{x:0,y:0}});a.doc.touch();});await k.select();
    const f=await k.panelFigure(['记录名',k.summary('原子与键')]),flip=await k.rect(k.p.locator('#inspector .opgrid button').filter({hasText:await k.tr('水平翻转')}).first());
    f.marks.splice(1,0,{at:[f.clip[0]+8,flip.cy]});
    return f;
  },
  perspective:async({open,x,p,still,rect,select,place,tr})=>{
    await open('perspective-before.chemdoc');await x(()=>{a.doc.texts.clear();});
    const side=await rect('#inspectorFloat');await place(6.2,side.r-600,side.y+252);await select();await still();
    const h=await rect('.tilt-handle circle');
    await p.mouse.move(h.cx,h.cy);await p.mouse.down();
    // drag until the ring is tilted by 59°
    for(let d=4;d<200;d+=2){await p.mouse.move(h.cx,h.cy+d);await still();if(await x(()=>document.querySelector('.layer-screen').textContent.includes('59°')))break;}
    const panel=await rect('#inspectorFloat'),grip=await rect('.tilt-handle circle'),text=await rect(p.locator('.layer-screen text').filter({hasText:'59°'})),button=await rect(p.locator('#inspector .opgrid button').filter({hasText:await tr('结构透视')}).first());
    const spec={clip:[panel.r+14-895,panel.y-13,895,Math.max(470,panel.height+26)],r:12.4,marks:[{at:[grip.cx,grip.y-4],from:[-28,-35]},{at:[text.cx+6,text.y-8],from:[33,-33]},{at:[button.x-2,button.cy],from:[-42,0]}]};
    spec.after=async()=>{await p.keyboard.press('Escape');await p.mouse.up();};
    return spec;
  },
  cdxml:async({x,p,still,rect,example,place,tr})=>{
    await x(text=>{a.loadFileData({Name:'aspirin.cdxml',Path:'C:\\OpenDraw\\aspirin.cdxml',Text:text});a.editor.setTool({kind:'select'});a.editor.svg.focus();},example('aspirin.cdxml'));
    const side=await rect('#inspectorFloat');await place(3.7,side.r-585,side.y+219);
    // the double bond of the ring next to the ester
    const at=await x(()=>{
      const d=a.doc,b=[...d.bonds.values()].filter(b=>b.order===2&&d.atoms.get(b.a).el==='C'&&d.atoms.get(b.b).el==='C').find(b=>[b.a,b.b].some(id=>d.neighbors(id).some(n=>n.atom.el==='O')));
      a.editor.sel.bonds.add(b.id);a.editor.selectionChanged();a.ui.refresh();
      const A=d.atoms.get(b.a),B=d.atoms.get(b.b),r=a.editor.svg.getBoundingClientRect(),q=a.editor.toScreen({x:(A.x+B.x)/2,y:(A.y+B.y)/2});
      return [r.left+q.x,r.top+q.y];
    });await still();
    const panel=await rect('#inspectorFloat'),row=await rect(p.locator('#inspector label').filter({hasText:await tr('双键位置')}).first());
    return {clip:[panel.r+14-872,panel.y-13,872,Math.max(465,panel.height+26)],r:12.4,marks:[{at:[at[0]+4,at[1]+8],from:[22,38]},{at:[panel.x-2,row.cy],from:[-52,0]}]};
  },
  export:async k=>{
    await k.open('figure-text.chemdoc');
    await k.x(()=>a.ui.showExport());
    await k.p.locator('#export-format').selectOption('png');
    await k.p.locator('#export-width-mode').selectOption('single');
    await k.p.click('.preflight summary');
    await k.p.locator('.xprev img').evaluate(img=>img.decode());
    return k.dialogFigure(['#export-format','#export-scope','#export-dpi','#export-background','#export-width-mode'],['.dialog .dfoot .primary']);
  },
  ...require('./advanced-figures.cjs'),
  ...require('./quantum-figures.cjs'),
  ...require('./quantum-guide.cjs'),
  ...require('./reference-figures.cjs'),
  'rx-arrange':async k=>{
    await k.open('figure-text.chemdoc');
    await k.x(()=>a.ui.showReactionLayout());
    return k.dialogFigure(['.reaction-arrange .grid-inputs label >> nth=0'],['.dialog .primary'],['.reaction-arrange .grid-inputs label >> nth=1'],12.4);
  },
  // one sheet for all languages: nothing on it needs translating
  objects:async k=>{
    const size=await k.x(async text=>{
      const {buildScene}=await import('./js/render.js'),{svgDocument}=await import('./js/svgout.js'),{Doc}=await import('./js/model.js');
      const s=buildScene(Doc.fromJSON(JSON.parse(text))),b={x1:s.bbox.x1-4,y1:s.bbox.y1-16,x2:s.bbox.x2+4,y2:s.bbox.y2+4},div=document.createElement('div');
      div.className='for-picture';div.style.cssText='position:fixed;inset:0;background:#fff;z-index:99999';
      div.innerHTML=svgDocument(s.items,b,{margin:0}).replace(/^<\?xml[^>]*>/,'');
      const svg=div.querySelector('svg'),w=b.x2-b.x1,h=b.y2-b.y1;Object.assign(svg.style,{width:w*2.7+'px',height:h*2.7+'px',display:'block'});
      document.body.append(div);
      return {x:b.x1,y:b.y1,w,h};
    },k.example('objects.chemdoc'));
    const at=(x,y,dx,dy)=>({at:[(x-size.x)*2.7,(y-size.y)*2.7],from:[dx*2.7,dy*2.7]});
    return {clip:[0,0,size.w*2.7,size.h*2.7],r:11.5,marks:[at(64.5,27,19,0),at(182,-2,17,5),at(254,3,0,-15),at(35,97,20,0),at(167,84,18,-7),at(240,107,-14,16)]};
  },
  route:async k=>{
    await k.open('route.chemdoc');await k.x(()=>a.ui.showReactionLayout());
    // room above every row of fields for its numbers
    await k.style('.reaction-arrange .grid-inputs{margin-top:20px!important;row-gap:36px!important}');
    const marks=[];
    for(const n of [2,3,4]){const b=await k.rect('.reaction-arrange .grid-inputs label select >> nth='+(n-2));marks.push({at:[b.cx,b.y-2],from:[0,-22]});}
    const ring=await k.rect(k.p.locator('.reaction-arrange').getByLabel(await k.tr('对齐相同环系'),{exact:true}));
    marks.push({at:[ring.cx,ring.y-2],from:[0,-22]});
    const f=await k.dialogFigure([],['.dialog .primary'],[],11.5);
    return {...f,marks:[...marks,...f.marks]};
  },
  nick:async k=>{
    const ends=await k.x(()=>{
      a.newDoc();const {atoms}=io.addMolToDoc(a.doc,io.smilesToMol('CC(C)(C)OC(=O)N[C@@H](CO)C(=O)OC'),{center:{x:0,y:0}});
      a.editor.setTool({kind:'select'});a.editor.clearSelection();a.ui.refresh();
      return [atoms[5],atoms[7]];
    });
    await k.still();await k.place(2.5,455,395);
    const at=await k.x(ids=>{
      const [p,q]=ids.map(i=>a.doc.atoms.get(i)),r=a.editor.svg.getBoundingClientRect();
      const m=a.editor.toScreen({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
      return [m.x+r.left,m.y+r.top];
    },ends);
    await k.p.mouse.click(...at,{button:'right'});
    await (await k.entry('识别末端缩写…')).click();
    await k.p.locator('.abbr-terminal .sp-preview').nth(1).waitFor();
    const list=k.p.locator('.abbr-terminal select');
    const option=await list.locator('option').filter({hasText:/^Boc /}).innerText();
    await list.selectOption({label:option});await k.p.mouse.move(1,1);
    return k.dialogFigure(['.abbr-terminal select','.abbr-terminal .sp-previews'],['.dialog .primary']);
  },
};

async function run(lang) {
  const names=(wanted.length?wanted:Object.keys(figures)).filter(n=>lang==='zh-CN'||!shared.has(n)),out=options.out?path.join(options.out,lang):lang==='zh-CN'?guide:path.join(guide,lang);
  fs.mkdirSync(out,{recursive:true});
  await browser(async({p,context,frame,initialize})=>{
    const x=(fn,arg)=>p.evaluate(fn,arg);
    const still=async()=>{await frame();await p.waitForTimeout(60);await frame();};
    const rect=async(where,n=0)=>{
      const loc=typeof where==='string'?p.locator(where).nth(n):where,b=await loc.boundingBox();
      if(!b)throw Error('nothing at '+where);
      return {...b,r:b.x+b.width,b:b.y+b.height,cx:b.x+b.width/2,cy:b.y+b.height/2,box:[b.x,b.y,b.width,b.height]};
    };
    const kit={
      p,x,rect,still,lang,example,
      open:async(name,zoom=2)=>{
        await x(({name,text,zoom})=>{
          a.ui.closeModal?.();a.ui.closePopup();a.loadFileData({Name:name,Path:'C:\\OpenDraw\\'+name,Text:text});
          a.editor.setZoom(zoom);a.editor.clearSelection();a.ui.refresh();a.editor.svg.focus();
        },{name,text:example(name),zoom});
        await still();
      },
      nmrFigure:async mode=>{
        await kit.open('spectra.chemdoc');
        await x(()=>{a.ui.showSpectra('nmr');});
        const plot=p.locator('.rx-chart svg'),row=p.locator('.rx-data tbody tr');
        await plot.waitFor();await still();
        await p.locator('.sp-medium select').first().selectOption('DMSO-d6');await still();
        await p.locator('.sp-reading input').fill('600');
        await p.locator('.sp-reading input').press('Enter');await still();
        const m=await rect('.dialog');
        if(mode==='overlay'){
          await p.locator('.sp-compare').click();await still();
          await row.nth(1).locator('td').first().hover();await still();
          const main=await rect('.sp-choose'),nucleus=await rect('.sp-nuclei [data-nucleus="1H"]'),compare=await rect('.sp-compare'),
            hz=await rect('.sp-reading'),signal=await rect('.rx-signal'),out=await rect('.dfoot button',3),copy=await rect('.dfoot button',4);
          return {clip:m.box,left:37,bottom:35,r:10,marks:[{at:[main.x-2,main.cy]},
            ...[nucleus,compare,hz].map(b=>({at:[b.cx,b.y-2],from:[0,-27]})),{at:[signal.x-2,signal.cy]},
            ...[out,copy].map(b=>({at:[b.cx,b.b+2],side:'bottom'}))]};
        }
        if(mode==='HSQC'){
          await p.locator('.sp-2d select').selectOption('HSQC');await still();
          await row.first().hover();await still();
          if(!/4[.,]12\s+60[.,]4/.test(await row.first().innerText()))throw Error('Check the ethoxy HSQC pair in DMSO-d6');
          const sel=await rect('.sp-2d'),box=await rect('.rx-chart svg'),cell=await rect(row.first().locator('td').first());
          const peak=p.locator('.rx-chart svg [data-peak],.rx-chart svg circle').first();
          const pt=await peak.count()?await rect(peak):box;
          return {clip:m.box,r:10,marks:[{at:[sel.cx,sel.y-1],from:[0,-27]},
            {at:[pt.cx+4,pt.cy],from:[34,13]},{at:[cell.r-6,cell.cy],from:[31,0]}]};
        }
        const dist=p.locator('.sp-tool[data-tool="distance"]'),interval=p.locator('.sp-tool[data-tool="interval"]');
        await dist.click();await still();
        const chart=await rect(plot),left=await rect(dist),right=await rect(interval);
        const peaks=await plot.locator('[data-peak]').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().x).sort((a,b)=>a-b));
        if(peaks.length!==3)throw Error('Expected three ethyl acetate sites');
        await p.mouse.move(peaks[1],chart.cy);
        await p.mouse.down();await p.mouse.move(peaks[2],chart.cy-18,{steps:8});await p.mouse.up();await still();
        if(!/0[.,]7909.+474[.,]53/.test(await p.locator('.sp-readout').innerText()))throw Error('Check the frequency difference at 600 MHz: '+await p.locator('.sp-readout').innerText());
        const value=await rect('.sp-readout'),tools=await rect('.sp-tools'),panel=await rect('.rx-chart');
        return {clip:[tools.x,tools.y-5,panel.r-tools.x,panel.b-tools.y+6],top:32,r:10,
          marks:[left,right,value].map(b=>({at:[b.cx,b.y-1],side:'top'}))};
      },
      mapFigure:async mapped=>{
        await kit.open('esterification.'+(mapped?'rsmi':'chemdoc'));
        await kit.analysis('反应原子映射…');
        await p.locator('.rx-map-board').waitFor();await still();
        if(!mapped){
          await p.locator('.rx-map-board [data-id="10"]').click();
          await p.locator('.rx-map-board [data-id="16"]').click();
          await p.mouse.move(2,2);await still();
        }
        await p.locator('.rx-pairs').waitFor({state:'visible',timeout:20000});await still();
        const m=await rect('.dialog'),choice=await rect('.rx-bar select'),copy=await rect(p.locator('.rx-bar button').filter({hasText:await kit.tr('复制反应 SMILES')}).first()),pairs=await rect('.rx-pairs');
        const marks=[{at:[choice.cx,choice.y-1],from:[0,-28]}];
        if(!mapped){
          for(const [id,dx,dy] of [[10,25,-34],[16,29,36]]){
            const b=await rect('.rx-map-board [data-id="'+id+'"]');
            marks.push({at:[b.cx+4,b.cy+Math.sign(dy)*4],from:[dx,dy]});
          }
        }
        const right={at:[pairs.r+1,pairs.cy],side:'right'},top={at:[copy.x+8,copy.y-1],from:[-23,-28]};
        marks.push(...(mapped?[right,top]:[top,right]));
        return {clip:m.box,right:34,r:10,marks};
      },
      analysis:async key=>{
        await p.locator('#menubar button').nth(5).click();
        if(['反应计量表…','反应原子映射…','多步反应投料','检查反应路线'].includes(key)){
          await (await kit.entry('反应分析')).hover();
          await p.locator('#popups .menu').nth(1).waitFor();
        }
        await (await kit.entry(key)).click();await still();
      },
      menuButton:i=>rect(p.locator('#menubar button').nth(i)),
      // the drawing's middle at a point of the window
      place:(zoom,cx,cy)=>x(([zoom,cx,cy])=>{
        const ed=a.editor,r=ed.svg.getBoundingClientRect();ed.setZoom(zoom);
        const b=ed.currentScene().bbox,q=ed.toScreen({x:(b.x1+b.x2)/2,y:(b.y1+b.y2)/2});
        ed.pan.x+=cx-r.left-q.x;ed.pan.y+=cy-r.top-q.y;ed.updateTransform();ed.renderOverlay();
      },[zoom,cx,cy]).then(still),
      select:()=>x(()=>{a.editor.setTool({kind:'select'});a.editor.selectFragment(a.doc.atoms.keys().next().value);}),
      style:async content=>{await (await p.addStyleTag({content})).evaluate(e=>{e.className='for-picture';});await still();},
      // only this part of the window, on white
      alone:where=>kit.style(`html,body{background:#fff!important}body *{visibility:hidden!important}${where},${where} *{visibility:visible!important}`),
      // the translation of one of the program's own texts
      tr:(key,...args)=>x(async([key,args])=>(await import('./js/i18n.js')).tr(key,...args),[key,args]),
      entry:async(key,n=0)=>p.locator('#popups .mi').filter({has:p.locator('.mi-label').getByText(typeof key==='string'?await kit.tr(key):await kit.tr(key.label)+key.suffix,{exact:true})}).nth(n),
      // a menu with marks on some entries, and one submenu open beside it
      menuMarks:async(left,right=[])=>{
        const marks=[];
        for(const key of left){const b=await rect(await kit.entry(key)),m=await rect('#popups .menu');marks.push({at:[m.x+12,b.cy]});}
        for(const key of right){const b=await rect(await kit.entry(key)),m=await rect(p.locator('#popups .menu').last());marks.push({at:[m.r-8,b.cy],side:'right'});}
        return marks;
      },
      menuFigure:async(i,entries,sub)=>{
        await x(()=>{a.ui.setDesktop(true);});
        await p.locator('#menubar button').nth(i).click();
        if(sub){await (await kit.entry(sub)).hover();await p.locator('#popups .menu').nth(1).waitFor();}
        await still();
        await kit.alone('#popups');
        const m=await rect('#popups .menu'),s=sub?await rect(p.locator('#popups .menu').last()):m;
        return {clip:[m.x,m.y,Math.max(m.r,s.r)-m.x,Math.max(m.b,s.b)-m.y],left:entries.length?40:0,marks:await kit.menuMarks(entries)};
      },
      contextFigure:async(sub,left,right)=>{
        await x(()=>{a.ui.setDesktop(true);});await still();
        const at=await x(()=>{const b=a.editor.selectionView().box,r=a.editor.svg.getBoundingClientRect(),q=a.editor.toScreen({x:b.x1+2,y:b.y2-2});return [r.left+q.x,r.top+q.y];});
        await p.mouse.click(...at,{button:'right'});await (await kit.entry(sub)).hover();await still();await kit.alone('#popups');
        const m=await rect('#popups .menu'),s=await rect(p.locator('#popups .menu').last());
        return {clip:[m.x,m.y,s.r-m.x,Math.max(m.b,s.b)-m.y],left:40,right:33,marks:await kit.menuMarks(left,right)};
      },
      // a dialog: marks from the left, from below and from above
      dialogFigure:async(left,below=[],above=[],r=11)=>{
        await still();
        const m=await rect('.dialog'),marks=[];
        for(const w of left){const b=await rect(w);marks.push({at:[Math.min(b.x-3,m.x+14),b.cy]});}
        for(const w of above){const b=await rect(w);marks.push({at:[b.x+b.width*.75,b.y-3],side:'top'});}
        for(const w of below){const b=await rect(w);marks.push({at:[b.cx,b.b+3],side:'bottom'});}
        return {clip:m.box,left:left.length?40:0,bottom:below.length?40:0,r,marks};
      },
      summary:key=>({summary:key}),
      panelFigure:async(labels,open=[])=>{
        for(const key of open)await p.locator('#inspector summary').filter({hasText:await kit.tr(key)}).first().click();
        await still();
        const m=await rect('#inspectorFloat'),marks=[];
        for(const l of labels){
          const text=await kit.tr(l.summary||l),b=await rect(p.locator(l.summary?'#inspector summary':'#inspector label').filter({hasText:text}).first());
          marks.push({at:[m.x+8,b.cy]});
        }
        return {clip:m.box,left:40,marks};
      },
    };
    await p.waitForTimeout(1800); // the program has stopped looking for its desktop host
    // a page of its own draws the marks, so they look the same in every picture
    const board=await (await context.browser().newContext({deviceScaleFactor:SCALE,locale:lang})).newPage();await board.setContent('<style>body{margin:0;background:#fff}</style><div id=b></div>');
    for(const [idx,name] of names.entries()){
      // Isolate drawings, active tabs and any temporary bridge from a previous
      // example. The browser and storage origin belong exclusively to this test.
      if(idx){
        await p.evaluate(()=>{localStorage.clear();sessionStorage.clear();});
        await initialize();
        await p.waitForTimeout(1800);
      }
      await x(()=>{document.querySelectorAll('.for-picture').forEach(e=>e.remove());while(a.ui.modal)a.ui.closeModal();a.ui.closePopup();});
      const spec=await figures[name](kit);
      await still();
      const [cx,cy,cw,ch]=spec.clip,shot=await p.screenshot({clip:{x:cx,y:cy,width:cw,height:ch},animations:'disabled',caret:'hide'});
      await spec.after?.();
      const {left=0,top=0,right=0,bottom=0,r=11}=spec,W=cw+left+right,H=ch+top+bottom,o=[];
      (spec.marks||[]).forEach((m,i)=>{
        const at=[m.at[0]-cx+left,m.at[1]-cy+top];
        const c=m.from?[at[0]+m.from[0],at[1]+m.from[1]]:m.side==='top'?[at[0],r+6]:m.side==='bottom'?[at[0],H-r-6]:m.side==='right'?[W-r-7,at[1]]:[r+7.6,at[1]];
        const d=Math.hypot(at[0]-c[0],at[1]-c[1]),u=[(at[0]-c[0])/d,(at[1]-c[1])/d],s=[c[0]+u[0]*r,c[1]+u[1]*r];
        o.push(`<path d="M${s}L${at}" stroke="#fff" stroke-width="3.6"/><circle cx="${at[0]}" cy="${at[1]}" r="3" fill="#fff"/><circle cx="${c[0]}" cy="${c[1]}" r="${r+1.2}" fill="#fff"/>`,
          `<path d="M${s}L${at}" stroke="${RED}" stroke-width="1.6"/><circle cx="${at[0]}" cy="${at[1]}" r="2" fill="${RED}"/><circle cx="${c[0]}" cy="${c[1]}" r="${r}" fill="${RED}"/>`,
          `<text x="${c[0]}" y="${c[1]+r*.42}" text-anchor="middle" font-family="Segoe UI,Arial" font-weight="700" font-size="${r*1.2}" fill="#fff">${i+1}</text>`);
      });
      await board.setViewportSize({width:Math.ceil(W),height:Math.ceil(H)});
      await board.evaluate(async({src,W,H,left,top,cw,ch,marks})=>{
        document.getElementById('b').innerHTML=`<div style="position:relative;width:${W}px;height:${H}px;overflow:hidden"><img src="${src}" style="position:absolute;left:${left}px;top:${top}px;width:${cw}px;height:${ch}px"><svg width="${W}" height="${H}" style="position:absolute;left:0;top:0">${marks}</svg></div>`;
        await document.querySelector('img').decode();
      },{src:'data:image/png;base64,'+shot.toString('base64'),W,H,left,top,cw,ch,marks:o.join('')});
      const png=await board.screenshot({type:'png',clip:{x:0,y:0,width:W,height:H}});
      fs.writeFileSync(path.join(out,name+'.webp'),await require('./manual-webp.cjs').encode(png));
      console.log(lang,name);
    }
  },{width:1250,height:830,scale:SCALE,secure:true,root:options.root||root,locale:lang,init:async p=>{
    await p.addInitScript(lang=>{localStorage.setItem('opendraw.locale.v1',lang);},lang);
  }});
}
(async()=>{
  if(options.list){console.log(Object.keys(figures).sort().join(' '));return;}
  for(const name of wanted)if(!Object.hasOwn(figures,name))throw Error('Unknown picture '+name);
  for(const lang of langs)await run(lang);
})().catch(e=>{console.error(e);process.exit(1);});
