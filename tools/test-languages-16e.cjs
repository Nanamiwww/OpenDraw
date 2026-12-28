// Use the live language picker, actual bond and arrow selection, tool
// strip, angle dialog and batch editor. Keep the same drawing in all ten
// locales. One round of undo must return to the original document.
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict'),path=require('node:path');
probe(async({p,frame})=>{
  const issues=[],langs=['zh-CN','zh-TW','ja','ko','de','ru','fr','es','pt','en'];
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const screen=async (code,name)=>{
    if(process.env.QA_DIR)await p.screenshot({path:path.join(process.env.QA_DIR,code+'-'+name+'.png'),animations:'disabled'});
  };
  const toLang=async code=>{
    if(await p.locator('html').getAttribute('lang')===code)return;
    await p.locator('#menubar button').nth(2).click();
    await p.getByText(/Language…$/i).first().click();
    await p.locator('[data-locale="'+code+'"]').click();
    await probe.until(p,c=>document.documentElement.lang===c&&!a.ui.modal,code);
    await frame();
  };
  async function pick(kind,id,add=false){
    const point=await p.evaluate(([kind,id])=>{
      const e=a.editor,r=e.svg.getBoundingClientRect(),d=a.doc,t=d[kind].get(id);
      const u=kind==='bonds'?d.atoms.get(t.a):{x:t.x1,y:t.y1},v=kind==='bonds'?d.atoms.get(t.b):{x:t.x2,y:t.y2};
      const q=e.toScreen({x:(u.x+v.x)/2,y:(u.y+v.y)/2});return [q.x+r.left,q.y+r.top];
    },[kind,id]);
    if(add)await p.keyboard.down('Shift');await p.mouse.click(...point);if(add)await p.keyboard.up('Shift');
    await frame();assert(await p.evaluate(([k,i])=>a.editor.sel[k].has(i),[kind,id]),kind+' '+id);
  }
  const inspect=async(code,name,scope)=>{
    await frame();
    const sel=p.locator(scope);await sel.waitFor({state:'visible'});
    const checks=await sel.evaluate((el,code)=>{
      const fails=[];
      for(const n of [el,...el.querySelectorAll('button:not([hidden]),label,.field,.fine-row,.note,.condition-pages,.condition-policy,.axis-turn span,.fine-note,fieldset')]){
        const r=n.getBoundingClientRect();if(!r.width||!r.height)continue;
        const text=n.innerText.trim().replace(/\s+/g,' ').slice(0,78),tag=n.className||n.tagName;
        if(r.left<-.5||r.right>innerWidth+.5||n.scrollWidth>n.clientWidth+2&&n.clientWidth>0)
          fails.push([tag,text,'width',n.clientWidth,n.scrollWidth]);
        if(n.matches('button')&&n.scrollHeight>n.clientHeight+2)fails.push([tag,text,'height']);
        if(n.matches('.axis-turn button')&&r.height>38)fails.push([tag,text,'line break',r.width,r.height]);
        if(!/^(zh|ja)/.test(code)&&/[\u4e00-\u9fff]/.test(text))fails.push([tag,text,'untranslated']);
      }
      for(const field of el.querySelectorAll('.field')){
        const label=field.querySelector('label'),control=field.querySelector('input');
        if(!label||!control)continue;
        const a=label.getBoundingClientRect(),b=control.getBoundingClientRect();
        if(a.bottom>b.top+1&&a.top<b.bottom-1&&a.right>b.left-.5)fails.push(['overlap',label.innerText]);
      }
      return fails;
    },code);
    issues.push(...checks.map(c=>[code,name,...c]));await screen(code,name);
  };
  const snap=()=>p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  const choose=p.waitForEvent('filechooser');await key('Control+o');
  await(await choose).setFiles(path.resolve(__dirname,'../examples/stepwise.chemdoc'));
  await probe.until(p,()=>a.doc.atoms.size===17&&a.tabs.available()&&!a.history.pending);
  await key('Escape');const initial=await snap(),ok=p.locator('.dialog .dfoot .primary');
  for(const code of langs){
    try{
      await p.setViewportSize({width:1200,height:790});await toLang(code);await key('Control+0');await key('Escape');
      await pick('bonds',3);await inspect(code,'ethene','#pProps .axis-turn');await key('Escape');
      await pick('bonds',8);await inspect(code,'bond','#pProps .axis-turn');
      await p.setViewportSize({width:1024,height:660});
      await inspect(code,'narrow-bond','#pProps .axis-turn');
      await key('Control+Shift+P');await p.locator('.cmd-query input').fill(code==='de'?'Strg+R':'Ctrl+R');await frame();
      const command=p.locator('.cmd-row[aria-selected=true]');
      assert(await command.evaluate(async el=>{
        const {icon}=await import('./js/icons.js'),ref=document.createElement('div');
        ref.innerHTML=icon('rotateAngle');
        return !!ref.firstChild&&el.querySelector('.cmd-icon svg')?.isEqualNode(ref.firstChild)&&
          icon('rotateAngle')!==icon('rotate');
      }));
      await screen(code,'rotate-command');await key('Escape');
      await p.locator('.axis-turn [data-dir=angle]').click();await frame();
      const angle=p.locator('.precise-turn input');
      await angle.fill('32.5');await inspect(code,'turn','.dialog:has(.precise-turn)');
      assert(await ok.isEnabled());await key('Escape');await key('Escape');assert.equal(await snap(),initial);
      await p.setViewportSize({width:1200,height:790});await frame();
      await pick('arrows',29);await pick('arrows',30,true);
      await p.locator('#pProps .condition-open').click();await frame();
      await p.locator('#condition-below-time').fill('90 min');
      await p.locator('#condition-below-temperature').fill('35');
      await inspect(code,'batch','.dialog:has(.batch-conditions)');
      await p.setViewportSize({width:820,height:600});
      await inspect(code,'small','.dialog:has(.batch-conditions)');
      assert(await ok.isEnabled());await ok.click();await ok.waitFor({state:'detached'});await key('Escape');
      assert.notEqual(await snap(),initial);await key('Control+z');assert.equal(await snap(),initial);
    }catch(e){await screen(code,'failure');console.error(code);throw e;}
  }
  assert.deepEqual(issues,[]);
  console.log('10 languages: full and partial bond axis controls, exact angle and two-step conditions with undo, 1200 and 820 px.');
},{width:1200,height:790,scale:1.25,secure:true});
