// Optional offline interoperability check for known source trees. No writes,
// historical executables, UI bootstraps, or execution of archived test scripts.
// OPENDRAW_TEST_LEGACY_ROOTS is a path.delimiter-separated list of trusted,
// unmodified local source roots. Never import a reader based on its label alone.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync,readdirSync,realpathSync} from 'node:fs';
import {delimiter,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {engineDigest} from '../frontend/dist/js/calculation-engine.js';
import {addMolToDoc} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,parseDrawingText,legacyDrawing,compatibleCopy} from '../frontend/dist/js/native-file.js';
import {fixedPaperCopy} from '../frontend/dist/js/drawing-version.js';
import {readCalculation,auEV} from '../frontend/dist/js/calculation-log.js';

const pin=[
  ['1.0.43',-1,'994599c4cae18122807df3272e7cbf6f07d233eb82a4ff1d1ef0e48fd3251330',
   '5502fd61fab74e002e0f104a2f6b1e1e84659792b09cb5769e1d6a235feadbd8'],
  ['144-a',0,'63687a9848643994fac6456866cd24deb8097c79a2f11ac6aacf8cd2287915a9',
   'ef92a033f652802d9f9295d6e9d1ba2537f17f83979856c89558da7684edcab3'],
  ['144-b',0,'6a6dcf1db6b09d443cf94a201c1dc098257833efb434bf84c8925f38736f53aa',
   'ef92a033f652802d9f9295d6e9d1ba2537f17f83979856c89558da7684edcab3'],
  ['144-c',0,'0adb7ba59e67ef0d2d0c3db72179b2d143d377699541cd22337fd24b3767c5cc',
   'ef92a033f652802d9f9295d6e9d1ba2537f17f83979856c89558da7684edcab3'],
  ['144-d',0,'e4dce3c6241678e2542c22c055929d27b167bec140b1cd313e3039dcd476e308',
   '7e012a2714d1215a4359a375c971c7e008939f3b32dd13c025e104a685d01166'],
  ['144-e',1,'2237ced2584acfe80142b214bcaa5d567aa9335ecec89df604aa7315e1ed8031',
   'e6b3af33094dacdee1e2201ea721279a1088e949a3ac80024c4740cd668830ee'],
  ['RC46',2,'a6b95314b93f3c4e35ca0787a3460b28cb9d7b3da7c97ba19223f80605823e2f',
   '7dd5fd67ee3bef9eb9aab9b0927046e4cac0c59cf670bb427663479e795f3fc1'],
  ['C13',3,'a29dd286f6da6eb6b6834d6297667f321e1fbc71fe91afb42495ea3c2251d218',
   '7dd5fd67ee3bef9eb9aab9b0927046e4cac0c59cf670bb427663479e795f3fc1'],
  ['16E',7,'d60d793b1c549a1d94c47134f9ca8e4dac93fac5da1aa0be34f5e22b417c4d37',
   '7dd5fd67ee3bef9eb9aab9b0927046e4cac0c59cf670bb427663479e795f3fc1'],
  ['16D',6,'a79d360ff81c2719b37ed1bd8a5bd06b9d6195666d72e047ea6804e51e2f4110',
   '7dd5fd67ee3bef9eb9aab9b0927046e4cac0c59cf670bb427663479e795f3fc1'],
  ['16C',5,'9dd88f74c22527f7caa17a1bf43ea01863a445a7f72bed941edb55fa398c8183',
   '7dd5fd67ee3bef9eb9aab9b0927046e4cac0c59cf670bb427663479e795f3fc1'],
  ['16B',4,'92d1b0f6fff11065d009473f794145f6b249f1fa89e43c415471d72ab72a4c55',
   '7dd5fd67ee3bef9eb9aab9b0927046e4cac0c59cf670bb427663479e795f3fc1'],
];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const canonical=d=>JSON.parse(JSON.stringify(d.toJSON()));
const current={Doc,read:t=>Doc.fromJSON(parseDrawingText(t)),save:d=>nativeText(d,Doc.fromJSON)};
const sources=['examples','ole_samples','testdata','tools/fixtures','tools/repair130','tools/repair131','tools/repair132','tools/repair139'];
const programs='frontend/dist/js';

