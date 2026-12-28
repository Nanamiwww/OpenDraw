// Browser runs, downloads and reads the actual files. Local font access
// is limited to this isolated test origin and its disposable context.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,context,frame})=>{
  await context.grantPermissions(['local-fonts'],{origin:'https://opendraw.test'});
  const ready=await p.evaluate(async()=>Boolean(window.queryLocalFonts&&
    (await queryLocalFonts({postscriptNames:['ArialMT','Arial-BoldMT','LiberationSans','LiberationSans-Regular']})).length));
  if(!ready&&process.platform!=='win32'){console.log('SKIP: local Latin fonts are unavailable.');return;}
  assert.ok(ready,'Windows must expose installed TrueType fonts to the test context.');
  await p.evaluate(()=>{
    const d=a.doc;
    a.history.run(()=>{
      io.addMolToDoc(d,io.smilesToMol('N[C@H](F)c1ccccc1'));
      d.addText(0,48,'¹³C  ΔG°  (R)  κ²N,N′  Å',{align:'center',rotation:-7,italic:true,chem:false});
      d.addText(0,74,'系列 A   SO4^2−   H2O   76%',{align:'center',chem:true,runs:[{start:3,end:4,bold:true,color:'#244577'}]});
      d.touch();
    });
    a.editor.fit();a.ui.refresh();window.original=JSON.stringify(d.toJSON());
  });
  const open=async format=>{
    await p.evaluate(()=>a.ui.showExport());await p.selectOption('#export-format',format);
    await frame();
  };
  const shot=async name=>{if(dir)await p.locator('.dialog').screenshot({path:path.join(dir,name+'.png')});};
  const save=async()=>{
    const event=p.waitForEvent('download',{timeout:20000});
    await p.click('.dialog .dfoot .primary');
    const dl=await event;assert.equal(await dl.failure(),null);
    const file=await dl.path();
    return fs.readFileSync(file,'utf8');
  };
  const ink=new Map();
  for(const [suffix,font,outline] of [['editable','',false],['times','Times New Roman',false],['outline','',true],['outline-times','Times New Roman',true]]){
    await open('svg');
    await p.selectOption('#export-width-mode','own');await p.fill('#export-width','8.5');
    await p.selectOption('#export-svg-font',font);
    if(outline)await p.check('#export-svg-outline');
    await p.check('.x-graph-toggle');await frame();
    if(suffix==='outline')await shot('outline-options');
    const str=await save();
    const report=await p.evaluate(async str=>{
      const d=new DOMParser().parseFromString(str,'image/svg+xml');
      const {embeddedGraph}=await import('./js/image-graph.js');
      const graph=embeddedGraph(new TextEncoder().encode(str));
      const image=new Image();image.src='data:image/svg+xml;charset=utf8,'+encodeURIComponent(str);await image.decode();
      const canvas=document.createElement('canvas'),w=canvas.width=image.width*4,h=canvas.height=image.height*4;
      const g=canvas.getContext('2d');g.drawImage(image,0,0,w,h);
      const raw=g.getImageData(0,0,w,h).data;let edge=0,ink=0;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(raw[4*(y*w+x)+3]>90){
        ink++;if(!x||!y||x===w-1||y===h-1)edge++;
      }
      return {w:d.documentElement.width.baseVal.valueInSpecifiedUnits,error:!!d.querySelector('parsererror'),
        text:d.querySelectorAll('text,tspan').length,paths:d.querySelectorAll('path').length,ink,edge,
        graph:graph.atoms.size===a.doc.atoms.size&&graph.bonds.size===a.doc.bonds.size&&!graph.texts.size,
        unchanged:JSON.stringify(a.doc.toJSON())===original};
    },str);
    assert.ok(report.unchanged&&report.graph&&!report.error&&report.ink>1200&&report.edge===0,JSON.stringify(report));
    assert.ok(Math.abs(report.w-8.5*72/2.54)<.002);
    assert.equal(report.text===0,outline);
    if(outline)assert.ok(Math.abs(report.ink/ink.get(font)-1)<.12,'stroke weight changed '+suffix+' '+report.ink+'/'+ink.get(font));
    else ink.set(font,report.ink);
    if(outline){assert.ok(report.paths>18);assert.doesNotMatch(str,/font-family|<image/);}
    else if(font)assert.match(str,/Times New Roman/);
    if(dir)fs.writeFileSync(path.join(dir,'download-'+suffix+'.svg'),str);
    console.log(suffix,JSON.stringify(report));
  }
  await open('cdxml');
  await p.waitForSelector('.exchange-check [data-key=positions].ex-same',{state:'attached'});
  assert.equal(await p.locator('.exchange-check').evaluate(n=>n.open),false);
  await p.click('.exchange-check summary');await frame();
  await shot('exchange-text-positions');await p.keyboard.press('Escape');
  console.log('Four SVG downloads, 85 mm, uncut ink, metadata readback and automatic comparison passed.');
},{secure:true});
