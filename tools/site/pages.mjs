import {previewBase,tag as previewTag} from './prerelease.mjs';
import {groups,cases,tour,packages,questions} from './content.mjs';
import {html,nameParts,formula,structure} from './molecules.mjs';
export const github='https://github.com/Nanamiwww/OpenDraw';
const icons={
  download:'M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  book:'M3 4.5Q7 3 12 5v15q-5-2-9-.5ZM21 4.5Q17 3 12 5v15q5-2 9-.5Z',
  out:'M5 19 18.5 5.5M7 5h12v12',right:'M3 12h17m-7-7 7 7-7 7',prev:'m14.5 6-6 6 6 6',next:'m9.5 6 6 6-6 6',
  check:'m5 12 4 4L19 6',menu:'M3 6h18M3 12h18M3 18h18',close:'M5 5 19 19M5 19 19 5',
  zoom:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',file:'M6 3h8l5 5v13H6ZM14 3v6h5M9 13h7m-7 4h5',
  copy:'M8 8h12v12H8ZM4 15V4h11',
  globe:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM2.5 12h19M12 2.5c-5.4 5.5-5.4 13.5 0 19 5.4-5.5 5.4-13.5 0-19Z',
  search:'M16.5 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0Zm-2 4.5 6 6',
  github:'M9 21v-3.3c-3 .9-3.6-1.2-3.6-1.2-.5-1.3-1.4-1.7-1.4-1.7m11 6.2v-3.8c0-1-.3-1.7-.8-2.2 3.2-.4 6.2-1.6 6.2-6a4.8 4.8 0 0 0-1.3-3.3 4.4 4.4 0 0 0-.1-3.3s-1.2-.4-3.8 1.3a13 13 0 0 0-6.4 0C6.2 2 5 2.4 5 2.4a4.4 4.4 0 0 0-.1 3.3A4.8 4.8 0 0 0 3.6 9c0 4.4 3 5.6 6.2 6-.5.5-.8 1.2-.8 2.2V21'
};
const glyph=k=>`<svg class="ic" width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const domLang=lang=>lang==='zh'?'zh-CN':'en';
const branding=home=>`<a class="brand" href="${home}" lang="en"><img src="assets/icon.svg" width="38" height="38" alt="">OpenDraw</a>`;
const url=(page,lang)=>page+(lang==='zh'?'':'-en')+'.html';
const help=(lang,num='01')=>'manual/index.html#'+domLang(lang)+'/guide-'+num;
export const policy="default-src 'none'; script-src 'self'; img-src 'self' data:; style-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
function shell(lang,page,title,description,body){
  const en=lang==='en',t=(zh,enText)=>en?enText:zh;
  const home=url('index',lang), gallery=url('gallery',lang), primary=page==='index'?'':home;
  const alt=url(page,en?'zh':'en');
  return `<!doctype html>
<html lang="${domLang(lang)}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#ffffff">
<title>${title}</title><meta name="description" content="${html(description)}">
<meta property="og:title" content="${title}"><meta property="og:type" content="website">
<meta property="og:description" content="${html(description)}">
<meta property="og:image" content="https://nanamiwww.github.io/OpenDraw/assets/social-preview.png">
<link rel="alternate" hreflang="${en?'zh-CN':'en'}" href="${alt}">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="assets/site.css">
<script src="assets/site.js" defer></script></head><body>
<a class="skip" href="#main">${t('跳到正文','Skip to content')}</a>
<header class="top"><div class="frame bar">${branding(home)}
 <nav id="nav" aria-label="${t('网站导航','Site navigation')}">
 <a href="${primary}#features">${t('功能','Features')}</a>
 <a href="${gallery}"${page==='gallery'?' aria-current="page"':''}>${t('命名案例','Examples')}</a>
 <a href="${help(lang)}">${t('使用手册','Manual')}</a>
 <a href="${primary}#faq">${t('常见问题','FAQ')}</a>
 </nav>
 <div class="actions"><a class="language" href="${alt}" hreflang="${en?'zh-CN':'en'}">${glyph('globe')}${t('English','中文')}</a>
 <a class="source" aria-label="GitHub" href="${github}">${glyph('github')}</a>
 <a href="${primary}#download" class="mini">${t('下载','Download')}</a>
 <button id="menu" type="button" aria-controls="nav" aria-expanded="false" aria-label="${t('菜单','Menu')}">${glyph('menu')}</button></div>
