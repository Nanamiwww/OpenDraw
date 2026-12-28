// Native reader/writer and edit transactions. Synthetic data only.
// --full additionally exercises real 64/32 MiB and million-entity boundaries.
import assert from 'node:assert/strict';
import {Doc,History,MAX_FIELDS,MAX_RECORDS} from '../frontend/dist/js/model.js';
import {GRAPH_LIMITS,GraphBudget,GraphLimitError,checkDrawingSize,checkDrawingBytes} from '../frontend/dist/js/graph-limits.js';
import {nativeText,parseDrawingText,openEnvelope,protectedDrawing,checkedText,clipboardText,legacyDrawing,recoveryText,checkSnapshot,PROTECTED} from '../frontend/dist/js/native-file.js';
import {officeData,officeWriteText,officeDrawingText} from '../frontend/dist/js/office-copy.js';
import {commitLayout} from '../frontend/dist/js/live-route.js';
import {checkSdfFields,SdfFieldLoss} from '../frontend/dist/js/io.js';
import {checkNotebookSize} from '../frontend/dist/js/notebook-data.js';
import {imageWithGraph,embeddedGraph,MAX_IMAGE_BYTES} from '../frontend/dist/js/image-graph.js';
import {APP_VERSION} from '../frontend/dist/js/build-id.js';
import {crc32} from '../frontend/dist/js/util.js';

const bytes=s=>Buffer.byteLength(s,'utf8');
const limited=e=>e instanceof GraphLimitError&&e.integrity;
const reopen=s=>Doc.fromJSON(parseDrawingText(s));
const props=n=>Array.from({length:n},(_,i)=>['重复字段','第 '+i+' 条 🧪 "反斜杠\\\n']);
const full=d=>d.extract(Object.fromEntries(['atoms','texts','arrows','graphics'].map(k=>[k,[...d[k].keys()]])));
function record(n){
  const d=new Doc(),a=d.addAtom(0,0),r=d.addRecord('有机化合物 🧪');
  r.props=props(n);a.rec=r.id;d.touch();
  return d;
}
function officeBytes(json){
  const raw=JSON.parse(json),wrapper={app:'OpenDraw',version:APP_VERSION,doc:raw};
  return bytes(JSON.stringify(raw.format===PROTECTED?[PROTECTED,wrapper]:wrapper));
}
function editor(doc,limits,embed=false){
  const events=[],app={
    doc,events,editSeq:0,embedLive:()=>embed,
    editor:{sel:{atoms:new Set([1]),bonds:new Set(),texts:new Set(),arrows:new Set(),graphics:new Set()}},
    ui:{toast(msg,kind){events.push({msg,kind});}},
    replaceDoc(next){this.doc=next;for(const s of Object.values(this.editor.sel))s.clear();},
    checkEdit(p){return commitLayout(this,p);},
    onDocChanged(){this.editSeq++;}
  };
  app.history=new History(app,{limits});
  return app;
}
function state(app){
  const h=app.history;
  return structuredClone({text:JSON.parse(h.snapshot()),seq:app.editSeq,version:app.doc.version,chem:app.doc.chemVersion,
    serial:h.serial,mark:h.position(),saved:h.savedMark,stacks:h.clickCheckpoint(),sel:app.editor.sel});
}
function rejected(app,edit){
  const old=state(app),n=app.events.length;
  assert.equal(app.history.run(edit),false);
  assert.equal(app.history.pending,null);
  assert.deepEqual(state(app),old);
  assert.equal(app.events.length,n+1);
  assert.equal(app.events.at(-1).kind,'err');
}
function fixture(key,n){
  if(key==='fields')return record(n);
  const d=new Doc();
  if(key==='graphics'){
    for(let i=0;i<n;i++)assert(d.addGraphic('rect',{x:i*10,y:0,w:8,h:8}));
  }else for(let i=0;i<n+(key==='bonds'?1:0);i++){
    const a=d.addAtom(i*12,0);
    if(key==='bonds'&&i)d.addBond(i===1?1:a.id-2,a.id);
    if(key==='records')a.rec=d.addRecord('实验 '+i).id;
    if(key==='checks')a.chk=d.addCheck('source',[{kind:'3d',text:'XY'}],[a.id]).id;
  }
  d.touch();
  return d;
}
let matrix=0;
for(const key of ['fields','records','atoms','bonds','checks','graphics','entities']){
  for(const n of [2,3,4]){
    const d=fixture(key,n),o={limits:{[key]:3}},raw=d.toJSON(),f=full(d);
    const paths=[
      ()=>Doc.fromJSON(raw,o),
      ()=>reopen(nativeText(d,Doc.fromJSON,o)),
      ()=>reopen(recoveryText(raw,o)),
      ()=>reopen(checkedText(legacyDrawing(raw),Doc.fromJSON,undefined,o)),
      ()=>Doc.fromJSON(JSON.parse(clipboardText(f,Doc.fromJSON,false,o))),
      ()=>Doc.fromJSON(JSON.parse(clipboardText(f,Doc.fromJSON,true,o))),
      ()=>reopen(officeData(d,f,{records:true},o).doc),
      ()=>reopen(officeDrawingText(d,Doc.fromJSON,o))
    ];
    for(const [index,run] of paths.entries()){
      if(n===4)assert.throws(run,limited,key+'/'+index);else assert(run() instanceof Doc,key);
      matrix++;
    }
    if(n===4)assert.equal(officeWriteText(d,null,o),null);
    else assert(officeWriteText(d,null,o));
  }
}
assert.equal(matrix,168);
assert.equal(new GraphBudget({atoms:GRAPH_LIMITS.atoms+1}).left.atoms,GRAPH_LIMITS.atoms);

