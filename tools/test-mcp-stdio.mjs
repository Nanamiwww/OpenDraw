// Run against the working tree or an extracted distribution's real server.
// All structures in this test are synthetic, passed inline over standard I/O.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile, mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const server = process.argv[2] || fileURLToPath(new URL('../mcp/server.mjs', import.meta.url));
const current = '2026-07-28';
const meta = { 'io.modelcontextprotocol/protocolVersion':current, 'io.modelcontextprotocol/clientCapabilities':{} };
const info = { name:'OpenDraw regression', version:'1' };
const request = (id, method, params) => ({ jsonrpc:'2.0', id, method, params });
const wire = value => JSON.stringify(value) + '\n';
const tool = (id, name, structure, extra = {}) => request(id, 'tools/call', {
  _meta:meta, name, arguments:{ format:'smiles', structure, ...extra },
});
const ids = ['opendraw_analyze_structure', 'opendraw_create_document', 'opendraw_name_structure'];
function launch(entry = server) {
  const child = spawn(process.execPath, [entry], { cwd:tmpdir(), windowsHide:true, stdio:'pipe' });
  const closed = once(child, 'close');
  const lines = createInterface({ input:child.stdout, crlfDelay:Infinity });
  const iter = lines[Symbol.asyncIterator]();
  let diagnostics = '';
  child.stderr.on('data', b => { diagnostics += b.toString(); });
  const timeout = setTimeout(() => { child.kill(); }, 45000);
  closed.then(() => clearTimeout(timeout), () => clearTimeout(timeout));
  async function read() {
    const { value, done } = await iter.next();
    assert.equal(done, false, 'server disconnected unexpectedly');
    const msg = JSON.parse(value); // stdout must contain protocol messages only
    assert.equal(msg.jsonrpc, '2.0');
    return msg;
  }
  return {
    child, read, closed, diagnostics:() => diagnostics,
    async ask(value) {
      child.stdin.write(wire(value));
      const reply = await read();
      assert.equal(reply.id, value.id);
      return reply;
    },
    async end() {
      child.stdin.end();
      const [code] = await closed; assert.equal(code, 0);
      assert.equal((await iter.next()).done, true, 'unexpected data after final response');
      assert.equal(diagnostics, '', 'protocol operation should be quiet');
    },
  };
}

for (const wanted of ['2025-11-25', '2025-06-18', '2000-01-01']) {
  const s = launch();
  try {
    const init = await s.ask(request(1, 'initialize', { protocolVersion:wanted, capabilities:{}, clientInfo:info }));
    assert.equal(init.result.protocolVersion, wanted === '2000-01-01' ? '2025-11-25' : wanted);
    assert.equal(init.result.serverInfo.version, '1.0.43');
    assert.deepEqual(init.result.capabilities, { tools:{} });
    assert.equal((await s.ask(request(2, 'tools/list', {}))).error.code, -32602);
    s.child.stdin.write(wire({ jsonrpc:'2.0', method:'notifications/initialized' }));
    assert.deepEqual((await s.ask(request(3, 'ping'))).result, {});
    const tools = (await s.ask(request(4, 'tools/list'))).result.tools;
    assert.deepEqual(tools.map(t => t.name).sort(), [...ids,'opendraw_name_batch'].sort());
    assert(tools.every(t => t.inputSchema.type === 'object'));
    if (wanted !== '2000-01-01') {
      const answer = (await s.ask(request(5, 'tools/call', { name:ids[2], arguments:{ format:'smiles', structure:'CCO' } }))).result;
      assert(!answer.isError); assert.match(JSON.stringify(answer.structuredContent), /乙醇/);
      assert.equal(Object.hasOwn(answer, 'resultType'), false);
    }
    assert.equal((await s.ask(request(6, 'unavailable'))).error.code, -32601);
    await s.end();
  } finally { if (s.child.exitCode === null) s.child.kill(); }
}

