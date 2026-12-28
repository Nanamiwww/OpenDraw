// Exercise the real stdio service. Pass a packaged mcp/server.mjs as argv[2]
// to check the distribution with the very same requests and expected limits.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once, EventEmitter} from 'node:events';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {dataBytes,maxFrameBytes as max,Outbox,replyLine,toolBudget} from '../mcp/frames.mjs';
import {toolDefinitions} from '../mcp/tools.mjs';

const entry = process.argv[2] || fileURLToPath(new URL('../mcp/server.mjs',import.meta.url));
const meta = {'io.modelcontextprotocol/protocolVersion':'2026-07-28','io.modelcontextprotocol/clientCapabilities':{}};
const request = (id,method,params) => ({jsonrpc:'2.0',id,method,params});
const line = item => JSON.stringify(item)+'\n';
const tool = (id,name,args) => request(id,'tools/call',{_meta:meta,name,arguments:args});
const client = {name:'OpenDraw frame tests',version:'1'};
const smiles = {format:'smiles',structure:'CCO'};
const samples = {
  opendraw_name_structure:smiles,
  opendraw_analyze_structure:smiles,
  opendraw_create_document:{...smiles,output:'chemdoc'},
  opendraw_name_batch:{records:[smiles]},
  opendraw_structure_from_name:{name:'乙醇'},
  opendraw_structures_from_names:{names:['乙醇']},
  opendraw_analyze_batch:{records:[smiles],tasks:['properties','svg']},
  opendraw_reactions_batch:{records:[{format:'rsmi',reaction:'C>>CO'}]},
  opendraw_spectra_batch:{records:[{emission:[500,0,510,1,520,0]}]},
};
assert.deepEqual(Object.keys(samples).sort(),toolDefinitions.map(t=>t.name).sort());
const sampleJson = JSON.stringify({sample:'测试 " \\ \b \r\n 𠮷 \ud800'});
assert.equal(dataBytes(sampleJson),Buffer.byteLength(sampleJson)+Buffer.byteLength(JSON.stringify(sampleJson))-2);
const fakeResult={content:[{type:'text',text:sampleJson}],structuredContent:JSON.parse(sampleJson)};
assert.equal(max-toolBudget('对照',{})+dataBytes(sampleJson),replyLine('对照',{result:fakeResult}).length-1);
const rescued=JSON.parse(replyLine('test',{result:{content:[{type:'text',text:'z'.repeat(max)}]}}));
assert.equal(rescued.id,'test');
assert.equal(rescued.result.structuredContent.code,'result_too_large');
assert.equal(JSON.parse(replyLine('test',{error:{message:'z'.repeat(max)}})).error.code,-32001);

// Simulate repeated false writes deterministically, without relying on an OS
// pipe capacity. No dispatch signal until all buffered messages have drained.
const sink=new EventEmitter(), delivered=[];
let ready=0;
sink.writableLength=0;
sink.writableHighWaterMark=64;
sink.write=b=>{sink.writableLength+=b.length;delivered.push(b[0]);return false;};
const out=new Outbox(sink,8,()=>++ready);
for(let i=0;i<10;i++){
  const data=Buffer.alloc(max+1,i);
  assert.ok(out.write(data));
  assert.ok(out.buffered<=out.limit);
}
assert(!out.canRead(0));
assert(!out.write(Buffer.alloc(max+1)));
assert(!out.write(Buffer.alloc(max+2)));
assert.equal(delivered.length,1);
for(let i=0;i<10;i++){
  sink.writableLength=0;
  sink.emit('drain');
  assert.equal(ready,i===9?1:0);
}
assert.deepEqual(delivered,[0,1,2,3,4,5,6,7,8,9]);
assert.equal(out.buffered,0);
for(let i=0;i<out.slots+1;i++)assert(out.write(Buffer.of(i)));
assert(!out.canRead(0));
const waiting=out.wait();
out.close();
await waiting;
assert.equal(sink.listenerCount('drain'),0);

