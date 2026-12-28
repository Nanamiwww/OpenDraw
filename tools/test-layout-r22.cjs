const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {setup}=require('./advanced-workflows.cjs');
const out=process.env.QA_DIR;
require('./browser-local.cjs')(async({p,frame})=>{
  const all=await p.evaluate(async()=>{
    window.lang=await import('./js/i18n.js');
    return Object.keys(lang.languages);
  });
  const failed=[],sizes=[[1280,820],[962,680],[808,620],[605,620]];
  const kinds=process.argv.slice(2);
  if(!kinds.length)kinds.push('plan','repeat','enumerate','orbital','locants','lookup','guides','readback','spin','desk','derivatives','figures','catalog',...Object.keys(require('./research-samples.cjs').samples));
  let tested=0;
  for(const code of all){
    await p.evaluate(async code=>{await lang.useLanguage(code,false);},code);
    for(const kind of kinds){
      await p.setViewportSize({width:1280,height:820});
      try{await setup(p,kind);}catch(e){throw Error(code+' '+kind+': '+e.stack);}
      const viewports=kind==='orbital'?[...sizes,[960,680],[1051,680],[1366,768],[1280,680],[1060,720],[1280,741],[1112,768],[1280,800],[1280,845]]:sizes;
      for(const [width,height] of viewports){
        await p.setViewportSize({width,height});await frame();
        const issues=await p.evaluate(()=>{
          const d=document.querySelector('.dialog');
          const root=d.getBoundingClientRect();
          const issues=[];
          if(root.width>innerWidth+1||root.height>innerHeight+1)issues.push('dialog size');
          for(const el of d.querySelectorAll('.dbody,.dfoot,.fine-edit,.workspace-edit,.ws-fields,.ws-line,.panel-settings,.qc-lab,.uv-review,.axis-codes,.rl-tools,.rl-grid,.rl-side,.rl-form,.desk-content,.desk-tools,.desk-tabs,.desk-preview,.desk-inputs,.desk-sheets,.plan-params,.plan-tabs,.plan-panel,.enum-bar,.enum-run,.enum-message,.enum-summary,.sru-editor,.sru-controls,.mo-controls,.orbital-pane,.mo-heading,.mo-summary,.manual-guide-editor,.lookup-preview,.nw-toolbar,button,label,.sp-options,.sp-reading,.sp-tools')){
            if(!el.getClientRects().length||!el.clientWidth||getComputedStyle(el).visibility==='hidden')continue;
            const dx=el.scrollWidth-el.clientWidth,dy=el.scrollHeight-el.clientHeight;
            if((dx>2||el.matches('button')&&dy>2)&&!el.matches('.nw-row,.enum-sort,.nw-sort,.sp-sort,.sp-title,.sp-choose,.sp-tools')){
              issues.push([el.tagName,el.className,dx,dy,el.textContent.trim().slice(0,34)]);
            }
          }
          for(const group of d.querySelectorAll('.mo-save,.enum-exports,.enum-check')){
            const active=[...group.children].filter(e=>e.getClientRects().length);
            if(active.length>1){
              const top=active.map(e=>e.getBoundingClientRect().top);
              if(Math.max(...top)-Math.min(...top)>7)issues.push(['split',group.className,top]);
            }
          }
          if(innerWidth>=960&&d.querySelector('.mo-result:not([hidden])')){
            const row=d.querySelector('.mo-primary-controls');
            if(row){
              const visible=Array.from(row.querySelectorAll(':scope > button')).filter(b=>b.getClientRects().length);
              if(visible.length>1&&Math.abs(visible[0].offsetTop-visible.at(-1).offsetTop)>5)issues.push(['primary row split']);
            }
            const scroll=d.querySelector('.dbody');
            if(scroll.scrollHeight-scroll.clientHeight>2)issues.push(['orbitals height',scroll.scrollHeight,scroll.clientHeight]);
          }
          return issues;
        });
        tested++;
        if(issues.length)failed.push([code,kind,width,issues]);
        if(out&&((['zh-CN','de'].includes(code)&&[962,1280].includes(width))||issues.length&&failed.length<=16)){
          await p.locator('.dialog').screenshot({path:path.join(out,'wide-'+code+'-'+kind+'-'+width+'.png'),scale:'css'});
        }
      }
      await p.evaluate(()=>a.ui.closeModal());
    }
    console.log(code,tested,failed.length);
    if(out)fs.writeFileSync(path.join(out,'layout-r22.json'),JSON.stringify(failed));
  }
  assert.equal(failed.length,0,JSON.stringify(failed.slice(0,3)));
  console.log(tested,'dialog layouts verified across',all.length,'languages');
},{width:1280,height:820,scale:1,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
