// Check the local landing pages before packaging or generating a Pages preview.
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {resolve,dirname,relative,isAbsolute,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {readCases,formula} from './molecules.mjs';
import {tour} from './content.mjs';
import {Doc} from '../../frontend/dist/js/model.js';
import {callTool} from '../../mcp/chemistry.mjs';
import {namingGroups,namingInputGroup} from '../../frontend/dist/js/namer.js';
import {namePreparedStructure} from '../../frontend/dist/js/naming.js';
import {photoPairs} from '../../frontend/dist/js/photo-input.js';
import {parseObserver,emission} from '../../frontend/dist/js/photometry.js';
const base=fileURLToPath(new URL('../../',import.meta.url));
const pages=['README.md','README.en.md','docs/tour.md','docs/tour.en.md','examples/naming/README.md','docs/images/README.md',
 'docs/README.md','docs/INSTALL.md','docs/BUILD.md','docs/ROADMAP.md','docs/RELEASE.md','docs/WEBSITE.md',
 'docs/releases/v2.0.0.md','CONTRIBUTING.md','CODE_OF_CONDUCT.md','SECURITY.md','.github/PULL_REQUEST_TEMPLATE.md'];
const read=p=>readFileSync(resolve(base,p),'utf8').replace(/\r\n?/g,'\n');
const errors=[],has=(test,why)=>{if(!test)errors.push(why);};
const clean=s=>s.replace(/^```[^\n]*\n[\s\S]*?^```.*$/gm,'');
const anchor=(text,fragment)=>text.includes('id="'+fragment+'"')||text.includes('name="'+fragment+'"')||
  text.split('\n').some(l=>/^#+ /.test(l)&&l.replace(/^#+ /,'').trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N} _-]/gu,'').replace(/ /g,'-')===fragment);
let links=0,images=0;
for(const f of pages){
 const text=clean(read(f)),dir=dirname(resolve(base,f));
 const linksHere=[...text.matchAll(/\]\(([^)\s]+)\)|<(?:img|a)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)].map(m=>m[1]||m[2]);
 for(const url of linksHere){
   has(!url.includes('/raw/refs/heads/main/examples/'),f+' examples must be from this version');
   if(/^(?:https:|mailto:)/.test(url))continue;
   const [name,frag]=url.split('#').map(decodeURIComponent),target=name?resolve(dir,name):resolve(base,f);
   const at=relative(base,target);
   const context=f+' → '+url;
   if(at.startsWith('..')||isAbsolute(at)||!existsSync(target)){errors.push(context);continue;}
   let current=base;
   for(const part of at.split(sep)){
     has(readdirSync(current).includes(part),'case mismatch '+context);
     current=resolve(current,part);
   }
   if(frag&&extname(target)==='.md')has(anchor(read(target),frag),'anchor '+context);
   has(statSync(target).size>0||statSync(target).isDirectory(),context);
   links++;
 }
 if(f.startsWith('docs/tour')||/^README/.test(f)){
   const pics=[...text.matchAll(/!\[[^\]]*\]\(([^)]+)\)|<img\b[^>]*?\bsrc="([^"]+)"/g)].map(m=>m[1]||m[2]);
   for(const path of pics){
     has(/^(?:docs\/)?images\/[a-z0-9-]+\.(?:webp|png|svg|gif)$/.test(path),f+' unexpected image '+path);
     has(!path.includes('chinese-naming.png'),f+' the previous illustration duplicates its heading');
   }
   images+=pics.length;
   const en=f.includes('.en.'),suffix=en?'-en':'';
   if(f.startsWith('docs/tour')){
     const lang=en?'en':'zh',fig='images/showcase-'+lang+'.svg';
     const title=en?'Chinese names for complex structures':'复杂结构的中文命名';
     has(text.split('## '+title).length===2&&pics.filter(p=>p===fig).length===1,f+' one heading per illustration');
     has(!/复杂结构的中文命名|Chinese names for complex structures|OpenDraw|[①-⑳]/i.test(read('docs/'+fig)),f+' heading, logo or callout in figure');
     const originals=['align-reaction.webp','route-layout.png','figure-text.png','drawing-objects.svg','word-edit.gif','showcase-'+lang+'.svg',
       ...['naming-workbench-r22','editor-dyes','nmr-overlay','emission-cie','editor-aspirin','orbitals-ndi'].map(n=>n+suffix+'.png')];
     assert.deepEqual([...pics].sort(),originals.map(n=>'images/'+n).sort(),f+' use original localized figures');
     has(!/guide\/figs\/|[①-⑳]|^\s*!\[[^\]]*]\([^)]*\bfigs\//m.test(text),f+' do not reuse instructional overlay images');
   }else{
     has(pics.some(n=>n.endsWith('/spiro-locants'+suffix+'.gif')),f+' localization');
     has(text.split('<!-- public-downloads -->').length===2&&text.includes('<!-- /public-downloads -->'),f+' download block');
     has(text.includes('2.0.0')&&text.includes('2301'),f+' build identity');
   }
 }
}
for(const lang of ['zh','en'])for(const entry of tour){
 const manual=read('frontend/dist/guide/'+(lang==='en'?'en':'manual')+'.md');
 assert(anchor(manual,'guide-'+entry.page));
 assert(existsSync(resolve(base,'docs/images/'+entry.file+(lang==='en'?'-en':'')+'.png')));
}
// These examples are meant to be reproduced from the downloads beside the figures.
const light=tour.find(x=>x.id==='light');
const spectrum='examples/'+light.doc+'.'+light.ext;
const observer=parseObserver(read('frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv'));
const xy=photoPairs(read(spectrum),'em');
const r=emission(xy,observer,{unit:'energy',baseline:0});
assert.deepEqual([xy.length/2,r.lo,r.hi,r.peak,+r.width.toFixed(1),+r.centroid.toFixed(1),+r.area.toFixed(1),
  ...r.chroma.slice(0,2).map(v=>+v.toFixed(3))],[201,380,780,526,86.9,530.7,97.3,0.267,0.552]);
