// UI integration fixture only. Run TestOrbitalComparisons and
// TestOrbitalCoordinates against the pinned, local lab components first.
// Every numerical response must match a request, including all coordinates.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const folder=process.env.OPENDRAW_TEST_ORBITALS;
const fixture=name=>JSON.parse(fs.readFileSync(path.join(folder,name+'.json'),'utf8'));
async function replay(p,smiles){
  if(!folder)throw Error('Set OPENDRAW_TEST_ORBITALS to the output of the native tests.');
  const data=fixture('meta-series'),cu=fixture('ion-Cu');
  assert(data.filter(v=>v.model.smiles==='CCO'&&v.index===0).length===7);
  const app=await p.evaluate(({data,cu,smiles})=>{
    const d=new D();
    for(const [index,label] of smiles.entries()){
      io.addMolToDoc(d,io.smilesToMol(label),{center:{x:index*420,y:0}});
    }
    a.replaceDoc(d);a.editor.setTool({kind:'select'});a.editor.clearSelection();a.editor.fit();a.ui.refresh();
    const test=window.replay={generated:[],jobs:[],miss:[],stop:[],skipped:[],block:false,respond:null,saved:null};
    const canonical=obj=>JSON.stringify(obj,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?
      Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
    const values=[cu,...data].map(v=>[canonical(v.job),v.result]);
    const finish=async value=>{
      if(test.block)await new Promise(resolve=>{test.respond=()=>{test.respond=null;resolve();};});
      return JSON.stringify(value);
    };
    window.go={main:{App:{
      HasOrbitalRuntime:async()=>true,HasOrbitalEngine:async()=>true,
      GenerateOrbitalConformers:async(id,s,count)=>{
        test.generated.push([s,count]);
        const item=data.find(v=>v.model.smiles===s);
        if(!item){test.miss.push(s);throw Error('No fixture '+s);}
        return finish(item.model);
      },
      CalculateOrbitals:async(id,raw)=>{
        const job=JSON.parse(raw),key=canonical(job);
        test.jobs.push({id,job});
        if(test.skipped.includes(job.solvent))return JSON.stringify({error:'scf'});
        const item=values.find(v=>v[0]===key);
        if(!item){test.miss.push(key);throw Error('No matching native job '+key.slice(0,64));}
        return finish(item[1]);
      },
      CancelConformers:async id=>test.stop.push(['geometry',id]),
      CancelOrbitals:async id=>test.stop.push(['orbitals',id]),
    }}};
    a.queueFileSave=async options=>{test.saved=options;return options.defaultName;};
    const flat=items=>items.flatMap(item=>[item,...(Array.isArray(item.sub)?flat(item.sub):[])]);
    const command=flat(a.ui.menuDefs().flatMap(m=>m.items)).find(i=>i.cmd==='orbital');
    if(!command||command.disabled)return false;
    command.run();return true;
  },{data,cu,smiles});
  assert.equal(app,true,'Molecular orbitals command unavailable');
  const pane=p.locator('.orbital-pane'),main=pane.locator('.mo-primary-controls'),
    run=main.locator('.primary'),mode=pane.locator(':scope > .mo-details select');
  await pane.waitFor();await p.waitForFunction(()=>!document.querySelector('.mo-primary-controls .primary')?.disabled||!!document.querySelector('.mo-state')?.textContent);
  const ready=async()=>{
    await p.waitForFunction(()=>document.querySelector('.mo-result:not([hidden])')&&!document.querySelector('.mo-panel.pending')||
      document.querySelector('.orbital-pane>.warntext')?.textContent,null,{timeout:22000});
    assert.equal(await pane.locator(':scope > .warntext').textContent(),'');
    assert.deepEqual(await p.evaluate(()=>replay.miss),[]);
  };
  const calculate=async()=>{await run.click();await ready();};
  const file=async(name,text)=>{
    await pane.locator('input[type=file]').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(text)});
  };
  const save=async format=>{
    await p.evaluate(()=>replay.saved=null);
    await pane.locator('.mo-save select').selectOption(format);await pane.locator('.mo-save button').last().click();
    await p.waitForFunction(()=>!!replay.saved);
    const {name,content}=await p.evaluate(()=>({name:replay.saved.defaultName,content:typeof replay.saved.data==='string'?replay.saved.data:new TextDecoder().decode(replay.saved.data)}));
    return {name,content};
  };
  const settings=pane.locator(':scope > .mo-details > summary'),show=pane.locator('.mo-sections summary').first();
  const position=(n)=>main.locator(':scope > label > select').nth(n);
  return {pane,run,main,mode,settings,show,calculate,ready,file,save,cu,data,pick:position(0),conf:position(1),method:position(2),medium:position(3),mult:position(4)};
}
module.exports={replay};
