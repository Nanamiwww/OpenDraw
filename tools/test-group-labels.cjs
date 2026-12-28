// Labels of ChemDraw files: groups with several bonds (Gly, CH2CH2O, CF2 in a
// chain) keep their text and their structure; raised and lowered characters and
// labels on two lines are read as they stand. All input is made up here.
const assert=require('node:assert/strict'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;

require('./browser-local.cjs')(async({p,frame})=>{
  const press=async key=>{await p.keyboard.press(key);await frame();};
  await p.evaluate(()=>{
    // One chain of labels: [text, side, atoms [[element, hydrogens, text]…], bonds [[i, j, order]…], atom of each bond …]
    // a plain string is a carbon ('') or a label without a structure.
    const EL={C:6,N:7,O:8,S:16,F:9,Cl:17,Zr:40,H:1};let id=0;
    // ^ raises and _ lowers up to the next |
    const face=s=>s.split('|').flatMap(r=>r.split(/(?=[\^_])/)).map(r=>r[0]==='^'?`<s face="64">${r.slice(1)}</s>`:r[0]==='_'?`<s face="32">${r.slice(1)}</s>`:`<s>${r}</s>`).join('');
    const words=(s,side,x,y)=>`<t p="${x} ${y+3.5}" LabelJustification="${side}" LabelAlignment="${side}">${face(s)}</t>`;
    window.chain=(list,y=0,extra=()=>'')=>{
      const at=list.map((_,i)=>i*48),ids=list.map(()=>++id),bonds=list.slice(1).map(()=>++id);let out='';
      list.forEach((g,i)=>{
        if(typeof g==='string'||!g[2]){const [s,side='Left',props='NodeType="Unspecified"']=typeof g==='string'?[g]:[g[0],g[1],g[3]];out+=s?`<n id="${ids[i]}" p="${at[i]} ${y}" ${props}>${words(s,side,at[i],y)}</n>`:`<n id="${ids[i]}" p="${at[i]} ${y}"/>`;return;}
        const [s,side,atoms,inner,ends]=g,own=[bonds[i-1],bonds[i]].filter(Boolean),n=atoms.map(()=>++id),ports=ends.map(()=>++id);
        out+=`<n id="${ids[i]}" p="${at[i]} ${y}" NodeType="Fragment" BondOrdering="${[...own,...(g[5]||[])].join(' ')}"><fragment id="${++id}" ConnectionOrder="${ports.join(' ')}">`+
          atoms.map(([el,h,cap],k)=>`<n id="${n[k]}" p="${at[i]+k*12} ${y-(k%2)*7}"${cap?' NodeType="GenericNickname"':el==='C'?'':` Element="${EL[el]}"`}${h==null?'':` NumHydrogens="${h}"`}>${cap?`<t p="0 0"><s>${cap}</s></t>`:''}</n>`).join('')+
          ports.map((q,k)=>`<n id="${q}" p="${at[i]+(k?20:-20)} ${y}" NodeType="ExternalConnectionPoint"/><b id="${++id}" B="${q}" E="${n[ends[k]]}"/>`).join('')+
          inner.map(([a,b,o=1])=>`<b id="${++id}" B="${n[a]}" E="${n[b]}" Order="${o}"/>`).join('')+`</fragment>${words(s,side,at[i],y)}</n>`;
      });
      bonds.forEach((b,i)=>{out+=`<b id="${b}" B="${ids[i]}" E="${ids[i+1]}"/>`;});
      return {xml:`<fragment id="${++id}">${out}${extra(ids)}</fragment>`,ids};
    };
    window.file=(...parts)=>`<CDXML CreationProgram="ChemDraw 22.0" BondLength="14.4" LabelSize="10"><page>${parts.map(q=>q.xml||q).join('')}</page></CDXML>`;
    window.looks=async d=>{
      const V=await import('./js/render.js'),scene=V.buildScene(d);
      return [...d.atoms.values()].filter(q=>scene.labels.get(q.id)?.runs).sort((q,r)=>q.y-r.y||q.x-r.x).map(q=>{
        const L=scene.labels.get(q.id),{runs,sign}=V.labelSpans(L),b=L.box;
        return [runs.map(r=>({sup:'^',sub:'_'}[r.kind]||'')+r.s).join('')+(sign?'^'+sign.s:''),b.x2-q.x>q.x-b.x1+3?'right':q.x-b.x1>b.x2-q.x+3?'left':'middle'].join(' ');});
    };
    window.smiles=d=>d.fragments().map(f=>{try{return io.identifiers(d,new Set(f)).smiles;}catch{return '';}});
  });

  // ---- the text stays, the structure behind it counts
  const residues=await p.evaluate(async()=>{
    const [R,W,X,C]=await Promise.all(['cdxml-reader','cdxml','cdx','chem'].map(n=>import('./js/'+n+'.js')));
    const gly=side=>['Gly',side,[['N',1],['C',2],['C',0],['O',0]],[[0,1],[1,2],[2,3,2]],[0,2]];
    const made=file(
      chain(['Boc',gly('Left'),'OMe'],0),
      chain(['','',['CH_2|CH_2|O','Left',[['C',2],['C',2],['O',0]],[[0,1],[1,2]],[0,2]],''],40),
      chain(['',['CF_2','Left',[['C',0],['F',0],['F',0]],[[0,1],[0,2]],[0,0]],''],80),
      chain(['',['CONH','Left',[['C',0],['O',0],['N',1]],[[0,1,2],[0,2]],[0,2]],''],120),
      chain(['',['HNOC','Right',[['C',0],['O',0],['N',1]],[[0,1,2],[0,2]],[2,0]],''],160),
      chain(['',gly('Right'),gly('Left'),['OH_2|CH_2|C','Right',[['C',2],['C',2],['O',0]],[[0,1],[1,2]],[2,0]],''],200));
    const {doc,notes,expanded}=R.cdxmlDrawing(made);window.residues=doc;
    const tell=async d=>({labels:await looks(d),smiles:smiles(d),formula:d.fragments().map(f=>C.formulaText(C.composition(d,f))).join(),warn:[...C.analyze(d).info.values()].filter(i=>i.err||i.warn).length});
    const text=W.docToCdxml(doc),xml=typeof text==='string'?text:text.text||text.cdxml,first=await tell(doc),json=doc.toJSON();
    return {notes,expanded,version:json.version,first,
      saved:await tell(D.fromJSON(JSON.parse(JSON.stringify(json)))),
      cdxml:await tell(R.cdxmlDrawing(xml).doc),cdx:await tell(R.cdxmlDrawing(X.cdxToCdxml(X.cdxmlToCdx(xml))).doc),
      plain:new D().toJSON().version,ends:[...doc.bonds.values()].filter(b=>b.ends).length};
  });
  assert.deepEqual([residues.notes,residues.expanded,residues.plain],[[],0,1]);
  assert.equal(residues.version,2);assert(residues.ends>=6);
  assert.deepEqual(residues.first.smiles,['COC(=O)CNC(=O)OC(C)(C)C','CCCCOC','CC(C)(F)F','CNC(C)=O','CNC(C)=O','CCCOC(=O)CNC(=O)CNC']);
  assert.deepEqual(residues.first.labels,['Boc left','Gly right','OMe right','CH_2CH_2O right','CF_2 right','CONH right','HNOC left','Gly left','Gly right','OH_2CH_2C left']);
  assert.equal(residues.first.warn,0);
  for(const k of ['saved','cdxml','cdx'])assert.deepEqual(residues[k],residues.first,k);

  // ---- cleaned up, each bond has its usual length outside the text: CH2CH2O– goes on after the oxygen
  const tidy=await p.evaluate(async()=>{
    const {cleanDocument}=await import('./js/cleanup.js'),V=await import('./js/render.js'),d=D.fromJSON(residues.toJSON()),before=smiles(d),r=cleanDocument(d,d.fragments()),scene=V.buildScene(d);
    const seen=[...d.bonds.values()].filter(b=>b.ends).map(b=>{const g=scene.bondGeom.get(b.id);return [Math.hypot(g.a.x-g.b.x,g.a.y-g.b.y),Math.hypot(g.main.p.x-g.main.q.x,g.main.p.y-g.main.q.y)];});
    return {changed:r.changed,failed:r.failed.length,same:smiles(d).join()===before.join(),length:seen.map(s=>s[0]),visible:Math.min(...seen.map(s=>s[1]))};
  });
  assert.deepEqual([tidy.changed,tidy.failed,tidy.same],[6,0,true]);
  assert(tidy.length.every(l=>l>12&&l<19)&&tidy.visible>3,JSON.stringify(tidy));

  // ---- the same through the interface: open, copy, flip, expand, undo, edit
  const opened=await p.evaluate(async()=>{a.tabs.create({doc:D.fromJSON(residues.toJSON()),path:'',name:'residues'},true);a.editor.fit();a.ui.refresh();a.editor.svg.focus();return {smiles:smiles(a.doc).sort(),labels:await looks(a.doc)};});
  if(proof)await p.screenshot({path:path.join(proof,'group-labels.png')});
  await press('Control+a');await press('Control+c');await p.waitForFunction(()=>hostState.clip);
  await press('Control+n');await press('Control+v');await p.waitForFunction(()=>a.doc.atoms.size>0);
  assert.deepEqual(await p.evaluate(()=>smiles(a.doc).sort()),opened.smiles);
  await press('Control+a');await press('Control+Shift+h');
  const flipped=await p.evaluate(async()=>({smiles:smiles(a.doc).sort(),labels:await looks(a.doc)}));
  assert.deepEqual(flipped.smiles,opened.smiles);
  // each text still runs from its first atom to the others: a formula is turned round, a name is not
  assert.deepEqual(flipped.labels,['MeO left','Gly left','Boc right','OCH_2CH_2 left','F_2C left','HNOC left','CONH right','CH_2CH_2O right','Gly left','Gly right']);
  // turned and flipped back, everything stands where it stood; on its side a chain
  // keeps its length, and only what would lie under a text moves away from it
  const back=await p.evaluate(()=>{
    const at=()=>[...a.doc.atoms.values()].map(q=>[q.x,q.y]),far=(p,q)=>Math.max(...p.map((m,i)=>Math.hypot(m[0]-q[i][0],m[1]-q[i][1]))),J=JSON.stringify(a.doc.toJSON()),all=f=>{a.editor.selectAll(true);f();};
    const was=at(),out=[];
    all(()=>a.editor.flipSelection('h'));all(()=>a.editor.flipSelection('h'));out.push(far(was,at()));
    for(let i=0;i<4;i++)all(()=>a.editor.rotateSelection(90));out.push(far(was,at()));
    // what stands above the second carbon of CHCH comes to lie on it
    const d=new D(),x=[[0,40],[0,0],[5,-20],[62,0]].map(([u,w])=>d.addAtom(u,w));a.replaceDoc(d);
    io.applyLabel(d,x[1],'CHCH');x[1].nick={atoms:[['C',0,0,1,0],['C',0,0,1.5,.866]],bonds:[[0,1,1]],left:'HCHC',links:[0,1,1]};
    for(const [j,k] of [[0,0],[2,1],[3,1]]){const b=d.addBond(x[1].id,x[j].id);if(k)b.ends=[[x[1].id,k,0]];}
    d.touch();
    const one=smiles(d).join();all(()=>a.editor.rotateSelection(90));const g=x.map(q=>[q.x-x[1].x,q.y-x[1].y]);
    const r=[smiles(d).join()===one,Math.round(g[0][0]),Math.round(g[3][1]),g[2][0]>32&&g[2][0]<38&&Math.abs(g[2][1]-5)<.5];
    a.replaceDoc(D.fromJSON(JSON.parse(J)));return [...out.map(q=>q<1e-6),...r];
  });
  assert.deepEqual(back,[true,true,true,-40,62,true]);
  await press('Control+a');
  const expanded=await p.evaluate(async()=>{const before=smiles(a.doc).sort(),n=a.doc.atoms.size;a.editor.selectAll();a.expandAbbreviations();const all=[...a.doc.bonds.values()].filter(b=>b.ends).length,out=[smiles(a.doc).sort().join()===before.join(),a.doc.atoms.size>n+20,all,[...a.doc.atoms.values()].filter(q=>q.label).length];a.history.undo();return [...out,a.doc.atoms.size===n,smiles(a.doc).sort().join()===before.join()];});
  assert.deepEqual(expanded,[true,true,0,0,true,true]);
  const edited=await p.evaluate(()=>{const q=[...a.doc.atoms.values()].find(v=>v.label==='Gly'&&a.doc.degree(v.id)===2),n=a.doc.bondIdsOf(q.id).map(i=>a.doc.bonds.get(i));a.history.run(()=>{io.applyLabel(a.doc,q,'NH');});const left=n.filter(b=>b.ends?.some(e=>e[0]===q.id)).length;a.history.undo();return [left,smiles(a.doc).sort()];});
  assert.deepEqual(edited,[0,opened.smiles]);

  // ---- chirality and cis/trans beside such labels: the same molecule whatever is
  // done to the drawing, and nothing is taken from atoms that the page does not show
  const beside=await p.evaluate(async()=>{
    const [R,W,X,C]=await Promise.all(['cdxml-reader','cdxml','cdx','chem'].map(n=>import('./js/'+n+'.js')));
    const amide=['CONH','Left',[['C',0],['O',0],['N',1]],[[0,1,2],[0,2]],[0,2]],chainO=['CH_2|CH_2|O','Left',[['C',2],['C',2],['O',0]],[[0,1],[1,2]],[0,2]],chainN=['NHCH_2|CH_2','Left',[['N',1],['C',2],['C',2]],[[0,1],[1,2]],[0,2]];
    const up=(id,x,y,at,how='WedgeBegin')=>`<n id="${id}" p="${x} ${y}"/><b id="${id+500}" B="${at}" E="${id}" Display="${how}"/>`;
    // a label by its inner atoms where the file has them: [element, x, y, hydrogens]
    // at: the place of its first connection point
    const node=(id,x,y,text,atoms,bonds,ends,order,at='')=>`<n id="${id}" p="${x} ${y}" NodeType="Fragment" BondOrdering="${order.join(' ')}"><fragment id="${id*100}" ConnectionOrder="${ends.map((_,k)=>id*100+50+k).join(' ')}">`+
      atoms.map(([el,ax,ay,h],k)=>`<n id="${id*100+1+k}"${ax==null?'':` p="${ax} ${ay}"`}${el===6?'':` Element="${el}"`} NumHydrogens="${h}"/>`).join('')+ends.map((_,k)=>`<n id="${id*100+50+k}"${at&&!k?` p="${at}"`:''} NodeType="ExternalConnectionPoint"/>`).join('')+
      bonds.map(([i,j,o=1,how])=>`<b id="${id*100+70+i*8+j}" B="${id*100+1+i}" E="${id*100+1+j}" Order="${o}"${how?` Display="${how}"`:''}/>`).join('')+ends.map((e,k)=>`<b id="${id*100+60+k}" B="${id*100+50+k}" E="${id*100+1+e}"/>`).join('')+
      `</fragment>${text?`<t p="${x} ${y+3.5}" LabelJustification="Left"><s>${text}</s></t>`:''}</n>`;
    const atom=(id,x,y)=>`<n id="${id}" p="${x} ${y}"/>`,bond=(id,b,e,o=1,extra='')=>`<b id="${id}" B="${b}" E="${e}" Order="${o}"${extra}/>`,part=s=>`<fragment id="9999">${s}</fragment>`;
    // the first atom of the group is a centre; its atoms stand where the label is, or moved away
    const alcohol=(dx,at)=>file(part(atom(1,-12.5,7.2)+atom(2,0,0)+node(3,14.4,0,'CH(OH)CH3',[[6,14.4+dx,0,1],[8,21.6+dx,-12.5,1],[6,21.6+dx,12.5,3]],[[0,1,1,'WedgeBegin'],[0,2]],[0],[11],at)+bond(10,1,2)+bond(11,2,3)));
    const files={
      centre:alcohol(0,'0 0'),moved:alcohol(-16,'-16 0'),away:alcohol(-16),
      phosphate:file(part(atom(1,0,0)+node(2,14.4,0,'CH2OPO',[[6,14.4,0,2],[8,28.8,0,0],[15,43.2,0,0],[8,57.6,0,0]],[[0,1],[1,2],[2,3]],[0,2,2,3],[10,11,12,13])+`<n id="3" p="40 -18" Element="8"/><n id="4" p="40 18" Element="8"/>`+atom(5,75,0)+bond(10,1,2)+bond(11,2,3,2)+bond(12,2,4)+bond(13,2,5))),
      amide:file(chain(['',amide,'','',''],0,ids=>up(8001,96,20,ids[2]))),
      below:file(chain(['',amide,'','',''],0,ids=>up(8001,96,-20,ids[2]))),
      two:file(chain(['',chainO,'',chainN,''],0,ids=>up(8001,96,20,ids[2],'WedgedHashBegin'))),
      alkene:file(part(atom(1,0,0)+atom(2,12.5,-7.2)+atom(3,25,0)+node(4,37.4,-7.2,'OCH2',[[8,37.4,-7.2,0],[6,49.9,0,2]],[[0,1]],[0,1],[12,13])+atom(5,70,-7.2)+bond(10,1,2)+bond(11,2,3,2)+bond(12,3,4)+bond(13,4,5))),
      // the double bond leads to a group: its other side is not on the page
      open:file(part(atom(1,0,0)+atom(2,12.5,-7.2)+node(3,25,0,'CHCO2Et',[[6,25,0,1],[6,37.4,-7.2,0],[8,37.4,-21.6,0],[8,49.9,0,0],[6,62.4,-7.2,2],[6,74.9,0,3]],[[0,1],[1,2,2],[1,3],[3,4],[4,5]],[0],[11])+bond(10,1,2)+bond(11,2,3,2))),
      // … and there is no room to draw it out
      tight:file(part(atom(1,0,0)+atom(2,12.5,-7.2)+node(3,25,0,'CHCO2Et',[[6,25,0,1],[6,37.4,-7.2,0],[8,37.4,-21.6,0],[8,49.9,0,0],[6,62.4,-7.2,2],[6,74.9,0,3]],[[0,1],[1,2,2],[1,3],[3,4],[4,5]],[0],[11])+bond(10,1,2)+bond(11,2,3,2)+atom(21,37.4,-7.2)+atom(22,49.9,-14.4)+bond(23,21,22))),
      // the first atom of the residue lies on its neighbour
      collapsed:file(part(atom(1,0,0)+node(2,14.4,0,'Ala',[[7,0,0,1],[6,12.5,-7.2,1],[6,12.5,-21.6,3],[6,25,0,0],[8,25,14.4,0]],[[0,1],[1,2,1,'WedgeBegin'],[1,3],[3,4,2]],[0,3],[10,11])+atom(3,50,0)+bond(10,1,2)+bond(11,2,3))),
      // no coordinates inside, no text, a double bond that leads nowhere on the page, two bonds to one neighbour
      ethyl:file(part(atom(1,0,0)+atom(2,12.5,-7.2)+node(3,25,0,'C2H5',[[6,null,null,2],[6,null,null,3]],[[0,1]],[0],[11])+`<n id="4" p="12.5 -21.6" Element="8"/>`+bond(10,1,2)+bond(11,2,3)+bond(12,2,4,2))),
      silent:file(part(atom(1,0,0)+node(2,14.4,0,'',[[6,14.4,0,2],[8,14.4,0,0]],[[0,1]],[0,1],[10,11])+atom(3,28.8,0)+atom(4,43.2,0)+bond(10,1,2)+bond(11,2,3)+bond(12,3,4))),
      acyl:file(part(atom(1,0,0)+node(2,14.4,0,'COCH2',[[6,14.4,0,0],[8,14.4,14.4,0],[6,28.8,0,2]],[[0,1,2],[0,2]],[0,2],[10,11])+atom(3,60,0)+bond(10,1,2)+bond(11,2,3))),
      ring:file(part(atom(1,0,0)+node(2,14.4,0,'NCH2CH2',[[7,14.4,0,0],[6,28.8,0,2],[6,28.8,14.4,2]],[[0,1],[1,2]],[0,0,2],[10,11,12])+atom(3,40,10)+bond(10,1,2)+bond(11,2,3)+bond(12,2,3))),
    };
    const start=d=>smiles(d).sort().join('.'),out={};
    for(const [k,xml] of Object.entries(files)){
      const {doc,notes}=R.cdxmlDrawing(xml),J=JSON.stringify(doc.toJSON()),first=start(doc),changed=[];
      const go=(name,fn)=>{a.ui.closeModal();a.replaceDoc(D.fromJSON(JSON.parse(J)));a.editor.setTool('select');a.editor.selectAll(true);const d=fn()||a.doc,s=start(d);if(s!==first)changed.push(name+' '+s);};
      go('native',()=>{});go('mirrored',()=>a.editor.flipSelection('h'));go('upside down',()=>a.editor.flipSelection('v'));go('quarter turn',()=>a.editor.rotateSelection(90));go('37°',()=>a.editor.rotateSelection(37));
      go('clean-up',()=>a.cleanStructure());go('expanded',()=>a.expandAbbreviations());
      const text=W.docToCdxml(doc),own=typeof text==='string'?text:text.text||text.cdxml;go('CDXML',()=>R.cdxmlDrawing(own).doc);go('CDX',()=>R.cdxmlDrawing(X.cdxToCdxml(X.cdxmlToCdx(own))).doc);
      if([...C.analyze(doc).info.values()].some(i=>i.err))changed.push('marked as wrong');
      out[k]=[first,notes,[...doc.atoms.values()].filter(q=>q.label).map(q=>q.label+(q.nick?'+':'')).join(),changed];
    }
    a.ui.closeModal();
    return out;
  });
  const drawn=['1 个连接多根键的缩写已展开成结构'],hidden=['1 处顺反或手性写在标签里，页面上看不出来，按未指定读入'];
  for(const k of ['moved','away'])assert.deepEqual(beside[k],beside.centre,k);
  assert.deepEqual(beside,{
    centre:['CC[C@H](C)O',[],'CH(OH)CH3+',[]],moved:beside.centre,away:beside.centre,phosphate:['CCOP(=O)(O)OC',[],'CH2OPO+',[]],
    amide:['CC[C@H](C)NC(C)=O',[],'CONH+',[]],below:['CC[C@@H](C)NC(C)=O',[],'CONH+',[]],two:['CCCN[C@@H](C)OCCC',[],'CH2CH2O+,NHCH2CH2+',[]],alkene:['C/C=C/OCC',[],'OCH2+',[]],
    open:['C/C=C/C(=O)OCC',drawn,'',[]],tight:['CC.CC=CC(=O)OCC',hidden,'CHCO2Et+',[]],collapsed:['CN[C@@H](C)C(C)=O',[],'Ala+',[]],ethyl:['CCC(C)=O',[],'C2H5+',[]],silent:['CCOCC',drawn,'',[]],acyl:['CCC(C)=O',[],'COCH2+',[]],ring:['CN1CCC1',drawn,'',[]],
  });

  // ---- labels that are words for the editor stay words
  const words=await p.evaluate(async()=>{
    const R=await import('./js/cdxml-reader.js'),W=await import('./js/cdxml.js'),A=await import('./js/abbrev.js');
    const read=async(...parts)=>{const {doc,notes}=R.cdxmlDrawing(file(...parts));const text=W.docToCdxml(doc),again=R.cdxmlDrawing(typeof text==='string'?text:text.text||text.cdxml).doc;return [await looks(doc),notes,(await looks(again)).join()===(await looks(doc)).join(),[...doc.atoms.values()].filter(q=>q.label).map(q=>q.label)];};
    const one=async(s,side='Left',props)=>{const x=side==='Right'?[[s,side,null,props],'']:['',[s,side,null,props]];const [l,,same,[label]]=await read(chain(x));return [s,l[0],label??'',same].join(' | ');};
    return {
      // a chain of residues with a third bond the file says nothing about: the names stay, nothing is torn apart
      chain:await read(chain(['',['Lys','Left',[['N',1],['C',1],['C',0],['O',0]],[[0,1],[1,2],[2,3,2]],[0,2]],'',''],0,ids=>`<n id="9001" p="53.3 30"/><b id="9002" B="9001" E="${ids[1]}" EndAttach="1"/>`)),
      // … and the bond starts at the letter the file names, here and in what is written
      start:await (async()=>{const V=await import('./js/render.js'),X=await import('./js/cdx.js'),at=d=>{const g=V.buildScene(d).bondGeom.get([...d.bonds.values()].at(-1).id);return Math.abs(g.a.x-g.b.x)<.01&&Math.abs(g.a.y-g.b.y)>20;};
        const d=R.cdxmlDrawing(file(chain(['',['Lys','Left',null],'',''],0,ids=>`<n id="9003" p="53.3 30"/><b id="9004" B="9003" E="${ids[1]}" EndAttach="1"/>`))).doc,t=W.docToCdxml(d),xml=typeof t==='string'?t:t.text||t.cdxml;
        return [at(d),/<b [^>]*EndAttach="1"/.test(xml),at(R.cdxmlDrawing(xml).doc),at(R.cdxmlDrawing(X.cdxToCdxml(X.cdxmlToCdx(xml))).doc)];})(),
      // FMOC as F, M, O and C
      loose:await read(chain([['FMOC','Right',[['C',0],['O',0],['',0,'M'],['F',0]],[[0,1,2],[0,2],[2,3]],[0]],''])),
      runs:await Promise.all([['R^a'],['R^a','Left','NodeType="GenericNickname" GenericNickname="Ra"'],['R^a','Left','Element="88" NumHydrogens="0"'],['OR^a'],['N|R^a|R^b'],['R^b|R^a|N','Right'],['CO_2|R^a'],['R^a|O_2|C','Right'],['BAr^F_4'],['(R^1|)_n'],
        ['C_1-6|alkyl'],['C_n|H_2n+1'],['R_1'],['N=CPh_2'],['Cp^*'],['NMe_3^+'],['^-|O_3|S','Right'],['Ra','Left','Element="88" NumHydrogens="0"']].map(x=>one(...x))),
      // two lines: the chloride above the metal
      lines:[A.labelText('ZrCl2',A.parseLabel('ZrCl2')).text,(await read(chain(['',['Cl_2|\nZr','Above',[['Zr',0],['Cl',0],['Cl',0]],[[0,1],[0,2]],[0,0]],'']))).slice(0,1),(await read(chain(['',['H^+|\nN','Above'],'']))).slice(0,2),(await read(chain(['',['Ti\nCl_3','Below'],'']))).slice(0,1),
        // the bonds on both sides start at the metal
        (()=>{const d=R.cdxmlDrawing(file(chain(['',['Ti\nCl_3','Below'],'']))).doc;return [...d.bonds.values()].some(b=>b.ends);})()],
    };
  });
  assert.deepEqual([words.chain[0],words.chain[1].length,words.chain[2],words.chain[3]],[['Lys right'],1,true,['Lys']]);
  assert.match(words.chain[1][0],/^1 个连接多根键的标签保留为文字/);
  assert.deepEqual(words.start,[true,true,true,true]);
  assert.deepEqual([words.loose[0],words.loose[3]],[['Fmoc left'],['Fmoc']]);
  assert.deepEqual(words.runs,[
    'R^a | R^a right | R^a | true','R^a | R^a right | R^a | true','R^a | R^a right | R^a | true','OR^a | OR^a right | OR^a | true','N|R^a|R^b | NR^aR^b right | NR^aR^b | true','R^b|R^a|N | R^bR^aN left | NR^bR^a | true',
    'CO_2|R^a | CO_2R^a right | CO2R^a | true','R^a|O_2|C | R^aO_2C left | CO2R^a | true','BAr^F_4 | BAr^F_4 right | BAr^F4 | true','(R^1|)_n | (R^1)_n right | (R1)n | true',
    'C_1-6|alkyl | C_1–6alkyl right | C1-6alkyl | true','C_n|H_2n+1 | C_nH_2_n_+1 right | CnH2n+1 | true','R_1 | R^1 right | R1 | true','N=CPh_2 | N=CPh_2 right | N=CPh2 | true','Cp^* | Cp* right | Cp* | true',
    'NMe_3^+ | NMe_3^+ right | NMe3+ | true','^-|O_3|S | ^−O_3S left | SO3- | true','Ra | Ra middle |  | true']);
  assert.deepEqual(words.lines,['ZrCl2',[['ZrCl_2 right']],[['NH^+ right'],[]],[['TiCl_3 right']],false]);

  // ---- typed by hand: ^ and _ as in a text, and what needs no marks
  const typed=await p.evaluate(async()=>{
    const out=[];for(const s of ['R^a','BAr^F_4','C_{1-6}alkyl','C1-C6 alkyl','R¹','Rᵃ','CO₂Me','^{13}CH3','SO4^{2-}','R_1','my_label','a\\^b']){
      const d=new D(),c=d.addAtom(0,0),q=d.addAtom(14.4,0);d.addBond(c.id,q.id);io.applyLabel(d,q,s);out.push([s,(await looks(d))[0],q.label||q.iso+q.el].join(' | '));}
    return out;
  });
  assert.deepEqual(typed,['R^a | R^a right | R^a','BAr^F_4 | BAr^F_4 right | BAr^F4','C_{1-6}alkyl | C_1–6alkyl right | C1-6alkyl','C1-C6 alkyl | C_1-C_6 alkyl right | C1-C6 alkyl','R¹ | R^1 right | R1','Rᵃ | R^a right | R^a','CO₂Me | CO_2Me right | CO2Me',
    '^{13}CH3 | ^13CH_3 right | 13C','SO4^{2-} | SO_4^2− right | SO4-2','R_1 | R_1 right | R_1','my_label | my_label right | my_label','a\\^b | a^b right | a\\^b']);
  // A change of preset must actually resize this fragment. Reapplying it
  // must not retype any paper coordinates or consume a pending redo.
  const labels=await p.evaluate(async()=>{
    const {cleanNick}=await import('./js/abbrev.js'),{setEnd}=await import('./js/label-ends.js');
    const {presetById}=await import('./js/styles.js');
    const {nativeText,parseDrawingText}=await import('./js/native-file.js');
    const {normalizeArtwork}=await import('./js/artwork.js');
    const {buildScene}=await import('./js/render.js');
    const nick=cleanNick({atoms:[['C',0,0,1,0],['C',0,0,1.5,.866],['O',0,0,2.5,.866]],
      bonds:[[0,1,1],[1,2,1]],links:[0,2],left:'OH2CH2C'});
    const results=[];
    for(const [x,y,t] of [[.6,.95,.3],[4.8,7.6,2.4],[100000.6,-75000.9,.3]]){
      const d=new D(),dx=40*Math.cos(t),dy=40*Math.sin(t);
      const l=d.addAtom(x-dx,y-dy),u=d.addAtom(x,y,{label:'CH2CH2O',nick}),r=d.addAtom(x+dx,y+dy);
      d.addBond(l.id,u.id);setEnd(d.addBond(u.id,r.id),u.id,2,0);d.touch();
      for(const id of ['acs1996','rsc','slides'])for(const selection of [false,true]){
        const preset=presetById(id);
        const load=doc=>{a.replaceDoc(D.fromJSON(parseDrawingText(nativeText(doc,D.fromJSON))));a.editor.selectAll();};
        const apply=()=>selection?a.applyStyleToSelection(preset):a.applyStyleToDoc(preset);
        load(d);apply();
        const resized=a.doc.atoms.get(l.id).x!==x-dx;
        if(t===.3&&id==='acs1996'){
          const scene=buildScene(a.doc),atom=a.doc.atoms.get(u.id);
          const oxygen=scene.labels.get(atom.id).runs.find(run=>run.s==='O');
          const end=scene.bondGeom.get([...a.doc.bonds.keys()].at(-1));
          if(!oxygen||!end?.main||end.main.p.x<oxygen.x||end.main.p.x>oxygen.x+oxygen.w)
            throw Error('angled bond must start at the oxygen, not below the first carbon');
        }
        load(a.doc);
        a.history.run(()=>{a.doc.atoms.get(l.id).x+=.125;a.doc.touchGeometry();});
        const expected=a.doc.atoms.get(l.id).x;
        a.history.undo();a.editor.selectAll();
        const initial=a.history.snapshot(),mark=a.history.position();
        apply();
        if(!selection)a.history.run(()=>normalizeArtwork(a.doc,a.editor.sel));
        const same=a.history.canRedo()&&a.history.position()===mark&&a.history.snapshot()===initial;
        a.history.redo();
        results.push({id,selection,t,resized,same,replayed:a.doc.atoms.get(l.id).x===expected,
          chemistry:io.identifiers(a.doc).smiles});
      }
    }
    // Font size alone also changes the space needed by a multi-port label.
    const old=presetById('acs1996');a.applyStyleToDoc(old);
    const point=()=>[...a.doc.atoms.values()].at(-1).x,prior=point();
    a.applyStyleToDoc({...old,labelSize:old.labelSize+2});
    const expanded=point();a.history.undo();
    return {results,reflow:prior!==expanded&&point()===prior};
  });
  assert.equal(labels.results.length,18);
  for(const row of labels.results)assert(row.resized&&row.same&&row.replayed&&row.chemistry==='CCCOC',JSON.stringify(row));
  assert(labels.reflow,'a real change of label size must reflow and undo');
  // Styles must leave room for both printed ends. Exercise a C-F arm
  // which used to disappear, a deliberately unequal hand-drawn ether,
  // an older damaged sheet, and a short oxygen arm leading to a chain.
  const portChecks=await p.evaluate(async()=>{
    const {buildScene}=await import('./js/render.js');
    const {cleanNick}=await import('./js/abbrev.js'),{setEnd}=await import('./js/label-ends.js');
    const {makeStyle,presetById}=await import('./js/styles.js');
    const {nativeText,parseDrawingText}=await import('./js/native-file.js');
    const cases=[];
    for(const name of ['fluoro','hand','old','branch','short'])for(const selection of [false,true]){
      const d=new D(), inverted=name==='fluoro';
      if(inverted||name==='hand')d.style=makeStyle(presetById('rsc'));
      const nick=cleanNick({atoms:[[inverted?'O':'C',0,0,1,0],['C',0,0,1.5,.866],[inverted?'C':'O',0,0,2.5,.866]],
        bonds:[[0,1,1],[1,2,1]],links:[0,2],left:inverted?'CH2CH2O':'OCH2CH2'});
      const [x,y,tx,ty,ex,ey]={
        fluoro:[60,60,72.2,60,76.99514213717448,53.1901425039068],
        hand:[60,60,72.2,60,105.71648160702813,59.00000057824071],
        old:[-26.128339491433657,-5.613685632744857,-4.90972821962795,.95,-4.328332288938384,7.513685632744855],
        branch:[-21.952622898861797,-7.258483439816053,.6,.95,27.58406235091372,11.132337649086285],
        short:[-40,0,0,0,40,0]
      }[name];
      const l=d.addAtom(x,y,{el:name==='hand'?'F':'C'});
      const u=d.addAtom(tx,ty,{label:inverted?'OCH2CH2':'CH2CH2O',nick});
      const r=d.addAtom(ex,ey,{el:inverted?'F':'C'});
      const left=d.addBond(l.id,u.id),right=d.addBond(u.id,r.id);
      setEnd(right,u.id,2,0);
      if(name==='branch'){
        for(let [c,degs] of [[l,[145,205]],[r,[81,135]]])for(const deg of degs){
          const h=deg*Math.PI/180,next=d.addAtom(c.x+32*Math.cos(h),c.y+32*Math.sin(h));
          d.addBond(c.id,next.id);c=next;
        }
      }
      d.touch();
      const load=doc=>{a.replaceDoc(D.fromJSON(parseDrawingText(nativeText(doc,D.fromJSON))));a.editor.selectAll();};
      const metrics=()=>{
        const scene=buildScene(a.doc);
        const spans=[...a.doc.bonds.values()].map(b=>{
          const g=scene.bondGeom.get(b.id),e=g?.main;
          if(!e)throw Error('missing '+name+' bond '+b.id);
          return {id:b.id,ink:Math.hypot(e.p.x-e.q.x,e.p.y-e.q.y),length:Math.hypot(g.a.x-g.b.x,g.a.y-g.b.y),
            theta:Math.atan2(g.b.y-g.a.y,g.b.x-g.a.x)};
        });
        const arm=id=>spans.find(o=>o.id===id);
        return {spans,ratio:arm(right.id).length/arm(left.id).length,sm:io.identifiers(a.doc).smiles};
      };
      load(d);const original=metrics();
      for(const id of ['acs1996','rsc','nature']){
        const preset=presetById(id);
        const apply=()=>selection?a.applyStyleToSelection(preset):a.applyStyleToDoc(preset);
        a.editor.selectAll();const before=nativeText(a.doc);
        apply();const after=metrics();
        if(name==='old'&&id==='acs1996'&&before!==nativeText(a.doc))throw Error('same-style compression under text');
        if(name==='hand'&&Math.abs(original.ratio-after.ratio)>1e-6)throw Error('lost manual arm ratio');
        if(!after.sm||after.sm!==original.sm)throw Error('identity changed '+name);
        for(const w of after.spans){
          const raw=original.spans.find(v=>v.id===w.id);
          if(Math.abs(Math.sin((raw.theta-w.theta)/2))>1e-6||w.ink<2*preset.lineWidth)
            throw Error('angle or visible line '+name+' '+id+' '+JSON.stringify(w));
          if(name==='branch'&&w.id!==left.id&&w.id!==right.id&&Math.abs(w.length-preset.bondLength)>1e-6)
            throw Error('scaled the backbone to fit one arm');
        }
        load(a.doc);
        const snapshot=nativeText(a.doc),mark=a.history.position();apply();
        if(mark!==a.history.position()||snapshot!==nativeText(a.doc))throw Error('repeat drift '+name+' '+id);
        cases.push([name,id,selection]);
      }
    }
    return cases.length;
  });
  assert.equal(portChecks,30);
  // A label can point inwards over the x-coordinate of its neighbour
  // without touching its ink. Preserve that angle and the reversible
  // spelling when restyling; keep an explicitly entered alternate as is.
  const paper=await p.evaluate(async()=>{
    const {buildScene}=await import('./js/render.js'),{cleanNick}=await import('./js/abbrev.js');
    const {setEnd}=await import('./js/label-ends.js'),{presetById}=await import('./js/styles.js');
    const {nativeText,parseDrawingText}=await import('./js/native-file.js');
    const linker=(d,reverse=false)=>{
      const [one,other]=reverse?['O','C']:['C','O'];
      const nick=cleanNick({atoms:[[one,0,0,1,0],['C',0,0,1.5,.866],[other,0,0,2.5,.866]],
        bonds:[[0,1,1],[1,2,1]],links:[0,2]});
      return d.addAtom(0,0,{label:reverse?'OCH2CH2':'CH2CH2O',nick});
    };
    const reopen=d=>{a.replaceDoc(D.fromJSON(parseDrawingText(nativeText(d,D.fromJSON))));a.editor.selectAll();};
    const shortest=scene=>Math.min(...[...scene.bondGeom.values()].map(({main})=>main?Math.hypot(main.p.x-main.q.x, main.p.y-main.q.y):0));
    let count=0;
    for(const angle of [-120,-60,-45,-30,0,30,45,60,90,120])for(const first of [false,true]){
      const d=new D(),rad=angle*Math.PI/180,bl=d.style.bondLength;
      const f=d.addAtom(-bl*Math.cos(rad),-bl*Math.sin(rad),{el:'F'}),l=linker(d),c=d.addAtom(37.1664+bl,0);
      d.addBond(f.id,l.id);setEnd(d.addBond(l.id,c.id),l.id,2,0);d.touch();reopen(d);
      if(first)a.applyStyleToDoc(presetById('rsc'));
      const at=()=>[...a.doc.atoms.values()].flatMap(q=>[q.x,q.y]),points=at();
      for(const side of ['OCH2CH2','CH2CH2O']){
        a.editor.selectAll();a.editor.flipSelection('h');
        const scene=buildScene(a.doc);
        if(scene.labels.get(l.id).runs.map(r=>r.s).join('')!==side||shortest(scene)<a.doc.style.lineWidth*1.5)
          throw Error('mirror lettering or visible bond '+angle+' '+side);
        if(side==='OCH2CH2'){
          const held=nativeText(a.doc),mark=a.history.position();
          a.applyStyleToDoc(presetById(a.doc.style.id));
          if(mark!==a.history.position()||held!==nativeText(a.doc))throw Error('identical style changed mirror '+angle);
          reopen(a.doc);
        }
      }
      if(at().some((x,i)=>Math.abs(x-points[i])>1e-6)||io.identifiers(a.doc).smiles!=='COCCF')throw Error('mirror round trip '+angle);
      count++;
    }
    for(const style of ['acs1996','nature','slides'])for(const tilt of [false,true]){
      const d=new D();d.style={...d.style,...presetById('rsc')};
      const left=d.addAtom(-12.2,0),u=linker(d,true),right=tilt?d.addAtom(32.8904,8.5,{el:'F'}):d.addAtom(39.343,0,{el:'F'});
      d.addBond(left.id,u.id);setEnd(d.addBond(u.id,right.id),u.id,2,0);d.touch();reopen(d);
      a.applyStyleToDoc(presetById(style));
      const saved=nativeText(a.doc);reopen(a.doc);a.applyStyleToDoc(presetById(style));
      if(shortest(buildScene(a.doc))<1||nativeText(a.doc)!==saved||io.identifiers(a.doc).smiles!=='COCCF')
        throw Error('far CH2 clipped on direct restyle '+style);
      count++;
    }
    const d=new D(),x=d.addAtom(-12,20.78461),u=linker(d),y=d.addAtom(49.1664,20.78461);
    const left=d.addAtom(0,41.56922),right=d.addAtom(37.1664,41.56922);
    d.addBond(x.id,u.id);setEnd(d.addBond(u.id,y.id),u.id,2,0);
    d.addBond(x.id,left.id);d.addBond(left.id,right.id);d.addBond(right.id,y.id);d.touch();reopen(d);
    const saved=nativeText(a.doc),ref=io.identifiers(a.doc).smiles;
    const angle=()=>{
      const scene=buildScene(a.doc),b=[...a.doc.bonds.values()].find(b=>b.ends),g=scene.bondGeom.get(b.id);
      if(!g.main||shortest(scene)<3)throw Error('obscured ring edge');
      return Math.atan2(g.b.y-g.a.y,g.b.x-g.a.x);
    };
    const before=angle();
    a.editor.flipSelection('h');
    if(Math.abs(before+angle()-Math.PI)>1e-6||io.identifiers(a.doc).smiles!==ref)
      throw Error('ring oxygen must follow the mirrored bond');
    a.history.undo();a.editor.selectAll();
    a.expandAbbreviations();
    const min=shortest(buildScene(a.doc)),expanded=io.identifiers(a.doc).smiles,n=a.doc.atoms.size;
    a.history.undo();
    return {count,ref,expanded,min,n,restored:JSON.parse(saved).atoms.every(q=>a.doc.atoms.get(q.id)?.x===q.x)};
  });
  assert.equal(paper.count,26);
  assert.equal(paper.ref,'C1CCCOCC1');
  assert.equal(paper.expanded,paper.ref);
  assert(paper.restored&&paper.min>8&&paper.n===7,'ring expansion must leave the other side of the ring intact');
  console.log('Group labels: 6 chains with several bonds through .chemdoc, CDXML, CDX, the clipboard, clean-up, flips and expansion, '+words.runs.length+' raised and lowered labels, labels on two lines and '+typed.length+' typed ones passed.');
},{width:1400,height:900,init:p=>p.addInitScript(()=>{
  const s=window.hostState={clip:null};
  window.go={main:{App:{
    GetStartupFile:async()=>null,OleStatus:async()=>({Supported:false}),EmbedState:async()=>({Active:false}),FileAssociationStatus:async()=>({Supported:false,Types:[]}),
    MatchOpenFile:async()=>'',CopyToClipboard:async d=>{s.clip=d;},ReadClipboard:async()=>s.clip,FindFont:async()=>({ID:0}),LogError:async()=>{},ErrorLog:async()=>'',
  }}};
})}).catch(e=>{console.error(e);process.exitCode=1;});