for(const count of [499,500,501]){
  const d=record(count),f=full(d),over=count>MAX_FIELDS;
  const copy=officeData(d,f,{records:false});
  for(const raw of [copy.doc,copy.fragment]){
    const r=Doc.fromJSON(JSON.parse(raw)).records.get(1);
    assert.equal(r.name,'');assert.deepEqual(r.props,[]);
  }
  for(const pinned of [false,true]){
    if(pinned)d.editRules={pins:[1]};
    const body=d.toJSON(),saved=()=>nativeText(d,Doc.fromJSON);
    const paths=[saved,()=>nativeText(d),()=>recoveryText(body),()=>JSON.stringify(protectedDrawing(body)),
      ()=>JSON.stringify(legacyDrawing(body)),()=>officeData(d,f,{records:true}).doc];
    for(const run of paths){
      if(over)assert.throws(run,limited);
      else{
        const json=run();checkSnapshot(json);
        assert.deepEqual(reopen(json).records.get(1).props,props(count));
      }
    }
    if(over){
      assert.throws(()=>checkSnapshot(JSON.stringify(body)),limited);
      assert.equal(officeWriteText(d),null);
    }else{
      assert.deepEqual(reopen(officeWriteText(d)).records.get(1).props,props(count));
      assert.equal(JSON.parse(saved()).format===PROTECTED,pinned);
    }
  }
  for(const cut of [false,true]){
    if(over)assert.throws(()=>clipboardText(f,Doc.fromJSON,cut),limited);
    else assert.deepEqual(Doc.fromJSON(JSON.parse(clipboardText(f,Doc.fromJSON,cut))).records.get(1).props,props(count));
  }
}
assert.throws(()=>new Doc().addRecord('test',props(501)),limited);
for(const key of ['key','value','recordName']){
  const d=record(1),r=d.records.get(1),max=GRAPH_LIMITS[key];
  for(const n of [max-1,max,max+1]){
    if(key==='recordName')r.name='x'.repeat(n);
    else r.props[0][key==='key'?0:1]='x'.repeat(n);
    for(const run of [()=>nativeText(d),()=>nativeText(d,Doc.fromJSON),()=>recoveryText(d.toJSON()),()=>clipboardText(full(d),Doc.fromJSON)]){
      if(n>max)assert.throws(run,limited);else assert(run());
    }
  }
}
const sdf=[{props:[['A','1'],['A','2'],['含量','文本\n空格']]}];
assert.doesNotThrow(()=>checkSdfFields(sdf));
const loss=[{props:[['长'.repeat(101),'一'],...props(502)]},{props:[['数据','x'.repeat(100001)]]}];
assert.throws(()=>checkSdfFields(loss),e=>e instanceof SdfFieldLoss&&e.dropped===3&&e.adjusted===2);
assert.doesNotThrow(()=>checkSdfFields(loss,true));
for(const approved of [true,false])assert.throws(()=>checkSdfFields([{props:[...props(500),['OPENDRAW_SPIN_MULTIPLICITY','3']]}],approved),/化学声明/);

