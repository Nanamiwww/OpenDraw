// Write two new copies only after the public release and every listed checksum agree.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {release,base,required,released} from './assets.mjs';
export function replacement(en,input){
 const labels=en?['Installer','Desktop ZIP','Desktop + MCP','Lab ZIP','Source']:['安装程序','桌面版 ZIP','桌面版 + MCP','本地计算套件','源码'];
 const links=labels.map((label,i)=>'['+label+']('+base+required[i]+')');
 const block=['<!-- public-downloads -->',en?'**OpenDraw 2.0.0** (build 2301)':'**OpenDraw 2.0.0**（构建 2301）','',
  links.slice(0,4).join('　'),'',links[4]+'　[SHA-256]('+base+'SHA256SUMS.txt)　['+(en?'Release notes':'发布说明')+']('+release+'/tag/v2.0.0)','<!-- /public-downloads -->'];
 const re=/<!-- public-downloads -->[\s\S]*?<!-- \/public-downloads -->/g;
 assert.equal(input.match(re)?.length,1);
 return input.replace(re,block.join('\n'));
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(process.argv.length!==3)throw Error('Usage: node tools/site/downloads.mjs <new-directory>');
 await released();
 const dir=resolve(process.argv[2]);
 const copies=['README.md','README.en.md'].map((name,i)=>[name,replacement(i,readFileSync(new URL('../../'+name,import.meta.url),'utf8'))]);
 mkdirSync(dir);for(const [name,md] of copies)writeFileSync(join(dir,name),md,{flag:'wx'});
}
