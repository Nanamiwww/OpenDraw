// Localized manual pictures from public examples. Callouts sit in a
// separate gutter, so they do not cover controls or values.
const {setup,examples}=require('./advanced-workflows.cjs');
const assert=require('node:assert/strict');
async function figure(k,kind){
  const {p,rect,still}=k;
  if(kind==='orbital'&&!process.env.OPENDRAW_TEST_ORBITALS)
    throw Error('Set OPENDRAW_TEST_ORBITALS to the directory with the Go integration test output for dimethyl-ndi.');
  const original=p.viewportSize();
  await p.setViewportSize({width:1320,height:kind==='orbital'?1450:958});
  if(kind==='turn'){
    // Use the bond between the stereocentre and the carboxyl carbon.
    const ends=await k.x(()=>{
      a.newDoc();
      const {atoms}=io.addMolToDoc(a.doc,io.smilesToMol('C[C@@H](O)C(=O)O'),{center:{x:0,y:0}});
      a.editor.setTool({kind:'select'});a.editor.clearSelection();a.ui.refresh();
      return [atoms[1],atoms[3]];
    });
    await k.still();await k.place(3,470,410);
    const at=await k.x(ids=>{
      const [p,q]=ids.map(i=>a.doc.atoms.get(i)),r=a.editor.svg.getBoundingClientRect();
      const m=a.editor.toScreen({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
      return [m.x+r.left,m.y+r.top];
    },ends);
    await p.mouse.click(...at);await p.keyboard.press('Control+r');
    await p.locator('.precise-turn input').fill('45');
    await p.locator('.precise-turn img').evaluate(img=>img.decode());
    assert.equal(await p.locator('.precise-turn select').inputValue(),'axis');
  } else await setup(p,kind);
  const loc=(selector,i=0)=>p.locator(selector).nth(i);
  const confirm='.dialog .dfoot .primary';
  let area='.dialog';
  if(kind==='orbital')await loc('.mo-sections > .mo-details > summary',1).click();
  if(kind==='spin'){
    await loc('.sp-gear').click();
    await loc('.sp-table tbody tr').dblclick();
    await loc('.sp-gear').click();
    await loc('.sp-splitting select').waitFor();
  }
  if(kind==='locants'){
    await loc('.nw-locants').click();
    const branch=p.locator('.nw-group').filter({has:p.locator('.nw-group-pos')}).last();
    await branch.click();
    await loc('.nw-overlay text').waitFor();
    area='.nw-detail';
  }
  if(kind==='enumerate')await loc('.enum-list input[type=checkbox]',4).check();
  await p.mouse.move(1,1);await p.evaluate(()=>document.activeElement?.blur());
  await still();
  await k.alone('.dialog');
  await k.style('.dialog {box-shadow:none!important}');
  if(kind==='locants')assert(await loc('.nw-name[lang=en]').evaluate(e=>
    e.getBoundingClientRect().bottom<e.closest('.nw-detail').getBoundingClientRect().bottom),'Bilingual result clipped');
  const m=await rect(area),marks=[];
  const spec={clip:m.box,marks,r:11,after:async()=>{
    await p.evaluate(()=>{a.ui.closeModal();if(window.calculationHost){delete window.go;delete window.calculationHost;}});
    await p.setViewportSize(original);
  }};
  const point=side=>async(selector,i=0)=>{
    const b=await rect(loc(selector,i));
    const at=side==='bottom'?[b.cx,Math.min(m.b-9,b.b+4)]:
      side==='top'?[b.cx,Math.max(m.y+1,b.y-4)]:
      [side==='left'?Math.min(m.x+12,b.x-4):Math.max(m.r-12,b.r+4),b.cy];
    assert(at[0]>m.x&&at[0]<m.r&&at[1]>m.y&&at[1]<m.b,kind+' '+selector+' callout clipped');
    for(const prev of marks)if(prev.side===side)assert(Math.hypot(prev.at[0]-at[0],prev.at[1]-at[1])>26,kind+' '+selector+' callout overlap');
    marks.push({at,side});spec[side]=40;
  };
  const left=point('left'),right=point('right'),below=point('bottom'),above=point('top');
  const run='.op-run .primary';
  switch(kind){
    case 'lookup':
      await left('.dialog input[type=text]');await left('.dialog label.check input');await below(confirm);
      break;
    case 'workspace':
      await left('.ws-fields select');await left('.ws-buttons');await left('.ws-line input');
      await right('.ws-list select');await below(confirm);
      break;
    case 'layout':
      await left('.layout-options button');await above('.layout-options button',1);await below(confirm);
      break;
    case 'turn':
      await left('.fine-row select');await left('.fine-preview');await below(confirm);
      break;
    case 'axis':
      await left('.axis-codes');await left('.axis-name');await below(confirm);
      break;
    case 'plate':
      await left('.grid-inputs input');await right('.grid-presets button');await left('.panel-settings select');
      await below(confirm);
      break;
    case 'chains':
      await left('.dialog select');await left('.pc-row select');await left('.pc-plan button');await right('.pc-name button');await below(confirm);
      break;
    case 'changes':
      await left('.diff-pair select');await left('.diff-list tbody tr');await right('.diff-summary button');
      await below('.dialog .dfoot button',1);
      break;
    case 'dat':
      await left('#dat-key');await left('#dat-val');await below(confirm);
      break;
    case 'split':
      await left('.plan-alert');await left('.plan-tabs');await right('.plan-actions button');await below(confirm);
      break;
    case 'signals':
      await left('.sn-ref');await above('.sn-site select');await above('.sn-medium select');
      await left('.sn-table tbody tr');await below('.dialog .dfoot button',2);
      break;
    case 'profile':
      await above('.rx-dialog .sp-pick select',2);await above('.rx-dialog .sp-pick select',4);
      await right('.rx-data tbody tr',1);await below('.dialog .dfoot button',3);
      break;
    case 'estimate':
      await left('.aq-forecast');await left('#ion-ph');await left('.ion-plot');await below('.dialog .dfoot button',1);
      break;
    case 'channels':
      await left('.uv-rows tbody tr');await above('.uv-rows tbody select');
      await right('.uv-bind select',1);await right('.uv-review .wf-tools button',-1);
      break;
    case 'external':
      await right('.notebook-tabs [data-tab=calculations]');
      await right('.qc-lab > :first-child button:visible',-1);
      await left('.qc-coordinates canvas');
      await left('.qc-deck > .qc-inputs > label:first-child select');
      await right('.qc-deck > .wf-tools button');
      break;
    case 'compat':
      await left('#compat-fixed');await below(confirm);
      break;
    case 'desk':
      await left('.desk-tools select');await left('.desk-tabs');await left('.desk-key');await below(confirm);
      break;
    case 'derivatives':
      await left('.desk-origin');await left('.desk-cells input');await right('.desk-preview article');
      await left('.desk-inputs .desk-tools button');
      break;
    case 'figures':
      await left('.desk-tools select',1);await left('.desk-content svg');await below(confirm);
      break;
    case 'catalog':
      await left('.rl-row');await right('.rl-preview');
      // Point at the real commit button, not the left edge of the batch bar
      // (the left edge belongs to the cancel action).
      {
        const save=loc('.rl-tools:visible button.primary:visible');
        assert.equal(await save.textContent(),await k.tr('加入反应库'));
        const b=await rect(save);
        marks.push({at:[b.r+4,b.cy],from:[31,0]});
      }
      break;
    case 'locants':
      await above('.nw-locants');await left('.nw-overlay');await left('.nw-group');
      break;
    case 'guides':
      await left('.manual-guide-editor > button');await left('.manual-guide-list select');await below(confirm);
      break;
    case 'readback':
      await left('#export-format');await left('.exchange-check summary');await below(confirm);
      break;
    case 'repeat':
      await left('.sru-controls input');await above('.sru-controls select',1);
      await above('.sru-controls input',1);await below(confirm);
      break;
    case 'enumerate':
      await left('.dialog input[aria-label=R2]');await left('.enum-run button');
      await right('.enum-exports button',-1);await below(confirm);
      break;
    case 'plan':
      await left('.dialog input.target');await left('.plan-title button',1);await left('.plan-tabs button');
      await right('.plan-actions button');await below(confirm);
      break;
    case 'orbital':
      await above('.mo-primary-controls > label',3);await left('.mo-heading select');
      await left('.mo-sections > .mo-details > summary',1);await right('.mo-save button',-1);
      break;
    case 'spin':
      await right('.sp-gear');await right('.sp-splitting select');
      await right('.sp-table tbody tr');await below('.rx-dialog .dfoot button',3);
      break;
    case 'emission':
      await left('.op-method');await left('#op-input');await left('.op-pair select');
      await left(run);await right('.op-actions button',-1);
      break;
    case 'decay':
      await left('#op-input');await left('.op-pair select');await left('.op-fields summary');
      await left(run);await right('.op-actions button',-1);
      break;
    case 'quantumyield':
      await left('#op-input');await left('#op-ref');await left('.op-pair input');
      await left('[data-param=standard]');await left(run);
      break;
    case 'quenching':
      await left('#op-input');await left('.op-pair select');await left('.op-fields summary');await left(run);
      break;
    default:throw Error(kind);
  }
  return spec;
}
module.exports=Object.fromEntries(Object.keys(examples).map(kind=>[kind==='lookup'?'lookup':'guide-'+kind,k=>figure(k,kind)]));