// All limits are applied to escaped UTF-8 and to the actual tagged or
// untagged Office stream. Include a surrogate pair at a buffer boundary.
for(const pinned of [false,true]){
  const d=record(2);
  if(pinned)d.editRules={pins:[1]};
  d.records.get(1).props.push(['边界','A'.repeat(65535)+'🧪中文\\\n\t"']);
  const raw=d.toJSON(),native=nativeText(d,Doc.fromJSON),doc=officeWriteText(d);
  assert.equal(!!JSON.parse(doc).requires,pinned);
  const n=bytes(native),m=officeBytes(doc);
  assert(m>bytes(doc));
  for(const delta of [-1,0,1]){
    const o={limits:{bytes:n+delta,officeBytes:m+delta}};
    for(const run of [()=>nativeText(d,Doc.fromJSON,o),()=>recoveryText(raw,o),()=>officeDrawingText(d,Doc.fromJSON,o)]){
      if(delta<0)assert.throws(run,limited);else assert(run());
    }
    assert.equal(!!officeWriteText(d,null,o),delta>=0);
  }
  const o=editor(d,{officeBytes:m},true);
  rejected(o,()=>{o.doc.records.get(1).props[0][1]+='x';o.doc.touch();});
  const b=editor(d,{bytes:n});
  rejected(b,()=>{b.doc.records.get(1).props[0][1]+='x';b.doc.touch();});
}
for(const text of ['a'.repeat(65535)+'😀','文'.repeat(21845)+'😀','a'.repeat(65533)+'🧪\n"\\','单独高位\ud801']){
  const n=bytes(text);
  checkDrawingBytes(text,new GraphBudget({bytes:n}));
  assert.throws(()=>checkDrawingBytes(text,new GraphBudget({bytes:n-1})),limited);
}

