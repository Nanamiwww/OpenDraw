const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  const proof=process.env.OD_GUIDE_PROOF;
  const state=()=>p.evaluate(()=>a.doc.toJSON());
  for(const [tag,smiles,selected,defect] of [
    ['ring','O=C(O)c1ccccc1OC(C)=O',[0,1,2,3,4],6],
    ['linker','CCCOCC',[0,5],2],
    ['ez','C/C=C/Cc1ccccc1',[0,1,2,3,4],6],
  ]){
    const ids=await p.evaluate(({smiles,defect})=>{
      const d=new D();const ids=io.addMolToDoc(d,io.smilesToMol(smiles),{}).atoms;
      const at=d.atoms.get(ids[defect]);at.x+=.56*d.style.bondLength;at.y-=.37*d.style.bondLength;d.touchGeometry();
      a.tabs.create({doc:d,path:'',name:'example'},true);
      const e=a.editor;e.setTool(a.selectTool());e.clearSelection();
      a.ui.refresh();e.fit();e.setZoom(3.1);e.centerOn({x:0,y:0});e.requestRender();
      return ids;
    },{smiles,defect});
    await frame();
    const point=id=>p.evaluate(id=>{
      const e=a.editor,r=e.svg.getBoundingClientRect(),v=e.toScreen(a.doc.atoms.get(id));
      return [r.left+v.x,r.top+v.y];
    },id);
    const snapshot=async(key)=>{
      if(!proof)return;
      await frame();
      const [x,y]=await p.evaluate(()=>{
        const e=a.editor,r=e.svg.getBoundingClientRect(),v=e.toScreen({x:0,y:0});
        return [r.left+v.x,r.top+v.y];
      });
      await p.screenshot({path:path.join(proof,'fixed-'+tag+'-'+key+'.png'),clip:{x:x-235,y:y-202,width:470,height:405},animations:'disabled'});
    };
    const before=await state();
    await snapshot('before');
    for(const [i,j] of selected.entries()){
      if(i)await p.keyboard.down('Shift');
      await p.mouse.click(...await point(ids[j]));
      if(i)await p.keyboard.up('Shift');
    }
    await frame();
    assert.deepEqual(await p.evaluate(()=>[...a.editor.selectedAtomIds()].sort((a,b)=>a-b)),selected.map(i=>ids[i]));
    await p.locator('#menubar button').getByText('结构',{exact:true}).click();
    await p.locator('#popups').getByText('布局与样式',{exact:true}).hover();
    await p.locator('#popups').getByText('固定选区并整理结构',{exact:true}).click();
    await frame();const after=await state();assert.notDeepEqual(after,before);
    for(const i of selected)assert.deepEqual(after.atoms.find(x=>x.id===ids[i]),before.atoms.find(x=>x.id===ids[i]));
    assert.deepEqual(after.bonds,before.bonds);
    await p.keyboard.press('Escape');await frame();
    await snapshot('after');
    await p.keyboard.press('Control+z');await frame();assert.deepEqual(await state(),before);
    await p.keyboard.press('Control+y');await frame();assert.deepEqual(await state(),after);
  }
  console.log('Fixed selection via pointer and menu: ring, disjoint anchors, E/Z, undo and redo');
},{width:1280,height:840,scale:1.5});
