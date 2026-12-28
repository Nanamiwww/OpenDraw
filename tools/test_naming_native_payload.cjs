// Real frontend -> Go in-memory IStorage -> real frontend reload contract.
// Headless local browser only. No Office, clipboard, registry or native GUI.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const mode=process.argv[2],out=process.argv[3]&&path.resolve(process.argv[3]),returned=process.argv[4]&&path.resolve(process.argv[4]);
if(!['capture','reload'].includes(mode)||!out)throw Error('Usage: node test_naming_native_payload.cjs capture|reload <new-output-directory> [go-roundtrip.json]');
if(fs.existsSync(out))throw Error('Existing output protected: '+out);
fs.mkdirSync(out,{recursive:true});
const root=path.resolve(__dirname,'../frontend/dist'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const extraOraclePath=path.resolve(__dirname,'../testdata/ole/naming-major-extra-independent-gold.json'),extraOracleBytes=fs.readFileSync(extraOraclePath),extraOracle=JSON.parse(extraOracleBytes);
assert.equal(extraOracle.schema,1);
assert.deepEqual(extraOracle.rows.map(c=>c.id),['P3-central-monoester','diphosphate-explicit31P','mixed-two-P-retained-PH1']);
const referenceCases=currentExample=>[
 ...require('./rule22/showcase.json').map(row=>({...row,id:'22-'+row.id})),
 ...require('./rule21/showcase.json').map(currentExample).map(row=>({...row,id:'21-'+row.id})),
 ...require('./rule20/showcase.json'),
 {id:'19-organomagnesium',smiles:'Cl[Mg]c1ccccc1',en:'phenylmagnesium chloride',zh:'苯基氯化镁'},
 {id:'19-selenium-ring',smiles:'N=1[Se]N=C2C1C=CC=C2',en:'2,1,3-benzoselenadiazole',zh:'2,1,3-苯并硒二唑'},
 {id:'19-cyanidoferrate',smiles:'[Fe+2]123456.N#[C-]->1.N#[C-]->2.N#[C-]->3.N#[C-]->4.N#[C-]->5.N#[C-]->6.[K+].[K+].[K+].[K+]',en:'tetrapotassium hexacyanidoferrate(II)',zh:'六氰合铁(II)酸钾'},
 {id:'141-sulfoximide',smiles:'CS(=N)(=O)c1ccccc1',en:'S-methyl-S-phenylsulfoximide',zh:'S-甲基-S-苯基亚砜亚胺'},
 {id:'141-fused-sulfone',smiles:'O=S1(=O)c2ccccc2-c2ccccc21',en:'dibenzo[b,d]thiophene 5,5-dioxide',zh:'二苯并[b,d]噻吩 5,5-二氧化物'},
 {id:'17-PROXYL',smiles:'CC1(C)CCC(C)(C)N1[O]',en:'2,2,5,5-tetramethylpyrrolidin-1-oxyl',zh:'(2,2,5,5-四甲基吡咯烷-1-基)氧基自由基'},
 {id:'17-zinc-mixed',smiles:'N->[Zn+2](<-N)(<-N)<-O',en:'triammineaquazinc(II)',zh:'三氨·水合锌(II)离子'},
 {id:'17-FSI',smiles:'[Li+].FS(=O)(=O)[N-]S(=O)(=O)F',en:'lithium bis(fluorosulfonyl)imide',zh:'双(氟磺酰)亚胺锂'},
 {id:'17-DMF',smiles:'CC.CN(C)C=O',solvate:'dmf 1',en:'ethane N,N-dimethylformamide solvate (1/1)',zh:'乙烷·N,N-二甲基甲酰胺溶剂合物(1/1)'},
 {id:'17-axial',smiles:'Oc1ccc2ccccc2c1-c1c(O)ccc2ccccc12',claim:['OPENDRAW_AXIAL_STEREO','Sa'],en:'(Sₐ)-[1,1′-binaphthalene]-2,2′-diol',zh:'(Sₐ)-1,1′-联萘-2,2′-二酚'},
 {id:'17-cocrystal',smiles:'CC(=O)O.O=C(O)c1ccccc1',claim:['OPENDRAW_COCRYSTAL','1/1'],en:'acetic acid—benzoic acid cocrystal (1/1)',zh:'乙酸·苯甲酸共晶(1/1)'},
 {id:'141-TEMPO',smiles:'CC1(C)CCCC(C)(C)N1[O]',en:'2,2,6,6-tetramethylpiperidin-1-oxyl',zh:'(2,2,6,6-四甲基哌啶-1-基)氧基自由基'},
 {id:'141-hemihydrate',smiles:'[Na+].[Cl-].[Na+].[Cl-].O',solvate:'water 1/2',en:'sodium chloride hemihydrate',zh:'氯化钠半水合物'},
 {id:'141-mixed-solvate-2-2-1',smiles:'CC.CC.O.CCO.CCO',solvate:'ethanol 1; water 1/2',components:['CC','CC','CCO','CCO','O'],en:'ethane—ethanol—water (2/2/1)',zh:'乙烷·乙醇·水(2/2/1)'},
 ...['cis','trans'].map(geometry=>({id:'141-Pt-'+geometry,smiles:'N->[Pt+2](<-N)(<-[Cl-])<-[Cl-]',geometry,en:geometry+'-diamminedichloridoplatinum(II)',zh:(geometry==='cis'?'顺':'反')+'-二氯·二氨合铂(II)'})),
 {id:'141-mixed-halide',smiles:'Cl[Zn-2](Cl)(Br)Br',en:'dibromidodichloridozincate(II)',zh:'二溴·二氯合锌(II)酸根离子'},
 {id:'140-EDC',smiles:'CCN=C=NCCCN(C)C',en:'N-[3-(dimethylamino)propyl]-N′-ethylmethanediimine',zh:'N-[3-(二甲氨基)丙基]-N′-乙基碳二亚胺'},
 {id:'140-sulfonylurea',smiles:'CCNC(=O)NS(=O)(=O)c1ccccc1',en:'N-(ethylcarbamoyl)benzenesulfonamide',zh:'N-(N-乙基氨基羰基)苯磺酰胺'},
 {id:'140-EDOT',smiles:'C1COc2cscc2O1',en:'2,3-dihydrothieno[3,4-b][1,4]dioxine',zh:'2,3-二氢噻吩并[3,4-b][1,4]二氧杂环己熳'},
 {id:'140-dihydrate',smiles:'CC(=O)[O-].[Na+].O.O',solvate:'water 2',en:'sodium acetate dihydrate',zh:'乙酸钠二水合物'},
 {id:'140-relative-OR',smiles:'F[C@H](Cl)[C@@H](Br)I |o1:1,3|',relative:true,en:'rel-(1R,2S)-1-bromo-2-chloro-2-fluoro-1-iodoethane',zh:'rel-(1R,2S)-1-溴-2-氯-2-氟-1-碘乙烷'},
 ...['O','N'].flatMap(bridge=>['S','R'].map(st=>({id:`138-${bridge}-${st}`,smiles:`C12C=CC(C3=CC=CC=C13)[C${st==='S'?'@':'@@'}H](F)${bridge}2`,en:`(9${st})-9-fluoro-1,4-dihydro-1,4-(${bridge==='O'?'epoxy':'azano'}methano)naphthalene`,zh:`(9${st})-9-氟-1,4-二氢-1,4-(${bridge==='O'?'氧':'亚氨'}甲叉基)萘`}))),
 {id:'137-BN-core',smiles:'C1=C2C=CC=[N+]2[B-](F)(F)n2cccc12',en:'4,4-difluoro-4H-3a-azonia-4a-aza-4-boranuida-s-indacene',zh:'4,4-二氟-4H-3a-氮正离子杂-4a-氮杂-4-硼烷负离子杂-s-二环戊熳并苯'},
 {id:'137-thiohydrazide',smiles:'O=C(N)NNC(=S)NN',en:'2-hydrazinecarbothioylhydrazine-1-carboxamide',zh:'2-(肼基硫羰基)肼-1-甲酰胺'},
 {id:'137-new-spiro-pair',smiles:'c1ccc2c(c1)Oc1ccccc1C21c2ccccc2-c2ccccc21',en:'spiro[fluorene-9,9′-xanthene]',zh:'螺[芴-9,9′-呫吨]'},
 {id:'ester-O',smiles:'CC(=O)[18O]C',en:'¹⁸O-methyl ethan(¹⁸O₁)oate',zh:'乙(¹⁸O₁)酸-¹⁸O-甲酯'},
 {id:'P-C-stereo',smiles:'C[C@H](O)[P@](=O)(C)c1ccccc1',en:'(S)-[(1R)-1-hydroxyethyl](methyl)(phenyl)-λ⁵-phosphanone',zh:'(S)-[(1R)-1-羟基乙基](甲基)(苯基)-λ⁵-磷烷酮'},
 {id:'compound-N-locants',smiles:'CNC(NC)CC',en:'N¹,N′¹-dimethylpropane-1,1-diamine',zh:'N¹,N′¹-二甲基丙-1,1-二胺'},
 {id:'inorganic-13CN',smiles:'[Na+].[13C-]#N',en:'sodium (¹³C)cyanide',zh:'(¹³C)氰化钠'},
 // Gold read from the independent preimplementation F04 review, not the
 // product result. Chinese CCS N-parent expression is not an English alias.
 {id:'F04-CN-Nparent',smiles:'CN(C)S(=O)(=O)NC',en:'N,N,N′-trimethylsulfuric diamide',zh:'二甲基[(甲基氨基)二氧亚基-λ⁶-硫烷基]氮烷'},
 // Independently frozen before the new product implementation/capture.
 // Source hashes, exact H/isotope consumption and source clauses travel
 // with the delivered harness; they are not inferred from generated names.
 ...extraOracle.rows,
 ...JSON.parse(fs.readFileSync(path.resolve(__dirname,'repair135/naming-reference-current.json'))).cases.filter(r=>['A-mono-hydroxy-Na','A-di-base-K','B-iso-lactam-base','C-acid-O18-hydroxy','C-phosphate-repeat'].includes(r.id)),
 ...JSON.parse(fs.readFileSync(path.resolve(__dirname,'repair132/fixtures/fluorescein-matrix.json'))).filter(r=>['fluorescein','carbonyl18O'].includes(r.id))
];

// Check the actual chemical content separately from the captured bytes.
// Copying an already-wrong field unchanged through IStorage would pass a hash.
function assertChemicalFields(d, c) {
 if (!c.geometry && !c.solvate && !c.claim) return;
 const expectedField = c.geometry ? 'OPENDRAW_PT_GEOMETRY' : 'OPENDRAW_SOLVATE';
 assert.equal(d.records.length, 1, c.id);
 assert.deepEqual(d.records[0].props, [c.claim || [expectedField, c.geometry || c.solvate]], c.id);
 assert(d.atoms.every(a=>a.rec === d.records[0].id), c.id);
 const atoms = new Map(d.atoms.map(a=>[a.id,a]));
 if (c.geometry) {
  const platinum = d.atoms.filter(a=>a.el === 'Pt' && a.charge === 2);
  assert.equal(platinum.length, 1, c.id);
  assert.equal(atoms.size, 5, c.id);
  assert.equal(d.bonds.length, 4, c.id);
  const donors = d.bonds.map(b=>{
   assert.equal(b.order, 9, c.id);
   assert.equal(b.b, platinum[0].id, c.id+' donor must point toward Pt');
   return atoms.get(b.a);
  });
  assert.equal(new Set(donors).size, 4, c.id);
  assert.deepEqual(donors.map(a=>[a.el,a.charge || 0]).sort(), [['Cl',-1],['Cl',-1],['N',0],['N',0]], c.id);
 }
 if (c.components) {
  const neighbors = new Map(d.atoms.map(a=>[a.id,[]]));
  for (const bond of d.bonds) {
   assert.equal(bond.order, 1, c.id);
   neighbors.get(bond.a).push(bond.b);
   neighbors.get(bond.b).push(bond.a);
  }
  const seen = new Set(), components = [];
  for (const id of atoms.keys()) {
   if (seen.has(id)) continue;
   const group = [], pending = [id];
   while (pending.length) {
    const current = pending.pop();
    if (seen.has(current)) continue;
    seen.add(current);
    group.push(atoms.get(current).el);
    pending.push(...neighbors.get(current));
   }
   components.push(group.sort().join(''));
  }
  assert.deepEqual(components.sort(), c.components, c.id);
  for (const a of d.atoms) {
   assert.equal(a.charge || 0, 0, c.id);
   if (a.el === 'O') assert(neighbors.get(a.id).length <= 1, c.id+' expected water or terminal alcohol');
  }
 }
}
// Include every local module used by naming, model, drawing and payload
// preparation, including the newly split ion/PB/ring rules. A six-file
// subset would let a changed imported naming module reuse stale evidence.
const sourceHashes=()=>Object.fromEntries(fs.readdirSync(path.join(root,'js')).filter(f=>f.endsWith('.js')).sort().map(f=>[f,sha(fs.readFileSync(path.join(root,'js',f)))]));
const result={scope:'B + Windows Go in-memory OLE, not a native EXE or Office acceptance. Inputs captured from actual App.generateNames and App.embedPayload. All nonlocal browser requests blocked.',mode,expectedProduct:{version:'2.0.0',rule:22},bridgeScope:'Session/EditSeq transport encoding is intercepted separately; no host activation or native clipboard.',independentExtraGold:{file:'testdata/ole/naming-major-extra-independent-gold.json',sha256:sha(extraOracleBytes),cases:extraOracle.rows},sourceHashes:sourceHashes(),rows:[],errors:[]};
let browser,context,server,origin;
(async()=>{
 const {currentExample}=await import('./rule22/revisions.mjs');
 const cases=referenceCases(currentExample).map(currentExample);
 server=http.createServer((req,res)=>{const url=new URL(req.url,'http://local'),f=path.resolve(root,decodeURIComponent(url.pathname).replace(/^\/+/, '')||'index.html');if(!f.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}fs.readFile(f,(e,b)=>{if(e){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.wasm')?'application/wasm':f.endsWith('.css')?'text/css':'text/html');res.end(b);});});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({channel:'msedge',headless:true,chromiumSandbox:true,args:['--disable-gpu','--no-first-run']});
 context=await browser.newContext({locale:'zh-CN',viewport:{width:1280,height:850}});
 await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await context.addInitScript(()=>{window.go={main:{App:{EmbedState:async()=>({Active:false}),GetStartupFile:async()=>null,OfficeDiagState:async()=>({}),SetDirty:()=>{}}}};});
 const page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.message));await page.goto(origin);await page.waitForFunction(()=>window.__app?.ui?.toolButtons?.length);
 if(mode==='capture'){
  for(const c of cases){
   const row=await page.evaluate(async c=>{
    const {Doc}=await import('./js/model.js'),io=await import('./js/io.js'),rd=await import('./js/rdkit.js');await rd.loadRDKit('lib/');
    const d=new Doc(),mol=io.smilesToMol(c.smiles);if(c.solvate)mol.props=[['OPENDRAW_SOLVATE',c.solvate]];
    if(c.geometry)mol.props=[['OPENDRAW_PT_GEOMETRY',c.geometry]];
    if(c.claim)mol.props=[c.claim];
    io.addMolToDoc(d,mol,{});__app.replaceDoc(d);__app.editor.selectAll();
    const enStatus=await __app.generateNames('en',null,null,!!c.biochemical);__app.editor.selectAll();const zhStatus=await __app.generateNames('zh',null,null,!!c.biochemical);
    const generated=[...d.texts.values()].filter(t=>t.gen),payload=__app.embedPayload();
    if(!payload)throw Error('actual embedPayload failed');
    let binary='';for(const b of payload.emf)binary+=String.fromCharCode(b);
    const {backend}=await import('./js/backend.js');const bridge=[];
    window.go.main.App.EmbedSync=async p=>bridge.push({kind:'sync',request:p});window.go.main.App.EmbedUpdate=async p=>bridge.push({kind:'update',request:p});
    await backend.embedSync(payload.json,payload.emf,'memory-capture-'+c.id,__app.editSeq);await backend.embedUpdate(payload.json,payload.emf,'memory-capture-'+c.id,__app.editSeq);
    return {id:c.id,smiles:c.smiles,enStatus,zhStatus,names:generated.map(t=>({text:t.text,lang:t.gen.lang,source:t.gen.src,version:t.gen.ver,engine:t.gen.eng})),json:payload.json,emfBase64:btoa(binary),bridge};
   },c);
   assert.equal(row.enStatus,'done');assert.equal(row.zhStatus,'done');assert.equal(row.names.length,2);
   assert(row.names.some(n=>n.text===c.en),c.id+' English');assert(row.names.some(n=>n.text===c.zh),c.id+' Chinese');
   assert(JSON.parse(row.json).texts.every(t=>(t.gen.mode==='biochemical')===!!c.biochemical),c.id);
   assert(row.names.every(n=>n.source?.key&&n.source?.topo&&n.source?.geo&&((c.relative || c.geometry || c.claim) ? !n.source.smi : n.source.smi)),c.id);
   assertChemicalFields(JSON.parse(row.json),c);
   if(c.solvate)assert(row.names.every(n=>n.source.solvate===c.solvate));
   assert(row.names.every(n=>n.version===22&&n.engine==='OpenDraw 2.0.0'));
   assert.equal(row.bridge.length,2);assert(row.bridge.every(b=>b.request.Session==='memory-capture-'+c.id&&Number.isSafeInteger(b.request.EditSeq)&&b.request.Doc===row.json&&b.request.EMF===row.emfBase64));
   row.jsonSHA256=sha(row.json);row.emfSHA256=sha(Buffer.from(row.emfBase64,'base64'));result.rows.push(row);
  }
 }else{
  if(!returned)throw Error('reload requires actual Go roundtrip JSON');
  const native=JSON.parse(fs.readFileSync(returned,'utf8'));assert.equal(native.scope,'Windows Go in-memory IStorage roundtrip from captured actual frontend payload');
  assert.deepEqual(native.sourceHashes,result.sourceHashes,'frontend changed between native processing and page reload');
  assert.deepEqual(native.rows.map(r=>r.id),cases.map(c=>c.id),'incomplete or reordered native response');
  for(const r of native.rows){
   const c=cases.find(c=>c.id===r.id);assert(c,'unknown Go roundtrip case');
   assert.equal(sha(r.json),r.jsonSHA256,'native document bytes changed');
   assert.equal(sha(Buffer.from(r.emfBase64,'base64')),r.emfSHA256,'native preview bytes changed');
   const reloaded=await page.evaluate(async row=>{
    const {Doc}=await import('./js/model.js'),{nameStale}=await import('./js/identity.js'),{backend}=await import('./js/backend.js');
    // Exercise actual embedded loading, with native operations intercepted.
    backend.embedReady=()=>{};backend.embedClose=async()=>{};backend.embedDone=()=>{};
    __app.startEmbedded({Active:true,Doc:row.json,Session:'memory-reload-131-'+row.id,HostApp:'PowerPoint',HostDoc:'isolated-memory-contract.pptx'});
    const d=__app.doc,canonical=Doc.fromJSON(JSON.parse(row.json));
    const names=[...d.texts.values()].filter(t=>t.gen).map(t=>({text:t.text,stale:nameStale(d,t),source:t.gen.src}));
    return {id:row.id,names,sameSanitizedDocument:JSON.stringify(d.toJSON())===JSON.stringify(canonical.toJSON()),json:d.toJSON()};
   },r);
   assert(reloaded.sameSanitizedDocument);assert.equal(reloaded.names.length,2);assert(reloaded.names.some(n=>n.text===c.en));assert(reloaded.names.some(n=>n.text===c.zh));assert(reloaded.names.every(n=>!n.stale));
   assertChemicalFields(reloaded.json,c);
   assert(reloaded.json.texts.every(t=>(t.gen.mode==='biochemical')===!!c.biochemical),c.id);
   if(c.solvate)assert(reloaded.names.every(n=>n.source.solvate===c.solvate),c.id);
   result.rows.push(reloaded);
  }
  assert.equal(result.rows.length,cases.length);
 }
 result.sourceHashesAfter=sourceHashes();result.sourceChanged=[...new Set([...Object.keys(result.sourceHashes),...Object.keys(result.sourceHashesAfter)])].filter(k=>result.sourceHashes[k]!==result.sourceHashesAfter[k]);assert.deepEqual(result.sourceChanged,[]);
 assert.equal(result.errors.length,0);fs.writeFileSync(path.join(out,mode==='capture'?'frontend-payload.json':'frontend-reload-results.json'),JSON.stringify(result,null,2));
 console.log(JSON.stringify({mode,structures:result.rows.length,pageErrors:result.errors.length,scope:result.scope}));
})().catch(e=>{result.error=e.stack;fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify(result,null,2));console.error(e.stack);process.exitCode=1;}).finally(async()=>{await context?.close();await browser?.close();await new Promise(r=>server?.close(r));});