function inventory(root,dirs,ext){
  const files=new Map();
  let count=0,total=0;
  function scan(rel,depth=0){
    assert.ok(depth<=12,'Directory nesting limit');
    for(const entry of readdirSync(join(root,rel),{withFileTypes:true})){
      assert.ok(++count<6000&&!entry.isSymbolicLink(),'Untrusted directory entry');
      const name=rel+'/'+entry.name;
      if(entry.isDirectory())scan(name,depth+1);
      else if(entry.isFile()&&name.endsWith(ext)){
        const path=join(root,name),stat=lstatSync(path);
        assert.ok(stat.isFile()&&stat.size<=2*1024*1024&&(total+=stat.size)<=24*1024*1024,'File budget');
        const bytes=readFileSync(path);
        assert.equal(bytes.length,stat.size);
        files.set(name,{digest:sha(bytes),text:bytes.toString('utf8')});
      }
    }
  }
  for(const dir of dirs){
    let path=root;
    for(const component of dir.split('/')){
      path=join(path,component);
      assert.ok(lstatSync(path).isDirectory(),'Expected a real directory');
    }
    scan(dir);
  }
  const digest=sha([...files.keys()].sort().map(k=>files.get(k).digest+'  '+k+'\n').join(''));
  return {digest,files};
}

function inspect(root){
  const js=inventory(root,[programs],'.js'),docs=inventory(root,sources,'.chemdoc');
  const match=pin.find(row=>row[2]===js.digest);
  assert.ok(match,'Reader has no verified source inventory. Use a supported, unmodified archive.');
  const [label,era,,expected]=match;
  assert.equal(docs.digest,expected,label+' sample inventory');
  if(era<=0){
    // main.js originally gated parsed data before calling Doc.fromJSON.
    const main=js.files.get(programs+'/main.js').text;
    assert.ok(main.includes('!(o.format === FORMAT || o.atoms)')&&main.includes('JSON.stringify(this.doc.toJSON())'));
  }
  return {root,label,era,docs:docs.files};
}

async function reader(info){
  const get=name=>import(pathToFileURL(join(info.root,programs,name+'.js')).href);
  const {Doc:Old,FORMAT,FORMAT_VERSION}=await get('model');
  if(info.era===-1)assert.equal(FORMAT_VERSION,1);
  const api=info.era>0?await get('native-file'):null;
  return {
    Doc:Old,
    read(text){
      const raw=api?api.parseDrawingText(text):JSON.parse(text);
      if(!api&&(!raw||!(raw.format===FORMAT||raw.atoms)))throw Error('Unsupported envelope');
      return Old.fromJSON(raw);
    },
    save:d=>api?api.nativeText(d,Old.fromJSON):JSON.stringify(d.toJSON()),
    log:info.era>=2?await get('calculation-log'):null,
  };
}

// Match the application-level file gate and feature contract of each generation.
// These rules are independent of the exception (if any) from the older reader.
function supports(era,raw){
  if(raw.format==='StructureStudio')return raw.version===1||era>=0&&raw.version===2;
  assert.equal(raw.format,'OpenDraw.Document');
  if(era<=0)return false;
  if(era===1)return !raw.minimumReader&&raw.requires.every(k=>
    ['worksheet','conditions','reaction','notebook','regions','yields'].includes(k));
  if(era===2)return !raw.minimumReader||raw.minimumReader==='1.0.44.2201';
  if(era<8&&raw.requires.includes('bondStacking'))return false;
  if(era<6&&raw.requires.some(k=>k==='chargedElementList'||k==='ringAlignment'))return false;
  if(era<5&&raw.requires.some(k=>['calculationProperties','spectralUnits','source3d'].includes(k)))return false;
  return era>=4||!raw.requires.some(k=>k==='calculationDetails'||k==='explicitValence');
}

function matchEarlier(before,after,message){
  // On the ordinary comparison path only the v1 -> v2 marker may change.
  if(before.version===1&&after.version===2){
    assert.deepEqual({...before,version:2},after,message);
    return 1;
  }
  assert.deepEqual(before,after,message);
  return 0;
}

