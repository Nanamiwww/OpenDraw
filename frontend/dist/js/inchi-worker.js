import { readInchiIdentity } from './inchi-reader.js';

// One short-lived worker per batch. Never send a structure to a remote service.
self.onmessage=async ({data})=>{
  const result=[];
  for (const entry of data) {
    try { result.push(await readInchiIdentity(entry)); }
    catch { self.postMessage({error:result.length}); return; }
  }
  self.postMessage({result});
};
