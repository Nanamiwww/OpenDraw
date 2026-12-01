import { parentPort } from 'node:worker_threads';
import { callTool } from './chemistry.mjs';

parentPort.on('message', async ({name, args}) => {
  try {
    parentPort.postMessage(await callTool(name, args));
  } catch {
    parentPort.postMessage({ isError:true, content:[{ type:'text', text:'化学工具执行失败。' }] });
  }
});
