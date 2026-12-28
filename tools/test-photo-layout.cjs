const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  const all=await p.evaluate(async()=>{
    window.lang=await import('./js/i18n.js');
    io.addMolToDoc(a.doc,io.smilesToMol('CC(=O)OCC'));a.editor.fit();a.ui.refresh();
    return Object.keys(lang.languages);
  });
  const errors=[];
  for(const code of all){
    await p.evaluate(async code=>{
      await lang.useLanguage(code,false);
      a.ui.menuActions().find(it=>it.search?.includes?.('TCSPC')).run();
      document.querySelector('[data-tab="optical"]').click();
    },code);
    for(const method of ['em','qy','sv','decay']){
      await p.locator('.op-method').selectOption(method);
      await p.locator('.op-run .linkbtn').click();
      await p.locator('.op-chart svg').waitFor();
      for(const width of [1000,806,605]){
        await p.setViewportSize({width,height:720});await frame();
        const issue=await p.evaluate(()=>{
          const b=document.querySelector('.notebook');
          const elems=[b,b.parentElement,...b.querySelectorAll('.op-fields,.op-results,.op-method,.op-pair,.op-check,.op-input>div,.op-stats,.nb-field,.op-actions,.op-run,.op-flags,.op-table,.op-example,button,.op-placeholder')];
          const tooWide=elems.filter(e=>e.scrollWidth>e.clientWidth+2);
          const flags=tooWide.map(e=>[e.className,e.scrollWidth,e.clientWidth,e.textContent.slice(0,22)]);
          const area=b.closest('.dbody');
          if(innerWidth>=800&&area.scrollHeight>area.clientHeight+2)
            flags.push(['vertical',area.scrollHeight,area.clientHeight,area.scrollTop]);
          return flags;
        });
        if(issue.length)errors.push({code,method,width,issue});
        if(process.env.QA_DIR&&width===806&&['ru','de','fr'].includes(code)&&['qy','decay'].includes(method))
          await p.locator('.dialog:has(.notebook)').screenshot({path:path.join(process.env.QA_DIR,'op-'+code+'-'+method+'.png'),scale:'css'});
      }
    }
    await p.evaluate(()=>a.ui.closeModal());
  }
  if(errors.length){
    if(process.env.QA_DIR)require('node:fs').writeFileSync(path.join(process.env.QA_DIR,'photo-overflow.json'),JSON.stringify(errors));
    assert.fail(JSON.stringify([errors.length,errors.slice(0,3)]));
  }
  console.log('Ten languages, 3 widths, 4 analyses: no horizontal clipping and desktop actions visible');
},{width:1000,height:720}).catch(e=>{console.error(e);process.exitCode=1;});
