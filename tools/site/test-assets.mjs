// Offline fixtures test rejection logic only. They are not evidence of an actual release.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {release,base,required,released,manifest} from './assets.mjs';
import {replacement} from './downloads.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const lines=required.map(n=>sha(n)+'  '+n),body=lines.join('\n')+'\n';
const uploaded=(name,s)=>({name,size:s.length,digest:'sha256:'+sha(s),state:'uploaded',browser_download_url:base+name});
const data={draft:false,prerelease:false,tag_name:'v2.0.0',assets:[...required.map(n=>uploaded(n,n)),uploaded('SHA256SUMS.txt',body)]};
const read=(data,content=body)=>async url=>url.startsWith('https://api.github.com')?{status:200,json:async()=>data}:
  {ok:true,url:base+'SHA256SUMS.txt',arrayBuffer:async()=>Buffer.from(content)};
const valid=await released(read(data));
for(const n of required)assert.equal(valid[n].sha256,sha(n));
const bad=[
 d=>d.draft=true,d=>d.prerelease=true,d=>d.tag_name='v2.0.1',d=>d.assets.pop(),d=>d.assets.shift(),
 d=>d.assets[1].state='new',d=>d.assets[0].browser_download_url+='?wrong',
 d=>d.assets[1].digest='',d=>d.assets[2].digest='sha256:'+sha('wrong'),d=>d.assets[2].size=0,
 d=>d.assets.push({...d.assets[1],name:d.assets[1].name.toUpperCase()}),d=>d.assets.at(-1).size+=1
];
for(const change of bad){
 const next=structuredClone(data);change(next);await assert.rejects(released(read(next)));
}
await assert.rejects(released(read(data,body.replace(/^./,body[0]==='0'?'1':'0'))));
for(const incorrect of [lines.slice(1),lines.concat(lines[0]),lines.with(1,lines[0]),lines.with(1,sha('x')+'  ../private')]){
 assert.throws(()=>manifest(incorrect.join('\n')));
}
for(const name of ['README.md','README.en.md']){
 const input=readFileSync(new URL('../../'+name,import.meta.url),'utf8');
 const s=replacement(name.includes('.en.'),input);
 for(const n of required)assert(s.includes('('+base+n+')'));
 assert(s.includes(release+'/tag/v2.0.0')&&s.includes(base+'SHA256SUMS.txt'));
 assert(!s.includes('/download/v1.'));
 assert.equal(s,replacement(name.includes('.en.'),s));
}
console.log('Release fixtures passed. 17 invalid inputs rejected and both download blocks rendered.');