// A rejected edit between undo and redo must not evict either branch or
// publish a change notification. A subsequent valid commit can branch.
for(const pinned of [false,true]){
  const d=record(1);
  if(pinned)d.editRules={pins:[1]};
  const app=editor(d,{entities:5}),h=app.history;
  assert(h.run(()=>app.doc.addAtom(22,33)));
  h.savedMark=h.position();
  assert(h.run(()=>app.doc.addAtom(55,66)));
  h.undo();app.editor.sel.atoms.add(1);
  rejected(app,()=>{
    app.doc.addAtom(11,22);app.doc.addAtom(22,11);
    app.editor.sel.atoms.clear();app.editor.sel.atoms.add(4);
  });
  assert.equal(app.doc.atoms.size,2);
  h.redo();assert.equal(app.doc.atoms.size,3);h.undo();
  assert(h.run(()=>app.doc.addAtom(27,30)));
  assert(!h.canRedo());
  const bad=JSON.stringify(record(501).toJSON());
  const saved=h.undoStack.at(-1);
  h.undoStack[h.undoStack.length-1]=bad;
  const before=state(app);assert.throws(()=>h.undo(),limited);assert.deepEqual(state(app),before);
  h.undoStack[h.undoStack.length-1]=saved;h.undo();
  h.redoStack[h.redoStack.length-1]=bad;
  const undone=state(app);assert.throws(()=>h.redo(),limited);assert.deepEqual(state(app),undone);
}
const book=(xy,calculations)=>({ids:[1],batches:[],optical:[],spectra:xy.map(n=>({xy:new Array(n)})),calculations});
checkNotebookSize([book([200000,200000,200000,200000])]);
assert.throws(()=>checkNotebookSize([book([200000,200000,200000]),book([200000,4])]));
assert.throws(()=>checkNotebookSize([book([200002])]));
const calculation={centres:[[]],local:{levels:new Array(100000)}};
checkNotebookSize([book([],Array(4).fill(calculation))]);
assert.throws(()=>checkNotebookSize([book([],Array(4).fill(calculation)),book([],[{centres:[[]],local:{occupation:[1]}}])]));
assert.throws(()=>checkNotebookSize([book([],Array(49).fill({centres:[[]]}))]));
assert.throws(()=>checkNotebookSize([book([],Array(4).fill(calculation)),book([],[{centres:[[]],analysis:{protocol:{balance:{vibrations:[]}}}}])]));
console.log('Drawing budgets passed:',matrix,'small boundary paths, 499/500/501 fields, filtered Office, UTF-8/escaping, history rollback, SDF and notebook limits.');

