// OpenDraw's local MCP stdio transport. One UTF-8 JSON-RPC message per line.
import { Worker } from 'node:worker_threads';
import { toolDefinitions } from './tools.mjs';
import { canEcho, maxFrameBytes, Outbox, replyLine, toolBudget } from './frames.mjs';

const modernVersion = '2026-07-28';
const legacyVersions = ['2025-11-25', '2025-06-18'];
const versions = [modernVersion, ...legacyVersions];
const prefix = 'io.modelcontextprotocol/';
const serverInfo = { name:'opendraw', version:'2.0.0' };
const capabilities = { tools:{} };
// Discovery and schemas are static product metadata. Chemistry results are
// caller-specific and never inherit these public caching hints.
const catalogCache = { ttlMs:300000, cacheScope:'public' };
const maxWorkers = 2, maxPending = 8, timeoutMs = 15000;
const workers = new Set(), pending = new Map(), queue = [];
const outbox = new Outbox(process.stdout, maxPending, runQueued);
const modernResult = { resultType:'complete', _meta:{ [prefix + 'serverInfo']:serverInfo } };
let initialized = false, legacyVersion = null, closed = false;

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function validId(id) {
  return typeof id === 'string' ? canEcho(id) : Number.isSafeInteger(id);
}
function validClient(info) {
  return object(info) && typeof info.name === 'string' && typeof info.version === 'string';
}
function send(id, payload) {
  if (!closed && !outbox.write(replyLine(id, payload))) shutdown();
}
function error(id, code, message, data) {
  send(id, { error:{ code, message, ...(data === undefined ? {} : {data}) } });
}
function result(id, modern, value) {
  send(id, { result:modern ? { ...value, ...modernResult } : value });
}
function toolError(text) {
  return { isError:true, content:[{ type:'text', text }] };
}

// The deadline also includes time spent in the queue. Keep terminated workers
// counted until 'exit' so repeated cancellation cannot exceed the process cap.
function retire(slot) {
  if (slot.retiring) return;
  slot.retiring = true;
  void slot.worker.terminate();
}
function finish(job, value, reusable = false) {
  if (pending.get(job.id) !== job) return;
  pending.delete(job.id);
  clearTimeout(job.timer);
  const idx = queue.indexOf(job);
  if (idx !== -1) queue.splice(idx, 1);
  if (value) result(job.id, job.modern, value);
  if (job.slot) {
    job.slot.job = null;
    if (!reusable || ++job.slot.completed >= 64) retire(job.slot);
  }
}
function startWorker() {
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), {stdout:true, stderr:true});
  const slot = {worker, job:null, retiring:false, completed:0};
  workers.add(slot);
  // Native diagnostics can contain the input structure.
  worker.stdout.resume();
  worker.stderr.resume();
  worker.on('message', ({result, reusable}) => {
    if (!slot.job || slot.retiring) return;
    finish(slot.job, result, reusable === true);
    runQueued();
  });
  worker.once('error', () => {
    if (slot.job) finish(slot.job, toolError('化学计算中断，请重新提交。'));
    else retire(slot);
  });
  worker.once('exit', () => {
    slot.retiring = true;
    workers.delete(slot);
    if (slot.job) finish(slot.job, toolError('化学工具未返回结果。'));
    runQueued();
  });
  return slot;
}
function runQueued() {
  while (!closed && !outbox.blocked && queue.length) {
    let slot = [...workers].find(s => !s.job && !s.retiring);
    if (!slot && workers.size >= maxWorkers) return;
    const job = queue.shift();
    try {
      slot ??= startWorker();
      job.slot = slot;
      slot.job = job;
      slot.worker.postMessage({name:job.name, args:job.args,
        budget:toolBudget(job.id, job.modern ? modernResult : {})});
    } catch {
      finish(job, toolError('无法启动化学工具。'));
    }
  }
}
function call(id, modern, params) {
  if (!toolDefinitions.some(t => t.name === params.name)) return error(id, -32602, 'Unknown tool');
  if (params.arguments !== undefined && !object(params.arguments)) return error(id, -32602, 'Invalid tool arguments');
  if (pending.size >= maxPending) return result(id, modern, toolError('计算队列已满，请稍后重试。'));
  const job = { id, modern, name:params.name, args:params.arguments ?? {} };
  job.timer = setTimeout(() => finish(job, toolError('化学计算超时。')), timeoutMs);
  pending.set(id, job);
  queue.push(job);
  runQueued();
}
function dispatch(msg) {
  if (!object(msg) || msg.jsonrpc !== '2.0') return error(null, -32600, 'Invalid request');
  if (typeof msg.method !== 'string') {
    if (Object.hasOwn(msg, 'result') || Object.hasOwn(msg, 'error')) return; // unsolicited response
    return error(validId(msg.id) ? msg.id : null, -32600, 'Invalid request');
  }
  const hasId = Object.hasOwn(msg, 'id');
  const { id, method, params = {} } = msg;
  if (hasId && !validId(id)) return error(null, -32600, 'Invalid request id');
  if (hasId && pending.has(id)) return error(null, -32600, 'Request id already in use');
  // Notifications never receive responses. A modern envelope cannot advance
  // the legacy handshake, even if the notification has the legacy method name.
  const reject = (...args) => { if (hasId) error(id, ...args); };
  if (!object(params) || (Object.hasOwn(params, '_meta') && !object(params._meta))) return reject(-32602, 'Invalid params');
  const meta = params._meta ?? {};
  const modern = [ 'protocolVersion', 'clientCapabilities', 'clientInfo' ].some(key => Object.hasOwn(meta, prefix + key));
  if (modern) {
    const v = meta[prefix + 'protocolVersion'];
    if (typeof v !== 'string') return reject(-32602, 'Missing protocol version');
    if (legacyVersions.includes(v)) return reject(-32602, 'This protocol version uses the initialize handshake');
    if (v !== modernVersion) return reject(-32022, 'Unsupported protocol version', { supported:versions, requested:v });
    if (!object(meta[prefix + 'clientCapabilities'])) return reject(-32602, 'Missing client capabilities');
    if (Object.hasOwn(meta, prefix + 'clientInfo') && !validClient(meta[prefix + 'clientInfo'])) return reject(-32602, 'Invalid client info');
  }
  if (!hasId) {
    if (method === 'notifications/initialized' && legacyVersion && !modern) initialized = true;
    if (method === 'notifications/cancelled') {
      const job = pending.get(params.requestId);
      if (job && (!modern || job.modern)) finish(job);
    }
    return;
  }
  if (!modern && method === 'initialize') {
    if (legacyVersion) return error(id, -32600, 'Already initialized');
    if (typeof params.protocolVersion !== 'string' || !object(params.capabilities) || !validClient(params.clientInfo)) {
      return error(id, -32602, 'Invalid initialize params');
    }
    legacyVersion = legacyVersions.includes(params.protocolVersion) ? params.protocolVersion : legacyVersions[0];
    return result(id, false, { protocolVersion:legacyVersion, capabilities, serverInfo });
  } else if (!modern && (method === 'server/discover' || (!initialized && method !== 'ping'))) {
    return error(id, -32602, 'Supply MCP request metadata or complete the initialize handshake');
  }
  switch (method) {
    case 'server/discover':
      return result(id, true, { supportedVersions:versions, capabilities, ...catalogCache });
    case 'ping':
      return result(id, modern, {});
    case 'tools/list':
      if (Object.hasOwn(params, 'cursor')) return error(id, -32602, 'Invalid cursor');
      return result(id, modern, { tools:toolDefinitions, ...(modern ? catalogCache : {}) });
    case 'tools/call':
      return call(id, modern, params);
    default:
      return error(id, -32601, 'Method not found');
  }
}

