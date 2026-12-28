// Actionable notices belong to the drawing or selection that created them.
// Only the external transports are replaced. Never use the host clipboard.
const assert=require('node:assert/strict'),probe=require('./browser-local.cjs');
probe(async ({p,frame,waitForStartupRecovery})=>{
  await waitForStartupRecovery();
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const click=async(x,y)=>{await p.mouse.click(x,y);await frame();};
  const button=label=>p.locator('#toasts').getByRole('button',{name:label,exact:true});
  const original=()=>p.evaluate(()=>[...window.transfers]);
  const state=()=>p.evaluate(()=>[a.doc.atoms.size,!!a.doc.settings.showStereo,a.history.undoStack.length,!!a.dirty]);
  const newTab=async()=>{await key('Control+n');await probe.until(p,()=>a.tabs.available()&&!a.doc.atoms.size);};
  const late=async handle=>{await handle.evaluate(b=>b.click());await handle.dispose();await frame();};
  await p.evaluate(()=>{
    if (be.desktop || navigator.clipboard!==undefined) throw Error('Expected an isolated browser');
    window.transfers=[];
    be.copy=async ({fragment,png})=>{
      const f=JSON.parse(fragment);
      window.transfers.push([f.atoms.length,f.bonds.length,!!png?.length]);
      return {localOnly:true};
    };
    be.copyOle=async()=>{throw Error('Unexpected OLE transfer');};
  });
  const notice=button('显示标记');
  for (const mode of ['undo','switch','valid']) {
    // An independent first-use flag for each trial, in temporary settings.
    await p.evaluate(()=>{a.settings.seenStereoHint=false;});
    await key('w');await click(432,301);await notice.waitFor();
    if (mode==='valid') {
      await notice.click();await frame();
      assert.equal((await state())[1],true);
      await key('Control+z');assert.equal((await state())[1],false);
    } else {
      const old=await notice.elementHandle();
      if (mode==='undo') await key('Control+z');
      else await newTab();
      const before=await state();
      assert.equal(before[1],false);assert.equal(await notice.count(),0,mode);
      await late(old);assert.deepEqual(await state(),before);
    }
    await newTab();
  }

  const image=button('复制图片');
  for (const failure of ['browser','ReadError','Redirected']) {
    await key('6');await click(327,301);await click(659,301);await key('v');await key('Escape');
    const centers=await p.evaluate(()=>{
      const e=a.editor,r=e.svg.getBoundingClientRect();
      return a.doc.fragments().map(ids=>{
        const b=[...a.doc.bonds.values()].find(b=>ids.includes(b.a));
        const u=a.doc.atoms.get(b.a),v=a.doc.atoms.get(b.b);
        const z=e.toScreen({x:(u.x+v.x)/2,y:(u.y+v.y)/2});
        return [r.x+z.x,r.y+z.y];
      });
    });
    assert.equal(centers.length,2);
    const select=async index=>{
      await p.mouse.dblclick(...centers[index]);await frame();
      assert.equal(await p.evaluate(()=>a.editor.sel.atoms.size),6);
    };
    const offer=async()=>{
      if (failure!=='browser') await p.evaluate(which=>{
        window.prior=Object.getOwnPropertyDescriptor(be,'desktop');
        Object.defineProperty(be,'desktop',{configurable:true,value:true});
        be.oleStatus=async()=>({Supported:true,[which]:which==='ReadError'?'fixture':true});
      },failure);
      await key('Control+j');await image.waitFor();
      if (failure!=='browser') await p.evaluate(()=>Object.defineProperty(be,'desktop',window.prior));
      return image.elementHandle();
    };
    await select(0);
    const count=(await original()).length;
    let old=await offer();
    await key('Escape');assert.equal(await p.evaluate(()=>a.editor.sel.atoms.size),0);
    assert.equal(await image.count(),0);await late(old);
    await select(0);old=await offer();
    await select(1);assert.equal(await image.count(),0);await late(old);
    assert.equal((await original()).length,count);
    old=await offer();await image.click();await old.dispose();
    await probe.until(p,n=>window.transfers.length===n,count+1);
    assert.deepEqual((await original()).at(-1),[6,6,true]);
    old=await offer();await newTab();await key('1');await click(431,324);
    assert.equal(await image.count(),0);await late(old);
    assert.equal((await original()).length,count+1);
    await newTab();
  }
  assert.equal((await original()).length,3);

  // Ctrl-drag leaves a close copy. Ctrl+D must visibly explain the
  // non-uniform offset, only for the placement that needed it.
  const moved=p.locator('#toasts .toast-msg').filter({hasText:'目标位置已有内容'});
  for(const finish of ['tab','selection','undo','repeat']){
    await newTab();await key('b');await click(363,311);await key('v');await key('Control+a');
    const [x,y]=await p.evaluate(()=>{
      const e=a.editor,b=e.svg.getBoundingClientRect(),pt=e.toScreen([...a.doc.atoms.values()][0]);
      return [pt.x+b.x,pt.y+b.y];
    });
    await p.keyboard.down('Control');await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x+18,y+12,{steps:5});await p.mouse.up();await p.keyboard.up('Control');await frame();
    assert.equal((await state())[0],12);
    await key('Control+d');assert.equal((await state())[0],18);
    assert.equal(await moved.count(),1,finish);
    const old=await moved.elementHandle();
    if(finish==='tab')await newTab();
    else await key(finish==='undo'?'Control+z':finish==='selection'?'Escape':'Control+d');
    assert.equal(await old.evaluate(node=>node.isConnected),false,finish);
    await old.dispose();
    if(finish!=='repeat')assert.equal(await moved.count(),0,finish);
    else assert.equal((await state())[0],24);
  }
  assert.equal((await original()).length,3);
  console.log('Stereo hint: active, undo and switch. Image fallback: 3 transports × 4 scopes, no stale write. Local duplicate: tab, selection, undo and subsequent copy.');
},{secure:true,width:1300,height:820,init:p=>p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}))})
.catch(e=>{console.error(e);process.exitCode=1;});
