// Companion to test-exchange-16e-ui.cjs. Synthetic documents only.
// Hand-pack both versions of the failed reaction mark independently
// of OpenDraw's CDX converter. No native ChemDraw or Office process.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs'),out=process.env.OD_EXCHANGE_PROOF;
if(out)fs.mkdirSync(out,{recursive:true});
const keep=(name,data)=>{if(out)fs.writeFileSync(path.join(out,name),data);};
const u16=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b;};
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n>>>0);return b;};
const prop=(tag,bytes)=>Buffer.concat([u16(tag),u16(bytes.length),bytes]);
const object=(tag,id,...parts)=>Buffer.concat([u16(tag),u32(id),...parts,u16(0)]);
const coord=(...v)=>Buffer.concat(v.map(n=>u32(n*65536)));
const cdx=(...objects)=>Buffer.concat([Buffer.from('VjCD0100'),u32(0x01020304),Buffer.alloc(10),
  object(0x8000,0,object(0x8001,1,...objects)),u16(0)]);
const modern=object(0x8021,10,prop(0x0207,coord(90,50,0)),prop(0x0208,coord(10,50,0)),prop(0x0a35,u16(2)));
const legacy=(kind,alias)=>object(0x8007,11,prop(0x0204,coord(50,90,50,10)),prop(0x0a00,u16(1)),
  prop(0x0a02,u16(kind)),...(alias?[prop(0x0013,u32(10))]:[]));
const pair=legacy(0x42,true);
const report={binary:{},groups:{}};

// Asymmetric group: the O and C ends must stay distinguishable even
// though both orientations have the same formula and atom count. Both
// port nodes and outer bonds are listed in reverse physical XML order.
function linker(order='101 102',conn='12 13',a='',b=''){
  return '<CDXML BondLength="24"><page><fragment id="18"><n id="1" p="10 30"/>'+
    '<n id="2" p="34 30" NodeType="Fragment" BondOrdering="'+order+'"><fragment id="5" ConnectionOrder="'+conn+'">'+
    '<n id="10" p="34 30"/><n id="11" p="58 30" Element="8"/>'+
    '<n id="13" NodeType="ExternalConnectionPoint" p="82 30"/><n id="12" NodeType="ExternalConnectionPoint" p="10 30"/>'+
    '<b id="21" B="10" E="11"/><b id="22" B="12" E="10"/><b id="23" B="13" E="11"/></fragment>'+
    '<t LabelAlignment="Left"><s>CH2O</s></t></n><n id="3" p="82 30" Element="9"/>'+
    '<b id="102" B="2" E="3" '+b+'/><b id="101" B="1" E="2" '+a+'/></fragment></page></CDXML>';
}
const end='EndExternalNum="1"',begin='BeginExternalNum="2"';
const point=(xml,C,O)=>xml.replace('id="12" NodeType','id="12" ExternalConnectionNum="'+C+'" NodeType')
  .replace('id="13" NodeType','id="13" ExternalConnectionNum="'+O+'" NodeType');
const good={both:linker(),reversed:linker('102 101','13 12'),swapped:linker('102 101'),
  inner:point(linker(undefined,''),1,2),innerC:point(linker(undefined,''),1,0),innerO:point(linker(undefined,''),0,2),
  mixed:point(linker('','',end,begin),1,0),reordered:point(linker('102 101','13 12',end,begin),1,2),
  numbered:linker('',undefined,end,begin),partial:linker('',undefined,end),second:linker('',undefined,'',begin)};
const bad={stale:linker('101 999 102'),nonBond:linker('101 21'),badID:linker('101 x 102'),repeat:linker('101 101'),
  duplicateNode:point(linker(undefined,''),1,1),wrongNumber:point(linker('','',end,begin),1,3),
  missing:linker(undefined,'12'),duplicate:linker(undefined,'12 12'),dangling:linker(undefined,'12 999'),
  conflict:linker('102 101',undefined,end),outOfRange:linker('',undefined,'EndExternalNum="3"'),
  sameEnd:linker('',undefined,end,'BeginExternalNum="1"')};

