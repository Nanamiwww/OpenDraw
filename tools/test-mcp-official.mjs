// Optional offline interop check. Pass the directory of @modelcontextprotocol/sdk
// (v1) or @modelcontextprotocol/client (v2) and optionally auto, pin, legacy
// or 2025-06-18. A third positional argument selects a packaged server.mjs.
// Never downloads dependencies or connects to a network transport.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
let sdk = process.argv[2];
if (!sdk) {
  for (const [entry,up] of [['@modelcontextprotocol/client','..'],['@modelcontextprotocol/sdk/client/index.js','../../..']]) {
    try {
      sdk = resolve(dirname(createRequire(import.meta.url).resolve(entry)),up);
      break;
    } catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND') throw e;
    }
  }
  if (!sdk) {
    console.log('SKIP: optional MCP client not installed. Pass its package directory to run this check.');
    process.exit(0);
  }
}
const pkg = JSON.parse(readFileSync(resolve(sdk, 'package.json'), 'utf8'));
const v2 = pkg.name === '@modelcontextprotocol/client';
assert(v2 || pkg.name === '@modelcontextprotocol/sdk');
const mode = process.argv[3] ?? (v2?'auto':'legacy');
assert((v2?['auto','pin','legacy','2025-06-18']:['legacy']).includes(mode));
const modern = mode === 'auto'||mode === 'pin', revision = '2026-07-28';
const load = file => import(pathToFileURL(resolve(sdk, 'dist', file)).href);
const {Client} = await load(v2?'index.mjs':'esm/client/index.js');
const {StdioClientTransport} = await load(v2?'stdio.mjs':'esm/client/stdio.js');
const outgoing = [], incoming = [], errors = [];
const sent = Promise.withResolvers();
let observeNext = false;
// Keep the actual transport type. SDK v2 uses a disposable discovery child
// only for the concrete stdio transport, not for its subclasses.
const server = process.argv[4]?resolve(process.argv[4]):resolve(root,'mcp/server.mjs');
const transport = new StdioClientTransport({
  command:process.execPath, args:[server], cwd:resolve(dirname(server),'..'), stderr:'pipe',
});
const start = transport.start.bind(transport), send = transport.send.bind(transport);
transport.start = async () => {
  const deliver = transport.onmessage;
  transport.onmessage = (msg, ...rest) => {
    incoming.push({id:msg.id, protocol:msg.result?.protocolVersion, resultType:msg.result?.resultType});
    deliver.call(transport, msg, ...rest);
  };
  await start();
};
transport.send = async (msg, ...rest) => {
  const watch = observeNext && msg.method === 'tools/call';
  if (watch) observeNext = false;
  await send(msg, ...rest);
  outgoing.push({id:msg.id, method:msg.method, cancel:msg.params?.requestId,
    version:msg.params?._meta?.['io.modelcontextprotocol/protocolVersion']});
  if (watch) sent.resolve(msg.id);
};
let stderrBytes = 0, closed = false;
transport.stderr.on('data', data => { stderrBytes += data.length; });
const opts = {capabilities:{}};
if (v2) opts.versionNegotiation = {mode:mode==='pin'?{pin:revision}:modern?'auto':'legacy'};
if (mode==='2025-06-18') opts.supportedProtocolVersions = [mode];
const client = new Client({name:'opendraw-offline-interop', version:'1.0.0'},opts);
client.onerror = e => { errors.push(e.message); };
client.onclose = () => { closed = true; };
const request = (name,args,options) => {
  const params={name:'opendraw_'+name,arguments:args};
  return v2?client.callTool(params,options):client.callTool(params,undefined,options);
};
const run = async (name,args) => {
  const result = await request(name,args,{timeout:22000});
  assert.ok(!result.isError, name+' '+result.content[0]?.text.slice(0,120));
  assert.equal(result.content[0].type, 'text');
  assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
  return result.structuredContent;
};
const smiles = structure => ({format:'smiles',structure});
let protocol, count;
try {
  await client.connect(transport);
  assert(transport.pid > 0);
  assert.deepEqual(client.getServerVersion(), {name:'opendraw',version:'2.0.0'});
  protocol = v2?client.getNegotiatedProtocolVersion():incoming.find(r=>r.protocol)?.protocol;
  if(modern){
    assert.equal(protocol,revision);
    assert(!outgoing.some(r=>r.method==='initialize'));
    const discovery=await client.discover();
    assert(discovery.supportedVersions.includes(revision));
  }else{
    assert(['2025-11-25','2025-06-18'].includes(protocol));
    if(mode==='2025-06-18')assert.equal(protocol,mode);
    assert.equal(outgoing[0].method,'initialize');
    assert.equal(outgoing[1].method,'notifications/initialized');
  }
  const {tools} = await client.listTools();
  const expected = ['name_structure','analyze_structure','create_document','name_batch','structure_from_name',
    'structures_from_names','analyze_batch','spectra_batch','reactions_batch'];
  assert.deepEqual(tools.map(t=>t.name).sort(),expected.map(s=>'opendraw_'+s).sort());
  assert(tools.every(t=>t.inputSchema.additionalProperties === false));
  count = tools.length;

  // Wait until the SDK has actually written a request, then let its own
  // cancellation path emit notifications/cancelled. Do not fabricate a frame.
  const abort = new AbortController();
  observeNext = true;
  const active = request('structures_from_names',{names:Array(12).fill('2-acetoxybenzoic acid')},
    {signal:abort.signal,timeout:22000});
  const id = await Promise.race([sent.promise,active.then(()=>assert.fail('No observed request'))]);
  abort.abort(new Error('Cancelled by offline client check'));
  await assert.rejects(active,/Cancelled by offline client check/i);
  // ping was removed from the 2026-07-28 method set. An uncached tool
  // call also proves that a new worker can run after the cancellation.
  if(modern)assert.equal((await run('analyze_structure',smiles('C'))).formula,'CH4');
  else await client.ping();
  assert(outgoing.some(r=>r.method==='notifications/cancelled'&&r.cancel===id));

  const input = smiles('CCO');
  const [name, properties, file, names] = await Promise.all([
    run('name_structure',input),run('analyze_structure',input),run('create_document',{...input,output:'chemdoc'}),
    run('name_batch',{records:[input,smiles('C1'),smiles('Cl[Mg]c1ccccc1')]}),
  ]);
  assert.equal(name.names.zh,'乙醇');
  assert.equal(properties.formula,'C2H6O');
  assert.equal(JSON.parse(file.chemdoc).atoms.length,3);
  assert.deepEqual(names.rows.map(r=>[r.index,r.ok]),[[1,true],[2,false],[3,true]]);
  assert.equal(names.rows[2].names.zh,'氯化苯基镁');
  const [one, many, analysis, spectra, reaction] = await Promise.all([
    run('structure_from_name',{name:'(S)-2-羟基丙酸'}),
    run('structures_from_names',{names:['乙醇','二氯苯','benzene']}),
    run('analyze_batch',{tasks:['properties'],records:[input]}),
    run('spectra_batch',{records:[{emission:[500,0,510,1,520,0],absorption:[410,0,420,1,430,0]}]}),
    run('reactions_batch',{records:[{format:'rsmi',reaction:'[CH3:2][OH:3]>O>[CH2:2]=[O:3]'}]}),
  ]);
  assert.equal(one.smiles,'C[C@H](O)C(=O)O');
  assert.deepEqual(many.rows.map(r=>r.smiles||r.ok),['CCO',false,'c1ccccc1']);
  assert.equal(analysis.rows[0].results.properties.formula,'C2H6O');
  assert.equal(spectra.rows[0].stokes.nm,90);
  assert.equal(reaction.rows[0].steps[0].mapping.matched,2);
  assert.equal((await request('name_structure',smiles(''))).isError,true);
  await assert.rejects(request('unknown',{}),e=>e.code===-32602);
  assert.equal((await run('analyze_structure',smiles('CC'))).formula,'C2H6');
  assert(!incoming.some(r=>r.id===id),'Unexpected reply to the cancelled request');
  const submitted = outgoing.filter(r=>r.method==='tools/call');
  assert(submitted.length>=13&&submitted.every(r=>r.version===(modern?revision:undefined)));
  const lastReply = incoming.find(r=>r.id===submitted.at(-1).id);
  assert(lastReply);
  assert.equal(lastReply.resultType,modern?'complete':undefined);
  assert.deepEqual(errors,[]);
} finally {
  await client.close();
}
assert.equal(transport.pid,null);
assert(closed);
assert.equal(stderrBytes,0);
assert.deepEqual(errors,[]);
console.log(JSON.stringify({ok:true,node:process.version,client:pkg.name,sdk:pkg.version,
  mode,protocol,tools:count,concurrent:[4,5],
  cancelledAfterWrite:true,recoveredAfterErrors:true,closed,stderrBytes}));