async function session(run) {
  const p=spawn(process.execPath,[entry],{stdio:'pipe',windowsHide:true});
  const closed=once(p,'close');
  const watchdog=setTimeout(()=>p.kill(),90000);
  const reader=createInterface({input:p.stdout,crlfDelay:Infinity});
  const lines=reader[Symbol.asyncIterator]();
  let diagnosticBytes=0;
  p.stderr.on('data',b=>{diagnosticBytes+=b.length;});
  async function next(){
    const r=await lines.next();
    assert(!r.done,'Unexpected EOF');
    const bytes=Buffer.byteLength(r.value);
    assert(bytes<=max,'Response exceeded the byte limit');
    return {bytes,...JSON.parse(r.value)};
  }
  async function ask(m){
    const data=line(m);
    assert(Buffer.byteLength(data)<=max+1,'Test request exceeded the byte limit');
    p.stdin.write(data);
    const r=await next();
    assert(r.id===m.id,'Reply ID lost or changed');
    return r;
  }
  try {
    await run({p,next,ask});
    if(!p.stdin.writableEnded)p.stdin.end();
    const [code]=await closed;
    assert.equal(code,0);
    assert.equal(diagnosticBytes,0);
    reader.close(); // destroyed stdout can close without an 'end' event
    assert((await lines.next()).done,'Unexpected additional reply');
  } finally {
    clearTimeout(watchdog);
    if(p.exitCode===null)p.kill();
  }
}

