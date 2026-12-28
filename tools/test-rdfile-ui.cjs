const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
 const input=async(name,bytes)=>{
   const event=p.waitForEvent('filechooser');await p.keyboard.press('Control+o');
   await (await event).setFiles({name,mimeType:'application/octet-stream',buffer:Buffer.from(bytes)});
   await p.waitForFunction(name=>a.fileName===name,name.replace(/\.[^.]+$/,''));
   await frame();
 };
 const maps=()=>p.evaluate(()=>[...a.doc.arrows.values()].map(r=>r.rxn?.map(side=>side.map(pair=>pair[1]))));
 await input('route.rsmi','[CH3:1][CH2:2]O>Cl>[CH3:1][CH:2]=O\n[CH3:1][CH:2]=O>>[CH3:1][CH2:2]O\n');
 const expected=await maps();
 assert.deepEqual(expected,[[[1,2,0],[0],[1,2,0]],[[1,2,0],[],[1,2,0]]]);
 for(const ver of ['V2000','V3000']){
   await p.evaluate(()=>a.ui.showExport());await p.selectOption('#export-format','rdf');await p.selectOption('#export-mol',ver);
   await p.locator('.exchange-check [data-key=participants].ex-same').waitFor({state:'attached'});
   await p.click('.exchange-check summary');
   assert.equal(await p.locator('.exchange-check .ex-changed').count(),0);
   if(dir)await p.locator('.dialog').screenshot({path:path.join(dir,'rdfile-'+ver+'.png')});
   const download=p.waitForEvent('download');await p.click('.dialog .dfoot .primary');
   const dl=await download;assert.match(dl.suggestedFilename(),/\.rdf$/);
   const data=fs.readFileSync(await dl.path());
   assert.match(data.toString(),/^\$RDFILE 1\n/);
   if(dir)fs.writeFileSync(path.join(dir,'rdfile-'+ver+'.rdf'),data);
   await input('reopen-'+ver+'.rdf',data);assert.deepEqual(await maps(),expected);
 }
 await p.evaluate(()=>{a.history.run(()=>{const a0=[...a.doc.atoms.values()][0];a0.x-=6;a.doc.touchGeometry();});a.editor.requestRender();});
 await p.keyboard.press('Control+z');await frame();assert.deepEqual(await maps(),expected);
 // A record title is free text. Test actual Open, including file-type
 // detection, separately from the pure MOL/SDF parser.
 const cases=['{rac-(1R)-cis-2-methylcyclohexyl (S)-2-hydroxypropanoate}',
  '<CDXML> sample','<?xml version="1.0"?>','<!-- example -->',
  '$RXN','M  END','HCOUNT=2 sample','OpenDraw Query'];
 const fixtures=await p.evaluate(async()=>{
   const {makeMol,makeSdf}=await import('./js/exporter.js');
   const doc=a.freshDoc();
   io.addMolToDoc(doc,io.smilesToMol('CCO'),{center:{x:0,y:0}});
   return [makeMol(doc,null,{version:'V2000'}),makeSdf(doc,null,{version:'V3000'})];
 });
 for(const [i,title]of cases.entries()){
   const isMol=i===0||i===1||i===4;
   const text=fixtures[isMol?0:1].replace(/^[^\n]*/,()=>title);
   await input('header-'+i+(isMol?'.mol':'.sdf'),text);
   assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,a.doc.bonds.size,[...a.doc.records.values()][0]?.name]),[3,2,title]);
 }
 console.log('MDL RDfile: real browser open, two-step maps, agent, export V2000/V3000, downloads, reopen, edit and undo passed.');
});
