// Hand-built external CDXML and binary CDX. Exercise the actual file,
// drawing, condition, undo/redo, save and readback commands. Ctrl+J is
// intercepted at the native bridge and never touches the clipboard.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');
const file=(name,bytes)=>({name,mimeType:'application/octet-stream',buffer:Buffer.from(bytes)});
// The two test files are independent inputs. Neither uses OpenDraw's writer.
const u=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n&65535);return b};
const l=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n>>>0);return b};
const c=(...parts)=>Buffer.concat(parts), pr=(tag,body)=>c(u(tag),u(body.length),body);
const ob=(tag,id,...p)=>c(u(0x8000+tag),l(id),...p,u(0));
const xy=(...v)=>c(...v.map(n=>l(n*65536)));
const t=(id,x,y,s,mode)=>ob(6,id,pr(512,xy(y,x)),pr(1792,c(u(0),Buffer.from(s,'latin1'))),
 ...(mode?[pr(1793,Buffer.from([mode==='left'?0:1]))]:[]));
const tx=(id,x,y,s,align)=>'<t id="'+id+'" p="'+x+' '+y+'"'+(align?' Justification="'+align+'"':'')+'><s>'+s+'</s></t>';
const fields=[['NaBH4','MeOH, 0 °C'],['Ac2O','Et3N, 1 h']];
const steps=[[101,201,51,61,62,[102,202,103,203,104,204]],[201,301,52,73,74,[202,302,203,303,204,304]]];
const fonts=[[3,'Arial'],[4,'Times New Roman']];
const parts=[[101,36,0],[201,220,1],[301,404,2]];
const nodes=(id,x,kind)=>[[id+1,x,110,6],[id+2,x+16,101,6],[id+3,x+32,110,8],...(kind===2?[[id+4,x+48,101,6],[id+5,x+64,110,6],[id+6,x+48,82,8]]:[])];
const bonds=(id,kind)=>[[id+21,id+1,id+2,1],[id+22,id+2,id+3,kind?1:2],...(kind===2?[[id+23,id+3,id+4,1],[id+24,id+4,id+5,1],[id+25,id+4,id+6,2]]:[])];
const ar=[[51,98,202],[52,282,386]];
const doc='CaptionFont="3" CaptionSize="10" CaptionFace="97" CaptionColor="4" CaptionJustification="Center"';
const xml='<CDXML BondLength="18" '+doc+'><fonttable>'+fonts.map(([id,n])=>'<font id="'+id+'" charset="iso-8859-1" name="'+n+'"/>').join('')+
 '</fonttable><colortable><color r="1" g="1" b="1"/><color r="0" g="0" b="0"/><color r="0.12" g="0.26" b="0.46"/></colortable><page id="1">'+
 parts.map(([id,x,k])=>'<group id="'+(id+500)+'"><fragment id="'+id+'">'+nodes(id,x,k).map(([n,x,y,z])=>'<n id="'+n+'" p="'+x+' '+y+'" Element="'+z+'"/>').join('')+bonds(id,k).map(([n,b,e,v])=>'<b id="'+n+'" B="'+b+'" E="'+e+'" Order="'+v+'"/>').join('')+'</fragment></group>').join('')+
 ar.map(([id,x,h])=>'<graphic id="'+id+'" BoundingBox="'+h+' 105 '+x+' 105" GraphicType="Line" ArrowType="FullHead"/>').join('')+
 tx(61,150,97,fields[0][0])+tx(62,150,122,fields[0][1])+
 '<group id="73"><group id="75">'+tx(63,334,97,fields[1][0],'Center')+'</group></group>'+
 '<group id="74">'+tx(64,334,122,fields[1][1],'Center')+'</group>'+
 '<group id="80"><t id="81" p="460 38" CaptionFont="4" CaptionSize="12" CaptionFace="2" CaptionColor="3" CaptionJustification="Right" CaptionLineHeight="16"><s>Scheme 1\n</s><s face="0">Two-step sequence</s></t></group>'+
 '<scheme id="2">'+steps.map(([f,g,a,b,d,m],i)=>'<step id="'+(8+i)+'" ReactionStepReactants="'+(f+500)+'" ReactionStepProducts="'+(g+500)+'" ReactionStepArrows="'+a+'" ReactionStepObjectsAboveArrow="'+b+'" ReactionStepObjectsBelowArrow="'+d+'" ReactionStepAtomMap="'+m.join(' ')+'"/>').join('')+'</scheme></page></CDXML>';
