// Budget the UTF-8 JSON payload, excluding its one LF or CRLF delimiter.
// A reply must fit in one piece, including its ID and negotiated metadata.
export const maxFrameBytes = 2 * 1024 * 1024;
export const sizeError = '结果超过 2 MiB，请减少单批记录、步骤或分析任务。';
const envelope = (id, payload) => ({jsonrpc:'2.0', id, ...payload});
const fallback = {error:{code:-32001,message:'Response too large'}};
const idBudget = maxFrameBytes - Buffer.byteLength(JSON.stringify(envelope('', fallback))) + 2;
export const canEcho = id => typeof id !== 'string' || Buffer.byteLength(JSON.stringify(id)) <= idBudget;

export function oversizedToolResult() {
  const data = {code:'result_too_large', error:sizeError};
  return {isError:true, content:[{type:'text',text:JSON.stringify(data)}], structuredContent:data};
}
// The same data appears once as an object and again as a JSON string. A
// JSON serialization has no raw control characters. Only \ and " expand.
export function dataBytes(json) {
  let bytes = 2 * Buffer.byteLength(json);
  for (let i = 0; i < json.length; ++i) {
    const c = json.charCodeAt(i);
    if (c === 34 || c === 92) ++bytes;
  }
  return bytes;
}
export class ResultTooLarge extends Error {}
// Stop growing a batch as soon as the rows alone would exceed the budget.
// The exact aggregate, including summary counts, is checked again at the end.
export class RowBudget {
  constructor(bytes = maxFrameBytes) { this.remaining = bytes; }
  add(row) {
    this.remaining -= dataBytes(JSON.stringify(row));
    if (this.remaining < 0) throw new ResultTooLarge();
  }
}
export function toolBudget(id, metadata) {
  const empty = {content:[{type:'text',text:''}],structuredContent:null,...metadata};
  return maxFrameBytes - Buffer.byteLength(JSON.stringify(envelope(id, {result:empty}))) + 4;
}
export function replyLine(id, payload) {
  let json = JSON.stringify(envelope(id, payload));
  if (Buffer.byteLength(json) > maxFrameBytes) {
    if (payload.result?.content) {
      const {resultType, _meta} = payload.result;
      json = JSON.stringify(envelope(id, {result:{...oversizedToolResult(), resultType, _meta}}));
    }
    if (Buffer.byteLength(json) > maxFrameBytes)
      json = JSON.stringify(envelope(canEcho(id) ? id : null, fallback));
  }
  return Buffer.from(json + '\n');
}

// Reserve one complete reply per unfinished job, plus space for immediate
// replies. Once write() signals pressure, running jobs may finish but no
// further work is dispatched. A bounded read-ahead still accepts cancellation.
export class Outbox {
  constructor(sink, jobs, onReady) {
    this.sink = sink;
    this.onReady = onReady;
    this.limit = sink.writableHighWaterMark + (jobs + 2) * (maxFrameBytes + 1);
    this.slots = jobs + 16;
    this.pending = [];
    this.bytes = 0;
    this.blocked = false;
    this.closed = false;
    this.drain = () => {
      this.blocked = false;
      while (this.pending.length && !this.blocked) {
        const line = this.pending.shift();
        this.bytes -= line.length;
        this.blocked = !this.sink.write(line);
      }
      this.wake();
      if (!this.blocked) this.onReady();
    };
    sink.on('drain', this.drain);
  }
  get buffered() { return this.bytes + this.sink.writableLength; }
  write(line) {
    if (this.closed) return false;
    if (line.length > maxFrameBytes + 1 || this.buffered + line.length > this.limit ||
        this.pending.length >= this.slots) return false;
    if (this.blocked) {
      this.pending.push(line);
      this.bytes += line.length;
    } else this.blocked = !this.sink.write(line);
    return true;
  }
  canRead(jobs) {
    return this.pending.length + jobs < this.slots &&
      this.buffered + (jobs + 1) * (maxFrameBytes + 1) <= this.limit;
  }
  wait() { return new Promise(resolve => { this.resume = resolve; }); }
  wake() {
    this.resume?.();
    this.resume = null;
  }
  close() {
    this.closed = true;
    this.pending.length = this.bytes = 0;
    this.sink.off('drain', this.drain);
    this.wake();
  }
}
