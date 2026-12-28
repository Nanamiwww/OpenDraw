// Actual document/keyboard workflow. Cancel is simulated at the system dialog
// boundary only. Success uses a real download to a new per-test file.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const hash=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const work=fs.mkdtempSync(path.join(os.tmpdir(),'od-copy-'));
const source=path.join(work,'source.chemdoc'),copy=path.join(work,'copy.chemdoc');
fs.copyFileSync('examples/allocation.chemdoc',source,fs.constants.COPYFILE_EXCL);
const before=hash(source);
require('./browser-local.cjs')(async({p,frame})=>{
  async function open(file){
    const choice=p.waitForEvent('filechooser');
    await p.keyboard.press('Control+o');await(await choice).setFiles(file);
    await p.waitForFunction(name=>a.fileName.startsWith(name),path.basename(file,'.chemdoc'));await frame();
  }
  await open(source);
  const state=()=>p.evaluate(()=>[a.fileName,a.filePath||'',a.dirty,JSON.stringify(a.doc.toJSON())]);
  const start=await state();
  await p.evaluate(()=>{
    const save=be.saveFile;window.cancelled=0;
    be.saveFile=async req=>{be.saveFile=save;if(req.path)throw Error('Unexpected path');window.cancelled++;return '';};
  });
  await p.keyboard.press('Control+Shift+s');await p.waitForFunction(()=>window.cancelled===1&&!a.tabs.active.pendingFileSave);
  assert.deepEqual(await state(),start);const cancelled=hash(source);assert.equal(cancelled,before);
  await p.evaluate(()=>{a.history.run(()=>a.doc.addText(48,150,'新副本-2301',{chem:false}));a.editor.requestRender();});
  const changed=await state();assert.notEqual(changed[3],start[3]);assert(changed[2]);
  const event=p.waitForEvent('download');await p.keyboard.press('Control+Shift+s');
  await (await event).saveAs(copy);await p.waitForFunction(()=>!a.dirty);
  assert.equal(hash(source),before);assert.notEqual(hash(copy),before);
  await open(copy);const read=await state();
  assert.deepEqual(JSON.parse(read[3]),JSON.parse(changed[3]));
  const saved=hash(copy);
  const damaged=JSON.parse(fs.readFileSync(copy,'utf8'));(damaged.drawing||damaged).bonds[0].order=4;
  const orphans=await p.evaluate(async()=>{
    const {nativeText}=await import('./js/native-file.js');
    const d=new D(),atom=d.addAtom(0,0,{el:'N'});
    atom.rec=d.addRecord('样品',[['来源','1']]).id;
    atom.chk=d.addCheck('source.sdf',[{kind:'3d',text:'review'}],[atom.id]).id;
    return ['rec','chk'].map(k=>{
      const v=JSON.parse(nativeText(d,D.fromJSON));delete v.atoms[0][k];return v;
    });
  });
  const refused=[];
  for(const [i,input] of [damaged,...orphans].entries()){
    await p.waitForFunction(()=>!document.body.innerText.includes('请保留原件'));
    const invalid=path.join(work,'invalid-'+i+'.chemdoc');fs.writeFileSync(invalid,JSON.stringify(input),{flag:'wx'});
    const damagedHash=hash(invalid),choice=p.waitForEvent('filechooser');
    await p.keyboard.press('Control+o');await(await choice).setFiles(invalid);
    await p.waitForFunction(()=>document.body.innerText.includes('请保留原件'));
    assert.deepEqual(await state(),read);assert.equal(hash(invalid),damagedHash);assert.equal(hash(copy),saved);
    refused.push(damagedHash);
  }
  console.log(JSON.stringify({before,cancelled,afterSaveAs:hash(source),copy:saved,reopened:true,
   invalid:refused,declinedWithoutReplacingCanvas:true,scope:'local browser, real download, cancelled system dialog stub'}));
},{secure:true,width:960,height:600}).catch(e=>{console.error(e);process.exitCode=1});
