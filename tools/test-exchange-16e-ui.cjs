// Exercise the real Open, conditions inspector, keyboard edits, native
// save, close, cross-export, SVG and Ctrl+J paths on synthetic paperwork.
// Ctrl+J terminates in page memory. No clipboard, Office or ChemDraw use.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');
const out=process.env.OD_EXCHANGE_PROOF;
if(out)fs.mkdirSync(out,{recursive:true});
const keep=(name,data)=>{if(out)fs.writeFileSync(path.join(out,name),data);};
const file=(name,data)=>({name,mimeType:'application/octet-stream',buffer:Buffer.from(data)});

// Synthetic acid/ester pair. The solid wedge starts at the *second*
// listed endpoint. The narrower carbonyl setting is the page default.
function fragment(x,base,ester) {
  const n=(i,dx,dy,el=6)=>'<n id="'+(base+i)+'" p="'+(x+dx)+' '+(80+dy)+'" Element="'+el+'"/>';
  const b=(i,j,attrs='')=>'<b id="'+(base+100+i*10+j)+'" B="'+(base+i)+'" E="'+(base+j)+'" '+attrs+'/>';
  return '<fragment id="'+(base+1)+'">'+n(2,0,0)+n(3,0,-24,8)+n(4,-20.78,12,8)+n(5,20.78,12)+
    n(6,20.78,36,17)+n(7,41.56,0)+n(8,41.56,-24,9)+n(9,62.34,12)+
    (ester?n(10,-41.56,0)+n(11,-62.34,12):'')+
    b(2,3,'Order="2" DoublePosition="Center" BondSpacing="24"')+b(2,4)+b(2,5)+
    b(6,5,'Display="WedgeEnd" BoldWidth="6.25"')+b(5,7)+
    b(7,8,'Display="WedgedHashBegin" BoldWidth="4.75" HashSpacing="1.5"')+b(7,9)+
    (ester?b(4,10)+b(10,11):'')+'</fragment>';
}
const source='<CDXML BondLength="24" LineWidth="0.8" BoldWidth="3" BondSpacing="15" HashSpacing="3" LabelSize="11" CaptionSize="11"><page>'+
  fragment(80,0,false)+'<graphic id="350" GraphicType="Line" BoundingBox="288 86 164 86" ArrowType="FullHead" LineType="Dashed"/>'+
  fragment(374,400,true)+'</page></CDXML>';
const identity='CCOC(=O)[C@H](Cl)[C@@H](C)F.C[C@@H](F)[C@@H](Cl)C(=O)O';
const fields={'above-reagent':'EtOH','above-catalyst':'HCl','below-temperature':'60','below-time':'2'};
const summary={};
keep('drawing.cdxml',source);