probe(async({p,frame,waitForStartupRecovery})=>{
  await waitForStartupRecovery();
  p.setDefaultTimeout(12000);
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const load=async(name,data,fresh=true)=>{
    if(fresh&&!await p.evaluate(()=>a.doc.isEmpty()))await key('Control+n');
    await p.waitForFunction(()=>a.tabs.available());
    const event=p.waitForEvent('filechooser');await key('Control+o');
    await(await event).setFiles({name,mimeType:'application/octet-stream',buffer:Buffer.from(data)});
    await frame();keep(name,data);
  };
  for(const [name,data] of Object.entries({'modern-first':cdx(modern,pair),'legacy-first':cdx(pair,modern),
    'cross-only':cdx(legacy(0x40)),'combined':cdx(legacy(0x42)),'ordinary':cdx(legacy(2))})){
    await load(name+'.cdx',data);
    await p.waitForFunction(()=>a.doc.arrows.size===1&&a.tabs.available());
    await key('Control+0');await key('Escape');
    const kind=name==='ordinary'?'arrow':'noreact';
    const got=await p.evaluate(async()=>{
      const R=await import('./js/cdxml-reader.js'),W=await import('./js/cdxml.js'),X=await import('./js/cdx.js');
      const xml=W.docToCdxml(a.doc);
      return [a.doc,D.fromJSON(a.doc.toJSON()),R.cdxmlDrawing(xml).doc,R.cdxmlDrawing(X.cdxToCdxml(X.cdxmlToCdx(xml))).doc]
        .map(d=>[d.arrows.size,d.graphics.size,[...d.arrows.values()][0]?.kind]);
    });
    assert.deepEqual(got,Array(4).fill([1,0,kind]),name);report.binary[name]=got;
    if(out&&name==='modern-first')await p.screenshot({path:path.join(out,name+'.png')});
  }
  console.log('Independent CDX inputs: 0x0040, 0x0042, both alias orders and a plain arrow preserved after native, CDXML and CDX round trips.');
  await load('partial-linker.cdxml',good.partial);
  await p.waitForFunction(()=>a.doc.atoms.size===3&&a.tabs.available());
  await key('Control+0');await key('Escape');
  assert.equal(await p.evaluate(()=>io.identifiers(a.doc).smiles),'CCOF');
  await key('Control+a');await key('ArrowRight');
  const state=()=>p.evaluate(()=>[a.tabs.active.id,a.tabs.items.length,a.dirty,JSON.stringify(a.doc.toJSON())]);
  const before=await state();assert(before[2]);
  const malformed=cdx(object(0x8003,3,prop(0x0505,Buffer.concat([u32(99),u16(2)]))));
  for(const [name,payload] of [['repeat-port.cdxml',bad.duplicate],['truncated-order.cdx',malformed]]){
    await load(name,payload,false);
    await p.waitForFunction(message=>document.querySelector('#toasts').innerText.includes(message),
      name.endsWith('.cdx')?'CDX 文件不完整或已损坏':'无法打开 '+name);
    assert.deepEqual(await state(),before,name);
  }
  if(out)await p.screenshot({path:path.join(out,'refused-linker.png')});
  await key('Control+z');
  assert.equal(await p.evaluate(()=>io.identifiers(a.doc).smiles),'CCOF');
  // Use the actual selected-bond export. Opening only the left or right
  // part of –CH2O– must not silently reconnect through the other port.
  await p.mouse.move(2,2);await p.locator('#toasts .toast.err').first().waitFor({state:'detached',timeout:17000});
  const cuts=[];
  for(const [side,identity] of [['carbon','CCO'],['oxygen','COF']]){
    await key('Escape');
    const target=await p.evaluate(async side=>{
      const e=a.editor,d=a.doc,r=e.svg.getBoundingClientRect(),scene=(await import('./js/render.js')).buildScene(d);
      const b=[...d.bonds.values()].find(b=>[d.atoms.get(b.a),d.atoms.get(b.b)].some(t=>t.el==='F')===(side==='oxygen'));
      const {p,q}=scene.bondGeom.get(b.id).main;
      const mid={x:(p.x+q.x)/2,y:(p.y+q.y)/2},h=e.hitTest(mid),pt=e.toScreen(mid);
      if(h?.type!=='bond'||h.id!==b.id)throw Error('No usable bond target in '+side);
      return [r.left+pt.x,r.top+pt.y];
    },side);
    await p.mouse.click(...target);await frame();
    assert.equal(await p.evaluate(()=>a.editor.sel.bonds.size),1);
    for(const type of ['cdxml','cdx']){
      await key('Control+e');await p.locator('#export-format').selectOption(type);await frame();
      assert.equal(await p.locator('.dialog select:has(option[value="sel"])').inputValue(),'sel');
      const wait=p.waitForEvent('download');await p.locator('.dialog .dfoot .primary').click();
      const file=await wait;cuts.push([side+'.'+type,fs.readFileSync(await file.path()),identity]);
      await p.waitForFunction(()=>a.tabs.available()&&!a.ui.modal);
    }
  }
  report.cuts={};
  for(const [name,data,identity] of cuts){
    await load(name,data);
    await p.waitForFunction(()=>a.doc.atoms.size===2&&a.tabs.available());
    const actual=await p.evaluate(()=>io.identifiers(a.doc).smiles);
    assert.equal(actual,identity,name);report.cuts[name]=actual;
  }
  report.groups=await p.evaluate(async({good,bad})=>{
    const R=await import('./js/cdxml-reader.js'),W=await import('./js/cdxml.js'),X=await import('./js/cdx.js');
    const convert=x=>X.cdxToCdxml(X.cdxmlToCdx(x)),read=x=>R.cdxmlDrawing(x).doc;
    const result={};
    for(const [name,src] of Object.entries(good)){
      const doc=read(src),xml=W.docToCdxml(doc);
      result[name]=[doc,read(convert(src)),D.fromJSON(doc.toJSON()),read(xml),read(convert(xml))].map(d=>io.identifiers(d).smiles);
    }
    for(const [name,src] of Object.entries(bad))result[name]=[src,convert(src)].map(x=>{
      try{read(x);return false;}catch(e){return /CDXML 内容无效/.test(e.message);}
    });
    return result;
  },{good,bad});
  for(const name of Object.keys(good))assert.deepEqual(report.groups[name],Array(5).fill(name==='swapped'?'COCF':'CCOF'),name);
  for(const name of Object.keys(bad))assert.deepEqual(report.groups[name],[true,true],name);
  console.log('Multi-port labels: '+Object.keys(good).length+' valid mappings, '+Object.keys(bad).length+' invalid mappings, both one-sided selections, unsaved drawing and undo retained on invalid file opens.');
  // Selection must cut the actual graph. OpenDraw previously read
  // orphan ports leniently, hiding surplus ECPs from a self round trip.
  report.boundaries=await p.evaluate(async raw=>{
    const [R,W,X,C]=await Promise.all(['cdxml-reader','cdxml','cdx','chem'].map(k=>import('./js/'+k+'.js')));
    const rows=[];
    function check(d,ids,expect,ports) {
      const only={atoms:new Set(ids),bonds:new Set(d.bondsWithin(new Set(ids)).map(b=>b.id)),
        texts:new Set(),graphics:new Set(),arrows:new Set()};
      const was=JSON.stringify(d.toJSON()),xml=W.docToCdxml(d,only);
      for(const source of [xml,X.cdxToCdxml(X.cdxmlToCdx(xml))]){
        const tree=new DOMParser().parseFromString(source,'application/xml'),back=R.cdxmlDrawing(source).doc;
        rows.push([expect,ports,io.identifiers(back)?.smiles,tree.querySelectorAll('[NodeType=ExternalConnectionPoint]').length,
          JSON.stringify(d.toJSON())===was,[...C.analyze(back).info.values()].every(i=>!i.err)]);
      }
    }
    for(const [label,number,expected] of [
      ['CH2O',8,['CCO','COF','CO']],['CH2NH',7,['CCN','CNF','CN']],
      ['CH2S',16,['CCS','CSF','CS']],['Qx',8,['CCO','COF','CO']]]){
      const d=R.cdxmlDrawing(raw.replace('CH2O',label).replace('Element="8"','Element="'+number+'"')).doc;
      const [l,a,r]=[...d.atoms.values()].sort((a,b)=>a.x-b.x);
      check(d,[a.id,l.id],expected[0],1);check(d,[a.id,r.id],expected[1],1);check(d,[a.id],expected[2],0);
    }
    for(const [el,extra,expected] of [['O',{},'CO'],['N',{},'CN'],['O',{hc:0,cdAutoH:0},'CO'],
      ['N',{iso:15},'C[15NH2]'],['N',{charge:1},'C[NH3+]']]){
      const d=new D(),l=d.addAtom(0,0),a=d.addAtom(20,0,{el,...extra}),r=d.addAtom(40,0);
      d.addBond(l.id,a.id);d.addBond(a.id,r.id);d.touch();
      check(d,[l.id,a.id],expected,0);
    }
    return rows;
  },good.partial);
  for(const [expected,ports,...actual]of report.boundaries)assert.deepEqual(actual,[expected,ports,true,true]);
  // For an arrow steeper than 45°, CDX "above" means the left
  // track. Both the caption and agent reference must match the ink.
  report.tracks=await p.evaluate(async()=>{
    const [R,W,X,F,U]=await Promise.all(['cdxml-reader','cdxml','cdx','condition-format','condition-parts'].map(k=>import('./js/'+k+'.js')));
    const rows=[];
    for(const [dx,dy] of [[120,0],[-120,0],[0,120],[0,-120],[60,120],[-60,120],[120,60],[-120,-120]]){
      const d=new D(),r=d.addArrow(-dx/2,-dy/2,dx/2,dy/2);
      const l=d.addAtom(-dx,-dy),p=d.addAtom(dx,dy);
      const steep=Math.abs(dy)>Math.abs(dx),sign=steep?-Math.sign(dy):Math.sign(dx);
      const a=d.addAtom(sign*dy/2,-sign*dx/2,{el:'F'}),b=d.addAtom(-sign*dy/2,sign*dx/2,{el:'Cl'});
      r.rxn=[[[l.id,1]],[[b.id,0],[a.id,0]],[[p.id,1]]];d.touch();
      const swap=steep&&(dx===0||Math.sign(dx)===Math.sign(dy));
      F.apply(d,r,{}, {above:F.format(d,r,'above',{reagent:'A'},null,false),
        below:F.format(d,r,'below',{solvent:'B'},null,false)});
      const xml=W.docToCdxml(d);
      for(const source of [xml,X.cdxToCdxml(X.cdxmlToCdx(xml))]){
        const tree=new DOMParser().parseFromString(source,'application/xml'),step=tree.querySelector('step');
        const contents=key=>step.getAttribute('ReactionStepObjects'+key+'Arrow').split(' ').map(id=>{
          const el=tree.querySelector('[id="'+id+'"]');
          return el.tagName==='fragment'?el.querySelector('n').getAttribute('Element'):el.textContent;
        });
        const back=R.cdxmlDrawing(source).doc;
        const names=Object.fromEntries([...back.texts.values()].map(t=>[t.arrowAnchor?.side,U.readParts(t)]));
        rows.push([dx,dy,swap,contents('Above'),contents('Below'),names,[...back.arrows.values()][0].rxn?.[1].length]);
      }
    }
    return rows;
  });
  for(const [dx,dy,swap,...actual]of report.tracks)
    assert.deepEqual(actual,[['9',swap?'B':'A'],['17',swap?'A':'B'],{above:{reagent:'A'},below:{solvent:'B'}},2],dx+','+dy);
  console.log('Selection ports, hydrogen counts, coordinates and reagent/caption tracks passed.');
  // A small difference between the tail offsets used to turn an exact
  // diagonal into a steep arrow. A tiny negative dx could also round to
  // zero. Both errors silently exchanged the two editable field groups.
  report.diagonal=await p.evaluate(async()=>{
    const [R,W,X,F,U]=await Promise.all(['cdxml-reader','cdxml','cdx','condition-format','condition-parts'].map(k=>import('./js/'+k+'.js')));
    const rows=[];
    for(const [dx,dy,y=100.003] of [[40.004,40.004],[-40.004,40.004],[60,60.003],[-.002,80],[-5e-7,80],[5e-7,-80],[62.004,62.004,100.0008]]){
      const d=new D(),u=d.addAtom(0,0),v=d.addAtom(0,14.4);
      d.addBond(u.id,v.id);
      const r=d.addArrow(100,y,100+dx,y+dy);
      F.apply(d,r,{}, {above:F.format(d,r,'above',{reagent:'HCl'},null,false),
        below:F.format(d,r,'below',{time:'12'},null,false)});
      const xml=W.docToCdxml(d);
      if(Math.abs(dx)===Math.abs(dy)){
        const tag=new DOMParser().parseFromString(xml,'application/xml').querySelector('graphic[ArrowType]');
        const [x1,y1,x2,y2]=tag.getAttribute('BoundingBox').split(' ').map(n=>Math.round(n*65536));
        if(Math.abs(x2-x1)!==Math.abs(y2-y1))throw Error('CDX 16.16 diagonal tie');
      }
      for(const source of [xml,X.cdxToCdxml(X.cdxmlToCdx(xml))]){
        const back=R.cdxmlDrawing(source).doc,[arr]=back.arrows.values();
        const names=Object.fromEntries([...back.texts.values()].map(t=>[t.arrowAnchor?.side,U.readParts(t)]));
        rows.push([dx,dy,names,Math.sign(arr.x2-arr.x1)===Math.sign(dx),
          Math.hypot(arr.x2-arr.x1-dx,arr.y2-arr.y1-dy)<.00015]);
      }
    }
    return rows;
  });
  for(const [dx,dy,...actual]of report.diagonal)
    assert.deepEqual(actual,[{above:{reagent:'HCl'},below:{time:'12 h'}},true,true],dx+','+dy);
  // A reversed arrow uses the current worksheet direction for export.
  // Tampering with either participant or an individual mapping site in
  // the saved data must still be detected on comparison.
  report.reversal=await p.evaluate(async()=>{
    const [E,W,X]=await Promise.all(['exchange','cdxml','cdx'].map(k=>import('./js/'+k+'.js')));
    const d=new D(),r=d.addArrow(100,0,20,0);
    const side=(x,order)=>{
      const a=d.addAtom(x,0),b=d.addAtom(x+14.4,0),c=d.addAtom(x+21.6,-12.47,{el:'O'});
      d.addBond(a.id,b.id);d.addBond(b.id,c.id,{order});return [[a.id,1],[b.id,2],[c.id,3]];
    };
    r.rxn=[side(-40,1),[],side(125,2)];d.touch();
    const only=Object.fromEntries(['atoms','bonds','texts','arrows','graphics'].map(k=>[k,new Set(d[k].keys())]));
    const xml=W.docToCdxml(d),alter=fn=>{
      const t=new DOMParser().parseFromString(xml,'application/xml'),step=t.querySelector('step');
      fn(step);return new XMLSerializer().serializeToString(t);
    };
    const roles=alter(s=>{
      const x='ReactionStepReactants',y='ReactionStepProducts',a=s.getAttribute(x);
      s.setAttribute(x,s.getAttribute(y));s.setAttribute(y,a);
    });
    const site=alter(s=>{
      const k='ReactionStepAtomMap',ids=s.getAttribute(k).split(' ');
      [ids[1],ids[3]]=[ids[3],ids[1]];s.setAttribute(k,ids.join(' '));
    });
    return ['cdxml','cdx'].map(fmt=>{
      const compare=E.prepareExchangeCheck(d,only,fmt);
      return [xml,roles,site].map(raw=>{
        const change=compare(fmt==='cdx'?X.cdxmlToCdx(raw):raw);
        const states=Object.fromEntries(change.rows.map(r=>[r.key,r.state]));
        return [states.participants,states.assigned,E.chemicalLoss(change,fmt)];
      });
    });
  });
  for(const [original,roles,site] of report.reversal){
    assert.deepEqual(original,['same','same',false]);
    assert.equal(roles[0],'changed');assert.equal(roles[2],true);assert.equal(site[1],'changed');
  }
  console.log('Oblique and near-vertical field tracks, reversed arrows and tampered step checks passed.');
  report.conditions=await p.evaluate(async()=>{
    const [R,W,X,F,U]=await Promise.all(['cdxml-reader','cdxml','cdx','condition-format','condition-parts'].map(k=>import('./js/'+k+'.js')));
    const d=new D(),kinds=['arrow','equil','resonance','noreact','retro','block','dashed'];
    const y=85,index={};
    for(const [i,kind] of kinds.entries()){
      const r=d.addArrow(10,25+y*i,180,25+y*i,{kind,...(kind==='equil'?{bias:'forward'}:{})});
      const above={reagent:'H_{2}SO_{4}',catalyst:'Pd/C',note:'实验 '+(i+1)+'\nα & β'},below={solvent:'EtOH',temperature:'−5',time:'1.5',yield:'92'};
      F.apply(d,r,{}, {above:F.format(d,r,'above',above,null,false),below:F.format(d,r,'below',below,null,false)});
      index[kind]=r.id;
    }
    const convert=x=>X.cdxToCdxml(X.cdxmlToCdx(x));
    const xml=W.docToCdxml(d),primary=R.cdxmlDrawing(xml);
    function inspect({doc,notes}){
      return {notes,arrows:[...doc.arrows.values()].map(r=>{
        const details={};
        for(const t of doc.texts.values())if(t.arrowAnchor?.id===r.id)details[t.arrowAnchor.side]=U.readParts(t);
        return [r.kind,r.bias||'',!!r.rxn,details];
      })};
    }
    const edited=x=>{
      const {doc,notes}=R.cdxmlDrawing(x);
      return {notes,captions:doc.arrowCaptions.size,valid:[...doc.texts.values()].filter(t=>U.readParts(t)).length,
        text:[...doc.texts.values()][0].text};
    };
    const ids=[...d.texts.keys()],only=(arrows,texts)=>W.docToCdxml(d,{atoms:new Set(),bonds:new Set(),graphics:new Set(),arrows:new Set(arrows),texts:new Set(texts)});
    const subset=only([index.arrow],[]),caption=only([],[ids[0]]);
    const mutate=f=>{
      const tree=new DOMParser().parseFromString(subset,'application/xml');
      const t=tree.querySelector('t'),step=tree.querySelector('step'),tag=t.querySelector('objecttag');
      f(t,step,tag);
      return new XMLSerializer().serializeToString(tree);
    };
    return {runs:[inspect(primary),inspect(R.cdxmlDrawing(convert(xml))),inspect(R.cdxmlDrawing(convert(W.docToCdxml(primary.doc))))],
      printedTags:(xml.match(/\/OpenDraw\/ConditionV1/g)||[]).length,
      falseRole:/ReactionStepReactants|ReactionStepProducts|ReactionStepAtomMap/.test(xml),
      isolatedMarker:/\/OpenDraw\/ConditionV1|ReactionStep/.test(caption),
      subset:edited(subset),changed:edited(subset.replace('Pd/C','Pt/C')),
      duplicate:edited(mutate((t,s,tag)=>t.append(tag.cloneNode(true)))),
      conflict:edited(mutate((t,s)=>s.setAttribute('ReactionStepObjectsBelowArrow',t.id))),
      unrelated:edited(subset.replace('CreationProgram="OpenDraw"','CreationProgram="Other"')),
      detached:edited(mutate((t,s)=>s.remove())),
      duplicateText:edited(mutate(t=>t.after(t.cloneNode(true))))};
  });
  const c=report.conditions;
  assert.equal(c.printedTags,14);assert.equal(c.falseRole,false);assert.equal(c.isolatedMarker,false);
  for(const r of c.runs){
    assert.deepEqual(r.notes,[]);
    assert.deepEqual(r.arrows.map(a=>a[0]),['arrow','equil','resonance','noreact','retro','block','dashed']);
    for(const [i,[kind,bias,roles,fields]] of r.arrows.entries()){
      assert.equal(bias,kind==='equil'?'forward':'');assert.equal(roles,false);
      assert.deepEqual(fields,{above:{reagent:'H2SO4',catalyst:'Pd/C',note:'实验 '+(i+1)+'\nα & β'},
        below:{solvent:'EtOH',temperature:'−5 °C',time:'1.5 h',yield:'92%'}},kind);
    }
  }
  assert.equal(c.subset.valid,2);
  for(const entry of [c.changed,c.duplicate]){
    assert.equal(entry.valid,1);assert.equal(entry.captions,2);assert.match(entry.notes.join(),/分栏信息/);
  }
  assert.match(c.changed.text,/Pt\/C/);
  assert.equal(c.unrelated.valid,0);assert.equal(c.detached.valid,0);assert.equal(c.detached.captions,0);
  assert.equal(c.conflict.valid,0);assert.equal(c.conflict.captions,0);
  assert.equal(c.duplicateText.valid,1);assert.equal(c.duplicateText.captions,1);
  console.log('7 straight arrow kinds: field lengths, markup, Unicode, multiline and units retained. Stale, ambiguous, missing and unrelated associations safely ignored.');
  report.styles=await p.evaluate(async()=>{
    const [R,W,X]=await Promise.all(['cdxml-reader','cdxml','cdx'].map(k=>import('./js/'+k+'.js')));
    const paper='<CDXML BondLength="20" BondSpacing="12" HashSpacing="3" LineWidth="0.9"><page><fragment id="4">'+
      '<n id="1" p="10 60"/><n id="2" p="30 60"/><n id="3" p="40 42.68"/>'+
      '<b B="1" E="2" Order="2" BondLength="21" BondSpacingAbs="4.4321" BondSpacing="31" MarginWidth="1.125" LineWidth="0.8912"/>'+
      '<b B="2" E="3" Display="WedgedHashEnd" LineWidth="0.8971" BoldWidth="5.4321" HashSpacing="2.3456"/>'+
      '</fragment></page></CDXML>';
    function dims({doc,notes}){return {notes,bonds:[...doc.bonds.values()].map(b=>{
      const s=doc.styleOf(b);
      return [b.stereo||b.order,s.lineWidth,s.bondLength,s.marginWidth,s.boldWidth,s.hashSpacing,s.bondSpacing*s.bondLength/100];
    })};}
    const source=R.cdxmlDrawing(paper),xml=W.docToCdxml(source.doc),convert=x=>X.cdxToCdxml(X.cdxmlToCdx(x));
    const coords=x=>'<CDXML><page><fragment><n id="1" p="'+x+' -32768"/></fragment></page></CDXML>';
    const max=32768-1/65536;
    return {runs:[dims(source),dims(R.cdxmlDrawing(xml)),dims(R.cdxmlDrawing(convert(xml)))],
      rejected:dims(R.cdxmlDrawing(paper.replace('4.4321','90').replace('2.3456','0'))),
      absolute:xml.includes('BondSpacingAbs="4.4321"'),
      max:convert(convert(coords(max))).includes('p="'+max+' -32768"'),
      overflow:[-32768-1/65536,32768,65535].map(n=>{try{convert(coords(n));return false;}catch(e){return /CDX 可表示的范围/.test(e.message);}}),
      combined:convert('<CDXML><page><graphic id="15" GraphicType="Line" ArrowType="FullHead NoGo" BoundingBox="100 40 20 40"/></page></CDXML>').includes('ArrowType="FullHead NoGo"')};
  });
  const s=report.styles;
  for(const {notes,bonds:[b,d]} of s.runs){
    assert.deepEqual(notes,[]);assert.deepEqual(b.slice(0,4),[2,.8912,21,1.125]);assert(Math.abs(b[6]-4.4321)<.0001);
    assert.deepEqual([d[0],d[1],d[2],d[4],d[5]],['hashw',.8971,20,5.4321,2.3456]);
  }
  assert(s.absolute&&s.max&&s.combined);assert(s.overflow.every(Boolean));
  assert(s.rejected.notes.length);assert.equal(s.rejected.bonds[0][6],6.51);assert.equal(s.rejected.bonds[1][5],3);
  console.log('Absolute spacing, mixed fine widths, warning and fallback, CDX signed boundaries and combined arrow encoding passed.');
  // Follow the actual Export dialog. A reversed step must not require
  // accepting a spurious change to either atom assignments or roles.
  const rxnReady=async()=>{
    await p.waitForFunction(()=>a.doc.atoms.size===6&&a.doc.arrows.size===1&&a.tabs.available());
    await key('Escape');await key('Control+0');
  };
  await load('step.rsmi','[CH3:1][CH2:2][OH:3]>>[CH3:1][CH:2]=[O:3]\n');
  await rxnReady();
  const shaft=await p.evaluate(()=>{
    const r=[...a.doc.arrows.values()][0],e=a.editor,box=e.svg.getBoundingClientRect();
    const q=e.toScreen({x:(r.x1+r.x2)/2,y:(r.y1+r.y2)/2});
    return [box.left+q.x,box.top+q.y];
  });
  const savedStep=await state();
  await p.mouse.click(...shaft);await frame();await p.locator('.arrow-reverse').click();
  await frame();await key('Escape');await p.mouse.move(158,246);
  const reverseStep=await state();
  assert.notEqual(reverseStep[3],savedStep[3]);
  const files=[];
  for(const ver of ['V2000','V3000']){
    await key('Control+e');await p.locator('#export-format').selectOption('rxn');await frame();
    await p.locator('.dialog select:has(option[value=V3000])').selectOption(ver);await frame();
    const check=p.locator('.dialog .exchange-check');
    if(!await check.locator('table').isVisible())await check.locator('summary').click();
    await check.locator('table').waitFor();await frame();
    assert.equal(await check.locator('tr.ex-changed').count(),0,'RXN preview '+ver);
    assert.match(await check.innerText(),/映射位点/);
    if(out)await p.screenshot({path:path.join(out,'rxn-preview-'+ver+'.png')});
    const event=p.waitForEvent('download');
    await p.locator('.dialog .dfoot .primary').click();
    const data=fs.readFileSync(await(await event).path());
    assert(data.toString('utf8').includes(ver));
    assert.equal(await p.locator('.ex-report').count(),0);
    files.push(['reversed-'+ver+'.rxn',data]);await frame();
    assert.deepEqual(await state(),reverseStep);
  }
  await key('Control+z');assert.deepEqual(JSON.parse((await state())[3]),JSON.parse(savedStep[3]));
  await key('Control+y');assert.deepEqual(JSON.parse((await state())[3]),JSON.parse(reverseStep[3]));
  for(const [name,data]of files){
    await load(name,data);await rxnReady();
    const roles=await p.evaluate(()=>[...a.doc.arrows.values()][0].rxn.map(side=>
      side.map(([id,n])=>[a.doc.atoms.get(id).el,n,a.doc.neighbors(id).map(x=>x.bond.order).sort()])
        .sort((x,y)=>x[1]-y[1])));
    assert.deepEqual(roles,[[['C',1,[1]],['C',2,[1,2]],['O',3,[2]]],[],[['C',1,[1]],['C',2,[1,1]],['O',3,[1]]]]);
  }
  console.log('Reversed RXN V2000/V3000 preview, direct download, undo, redo, reopen and numbered aldehyde to alcohol passed.');
  keep('cases.json',JSON.stringify(report,null,2));
},{root:path.resolve(__dirname,'..'),width:1360,height:810,scale:1});
