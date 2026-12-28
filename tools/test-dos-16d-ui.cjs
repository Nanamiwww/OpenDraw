// Exercise both archive versions, all translations, the DOS summary and
// browser downloads using the saved output of TestOrbitalSeries.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs'),dir=process.env.OPENDRAW_TEST_ORBITALS;
if(!dir){console.log('Set OPENDRAW_TEST_ORBITALS to the integration output folder.');process.exit(0);}
async function replay(name,legacy){
  const {makeJob,checkedOrbitals,computedData}=await import('../frontend/dist/js/orbital-data.js');
  const {writeReplay}=await import('../frontend/dist/js/orbital-sidecar.js');
  const {job,model,result:r}=JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8'));
  const m=model??{imported:true,atoms:job.atoms.map(a=>[a.el,0,0]),charge:job.charge,unassigned:0,
    method:'XYZ',conformers:[{xyz:job.atoms.map(a=>a.xyz)}],bonds:[]};
  const j=makeJob(m,0,r.solvent,{charge:m.charge,confirmed:true,unpaired:r.unpaired||0,spinPolarized:!!r.beta});
  const data=computedData(m,0,checkedOrbitals(r,j),j);
  if(legacy)data.replayOrigin=null;
  const text=await writeReplay(data,{
    level:'0.030',opacity:'85',palette:'default',picture:'pair',pixel:'1440',field:'mo',spin:'α',
    hyd:true,paint:false,labels:false,dipole:false,transparent:false,caption:true,fine:false,
    camera:{axes:[[1,0,0],[0,1,0],[0,0,1]],zoom:1},orbitals:[r.homo,r.homo+1],lock:null,
    section:{axis:2,step:.28,slice:null,line:null,tolerance:.001}
  });
  assert.equal(JSON.parse(text).version,legacy?1:2);
  return {name:name+'.odmo',mimeType:'text/plain',buffer:Buffer.from(text)};
}
probe(async({p,frame})=>{
  const benzene=await replay('benzene',true),oxygen=await replay('field-oxygen',false);
  const pane=p.locator('.orbital-pane'),tab=pane.locator('.q-analysis');
  const status=tab.locator('.q-analysis-status'),controls=tab.locator('.q-analysis-inner select');
  const languages=await p.evaluate(async()=>{
    window.lang=await import('./js/i18n.js');
    return Object.keys(lang.languages);
  });
  const titles=new Set();
  for(const [index,code] of languages.entries()){
    const [open,tsv,svg,exportLabel,exportFile]=await p.evaluate(async code=>{
      await lang.useLanguage(code,false);
      a.ui.menuActions().find(item=>item.cmd==='orbital').run();
      return ['导入文件…','导出 TSV…','导出 SVG…','导出','导出…'].map(k=>lang.tr(k));
    },code);
    const sample=index%2?oxygen:benzene;
    const [chooser]=await Promise.all([p.waitForEvent('filechooser'),pane.getByRole('button',{name:open,exact:true}).click()]);
    await chooser.setFiles(sample);
    await tab.locator('summary').click();await tab.locator('.q-plot svg').waitFor();
    await controls.nth(1).selectOption('electron');await frame();
    const title=await status.getAttribute('title');
    assert.match(title,/6σ/);assert.match(title,/σ = 0\.15 eV/);titles.add(title.split('\n')[0]);
    const target=index%2?[7,5]:[30],display=await status.innerText();
    for(const n of target)assert(display.includes(n.toFixed(3)),code+' '+display);
    const download=async (scope,name)=>{
      const [result]=await Promise.all([p.waitForEvent('download'),scope.getByRole('button',{name,exact:true}).click()]);
      return fs.readFileSync(await result.path(),'utf8');
    };
    const rows=(await download(tab,tsv)).split(/\r?\n/).map(line=>line.split('\t'));
    const field=key=>rows.find(row=>row[0]===key).slice(1);
    const area=field('Integral').map(Number),grid=field('Grid integral (trapezoid)').map(Number);
    assert.deepEqual(field('Channels'),index%2?['α','β']:['MO']);
    assert.deepEqual(field('Density unit'),['electrons/eV']);
    assert.deepEqual(field('Cutoff per orbital (σ)'),['±6']);
    assert.deepEqual(area.map(n=>Math.round(n*1000)/1000),target);
    assert.notEqual(grid[0].toFixed(3),area[0].toFixed(3));
    const vector=await download(tab,svg);
    assert.match(vector,/<desc>Gaussian DOS, σ = 0.15 eV, ±6σ/);
    for(const value of area)assert(vector.includes(String(value)));
    await controls.nth(0).selectOption('0.3');await controls.nth(2).selectOption('near');
    assert.match(await status.getAttribute('title'),/σ = 0\.3 eV/);
    assert.notEqual(await status.innerText(),display);
    await pane.getByLabel(exportLabel,{exact:true}).selectOption('odmo');
    assert.equal((await download(pane,exportFile))===sample.buffer.toString(),true);
    await p.keyboard.press('Escape');await pane.waitFor({state:'hidden'});
  }
  assert.equal(titles.size,10);
  console.log('DOS passed',titles.size,'translated window hints, v1 and v2 replays, original bytes, closed/open-shell integral and distinct grid integral, TSV, SVG and frontier controls.');
},{secure:true,width:1240,height:920,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
