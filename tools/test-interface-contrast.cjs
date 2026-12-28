// Measure the foreground and the first opaque ancestor after the full app cascade.
// Sample real menus and dialogs. The warning variants exercise stacked note styles.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const dialog=p.locator('.dialog'),rows=[],proof=process.env.OD_CONTRAST_PROOF;
  const screenshot=async name=>{if(proof)await dialog.screenshot({path:path.join(proof,name+'.png'),scale:'css'});};
  const inspect=async (loc,id,warn=false)=>{
    const item=loc.first();await item.waitFor();
    const sample=await item.evaluate(el=>{
      const rgb=color=>color.match(/[\d.]+/g).map(Number);
      const luminance=rgb=>rgb.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
        .reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
      // Scientific drawings have explicit ink. The SVG's inherited text
      // color can pass even when the rendered black bonds are invisible.
      const color=el instanceof SVGLineElement?getComputedStyle(el).stroke:getComputedStyle(el).color;
      let bg;
      for(let n=el;n;n=n.parentElement){
        const layer=getComputedStyle(n).backgroundColor;
        if(rgb(layer)[3]===0)continue;
        if(rgb(layer).length!==3)throw Error('Check translucent layer '+layer);
        bg=layer;break;
      }
      const [a,b]=[color,bg].map(x=>luminance(rgb(x))).sort((a,b)=>a-b);
      const ref=document.createElement('span');ref.style.color='var(--warn)';el.append(ref);
      const warning=getComputedStyle(ref).color;ref.remove();
      return {theme:document.documentElement.dataset.theme||'light',color,bg,ratio:+((b+.05)/(a+.05)).toFixed(3),warning};
    });
    rows.push({id,...sample,warn});
  };
  const both=async fn=>{
    for(const theme of ['light','dark']){
      await p.evaluate(theme=>{document.documentElement.dataset.theme=theme;},theme);await frame();await fn(theme);
    }
  };
  const load=async name=>{
    const text=fs.readFileSync('examples/'+name+'.chemdoc','utf8');
    assert(await p.evaluate(({name,text})=>a.loadFileData({Name:name+'.chemdoc',Text:text}),{name,text}));
    await frame();
  };
  const open=async name=>{if(proof)console.log(name);await p.evaluate(s=>{a.ui.menuActions().find(x=>x.label===s).run();},name);await dialog.waitFor();await frame();};
  const close=async()=>{await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});};
  await p.evaluate(()=>{a.ui.showBiochemicalResult({common:{zh:'测试俗名',en:'Common name'},zh:'测试',en:'Test'});});
  await both(async()=>{
    await inspect(dialog.locator('.nw-common strong'),'common-name');
    await inspect(dialog.locator('.nw-common span'),'common-name-en');
  });
  await p.evaluate(()=>{
    const root=document.querySelector('.bio-result');
    for(const cls of ['plain','note','hint','qc-state','qc-conflicts']){
      const block=document.createElement('div');block.className=cls;
      const note=document.createElement('span');note.className='warntext'+(['note','hint'].includes(cls)?' '+cls:'');
      note.textContent='!';block.append(note);root.append(block);
    }
  });
  await both(async()=>{
    for(const cls of ['plain','note','hint','qc-state','qc-conflicts'])await inspect(dialog.locator('.bio-result > .'+cls+' > .warntext'),'warning-'+cls,true);
  });
  await close();
  await open('按名称查找结构…');
  await both(async()=>{const l=dialog.locator('.lookup-example').first();await l.hover();await inspect(l,'lookup-hover');await inspect(dialog.locator('.lookup-samples span'),'lookup-note');});
  await close();
  await load('allocation');
  await open('本机反应库…');
  await dialog.locator('.reaction-library:not([inert])').waitFor();
  await dialog.getByRole('button',{name:'加入画布反应',exact:true}).click();
  const hit=dialog.locator('.rl-card');await hit.nth(2).waitFor({timeout:12000}).catch(async e=>{console.log((await dialog.innerText()).slice(0,480));throw e;});
  await both(async theme=>{
    const selected=dialog.locator('.rl-card[aria-pressed=true]'),other=dialog.locator('.rl-card:not([aria-pressed=true])').first();
    await other.hover();await inspect(other,'library-hover');await inspect(selected,'library-selected');
    if(await selected.locator('small').first().isVisible())await inspect(selected.locator('small'),'library-details');
    await inspect(dialog.locator('.rl-preview svg line[stroke]'),'reaction-preview');
    await screenshot('reaction-'+theme);
  });
  await dialog.getByRole('button',{name:'取消本批加入',exact:true}).click();await close();
  await load('ndi-series');await open('系列工作台…');
  await dialog.locator('.desk-overview .desk-mol').first().waitFor();
  await both(async theme=>{
    const tab=dialog.locator('[data-tab=properties]');await tab.hover();await inspect(tab,'tab-hover');
    await inspect(dialog.locator('.desk-tab[aria-pressed=true]'),'tab-selected');
    const row=dialog.locator('.desk-table tbody tr').first();await row.hover();await inspect(row.locator('td').nth(1),'series-row');
    await inspect(dialog.locator('.desk-table th').nth(1),'series-column');await screenshot('series-'+theme);
  });
  await dialog.getByRole('button',{name:'衍生',exact:true}).nth(1).click();
  await both(async()=>await inspect(dialog.locator('.desk-preview p'),'series-preview'));
  await dialog.locator('[data-tab=overview]').click();
  await dialog.getByRole('button',{name:'关闭',exact:true}).click();
  const discard=dialog.getByRole('button',{name:'放弃修改并关闭',exact:true});
  if(await discard.isVisible())await discard.click();await dialog.waitFor({state:'hidden'});
  const dir=process.env.OPENDRAW_TEST_ORBITALS;
  if(dir){
    const fixture=JSON.parse(fs.readFileSync(path.join(dir,'ndi.json')));
    await p.evaluate(({model,result})=>{
      const d=new D();io.addMolToDoc(d,io.smilesToMol(model.smiles));a.replaceDoc(d);a.editor.fit();
      window.go={main:{App:{HasOrbitalRuntime:async()=>true,GenerateConformers:async()=>JSON.stringify(model),
        CalculateOrbitals:async()=>JSON.stringify(result)}}};
    },fixture);
    await open('分子轨道…');await dialog.locator('.mo-primary-controls .primary').click();
    await p.waitForFunction(()=>document.querySelector('.mo-result:not([hidden])')&&!document.querySelector('.mo-panel.pending'));
    await both(async theme=>{
      await inspect(dialog.locator('.mo-heading strong'),'orbital-energy');
      await inspect(dialog.locator('.mo-grid-info'),'orbital-grid');await screenshot('orbitals-'+theme);
      await dialog.locator('.mo-grid-info').first().evaluate(l=>l.classList.add('edge'));
      await inspect(dialog.locator('.mo-grid-info.edge'),'orbital-boundary',true);
      await dialog.locator('.mo-grid-info').first().evaluate(l=>l.classList.remove('edge'));
    });
    await close();
  }
  // The symbol palette uses a separate screen color. Check all 118 actual
  // buttons against both their normal fill and the shared selected/hover fill.
  const symbols=[];
  await load('aspirin');
  const original=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  await p.evaluate(()=>a.ui.showPeriodicTable());await dialog.locator('.ptable').waitFor();
  await both(async theme=>{
    const output=await p.evaluate(()=>{
      const root=document.documentElement;
      const paint=(el,selected=false)=>{
        const rgb=c=>c.match(/[\d.]+/g).slice(0,3).map(Number);
        const lum=rgb=>rgb.map(c=>c/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
          .reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
        const fg=getComputedStyle(el).color;
        let bg=selected?refColor:null;
        for(let v=el;v&&!bg;v=v.parentElement){
          const fill=getComputedStyle(v).backgroundColor;
          if(fill.startsWith('rgb('))bg=fill;
        }
        const [lo,hi]=[lum(rgb(fg)),lum(rgb(bg))].sort((a,b)=>a-b);
        return {name:el.textContent.trim(),fg,bg,ratio:+((hi+.05)/(lo+.05)).toFixed(3)};
      };
      const swatch=document.createElement('div');
      swatch.style.backgroundColor='var(--accent-wash)';root.append(swatch);
      const refColor=getComputedStyle(swatch).backgroundColor;swatch.remove();
      const table=[...document.querySelectorAll('.ptable button')];
      const tools=[...document.querySelectorAll('.tool.el')].filter(v=>v.getClientRects().length);
      const ok=document.querySelector('.sb-cell .fit-ok');
      return {table:table.map(el=>paint(el)),selected:table.map(el=>paint(el,true)),
        tools:tools.flatMap(el=>[paint(el),paint(el,true)]),status:paint(ok)};
    });
    assert.equal(output.table.length,118);
    assert.equal(new Set(output.table.map(x=>x.name)).size,118);
    for(const symbol of ['S','F','Cl'])assert(output.tools.some(v=>v.name===symbol),symbol);
    const all=[...output.table,...output.selected,...output.tools,output.status];
    assert.deepEqual(all.filter(v=>v.ratio<4.5),[],theme);
    symbols.push({theme,...output});
  });
  await close();assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),original);
  if(proof)fs.writeFileSync(path.join(proof,'palette-contrast.json'),JSON.stringify(symbols,null,2)+'\n');
  console.log('Periodic table and toolbar labels in light and dark themes passed.');
  if(proof)fs.writeFileSync(path.join(proof,'contrast.json'),JSON.stringify(rows,null,2)+'\n');
  const problems=rows.filter(x=>x.ratio<4.5||x.warn&&x.warning!==x.color);
  assert.deepEqual(problems.map(r=>[r.theme,r.id,r.ratio,r.color,r.bg]),[]);
  console.log('Text and reaction preview contrast',rows.length,'min',Math.min(...rows.map(r=>r.ratio)),'orbital samples',!!dir);
},{secure:true});