// One exact v1.0.43 example contains atom ink its own reader strips. Check
// the original bytes against both readers before comparing the two save paths.
const figure143='5e3b26d734e2be3629e630997b377da62fd3a490c5feecb705ce35a825053d41';
function compareFigure143(text,before,wanted,viaOld){
  const raw=JSON.parse(text);
  assert.equal(sha(text),figure143);
  assert.equal(raw.version,1);
  const atom=raw.atoms.find(a=>a.id===19);
  assert.equal(atom.el,'C');
  assert.equal(atom.iso,13);
  assert.equal(atom.color,'#145daf');
  delete atom.color;
  assert.deepEqual(before,raw,'Only the atom ink is lost by the original reader');
  const expected=structuredClone(raw);
  expected.version=2;
  for(const [id,side,from,to] of [[40,'above',-23,-25.9764],[41,'below',7,7]]){
    const old=expected.texts.find(t=>t.id===id),after=wanted.texts.find(t=>t.id===id);
    assert.deepEqual(old.arrowAnchor,{id:39,side});
    assert.equal(old.y,from);
    assert.ok(Number.isFinite(after.y)&&Math.abs(after.y-to)<1e-9,'Unexpected caption geometry');
    old.y=after.y;
  }
  assert.deepEqual(viaOld,expected,'The old save carries no source for the lost ink');
  expected.atoms.find(a=>a.id===19).color='#145daf';
  assert.deepEqual(wanted,expected,'Direct import must preserve the original atom ink and labels');
}

// Exercise the optional fixed-paper conversion separately. Only the disclosed
// copy is compared on this path, never mistaken for the full-fidelity source.
function copy143(row,old){
  const source=current.read(row.text);
  const legacy=legacyDrawing(canonical(source));
  const paper=fixedPaperCopy(legacy,source),copy=paper??legacy;
  const text=JSON.stringify(copy);
  assert.deepEqual(canonical(source),row.before,'Source changed during copy');
  if(!paper){
    assert.equal(copy.version,2);
    assert.throws(()=>old.read(text));
    return false;
  }
  assert.equal(copy.version,1);
  const expected=canonical(current.read(text)),saved=old.save(old.read(text));
  assert.deepEqual(canonical(current.read(saved)),expected,row.tag+' legacy paper');
  return true;
}

function roundTrip(d,tag){
  const before=canonical(d),text=current.save(d),after=current.read(text);
  assert.deepEqual(canonical(after),before,tag+' changed on current save');
  assert.deepEqual(JSON.parse(current.save(after)),JSON.parse(text),tag+' unstable envelope');
  return {before,text,raw:JSON.parse(text),tag};
}

function backward({before,text,raw,tag},old,info){
  if(!supports(info.era,raw)){
    assert.throws(()=>old.read(text),undefined,info.label+' must refuse '+tag);
    return false;
  }
  const first=old.read(text),saved=old.save(first);
  assert.deepEqual(canonical(old.read(saved)),canonical(first),info.label+' unstable on '+tag);
  assert.deepEqual(canonical(current.read(saved)),before,info.label+' silently changed '+tag);
  return true;
}

// Small synthetic water logs from the RC46/C13 test-calculations scenario.
// No installed chemistry engine or external data is needed.
const gaussian=['#P HF/STO-3G Opt','------',' Charge = 0 Multiplicity = 1',' Standard orientation:',
 '----------',' Center Atomic Atomic Coordinates (Angstroms)',' Number Number Type X Y Z','----------',
 '  1 8 0 0 0 0',' 2 1 0 0.964 0 0',' 3 1 0 -0.24 0.92 0','----------',
 'SCF Done:  E(RHF) = -74.9 A.U.','Optimization completed.',
 ' Alpha  occ. eigenvalues --  -20.12345-10.23456 -6.00000  -1.01234  -0.50000',
 ' Alpha virt. eigenvalues --    0.02000  1.00000','Normal termination of Gaussian 16'].join('\n');
const orca=['CARTESIAN COORDINATES (ANGSTROEM)','--------','O 0 0 0','H 0.964 0 0','H -0.24 0.92 0','',
  ' Total Charge           Charge .... 0',' Multiplicity          Mult .... 1','ORBITAL ENERGIES',' NO   OCC   E(Eh)   E(eV)',
  ...[-20.12345,-10.23456,-6,-1.01234,-.5,.02,1].map((v,i)=>[i,i<5?2:0,v,v*auEV].join(' ')),
  '','FINAL SINGLE POINT ENERGY  -74.9','   ****ORCA TERMINATED NORMALLY****','TOTAL RUN TIME: 1 s'].join('\n');
