// Read the same public files through unmodified application builds.
// The listener records the outcome of the real Ctrl+O action. It never
// returns a synthetic document, response or download.
const run=require('../browser-local.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [old,audit,dir,copies]=process.argv.slice(2);
const previous=old==='--previous';
if(!dir)throw Error('Usage: node tools/interop/readers.cjs (--previous <1.0.44 build 2201 source> | <1.0.43 source> <original 1.0.44 source>) <new proof directory>');
const files=fs.readdirSync('examples',{recursive:true}).filter(f=>f.endsWith('.chemdoc'));
fs.mkdirSync(dir);
const results=[];
async function read(reader,root,items){
  const dest=path.join(dir,reader);
  fs.mkdirSync(dest);
  await run(async({p,frame,initialize})=>{
    async function observe(){await p.evaluate(()=>{
      const orig=a.loadFileData.bind(a);
      window.lastOpen=undefined;
      a.loadFileData=(...args)=>{
        const result=orig(...args);
        Promise.resolve(result).then(ok=>window.lastOpen=!!ok);
        return result;
      };
    });}
    await observe();
    for(const [i,item] of items.entries()){
      if(i&&i%8===0){await initialize();await observe();}
      const {filename,pass,raw}=item;
      const before=await p.evaluate(()=>{window.lastOpen=undefined;return [a.tabs.items.length,a.fileName,a.doc.atoms.size,JSON.stringify(a.doc.toJSON())]});
      const chooser=p.waitForEvent('filechooser');
      await p.keyboard.press('Control+o');
      await(await chooser).setFiles(filename);
      await p.waitForFunction(()=>typeof window.lastOpen==='boolean');await frame();
      const info=await p.evaluate(()=>({ok:window.lastOpen,after:[a.tabs.items.length,a.fileName,a.doc.atoms.size,window.lastOpen?null:JSON.stringify(a.doc.toJSON())]}));
      const name=path.basename(filename);
      const r={reader,name,opened:info.ok,expected:pass};results.push(r);
      if(!info.ok){
        assert.deepEqual(info.after,before,'Failed import replaced prior tab');
      }else{
        if(name==='perspective-after.chemdoc'){
          const scene=await p.evaluate(async()=>{
            const {buildScene}=await import('./js/render.js');
            const {svgDocument}=await import('./js/svgout.js');
            const {items,bbox,bondGeom}=buildScene(a.doc),id=io.identifiers(a.doc);
            return {smiles:id.smiles,inchi:id.inchi,widths:[...bondGeom].map(([i,g])=>[i,g.items.map(x=>x.w||0)]),
              svg:svgDocument(items,bbox)};
          });
          fs.writeFileSync(path.join(dest,'perspective-after.svg'),scene.svg);
          const {svg,...ink}=scene;
          r.ink=ink;
          assert.ok(ink.smiles&&ink.inchi);
          if(reader.startsWith('copies'))assert.deepEqual(ink,results.find(x=>x.ink&&x.reader==='current').ink,reader);
        }
        const event=p.waitForEvent('download',{timeout:10000}).catch(async e=>{
          console.log(reader,name,await p.evaluate(()=>[a.fileName,a.filePath,a.ui.modal?.dlg?.innerText,document.activeElement?.id,document.getElementById('toasts')?.innerText]));
          await p.screenshot({path:path.join(dir,'failed.png')});throw e;
        });
        await p.keyboard.press('Control+s');
        const download=await event;
        const saved=path.join(dest,name);
        await download.saveAs(saved);await frame();
        const x=JSON.parse(fs.readFileSync(saved,'utf8')),clean=x.drawing||x,ref=raw.drawing||raw;
        const keys=['atoms','bonds','texts','arrows','graphics','repeatUnits','routePlans','notebook','measurements','dataGroups','regions','yieldLinks'];
        for(const key of keys)assert.equal((clean[key]||[]).length,(ref[key]||[]).length,reader+' '+name+' '+key);
        const fields=(d,k,list)=>d[k].map(row=>list.map(f=>row[f]??null));
        for(const [key,list] of [['atoms',['id','el','charge','iso','rad','x','y','label','mdlRelative','tilt','color','hl','lp','nick','grp']],
           ['bonds',['id','a','b','order','stereo','color','hl','ends']],['texts',['text','x','y','panelFor','parts','color','arrowAnchor']],
           ['arrows',['kind','rxn','color','bias']]]){
          assert.deepEqual(fields(clean,key,list),fields(ref,key,list),reader+' '+name+' '+key);
        }
        for(const key of ['measurements','routePlans','regions','dataGroups','repeatUnits','yieldLinks','notebook'])
          assert.deepEqual(clean[key],ref[key],reader+' '+name+' '+key);
        r.saved=true;
      }
      fs.writeFileSync(path.join(dir,'progress.json'),JSON.stringify(results,null,2));
      if(info.ok!==pass)console.log('unexpected',r);
    }
  },{root:path.resolve(root)});
  console.log(reader,results.filter(r=>r.reader===reader&&r.saved).length,'saved of',items.length);
}
async function archiveSample(){
  let raw;
  await run(async({p})=>{
    raw=await p.evaluate(async()=>{
      const {newRecord,relinkRecord}=await import('./js/compound-records.js');
      const {appendCalculation}=await import('./js/calculation-records.js');
      const {nativeText}=await import('./js/native-file.js');
      const doc=new D(),o=doc.addAtom(0,0,{el:'O'}),r=newRecord(doc,[o.id],'A01');
      appendCalculation(r,{engine:'ORCA',geometry:'final',charge:0,multiplicity:1,
        centres:[['O',0,0,0],['H',.964,0,0],['H',-.24,.92,0]],
        frontiers:[[5,-8.1,1.2]],digest:'b'.repeat(64),label:'Synthetic test'});
      doc.notebook=[r];o.el='S';doc.touch();
      relinkRecord(doc,r,[o.id]);
      return JSON.parse(nativeText(doc,D.fromJSON));
    });
  });
  assert.equal(raw.minimumReader,'2.0.0.2301');
  assert(raw.requires.includes('archivedCalculations'));
  return raw;
}
(async()=>{
  const list=files.map(f=>{const filename=path.resolve('examples',f);return {filename,raw:JSON.parse(fs.readFileSync(filename,'utf8'))}});
  if(previous){
    const id=fs.readFileSync(path.join(audit,'frontend/dist/js/build-id.js'),'utf8');
    assert(/APP_VERSION\s*=\s*['"]1\.0\.44['"]/.test(id)&&/APP_BUILD\s*=\s*2201\b/.test(id),
      'Expected the archived 1.0.44 build 2201 application');
    // A calculation for a previous structure cannot safely be displayed as
    // current by a reader that predates the provenance field.
    const archived=await archiveSample();
    const set=[...list,{filename:path.resolve(dir,'previous-structure.chemdoc'),raw:archived}];
    fs.writeFileSync(set.at(-1).filename,JSON.stringify(archived),{flag:'wx'});
    const input=(where,items)=>items.map(x=>({...x,pass:true,
      filename:where?path.resolve(dir,where,path.basename(x.filename)):x.filename}));
    await read('current','.',input(null,set));
    const back=input('current',set);
    back.at(-1).pass=false;
    await read('prior2201',audit,back);
    await read('return2201','.',input('prior2201',list));
    assert.deepEqual(results.filter(r=>r.opened!==r.expected),[]);
    assert.equal(results.filter(r=>!r.opened).length,1);
    console.log(results.length,'file actions, including refusal of an incompatible calculation archive');
    return;
  }
  await read('prior143',old,list.map(x=>({...x,pass:!x.raw.requires&&x.raw.version===1})));
  await read('prior144',audit,list.map(x=>({...x,pass:!x.raw.minimumReader})));
  await read('current','.',list.map(x=>({...x,pass:true})));
  const reopen=results.filter(r=>r.saved&&r.reader!=='current').map(r=>({
    filename:path.join(dir,r.reader,r.name),raw:list.find(x=>path.basename(x.filename)===r.name).raw,pass:true
  }));
  for(const name of ['prior143','prior144'])await read(name+'-to-current','.',reopen.filter(x=>path.basename(path.dirname(x.filename))===name));
  if(copies){
    const items=fs.readdirSync(copies).filter(f=>f.endsWith('.chemdoc')).map(f=>{
      const filename=path.resolve(copies,f),raw=JSON.parse(fs.readFileSync(filename,'utf8'));
      return {filename,raw,pass:true};
    });
    assert.ok(items.some(x=>x.raw.version===1)&&items.some(x=>x.raw.version===2));
    await read('copies143',old,items.map(x=>({...x,pass:x.raw.version===1})));
    await read('copies144',audit,items);
    for(const reader of ['copies143','copies144']){
      const saved=items.map(x=>({...x,filename:path.join(dir,reader,path.basename(x.filename))})).filter(x=>fs.existsSync(x.filename));
      await read(reader+'-to-current','.',saved);
    }
  }
  assert.deepEqual(results.filter(r=>r.opened!==r.expected),[]);
  console.log(results.length,'application file actions verified');
})().catch(e=>{console.error(e);process.exitCode=1});