</div></header>
<main id="main">${body}</main>
<footer><div class="frame foot">${branding(home)}<a href="${github}">GitHub ${glyph('out')}</a><a href="${github}/issues/new/choose">${t('反馈问题','Feedback')}</a><a href="${url('security',lang)}">${t('安全策略','Security')}</a><a href="${github}/blob/main/LICENSE">MIT License</a></div></footer>
<dialog class="zoom"><button type="button" aria-label="${t('关闭大图','Close image')}">${glyph('close')}</button><img alt=""></dialog>
</body></html>\n`;
}
function figure(s,i,lang) {
  const en=lang==='en',t=(a,b)=>en?b:a;
  return `<article class="molecule" data-id="${s.id}" data-initial="${cases[i][3]}" ${i?'hidden':''}>
  <div class="fig-title"><div><strong>${cases[i][en?2:1]}</strong><span class="formula" lang="en">${formula(s.formula)}</span></div>
  <div class="turn"><button class="step" data-step="-1" aria-label="${t('上一个结构','Previous structure')}">${glyph('prev')}</button>
  <span aria-hidden="true">${i+1} / ${cases.length}</span>
  <button class="step" data-step="1" aria-label="${t('下一个结构','Next structure')}">${glyph('next')}</button></div></div>
  <div class="art">${structure(s)}</div>
  <div class="compound-label">
    <div class="label-nav"><div class="choose">
    <button data-language="zh" aria-pressed="${!en}">${t('中文名称','Chinese')}</button>
    <button data-language="en" aria-pressed="${en}">${t('英文名称','English')}</button></div>
    <a href="${s.source}" download>${t('下载图稿','Get drawing')} ${glyph('download')}</a></div>
    ${['zh','en'].map(l=>`<div class="compound-name" lang="${l}" ${lang===l?'':'hidden'}>${nameParts(s,l)}</div>`).join('')}
  </div>
  </article>`;
}
function downloads(lang,mode,files){
  const en=lang==='en', t=(a,b)=>en?b:a;
  const preview=mode==='preview', local=mode==='local';
  const rc=mode==='prerelease';
  const base=rc?previewBase:local?'../packages/':github+'/releases/download/v2.0.0/';
  const editions=rc?[packages[1],packages[2],
    ['compute','OpenDraw-2.0.0-lab-setup-windows-x64.zip','计算版组装工具','Lab Setup','确认后下载约 258 MiB，在本机组装 MCP 版、三维构象和 xTB 组件。','Download about 258 MiB on confirmation to assemble MCP, 3D and xTB locally.'],
    ['setup',packages[0][1],'测试安装程序','Test installer','仅在独立测试环境中试用安装与卸载。','Try installation and removal in an isolated test environment only.']
    ]:packages;
  const rows=preview?[]:editions.map(([id,name,cn,title,copy,desc])=>{
    const item=files[name];
    if(!item)throw Error('Missing '+name);
    return `<tr><th scope="row">${t(cn,title)}</th><td>${t(copy,desc)}</td><td>${(item.size/1048576).toFixed(1)} MiB</td>
    <td><a href="${base}${name}" download="${name}" aria-label="${t('下载','Download')} ${t(cn,title)}">${glyph('download')} ${id==='setup'?'EXE':'ZIP'}</a></td></tr>`;
  }).join('');
  return `<section id="download" class="delivery"><div class="frame">
    <div class="download-head"><div><h2>${t('下载 OpenDraw','Download OpenDraw')}</h2>
    <p>Windows 10 / 11 x64 <span>+</span> Microsoft Edge WebView2</p></div>
    <span class="build">${preview?t('2.0.0 功能预览','2.0.0 preview'):'2.0.0 &nbsp; / &nbsp; Build 2301'+(local?t('　 本地候选',' &nbsp; Local candidate'):rc?t('　预览版',' &nbsp; Preview'):'')}</span></div>
    ${rc?`<div class="preview-links"><p>${t('预览版尚未签名。请使用独立测试账户和图稿副本。','This preview is unsigned. Use a separate test account and copies of drawings.')}</p>
     <a href="${github}/releases/tag/v1.0.43">${t('下载正式版 1.0.43','Stable 1.0.43')} ${glyph('out')}</a></div>`:''}
    ${preview?`<div class="pending"><p>${t('本页演示 2.0.0 的功能。公开版本及可用组件以 GitHub 发布页为准。','This page previews 2.0.0. Check the latest public release for available features and packages.')}</p><a class="button primary" href="${github}/releases/latest">${t('前往正式版下载页','Get the public release')} ${glyph('out')}</a></div>`:
      `<table aria-label="${t('Windows 版本选择','Choose an edition')}"><tbody>${rows}</tbody></table>
       <div class="package-notes"><p>${t('便携版请完整解压到新目录，再运行 OpenDraw.exe。','For a portable edition, extract the entire ZIP to a new folder before opening OpenDraw.exe.')}</p>
       ${rc?`<a href="${github}/releases/tag/${previewTag}">${t('发布说明','Release notes')}</a><a href="${github}/tree/main/tools/lab-setup#${en?'instructions':'使用方法'}">${t('计算版指南','Lab guide')}</a>`:''}
       <a href="${base}SHA256SUMS.txt">SHA-256</a><a href="${base}OpenDraw-2.0.0-source.zip" download>${t('源码','Source')}</a></div>
       ${local?`<p class="notice">${t('本地候选尚未签名。请先核对来源和 SHA-256。','This local candidate is unsigned. Verify the source and SHA-256 before running it.')}</p>`:''}`}
  </div></section>`;
}
export function homePage(lang,samples,items,mode,files) {
 const en=lang==='en',t=(a,b)=>en?b:a,suffix=en?'-en':'';
 const demo=t('在名称上选取基团，查看对应的原子。','Select part of the name to locate its atoms.');
 const desc=t('在本机绘制反应路线，核对复杂分子的中英文名称。启用双击编辑后，可在 Word 和 PowerPoint 中继续修改结构。',
  'Draw reaction schemes and check Chinese and English names on Windows. Enable double-click editing to update structures in Word and PowerPoint.');
 return shell(lang,'index',t('OpenDraw | 化学结构绘图与中文命名','OpenDraw | Chemical drawing and Chinese nomenclature'),desc,
 `<section class="hero"><div class="frame lead">
   <div class="copy"><p class="eyebrow"><span></span>${t('开源化学结构编辑器','Open-source chemical editor')}</p>
   <h1>${t('画出结构','Draw a structure.')}<br><em>${t('生成中文名称','Name it in Chinese.')}</em></h1>
   <p class="intro">${desc}</p>
   <div class="buttons"><a href="#download" class="button primary">${glyph('download')}${t('下载 Windows 版','Get OpenDraw')}</a><a class="button plain" href="${help(lang,'01')}">${glyph('book')}${t('快速入门','Quick start')}</a></div>
   <p class="meta">${mode==='preview'?t('2.0.0 功能预览','2.0.0 feature preview'):mode==='prerelease'?t('2.0.0 公开预览版','2.0.0 public preview'):mode==='local'?t('2.0.0 本地候选','2.0.0 local candidate'):'OpenDraw 2.0.0'}<span></span>Windows 10 / 11 x64</p></div>
   <div class="demo" role="region" aria-label="${t('名称与结构互动示例','Interactive nomenclature examples')}">
   ${samples.map((s,i)=>figure(s,i,lang)).join('')}
   <p class="hint">${demo}</p><span class="sr" id="example-status" aria-live="polite"></span></div>
 </div></section>
 <section class="show frame" id="features">
   <div class="section-head"><h2>${t('从画结构到分析数据','From sketches to spectra')}</h2>
   <a class="text-link" href="${help(lang)}">${t('查阅使用手册','Read the manual')} ${glyph('right')}</a></div>
   <div class="showcase">
    <div class="switches">${tour.map((item,i)=>`<div class="choice"><h3><button type="button" aria-controls="panel-${item.id}" aria-expanded="${!i}">${item[lang][0]}${glyph('next')}</button></h3>
    <div class="item-copy" ${i?'hidden':''}><p>${item[lang][1]}</p><a class="text-link" href="${help(lang,item.page)}">${item[lang][2]} ${glyph('right')}</a>
    ${['light','nmr'].includes(item.id)?`<div class="credits"><a href="${github}/blob/main/docs/data-credits.md">${item.id==='light'?t('色品轨迹基于 CIE 2019 (CC BY-SA 4.0)','Locus derived from CIE 2019 (CC BY-SA 4.0)'):t('数据来自 nmrshiftdb2 和 NMRexp','Data from nmrshiftdb2 and NMRexp')}</a></div>`:''}</div></div>`).join('')}</div>
    <div class="viewer">${tour.map((item,i)=>`<div id="panel-${item.id}" class="slide" ${i?'hidden':''}>
    <button type="button" class="expand" aria-label="${t('放大图片','Enlarge image')} · ${item[lang][0]}"><img src="assets/${item.file}${suffix}.png" loading="lazy" alt="${item[lang][3]}"><span>${glyph('zoom')}</span></button>
    ${item.doc?`<a class="sample" href="examples/${item.doc}.${item.ext||'chemdoc'}" download>${glyph('file')}${item.doc.split('/').pop()}.${item.ext||'chemdoc'} ${glyph('download')}</a>`:''}</div>`).join('')}</div>
   </div>
 </section>
 <section class="collection"><div class="frame">
  <div class="section-head"><h2>${t('复杂分子命名案例','Explore complex names')}</h2>
    <a class="text-link" href="${url('gallery',lang)}">${t('查看全部 24 例','See all 24 examples')} ${glyph('right')}</a></div>
  <div class="sampler">${[0,13,21].map(i=>{const it=items[i];return `<a class="mini-fig" href="${url('gallery',lang)}#${it.key}-${it.n}"><div><svg aria-hidden="true" viewBox="${it.view.join(' ')}">${it.ink}</svg></div><h3>${groups[it.group][en?2:1]} ${glyph('right')}</h3></a>`;}).join('')}</div>
  </div></section>
 ${downloads(lang,mode,files)}
 <section class="faq frame" id="faq"><h2>${t('常见问题','Questions')}</h2><div>
 ${questions.map(q=>{const[a,b]=q[en?1:0];return `<details><summary>${a}</summary><p>${b}</p></details>`;}).join('')}</div></section>`);
}
export function securityPage(lang,source){
  const en=lang==='en',title=en?'Security and privacy':'安全与隐私';
  const [cn,english]=source.split('## Report privately');
  const body=(en?'## Report privately\n'+english:cn.slice(cn.indexOf('## '))).trim().split(/\n\n+/)
    .map(line=>line.startsWith('## ')?'<h2>'+html(line.slice(3))+'</h2>':'<p>'+html(line)
    .replace(/\[([^\]]+)\]\((https:\/\/github\.com\/Nanamiwww\/OpenDraw\/[a-z/-]+)\)/g,'<a href="$2">$1</a>')
    .replace(/\[([^\]]+)\]\(docs\/(?:updates|MCP)\.md\)/g,'$1').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')+'</p>').join('\n');
  return shell(lang,'security',title+' | OpenDraw',title,`<article class="frame policy"><h1>${title}</h1>${body}</article>`);
}
export function galleryPage(lang,items){
 const en=lang==='en',t=(a,b)=>en?b:a;
 const title=t('中文命名案例库','Chinese naming gallery');
 const description=t('24 个结构，6 份可编辑图稿。核苷酸和肽类使用生化专用名，其余各组使用系统名。','24 structures in six editable drawings. Nucleotides and peptides use biochemical names. Other examples use systematic names.');
 return shell(lang,'gallery',title+' | OpenDraw',description,`<section class="frame catalog">
 <div class="catalogue"><div><h1>${title}</h1><p>${description}</p></div><label class="lookup">${glyph('search')}<input type="search" id="search" autocomplete="off" placeholder="${t('搜索中文或英文名称','Search either language')}" aria-label="${t('搜索案例','Search the gallery')}"></label></div>
 <div class="filters"><button data-filter="all" aria-pressed="true">${t('全部','All')}</button>${groups.map(g=>`<button data-filter="${g[0]}" aria-pressed="false">${g[en?2:1]}</button>`).join('')}
 <span role="status" id="match">24 / 24</span></div>
 <div class="grid">${items.map(it=>`<article class="case" id="${it.key}-${it.n}" data-category="${it.key}">
  <div class="case-top"><span>${groups[it.group][en?2:1]}</span><span>${t('图稿中第 '+it.n+' 项','Structure '+it.n)}</span></div>
  <button class="expand" aria-label="${t('放大','Enlarge')} ${html(it[lang])}"><img src="assets/${it.key}-${it.n}.svg" loading="lazy" alt="${html(it[lang])}"><span>${glyph('zoom')}</span></button>
  ${[lang,en?'zh':'en'].map(l=>`<div class="term"><p lang="${l}">${html(it[l])}</p><button aria-label="${t(l==='zh'?'复制中文名称':'复制英文名称',l==='zh'?'Copy Chinese name':'Copy English name')}">${glyph('copy')}${glyph('check')}</button></div>`).join('')}
  <a href="${it.source}" download>${glyph('download')} ${t('本组图稿','Drawing')}<span>${it.key}.chemdoc</span></a>
 </article>`).join('')}</div>
 <p id="empty" hidden>${t('没有符合条件的案例。','No matching examples.')} <button class="text-link">${t('清除筛选','Reset filters')}</button></p>
 <span class="sr" role="status" id="copy-status"></span>
 </section>`);
}
