// Exercise real labels: translated text widths vary even with identical inputs.
const assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const languages=await p.evaluate(async()=>{
    io.addMolToDoc(a.doc,io.smilesToMol('CCOC(C)=O'));
    const {languages}=await import('./js/i18n.js');
    return Object.keys(languages);
  });
  const widths=[960,1014,1056,1073,1100,1148,1280,1600];
  let samples=0,wordGaps=0;
  for(const code of languages){
    await p.evaluate(async code=>{await (await import('./js/i18n.js')).useLanguage(code,false);},code);
    for(const kind of ['nmr','hrms']){
      await p.evaluate(k=>{a.ui.showSpectra(k);},kind);
      await p.locator('.rx-data table').waitFor();
      for(const width of widths){
        await p.setViewportSize({width,height:800});
        await frame();
        const sample=await p.evaluate(()=>{
          const bar=document.querySelector('.sp-head'),ctx=document.createElement('canvas').getContext('2d');
          const measure=(el,text)=>{
            const s=getComputedStyle(el);
            ctx.font=[s.fontStyle,s.fontWeight,s.fontSize,s.fontFamily].join(' ');
            return ctx.measureText(text);
          };
          const result=[];
          for(const box of bar.querySelectorAll('.sp-pick')){
            const control=box.querySelector('select');
            if(!control.clientWidth||control.disabled)continue;
            const before=control.getBoundingClientRect();
            control.focus({preventScroll:true});
            const r=control.getBoundingClientRect(),css=getComputedStyle(control);
            const arrow=box.querySelector('svg').getBoundingClientRect();
            const text=control.selectedOptions[0].textContent.replace(/\s+/g,' ');
            const entry={text,focused:document.activeElement===control,
              shift:Math.abs(before.x-r.x)+Math.abs(before.y-r.y),
              stroke:parseFloat(css.outlineWidth),outer:parseFloat(css.outlineOffset)+parseFloat(css.outlineWidth),
              arrowGap:arrow.left-r.left-parseFloat(css.paddingLeft)-measure(control,text).width};
            const label=box.closest('label'),node=label?.firstChild;
            if(node&&node!==box){
              const range=document.createRange();
              range.selectNodeContents(node);
              const word=range.getBoundingClientRect();
              if(word.width>0){
                entry.gap=r.left-word.right;
                entry.clearance=r.left-word.left-measure(label,node.textContent).actualBoundingBoxRight;
              }
            }
            result.push(entry);
          }
          return {result,overflow:bar.scrollWidth-bar.clientWidth};
        });
        const at=code+' '+kind+' '+width;
        assert(sample.result.length>=2,at);
        assert(sample.overflow<=1,at+' clipped toolbar');
        for(const e of sample.result){
          const msg=at+' '+JSON.stringify(e);
          assert(e.focused&&e.stroke>=2&&e.outer<=0&&e.shift<=.5,msg);
          assert(e.arrowGap>=1,msg);
          if(e.gap!=null){wordGaps++;assert(e.gap>=7.5&&e.clearance>=4,msg);}
        }
        samples++;
      }
      if(kind==='nmr'){
        const solvent=p.locator('.sp-medium select').first();
        await solvent.selectOption('DMSO-d6');
        await p.emulateMedia({forcedColors:'active'});await frame();
        await solvent.focus();
        assert(await solvent.evaluate(el=>{
          const s=getComputedStyle(el);
          return el===document.activeElement&&s.outlineStyle!=='none'&&parseFloat(s.outlineOffset)<=-2;
        }),code+' forced colors');
        await p.emulateMedia({forcedColors:'none'});
      }
      await p.locator('.rx-dialog .dfoot button').last().click();await frame();
    }
  }
  assert(wordGaps>=languages.length*2);
  console.log(samples,'localized NMR and mass toolbar layouts,',wordGaps,'label gaps, focus and forced colors OK');
},{width:1280,height:800,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1;});