const fmt=(font,face,size,color)=>c(u(font),u(face),u(size*20),u(color));
const cdx=c(Buffer.from('VjCD0100'),l(0x01020304),l(0),l(0),u(0),ob(0,0,
 pr(256,c(u(0),u(2),...fonts.map(([i,n])=>c(u(i),u(1252),u(n.length),Buffer.from(n))))),
 pr(768,c(u(3),...[65535,65535,65535,0,0,0,7864,17039,30146].map(u))),
 pr(2053,xy(18)),pr(2059,fmt(3,97,10,4)),pr(2060,Buffer.of(1)),
 ob(1,1,...parts.map(([id,x,k])=>ob(2,id+500,ob(3,id,...nodes(id,x,k).map(([n,x,y,z])=>ob(4,n,pr(512,xy(y,x)),pr(1026,u(z)))),
 ...bonds(id,k).map(([n,b,e,v])=>ob(5,n,pr(1540,l(b)),pr(1541,l(e)),pr(1536,u(v))))))),
 ...ar.map(([id,x,h])=>ob(7,id,pr(516,xy(105,h,105,x)),pr(2560,u(1)),pr(2562,u(2)))),
 t(61,150,97,fields[0][0]),t(62,150,122,fields[0][1]),
 ob(2,73,ob(2,75,t(63,334,97,fields[1][0],'center'))),ob(2,74,t(64,334,122,fields[1][1],'center')),
 ob(2,80,ob(6,81,pr(2059,fmt(4,2,12,3)),pr(2060,Buffer.of(255)),pr(1799,u(320)),
 pr(512,xy(38,460)),pr(1792,c(u(1),u(9),fmt(4,0,12,3),Buffer.from('Scheme 1\rTwo-step sequence'))))),
 ob(13,2,...steps.map(([f,g,a,b,d,m],i)=>ob(14,8+i,pr(3073,l(f+500)),pr(3074,l(g+500)),pr(3076,l(a)),pr(3077,l(b)),pr(3078,l(d)),pr(3072,c(...m.map(l)))))),
 )),u(0));
// Single ten-membered ring, one crossing and two opposite Z orders.
const vertices=[[-32,-13],[-13,-13],[13,13],[32,13],[43,0],[32,-13],[13,-13],[-13,13],[-32,13],[-43,0]];
const ring=(s=1)=>{
 const peer=i=>i===1?26:i===6?21:0,z=i=>s*(i===1?29567:-21763);
 const xml='<CDXML BondLength="20"><page id="35"><fragment id="33">'+
  vertices.map(([x,y],i)=>'<n id="'+(1+i)+'" p="'+(x+50)+' '+(y+50)+'" Element="6"/>').join('')+
  vertices.map((_,i)=>'<b id="'+(20+i)+'" B="'+(i+1)+'" E="'+((i+1)%10+1)+'" Order="1"'+(peer(i)?' Z="'+z(i)+'" CrossingBonds="'+peer(i)+'"':'')+'/>').join('')+
  '</fragment></page></CDXML>';
 const cdx=c(Buffer.from('VjCD0100'),l(0x01020304),l(0),l(0),u(0),ob(0,0,pr(2053,xy(20)),
  ob(1,35,ob(3,33,...vertices.map(([x,y],i)=>ob(4,i+1,pr(512,xy(y+50,x+50)),pr(1026,u(6)))),
   ...vertices.map((_,i)=>ob(5,i+20,pr(1540,l(i+1)),pr(1541,l((i+1)%10+1)),pr(1536,u(1)),...(peer(i)?[pr(10,u(z(i))),pr(1550,l(peer(i)))]:[])))
  ))),u(0));
 return {xml,cdx};
};
const gbk=c(Buffer.from('VjCD0100'),l(0x01020304),l(0),l(0),u(0),ob(0,0,
 pr(256,c(u(0),u(1),u(4),u(936),u(6),Buffer.from('SimSun'))),
 pr(2059,fmt(4,1,11,3)),ob(1,1,ob(6,4,pr(512,xy(40,30)),pr(1792,c(u(0),Buffer.from('b7b4d3a62031','hex')))),
  ob(6,5,pr(512,xy(60,30)),pr(1792,c(u(1),u(4),fmt(4,0,11,3),Buffer.from('b7b4d3a62032','hex'))))
 )),u(0));

