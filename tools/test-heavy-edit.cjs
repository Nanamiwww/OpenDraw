// Compare incremental screen ink against a fresh complete scene. Timings
// are descriptive and recorded only for local comparisons on one machine.
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=JSON.parse(fs.readFileSync('examples/aspirin.chemdoc','utf8'));
require('./browser-local.cjs')(async({p,frame,context})=>{
  p.setDefaultTimeout(60000);
  const session=await context.newCDPSession(p);
  async function memory(){
    await session.send('HeapProfiler.collectGarbage');
    const {usedSize,backingStorageSize}=await session.send('Runtime.getHeapUsage');
    return Math.round((usedSize+backingStorageSize)/104858)/10;
  }
  for(const count of [100,500,1000]){
    const report=await p.evaluate(async ({base,count})=>{
      const {buildScene}=await import('./js/render.js'),{itemsToSvg}=await import('./js/svgout.js');
      const {reviewStructure}=await import('./js/structure-checks.js');
      const now=()=>performance.now(),ms=t=>+(now()-t).toFixed(2);
      const raw={...base,atoms:[],bonds:[],nextId:count*base.nextId};
      for(let i=0;i<count;i++){
        const offset=i*base.nextId,x=i%25*142,y=Math.floor(i/25)*126;
        for(const a of base.atoms)raw.atoms.push({...a,id:a.id+offset,x:a.x+x,y:a.y+y});
        for(const b of base.bonds)raw.bonds.push({...b,id:b.id+offset,a:b.a+offset,b:b.b+offset});
      }
      const start=now();
      a.replaceDoc(D.fromJSON(raw));const ed=a.editor,d=a.doc;
      ed.fit();ed.render();const render=ms(start);
      const t0=now(),review=reviewStructure(d,ed.scene),check=ms(t0);
      if(review.items.length||review.partial)throw Error('Regular sheet review did not finish');
      // Stable seeded, ordered reference, including misses and atom exclusions.
      let seed=19;
      const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
      const samples=Array.from({length:180},(_,i)=>{
        const k=Math.floor(count*rand()),q=d.atoms.get(k*base.nextId+1);
        return [{x:q.x+rand()*130-65,y:q.y+rand()*105-53},
          {atomsOnly:i%5===0,excludeAtoms:i%4===0?new Set([q.id]):null}];
      });
      const oracle=()=>{
        // A pending edit bypasses the spatial shortlist; allow exactly the
        // same geometric tests and compare ids, kinds and bond fractions.
        a.history.begin();
        const slow=samples.map(pair=>ed.hitTest(...pair));
        a.history.cancel();
        const fast=samples.map(pair=>ed.hitTest(...pair));
        if(JSON.stringify(fast)!==JSON.stringify(slow))throw Error('Different pick at the same coordinates');
      };
      const t1=now();
      let ok=0;
      for(let i=0;i<1000;i++){
        const atom=d.atoms.get((i%count)*base.nextId+1);
        if(ed.hitTest(atom)?.id===atom.id)ok++;
      }
      const hit=ms(t1);
      oracle();
      window.compareInk=()=>{
        ed.render();
        const ref=buildScene(a.doc);
        const group=document.createElementNS('http://www.w3.org/2000/svg','g');
        group.innerHTML=itemsToSvg(ref.items);
        if(group.innerHTML!==ed.sceneLayer.innerHTML||JSON.stringify(ed.scene.bbox)!==JSON.stringify(ref.bbox))
          throw Error('Incremental screen and fresh drawing differ');
      };
      window.oracle=oracle;
      ed.clearSelection(false);ed.sel.atoms.add(1);ed.selectionChanged();
      window.first=a.history.snapshot();
      return {count,atoms:d.atoms.size,ok,hit,render,check};
    },{base,count});
    assert.equal(report.atoms,count*13);assert.equal(report.ok,1000);
    await frame();
    const before=await memory();
    const r=await p.evaluate(async steps=>{
      const durations=[],ed=a.editor;
      for(let k=0;k<steps;k++){
        const t=performance.now();
        ed.nudge(k%2?-0.25:.25,k%3?-.05:.11);
        durations.push(performance.now()-t);
        if(k===0||k===steps-1||k===10){
          compareInk();oracle();
          await new Promise(r=>requestAnimationFrame(r));
        }
      }
      const median=durations.sort((a,b)=>a-b)[steps>>1];
      window.last=a.history.snapshot();
      return {nudge:+median.toFixed(2),steps:a.history.undoStack.length,bytes:a.history.bytesHeld(),raw:first.length};
    },count===1000?200:32);
    assert.equal(r.steps,count===1000?200:32);
    assert(r.bytes<r.steps*r.raw*.32);
    await frame();
    const after=await memory();
    const accurate=await p.evaluate(()=>{
      const saved=a.history.position();
      a.history.undo();compareInk();a.history.redo();compareInk();
      const exact=a.history.snapshot()===last&&a.history.position()===saved;
      // A topology change, a different selection and a fresh-tab load must
      // discard every geometric shortcut.
      a.history.run(()=>{a.doc.addAtom(-101,-101,{el:'S'});});
      compareInk();
      const at=a.editor.hitTest({x:-101,y:-101});a.history.undo();
      return exact&&at?.type==='atom'&&a.history.snapshot()===last;
    });
    assert(accurate);console.log(JSON.stringify({...report,...r,before,after}));
  }
},{width:1420,height:900,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
