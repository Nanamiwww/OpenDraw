// Verified inputs for public links. Only fixed asset names and GitHub URLs are used.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {packages} from './content.mjs';
export const release='https://github.com/Nanamiwww/OpenDraw/releases';
export const base=release+'/download/v2.0.0/';
export const required=[...packages.map(p=>p[1]),'OpenDraw-2.0.0-source.zip'];
const sha=/^[a-f0-9]{64}$/;
export function manifest(text){
 const rows=text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/),files=new Map();
 assert.equal(rows.length,required.length,'Expected exactly five package digests');
 for(const row of rows){
   const m=/^([0-9a-f]{64})  ([a-zA-Z0-9._-]+)$/.exec(row);
   assert(m && required.includes(m[2])&&!files.has(m[2]),'Invalid or duplicate checksum');
   files.set(m[2],m[1]);
 }
 return files;
}
function validateRelease(data){
 assert(data.draft===false&&data.prerelease===false&&data.tag_name==='v2.0.0','Use preview until v2.0.0 is public');
 const files=Object.create(null),seen=new Set();
 for(const a of data.assets){
   assert.equal(typeof a.name,'string');
   assert(!seen.has(a.name.toLowerCase()),'Duplicate release asset');seen.add(a.name.toLowerCase());
   if(!required.includes(a.name)&&a.name!=='SHA256SUMS.txt')continue;
   assert(a.state==='uploaded'&&Number.isSafeInteger(a.size)&&a.size>0&&/^sha256:[0-9a-f]{64}$/.test(a.digest),'Missing digest');
   assert.equal(a.browser_download_url,base+a.name);
   files[a.name]={size:a.size,sha256:a.digest.slice(7)};
 }
 for(const n of [...required,'SHA256SUMS.txt'])assert(sha.test(files[n]?.sha256),n);
 assert(files['SHA256SUMS.txt'].size<=65536);
 return files;
}
export async function released(request=fetch){
 const meta=await request('https://api.github.com/repos/Nanamiwww/OpenDraw/releases/tags/v2.0.0',{redirect:'error',signal:AbortSignal.timeout(30000)});
 assert.equal(meta.status,200,'No public release for this version. Use preview mode.');
 const files=validateRelease(await meta.json());
 const sums=await request(base+'SHA256SUMS.txt',{signal:AbortSignal.timeout(30000)});
 assert(sums.ok&&new URL(sums.url).protocol==='https:');
 const bytes=new Uint8Array(await sums.arrayBuffer());
 assert.equal(bytes.length,files['SHA256SUMS.txt'].size);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),files['SHA256SUMS.txt'].sha256);
 for(const [file,digest] of manifest(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))assert.equal(files[file].sha256,digest,file);
 return files;
}
