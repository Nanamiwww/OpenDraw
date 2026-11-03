// Node scheduling/failure tests. Fake workers never execute chemistry; this
// deliberately checks that no failure falls back to main-thread naming.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {Doc} from '../frontend/dist/js/model.js';
import {Namer,namingSnapshot} from '../frontend/dist/js/namer.js';
const originalWorker=globalThis.Worker,rows=[];
let mode='idle',created=[],postCount=0;
class Worker {
 constructor(url,opts){if(mode==='constructor-failure')throw Error('blocked worker');this.url=String(url);this.options=opts;this.dead=false;created.push(this);}
 postMessage(data){postCount++;this.payload=data;if(mode==='post-failure')throw Error('clone failed');if(mode==='immediate')setTimeout(()=>this.emit({ok:true,name:'controlled-worker-result'}),0);}
 emit(res,id=this.payload.id){this.onmessage?.({data:{id,res}});}
 terminate(){this.dead=true;}
}
const doc=new Doc(),a=doc.addAtom(0,0),b=doc.addAtom(25,0);doc.addBond(a.id,b.id);const group={rec:null,frags:[[a.id,b.id]]};
const test=async(name,fn)=>{try{rows.push({name,pass:true,...await fn()});}catch(e){rows.push({name,pass:false,error:e.stack});console.error('FAIL '+name+' '+e.message);}};
const make=(m,ms=100)=>{mode=m;globalThis.Worker=Worker;created=[];postCount=0;return new Namer(ms);};
await test('no Worker refuses without synchronous engine',async()=>{delete globalThis.Worker;const n=new Namer();const r=await n.name({atoms:[{el:'C',h:4}],bonds:[]},'en');assert(!r.ok&&r.retry);assert.equal(n.waiting.size,0);return{result:r};});
for(const m of ['constructor-failure','post-failure'])await test(m,async()=>{const n=make(m);const r=await n.nameGroup(doc,group,'en');assert(!r.ok&&r.retry);assert.equal(n.waiting.size,0);assert(!r.name);return{result:r};});
for(const kind of ['error','messageerror','runtime-retry'])await test(kind+' never calls synchronous fallback; retry starts fresh',async()=>{
 const n=make('idle'),p=n.nameGroup(doc,group,'en'),old=created[0];
 if(kind==='error')old.onerror({preventDefault(){}});else if(kind==='messageerror')old.onmessageerror();else old.emit({ok:false,retry:true,error:true});
 const r=await p;assert(!r.ok&&r.retry&&old.dead);assert.equal(n.waiting.size,0);
 n.retry();mode='immediate';const newer=await n.nameGroup(doc,group,'en');assert(newer.ok);assert.equal(created.length,2);n.stop();return{result:r,recovered:newer};
});
await test('timeout includes cold start before first response',async()=>{const n=make('idle',25),t=performance.now(),p=n.nameGroup(doc,group,'en'),w=created[0],r=await p,ms=performance.now()-t;assert(r.stopped&&!r.ok);assert(w.dead&&n.waiting.size===0);assert(ms<300);w.emit({ok:true,name:'late'});return{ms,result:r};});
await test('cancel before startup completes resolves immediately',async()=>{const n=make('idle',1000),p=n.nameGroup(doc,group,'en'),w=created[0],t=performance.now();n.stop('已停止');const r=await p;assert(r.stopped&&!r.ok&&w.dead);assert(performance.now()-t<100);w.emit({ok:true,name:'late'});return{result:r};});
await test('terminated worker cannot resolve new request, even with forged new id',async()=>{const n=make('idle'),p=n.nameGroup(doc,group,'en'),old=created[0];n.stop();await p;const p2=n.nameGroup(doc,group,'en'),fresh=created[1];let settled=false;p2.then(()=>settled=true);old.emit({ok:true,name:'obsolete'},fresh.payload.id);await new Promise(r=>setTimeout(r,5));assert(!settled);fresh.emit({ok:true,name:'fresh'});const r=await p2;assert.equal(r.name,'fresh');n.stop();return{result:r};});
await test('snapshot preserves facts, omits unrelated records/text, has no RDKit preparation',async()=>{
 const d=doc.clone();d.records.set(77,{id:77,name:'private-record-name',props:[['large','x'.repeat(100000)]]});for(const a of d.atoms.values()){a.rec=77;a.chk=88;}
 d.checks.set(88,{id:88,done:false,items:[{kind:'stereo-groups',message:'retained grouping loss'}]});d.addText(0,100,'unrelated text');for(let i=0;i<10000;i++)d.addAtom(i,1000);
 const before=JSON.stringify(d.toJSON()),t=performance.now(),s=namingSnapshot(d,group),ms=performance.now()-t;
 assert(s.snapshot);assert.equal(s.snapshot.atoms.length,2);assert.equal(s.snapshot.bonds.length,1);assert.equal(s.snapshot.records[0].props.length,0);assert.equal(s.snapshot.checks[0].items[0].kind,'stereo-groups');assert(!s.snapshot.texts);assert.equal(JSON.stringify(d.toJSON()),before);
 return{ms,selectedAtoms:2,unrelatedAtoms:10000,snapshotBytes:JSON.stringify(s).length};
});
await test('150 heavy-atom and 12-component limits unchanged',async()=>{const d=new Doc(),ids=[];for(let i=0;i<151;i++)ids.push(d.addAtom(i,0).id);assert(namingSnapshot(d,{rec:null,frags:[ids.slice(0,150)]}).snapshot);assert(!namingSnapshot(d,{rec:null,frags:[ids]}).snapshot);assert(namingSnapshot(d,{rec:1,frags:ids.slice(0,12).map(i=>[i])}).snapshot);assert(!namingSnapshot(d,{rec:1,frags:ids.slice(0,13).map(i=>[i])}).snapshot);return{};});
globalThis.Worker=originalWorker;
const summary={scope:'Node mock-worker scheduling/failure/snapshot tests; not a real Worker, EXE or desktop result.',pass:rows.filter(x=>x.pass).length,fail:rows.filter(x=>!x.pass).length};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({summary,rows},null,2));console.log(JSON.stringify(summary));process.exitCode=summary.fail?1:0;
