// Offline rejection checks. The live build checks the public API independently.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publicPreview,previewBase,tag} from './prerelease.mjs';
const pin=JSON.parse(readFileSync(new URL('./preview-assets.json',import.meta.url)));
const data={tag_name:tag,prerelease:true,draft:false,assets:Object.entries(pin).map(([name,f])=>({name,state:'uploaded',browser_download_url:previewBase+name,size:f.size,digest:'sha256:'+f.sha256}))};
const body=Object.keys(pin).sort().filter(n=>n!=='SHA256SUMS.txt').map(n=>pin[n].sha256+'  '+n+'\n').join('');
const stub=(meta,bytes=body)=>async url=>url===previewBase+'SHA256SUMS.txt'?{url,ok:true,arrayBuffer:async()=>Buffer.from(bytes)}:{status:200,json:async()=>meta};
assert.deepEqual(await publicPreview(stub(data)),pin);
const mutations=[m=>m.draft=true,m=>m.prerelease=false,m=>m.tag_name='v2.0.0',m=>m.assets.pop(),m=>m.assets.push(m.assets[0]),m=>m.assets[0].state='starter',m=>m.assets[0].size++,m=>m.assets[0].digest=m.assets[1].digest,m=>m.assets[0].browser_download_url+='?changed',m=>m.assets[0].name='OpenDraw-2.0.0-lab-windows-x64.zip'];
for(const change of mutations){
 const m=structuredClone(data);change(m);await assert.rejects(publicPreview(stub(m)));
}
await assert.rejects(publicPreview(stub(data,body+'extra')));
console.log('Public preview fixture passed, 11 invalid records rejected.');