for(const doc of ['docs/tour.md','docs/tour.en.md','docs/images/README.md']){
 assert(read(doc).includes('/'+spectrum+')'),doc+' emission spectrum');
 if(doc.startsWith('docs/tour'))for(const value of ['526 nm','86.9 nm','530.7 nm','(0.267, 0.552)'])assert(read(doc).includes(value),doc+' '+value);
}
const rule19=Doc.fromJSON(JSON.parse(read('examples/rule-19.chemdoc')));
const topLeft=namingGroups(rule19,[...rule19.atoms.keys()])[0];
const viaSmiles=await callTool('opendraw_name_structure',{format:'smiles',structure:'Cl[Mg]c1ccccc1'});
const input=namingInputGroup(rule19,topLeft);
const pair=['zh','en'].map(lang=>namePreparedStructure(input,lang).name);
assert.deepEqual(pair,['zh','en'].map(lang=>viaSmiles.structuredContent.names[lang]));
assert.deepEqual(pair,['氯化苯基镁','phenylmagnesium chloride']);
for(const doc of ['QUICKSTART.md','docs/naming-guide.md','docs/naming-142.md','docs/tour.md','docs/tour.en.md']){
 const text=read(doc);
 assert(pair.every(v=>text.includes(v)),doc+' rule-19');
}
for(const doc of ['QUICKSTART.md','docs/updates.md','docs/tour.md','docs/tour.en.md']){
 const text=read(doc);
 const keys=doc.endsWith('.en.md')?['installer','portable','valid signed update manifest']:['安装版','便携版','有效签名更新清单'];
 assert(keys.every(k=>text.includes(k)),doc+' installer and portable update requirements');
}
const samples=readCases();assert.equal(samples.length,5);
assert.equal(formula(samples.find(s=>s.id==='metal').formula),'C<sub>66</sub>H<sub>48</sub>N<sub>6</sub>Ru<sup>2+</sup>');
assert.equal(errors.length,0,errors.join('\n'));
console.log('OK',pages.length,'documents,',links,'local targets,',images,'homepage and tour images.');