probe(async({p,frame,closeSavedTab,waitForStartupRecovery})=>{
  await waitForStartupRecovery();
  p.setDefaultTimeout(14000);
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const shot=async name=>{
    if(!out)return;
    await p.mouse.move(2,2);await frame();
    await p.screenshot({path:path.join(out,name+'.png')});
  };
  const open=async (input,n=18)=>{
    await p.waitForFunction(()=>a.tabs.available());
    if(await p.evaluate(()=>!a.doc.isEmpty()))await key('Control+n');
    await p.waitForFunction(()=>a.tabs.available()&&a.doc.isEmpty());
    const event=p.waitForEvent('filechooser');await key('Control+o');
    await(await event).setFiles(input);
    await p.waitForFunction(n=>a.doc.atoms.size===n&&a.tabs.available(),n);
    await key('Escape');await key('Control+0');await key('Escape');
  };
  const primary=p.locator('.dialog .dfoot .primary');
  const choose=async fmt=>{
    await key('Control+e');await p.locator('#export-format').selectOption(fmt);await frame();
  };
  const save=async (stem,fmt)=>{
    if(fmt)await choose(fmt);
    const event=p.waitForEvent('download');
    if(fmt)await primary.click();else await key('Control+s');
    const receipt=await event,buffer=fs.readFileSync(await receipt.path());
    await p.waitForFunction(()=>a.tabs.available()&&!a.ui.modal&&!a.tabs.active.pendingFileSave);
    const name=stem+'.'+(fmt||'chemdoc');
    assert(receipt.suggestedFilename().endsWith('.'+(fmt||'chemdoc')));
    keep(name,buffer);
    return file(name,buffer);
  };
  const selectArrow=async()=>{
    const pos=await p.evaluate(()=>{
      const e=a.editor,r=e.svg.getBoundingClientRect(),n=[...a.doc.arrows.values()][0];
      const q=e.toScreen({x:(n.x1+n.x2)/2,y:(n.y1+n.y2)/2});
      return [r.left+q.x,r.top+q.y];
    });
    await p.mouse.click(...pos);await frame();
    assert.equal(await p.evaluate(()=>a.editor.sel.arrows.size),1);
  };
  const conditions=async()=>{
    await selectArrow();await p.locator('.condition-open').click();await frame();
  };
  const inspect=async(name,time)=>{
    const value=await p.evaluate(async()=>{
      const d=a.doc,scene=(await import('./js/render.js')).buildScene(d);
      return {smiles:io.identifiers(d).smiles,arrows:[...d.arrows.values()].map(t=>t.kind),captions:d.arrowCaptions.size,
        labels:[...d.texts.values()].map(t=>[t.text,t.arrowAnchor?.side,t.parts]),
        ink:[...d.bonds.values()].filter(b=>b.stereo||b.order===2).map(b=>{
          const st=d.styleOf(b),g=scene.bondGeom.get(b.id);
          return [d.atoms.get(b.a).el,d.atoms.get(b.b).el,b.stereo||b.order,st.boldWidth,st.hashSpacing,st.bondSpacing,g.items.length];
        })};
    });
    assert.equal(value.smiles,identity,name);
    assert.deepEqual(value.arrows,['dashed']);
    const marks=[['C','O',2,3,3,24,2],['C','Cl','wedge',6.25,3,15,1],['C','F','hashw',4.75,1.5,15,12]];
    assert.deepEqual(value.ink,marks.concat(marks),name);
    assert.equal(value.captions,time?2:0,name);
    assert.deepEqual(value.labels,time?[['EtOH, HCl','above',[4,3,0]],['60 °C, '+time+' h','below',[0,5,3,0,0]]]:[],name);
    summary[name]=value;
  };
  const vector=async(input,time)=>{
    const result=await p.evaluate(xml=>{
      const root=new DOMParser().parseFromString(xml,'image/svg+xml');
      const lines=[...root.querySelectorAll('line')].map(l=>['x1','y1','x2','y2'].map(k=>Number(l.getAttribute(k))));
      const rails=lines.filter(([x,y,u,w])=>Math.abs(x-u)<.001&&Math.abs(y-w)>12).map(l=>l[0]);
      const tapered=[...root.querySelectorAll('polygon')].map(el=>el.getAttribute('points').split(/[ ,]+/).map(Number))
        .filter(p=>p.length===8&&p[0]===p[6]&&p[1]===p[7]).map(p=>Math.abs(p[4]-p[2]));
      const hashes=lines.filter(([x,y,u,w])=>Math.abs(y-w)<.001&&x-u>.7&&x-u<4.8);
      return {rails,tapered,hashes:hashes.length,captions:[...root.querySelectorAll('text')].map(t=>t.textContent)};
    },input.buffer.toString());
    assert.equal(result.rails.length,4);
    for(const i of [0,2])assert(Math.abs(Math.abs(result.rails[i]-result.rails[i+1])-5.76)<.002);
    assert.equal(result.tapered.filter(x=>x>4&&x<6.25).length,2);
    assert.equal(result.hashes,24);
    assert(result.captions.includes('EtOH, HCl')&&result.captions.includes('60 °C, '+time+' h'));
    summary[input.name]=result;
  };
  await open(file('drawing.cdxml',source));await inspect('source');await shot('source');
  await conditions();
  for(const [k,v] of Object.entries(fields))await p.locator('#condition-'+k).fill(v);
  await primary.click();await frame();await key('Escape');await inspect('edited',2);
  await key('Control+z');await inspect('undo');
  await key('Control+y');await inspect('redo',2);
  const native=await save('edited');await closeSavedTab();
  await open(native);await inspect('native',2);await shot('native');
  const xml=await save('edited','cdxml'),binary=await save('edited','cdx');
  assert.equal((xml.buffer.toString().match(/\/OpenDraw\/ConditionV1/g)||[]).length,2);
  assert.doesNotMatch(xml.buffer.toString(),/ReactionStepReactants|ReactionStepProducts|ReactionStepAtomMap|\/OpenDraw\/RecordV1/);
  await vector(await save('edited','svg'),2);
  for(const [fmt,input,other] of [['cdxml',xml,'cdx'],['cdx',binary,'cdxml']]){
    await open(input);await inspect(fmt,2);await shot('opened-'+fmt);
    await conditions();
    for(const [k,v] of Object.entries({...fields,'below-temperature':'60 °C','below-time':'2 h'}))
      assert.equal(await p.locator('#condition-'+k).inputValue(),v,k);
    await shot('fields-'+fmt);
    await p.locator('#condition-below-time').fill('3');await primary.click();await frame();
    await key('Escape');await inspect('changed-'+fmt,3);
    await key('Control+z');await inspect('undo-'+fmt,2);await key('Control+y');await inspect('redo-'+fmt,3);
    await selectArrow();
    const xs=()=>p.evaluate(()=>[[...a.doc.arrows.values()][0].x1,...[...a.doc.texts.values()].map(t=>t.x)]);
    const prior=await xs();await key('ArrowRight');const after=await xs();
    assert(after[0]>prior[0]&&after.every((x,i)=>Math.abs(x-prior[i]-after[0]+prior[0])<1e-6));
    await key('Control+z');assert.deepEqual(await xs(),prior);await key('Escape');
    const saved=await save('changed-'+fmt);await closeSavedTab();await open(saved);
    await inspect('saved-'+fmt,3);await vector(await save('changed-'+fmt,'svg'),3);
    const exchanged=await save('from-'+fmt,other);await open(exchanged);
    await inspect('via-'+fmt,3);await shot('via-'+fmt);
  }

  // Exercise the same Ctrl+J selection and EMF serializer used by the
  // desktop. Replace only the native handoff, before calling the command.
  await p.evaluate(()=>{
    if(be.desktop)throw Error('A temporary browser context is required');
    Object.defineProperty(be,'desktop',{configurable:true,value:true});
    be.oleStatus=async()=>({Registered:true,Supported:true,Current:true});
    be.copyOle=async data=>{window.receipt=data;};a.ui.oleCopied=async()=>{};
  });
  for(const scope of ['whole','arrow']){
    if(scope==='arrow')await selectArrow();
    await p.evaluate(()=>{window.receipt=null;});await key('Control+j');
    await p.waitForFunction(()=>!!window.receipt);
    const receipt=await p.evaluate(async()=>{
      const {doc,emf,fragment}=window.receipt;
      const {parseDrawingText}=await import('./js/native-file.js');
      const {makeEmf,exportScope}=await import('./js/exporter.js');
      const d=D.fromJSON(parseDrawingText(doc)),piece=D.fromJSON(JSON.parse(fragment));
      const preview=makeEmf(d,exportScope({doc:d},false),{mono:!d.settings.atomColors});
      const info=z=>[z.atoms.size,z.arrows.size,z.arrowCaptions.size,[...z.texts.values()].map(t=>t.parts),
        [...z.bonds.values()].filter(b=>b.stereo==='wedge').map(b=>z.styleOf(b).boldWidth),z.notebook.length,z.regions.length];
      return {doc,emf:[...emf],same:preview.length===emf.length&&preview.every((v,i)=>v===emf[i]),body:info(d),piece:info(piece)};
    });
    assert(receipt.same);assert.deepEqual(receipt.body,receipt.piece);
    const whole=scope==='whole';
    assert.deepEqual(receipt.body,[whole?18:0,1,2,[[4,3,0],[0,5,3,0,0]],whole?[6.25,6.25]:[],0,0]);
    assert(JSON.parse(receipt.doc).requires.includes('conditions'));
    keep('ole-'+scope+'.json',receipt.doc);keep('ole-'+scope+'.emf',Buffer.from(receipt.emf));
    summary['Ctrl+J '+scope]={memoryOnly:true,previewMatched:receipt.same,features:receipt.body};
  }
  await p.evaluate(()=>{Object.defineProperty(be,'desktop',{configurable:true,value:false});});
  console.log('16E exchange UI: 4 stereo centres, individual bond settings, 2 condition blocks, edits after both cross-exports, native close/reopen, SVG, undo/redo and two in-memory Ctrl+J previews passed.');

  // Relative CDXML geometry fits, but +32768 pt cannot be represented as
  // a CDX signed 16.16 coordinate. No corrupt output should be downloaded.
  const large='<CDXML><page><fragment><n id="1" p="0 0"/><n id="2" p="15 0"/><b B="1" E="2"/></fragment>'+
    '<fragment><n id="3" p="32700 0"/><n id="4" p="32715 0"/><b B="3" E="4"/></fragment></page></CDXML>';
  await open(file('large.cdxml',large),4);
  const before=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  let written=0;
  const count=()=>written++;p.on('download',count);
  await choose('cdx');await primary.click();await frame();
  await p.waitForFunction(()=>document.querySelector('#toasts').innerText.includes('CDX 可表示的范围'));
  await shot('oversize-blocked');
  assert.equal(written,0);p.off('download',count);
  assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),before);
  const alternate=await save('oversize-alternative','cdxml');await open(alternate,4);
  assert.deepEqual(await p.evaluate(()=>[...a.doc.bonds.values()].map(b=>Math.abs(a.doc.atoms.get(b.a).x-a.doc.atoms.get(b.b).x))),[15,15]);
  summary.large={blocked:!written,alternative:'cdxml',lengths:[15,15]};
  keep('summary.json',JSON.stringify(summary,null,2));
  console.log('16E exchange UI: oversized CDX blocked with the original unchanged, user-selected CDXML reopened with both 15 pt bonds intact.');
},{width:1420,height:870,scale:1.25,root:path.resolve(__dirname,'..')});