const modern=readCalculation(gaussian),{analysis,...g}=modern;
const {analysis:orcaInfo,...o}=readCalculation(orca);
const local={...g,engine:'GFN2-xTB 6.8.0',geometry:'MMFF94s',frontiers:[[4,-9,.2]],solvent:'',energy:-5.12,dipole:1.85};
const xyz={...g,engine:'XYZ',geometry:'XYZ',frontiers:[]};
const records={
  original:[g,o,local,xyz],
  archived:[{...g,archivedFrom:'W0'}],
  evidence:[modern,{...o,analysis:orcaInfo}],
  assigned:[{...xyz,assignment:{source:'input',canvasCharge:0,canvasMultiplicity:1,declaredCharge:0,declaredMultiplicity:1}}],
  orders:[{...local,local:{geometry:'sp',source:'MMFF94s',temperature:300,unpaired:0,engineDigest,wbo:[[0,1,.92],[0,2,.92]]}}],
  local:[{...local,local:{geometry:'sp',source:'MMFF94s',temperature:300,unpaired:0}}],
};
const scenarios={
  arrows:[],heads:['arrowStyle'],edit:['editing'],valence:['explicitValence'],combined:['explicitValence','editing'],
  orders:['notebook','calculations','calculationProperties','calculationDetails'],
  chargedList:['cdxDetails','chargedElementList'],ringAxis:['editing','ringAlignment'],
  crossings:['bondStacking'],
  source3d:['source3d'],spectralUnits:['notebook','spectralUnits'],
  original:['notebook','calculations'],archived:['notebook','calculations','archivedCalculations'],
  ...Object.fromEntries(['evidence','assigned','local'].map(k=>[k,['notebook','calculations','calculationDetails']])),
};
function fixture(key,C=Doc){
  const d=new C();
  if(key==='crossings'){
    const ids=[[-18,0],[18,0],[0,-18],[0,18]].map(([x,y])=>d.addAtom(x,y).id);
    d.addBond(ids[0],ids[1]).crossingOrder=1;
    d.addBond(ids[2],ids[3]);
  }else if(key==='ringAxis'){
    const a=d.addAtom(-18,0,{el:'C'}),b=d.addAtom(54,0,{el:'O'});
    const r=d.addArrow(0,0,36,0);
    d.editRules={route:{scope:{atoms:[a.id,b.id],arrows:[r.id]},gap:8,length:null,width:null,
      wrap:'start',align:'left',fill:true,fold:true,parallel:'stack',compact:false,ringAxis:true}};
  }else if(key==='chargedList'){
    d.addAtom(0,0,{el:'C',cdElements:'6 7',label:'[C,N]',charge:1});
  }else if(key==='source3d'){
    const text=readFileSync(new URL('../examples/lactic-acid-3d.sdf',import.meta.url),'utf8');
    addMolToDoc(d,parseMolfile(text));
  }else if(key==='spectralUnits'){
    const {id}=d.addAtom(0,0,{el:'O'});
    const spectrum={kind:'abs',batch:'B',medium:'water',name:'trace.csv',xy:[400,10,410,230,420,20],
      digest:'8c3e0c28112e8bee25db37bfaeaa5d03be91639f0cab033e42c261204054fb3d',signalUnit:'mAU'};
    d.notebook=[{ids:[id],code:'W1',stamp:'A',locked:false,caption:0,name:'',
      batches:[],optical:[],spectra:[spectrum]}];
  }else if(key==='arrows'||key==='heads'){
    d.addArrow(0,0,30,0,{kind:'arrow',color:'#334455'});
    d.addArrow(0,12,30,12,{kind:'fishhook',flatHeadRight:true});
    if(key==='heads')Object.assign(d.style,{headLength:8,headWidth:4});
  }else if(key==='edit'){
    const a=d.addAtom(0,0),b=d.addAtom(16,0);
    const bond=d.addBond(a.id,b.id);
    d.editRules={pins:[a.id,b.id],locks:{atoms:[b.id],bonds:[bond.id]}};
  }else if(key==='valence'||key==='combined'){
    const atom=d.addAtom(0,0,{el:'S',hc:4,valenceH:4});
    if(key==='combined')d.editRules={pins:[atom.id]};
  }else{
    const atom=d.addAtom(0,0,{el:'O'});
    d.notebook=[{ids:[atom.id],code:'W1',stamp:'A',locked:false,caption:0,name:'',
      batches:[],optical:[],spectra:[],calculations:structuredClone(records[key])}];
  }
  return d;
}

