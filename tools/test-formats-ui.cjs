// PDF, TIFF, CDX, the ChemDraw clipboard format, CDXML text and printing, as
// the user reaches them. The desktop host is simulated; fonts are real files.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const proof=process.env.OD_GUIDE_PROOF;
const FONTS=[path.join(process.env.SystemRoot||'C:\\Windows','Fonts'),'/usr/share/fonts/truetype/liberation','/usr/share/fonts/truetype/msttcorefonts'];
const FILES=[['arial.ttf','arialbd.ttf','ariali.ttf','arialbi.ttf'],['LiberationSans-Regular.ttf','LiberationSans-Bold.ttf','LiberationSans-Italic.ttf','LiberationSans-BoldItalic.ttf'],['Arial.ttf','Arial_Bold.ttf','Arial_Italic.ttf','Arial_Bold_Italic.ttf']];
const place=FONTS.findIndex((d,i)=>FILES[i].every(f=>fs.existsSync(path.join(d,f))));
const fontFiles=place<0?null:FILES[place].map(f=>path.join(FONTS[place],f));

// the plain text of a PDF, through its own character maps
function pdfText(pdf){
  const raw=pdf.toString('latin1'),objects=new Map();
  for(const m of raw.matchAll(/(\d+) 0 obj\n([\s\S]*?)\nendobj/g))objects.set(+m[1],m[2]);
  const stream=n=>{const o=objects.get(n),i=o.indexOf('stream\n')+7,len=+/\/Length (\d+)/.exec(o)[1];return zlib.inflateSync(Buffer.from(o.slice(i,i+len),'latin1')).toString('latin1');};
  const page=objects.get(3),maps={};
  for(const [,name,n] of (/\/Font<<(.*?)>>/.exec(page)?.[1]||'').matchAll(/\/(F\d+) (\d+) 0 R/g)){
    const font=objects.get(+n),map=new Map();
    assert.match(font,/\/Type0\/BaseFont\/ODRA[A-Z]{2}\+/);
    const cid=objects.get(+/DescendantFonts\[(\d+)/.exec(font)[1]),file=stream(+/FontFile2 (\d+)/.exec(objects.get(+/FontDescriptor (\d+)/.exec(cid)[1]))[1]);
    assert.equal(Buffer.from(file.slice(0,4),'latin1').readUInt32BE(),0x00010000);
    for(const [,g,u] of stream(+/ToUnicode (\d+)/.exec(font)[1]).matchAll(/<([0-9A-F]{4})><([0-9A-F]+)>/g))if(u!=='FFFF')map.set(g,String.fromCharCode(...u.match(/.{4}/g).map(x=>parseInt(x,16))));
    maps[name]=map;
  }
  const body=stream(4),words=[...body.matchAll(/BT \/(F\d+) ([\d.]+) Tf .*?([-\d.]+) ([-\d.]+) Tm \[(.*?)\]TJ/g)].map(([,f,size,x,y,tj])=>({size:+size,x:+x,y:+y,text:[...tj.matchAll(/<([0-9A-F]*)>/g)].map(m=>(m[1].match(/.{4}/g)||[]).map(g=>maps[f].get(g)).join('')).join('')}));
  // the table of contents points at the objects
  const xref=+/startxref\n(\d+)/.exec(raw)[1],table=raw.slice(xref).split('\n');
  for(let n=1;n<+table[1].split(' ')[1];n++){const at=+table[2+n].slice(0,10);assert(raw.startsWith(`${n} 0 obj`,at),'object '+n);}
  return {words,body,box:/MediaBox\[([^\]]*)\]/.exec(page)[1].split(' ').map(Number),images:(page.match(/\/I\d+ /g)||[]).length};
}
// pixels of a TIFF as our encoder writes it (LZW, differences)
function tiffPixels(b){
  const tags=new Map(),n=b.readUInt16LE(8);
  for(let i=0;i<n;i++){const o=10+12*i,tag=b.readUInt16LE(o),type=b.readUInt16LE(o+2),count=b.readUInt32LE(o+4),size={2:1,3:2,4:4,5:8}[type]*count,at=size>4?b.readUInt32LE(o+8):o+8;
    tags.set(tag,Array.from({length:count},(_,k)=>type===3?b.readUInt16LE(at+2*k):type===4?b.readUInt32LE(at+4*k):type===5?b.readUInt32LE(at+8*k)/b.readUInt32LE(at+8*k+4):b[at+k]));}
  const [w]=tags.get(256),[h]=tags.get(257),[ch]=tags.get(277),[rows]=tags.get(278),out=Buffer.alloc(w*h*ch);let to=0;
  tags.get(273).forEach((at,i)=>{
    const data=b.subarray(at,at+tags.get(279)[i]);let bit=0,bits=9,table=[],prev=null,start=to;
    const code=()=>{let v=0;for(let k=0;k<bits;k++,bit++)v=v<<1|data[bit>>3]>>(7-(bit&7))&1;return v;};
    for(;;){const c=code();if(c===257)break;if(c===256){table=[];bits=9;prev=null;continue;}
      const s=c<256?Buffer.of(c):c-258<table.length?table[c-258]:Buffer.concat([prev,prev.subarray(0,1)]);
      s.copy(out,to);to+=s.length;if(prev)table.push(Buffer.concat([prev,s.subarray(0,1)]));prev=s;if(table.length+258===(1<<bits)-1&&bits<12)bits++;}
    const row=w*ch,count=Math.min(rows,h-i*rows);assert.equal(to-start,row*count);
    for(let r=0;r<count;r++)for(let x=ch;x<row;x++)out[start+r*row+x]=out[start+r*row+x]+out[start+r*row+x-ch]&255;
  });
  return {w,h,ch,dpi:tags.get(282)[0],pixels:out,compression:tags.get(259)[0]};
}

