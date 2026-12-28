const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(()=>{
    ['CC(=O)O','CCO','CC(=O)OCC','O'].forEach((s,i)=>io.addMolToDoc(a.doc,io.smilesToMol(s),{center:{x:180*i,y:50}}));
    a.doc.addArrow(245,50,310,50);a.editor.fit();a.ui.refresh();
    be.copyText=async s=>window.clip=s;
    a.queueFileSave=async s=>{window.saved=s.data;return 'mapped.svg';};
  });
  const initial=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  await p.getByText('分析',{exact:true}).first().click();await p.locator('#popups .mi-label').getByText('反应分析',{exact:true}).hover();
    await p.getByText('反应原子映射…',{exact:true}).click();
  const board=p.locator('.rx-map-board'), options=p.locator('.rx-bar select option'),actions=p.locator('.rx-dialog .dfoot button');
  await board.waitFor();await frame();
  const shot=async s=>{if(process.env.QA_DIR)await p.locator('.rx-dialog').screenshot({path:path.join(process.env.QA_DIR,s+'.png'),scale:'css'});};
  await shot('atom-map');
  assert.equal(await options.count(),2);
  const change=await p.locator('.rx-data').innerText();
  assert.match(change,/成键/);assert.match(change,/断键/);
  await p.locator('.rx-bar select').selectOption('1');await frame();
  await p.getByText('复制反应 SMILES',{exact:true}).click();
  assert.match(await p.evaluate(()=>clip),/:\d+\].+>>.*:\d+\]/);
  const atoms=board.locator('[data-id]');
  // Ethanol O from the left, ester ether O on the right.
  await atoms.nth(6).click();await atoms.nth(10).click();
  await p.waitForFunction(()=>document.querySelectorAll('.rx-bar select option').length===1);
  await frame();assert.match(await board.textContent(),/•/);
  await actions.nth(3).click();
  await p.waitForFunction(()=>window.saved?.startsWith('$RXN V3000'));
  const numbers=await p.evaluate(async()=>{
    const {parseRxn}=await import('./js/rxn.js'),r=parseRxn(saved);
    return [r.reactants.flatMap(m=>m.atoms.map(a=>a.rxnMap)),r.products.flatMap(m=>m.atoms.map(a=>a.rxnMap))];
  });
  assert.equal(numbers[0][6],numbers[1][3]);
  assert.deepEqual(numbers[0].slice().sort(),[1,2,3,4,5,6,7]);
  assert.deepEqual(numbers[1].slice().sort(),numbers[0].slice().sort());
  await actions.nth(2).click();
  const svg=await p.evaluate(()=>saved);
  assert(svg.includes('反应原子映射')&&!svg.includes('data-id'));
  await p.getByText('清除固定',{exact:true}).click();
  await p.waitForFunction(()=>document.querySelectorAll('.rx-bar select option').length===2);
  await p.locator('.rx-roles select').last().selectOption('omit');
  await p.waitForFunction(()=>document.querySelector('.rx-status').textContent.includes('不一致'));
  assert(await actions.first().isDisabled());
  await p.locator('.rx-bar input[type=checkbox]').check();await board.waitFor();
  assert.match(await p.locator('.rx-status').innerText(),/未对应/);
  await actions.last().click();assert.equal(initial,await p.evaluate(()=>JSON.stringify(a.doc.toJSON())));
  const isotopes=await p.evaluate(async()=>{
    const {researchGraph}=await import('./js/research-graph.js');
    const {reactionSide,proposeMapping,reactionChanges}=await import('./js/reaction-map.js');
    const {reactionSmiles}=await import('./js/mapped-smiles.js');
    return [1,2,3].map(iso=>{
      const doc=new D();
      const rows=['['+iso+'H]CO','OC['+iso+'H]'].map((s,i)=>{
        const pre=new Set(doc.atoms.keys());
        io.addMolToDoc(doc,io.smilesToMol(s),{center:{x:200*i,y:50}});
        const graph=researchGraph(doc,[...doc.atoms.keys()].filter(id=>!pre.has(id)));
        return {graph,index:i,role:i===0?'in':'out'};
      });
      if(rows.some(r=>!r.graph))return null;
      const A=reactionSide(rows.slice(0,1)),B=reactionSide(rows.slice(1));
      const r=proposeMapping(A,B),m=reactionChanges(A,B,r.results[0]);
      return [A.atoms.length,m.changes.length,reactionSmiles(rows,m.left,m.right)];
    });
  });
  assert.deepEqual(isotopes,[1,2,3].map(k=>{
    const s='['+k+'H:1][CH2:2][OH:3]';
    return [3,0,s+'>>'+s];
  }));
  console.log('Reaction mapping candidates, explicit pin, SVG/SMILES, incomplete reaction and read-only status passed');
},{scale:1});