function probe(){
  const all=[];
  assert.equal(analysis.energy,-74.9);
  assert.equal(orcaInfo.energy,-74.9);
  for(const [key,features] of Object.entries(scenarios)){
    const row=roundTrip(fixture(key),key),{raw,before}=row;
    assert.deepEqual(raw.requires??[],features,key);
    if(!features.length){
      assert.equal(raw.version,1);
      assert.equal(raw.arrows[0].color,'#334455');
      assert.equal(raw.arrows[1].flatHeadRight,true);
    }else{
      const altered=structuredClone(raw);
      altered.requires.push('unknownCapability');
      assert.throws(()=>current.read(JSON.stringify(altered)));
      for(const k of ['calculationProperties','spectralUnits','source3d','chargedElementList','ringAlignment','bondStacking'])if(features.includes(k)){
        assert.throws(()=>current.read(JSON.stringify(raw.drawing)));
        const changed={...raw,requires:features.filter(x=>x!==k)};
        assert.throws(()=>current.read(JSON.stringify(changed)));
      }
      if(features.includes('explicitValence')){
        assert.equal(before.atoms[0].valenceH,4);
        assert.throws(()=>legacyDrawing(before));
      }
      if(features.includes('calculationDetails')){
        const downgraded={...raw,requires:features.filter(k=>k!=='calculationDetails'),minimumReader:'1.0.44.2201'};
        assert.throws(()=>current.read(JSON.stringify(downgraded)));
        assert.deepEqual(before.notebook[0].calculations,records[key]);
      }
      if(key==='ringAxis'){
        for(const replacement of [false,null,undefined,1,'yes']){
          const altered=structuredClone(raw);
          altered.drawing.editRules.route.ringAxis=replacement;
          assert.throws(()=>current.read(JSON.stringify(altered)));
        }
      }
      if(key==='edit'){
        const removed=structuredClone(raw);
        delete removed.drawing.editRules;
        assert.throws(()=>current.read(JSON.stringify(removed)));
      }
    }
    all.push(row);
  }
  return all;
}

// Exercise the deliberate compatibility-copy decision separately from Save.
// No dialog, actual file handle or registered document path is involved.
async function copyPolicy(){
  const h=(tag,props,...children)=>({tag,props,children});
  const cases=['edit','heads','evidence','valence','combined','source3d','orders','spectralUnits'];
  for(const key of cases){
    const doc=fixture(key),before=canonical(doc),state={doc};
    const calls=[],dialogs=[],messages=[];
    let currentState=false;
    const app={
      commitInput(){},documentState:()=>state,documentCurrent:s=>currentState&&s===state,
      fileFilters:()=>[],fileName:'sample',queueFileSave:async options=>{calls.push(options);return true;},
    };
    compatibleCopy({app,toast:m=>messages.push(m),openModal:(_,body,buttons)=>dialogs.push({body,buttons})},h);
    assert.equal(calls.length,0,'No implicit conversion');
    if(key==='valence'||key==='combined'){
      assert.equal(dialogs.length,0);
      assert.equal(messages.length,1);
    }else{
      assert.equal(dialogs.length,1);
      const {body,buttons}=dialogs[0],primary=buttons.find(x=>x.primary);
      const warning=JSON.stringify(body);
      if(key==='edit')assert.match(warning,/锁定和自动排版设置/);
      if(key==='heads')assert.match(warning,/箭头将使用默认尺寸/);
      if(key==='source3d')assert.ok(warning.includes('原始三维副本'));
      if(key==='evidence'||key==='orders')assert.ok(warning.includes('实验档案')&&warning.includes('计算记录'));
      await assert.rejects(primary.run());
      assert.equal(calls.length,0,'Stale dialog must not submit');
      currentState=true;
      assert.equal(await primary.run(),true);
      assert.equal(calls.length,1);
      const [request]=calls;
      assert.equal(request.protectOwner,true);
      assert.equal(request.defaultName,'sample-compat.chemdoc');
      const copy=canonical(current.read(request.data));
      if(key==='source3d'){
        assert(!request.data.includes('source3d'));
        assert.ok(copy.checks.some(c=>c.items.some(i=>i.kind==='3d')));
      }
      assert.equal(copy.editRules,undefined);
      assert.equal(copy.notebook,undefined);
      assert.equal(copy.style.headLength,undefined);
      assert.equal(copy.style.headWidth,undefined);
      assert.deepEqual(copy.atoms,before.atoms);
      assert.deepEqual(copy.arrows,before.arrows);
    }
    assert.deepEqual(canonical(doc),before,'Source must remain intact');
  }
  return cases.length;
}

