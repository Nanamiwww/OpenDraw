// Local browser checks of the chemistry labels. No native bridge or external requests.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dist = path.resolve(__dirname, '../frontend/dist');

(async () => {
  const { GROUPS, KEYWORDS } = await import('./templates_def.mjs');
  const { TEMPLATE_GROUPS } = await import('../frontend/dist/js/templates.js');
  assert.deepEqual(TEMPLATE_GROUPS.map(g => g.items.length), [14, 10, 26, 17, 25, 8]);
  assert.deepEqual(TEMPLATE_GROUPS.map(g => [g.id, g.name, g.items.map(t => [t.name,t.smiles,t.kw])]),
    GROUPS.map(g => [g.id, g.name, g.items.map(([name,smi]) => [name,smi,KEYWORDS[name].split('|')])]));
  const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
  try {
    const ctx = await browser.newContext({viewport:{width:820,height:640},locale:'zh-CN'});
    const origin = 'http://opendraw.test';
    await ctx.route('**/*', async route => {
      const u = new URL(route.request().url());
      const file = path.resolve(dist, '.' + (u.pathname === '/' ? '/index.html' : u.pathname));
      if (u.origin !== origin || !file.startsWith(dist + path.sep)) return route.abort();
      const types = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.wasm':'application/wasm','.svg':'image/svg+xml'};
      try { await route.fulfill({body:await fs.readFile(file),contentType:types[path.extname(file)] || 'application/octet-stream'}); }
      catch { await route.abort(); }
    });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.addInitScript(() => localStorage.setItem('ss.settings', JSON.stringify({
      inspectorWidth:240, tplRecent:['b:联苯'], tplFav:['b:联苯'], tplTab:'fused'
    })));
    await page.goto(origin);
    await page.waitForFunction(() => window.__app?.tabs?.items);
    await page.evaluate(async () => {
      await (await import('./js/rdkit.js')).loadRDKit();
      await document.fonts.ready;
    });
    await page.locator('#palette [data-action=templates]').click();
    const cards = page.locator('.tp-grid .tp-pick').filter({hasText:'联苯'});
    assert.equal(await cards.count(), 0);
    for (const name of ['其他','收藏','最近']) {
      await page.getByRole('tab',{name,exact:true}).click();
      assert.equal(await cards.count(), 1);
    }
    await page.locator('.tp-search').fill('biphenyl');
    await cards.click();
    assert.equal(await page.evaluate(() => __app.editor.tool.tpl.name), '联苯');

    const load = (iso=0, separate=false) => page.evaluate(async ([iso,separate]) => {
      const { Doc } = await import('./js/model.js'), d = new Doc(), a = __app;
      const c = d.addAtom(0,0,{iso}), o = d.addAtom(14.4,0,{el:'O'});
      d.addBond(c.id,o.id);
      if (separate) d.addAtom(60,0,{el:'O'});
      a.replaceDoc(d); a.editor.setTool({kind:'select'}); a.editor.selectAll(); a.ui.refresh();
    }, [iso,separate]);
    const tab = name => page.getByRole('tab',{name,exact:true}).click();
    await load();
    await tab('化学信息');
    const inspector = page.locator('#inspector'), masses = page.locator('.kv.composition');
    assert.equal(await inspector.locator('.ins-mw sub').innerText(),'r');
    assert.doesNotMatch(await inspector.locator('.ins-mw').innerText(),/Da/);
    assert.match(await masses.innerText(), /32\.0262 Da/);
    assert.equal(await masses.locator('[title="32.026215 Da"]').count(),1);
    await page.keyboard.press('Control+k');
    await page.locator('.nw-meta').getByText(/精确质量 32\.0262 Da/).waitFor();
    assert.match(await page.locator('.nw-meta').getByText(/精确质量 32\.0262 Da/).getAttribute('title'),/32\.026215 Da/);
    await page.keyboard.press('Escape');
    await load(13);
    assert.match(await inspector.innerText(), /质量计算已计入 13C/);
    await load(500);
    assert.match(await inspector.innerText(), /未收录 500C/);
    assert.doesNotMatch(await masses.innerText(),/Da|NaN/);
    await load(0,true);
    assert.equal(await masses.count(),0);
    assert.equal(await page.locator('.fraglist').count(),0);
    await inspector.getByText('分子性质对比…',{exact:true}).waitFor();
    await inspector.getByText('按比例计算…',{exact:true}).click();
    await page.locator('.unit-dialog input').last().fill('2');
    assert.match(await page.locator('.unit-result').innerText(),/CH₈O₃/);
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{__app.editor.clearSelection();__app.ui.refresh();});
    await inspector.getByText('选中一个结构查看化学信息。').waitFor();
    assert.doesNotMatch(await inspector.innerText(),/SMILES|相对分子质量|元素分析|更多化学信息/);
    assert.ok(await inspector.evaluate(el => el.scrollWidth <= el.clientWidth));

    await load();
    await tab('数据');
    await inspector.getByRole('button',{name:'添加字段'}).click();
    await inspector.locator('.combo-arrow').click();
    const coord = page.locator('.field-names .mi').filter({hasText:'OPENDRAW_COORD_GEOMETRY'});
    await coord.scrollIntoViewIfNeeded();
    assert.ok(await coord.evaluate(el => el.getBoundingClientRect().right <= innerWidth && el.scrollWidth <= el.clientWidth));
    await coord.click();
    const hint = inspector.locator('#coord-hint-0');
    assert.match(await hint.innerText(),/delta（Δ）和 lambda（Λ）.*三个相同的双齿配体/);
    await inspector.locator('.dkeyrow input').fill('Notes');
    assert.equal(await hint.isVisible(), false);
    await inspector.getByRole('button',{name:'完成',exact:true}).click();
    await tab('编辑');
    await page.evaluate(() => {
      const ed = __app.editor;
      ed.clearSelection(false); ed.sel.atoms.add(__app.doc.atoms.keys().next().value); ed.selectionChanged();
    });
    await inspector.locator('summary').filter({hasText:'更多原子属性'}).click();
    const radical = inspector.getByRole('combobox',{name:'自由基'});
    for (const n of [1,2,0]) {
      await radical.selectOption(String(n));
      assert.equal(await page.evaluate(() => __app.doc.atoms.values().next().value.rad),n);
      if (n) assert.equal(await radical.locator('option:checked').innerText(),n+' 个未成对电子');
      if (n===2) assert.match(await inspector.innerText(),/同一原子上的 2 个点表示三重态，不表示孤对电子或单重态/);
      const rad = await page.evaluate(async () => {
        const { makeMol } = await import('./js/exporter.js');
        return makeMol(__app.doc,null,{version:'V3000'}).match(/RAD=(\d)/)?.[1];
      });
      assert.equal(rad,n ? String(n+1) : undefined);
      assert.ok(await inspector.evaluate(el => el.scrollWidth <= el.clientWidth));
    }
    // Compare each preview to actual SDF data read back from memory. The
    // source record survives a split, but its title and identity tags do not.
    const sdf = options => page.evaluate(async ({name='Salt-01',props=[['Batch','B1']],by='fragment',partial=false,stale=false}) => {
      const { Doc } = await import('./js/model.js');
      const { exportScope,makeSdf } = await import('./js/exporter.js');
      const { parseChemText } = await import('./js/io.js');
      const a = __app, d = new Doc(), rec = d.addRecord(name,props);
      const na = d.addAtom(0,0,{el:'Na',charge:1,rec:rec.id});
      d.addAtom(28,0,{el:'Cl',charge:-1,rec:rec.id});
      if (stale) {
        const { makeSrc } = await import('./js/identity.js');
        rec.src = makeSrc(d,d.atoms.keys(),{nameAuto:true,fields:['CAS'],props});
        na.el = 'K'; d.touch();
      }
      a.replaceDoc(d);
      if (partial) { a.editor.sel.atoms.add(na.id); a.editor.selectionChanged(); }
      a.settings.lastExport = 'sdf'; a.settings.sdfBy = 'record'; a.ui.showExport();
      const modal = document.querySelector('.xdlg'), mode = modal.querySelector('option[value=fragment]').closest('select');
      mode.value = by; mode.dispatchEvent(new Event('change'));
      const result = { size:modal.querySelector('.xsize').textContent, info:modal.querySelector('.hint').textContent };
      try {
        const raw = makeSdf(d,exportScope(a,partial),{by});
        result.out = parseChemText(raw).mols.map(m=>[m.name,m.props]);
      } catch (error) { result.error = error.message; }
      a.ui.closeModal();
      return result;
    },options);
    const batch = [['Batch','B1']];
    const split = await sdf({});
    assert.equal(split.size,'输入 1 条记录 → 输出 2 条，0 条有记录名，2 条有数据字段');
    assert.match(split.info,/原记录名不写入。写入字段 Batch/);
    assert.deepEqual(split.out,[['',batch],['',batch]]);
    const whole = await sdf({by:'record'});
    assert.match(whole.size,/输出 1 条，1 条有记录名，1 条有数据字段/);
    assert.deepEqual(whole.out,[['Salt-01',batch]]);
    const noData = await sdf({props:[['CAS','test']]});
    assert.match(noData.size,/0 条有记录名，0 条有数据字段/);
    assert.deepEqual(noData.out,[['',[]],['',[]]]);
    for (const options of [{partial:true},{stale:true}]) {
      const filtered = await sdf({...options,by:'record',props:[...batch,['CAS','test']]});
      assert.match(filtered.size,/输出 1 条，0 条有记录名，1 条有数据字段/);
      assert.match(filtered.info,/省略字段 CAS/);
      assert.deepEqual(filtered.out,[['',batch]]);
    }
    const longField = await sdf({name:'試料 α',props:[['備考'.repeat(44),'塩']]});
    assert.match(longField.info,/共 1 种/);
    assert.equal(longField.out[0][1][0][1],'塩');
    const protectedSplit = await sdf({props:[['OPENDRAW_SPIN_MULTIPLICITY','1']]});
    assert.match(protectedSplit.size,/无法导出/);
    assert.match(protectedSplit.error,/完整记录/);
    assert.equal(protectedSplit.info,protectedSplit.error);
    // Use the actual export dialog and writers, without opening a save picker.
    const versions = await page.evaluate(async () => {
      const { Doc } = await import('./js/model.js');
      const { exportScope,makeSdf,makeMol } = await import('./js/exporter.js');
      const a = __app, results = [];
      for (const fixture of ['pt-declared','second-record','large','coordinate','salt']) {
        const d = new Doc();
        if (fixture === 'second-record' || fixture === 'salt') d.addAtom(-50,0,{el:'C'});
        if (fixture.startsWith('pt') || fixture === 'second-record') {
          const rec = d.addRecord('Pt', fixture === 'pt-declared' ? [['OPENDRAW_COORD_GEOMETRY','square-cis']] : []);
          const pt = d.addAtom(0,0,{el:'Pt',charge:2,rec:rec.id});
          for (const [x,y,el] of [[24,0,'Cl'],[0,24,'Cl'],[-24,0,'N'],[0,-24,'N']]) {
            const atom = d.addAtom(x,y,{el,charge:el==='Cl'?-1:0,rec:rec.id});
            d.addBond(atom.id,pt.id,{order:9});
          }
        } else if (fixture === 'large') {
          const rec = d.addRecord('Large');
          for(let i=0;i<1000;i++) d.addAtom(i%50*14,Math.floor(i/50)*14,{rec:rec.id});
        } else if (fixture === 'coordinate') {
          const c1 = d.addAtom(0,0), c2 = d.addAtom(10000000,0);
          d.addBond(c1.id,c2.id);
        }
        a.replaceDoc(d);
        a.settings.lastExport='sdf'; a.settings.sdfBy='record'; a.ui.showExport();
        const dlg=document.querySelector('.xdlg'), submit=dlg.closest('.dialog')._primary;
        const choose=value=>{
          const sel=dlg.querySelector('option[value="'+value+'"]').closest('select');
          sel.value=value; if(sel.value!==value)throw Error('format selection failed: '+value);
          sel.dispatchEvent(new Event('change'));
        };
        for(const kind of ['sdf','mol']) {
          choose(kind);
          for(const version of ['V2000','auto','V3000']) {
            choose(version);
            let error='', text='';
            try {text=(kind==='sdf'?makeSdf:makeMol)(d,exportScope(a,false),{version});}
            catch(e){error=e.message;}
            const msg=dlg.textContent;
            results.push({fixture,kind,version,error,disabled:submit.disabled,
              matched:error ? msg.includes(error)&&!msg.includes('→ 输出') : !!text&&!msg.includes('无法导出')});
          }
        }
        choose('png');
        if(submit.disabled)throw Error('invalid state persisted across formats');
        a.ui.closeModal();
      }
      return results;
    });
    for (const v of versions) {
      assert.equal(v.disabled,!!v.error,JSON.stringify(v));
      assert(v.matched,JSON.stringify(v));
      if (v.fixture==='pt-declared' && v.kind==='mol') assert(v.disabled);
      else if(v.fixture!=='salt' && v.version==='V2000') assert.match(v.error,/V3000/);
      else assert.equal(v.error,'',JSON.stringify(v));
    }
    console.log('MOL/SDF version checks',versions.length);
    // The inspector replaces the pending row after Enter. Do not wait for
    // the replacement before typing the first character of the value.
    await load();
    await tab('数据');
    for(const [index,key] of ['Batch','Source'].entries()) {
      await inspector.getByRole('button',{name:'添加字段'}).click();
      const input=inspector.locator('.ditem:last-child .dkeyrow input');
      await input.fill(key);
      await input.evaluate(el=>{
        el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
        if(document.activeElement.tagName!=='TEXTAREA') throw Error('value did not receive focus');
        document.execCommand('insertText',false,'B');
      });
      await page.waitForFunction(key=>document.activeElement.getAttribute('aria-label')==='字段 '+key+' 的值',key);
      await page.keyboard.type('01');
      await page.keyboard.press('Control+Enter');
      const props=await page.evaluate(()=>[...__app.doc.records.values()][0]?.props);
      assert.deepEqual(props[index],[key,'B01']);
    }
    assert.deepEqual(errors,[]);
    console.log('Passed: templates, favorites, search, mass labels, isotope gaps, workbench, geometry, radicals, compact inspector and SDF preview round trips.');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode=1; });
