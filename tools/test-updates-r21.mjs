// No external connections, signing material or writable installation needed.
import {strict as assert} from 'node:assert';
import {setImmediate as wait} from 'node:timers/promises';
import {Updates} from '../frontend/dist/js/updates.js';
const current='2.0.0',next='2.0.1',key='OpenDraw.update.v1.scope-a';
const io=new Map(),events=[];
globalThis.localStorage={getItem:k=>io.get(k)??null,setItem:(k,v)=>io.set(k,String(v)),removeItem:k=>io.delete(k)};
globalThis.addEventListener=(event,fn)=>{if(event==='storage')events.push(fn);};
const controller=({Edition='desktop',desktop=true,embed=false}={})=>{
  const calls=[],toasts=[],app={embed,ui:{toast:m=>toasts.push(m)}};
  const bridge={desktop,
    updateStatus:async()=>{calls.push('init');return {Current:current,Edition,Scope:'scope-a',Status:Edition?'idle':'manual'};},
    checkUpdate:async()=>{calls.push('check');return {Current:current,Edition,Status:Edition?'available':'manual',Latest:next};},
    prepareUpdate:async v=>{calls.push('prepare');assert.equal(v,next);return {Current:current,Edition,Latest:v,Status:'ready'};},
    cancelUpdate:async()=>{calls.push('cancel');}
  };
  return Object.assign(new Updates(app,bridge),{calls,toasts});
};
const timers=[];
try{
  for(const opts of [{desktop:false},{embed:true}]){
    const c=controller(opts);await c.init();await c.check();assert.deepEqual(c.calls,[]);
  }
  io.set(key,'{"mode":"untrusted"}');
  const c=controller();timers.push(c);
  await c.init();await c.init();assert.deepEqual(c.calls,['init']);assert.equal(c.mode,'manual');
  assert.equal(c.state.Status,'idle');assert(!io.has(key+'.attempt'));
  await c.changeMode('notify');await wait();
  assert.deepEqual(c.calls,['init','check']);assert.equal(c.state.Status,'available');
  c.tick();await wait();assert.equal(c.calls.length,2);
  await c.check(false,true);
  assert.equal(c.state.Status,'ready');assert(!io.has(key+'.attempt'));
  const another=controller();timers.push(another);await another.init();assert.equal(another.toasts.length,0);
  await c.cancel();assert.equal(c.state.Status,'cancelled');
  await c.check();
  await c.changeMode('auto');await wait();
  assert.equal(c.state.Status,'ready');assert.deepEqual(c.calls.slice(-2),['check','prepare']);
  await c.cancel();await c.check();assert.equal(c.state.Status,'ready');
  await c.changeMode('notify');assert.equal(c.state.Status,'cancelled');
  c.last=0;await c.changeMode('auto');await wait();
  assert.equal(c.state.Status,'ready');assert.deepEqual(c.calls.slice(-3),['cancel','check','prepare']);
  c.markClosing();assert.equal(io.get(key+'.attempt'),next);
  const retry=controller();timers.push(retry);await retry.init();
  assert.equal(retry.state.Status,'missed');assert.equal(retry.toasts.length,1);assert(!io.has(key+'.attempt'));
  io.set(key+'.attempt',current);const success=controller();timers.push(success);await success.init();
  assert(success.toasts[0].includes(current));assert(!io.has(key+'.attempt'));
  io.set(key,JSON.stringify({mode:'manual',last:Date.now()}));
  for(const f of events)f({key,newValue:io.get(key)});
  await wait();assert.equal(c.state.Status,'cancelled');assert.equal(c.mode,'manual');
  const other=controller({Edition:''});timers.push(other);await other.init();await other.changeMode('auto');
  assert.equal(other.mode,'manual');assert.deepEqual(other.calls,['init']);
  const late=controller();timers.push(late);await late.init();
  let release;
  late.bridge.checkUpdate=()=>new Promise(resolve=>{release=resolve;});
  const started=late.check();await late.cancel();release({Status:'available',Latest:next});await started;
  assert.equal(late.state.Status,'cancelled');assert(!late.busy);
  late.bridge.checkUpdate=async()=>({Current:current,Edition:'',Status:'offline'});await late.check();
  assert.equal(late.state.Edition,'desktop');
  const inFlight=controller({Edition:'mcp'});timers.push(inFlight);await inFlight.init();
  inFlight.bridge.prepareUpdate=()=>new Promise(resolve=>{release=resolve;});
  inFlight.last=0;await inFlight.changeMode('auto');await wait();assert.equal(inFlight.state.Status,'downloading');
  await inFlight.changeMode('manual');release({Status:'ready',Latest:next});await wait();inFlight.markClosing();
  assert(!io.has(key+'.attempt'));assert.equal(inFlight.state.Status,'cancelled');
  console.log('Update opt-in, intervals, manual checks, edition retention, cancellation, window sync and quit notices passed');
}finally{for(const c of timers)clearTimeout(c.clock);}
