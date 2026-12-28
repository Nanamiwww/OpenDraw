// Rebuild the figures from the normal File > Open and Naming Workbench commands.
// Usage: node tools/site/capture.cjs <empty directory>. Chrome uses a temporary
// profile. browser-local only serves the built-in frontend and denies external URLs.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const probe = require('../browser-local.cjs');
const output = process.argv[2];
if (!output || fs.existsSync(output)) throw new Error('Supply a new output directory.');
fs.mkdirSync(output,{recursive:true});
const examples = [
  ['spiro','naming/showcase',0], ['fluorene','name-links',0],
  ['boron','nbn-series',0], ['metal','rule-21',2], ['cyclic','naming/peptide',1]
];
const fmt = x => +x.toFixed(3);
async function collect(p, w, frame, id, file, index) {
  await w.locator('.nw-row').nth(index).click();
  await w.locator('.nw-figure img').evaluate(img => img.decode());
  await frame();
  const data = await w.evaluate(w => {
    const get = s => w.querySelector(s);
    const svg = decodeURIComponent(get('.nw-figure img').src.split(',').slice(1).join(','));
    const parts = {};
    for (const lang of ['zh','en']) {
      const name = get('.nw-name[lang='+lang+']');
      parts[lang] = [...name.childNodes].map(n => n.nodeType===1 && n.matches('.nw-token') ?
        {text:n.textContent,key:n.dataset.section} : {text:n.textContent});
    }
    const formula = get('.nw-figure').nextElementSibling.nextElementSibling.innerText.split('\n')[0];
    return {svg,parts,formula};
  });
  const {svg,parts} = data;
  assert.match(svg,/<svg /);
  const [x,y,dx,dy] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const layers = [];
  // Collect the exact atom and bond highlights for each name fragment,
  // converting overlay CSS pixels back to the coordinates of the SVG.
  for (const lang of ['zh','en']) {
    let j = 0;
    for (const part of parts[lang]) {
      if (!part.key) continue;
      const target = w.locator('.nw-name[lang='+lang+'] .nw-token').nth(j++);
      const hit = await target.evaluate(n=>{
        const rect = [...n.getClientRects()].sort((a,b)=>b.width-a.width)[0];
        return [rect.x+rect.width/2,rect.y+rect.height/2];
      });
      await p.mouse.move(...hit); await frame();
      const g = await w.locator('.nw-overlay').evaluate(el=>({
        w:el.viewBox.baseVal.width,h:el.viewBox.baseVal.height,
        atoms:[...el.querySelectorAll('.nw-highlight circle')].map(c=>[c.cx.baseVal.value,c.cy.baseVal.value]),
        bonds:[...el.querySelectorAll('.nw-highlight line')].map(b=>[b.x1.baseVal.value,b.y1.baseVal.value,b.x2.baseVal.value,b.y2.baseVal.value])
      }));
      assert(g.w>0 && g.h>0 && g.atoms.length>0 && await target.evaluate(n=>n.classList.contains('is-identified')),id+' '+part.text);
      const k = Math.min(g.w/dx,g.h/dy);
      const pos = (u,v) => [fmt((u-(g.w-k*dx)/2)/k+x),fmt((v-(g.h-k*dy)/2)/k+y)];
      const layer={atoms:g.atoms.map(a=>pos(...a)),bonds:g.bonds.map(([a,b,c,d])=>[...pos(a,b),...pos(c,d)])};
      let i = layers.findIndex(l=>JSON.stringify(l)===JSON.stringify(layer));
      if(i<0)i=layers.push(layer)-1;
      part.layer=i;
    }
  }
  assert(layers.length);
  console.log(id,parts.zh.map(p=>p.text).join(''),data.formula?.slice(0,60),layers.map(l=>l.atoms.length).join(','));
  const source = 'examples/'+file+'.chemdoc';
  return {id,source,index,formula:data.formula,sha256:createHash('sha256').update(fs.readFileSync(source)).digest('hex'),
    view:[x,y,dx,dy],ink:svg.slice(svg.indexOf('</title>')+8,svg.lastIndexOf('</svg>')),parts,layers};
}
async function capture(locale) {
  const list=[];
  await probe(async({p,frame})=>{
    p.setDefaultTimeout(22000);
    const press=async key=>{await p.keyboard.press(key);await frame();};
    async function open(file){
      const epoch=await p.evaluate(()=>a.docEpoch);
      const pick=p.waitForEvent('filechooser');
      await press('Control+o');
      await (await pick).setFiles(path.resolve('examples/'+file+'.chemdoc'));
      await probe.until(p,x=>a.docEpoch!==x && a.doc.atoms.size>0 && !a.ui.modal,epoch,18000);
      await p.mouse.move(1,1);await press('Control+0');await frame();
      assert.equal(await p.evaluate(()=>document.documentElement.lang),locale);
    }
    const image=(target,name)=>target.screenshot({path:path.join(output,name+'-'+locale+'.png'),animations:'disabled'});
    for(const [id,file,index] of examples){
      if(locale!=='zh-CN' && id!=='spiro')continue;
      await open(file);
      await press('Control+k');
      const w=p.locator('.nw-dialog');
      await w.locator('.nw-list[aria-busy=false]').waitFor({timeout:45000});
      await frame();
      if(locale==='zh-CN')list.push(await collect(p,w,frame,id,file,index));
      if(id==='spiro'){
        await p.mouse.move(0,0);await frame();
        const active = w.locator('.nw-name[lang='+(locale==='zh-CN'?'zh':'en')+'] .nw-token');
        for(const [i,n] of [5,1,2,3].entries()){
          const xy=await active.nth(n).evaluate(e=>{
            const r=[...e.getClientRects()].sort((a,b)=>b.width-a.width)[0];
            return [r.x+r.width/2,r.y+r.height/2];
          });
          await p.mouse.move(...xy);await frame();
          assert(await active.nth(n).evaluate(el=>el.classList.contains('is-identified')));
          await image(w,'map-'+i);
          const body = await w.locator('.nw-detail').boundingBox();
          const last = await w.locator('.nw-name[lang=en]').boundingBox();
          const clip={x:Math.floor(body.x-2),y:Math.floor(body.y-2),width:Math.ceil(body.width+4),height:Math.ceil(last.y+last.height-body.y+14)};
          await p.screenshot({path:path.join(output,'panel-'+i+'-'+locale+'.png'),clip,animations:'disabled'});
        }
        await w.locator('.nw-locants').click();await frame();await p.mouse.move(0,0);await frame();
        await image(w,'workbench');
      }
      await press('Escape'); await press('Control+w');
    }
    for(const file of ['figure-text','rule-22']){
      await open(file); await image(p,'editor-'+file); await press('Control+w');
    }
  },{width:1440,height:900,scale:1.5,locale});
  if(list.length)fs.writeFileSync(path.join(output,'structures.json'),JSON.stringify(list,null,2)+'\n');
}
(async()=>{for(const lang of ['zh-CN','en'])await capture(lang);})().catch(e=>{console.error(e);process.exitCode=1;});
