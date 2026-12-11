import { parentPort } from 'node:worker_threads';
import { runTool } from './chemistry.mjs';

parentPort.on('message', async ({name, args}) => {
  try {
    parentPort.postMessage(await runTool(name, args));
  } catch {
    parentPort.postMessage({ reusable:false, result:{ isError:true, content:[{ type:'text', text:'化学工具执行失败。' }] } });
  }
});
