// Static, dependency-free build. Output works from file:, a subdirectory, or GH Pages.
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,existsSync,statSync,createReadStream,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {languages} from '../../frontend/dist/js/i18n.js';
import {APP_VERSION,APP_BUILD} from '../../frontend/dist/js/build-id.js';
import reference from '../manual-assets.cjs';
import {checkManualStructure} from '../manual-structure.mjs';
import {readCases,gallery} from './molecules.mjs';
import {tour} from './content.mjs';
import {publicPreview} from './prerelease.mjs';
import {released,required,manifest} from './assets.mjs';
import {homePage,galleryPage,securityPage,policy} from './pages.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url)),[directory,mode='preview',...extra]=process.argv.slice(2);
if(!directory||extra.length||!['preview','local','prerelease','release'].includes(mode))
  throw Error('node tools/site/build.mjs <new-directory> [preview | local | prerelease | release]');
assert.equal(APP_VERSION,'2.0.0');assert.equal(APP_BUILD,2301);
const out=resolve(directory),read=f=>readFileSync(join(root,f),'utf8').replace(/\r\n?/g,'\n');
assert(!existsSync(out),'Choose a new output directory');
const files=Object.create(null);
async function localAssets(){
  const dir=join(dirname(out),'packages');
  assert(lstatSync(dir).isDirectory()&&lstatSync(join(dir,'SHA256SUMS.txt')).isFile());
  for(const [name,expected] of manifest(readFileSync(join(dir,'SHA256SUMS.txt'),'utf8'))){
    const file=join(dir,name);
    assert(lstatSync(file).isFile());
    const h=createHash('sha256');
    for await(const chunk of createReadStream(file))h.update(chunk);
    const digest=h.digest('hex');
    assert.equal(digest,expected,name);
    files[name]={size:statSync(file).size,sha256:digest};
  }
}
if(mode==='local')await localAssets();
if(mode==='release')Object.assign(files,await released());
if(mode==='prerelease')Object.assign(files,await publicPreview());
if(mode==='local'||mode==='release')for(const n of required)assert(/^[a-f0-9]{64}$/.test(files[n]?.sha256),n);
mkdirSync(out,{recursive:true});
const save=(file,text)=>{const p=join(out,file);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,text,{flag:'wx'});};
const copy=(src,dst=src)=>{const p=join(out,dst);mkdirSync(dirname(p),{recursive:true});copyFileSync(join(root,src),p);};
copy('tools/site/site.css','assets/site.css');
copy('build/icon/icon.svg','assets/icon.svg');
copy('docs/images/social-preview.png','assets/social-preview.png');
const items=gallery(),samples=readCases(),demos=new Set([...items,...samples].map(e=>e.source));
for(const {doc,ext='chemdoc'}of tour)if(doc)demos.add('examples/'+doc+'.'+ext);
for(const f of demos)copy(f);
// Local file URLs are opaque origins. Some browsers otherwise open drawings as JSON.
const offline=Object.fromEntries([...demos].map(f=>[f,readFileSync(join(root,f)).toString('base64')]));
save('assets/site.js',read('tools/site/site.js')+'\nif(location.protocol==="file:")enableOfflineDownloads('+JSON.stringify(offline)+');\n');
for(const {key,n,view,ink} of items){
  save(`assets/${key}-${n}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.join(' ')}">${ink.replaceAll('#000000','#102943')}</svg>\n`);
}
for(const lang of ['zh','en']){
 const suffix=lang==='zh'?'':'-en';
 for(const {file}of tour)copy('docs/images/'+file+suffix+'.png','assets/'+file+suffix+'.png');
 save('index'+suffix+'.html',homePage(lang,samples,items,mode,files));
 save('gallery'+suffix+'.html',galleryPage(lang,items));
 save('security'+suffix+'.html',securityPage(lang,read('SECURITY.md')));
}
const base='frontend/dist/guide/',js=read(base+'reader.js');
const keys=[...js.matchAll(/\btr\('([^']*)'\)/g)].map(m=>m[1]);
assert.equal((js.match(/export function mountManual/g)||[]).length,1);
assert.equal((js.match(/img\.src = imageURL/g)||[]).length,1);
let order;const images=new Set();
for(const locale of Object.keys(languages)){
 const source=read(base+(locale==='zh-CN'?'manual':locale)+'.md');
 order=checkManualStructure(source,locale,order);
 const dict=locale==='zh-CN'?{}:(await import('../../frontend/dist/locales/'+locale+'.js')).default;
 const strings=Object.fromEntries(keys.map(k=>[k,dict[k]??k]));
 save('manual/books/'+locale+'.js','window.openDrawManual('+JSON.stringify({locale,source,strings}).replaceAll('<','\\u003c')+');\n');
 for(const [,fig]of source.matchAll(/^!\[.+?\]\((figs\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?[a-zA-Z0-9-]+\.webp)\)/gm)){
  assert.equal(fig,reference.fileFor(locale,fig.split('/').at(-1).slice(0,-5)),locale+' '+fig);
  images.add(fig);
 }
}
assert.equal(images.size,reference.shared.size+reference.screenshots*Object.keys(languages).length);
for(const f of images)copy(base+f,'manual/'+f);
copy(base+'reader.css','manual/reader.css');
for(const f of ['manual.js','manual.css'])copy('tools/site/'+f,'manual/'+f);
save('manual/reader.js','window.guideLanguages='+JSON.stringify(languages)+';\n'+js.replace('export function mountManual','function mountManual').replace('img.src = imageURL','img.loading = "lazy"; img.src = imageURL'));
save('manual/index.html',`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer">
<title>OpenDraw Manual</title><link rel="icon" href="../assets/icon.svg"><link rel="stylesheet" href="reader.css"><link rel="stylesheet" href="manual.css">
<script src="reader.js" defer></script><script src="manual.js" defer></script></head>
<body><header class="book-bar"><a class="home" href="../index.html"><img src="../assets/icon.svg" width="32" height="32" alt="">OpenDraw</a><span id="title"></span><select id="lang" aria-label="Language"></select></header>
<main class="od-guide"><noscript>请启用 JavaScript 或查阅随包手册。 Enable JavaScript or open the bundled manual.</noscript></main></body></html>\n`);
save('.nojekyll','');
console.log(JSON.stringify({mode,languages:Object.keys(languages).length,images:images.size,workbench:samples.length,gallery:items.length,examples:demos.size,assets:Object.keys(files)}));
