// Development-only comparison. Render the alternative in memory without
// changing saved workspaces, the application menu, or any shortcuts.
const assert=require('node:assert/strict'),path=require('path');
const groups={"zh-CN":"系列与对比","zh-TW":"系列與比較","en":"Series and comparisons","ja":"シリーズと比較","ko":"계열 및 비교","de":"Serien und Vergleiche","fr":"Séries et comparaisons","es":"Series y comparaciones","pt":"Séries e comparações","ru":"Серии и сравнение"};
require('./browser-local.cjs')(async({p,frame})=>{
 await p.evaluate(async()=>{a.ui.setDesktop(true);window.lang=await import('./js/i18n.js');
   window.cs=await import('./js/command-search.js');window.baseMenus=a.ui.menuDefs.bind(a.ui)});
 const top=p.locator('#menubar button').nth(5),menu=p.locator('#popups .menu');
 const stats=[];
 for(const [code,group] of Object.entries(groups))for(const [width,height,theme] of [[1366,768,'light'],[960,600,'dark']]){
  await p.setViewportSize({width,height});
  await p.evaluate(async({code,theme})=>{await lang.useLanguage(code,false);a.ui.closePopup();
    document.documentElement.dataset.theme=theme;a.ui.refresh()}, {code,theme});
  for(const compact of [false,true]){
   const summary=await p.evaluate(({compact,group})=>{
     const memberships=new Set(['compare','desk','series']);
     const identify=menus=>cs.menuCommands([menus[5]]).map(c=>[c.item.cmd,c.item.label,c.disabled,c.item.key]).sort((a,b)=>String(a).localeCompare(String(b)));
     const orig=baseMenus();
     a.ui.menuDefs=()=>{const menus=baseMenus(),items=menus[5].items;
       if(compact){
         const pos=items.findIndex(v=>v.cmd==='compare'),sub=items.slice(pos,pos+3);
         if(sub.length!==3||sub.some(v=>!memberships.has(v.cmd)))throw Error('unexpected menu order');
         items.splice(pos,3,{label:group,sub});
       }
       return menus;
     };
     const next=a.ui.menuDefs(),items=next[5].items,cmds=cs.menuCommands(next);
     return {same:JSON.stringify(identify(orig))===JSON.stringify(identify(next)),
       direct:items.some(c=>c.cmd==='optical'),n:items.filter(x=>x!=='-'&&!x.hidden&&!x.head).length,
       found:[...memberships].every(id=>{const j=cmds.find(c=>c.item.cmd===id);return !!j&&cs.findCommands(cmds,j.item.label).some(c=>c.item.cmd===id)})};
   },{compact,group});
   assert.deepEqual(summary,{same:true,direct:true,n:compact?12:14,found:true},code);
   await top.click();await frame();
   const rect=await menu.first().boundingBox();
   if(compact){await menu.first().locator('.mi-label').getByText(group,{exact:true}).hover();await menu.nth(1).waitFor();await frame()}
   const bad=await menu.evaluateAll(ms=>ms.some(m=>{const r=m.getBoundingClientRect();
     return r.top<0||r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||[...m.querySelectorAll('.mi-label,.mi-key')].some(t=>t.scrollWidth>t.clientWidth+2)}));
   assert(!bad,code+' '+width+' '+compact);
   if(process.env.QA_DIR&&code==='zh-CN')await p.screenshot({path:path.join(process.env.QA_DIR,'analysis-'+theme+'-'+summary.n+'.png'),scale:'css'});
   stats.push({code,width,theme,...summary,height:rect.height});
   await p.evaluate(()=>{a.ui.closePopup();a.ui.menuDefs=baseMenus});
  }
 }
 assert.equal(stats.length,40);console.log(JSON.stringify(stats));
},{secure:true,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1});
