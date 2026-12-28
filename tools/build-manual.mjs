// node tools/build-manual.mjs OpenDraw-Manual.html [--lang=en]
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { languages as allLanguages } from '../frontend/dist/js/i18n.js';
import { checkManualStructure } from './manual-structure.mjs';

const [destination='OpenDraw-Manual.html',option,...extra]=process.argv.slice(2);
const chosen=option?.match(/^--lang=([A-Za-z-]+)$/)?.[1];
if(extra.length||destination.startsWith('--')||option!==undefined&&(!chosen||!Object.hasOwn(allLanguages,chosen)))
  throw Error('Usage: node tools/build-manual.mjs OpenDraw-Manual.html [--lang='+Object.keys(allLanguages).join('|')+']');
const languages=chosen?{[chosen]:allLanguages[chosen]}:allLanguages;
const base = new URL('../frontend/dist/guide/', import.meta.url);
const read = async file => (await readFile(new URL(file,base),'utf8')).replace(/\r\n?/g,'\n');
const [js, css] = await Promise.all(['reader.js','reader.css'].map(read));
const books = {}, images = {}, strings = {};
let chapterOrder;
const keys = [...js.matchAll(/\btr\('([^']*)'\)/g)].map(m => m[1]);
for (const lang of Object.keys(languages)) {
  const source = await read((lang==='zh-CN'?'manual':lang)+'.md');
  chapterOrder = checkManualStructure(source, lang, chapterOrder);
  books[lang] = source;
  // Keep only the reader's own UI strings in the portable document.
  const dict = lang==='zh-CN'?{}:(await import(new URL('../locales/'+lang+'.js',base))).default;
  strings[lang] = Object.fromEntries(keys.map(key => [key,dict[key]??key]));
  for (const [,file] of source.matchAll(/^!\[.+?\]\((figs\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?[a-zA-Z0-9-]+\.webp)\)/gm)) {
    if (!images[file]) images[file] = 'data:image/webp;base64,' + await readFile(new URL(file,base),'base64');
  }
}

function startPortable({languages,books,images,strings}) {
  const host = document.querySelector('.od-guide');
  const menu = document.createElement('select');
  menu.className = 'od-languages';
  menu.setAttribute('aria-label','Language');
  for (const [lang,name] of Object.entries(languages)) {
    const opt = document.createElement('option');
    opt.value=lang; opt.lang=lang; opt.textContent=name; menu.append(opt);
  }
  function open(lang,chapter=0) {
    menu.value=lang;
    document.documentElement.lang=lang;
    document.title=books[lang].split('\n',1)[0].slice(2);
    mountManual(host,books[lang],file=>images[file],undefined,key=>strings[lang][key]??key);
    if(menu.options.length>1)host.querySelector('nav strong').after(menu);
    if(chapter>0)host.querySelectorAll('.od-index button')[chapter]?.click();
  }
  menu.onchange=()=>{
    const links=Array.from(host.querySelectorAll('.od-index button'));
    open(menu.value,links.findIndex(button=>button.hasAttribute('aria-current')));
    menu.focus({preventScroll:true});
  };
  open(Object.hasOwn(languages,'zh-CN')?'zh-CN':Object.keys(languages)[0]);
}
const data = JSON.stringify({languages,books,images,strings}).replaceAll('<','\\u003c');
const script = js.replace('export function mountManual','function mountManual') +
  '\n('+startPortable.toString().replace(/\r\n?/g,'\n')+')('+data+');';
const digest = createHash('sha256').update(script).digest('base64');
const html = `<!doctype html>
<html lang="${chosen||'zh-CN'}"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${digest}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>OpenDraw 使用手册</title>
<style>${css}</style></head>
<body class="od-portable"><main class="od-guide"></main>
<script>${script}</script></body></html>
`;
await writeFile(destination, html);
