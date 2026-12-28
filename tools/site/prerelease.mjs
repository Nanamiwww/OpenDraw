// Public test releases have no update manifest. Keep the stable channel separate.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {release} from './assets.mjs';

export const tag='v2.0.0-rc.16g3';
export const previewBase=release+'/download/'+tag+'/';
const pin=JSON.parse(readFileSync(new URL('./preview-assets.json',import.meta.url),'utf8'));
const files=Object.keys(pin).sort();
const packages=files.filter(n=>n!=='SHA256SUMS.txt');
const checksums=packages.map(n=>pin[n].sha256+'  '+n+'\n').join('');
assert.equal(packages.length,5);
assert.equal(createHash('sha256').update(checksums).digest('hex'),pin['SHA256SUMS.txt'].sha256);
assert.equal(Buffer.byteLength(checksums),pin['SHA256SUMS.txt'].size);

export async function publicPreview(request=fetch){
 const r=await request('https://api.github.com/repos/Nanamiwww/OpenDraw/releases/tags/'+tag,{redirect:'error',signal:AbortSignal.timeout(30000)});
 assert.equal(r.status,200,'Publish and verify the preview before deploying');
 const meta=await r.json();
 assert(meta.draft===false && meta.prerelease===true && meta.tag_name===tag);
 assert.deepEqual(meta.assets.map(a=>a.name).sort(),files);
 for(const a of meta.assets){
   assert.equal(a.browser_download_url,previewBase+a.name);
   assert.equal(a.state,'uploaded');
   assert.equal(a.size,pin[a.name].size);
   assert.equal(a.digest,'sha256:'+pin[a.name].sha256);
 }
 const sums=await request(previewBase+'SHA256SUMS.txt',{signal:AbortSignal.timeout(30000)});
 assert(sums.ok && new URL(sums.url).protocol==='https:');
 assert.deepEqual(Buffer.from(await sums.arrayBuffer()),Buffer.from(checksums));
 return structuredClone(pin);
}
