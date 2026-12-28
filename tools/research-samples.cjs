// Only bundled examples and short hand-entered structures are used here.
// The separate application tests also exercise applying, exporting, undo
// and reopen. This module stops on the indicated screen for each locale.
const path=require('node:path');
const samples={
  workspace:'aspirin',layout:'dimethyl-ndi',turn:'aspirin',axis:'aspirin',plate:'series',
  chains:'repeat-unit',changes:'series',dat:'aspirin',split:'allocation',
  signals:'series',estimate:'aspirin',profile:'aspirin',channels:'synthetic-record',
  external:'aspirin',compat:'reaction-worksheet'
};
const structures={
  layout:['CCCCN1C(=O)c2ccc3c4c(ccc(c24)C1=O)C(=O)N(CCCC)C3=O'],
  turn:['Cc1ccc(F)c(O)c1'],axis:['c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12'],
  changes:['COc1ccc(Br)cc1','COc1cc(Br)ccc1','COc1ccc(Cl)cc1'],
  estimate:['O=C(O)c1ccccc1'],profile:['Cn1cnc2c1c(=O)n(C)c(=O)n2C'],
  external:['O']
};
async function exercise(p,kind,lookup){
  const panel=p.locator('.dialog');
  const run=async(cmd)=>p.evaluate(async cmd=>{
    const {tr}=await import('./js/i18n.js');
    const items=arr=>arr.flatMap(m=>[m,...(Array.isArray(m.sub)?items(m.sub):[])]);
    const item=items(a.ui.menuDefs().flatMap(m=>m.items))
      .find(i=>i.cmd===cmd||i.label===tr(cmd)||i.label===tr(cmd)+'…');
    if(!item||item.disabled)throw Error('Command unavailable: '+cmd);
    item.run();
  },cmd);
  const text=async key=>p.evaluate(async key=>(await import('./js/i18n.js')).tr(key),key);
  const loc=(sel,i=0)=>panel.locator(sel).nth(i);
  if(structures[kind])await p.evaluate(lines=>{
    const d=new D();
    for(const [i,s] of lines.entries())io.addMolToDoc(d,io.smilesToMol(s),{center:{x:180*i,y:0}});
    a.replaceDoc(d);a.editor.clearSelection();a.editor.fit();a.ui.refresh();
  },structures[kind]);
  switch(kind){
    case 'workspace':
      await lookup('custom shortcuts');
      await loc('select').waitFor();
      break;
    case 'layout':
      await lookup('alternate structure');
      await loc('.layout-options button',1).click();
      break;
    case 'turn':
      await p.evaluate(()=>{
        a.editor.sel.atoms.add([...a.doc.atoms.keys()][1]);a.editor.selectionChanged();
      });
      await run('绕原子变换…');
      await loc('.fine-edit input').fill('45');
      break;
    case 'axis':
      await lookup('atropisomer');
      await loc('[data-axis=P]').click();
      await loc('.axis-name').waitFor();
      break;
    case 'plate':
      await run('grid');
      await loc('.panel-settings select').selectOption('a');
      await loc('.panel-settings input').check();
      break;
    case 'chains':
      await lookup('copolymer');
      await loc('.pc-name span').waitFor();
      break;
    case 'changes':
      await lookup('compare structure changes');
      await loc('tbody tr').waitFor();
      if(!await loc('input[type=checkbox]').isChecked())await loc('input[type=checkbox]').check();
      break;
    case 'dat':
      await p.evaluate(()=>{a.editor.sel.atoms.add([...a.doc.atoms.keys()][2]);a.editor.selectionChanged();});
      if(await p.locator('#ins-tab-data').isVisible())await p.locator('#ins-tab-data').click();
      if(!await p.locator('.atom-dat-add').isVisible())await p.locator('.atom-dat summary').click();
      await p.locator('.atom-dat-add').click();
      await loc('.atom-dat-editor input').fill('Site');
      await loc('#dat-val').fill('Acetyl C=O');
      break;
    case 'split':
      await lookup('route demand');
      await loc('.plan-alert').click();
      await loc('.plan-view tbody tr').waitFor();
      break;
    case 'signals':
      await run('nmr-series');
      await loc('.sn-site select:enabled').waitFor({timeout:16000});
      break;
    case 'estimate':
      await run('ion');
      await p.waitForFunction(()=>document.getElementById('ion-pka')?.value==='3.7',null,{timeout:10000});
      await loc('#ion-ph').fill('3.75');
      break;
    case 'profile':
      await run('hrms');
      await loc('.rx-data tbody tr',1).waitFor();
      for(const [name,v] of [['分辨率','30000'],['最低相对强度','0.01'],['谱形','profile']])
        await panel.getByLabel(await text(name),{exact:true}).selectOption(v);
      await loc('.rx-data tbody tr',1).dblclick();
      await loc('.rx-chart path[data-resolution="30000"]').waitFor();
      break;
    case 'channels':
      await run('book');
      await loc('[data-tab=spectrum]').click();
      await loc('.nb-import input[type=file]').setInputFiles(['simulated-abs.tsv','simulated-em.tsv']
        .map(file=>path.resolve(__dirname,'../examples',file)));
      await loc('.uv-review tbody tr',1).waitFor();
      if(await loc('.uv-review tbody tr',0).locator('select').first().inputValue()!=='abs'||
         await loc('.uv-review tbody tr',1).locator('select').first().inputValue()!=='em')
        throw Error('The two bundled channels must be identified independently');
      break;
    case 'external':
      await run('book');
      await loc('[data-tab=calculations]').click();
      await loc('.qc-lab input[type=file]').setInputFiles({
        name:'water.xyz',mimeType:'text/plain',buffer:Buffer.from('3\nH2O\nO 0 0 0\nH 0.964 0 0\nH -0.24 0.92 0\n')
      });
      await loc('.qc-lab canvas').waitFor();
      await panel.getByLabel(await text('方法'),{exact:true}).selectOption('PBE0');
      await panel.getByLabel(await text('基组'),{exact:true}).selectOption('def2-TZVP');
      break;
    case 'compat':
      await run('保存兼容副本');
      await loc('#compat-fixed').check();
      break;
    default:throw Error(kind);
  }
}
module.exports={samples,exercise};
