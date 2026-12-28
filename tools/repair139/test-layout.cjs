// Actual frontend/History/rendering integration in an isolated headless browser.
// No native desktop, Office, system clipboard or registry mutations.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const S=path.resolve(process.argv[2]),O=path.resolve(process.argv[3]),baseline=process.argv.includes('--baseline');
fs.mkdirSync(O,{recursive:true});const out=path.join(O,'layout-results.json');if(fs.existsSync(out))throw Error('Use a fresh evidence directory');
const D=path.join(S,'frontend/dist'),fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'four-bridges.chemdoc'),'utf8'));
let server,browser,p,origin;const result={source:S,baseline,tests:[],errors:[]};
async function reset(mode='all',alter=''){
 await p.evaluate(async({fixture,mode,alter})=>{
  window.a=__app;window.Doc=(await import('./js/model.js')).Doc;window.io=await import('./js/io.js');window.RDK=await import('./js/rdkit.js');await RDK.loadRDKit('lib/');
  window.ar=await import('./js/arrange.js');window.render=await import('./js/render.js');window.namer=await import('./js/namer.js');window.naming=await import('./js/naming.js');window.identity=await import('./js/identity.js');
  a.ui.closeModal();a.replaceDoc(Doc.fromJSON(fixture));a.history.clear();
  if(alter==='single'||alter==='en'||alter==='zh'){
   const keep=new Set([...a.doc.atoms.keys()].slice(0,13));
   for(const [id,b]of a.doc.bonds)if(!keep.has(b.a)||!keep.has(b.b))a.doc.bonds.delete(id);
   for(const id of a.doc.atoms.keys())if(!keep.has(id))a.doc.atoms.delete(id);
   for(const [id,t]of a.doc.texts)if(!keep.has(t.gen.atoms[0])||(alter!=='single'&&t.gen.lang!==alter))a.doc.texts.delete(id);
   a.doc.touch();a.replaceDoc(Doc.fromJSON(a.doc.toJSON()));
  }
  if(alter==='obstacles'){a.doc.addText(0,130,'Manual obstacle',{size:18});a.doc.addArrow(-200,170,200,170);}
  if(alter==='styled')for(const t of a.doc.texts.values()){t.size=t.gen.lang==='en'?20:16;t.bold=true;t.align='right';t.text+='\nextra line';} 
  if(alter==='incomplete'){const t=[...a.doc.texts.values()][0];t.gen.atoms=t.gen.atoms.slice(1);}
  if(alter==='deleted'){const t=[...a.doc.texts.values()][0];t.gen.atoms.push(999999);}
  if(alter==='salt'){
   const ids=[...a.doc.atoms.keys()].slice(0,26);for(const t of a.doc.texts.values())t.gen.atoms=ids;
  }
  if(alter==='real-salt'){
   const d=new Doc();io.addMolToDoc(d,io.smilesToMol('CC[O-].[Na+]'),{});a.replaceDoc(d);a.editor.selectAll();
   await a.generateNames('en');a.editor.selectAll();await a.generateNames('zh');
   if(d.texts.size!==2)throw Error('salt name fixture generation failed');
  }
  a.doc.touch();a.editor.render();a.editor.setTool({kind:'select'});a.editor.clearSelection();
  if(mode==='all')a.editor.selectAll();
  else if(mode==='atoms')a.editor.sel.atoms=new Set(a.doc.atoms.keys());
  else if(mode==='partial')a.editor.sel.atoms=new Set([[...a.doc.atoms.keys()][0]]);
  else if(mode==='first')a.editor.sel.atoms=new Set([...a.doc.atoms.keys()].slice(0,13));
  else if(mode==='texts')a.editor.sel.texts=new Set(a.doc.texts.keys());
  a.editor.selectionChanged();a.editor.render();a.history.clear();
  window.before=JSON.stringify(a.doc.toJSON());
  window.beforeStale=[...a.doc.texts.values()].filter(t=>t.gen&&identity.nameStale(a.doc,t)).map(t=>t.id);
  window.canonical=()=>namer.namingGroups(a.doc,[...a.doc.atoms.keys()]).map(g=>{const m=RDK.rdkit().get_mol(io.docToMolfile(a.doc,g.frags.flat()).molblock);try{return m.get_smiles()}finally{m.delete()}});
  window.identities=canonical();
  window.inspect=()=>{
   const sc=a.editor.currentScene(),texts=[...a.doc.texts.values()].filter(t=>t.gen),boxes=texts.map(t=>({id:t.id,box:render.layoutText(a.doc,t).box}));
   const hit=(b,c)=>b.x1<c.x2-1e-5&&b.x2>c.x1+1e-5&&b.y1<c.y2-1e-5&&b.y2>c.y1+1e-5;
   const atoms=a.doc.fragments().map(f=>ar.atomsBox(a.doc,sc,f));const collisions=[];
   for(let i=0;i<boxes.length;i++){
    for(let j=i+1;j<boxes.length;j++)if(hit(boxes[i].box,boxes[j].box))collisions.push(['text',boxes[i].id,boxes[j].id]);
    atoms.forEach((b,j)=>{if(hit(boxes[i].box,b))collisions.push(['structure',boxes[i].id,j]);});
   }
   const unchangedMeta=texts.every(t=>{const old=JSON.parse(before).texts.find(x=>x.id===t.id);return old&&JSON.stringify({...t,x:0,y:0})===JSON.stringify({...old,x:0,y:0})});
   const attachments=[],groups=new Map();
   for(const t of texts){const key=[...t.gen.atoms].sort((a,b)=>a-b).join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t)}
   for(const ts of groups.values()){
    const b=ar.atomsBox(a.doc,sc,ts[0].gen.atoms),bs=ts.map(t=>render.layoutText(a.doc,t).box),bl=a.doc.styleOf(a.doc.atoms.get(ts[0].gen.atoms[0])).bondLength;
    attachments.push({gap:Math.min(...bs.map(b=>b.y1))-b.y2,expectedGap:.55*bl,centerErrors:bs.map(x=>(x.x1+x.x2-b.x1-b.x2)/2)});
   }
   return{collisions,attachments,unchangedMeta,stale:texts.filter(t=>identity.nameStale(a.doc,t)).map(t=>t.id),beforeStale,identities:canonical(),beforeIdentities:identities,texts:boxes,atoms,undo:a.history.undoStack.length,doc:a.doc.toJSON()};
  };
 },{fixture,mode,alter});
}
async function record(name,fn){try{const detail=await fn();result.tests.push({name,passed:true,detail});console.log('PASS',name)}catch(e){result.tests.push({name,passed:false,error:e.stack});console.error('FAIL',name,e.message)}fs.writeFileSync(out+'.progress.json',JSON.stringify(result,null,2));}
function valid(r,chem=true){assert.deepEqual(r.collisions,[]);assert.deepEqual(r.stale,r.beforeStale);assert.ok(r.unchangedMeta);for(const a of r.attachments){assert.ok(Math.abs(a.gap-a.expectedGap)<1e-5,'name detached from its structure');assert.ok(a.centerErrors.every(x=>Math.abs(x)<1e-5),'name not centered under its structure')}if(chem)assert.deepEqual(r.identities,r.beforeIdentities);}
(async()=>{
 server=http.createServer((req,res)=>{const f=path.resolve(D,decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html');if(!f.startsWith(D+path.sep)){res.writeHead(403);return res.end()}fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.js':'text/javascript','.html':'text/html','.css':'text/css','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream'});res.end(e?'missing':b)})});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,chromiumSandbox:true});
 const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1344,height:840}});await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 p=await ctx.newPage();p.on('pageerror',e=>result.errors.push(e.stack));await p.goto(origin);await p.waitForFunction(()=>window.__app?.tabs?.items);await p.evaluate(()=>document.fonts.ready);await require('../browser-local.cjs').until(p,async()=> (await import('./js/rdkit.js')).rdkitReady());
 await record('original-native-reproduction',async()=>{await reset();const r=await p.evaluate(()=>{a.editor.flipSelection('h');a.editor.rotateSelection(90);a.editor.fit();a.editor.render();return inspect()});if(baseline)assert.ok(r.collisions.length>0);else valid(r);await p.screenshot({path:path.join(O,'original-reproduction.png')});fs.writeFileSync(path.join(O,'rotated.chemdoc'),JSON.stringify(r.doc));return r;});
 if(baseline)return;
 for(const mode of ['all','atoms','none'])for(const action of ['90','-90','17','h','v'])await record(`${mode}/${action}`,async()=>{await reset(mode);const r=await p.evaluate(action=>{if(['h','v'].includes(action))a.editor.flipSelection(action);else a.editor.rotateSelection(Number(action));return inspect()},action);valid(r);assert.equal(r.undo,1);return r;});
 for(const alter of ['single','en','zh','styled','obstacles','real-salt'])await record(alter,async()=>{await reset('atoms',alter);const r=await p.evaluate(()=>{a.editor.rotateSelection(90);return inspect()});valid(r);return r;});
 await record('full-multifragment-binding',async()=>{await reset('all','salt');const r=await p.evaluate(()=>{a.editor.rotateSelection(90);return inspect()});valid(r);assert.equal(r.undo,1);return r;});
 await record('consecutive-rotations-and-undo-redo',async()=>{await reset();return await p.evaluate(()=>{const checks=[];for(let i=0;i<4;i++){a.editor.rotateSelection(90);checks.push(inspect())}const after=JSON.stringify(a.doc.toJSON());for(let i=0;i<4;i++)a.history.undo();if(JSON.stringify(a.doc.toJSON())!==before)throw Error('undo mismatch');for(let i=0;i<4;i++)a.history.redo();if(JSON.stringify(a.doc.toJSON())!==after)throw Error('redo mismatch');return checks;}).then(rs=>{rs.forEach(r=>valid(r));return rs;});});
 for(const [mode,alter]of [['partial',''],['texts',''],['first','salt'],['atoms','incomplete'],['atoms','deleted']])await record(`binding-boundary/${mode}/${alter}`,async()=>{await reset(mode,alter);const r=await p.evaluate(()=>{const old=[...a.doc.texts.values()].map(t=>({...t}));a.editor.rotateSelection(90);return{old,after:[...a.doc.texts.values()]}});if(mode!=='texts'){const ids=alter==='incomplete'||alter==='deleted'?[r.old[0].id]:r.old.map(t=>t.id);for(const id of ids)assert.deepEqual(r.old.find(t=>t.id===id),r.after.find(t=>t.id===id));}else assert.notDeepEqual(r.old,r.after);return r;});
 await record('manual-text-transform',async()=>{await reset('all','obstacles');const r=await p.evaluate(()=>{const manual=[...a.doc.texts.values()].find(t=>!t.gen);const old={...manual};a.editor.rotateSelection(90);return{old,after:{...manual},state:inspect()}});valid(r.state);assert.notEqual(r.old.y,r.after.y);assert.equal(r.old.text,r.after.text);return r;});
 await record('json-reload-svg',async()=>{await reset();const r=await p.evaluate(async()=>{a.editor.rotateSelection(90);const json=JSON.stringify(a.doc.toJSON());a.replaceDoc(Doc.fromJSON(JSON.parse(json)));a.editor.render();const svg=(await import('./js/svgout.js')).itemsToSvg(a.editor.currentScene().items);return{state:inspect(),json,svg};});valid(r.state);assert.ok(r.svg.includes('(9S)'));fs.writeFileSync(path.join(O,'reopened.chemdoc'),r.json);fs.writeFileSync(path.join(O,'drawing-fragment.svg'),r.svg);await p.screenshot({path:path.join(O,'reopened.png')});return r.state;});
 await record('pointer-rotate',async()=>{await reset();const pos=await p.evaluate(()=>{a.editor.fit();a.editor.render();const r=a.editor.svg.getBoundingClientRect(),b=a.editor.selectionBox(),c=a.editor.toScreen({x:(b.x1+b.x2)/2,y:(b.y1+b.y2)/2}),h=a.editor.rotHandle;return{from:{x:r.x+h.x,y:r.y+h.y},to:{x:r.x+c.x+(c.y-h.y),y:r.y+c.y+(h.x-c.x)}}});await p.mouse.move(pos.from.x,pos.from.y);await p.mouse.down();await p.mouse.move(pos.to.x,pos.to.y,{steps:12});await p.mouse.up();const r=await p.evaluate(()=>inspect());valid(r);assert.equal(r.undo,1);return r;});
 await record('pointer-cancel',async()=>{await reset();const pos=await p.evaluate(()=>{a.editor.fit();a.editor.render();const r=a.editor.svg.getBoundingClientRect(),h=a.editor.rotHandle;return{x:r.x+h.x,y:r.y+h.y}});await p.mouse.move(pos.x,pos.y);await p.mouse.down();await p.mouse.move(pos.x+120,pos.y+70,{steps:4});await p.keyboard.press('Escape');await p.mouse.up();assert.ok(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())===before));return{restored:true};});
})().catch(e=>{result.fatal=e.stack;console.error(e.stack)}).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));result.counts={passed:result.tests.filter(t=>t.passed).length,failed:result.tests.filter(t=>!t.passed).length};fs.writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({counts:result.counts,errors:result.errors,fatal:result.fatal}));process.exitCode=result.fatal||result.counts.failed||result.errors.length?1:0;});