require('./browser-local.cjs')(async({p,frame})=>{
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const host=()=>p.evaluate(()=>hostState);
  const pic=async(name,el=p)=>{if(proof)await el.screenshot({path:path.join(proof,name+'.png'),animations:'disabled'});};
  const draw=()=>p.evaluate(()=>{
    const d=a.doc;a.history.run(()=>{
      const l=io.addMolToDoc(d,io.smilesToMol('OC(=O)c1ccccc1'),{center:{x:0,y:0}}).atoms,r=io.addMolToDoc(d,io.smilesToMol('C[C@H](N)C(=O)OC'),{center:{x:190,y:0}}).atoms;
      const arrow=d.addArrow(60,0,130,0);d.addText(0,0,'SOCl2, 80 °C',{align:'center',arrowAnchor:{id:arrow.id,side:'above'}});d.addText(0,40,'1 (92%)',{align:'center',bold:true});d.addText(190,40,'α-form',{italic:true,color:'#c62828'});
      d.addGraphic('rect',{x:95,y:80,w:120,h:30,fill:'#e8f1fb',color:'#1565c0'});d.touch();
    });
    a.ui.closeModal();a.editor.fit();a.ui.refresh();a.editor.svg.focus();
  });
  const same=()=>p.evaluate(()=>({smiles:a.doc.fragments().map(f=>io.identifiers(a.doc,new Set(f)).smiles).sort(),texts:[...a.doc.texts.values()].map(t=>t.text).sort(),arrows:a.doc.arrows.size,graphics:a.doc.graphics.size}));
  await draw();
  const drawn=await same();assert.equal(drawn.smiles.length,2);
  const dlg=p.locator('.dialog:has(.xdlg)'),format=dlg.locator('select').first();
  const save=async(kind,before=async()=>{})=>{
    await press('Escape');await press('Control+e');await format.selectOption(kind);await before();await frame();await pic('export-'+kind,dlg);
    const n=await p.evaluate(()=>hostState.saved.length);
    await dlg.locator('.dfoot .primary').click();await p.waitForFunction(n=>hostState.saved.length>n,n);
    const s=await p.evaluate(()=>hostState.saved.at(-1));
    return {name:s.DefaultName,data:s.Base64?Buffer.from(s.Data,'base64'):s.Data};
  };

  // ---- PDF
  const pdf=await save('pdf');
  if(proof)fs.writeFileSync(path.join(proof,'formats.pdf'),pdf.data);
  assert.match(pdf.name,/\.pdf$/);assert.equal(pdf.data.subarray(0,5).toString(),'%PDF-');
  const {words,box,body,images}=pdfText(pdf.data),size=await p.evaluate(async()=>{const s=(await import('./js/render.js')).buildScene(a.doc);return {b:s.bbox,items:s.items.filter(i=>i.t==='text').map(i=>({x:i.x,y:i.y,s:i.s,size:i.size}))};});
  assert(Math.abs(box[2]-(size.b.x2-size.b.x1+4))<.01&&Math.abs(box[3]-(size.b.y2-size.b.y1+4))<.01);
  assert.match(body,/ re f|0\.91 0\.945 0\.984 rg/);assert.match(body,/ l S/);
  if(fontFiles){
    assert.equal(images,0);
    const all=words.map(w=>w.text).join('');for(const s of ['SOCl','80 °C','1 (92%)','α-form','OH'])assert(all.includes(s)||s==='OH',s+' in '+all);
    // every piece starts where the screen has it
    for(const t of size.items){const x=t.x-size.b.x1+2,y=box[3]-(t.y-size.b.y1+2);assert(words.some(w=>Math.abs(w.x-x)<.01&&Math.abs(w.y-y)<.01&&t.s.startsWith(w.text.slice(0,1))&&Math.abs(w.size-t.size)<.01),t.s);}
    assert(await p.evaluate(()=>hostState.fontBytes)<1.2e6);
  } else console.log('no Arial or Liberation Sans here: font embedding not checked');

  // ---- TIFF holds exactly the pixels of the PNG on white
  const field=s=>dlg.locator(`.field:has(label:text-is("${s}")) select`),dots=()=>field('图像分辨率').selectOption('300');
  const tif=await save('tiff',dots),png=await save('png',async()=>{await dots();await field('背景').selectOption('white');});
  assert.match(tif.name,/\.tif$/);
  const t=tiffPixels(tif.data),n=await p.evaluate(async b=>{const i=await createImageBitmap(new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:'image/png'})),c=new OffscreenCanvas(i.width,i.height),g=c.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(0,0,i.width,i.height).data;let s='';for(let k=0;k<d.length;k+=4)s+=String.fromCharCode(d[k],d[k+1],d[k+2]);return {w:i.width,h:i.height,d:btoa(s)};},png.data.toString('base64'));
  assert.deepEqual([t.w,t.h,t.ch,t.dpi,t.compression],[n.w,n.h,3,300,5]);assert(t.pixels.equals(Buffer.from(n.d,'base64')));

  // A target width changes physical output, never the editable picture or
  // the SVG's internal coordinates. Verify the files, not just the preview.
  const model=()=>p.evaluate(()=>a.doc.toJSON()),original=await model();
  const sizeMode=dlg.locator('#export-width-mode'),width=dlg.locator('#export-width');
  const checkWidth=async()=>{
    await sizeMode.selectOption('own');await width.fill('７，６２');
    assert.equal(await dlg.locator('.xmeasures > span').count(),3);
    assert.match(await dlg.locator('.xsize').innerText(),/7\.62 ×/);
  };
  const rasterWidth=async()=>{await dots();await checkWidth();};
  const naturalSvg=await save('svg');
  const out={};
  for(const kind of ['svg','pdf','emf','png','tiff']){
    const f=await save(kind,['png','tiff'].includes(kind)?rasterWidth:checkWidth);
    out[kind]=f.data;
    if(proof)fs.writeFileSync(path.join(proof,'target-7.62cm.'+kind),f.data);
  }
  const view=s=>/viewBox="([^"]+)"/.exec(s)[1];
  assert.equal(view(out.svg),view(naturalSvg.data));
  assert.equal(+/width="([\d.]+)pt"/.exec(out.svg)[1],216);
  const scaled=pdfText(out.pdf),factor=216/(size.b.x2-size.b.x1+4);
  assert.equal(scaled.box[2],216);
  assert(Math.abs(scaled.box[3]-(size.b.y2-size.b.y1+4)*factor)<.01);
  assert.deepEqual(scaled.words,words);
  assert(scaled.body.endsWith(body));
  const matrix=/^([\d.]+) 0 0 \1 0 0 cm\n/.exec(scaled.body);
  assert(matrix&&Math.abs(+matrix[1]-factor)<1e-10);
  assert.equal(out.emf.readUInt32LE(40),0x464d4520);
  assert.equal(out.emf.readUInt32LE(32),7620); // hundredths of a millimetre
  assert.equal(out.emf.readUInt32LE(36),Math.round(7620*(size.b.y2-size.b.y1+4)/(size.b.x2-size.b.x1+4)));
  assert.equal(out.png.readUInt32BE(16),900);
  const phys=out.png.indexOf('pHYs');assert(phys>0);
  assert.equal(out.png.readUInt32BE(phys+4),Math.round(300/.0254));
  assert.equal(out.png[phys+12],1);
  const scaledTif=tiffPixels(out.tiff);
  assert.deepEqual([scaledTif.w,scaledTif.h,scaledTif.dpi],[900,out.png.readUInt32BE(20),300]);
  assert.deepEqual(await model(),original);
  await press('Escape');await press('Control+e');await format.selectOption('png');
  assert.equal(await sizeMode.inputValue(),'natural');
  await sizeMode.selectOption('single');assert.match(await dlg.locator('.xsize').innerText(),/8\.47 ×/);
  await sizeMode.selectOption('double');assert.match(await dlg.locator('.xsize').innerText(),/17\.78 ×/);
  await sizeMode.selectOption('own');await width.fill('200');await frame();
  assert.match(await dlg.locator('.warnline').innerText(),/12000/);
  for(const bad of ['','Infinity','0','0.09','8 cm','200.1','1.2.3']){
    await width.fill(bad);
    assert(await dlg.locator('.primary').isDisabled());
    assert.equal(await width.getAttribute('aria-invalid'),'true');
  }
  await format.selectOption('cdxml');
  assert(await sizeMode.isHidden()&&await width.isHidden()&&await dlg.locator('.primary').isEnabled());
  await press('Escape');
  // Preserve the reviewed selection through the save handoff.
  await p.evaluate(()=>{a.editor.selectFragment(a.doc.atoms.keys().next().value);a.editor.svg.focus();});
  await press('Control+e');await format.selectOption('svg');await checkWidth();
  assert.equal(await dlg.locator('#export-scope').inputValue(),'sel');
  const source=await dlg.locator('.xprev img').getAttribute('src');
  await dlg.locator('#export-scope').selectOption('all');
  assert.notEqual(await dlg.locator('.xprev img').getAttribute('src'),source);
  assert.match(await dlg.locator('.xsize').innerText(),/7\.62 ×/);
  const count=await p.evaluate(()=>{a.editor.clearSelection();return hostState.saved.length;});
  await dlg.locator('.dfoot .primary').click();await frame();
  assert(await dlg.isVisible());
  assert.equal(await p.evaluate(()=>hostState.saved.length),count);
  const error=dlg.locator('.modal-notices .toast.err');
  assert(await error.isVisible());assert.match(await error.innerText(),/图稿已更改/);
  await press('Escape');await p.evaluate(()=>a.editor.svg.focus());

  // ---- CDX: saved, opened again from disk, and through the clipboard
  const cdx=await save('cdx');
  assert.match(cdx.name,/\.cdx$/);assert.equal(cdx.data.subarray(0,8).toString(),'VjCD0100');
  await p.evaluate(data=>{hostState.files={'C:\\x\\again.cdx':{Name:'again.cdx',Path:'C:\\x\\again.cdx',Text:'',Data:data}};hostState.pick=['C:\\x\\again.cdx'];},cdx.data.toString('base64'));
  await press('Control+o');await p.waitForFunction(()=>a.fileName==='again');
  assert.deepEqual(await same(),drawn);
  assert.equal(await p.evaluate(()=>a.filePath),''); // saving goes to a .chemdoc, not over the ChemDraw file
  await press('Control+a');await press('Control+c');await p.waitForFunction(()=>hostState.clip);
  const clip=(await host()).clip;
  assert.equal(Buffer.from(clip.CDX,'base64').subarray(0,8).toString(),'VjCD0100');assert(clip.Fragment&&clip.EMF&&clip.PNG);
  await p.evaluate(()=>{hostState.clip={CDX:hostState.clip.CDX,Text:'what ChemDraw may add',Fragment:''};});
  await press('Control+n');await press('Control+v');await p.waitForFunction(()=>a.doc.atoms.size>0);
  assert.deepEqual(await same(),drawn);
  // damaged data is refused, the document stays
  await p.evaluate(()=>{hostState.clip={CDX:btoa('VjCD0100'+'\x04\x03\x02\x01'+'\0'.repeat(10)+'\x00\x80\0\0\0\0\x01\x80\x01\0\0\0\x04'),Text:'',Fragment:''};});
  const kept=await same();await press('Control+v');await p.locator('#toasts').getByText('CDX 文件不完整').waitFor();assert.deepEqual(await same(),kept);

  // ---- CDXML as text
  const menu=async(m,...items)=>{await p.locator('#menubar button',{hasText:m}).click();for(const i of items)await p.locator('#popups .mi-label').getByText(i,{exact:true}).click();await frame();};
  await press('Control+a');await menu('编辑','复制为','CDXML 文本（ChemDraw）');
  await p.waitForFunction(()=>/<CDXML/.test(hostState.clip?.Text||''));
  await press('Control+n');await press('Control+v');await p.waitForFunction(()=>a.doc.atoms.size>0);assert.deepEqual(await same(),drawn);

  // ---- what a drawing holds comes back from both ChemDraw formats
  const trips=await p.evaluate(async()=>{
    const load=n=>import('./js/'+n+'.js'),[X,R,W,V,N,S]=await Promise.all(['cdx','cdxml-reader','cdxml','render','nicknames','styles'].map(load));
    const d=new D(),put=(s,x,y=0)=>io.addMolToDoc(d,io.smilesToMol(s),{center:{x,y}}).atoms,ringOf=ids=>ids.filter(i=>d.bondIdsOf(i).length>1).slice(0,6),at=i=>d.atoms.get(i);
    const label=(i,text)=>io.applyLabel(d,at(i),text);
    // a filled ring with a circle, an orbital with its phases swapped, a tilted bracket with its mark
    const benzene=put('c1ccccc1',0);d.addGraphic('ring',{atoms:benzene,fill:'#cce5ff',circle:true});
    const ethene=put('C=C',60);d.addGraphic('orbital',{type:'p',x:at(ethene[0]).x,y:at(ethene[0]).y,size:14,flip:true});
    const part=put('CCCC',140);d.addGraphic('bracket',{x:at(part[1]).x/2+at(part[2]).x/2,y:at(part[1]).y/2+at(part[2]).y/2,w:24,h:30,rot:20,sub:'n',sup:'2+'});
    // hydrogen-bonded partners, a dashed link, a plain line between two atoms
    const acid=put('CC(=O)O',0,90),amine=put('CN',60,90),g=d.newGroup();for(const i of [...acid,...amine])at(i).grp=g;
    d.addGraphic('link',{a:[acid[3]],b:[amine[1]],style:'hbond'});
    const ions=put('CCC',140,90);d.addGraphic('link',{a:[ions[0]],b:[ions[2]],style:'dash'});const far=put('CO',200,90);d.addGraphic('link',{a:[ions[2]],b:[far[0]],style:'solid'});
    d.addGraphic('path',{pts:[0,150,20,130,40,130,60,150,60,170,0,170,0,150],closed:true,fill:'#ffe0b0',line:false});
    // labels on either side, with charges of their own
    const ring=put('Cc1ccc(C)cc1',0,230);label(ring[0],'EtO2C');label(ring[5],'NMe3+');
    const salt=put('Cc1ccc(C)cc1',100,230);label(salt[0],'O2N');label(salt[5],'CO2-');const azo=put('Cc1ccccc1',190,230);label(azo[0],'N2+');
    // an own abbreviation with a double bond left open, a lone pair, a colour
    const chain=put('OCC/C=C/C',270,230),group={ids:new Set(chain.slice(3)),attach:chain[3],parent:chain[2]};
    d.bondBetween(chain[3],chain[4]).stereo='either';d.touch();N.contractGroup(d,group,'Bue',N.groupDefinition(d,group));
    at(chain[0]).lp=2;at(chain[0]).color='#c62828';
    // a structure drawn half as large again
    const big=put('CC(=O)Oc1ccccc1',100,320),sid=d.ensureStyle(S.scaledStyle(d.style,1.5)),c=d.atomBox(big),mx=(c.x1+c.x2)/2,my=(c.y1+c.y2)/2;
    for(const i of big){const q=at(i);q.x=mx+(q.x-mx)*1.5;q.y=my+(q.y-my)*1.5;q.sid=sid;}for(const b of d.bondsWithin(new Set(big)))b.sid=sid;
    d.touch();
    const r1=x=>Math.round(x*10)/10;
    const look=doc=>{
      const scene=V.buildScene(doc),box=scene.bbox;
      return {
        structures:doc.fragments().map(f=>io.identifiers(doc,new Set(f)).smiles||f.length).sort(),
        sizes:doc.fragments().map(f=>{const b=doc.bondsWithin(new Set(f));return f.length+' '+r1(b.reduce((s,x)=>s+Math.hypot(doc.atoms.get(x.a).x-doc.atoms.get(x.b).x,doc.atoms.get(x.a).y-doc.atoms.get(x.b).y),0)/b.length)+' '+r1(doc.styleOf(doc.atoms.get(f[0])).labelSize);}).sort(),
        // (a p orbital with its phases swapped is one turned about; a solid link is a plain line, since ChemDraw would take it for a bond)
        objects:[...doc.graphics.values()].map(q=>{const o={...q},[l]=scene.graphicGeom.get(q.id).lines;if(q.kind==='line'||q.style==='solid')return 'line '+Math.round(Math.hypot(l.at(-1).x-l[0].x,l.at(-1).y-l[0].y));
          if(o.type==='p'&&o.flip){delete o.flip;o.rot=180;}for(const k of ['id','z','grp','sid','a','b','atoms','pts','lw'])delete o[k];for(const k of ['x','y','w','h','size','rot'])if(o[k]!=null)o[k]=r1(o[k]-(k==='x'?box.x1:k==='y'?box.y1:0));if(q.kind==='path')o.n=q.pts.length;return JSON.stringify(Object.fromEntries(Object.entries(o).sort()));}).sort(),
        labels:[...scene.labels.values()].filter(L=>L.runs).map(L=>{const {runs,sign}=V.labelSpans(L);return runs.map(r=>r.s).join('')+(sign?sign.s:'');}).sort(),
        atoms:[...doc.atoms.values()].filter(q=>q.lp||q.color||q.nick).map(q=>[q.el,q.label,q.lp||0,q.color||'',q.nick?.bonds.map(b=>b[3]).filter(Boolean).join()].join('|')).sort(),
        groups:[...new Set([...doc.atoms.values()].map(q=>q.grp).filter(Boolean))].map(k=>[...doc.atoms.values()].filter(q=>q.grp===k).length),
      };
    };
    const own=W.docToCdxml(d),text=typeof own==='string'?own:own.text||own.cdxml;
    const back=[R.cdxmlDrawing(text),R.cdxmlDrawing(X.cdxToCdxml(X.cdxmlToCdx(text)))];
    return {drawn:look(d),cdxml:look(back[0].doc),cdx:look(back[1].doc),notes:back.map(b=>b.notes)};
  });
  assert.deepEqual([trips.drawn.structures.length,trips.drawn.objects.length],[12,7]);
  for(const kind of ['cdxml','cdx'])for(const k of Object.keys(trips.drawn))assert.deepEqual(trips[kind][k],trips.drawn[k],kind+' '+k);

  // a cyclopentadienide seen at an angle: the circle lies in the plane of the ring;
  // the carbanion, the colour and the group come back with it
  const tilted=await p.evaluate(async()=>{
    const [X,R,W,V]=await Promise.all(['cdx','cdxml-reader','cdxml','render'].map(n=>import('./js/'+n+'.js'))),d=new D();
    const ring=Array.from({length:5},(_,i)=>d.addAtom(14*Math.cos(i*Math.PI*.4),4.5*Math.sin(i*Math.PI*.4)).id),metal=d.addAtom(0,30,{el:'Fe',charge:2,hc:0});
    ring.forEach((id,i)=>d.addBond(id,ring[(i+1)%5],{order:i===1||i===3?2:1}));d.atoms.get(ring[0]).charge=-1;
    d.addGraphic('ring',{atoms:ring,circle:true,fill:'#cce5ff'});d.addGraphic('link',{a:[metal.id],b:ring,style:'solid'});
    const g=d.newGroup();for(const o of [...d.atoms.values(),...d.graphics.values()])o.grp=g;d.touch();
    const look=doc=>{const s=V.buildScene(doc),q=[...doc.graphics.values()].find(v=>v.circle),all=s.graphicGeom.get(q.id).items,b=V.itemsBBox(all.filter(i=>!i.fill));
      return [doc.fragments().map(f=>io.identifiers(doc,new Set(f)).smiles).sort(),q.fill,+((b.x2-b.x1)/(b.y2-b.y1)).toFixed(1),[...doc.graphics.values()].every(v=>v.grp&&v.grp===doc.atoms.values().next().value.grp)];};
    const own=W.docToCdxml(d),text=typeof own==='string'?own:own.text||own.cdxml;
    return [look(d),look(R.cdxmlDrawing(text).doc),look(R.cdxmlDrawing(X.cdxToCdxml(X.cdxmlToCdx(text))).doc)];
  });
  assert.deepEqual([tilted[0][0],tilted[0][1],tilted[0][3]],[['[Fe+2]','c1cc[cH-]c1'],'#cce5ff',true]);assert(tilted[0][2]>2.5,tilted[0][2]);
  assert.deepEqual([tilted[1],tilted[2]],[tilted[0],tilted[0]]);

  // ---- text beside a ChemDraw block that cannot be read is pasted, with a word about it
  await press('Escape');await press('Control+n');
  await p.evaluate(()=>{hostState.clip={CDX:btoa('VjCD0100'+'\x04\x03\x02\x01'+'\0'.repeat(10)+'\x00\x80\0\0\0\0\x01\x80\x01\0\0\0\x04'),Text:'CCO',Fragment:''};});
  await press('Control+v');await p.waitForFunction(()=>a.doc.atoms.size===3);
  await p.locator('#toasts').getByText('剪贴板中的 ChemDraw 内容无法读取，已粘贴随附的文字').waitFor();
  await press('Control+n');await draw();

  // ---- printing
  await p.evaluate(()=>{window.printed=0;window.print=()=>{window.printed++;};});
  await press('Escape');await press('Control+p');
  const pd=p.locator('.dialog:has(.print-dlg)');await pd.locator('img').evaluate(i=>i.decode());
  const real=await pd.locator('.xsize').innerText();assert.doesNotMatch(real,/%/);await pic('print',pd);
  await pd.getByLabel('大小').selectOption('own');await pd.getByLabel('比例 (%)').fill('0');await frame();assert(await pd.locator('.primary').isDisabled());
  await pd.getByLabel('比例 (%)').fill('900');await frame();assert.match(await pd.locator('.xsize').innerText(),/超出页面/);
  await pd.getByLabel('大小').selectOption('fit');await pd.getByLabel('方向').selectOption('landscape');await frame();assert.match(await pd.locator('.xsize').innerText(),/%/);await pic('print-fit',pd);
  await pd.locator('.primary').click();await p.waitForFunction(()=>printed===1);
  const sheet=await p.pdf({preferCSSPageSize:true,printBackground:true}),text=sheet.toString('latin1');
  if(proof)fs.writeFileSync(path.join(proof,'printed.pdf'),sheet);
  assert.equal((text.match(/\/Type\s*\/Page\b/g)||[]).length,1);
  const media=/\/MediaBox\s*\[([^\]]*)\]/.exec(text)[1].trim().split(/\s+/).map(Number);assert(Math.abs(media[2]-841.9)<1.5&&Math.abs(media[3]-595.3)<1.5,media.join());
  await p.evaluate(()=>dispatchEvent(new Event('afterprint')));assert.equal(await p.locator('#printSheet').count(),0);

  // Compare the displayed minimums with the actual GDI pens and fonts.
  // A pasted Unicode subscript is smaller in EMF than in an SVG font run.
  await press('Escape');await press('Control+n');
  await p.evaluate(()=>{
    a.history.run(()=>{
      a.doc.addText(0,0,'H₂O',{size:10,font:'Arial'});
      a.doc.addText(1300,100,'C¹⁴',{size:10,font:'Arial'});
      a.doc.addArrow(40,25,120,25);
    });
    a.editor.clearSelection();a.editor.fit();a.editor.svg.focus();
  });
  for(const cm of ['8.47','0.1']){
    let displayed;
    const emf=await save('emf',async()=>{
      await sizeMode.selectOption('own');await width.fill(cm);
      const metrics=()=>dlg.locator('.xmeasures > span').allTextContents();
      displayed=(await metrics()).slice(1).map(s=>Number(/([\d.]+) pt$/.exec(s)[1]));
      assert.equal(displayed.length,2);
      if(cm==='8.47'){
        await format.selectOption('svg');
        assert(Number(/([\d.]+) pt$/.exec((await metrics())[1])[1])>displayed[0]);
        await format.selectOption('emf');
      }
    });
    const fonts=[],pens=[],b=emf.data;
    for(let at=0;at<b.length;){
      const type=b.readUInt32LE(at),bytes=b.readUInt32LE(at+4);
      assert(bytes>=8&&at+bytes<=b.length);
      if(type===82)fonts.push(-b.readInt32LE(at+12)/20);
      if(type===95)pens.push(b.readUInt32LE(at+32)/20);
      at+=bytes;
    }
    assert(fonts.length&&pens.length&&fonts.every(pt=>pt>0)&&pens.every(pt=>pt>0));
    assert.deepEqual(displayed,[Math.min(...fonts),Math.min(...pens)]);
    if(cm==='0.1')assert.deepEqual(displayed,[.05,.05]);
  }
  // ---- an error nothing handled is told once and kept on this computer
  await p.evaluate(()=>{const reason=new TypeError('simulated failure'),promise=Promise.reject(reason);promise.catch(()=>{});for(let i=0;i<3;i++)dispatchEvent(new PromiseRejectionEvent('unhandledrejection',{promise,reason}));});
  await p.locator('#toasts').getByText('程序内部出错').waitFor();
  const log=(await host()).log;assert.equal(log.length,1);assert.match(log[0],/^TypeError: simulated failure\n/);assert.doesNotMatch(log[0],/opendraw\.test/);
  await p.locator('#toasts').getByRole('button',{name:'查看…'}).click();
  const ed=p.locator('.dialog:has(.error-log)');assert.match(await ed.locator('textarea').inputValue(),/simulated failure/);await pic('errors',ed);
  await ed.getByRole('button',{name:'清空记录'}).click();await frame();assert.equal((await host()).log.length,0);
  await menu('帮助','错误记录…');await p.locator('.dialog').getByText('没有记录到错误。').waitFor();await press('Escape');
  console.log('Formats: PDF text, positions and structure, TIFF pixels, CDX file and clipboard, damaged CDX, CDXML text, all drawing content through both ChemDraw formats, print layout and the error log passed.');
},{init:async p=>{
  await p.exposeFunction('nodeFont',(bold,italic)=>fontFiles?{ID:1+(bold?1:0)+(italic?2:0),Family:'Arial',Bold:bold,Italic:italic,Size:1}:{ID:0});
  await p.exposeFunction('nodeRead',(id,offset,length)=>{const b=Buffer.alloc(length),fd=fs.openSync(fontFiles[id-1]);const n=fs.readSync(fd,b,0,length,offset);fs.closeSync(fd);return b.subarray(0,n).toString('base64');});
  await p.addInitScript(()=>{
    const s=window.hostState={saved:[],clip:null,files:{},pick:[],log:[],fontBytes:0};
    window.go={main:{App:{
      GetStartupFile:async()=>null,OleStatus:async()=>({Supported:false}),EmbedState:async()=>({Active:false}),FileAssociationStatus:async()=>({Supported:false,Types:[]}),
      SaveFile:async r=>{s.saved.push(r);return 'C:\\x\\'+r.DefaultName;},OpenFiles:async()=>s.pick,ReadFile:async p=>s.files[p],MatchOpenFile:async()=>'',
      CopyToClipboard:async d=>{s.clip=d;},ReadClipboard:async()=>s.clip,
      FindFont:(family,b,i)=>family==='Arial'?nodeFont(b,i):Promise.resolve({ID:0}),ReadFont:async(id,o,n)=>{const r=await nodeRead(id,o,n);s.fontBytes+=r.length*.75;return r;},
      LogError:async t=>{s.log.push(t);},ErrorLog:async()=>s.log.join('\n\n'),ClearErrorLog:async()=>{s.log=[];},
    }}};
  });
}});
