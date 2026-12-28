// Synthetic CTfiles, checked through the same page, read paths and undo as a user.
const assert=require('node:assert/strict'),probe=require('./browser-local.cjs');
const pad=x=>String(x).padStart(3);
const components=[
  [['C','C','O'],[7,11,28],[[1,2,1],[2,3,2]]],
  [['O'],[12],[]],
  [['C','C','O','O'],[7,11,28,12],[[1,2,1],[2,3,1],[2,4,1]]],
  [['N'],[0],[]]
];
function fixture(v3=false,{map=rows=>rows,elem,flags=false}={}){
  const src=structuredClone(components); if(elem)src[2][0][0]=elem;
  const maps=map(src.map(r=>r[1]));
  const blocks=src.map(([atoms,,bonds],j)=>{
    const positions=[[0,0],[1.4,0],[2,1.2],[2,-1.2]];
    if(v3)return [
      'BEGIN CTAB','COUNTS '+atoms.length+' '+bonds.length+' 0 0 0','BEGIN ATOM',
      ...atoms.map((s,i)=>[i+1,s,...positions[i],0,maps[j][i]].join(' ')), 'END ATOM',
      ...(bonds.length?['BEGIN BOND',...bonds.map(([a,b,o],i)=>[i+1,o,a,b].join(' ')+(flags?' RXCTR=2':'')),'END BOND']:[]),
      'END CTAB'
    ].map(s=>'M  V30 '+s).join('\n');
    return ['$MOL','','  OpenDraw','',pad(atoms.length)+pad(bonds.length)+'  0  0  0  0            999 V2000',
      ...atoms.map((s,i)=>[...positions[i],0].map(n=>n.toFixed(4).padStart(10)).join('')+' '+s.padEnd(3)+' 0'+'  0'.repeat(8)+pad(maps[j][i])+'  0  0'),
      ...bonds.map(([a,b,o])=>pad(a)+pad(b)+pad(o)+'  0  0  0'+(flags?'  2':'  0')),'M  END'].join('\n');
  });
  return [(v3?'$RXN V3000':'$RXN'),'Hydration','  OpenDraw','',...(v3?
    ['M  V30 COUNTS 2 1 1','M  V30 BEGIN REACTANT',blocks[0],blocks[1],'M  V30 END REACTANT',
      'M  V30 BEGIN PRODUCT',blocks[2],'M  V30 END PRODUCT','M  V30 BEGIN AGENT',blocks[3],'M  V30 END AGENT','M  END']:
    ['  2  1  1',...blocks])].join('\n');
}
probe(async ({p,frame})=>{
  const good=[fixture(),fixture(true)];
  const file=Text=>({Name:'hydration.rxn',Text});
  const state=()=>p.evaluate(()=>{
    const doc=D.fromJSON(JSON.parse(JSON.stringify(a.doc.toJSON())));
    return [...doc.arrows.values()].map(arrow=>{
      const row=arrow.rxn,atoms=doc.atoms;
      return [row?.map(r=>r.map(([id,n])=>[atoms.get(id).el,n])),
        row?.[0].every(([id])=>atoms.get(id).x<arrow.x1),row?.[1].every(([id])=>atoms.get(id).y<arrow.y1),
        row?.[2].every(([id])=>atoms.get(id).x>arrow.x2)];
    });
  });
  const expected=[[[['C',7],['C',11],['O',28],['O',12]],[['N',0]],[['C',7],['C',11],['O',28],['O',12]]],true,true,true];
  assert(await p.evaluate(()=>a.fileFilters('open').filter(f=>f.Pattern.includes('*.rxn')).length===2));
  assert(await p.evaluate(f=>a.loadFileData(f),file('\uFEFF'+good[0].replace(/\n/g,'\r\n'))));
  assert.deepEqual(await state(),[expected]);
  assert.equal(await p.evaluate(()=>[...a.doc.texts.values()].filter(t=>t.text==='+').length),1);
  const before=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  await p.evaluate(()=>{window.savedRXN=[];a.queueFileSave=async o=>{savedRXN.push(o);return o.defaultName}});
  for(const version of ['V2000','V3000','auto']){
    await p.evaluate(()=>a.ui.showExport());
    await p.locator('#export-format').selectOption('rxn');
    await p.locator('#export-mol').selectOption(version);
    await frame();
    assert.match(await p.locator('.xsize').innerText(),/反应物 2.*试剂 1.*产物 1.*原始映射/);
    await p.locator('.dialog .dfoot .primary').click();
    await p.waitForFunction(n=>savedRXN.length===n,['V2000','V3000','auto'].indexOf(version)+1);
    const result=await p.evaluate(()=>savedRXN.at(-1));
    assert(result.defaultName.endsWith('.rxn')&&result.filters[0].Pattern==='*.rxn');
    assert(result.data.startsWith(version==='V3000'?'$RXN V3000\n':'$RXN\n'));
    assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),before);
    assert(await p.evaluate(f=>a.loadFileData(f),file(result.data)));await frame();
    assert.deepEqual(await state(),[expected]);
    assert(await p.evaluate(f=>a.loadFileData(f),file(good[0])));await frame();
  }
  const invalid=await p.evaluate(async()=>{
    const {scopeRxn,writeRxn}=await import('./js/rxn-output.js');
    const {exportScope}=await import('./js/exporter.js');
    const {analysisGroups}=await import('./js/stoichiometry.js');
    const scope=exportScope(a,false);scope.atoms.delete([...scope.atoms][0]);
    const check=fn=>{try{fn();return false}catch{return true}};
    const group=analysisGroups(a.doc);
    group.forEach((r,i)=>r.role=i===0?'in':'out');
    return [check(()=>scopeRxn(a.doc,scope)),check(()=>scopeRxn(a.doc,{...scope,arrows:new Set()})),
      check(()=>writeRxn(a.doc,group,new Map([[group[0].atoms[0],1000]])))];
  });
  assert.deepEqual(invalid,[true,true,true]);
  await p.evaluate(async f=>{be.openFile=async()=>f;await a.importFile()},file(good[1]));
  assert.deepEqual(await state(),[expected,expected]);
  await p.evaluate(()=>a.history.undo()); await frame(); assert.deepEqual(await state(),[expected]);
  await p.evaluate(async text=>{be.paste=async()=>({text});await a.paste()},good[0]);
  assert.deepEqual(await state(),[expected,expected]);
  await p.evaluate(text=>{
    const dt=new DataTransfer();dt.items.add(new File([text],'drag.RXN',{type:'text/plain'}));
    document.querySelector('#canvasWrap').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
  },good[1].replaceAll(' AGENT',' REAGENT'));
  await p.waitForFunction(()=>a.doc.arrows.size===1 && a.fileName==='drag');
  assert.deepEqual(await state(),[expected]);
  for(const v3 of [false,true]){
    const bad=[fixture(v3,{map:m=>(m[1][0]=7,m)}),fixture(v3,{map:m=>(m[0][0]=1000,m)}),
      fixture(v3,{elem:'N'}),fixture(v3,{map:m=>(m[3][0]=4,m)})];
    for(const input of bad){
      const msg=await p.evaluate(t=>{try{a.insertChemText(a.doc,t,{x:0,y:0})}catch(e){return e.message}},input);
      assert.match(msg,/无法保留原子映射/);
    }
    const text=fixture(v3);
    for(const broken of [text.replace(v3?'COUNTS 2 1 1':'  2  1  1',v3?'COUNTS 1 1 1':'  1  1  1'),text.slice(0,-7),text+'\n'+text]){
      assert.equal(await p.evaluate(f=>a.loadFileData(f),file(broken)),false);
    }
    assert.deepEqual(await state(),[expected],'bad input must leave the drawing intact');
    assert(await p.evaluate(f=>a.loadFileData(f),file(fixture(v3,{flags:true}))));
    assert.deepEqual(await state(),[expected]);
    const warning=p.locator('#toasts .toast').filter({hasText:'处内容有简化或未保留'}).last();
    assert.equal(await p.evaluate(()=>a.doc.usedChecks().length),0);
    assert.equal(await warning.getByRole('button',{name:'查看',exact:true}).count(),0);
    await warning.getByRole('button',{name:'详情'}).click();
    assert.match(await warning.innerText(),/RXCTR、INVRET、EXACHG/);
  }
  const ordinary=good[0].split('$MOL\n')[1];
  assert.equal(await p.evaluate(text=>{try{io.parseChemText(text);return false}catch(e){return /映射/.test(e.message)}},ordinary),true);
  const blocked=await p.evaluate(async()=>{
    const {scopeRxn,writeRxn}=await import('./js/rxn-output.js');
    const {openStereoGroupChecks}=await import('./js/exporter.js');
    const d=new D(),rows=[];
    for(const x of [-80,80]){
      const {atoms}=io.addMolToDoc(d,io.smilesToMol('F[C@H](Cl)Br'),{center:{x,y:0}});
      const ck=d.addCheck('mol',[{kind:'stereo-groups'}],atoms);
      for(const id of atoms)d.atoms.get(id).chk=ck.id;
      rows.push({atoms,role:x<0?'in':'out'});
    }
    d.addArrow(-20,0,20,0);
    const only={atoms:new Set(d.atoms.keys()),arrows:new Set(d.arrows.keys())};
    const checks=[];
    for(const done of [false,true]){
      for(const ck of d.checks.values())ck.done=done;
      if(openStereoGroupChecks(d,only,{includeChecked:true})!==2)throw Error('stereo fixture');
      for(const v of ['auto','V2000','V3000']){
        for(const call of [()=>scopeRxn(d,only,v),()=>writeRxn(d,rows,new Map(),v)]){
          try{call();checks.push(false);}catch(e){checks.push(/相对构型分组/.test(e.message));}
        }
      }
    }
    return checks;
  });
  assert.deepEqual(blocked,Array(12).fill(true));
  console.log('RXN V2000/V3000: file open, insert, paste, drop, roles, maps, flags, history, round trips, invalid inputs and standalone MOL passed.');
}).catch(e=>{console.error(e);process.exitCode=1});