function shutdown(flush = false) {
  if (!closed) {
    closed = true;
    for (const job of pending.values()) finish(job);
    for (const slot of workers) retire(slot);
    process.stdin.destroy();
  }
  // EOF cancels unfinished work. Keep already completed replies in FIFO order.
  if (flush === true && outbox.pending.length) outbox.onReady = () => outbox.close();
  else outbox.close();
}
process.stdout.on('error', shutdown);
process.stdout.on('close', shutdown);
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
const decoder = new TextDecoder('utf-8', { fatal:true });
// Copy fragments into a single bounded buffer. A long sequence of tiny pipe
// writes must not keep every underlying Node read buffer alive.
const frame = Buffer.allocUnsafe(maxFrameBytes + 1); // possible CR before LF
let size = 0, discard = false;
try {
  for await (const chunk of process.stdin) {
    for (let start = 0; start < chunk.length && !closed;) {
      const newline = chunk.indexOf(10, start);
      const end = newline === -1 ? chunk.length : newline;
      if (!discard) {
        const count = end - start;
        if (count <= frame.length - size) chunk.copy(frame, size, start, end);
        size += count;
        if (size > frame.length || (size > maxFrameBytes && frame[size-1] !== 13)) {
          discard = true;
          error(null, -32600, 'Message exceeds the size limit');
        }
      }
      if (newline < 0) {
        while (!closed && !outbox.canRead(pending.size)) await outbox.wait();
        break;
      }
      if (!discard) {
        if (size && frame[size-1] === 13) --size;
        let message;
        try { message = JSON.parse(decoder.decode(frame.subarray(0, size))); }
        catch { error(null, -32700, 'Parse error'); }
        if (message !== undefined) dispatch(message);
      }
      size = 0;
      discard = false;
      start = end + 1;
      while (!closed && !outbox.canRead(pending.size)) await outbox.wait();
    }
  }
  if (size && !discard && !closed) error(null, -32700, 'Truncated message: expected newline');
} catch {
  // A disconnected stdio pipe cannot receive a protocol error or diagnostic.
} finally {
  shutdown(true);
}
