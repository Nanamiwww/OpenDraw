const assert=require('node:assert/strict'),path=require('node:path');
const probe=require('./browser-local.cjs');
(async()=>{
  for(const scale of [1,1.25,1.5,2])await probe(async({p,frame})=>{
    await p.evaluate(()=>{
      io.addMolToDoc(a.doc,io.smilesToMol('CC(=O)OCC'));
      a.ui.showSpectra('nmr');
    });
    await p.locator('.rx-data table').waitFor();
    const field=p.locator('.sp-options input'),label=p.locator('.sp-options');
    await field.fill('600');await field.press('Enter');await frame();
    async function check(name){
      await p.locator('.rx-data table').waitFor();
      await frame();
      const pixels=await label.screenshot(process.env.QA_DIR?{path:path.join(process.env.QA_DIR,'frequency-'+scale+'-'+name+'.png')}:{});
      const stats=await label.evaluate(el=>{
        const a=el.getBoundingClientRect(),b=el.querySelector('input').getBoundingClientRect();
        const unit=el.querySelector('.sp-unit')?.getBoundingClientRect();
        return {w:a.width,clip:el.scrollWidth-el.clientWidth,left:b.left-a.left,right:unit?a.right-unit.right:null};
      });
      assert.notEqual(stats.right,null);
      assert(Math.abs(stats.left-stats.right)<1.1,JSON.stringify(stats));assert(stats.clip<1);
      // A centred element can still have its text shifted vertically by a
      // native input. Compare the ink of the digits to the capitals in MHz.
      if(name!=='long'){
        const ink=await p.evaluate(async base64=>{
          const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();
          const canvas=document.createElement('canvas'),w=canvas.width=image.width,h=canvas.height=image.height;
          const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
          const data=ctx.getImageData(0,0,w,h).data,xs=[],ys=[];
          for(let x=0;x<w;x++){
            let seen=false;
            for(let y=0;y<h;y++)if(data[4*(w*y+x)+1]<171){seen=true;ys.push({x,y});}
            if(seen)xs.push(x);
          }
          let split=0;
          for(let i=1;i<xs.length;i++)if(!split||xs[i]-xs[i-1]>xs[split]-xs[split-1])split=i;
          return [true,false].map(side=>{
            const points=ys.filter(p=>(p.x<xs[split])===side).map(p=>p.y);
            return [Math.min(...points),Math.max(...points)];
          });
        },pixels.toString('base64'));
        assert(ink[0].every((y,i)=>Math.abs(y-ink[1][i])<=1),JSON.stringify(ink));
      }
    }
    await check('600');
    await p.locator('[data-nucleus="13C"]').click();await frame();
    assert.equal(await field.inputValue(),'100.6');await check('100_6');
    await field.fill('1234,567');await check('long');
    await field.press('Enter');await frame();
    assert(await p.locator('.rx-data table').isVisible());
    await p.locator('[data-nucleus="1H"]').click();assert.equal(await field.inputValue(),'600');
    const save=p.locator('.rx-dialog .dfoot button').first();
    await field.fill('60');await field.fill('600');await field.press('Enter');await frame();
    assert(await save.isEnabled());
    for(const invalid of ['0x10','1e3','0','2001','']){
      await field.fill(invalid);await field.press('Enter');await frame();
      assert.equal(await field.getAttribute('aria-invalid'),'true');assert(await save.isDisabled());
    }
    // A cleared proton frequency must not silently adopt the carbon field.
    // Check both a direct switch and an intermediate 2D view, with the last
    // accepted carbon entry preserved exactly as typed (decimal comma).
    const nucleus=k=>p.locator('[data-nucleus="'+k+'"]').click();
    const transfer=p.locator('.rx-dialog .dfoot button:not(:last-child)');
    await nucleus('13C');await frame();
    assert.equal(await field.inputValue(),'1234,567');assert(await save.isEnabled());
    await field.fill('100.6');await field.press('Enter');await frame();
    for(const through2D of [false,true]){
      if(through2D)await p.locator('.sp-2d select').selectOption('HSQC');
      await nucleus('1H');await frame();
      assert.equal(await field.inputValue(),'');
      assert.equal(await field.getAttribute('aria-invalid'),'true');
      assert.equal(await p.locator('.rx-data table').count(),0);
      assert(await transfer.evaluateAll(buttons=>buttons.length>=3&&buttons.every(b=>b.disabled)));
      await nucleus('13C');await frame();
      assert.equal(await field.inputValue(),'100.6');
      assert(await save.isEnabled());
    }
    await nucleus('1H');await field.fill('400');await field.press('Enter');await frame();
    assert(await save.isEnabled());
    console.log('Frequency field and isotope state',scale);
  },{scale});
})().catch(e=>{console.error(e);process.exitCode=1;});