await session(async({p,next,ask})=>{
  const ping=request('测𠮷','ping');
  for(const ending of ['\n','\r\n'])for(const n of [max-1,max,max+1]){
    const raw=JSON.stringify(ping);
    const data=raw+' '.repeat(n-Buffer.byteLength(raw));
    p.stdin.write(data+ending.slice(0,-1));
    if(ending.length===2)await delay(5);
    p.stdin.write('\n');
    const reply=await next();
    if(n>max)assert.equal(reply.error.code,-32600);
    else assert.equal(reply.id,ping.id);
  }
  await ask(request(1,'initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:client}));
  assert.equal((await ask(request(2,'tools/list'))).error.code,-32602);
  assert.equal((await ask(request(3,'server/discover',{_meta:meta}))).result.resultType,'complete');
  for(const _meta of [meta,{'io.modelcontextprotocol/protocolVersion':'2026-07-28'}]){
    p.stdin.write(line(request(undefined,'notifications/initialized',{_meta})));
    assert.equal((await ask(request(4,'tools/list'))).error.code,-32602);
  }
  p.stdin.write(line(request(undefined,'notifications/initialized')));
  const legacy=await ask(request(5,'tools/list'));
  assert.equal(legacy.result.tools.length,9);
  assert(!legacy.result.resultType);
  assert.equal((await ask(request(6,'tools/list',{_meta:{'io.modelcontextprotocol/clientCapabilities':{}}}))).error.code,-32602);

  // Tune only the request ID. The actual tool payload, duplicate text,
  // metadata and escaped Unicode all count towards each response boundary.
  for(const [name,args] of Object.entries(samples)){
    const prefix='对照"\\𠮷';
    const initial=await ask(tool(prefix,name,args));
    assert(!initial.result.isError,name);
    for(const delta of [-1,0,1]){
      const id=prefix+'x'.repeat(max-initial.bytes+delta);
      const r=await ask(tool(id,name,args));
      assert.equal(r.result.resultType,'complete');
      if(delta<=0){
        assert.equal(r.bytes,max+delta,name);
        assert.deepEqual(JSON.parse(r.result.content[0].text),r.result.structuredContent);
        assert(!r.result.isError,name);
      }else{
        assert(r.result.isError,name);
        assert.equal(r.result.structuredContent.code,'result_too_large');
        assert(!r.result.structuredContent.document);
        assert.equal((await ask(request(7,'ping',{_meta:meta}))).result.resultType,'complete');
      }
    }
    console.log(name+' response limits OK');
  }
  const valid=await ask(tool('after', 'opendraw_analyze_structure',smiles));
  assert.equal(valid.result.structuredContent.formula,'C2H6O');
  // A syntactically complete JSON value still requires a frame terminator.
  p.stdin.end(JSON.stringify(request('not-executed','ping')));
  const truncated=await next();
  assert.equal(truncated.error.code,-32700);
  assert.equal(truncated.id,null);
});

await session(async({p,next})=>{
  const long='p'.repeat(max-1024);
  p.stdout.pause();
  p.stdin.write(line(request(long,'ping'))+
      line(tool('cancel','opendraw_name_structure',smiles))+
      line(request(undefined,'notifications/cancelled',{requestId:'cancel'}))+
      Array.from({length:12},(_,i)=>line(request(i,'ping'))).join('')+
      line(tool('last','opendraw_analyze_structure',smiles)));
  await delay(150);
  p.stdout.resume();
  assert((await next()).id===long);
  for(let i=0;i<12;i++)assert.equal((await next()).id,i);
  const last=await next();
  assert.equal(last.id,'last');
  assert.equal(last.result.structuredContent.formula,'C2H6O');
});

await session(async({p})=>{
  p.stdout.destroy();
  p.stdin.write(line(request('x'.repeat(256*1024),'ping')));
  await delay(80);
});

// Exercise both eras against a real stdio process. Queue saturation, typed
// IDs, duplicate/late cancellations and replacements share the same pipe.
await session(async({p,next,ask})=>{
  await ask(request('init','initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:client}));
  p.stdin.write(line(request(undefined,'notifications/initialized')));
  let delivered=0,large=0;
  for(const modern of [true,false]){
    const tag=modern?'new':'old', params=modern?{_meta:meta}:{};
    const analyze=(id,structure='CCO')=>request(id,'tools/call',{...params,
      name:'opendraw_analyze_structure',arguments:{format:'smiles',structure}});
    const cancel=(requestId,withMeta=modern)=>request(undefined,'notifications/cancelled',
      {requestId,...(withMeta?{_meta:meta}:{})});
    const check=(r,formula)=>{
      assert(!r.error&&!r.result.isError);
      assert.equal(r.result.resultType,modern?'complete':undefined);
      assert.equal(r.result.structuredContent.formula,formula);
      delivered++;
    };
    // A large immediate response keeps dispatch paused. While the client
    // does not read, fill the eight-job queue, cancel four exact IDs, and
    // reuse just the freed capacity. String and numeric IDs stay distinct.
    const big=tag+'l'.repeat(max-32768),number=modern?100:200;
    const ids=Array.from({length:4},(_,i)=>[number+i,String(number+i)]).flat();
    const replacement=Array.from({length:4},(_,i)=>tag+'-replacement-'+i);
    const expected=new Map([...ids.filter(i=>typeof i==='string').map(i=>[i,'C2H6O']),
      ...replacement.map(i=>[i,'C2H6'])]);
    const frames=[
      request(big,'tools/list',params),...ids.map(id=>analyze(id)),analyze(tag+'-full'),
      ...ids.filter(i=>typeof i==='number').flatMap(i=>[cancel(i),cancel(i)]),
      cancel(tag+'-unknown'),...replacement.map(id=>analyze(id,'CC')),
    ];
    p.stdout.pause();
    p.stdin.write(frames.map(line).join(''));
    await delay(180);
    p.stdout.resume();
    const first=await next(),full=await next();
    assert(first.id===big&&first.result.tools.length===9);
    assert.equal(full.id,tag+'-full');
    assert(full.result.isError);
    for(let j=0;j<8;j++){
      const r=await next();
      assert(expected.has(r.id),'Cancelled, duplicated or unrelated response');
      check(r,expected.get(r.id));
      expected.delete(r.id);
    }
    assert.equal(expected.size,0);

    // Cancel active and queued work in one small burst. No more data for
    // those IDs is allowed, even after the worker exit and replacement.
    const stop=Array.from({length:5},(_,i)=>tag+'-abandoned-'+i);
    const burst=stop.map(id=>request(id,'tools/call',{...params,
      name:'opendraw_structures_from_names',arguments:{names:['2-acetoxybenzoic acid']}}));
    const fresh=tag+'-fresh';
    p.stdin.write([...burst,...stop.map(i=>cancel(i,false)),analyze(fresh,'CO'),
      ...stop.map(i=>cancel(i))].map(line).join(''));
    const resumed=await next();
    assert.equal(resumed.id,fresh);
    check(resumed,'CH4O');

    // The large responses below come from actual workers. Stop consuming
    // stdout between replies, then check every ID and every formula.
    const bigJobs=new Map();
    for(let j=0;j<4;j++)bigJobs.set(tag+'-'+j+'x'.repeat(768*1024),j%2?'CH4':'C2H6O');
    p.stdout.pause();
    p.stdin.write([...bigJobs].map(([id,formula])=>line(analyze(id,formula==='CH4'?'C':'CCO'))).join(''));
    await delay(150);
    for(let i=0;i<4;i++){
      p.stdout.resume();
      const r=await next();
      p.stdout.pause();
      assert(bigJobs.has(r.id)&&r.bytes>768*1024,'Unexpected slow-reader response');
      check(r,bigJobs.get(r.id));
      bigJobs.delete(r.id);
      large++;
      await delay(35);
    }
    p.stdout.resume();
    p.stdin.write(line(cancel(fresh)));
    check(await ask(analyze(tag+'-final','CCC')),'C3H8');
  }
  assert.equal(delivered,28);
  assert.equal(large,8);
  console.log('Mixed stdio: 2 queue limits, 18 cancellations, 28 distinct results including 8 large worker replies.');
});
console.log('MCP boundaries OK. 9 real tools at 2 MiB -1/0/+1, Unicode IDs, CRLF, EOF, mixed protocol state, bounded drain, cancellation and disconnect.');
