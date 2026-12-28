// Capture the actual README workflow. Only write to a caller-specified QA
// directory so reviewing the screenshots never replaces source images.
const assert=require('node:assert/strict'),path=require('node:path');
const probe=require('./browser-local.cjs'),output=process.env.QA_DIR;
if(!output)throw Error('Set QA_DIR to an isolated output folder.');
async function capture(en){
  const name=en?'emission-cie-en.png':'emission-cie.png';
  await probe(async({p,frame})=>{
    const menu=async(top,item)=>{
      await p.locator('#menubar button').getByText(top,{exact:true}).click();
      await p.locator('#popups .mi-label').getByText(item,{exact:true}).click();
    };
    const chooser=p.waitForEvent('filechooser');
    await menu(en?'File':'文件',en?'Open…':'打开…');
    await (await chooser).setFiles(path.resolve('examples/synthetic-record.chemdoc'));
    await probe.until(p,()=>a.doc.atoms.size>0&&!a.history.pending);
    await menu(en?'Analysis':'分析',en?'Photophysics analysis…':'光物理分析…');
    const dlg=p.locator('.dialog:has(.notebook)'),book=dlg.locator('.notebook');
    const button=s=>book.getByRole('button',{name:s,exact:true});
    await book.locator('.op-method').selectOption('em');
    const sample=button(en?'Example':'示例'),status=book.locator('.op-example');
    assert(await sample.isVisible());assert.equal(await status.count(),0);
    await sample.click();await book.locator('.op-chart svg').waitFor();
    await p.mouse.move(0,0);await p.evaluate(()=>document.fonts.ready);await frame();
    assert(!await sample.isVisible());
    assert.equal(await status.evaluate(e=>e.firstChild.textContent),en?'Example data':'示例数据');
    const tabs=await book.locator('[data-tab]').allTextContents();
    assert(tabs.includes(en?'Computational chemistry':'计算化学')&&!tabs.includes('SI'));
    assert.match(await book.innerText(),/精确质量|Exact mass/);
    assert.equal(await book.locator('.nb-head input').first().inputValue(),'Demo-01');
    assert.deepEqual(await book.locator('.op-stats dd').allTextContents(),['526','86.9','0.267, 0.552']);
    assert.deepEqual(await book.locator('.op-table td').allTextContents(),['530.7','97.3','380 – 780']);
    for(const ext of ['TSV','SVG'])assert(await button((en?'Export ':'导出 ')+ext+'…').isVisible());
    assert((await book.locator('.scientific-symbol sub').allTextContents()).includes('em'));
    const dimensions=await dlg.evaluate(d=>{
      const box=d.getBoundingClientRect();
      const clipped=[d,...d.querySelectorAll('.dbody,.notebook,.op-actions,.op-fields,.op-results,.op-table,button')].filter(e=>
        e.offsetWidth&&(e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1)).map(e=>e.className);
      return {width:box.width,height:box.height,inside:box.top>=0&&box.left>=0&&box.right<=innerWidth&&box.bottom<=innerHeight,clipped};
    });
    assert(dimensions.inside);assert.deepEqual(dimensions.clipped,[]);
    await dlg.screenshot({path:path.join(output,name),animations:'disabled',scale:'css'});
    await button(en?'Clear':'清空').click();assert(await sample.isVisible());
    console.log(name,dimensions.width,dimensions.height,'Demo-01 / 526 nm / 86.9 nm / 530.7 nm / 0.267, 0.552');
  },{secure:true,locale:en?'en-US':'zh-CN',width:1350,height:960,scale:1});
}
(async()=>{await capture(false);await capture(true)})().catch(e=>{console.error(e);process.exitCode=1});