const s = launch();
try {
  const { result:discovery } = await s.ask(request('d', 'server/discover', { _meta:meta }));
  assert.equal(discovery._meta['io.modelcontextprotocol/serverInfo'].version, '1.0.43');
  assert.deepEqual(discovery.supportedVersions, [current, '2025-11-25', '2025-06-18']);
  assert.equal(discovery.resultType, 'complete');
  assert(discovery.ttlMs >= 0 && Number.isInteger(discovery.ttlMs));
  assert.equal(discovery.cacheScope, 'public');
  assert.equal((await s.ask(request('missing', 'tools/list', { _meta:{ 'io.modelcontextprotocol/protocolVersion':current } }))).error.code, -32602);
  const badVersion = { ...meta, 'io.modelcontextprotocol/protocolVersion':'2099-01-01' };
  const future = (await s.ask(request('future', 'server/discover', { _meta:badVersion }))).error;
  assert.equal(future.code, -32022);
  assert.deepEqual(future.data.supported, discovery.supportedVersions);
  assert.equal((await s.ask(request(9, 'tools/call', { _meta:meta, name:'missing_tool', arguments:{} }))).error.code, -32602);
  assert.equal((await s.ask(request(10, 'tools/list', { _meta:meta, cursor:'not-issued' }))).error.code, -32602);

  // UTF-8 characters can straddle writes. Include CRLF (Windows) framing.
  const fragmented = Buffer.from(wire(request('对照', 'tools/list', { _meta:meta })).replace(/\n$/, '\r\n'));
  const split = fragmented.indexOf(Buffer.from('对')) + 1;
  s.child.stdin.write(fragmented.subarray(0, split));
  await new Promise(resolve => setTimeout(resolve, 20));
  s.child.stdin.write(fragmented.subarray(split));
  const listed = await s.read(); assert.equal(listed.id, '对照');
  assert(listed.result.ttlMs >= 0 && Number.isInteger(listed.result.ttlMs));
  assert.equal(listed.result.cacheScope, 'public');
  s.child.stdin.write(Buffer.from([0xff, 10]));
  assert.equal((await s.read()).error.code, -32700);
  s.child.stdin.write('x'.repeat(2 * 1024 * 1024 + 1) + '\n');
  assert.equal((await s.read()).error.code, -32600);

  // All three tool types, via different workers, with no request-order dependence.
  const calls = [tool('name', ids[2], 'CCO'), tool('info', ids[0], 'CCO'), tool('document', ids[1], 'CCO')];
  s.child.stdin.write(calls.map(wire).join(''));
  const results = new Map();
  for (const _ of calls) {
    const { id, result } = await s.read();
    assert.equal(result.resultType, 'complete'); assert(!result.isError);
    assert.equal(Object.hasOwn(result, 'cacheScope'), false);
    assert.equal(result.content[0].type, 'text'); assert(result.structuredContent);
    results.set(id, result.structuredContent);
  }
  assert.match(JSON.stringify(results.get('name')), /ethanol/i);
  assert.match(JSON.stringify(results.get('info')), /C[₂2]H[₆6]O/);
  assert.match(JSON.stringify(results.get('document')), /atoms/);
  const batch=(await s.ask(request('batch','tools/call',{_meta:meta,name:'opendraw_name_batch',arguments:{
    records:['CCO','C1','CC[Zn]Cl'].map(structure=>({format:'smiles',structure})),
  }}))).result.structuredContent;
  assert.deepEqual(batch.rows.map(r=>[r.index,r.ok]),[[1,true],[2,false],[3,true]]);
  assert.equal(batch.rows[2].names.zh,'乙基氯化锌');
  const invalid = (await s.ask(tool(11, ids[2], ''))).result;
  assert.equal(invalid.isError, true);

  // Queue pressure must leave simple operations responsive. All requests
  // arrive in one frame sequence before a fresh worker has returned.
  const many = Array.from({length:9}, (_, i) => tool('bulk' + i, ids[2], 'CCO'));
  const cancellations = many.slice(0, 8).map(({id}) => ({
    jsonrpc:'2.0', method:'notifications/cancelled', params:{requestId:id},
  }));
  s.child.stdin.write([...many, ...cancellations, request('control', 'ping', {_meta:meta})].map(wire).join(''));
  const busy = await s.read(); assert.equal(busy.id, 'bulk8'); assert.equal(busy.result.isError, true);
  assert.equal((await s.read()).id, 'control');

  // Notification cancellation must stop the active worker and suppress its reply.
  const cancel = { jsonrpc:'2.0', method:'notifications/cancelled', params:{ requestId:'abandon' } };
  s.child.stdin.write(wire(tool('abandon', ids[2], 'CCO')) + wire(cancel) + wire(tool('later', ids[2], 'CCO')));
  assert.equal((await s.read()).id, 'later');
  await s.end();
} finally { if (s.child.exitCode === null) s.child.kill(); }

// A deterministic slow tool makes timeouts testable without relying on a
// particular RDKit version or providing an artificial option in the product.
const dir = await mkdtemp(path.join(tmpdir(), 'opendraw-mcp-timer-'));
const files = ['server.mjs', 'worker.mjs', 'tools.mjs', 'chemistry.mjs'];
try {
  for (const f of files.slice(0, 3)) await copyFile(path.join(path.dirname(server), f), path.join(dir, f));
  await writeFile(path.join(dir, files[3]),
    "export async function runTool() { await new Promise(done => setTimeout(done, 60000)); }\n");
  const slow = launch(path.join(dir, files[0]));
  try {
    const reply = await slow.ask(tool('slow', ids[2], 'CCO'));
    assert.equal(reply.result.isError, true); assert.match(reply.result.content[0].text, /超时/);
    slow.child.stdin.write(wire(tool('closing', ids[2], 'CCO')));
    const t = Date.now();
    await slow.end();
    assert(Date.now() - t < 5000, 'EOF should stop work promptly');
  } finally { if (slow.child.exitCode === null) slow.child.kill(); }
} finally {
  for (const f of files) await unlink(path.join(dir, f)).catch(err => { if (err.code !== 'ENOENT') throw err; });
  await rmdir(dir);
}
console.log('MCP stdio OK: discovery and metadata, two legacy handshakes, four real chemistry tools, limits, cancellation, timeout and clean exit.');