if(process.argv.includes('--full')){
  const collect=()=>globalThis.gc?.();
  const mib=1024*1024;
  for(const key of ['records','atoms','bonds','checks','graphics','entities']){
    const k=key==='entities'?'texts':key;
    for(const n of [-1,0,1]){
      const raw={[k]:new Array(GRAPH_LIMITS[key]+n)};
      if(n>0){
        assert.throws(()=>checkDrawingSize(raw),limited);
        assert.throws(()=>Doc.fromJSON(raw),limited);
      }else checkDrawingSize(raw);
    }
  }
  // Check a full attachment table without constructing the large scene.
  for(const key of ['records','checks','graphics']){
    const d=new Doc(),m=d[key],max=GRAPH_LIMITS[key],fragment=full(fixture(key,1));
    for(let i=1;i<=max;i++)m.set(i,{id:i});
    assert.throws(()=>d.insertFragment(fragment),limited);
    assert.equal(m.size,max);assert.equal(d.atoms.size,0);
  }
  assert.equal(MAX_RECORDS,20000);
  {
    const fields=Array.from({length:500},(_,i)=>['F'+i,'1']);
    const records=Array.from({length:1992},(_,i)=>({id:i+1,name:'R'+i,props:fields}));
    const atoms=Array.from({length:2008},(_,i)=>({id:i+1,x:15*(i%50),y:15*Math.floor(i/50),el:'C',...(i<1992?{rec:i+1}:{})}));
    const doc=Doc.fromJSON({format:'StructureStudio',version:1,atoms,bonds:[],texts:[],arrows:[],records});
    assert.equal(atoms.length+records.length*501,GRAPH_LIMITS.entities);
    assert.equal(checkDrawingSize(doc.toJSON()).left.entities,0);
    const app=editor(doc),h=app.history;
    assert.equal(h.run(()=>app.doc.addAtom(150,610)),false);
    assert.equal(app.doc.atoms.size,2008);assert.equal(app.editSeq,0);assert.equal(app.events.length,1);
    assert.equal(h.position(),h.savedMark);assert(!h.canUndo());assert(!h.canRedo());
    const wire=nativeText(app.doc,Doc.fromJSON);
    assert.equal(reopen(wire).records.size,1992);
    app.doc.addAtom(150,610);
    assert.throws(()=>nativeText(app.doc,Doc.fromJSON),limited);
    assert.throws(()=>recoveryText(app.doc.toJSON()),limited);
    app.doc.editRules={pins:[1]};
    assert.throws(()=>nativeText(app.doc,Doc.fromJSON),limited);
    console.log('1,000,000 live entities:',bytes(wire),'UTF-8 bytes, edit and ordinary/protected/recovery overflow rejected.');
  }
  collect();
  function exactDoc(cap,pinned,office){
    const d=record(Math.ceil(cap/299997)),r=d.records.get(1);
    if(pinned)d.editRules={pins:[1]};
    for(const pair of r.props)pair[1]='';
    const overhead=office?officeBytes(officeWriteText(d)):bytes(nativeText(d));
    let remaining=cap-overhead;
    for(const pair of r.props){
      const n=Math.min(99998,Math.floor(remaining/3));
      pair[1]='界'.repeat(n);remaining-=n*3;
    }
    assert(remaining>=0&&remaining<=2);
    r.props.at(-1)[1]+='x'.repeat(remaining);
    return d;
  }
  for(const office of [false,true])for(const pinned of [false,true]){
    const cap=office?32*mib:64*mib,d=exactDoc(cap,pinned,office),v=d.records.get(1).props.at(-1);
    // Use a single-byte suffix to step precisely through all three cases.
    v[1]=v[1].replace(/界/,'xxx');
    const exact=v[1],set=n=>{v[1]=n<0?exact.replace('xxx','xx'):exact+'x'.repeat(n);};
    for(const n of [-1,0,1]){
      set(n);
      if(n>0){
        if(office)assert.equal(officeWriteText(d),null);
        else assert.throws(()=>nativeText(d),limited);
      }else{
        const json=office?officeWriteText(d):nativeText(d);
        assert.equal(office?officeBytes(json):bytes(json),cap+n);
        assert.equal(reopen(json).records.get(1).props.at(-1)[1],v[1]);
      }
      collect();
    }
    console.log('Exact bytes verified:',cap,'pinned',pinned,'office',office);
  }
  // A well-formed image with one large ancillary chunk avoids decoding or
  // allocating any large pixel surface. Match CRC digit counts to the byte.
  const d=fixture('atoms',1),only={atoms:new Set([1])};
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const padPng=(n,seed)=>{
    const p=Buffer.alloc(n,65),at=png.length-12,end=n-12;
    png.copy(p,0,0,at);png.copy(p,end,at);
    p.writeUInt32BE(end-at-12,at);p.write('tEXt',at+4);p.write('Notes\0',at+8);p[at+14]=seed;
    p.writeUInt32BE(crc32(p,at+4,end-4),end-4);return p;
  };
  const padSvg=(n,seed)=>'<svg><!--中'+String.fromCharCode(seed)+'x'.repeat(n-bytes('<svg><!--中0--></svg>'))+'--></svg>';
  for(const [fmt,cap,make] of [['png',MAX_IMAGE_BYTES,padPng],['svg',16*mib,padSvg]]){
    const size=x=>typeof x==='string'?bytes(x):x.length;
    const raw=x=>typeof x==='string'?Buffer.from(x):x;
    const checksum=x=>String(crc32(raw(x))).length;
    let sample,first=65;
    do{
      assert(first<125);
      sample=make(160,first++);
    }while(checksum(sample)!==10);
    const extra=size(imageWithGraph(fmt,sample,d,only))-size(sample);
    for(const n of [-1,0,1]){
      let seed=65,src;
      do{
        assert(seed<125);
        src=make(cap+n-extra,seed++);
      }while(checksum(src)!==checksum(sample));
      if(n>0)assert.throws(()=>imageWithGraph(fmt,src,d,only),/过大/);
      else{
        const result=imageWithGraph(fmt,src,d,only);
        assert.equal(size(result),cap+n);
        assert.equal(embeddedGraph(raw(result)).atoms.size,1);
      }
      collect();
    }
    assert.throws(()=>embeddedGraph(raw(make(cap+1,67))));
    console.log('Editable image limit verified:',fmt,cap);
  }
  console.log('Maximum RSS (MiB):',Math.ceil(process.resourceUsage().maxRSS/1024));
}
