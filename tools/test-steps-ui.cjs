const probe=require('./browser-local.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;
probe(async({p,frame})=>{
  const font=[path.join(process.env.SystemRoot||'C:\\Windows','Fonts','arial.ttf'),'/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf','/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'].find(f=>fs.existsSync(f));
  if(font)await p.evaluate(value=>{
    const bytes=Uint8Array.from(atob(value),ch=>ch.charCodeAt(0));
    be.fonts=()=>({find:async family=>family==='Arial'?{key:'regular',read:async (i,n)=>bytes.slice(i,i+n)}:null});
  },fs.readFileSync(font,'base64'));
  const initial=await p.evaluate(Text=>{
    if(!a.loadFileData({Name:'example.chemdoc',Text}))throw Error('open');
    window.parts=[];a.queueFileSave=async o=>{parts.push(o);return true;};
    const d=a.doc;
    a.history.run(()=>{
      const r=[...d.arrows.values()][1];
      d.addText(0,0,'EtOH, 25 °C',{align:'center',arrowAnchor:{id:r.id,side:'below'}});
      d.addText(0,270,'private experiment');d.touchGeometry();
    });
    a.ui.menuActions().find(it=>it.label==='检查反应路线…').run();
    return JSON.stringify(d.toJSON());
  },fs.readFileSync('examples/allocation.chemdoc','utf8'));
  const body=p.locator('.dialog:has(.route-files)'),btn=body.locator('.route-files button');
  await body.waitFor();await frame();
  assert.equal(await body.locator('.step-row').count(),3);
  if(proof)await body.screenshot({path:path.join(proof,'steps-review.png')});
  for(const format of ['svg','pdf']){
    await body.locator('.route-files select').selectOption(format);
    await btn.click();await frame();await p.waitForFunction(()=>parts.length||document.querySelector('.dialog [role=alert]')?.textContent);
    const {error,bytes,summary}=await p.evaluate(async font=>{
      const error=document.querySelector('.dialog [role=alert]')?.textContent;
      if(!parts.length)return {error};
      const {parseRxn}=await import('./js/rxn.js');
      const z=parts.shift().data,view=new DataView(z.buffer,z.byteOffset,z.byteLength),dec=new TextDecoder(),summary=[];
      let i=0;
      while(view.getUint32(i,true)===0x04034b50){
        const size=view.getUint32(i+18,true),n=view.getUint16(i+26,true),start=i+30+n;
        const name=dec.decode(z.slice(i+30,start)),raw=z.slice(start,start+size),data=dec.decode(raw);
        if(data.includes('private experiment'))throw Error('leak');
        if(name.endsWith('.rxn')){
          const r=parseRxn(data);
          summary.push([r.reactants.length,r.products.length,r.agents.length]);
        }else if(name.endsWith('.svg')){
          const svg=new DOMParser().parseFromString(data,'image/svg+xml');
          if(svg.querySelector('parsererror')||svg.documentElement.localName!=='svg')throw Error(name);
          if(name.includes('02')&&!data.includes('EtOH'))throw Error('caption');
        }else if(name.endsWith('.pdf')&&(!data.startsWith('%PDF-')||font&&!data.includes('/FontFile2')))throw Error(name);
        i=start+size;
      }
      if(view.getUint16(z.length-14,true)!==7)throw Error('archive size');
      return {error,bytes:[...z],summary};
    },!!font);
    assert(!error,error);assert.deepEqual(summary,[[2,1,0],[2,2,0],[2,2,0]]);
    if(proof)fs.writeFileSync(path.join(proof,'steps-'+format+'.zip'),Buffer.from(bytes));
  }
  assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),initial);
  await p.keyboard.press('Escape');await frame();
  const review=async()=>{
    await p.evaluate(()=>a.ui.menuActions().find(it=>it.label==='检查反应路线…').run());
    await body.waitFor();await frame();
  };
  await p.evaluate(async line=>{
    const {doc}= (await import('./js/reaction-input.js')).reactionDrawing([line]);
    const Text=(await import('./js/native-file.js')).nativeText(doc,D.fromJSON);
    if(!a.loadFileData({Name:'pair.chemdoc',Text}))throw Error('reopen');
  },'[CH3:91][CH2:7][OH:19]>O>[CH3:91][CH:7]=[O:19]>N>[CH3:91][CH2:7][OH:19]');
  await review();
  assert.equal(await body.locator('.step-row').count(),2);
  const confirm=body.locator('.route-files input').last();
  assert(await btn.isDisabled());await confirm.check();await btn.click();await frame();
  const mapped=await p.evaluate(async()=>{
    const z=parts.shift().data,x=new DataView(z.buffer,z.byteOffset,z.byteLength),dec=new TextDecoder(),out=[];
    const {parseRxn}=await import('./js/rxn.js');
    let i=0;
    while(x.getUint32(i,true)===0x04034b50){
      const size=x.getUint32(i+18,true),start=i+30+x.getUint16(i+26,true);
      if(dec.decode(z.slice(i+30,start)).endsWith('.rxn')){
        const r=parseRxn(dec.decode(z.slice(start,start+size)));
        const scan=side=>side.flatMap(g=>g.atoms.map(a=>[a.el,a.rxnMap||0]));
        out.push([scan(r.reactants),scan(r.products),scan(r.agents)]);
      }
      i=start+size;
    }
    return {out,bytes:[...z]};
  });
  const base=[['C',91],['C',7],['O',19]];
  assert.deepEqual(mapped.out,[[base,base,[['O',0]]],[base,base,[['N',0]]]]);
  if(proof)fs.writeFileSync(path.join(proof,'steps-mapped.zip'),Buffer.from(mapped.bytes));
  await body.getByText('反应中心…',{exact:true}).nth(1).click();
  const diagram=p.locator('.rx-map-board');await diagram.waitFor();await frame();
  assert.match(await p.locator('.rx-status').innerText(),/3 对原子/);
  assert.match(await p.locator('.rx-data').innerText(),/键级/);
  assert.equal(await p.locator('.rx-bar select option:checked').textContent(),'原始映射');
  assert.match(await diagram.textContent(),/91/);
  await p.locator('.rx-data tbody tr').first().hover();await frame();
  if(proof)await p.locator('.rx-dialog').screenshot({path:path.join(proof,'steps-center.png')});
  console.log('Reopened 2-step source. Original numbers 91,7,19 and separate O/N agents read back. Reaction center from step 2 verified.');
  console.log('Route review exported all 3 steps twice. Each SVG, PDF header and RXN checked. No original mutations, no loose notes.');
});