async function run(roots){
  const cases=probe(),copyChecks=await copyPolicy(),readers=roots.map(inspect);
  const samples=new Map(),reports=[];
  for(const {docs} of readers)for(const [name,{digest,text}] of docs)
    if(!samples.has(digest))samples.set(digest,roundTrip(current.read(text),name));
  for(const info of readers){
    const old=await reader(info),checks={};
    let imported=0,promoted=0,protectedInputs=0,accepted=0;
    const v1=info.era===-1?{figure143:0,blockedV2:0,blockedEnvelope:0,compatibleCopies:0,stillV2:0}:null;
    for(const [name,{digest,text}] of info.docs){
      const oldDoc=old.read(text),before=canonical(oldDoc),saved=old.save(oldDoc);
      assert.deepEqual(canonical(old.read(saved)),before,info.label+' own reader '+name);
      const wanted=samples.get(digest).before;
      const viaOld=canonical(current.read(saved));
      if(v1&&digest===figure143){
        assert.equal(name,'examples/figure-text.chemdoc');
        compareFigure143(text,before,wanted,viaOld);
        v1.figure143++;
      }else{
        promoted+=matchEarlier(before,wanted,info.label+' import '+name);
        assert.deepEqual(viaOld,wanted,info.label+' saved then imported '+name);
      }
      if(JSON.parse(text).format==='OpenDraw.Document')protectedInputs++;
      imported++;
    }
    if(v1)assert.equal(v1.figure143,1);
    for(const row of samples.values()){
      if(backward(row,old,info))accepted++;
      else if(v1){
        if(row.raw.format==='StructureStudio')v1.blockedV2++;
        else v1.blockedEnvelope++;
        if(copy143(row,old))v1.compatibleCopies++;
        else v1.stillV2++;
      }
    }
    for(const row of cases)checks[row.tag]=backward(row,old,info)?'kept':'refused';
    if(info.era>=4){
      assert.deepEqual(old.log.readCalculation(gaussian),modern);
      assert.deepEqual(old.log.readCalculation(orca),{...o,analysis:orcaInfo});
      for(const key of ['valence','combined','original','edit','heads','archived','local','evidence','assigned',...(info.era>=5?['orders','spectralUnits']:[]),...(info.era>=6?['chargedList','ringAxis']:[])]){
        const d=fixture(key,old.Doc);
        assert.deepEqual(roundTrip(current.read(old.save(d)),key+' from '+info.label).before,canonical(d));
      }
    }else if(old.log){
      assert.deepEqual(old.log.readCalculation(gaussian),g);
      assert.deepEqual(old.log.readCalculation(orca),o);
      for(const key of ['valence','combined','original','edit','heads',...(info.era===3?['archived']:[])]){
        const d=fixture(key,old.Doc),saved=old.save(d);
        const after=roundTrip(current.read(saved),key+' from '+info.label);
        matchEarlier(canonical(d),after.before,key);
        if(key==='valence'||key==='combined'){
          assert.ok(!JSON.parse(saved).requires?.includes('explicitValence'));
          assert.ok(after.raw.requires.includes('explicitValence'));
          assert.equal(after.raw.minimumReader,'2.0.0.2301');
          assert.equal(after.before.atoms[0].valenceH,4);
          assert.throws(()=>old.read(after.text));
        }
      }
    }
    reports.push({reader:info.label,imported,protectedInputs,promoted,accepted,refused:samples.size-accepted,checks,...(v1?{v1}:{})});
  }
  return {currentChecks:cases.length,copyChecks,uniqueSamples:samples.size,readers:reports};
}

if(isMainThread){
  const roots=[...new Set([
    ...(process.env.OPENDRAW_TEST_LEGACY_ROOTS||'').split(delimiter),
    process.env.OPENDRAW_TEST_READER_143,process.env.OPENDRAW_TEST_READER_OLD,
    process.env.OPENDRAW_TEST_READER_RC46,process.env.OPENDRAW_TEST_QC_PREVIOUS,
  ].filter(Boolean).map(p=>realpathSync(resolve(p))))];
  assert.ok(roots.length<=pin.length,'Too many reader roots');
  const worker=new Worker(new URL(import.meta.url),{workerData:roots,
    resourceLimits:{maxOldGenerationSizeMb:288,maxYoungGenerationSizeMb:24,stackSizeMb:4}});
  const timer=setTimeout(()=>{void worker.terminate();},90000);
  try{
    const result=await new Promise((ok,fail)=>{
      worker.once('error',fail);
      worker.once('message',ok);
      worker.once('exit',code=>fail(Error('Reader worker exited before completing ('+code+')')));
    });
    console.log(JSON.stringify(result));
    if(!roots.length)console.log('Only current-reader checks ran. Set OPENDRAW_TEST_LEGACY_ROOTS for historical source comparisons.');
  }finally{clearTimeout(timer);await worker.terminate();}
}else{
  parentPort.postMessage(await run(workerData));
}