probe(async({p,frame,closeSavedTab,waitForStartupRecovery})=>{
  await waitForStartupRecovery();
  p.setDefaultTimeout(16000);
  assert(await p.evaluate(()=>!be.desktop&&!navigator.clipboard));
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const ready=async()=>{
    await p.waitForFunction(()=>a.tabs.available()&&!a.ui.modal&&!a.tabs.active.pendingFileSave&&!a.history.pending);
    await frame();
  };
  const neutral=async()=>{await key('Escape');await key('v');await key('Control+0');await key('Escape');await p.mouse.move(0,0);await frame();};
  const open=async(input,n=12)=>{
    if(await p.evaluate(()=>!a.doc.isEmpty()))await key('Control+n');
    await ready();
    await p.waitForFunction(()=>a.doc.isEmpty());
    const choose=p.waitForEvent('filechooser');await key('Control+o');await(await choose).setFiles(input);
    await p.waitForFunction(n=>n?a.doc.atoms.size===n:a.doc.texts.size===2,n);
    await ready();await neutral();
  };
  const ok=p.locator('.dialog .dfoot .primary');
  const save=async(fmt,checks=[])=>{
    await ready();await key('Escape');
    if(fmt){
      await key('Control+e');await p.locator('#export-format').selectOption(fmt);await frame();
      if(checks.length){
        const check=p.locator('.dialog .exchange-check');
        await check.locator('summary').click();
        await check.locator('[data-key=atoms]').waitFor();
        for(const k of checks)
          assert.equal(await check.locator('[data-key='+k+'].ex-same').count(),1,fmt+' '+k+' '+await check.innerText());
      }
    }
    const event=p.waitForEvent('download');
    if(fmt)await ok.click();else await key('Control+Shift+s');
    const bytes=fs.readFileSync(await (await event).path());
    await ready();return file('edited.'+(fmt||'chemdoc'),bytes);
  };
  const form=async index=>{
    await key('Escape');
    const point=await p.evaluate(index=>{
      const e=a.editor,r=[...a.doc.arrows.values()].sort((a,b)=>a.x1-b.x1)[index];
      const rect=e.svg.getBoundingClientRect(),q=e.toScreen({x:(r.x1+r.x2)/2,y:(r.y1+r.y2)/2});
      return [rect.left+q.x,rect.top+q.y];
    },index);
    await p.mouse.click(...point);await frame();
    await p.locator('.condition-open').click();
    return Promise.all(['above','below'].map(side=>p.locator('#condition-'+side+'-note').inputValue()));
  };
  const route=async(edited=false)=>{
    const result=await p.evaluate(()=>{
      const d=a.doc,s=a.editor.currentScene();
      const captions=[...d.texts.values()].filter(t=>t.arrowAnchor),title=[...d.texts.values()].find(t=>!t.arrowAnchor);
      const runs=t=>s.textGeom.get(t.id).items;
      return {
        size:[d.atoms.size,d.bonds.size,d.arrows.size,d.texts.size,d.arrowCaptions.size],
        steps:[...d.arrows.values()].map(r=>r.rxn.map(rows=>rows.map(([id,n])=>d.atoms.get(id).el+n).sort())),
        text:captions.map(t=>t.text).sort(),
        aligned:captions.every(t=>t.align==='center'&&runs(t).every(m=>m.bold&&!m.italic&&m.c==='#1f4275')),
        subs:captions.flatMap(t=>runs(t).filter(m=>m.script==='sub').map(m=>m.s)).sort(),
        title:[title.align,title.lineHeight,...runs(title).map(m=>[m.s,m.font,m.bold,m.italic,m.size,m.c])],
        smiles:io.identifiers(d).smiles
      };
    });
    assert.deepEqual(result.size,[12,9,2,5,4]);assert.equal(result.smiles,'CC=O.CCO.CCOC(C)=O');
    const m=['C1','C2','O3'];
    assert.deepEqual(result.steps,[[m,[],m],[m,[],['C0','C0','C1','C2','O0','O3']]]);
    assert.deepEqual(result.text,['Ac2O',edited?'Et3N, 2 h':'Et3N, 1 h','MeOH, 0 °C','NaBH4']);
    assert(result.aligned);assert.deepEqual(result.subs,['2','3','4']);
    assert.deepEqual(result.title,['right',16/12,['Scheme 1','Times New Roman',false,true,12,'#000000'],
      ['Two-step sequence','Times New Roman',false,false,12,'#000000']]);
  };
  await open(file('old-encoding.cdx',gbk),0);
  assert.deepEqual(await p.evaluate(()=>[...a.doc.texts.values()].map(t=>t.text)),['反应 1','反应 2']);
  for(const [input,other] of [[file('route.cdx',cdx),'cdxml'],[file('route.cdxml',xml),'cdx']]){
    await open(input);await route();
    assert.deepEqual(await form(0),fields[0]);assert.deepEqual(await form(1),fields[1]);
    await p.locator('#condition-below-note').fill('Et3N, 2 h');await ok.click();await ready();await neutral();
    await route(true);await key('Control+z');await route();await key('Control+y');await route(true);
    const native=await save(),alt=await save(other,['conditions','texts','typography','positions','participants','assigned','graph']);
    await closeSavedTab();await open(native);await route(true);await open(alt);await route(true);
    assert.deepEqual(await form(0),fields[0]);assert.deepEqual(await form(1),['Ac2O','Et3N, 2 h']);
    await neutral();
  }

  // Preserve text-only wrappers, but never guess at the contents of a
  // compound group. Count the resolved caption, not the source alias.
  const aliases=await p.evaluate(async xml=>{
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const count=input=>cdxmlDrawing(input).doc.arrowCaptions.size;
    const top=id=>'ReactionStepObjectsAboveArrow="'+id+'"';
    return [
      count(xml.replace(top(73),top('73 75 63'))),
      count(xml.replace(top(61),top(63))),
      count(xml.replace('<group id="75">','<group id="75"><t id="90" p="331 83"><s>Note</s></t>')),
      count(xml.replace('<group id="75">','<group id="75"><graphic id="90" GraphicType="Line" BoundingBox="280 85 390 85"/>')),
      count(xml.replace(top(73),top('61 63'))),
      count(xml.replace('<t id="81"','<t id="63"'))
    ];
  },xml);
  assert.deepEqual(aliases,[4,2,3,3,2,3]);
  // A hand-entered worksheet supplies explicit roles to an otherwise
  // unassigned arrow. Matching roles and missing numeric rows are distinct.
  const worksheet=await p.evaluate(async xml=>{
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const {docToCdxml}=await import('./js/cdxml.js'),{cdxmlToCdx}=await import('./js/cdx.js');
    const {prepareExchangeCheck,chemicalLoss}=await import('./js/exchange.js');
    const {exportScope}=await import('./js/exporter.js');
    const {readMeasurements}=await import('./js/worksheet-data.js');
    const d=cdxmlDrawing(xml).doc,rows=[];
    for(const r of d.arrows.values()){
      for(const [i,role] of [[0,'in'],[2,'out']]){
        rows.push({step:r.id,role,ids:r.rxn[i].map(([id])=>id),coeff:'1',amount:'10',unit:'mmol',purity:'100',strength:''});
      }
      delete r.rxn;
    }
    d.measurements=readMeasurements(d,rows);d.touch();
    const collect=fmt=>{
      const check=prepareExchangeCheck(d,exportScope({doc:d},false),fmt),src=docToCdxml(d);
      const inspect=s=>{
        const r=check(fmt==='cdx'?cdxmlToCdx(s):s);
        const {before,after,state}=r.rows.find(t=>t.key==='participants');
        const amount=r.rows.find(t=>t.key==='measurements');
        return [before,after,state,amount.state,chemicalLoss(r,fmt)];
      };
      const reversed=src.replace(/ReactionStepReactants="(\d+)" ReactionStepProducts="(\d+)"/,
        'ReactionStepReactants="$2" ReactionStepProducts="$1"');
      return [inspect(src),inspect(reversed)];
    };
    const ok=collect('cdxml'),binary=collect('cdx');
    d.measurements.values().next().value.stamp='stale';
    const stale=collect('cdxml')[0];
    return {ok,binary,stale};
  },xml);
  assert.deepEqual(worksheet.ok,[[2,2,'same','changed',false],[2,2,'changed','changed',true]]);
  assert.deepEqual(worksheet.binary,worksheet.ok);
  assert.deepEqual(worksheet.stale,[1,1,'same','changed',false]);
  const controls=await p.evaluate(async()=>{
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js'),{docToCdxml}=await import('./js/cdxml.js');
    const {prepareExchangeCheck,exportConcern}=await import('./js/exchange.js');
    const {exportScope}=await import('./js/exporter.js');
    const {cdxmlToCdx,cdxToCdxml}=await import('./js/cdx.js');
    const {layoutText}=await import('./js/caption-layout.js');
    const d=a.doc,check=prepareExchangeCheck(d,exportScope({doc:d},false),'cdxml'),source=docToCdxml(d);
    const inspect=(file,key='conditions')=>{
      const result=check(file),row=result.rows.find(r=>r.key===key);
      return [row.before,row.after,row.state,exportConcern(result)];
    };
    const same=inspect(source),detached=inspect(source.replace(/ ReactionStepObjectsAboveArrow="\d+"/,'')),
      swapped=inspect(source.replace(/ReactionStepObjectsAboveArrow="(\d+)" ReactionStepObjectsBelowArrow="(\d+)"/,
        'ReactionStepObjectsAboveArrow="$2" ReactionStepObjectsBelowArrow="$1"')),
      font=inspect(source.replaceAll('Times New Roman','Georgia'),'typography');
    const mixed=[];
    for(const text of ['<s>Table </s><s font="3" face="1" size="10">1</s>',
      '<s font="3" face="1" size="10">A</s><s> control</s>',
      '<s face="97">H2O</s><s face="0"> L1</s>',
      '<s face="1" size="-1">A</s><s face="0">B</s>']){
      const raw='<CDXML CaptionFont="-1" CaptionSize="-1"><fonttable><font id="3" name="Arial"/></fonttable>'+
        '<page><t id="4" CaptionSize="10" p="100 40">'+text+'</t></page></CDXML>';
      const out=cdxmlDrawing(cdxToCdxml(cdxmlToCdx(raw))).doc;
      mixed.push(layoutText(out,[...out.texts.values()][0]).items.map(r=>[r.s,r.bold,r.script]));
    }
    const typed=cdxmlDrawing(source).doc,t=[...typed.texts.values()].find(t=>t.text==='NaBH4');
    t.text='H_{2}O, NaCl';t.parts=[6,4,0];t.chem=true;t.maxWidth=31;delete t.runs;typed.touch();
    typed.addText(92,21,'产率 87% / yield',{font:'Times New Roman',size:9});
    const verify=prepareExchangeCheck(typed,exportScope({doc:typed},false),'cdxml');
    const visible=docToCdxml(typed);
    const fields=xml=>verify(xml).rows.find(r=>r.key==='conditions').state;
    const signs='<CDXML CaptionFont="4"><fonttable><font id="3" name="Arial"/><font id="4" name="Symbol"/></fonttable>'+
      '<page><t id="5" p="30 40"><s>ab</s><s font="3">P</s></t></page></CDXML>';
    const symbol=s=>[...cdxmlDrawing(s).doc.texts.values()][0].text;
    return {same,detached,swapped,font,mixed,preserved:fields(visible),
      symbols:[symbol(signs),symbol(cdxToCdxml(cdxmlToCdx(signs)))],
      fallback:verify(visible).rows.find(r=>r.key==='typography').state,
      lost:fields(visible.replace(/<objecttag [^>]*Name="\/OpenDraw\/ConditionV1"[^>]*\/>/g,''))};
  });
  assert.deepEqual(controls.same.slice(0,3),[4,4,'same']);
  assert.deepEqual(controls.detached,[4,3,'changed',true]);
  assert.deepEqual(controls.swapped,[4,4,'changed',true]);
  assert.deepEqual(controls.font,[5,5,'changed',true]);
  assert.deepEqual([controls.preserved,controls.lost],['same','changed']);
  assert.deepEqual(controls.symbols,['αβP','αβP']);
  assert.equal(controls.fallback,'same');
  assert.deepEqual(controls.mixed,[
    [['Table ',false,'normal'],['1',true,'normal']],
    [['A',true,'normal'],[' control',false,'normal']],
    [['H',true,'normal'],['2',true,'sub'],['O',true,'normal'],[' L1',false,'normal']],
    [['A',true,'normal'],['B',false,'normal']]
  ]);

  // Ctrl+J, in isolated page memory only. The edited conditions must
  // remain editable; the preview must agree with the actual object.
  const clipboard=await p.evaluate(async()=>{
    if(be.desktop||navigator.clipboard)throw Error('An isolated browser context is required');
    window.nativeDescriptor=Object.getOwnPropertyDescriptor(be,'desktop');
    Object.defineProperty(be,'desktop',{configurable:true,value:true});
    be.oleStatus=async()=>({Registered:true,Supported:true,Current:true});
    be.copyOle=async data=>{window.oleReceipt=data;};a.ui.oleCopied=async()=>{};
    return true;
  });
  assert(clipboard);await key('Control+j');await p.waitForFunction(()=>!!window.oleReceipt);
  const receipt=await p.evaluate(async()=>{
    const {doc,emf,fragment}=window.oleReceipt;
    const {parseDrawingText}=await import('./js/native-file.js');
    const {makeEmf,exportScope}=await import('./js/exporter.js');
    const body=D.fromJSON(parseDrawingText(doc)),piece=D.fromJSON(JSON.parse(fragment));
    const preview=makeEmf(body,exportScope({doc:body},false),{mono:!body.settings.atomColors});
    const read=d=>[d.atoms.size,d.arrows.size,d.arrowCaptions.size,
      [...d.texts.values()].filter(t=>t.arrowAnchor).map(t=>t.text).sort()];
    if(window.nativeDescriptor)Object.defineProperty(be,'desktop',window.nativeDescriptor);else delete be.desktop;
    return [read(body),read(piece),preview.length===emf.length&&preview.every((n,i)=>emf[i]===n)];
  });
  assert.deepEqual(receipt[0],[12,2,4,['Ac2O','Et3N, 2 h','MeOH, 0 °C','NaBH4']]);
  assert.deepEqual(receipt[0],receipt[1]);assert(receipt[2]);

  const front=async()=>{
    const result=await p.evaluate(()=>{
      const d=a.doc,g=a.editor.currentScene().bondGeom,b=[...d.bonds.values()];
      const sign=b=>{const p=d.atoms.get(b.a),q=d.atoms.get(b.b);return Math.sign((q.x-p.x)*(q.y-p.y));};
      return [io.identifiers(d).smiles,d.bonds.size,b.filter(t=>g.get(t.id)?.overpass).map(sign),
        b.filter(t=>g.get(t.id)?.cutBands).map(sign),b.some(t=>t.stereo)];
    });
    const dir=result[2][0];assert.equal(Math.abs(dir),1);
    assert.deepEqual(result,['C1CCCCCCCCC1',10,[dir],[-dir],false]);
    return dir;
  };
  for(const [input,dir,other] of [[file('cross.cdxml',ring(1).xml),1,'cdx'],[file('cross.cdx',ring(-1).cdx),-1,'cdxml']]){
    await open(input,10);assert.equal(await front(),dir);
    const [point,id]=await p.evaluate(()=>{
      const e=a.editor,[id,b]=[...e.currentScene().bondGeom].find(([,q])=>q.overpass);
      const r=e.svg.getBoundingClientRect(),q=e.toScreen({x:(b.a.x+b.b.x)/2,y:(b.a.y+b.b.y)/2});
      return [[r.left+q.x,r.top+q.y],id];
    });
    await p.mouse.move(...point);await frame();await p.mouse.click(...point);await frame();
    assert.deepEqual(await p.evaluate(()=>[...a.editor.sel.bonds]),[id]);
    await p.locator('#menubar button').getByText('对象',{exact:true}).click();await frame();
    await p.locator('#popups .mi-label').getByText('置于底层',{exact:true}).click();await frame();await neutral();
    assert.equal(await front(),-dir);
    await key('Control+z');assert.equal(await front(),dir);
    await key('Control+y');assert.equal(await front(),-dir);
    const native=await save(),alt=await save(other,['graph','crossings']);
    await closeSavedTab();await open(native,10);assert.equal(await front(),-dir);
    await open(alt,10);assert.equal(await front(),-dir);
  }
  const crossing=await p.evaluate(async source=>{
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js'),{docToCdxml}=await import('./js/cdxml.js');
    const {cdxmlToCdx,cdxToCdxml}=await import('./js/cdx.js');
    const {crossingPairs}=await import('./js/bond-crossings.js'),{buildScene}=await import('./js/render.js');
    const parse=s=>cdxmlDrawing(s).doc;
    const assigned=s=>[...parse(s).bonds.values()].filter(b=>b.crossingOrder).length;
    const z=/ Z="-?\d+"/g,links=/ CrossingBonds="\d+"/g;
    const d=parse(source),pair=crossingPairs(buildScene(d))[0];
    d.bonds.get(pair.front).crossingOrder=2147483647;
    d.bonds.get(pair.rear).crossingOrder=-2147483647;
    const raw=cdxToCdxml(cdxmlToCdx(docToCdxml(d)));
    const root=new DOMParser().parseFromString(raw,'application/xml');
    const list=[...root.querySelectorAll('b[CrossingBonds]')];
    const only={atoms:new Set([...d.atoms.keys()].slice(0,5)),bonds:new Set(),texts:new Set(),arrows:new Set(),graphics:new Set()};
    for(const b of d.bondsWithin(only.atoms))only.bonds.add(b.id);
    return [assigned(source.replace(z,'')),assigned(source.replace(z,' Z="8"')),assigned(source.replace(links,'')),
      assigned(source.replace('B="2"','Display="WedgeBegin" B="2"')),
      assigned(source.replace('Order="1"','Order="1" Z="330"')),list.length,
      list.every((n,i)=>n.getAttribute('CrossingBonds')===list[1-i].getAttribute('id')),
      list.map(n=>+n.getAttribute('Z')).sort((a,b)=>a-b),
      docToCdxml(d,only).includes('CrossingBonds=')];
  },ring(1).xml);
  assert.deepEqual(crossing,[0,0,2,0,2,2,true,[-1,1],false]);
  const layers=await p.evaluate(async source=>{
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js'),{cdxmlToCdx}=await import('./js/cdx.js');
    const {exportScope}=await import('./js/exporter.js');
    const {prepareExchangeCheck,chemicalLoss,exportConcern}=await import('./js/exchange.js');
    const z=/ Z="(-?\d+)"/g;
    return ['cdx','cdxml'].map(fmt=>{
      const read=(before,after)=>{
        const doc=cdxmlDrawing(before).doc;
        const check=prepareExchangeCheck(doc,exportScope({doc},false),fmt);
        const result=check(fmt==='cdx'?cdxmlToCdx(after):after),row=result.rows.find(r=>r.key==='crossings');
        return row?[row.before,row.after,row.state,chemicalLoss(result,fmt),exportConcern(result)]:null;
      };
      const automatic=source.replace(z,'');
      const unrelated=automatic.replace('B="1"','Z="21000" B="1"');
      const same=source.replace(z,(_,n)=>' Z="'+(+n>0?7:3)+'"').replace('B="2" E="3"','B="3" E="2"');
      const flipped=source.replace(z,(_,n)=>' Z="'+(-n)+'"');
      return [read(source,same),read(source,flipped),read(source,automatic),
        read(automatic,automatic),read(unrelated,unrelated)];
    });
  },ring(1).xml);
  for(const result of layers)assert.deepEqual(result,[
    [1,1,'same',false,false],[1,1,'changed',false,true],[1,0,'changed',false,true],null,null
  ]);
  console.log('16F CDX/CDXML two-step edit, legacy GBK, text styles, readback, in-memory Ctrl+J and graphical crossing layers passed.');
},{width:1480,height:800}).catch(e=>{console.error(e);process.exitCode=1;});
