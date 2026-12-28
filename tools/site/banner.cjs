// Render the GitHub cover with the same editable spiro example used on the website.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
  const {structure,readCases}=await import('./molecules.mjs');
  const logo=fs.readFileSync(path.resolve(__dirname,'../../build/icon/icon.svg'),'utf8');
  const molecule=structure(readCases()[0]);
  const folder=path.resolve(__dirname,'../../docs/images');
  const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
  try{
    const p=await browser.newPage({viewport:{width:1080,height:306},deviceScaleFactor:2});
    await p.route('**/*',r=>r.abort());
    for(const lang of ['zh','en']){
      const en=lang==='en';
      const title=en?'Draw structures. Name them in Chinese.':'画出结构，生成中文名称。';
      await p.setContent(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>
      body{margin:0;width:1080px;height:306px;font-family:"Segoe UI","Microsoft YaHei",sans-serif;background:white}
      article{width:100%;height:100%;position:relative;overflow:hidden;background:linear-gradient(110deg,#f6faff,#edf6ff);color:#0f2a46}
      article:before{content:"";position:absolute;inset:0 0 0 36%;background:radial-gradient(circle,#94badb .75px,transparent 1.1px) center / 18px 18px;mask-image:radial-gradient(ellipse at 56% center,#0007,transparent 78%)}
      section{position:absolute;inset:0 auto 4px 62px;display:flex;justify-content:center;flex-direction:column;gap:17px}
      h1{font:700 69px/1.1 "Segoe UI",Arial;letter-spacing:-3.1px;display:flex;align-items:center;gap:15px;margin:0 0 0 -3px}
      h1 svg{width:79px}
      p{font-size:${en?27:33}px;line-height:1.4;font-weight:600;margin:0;letter-spacing:${en?'-.6px':'-.4px'};color:#0759b1}
      .compound{width:447px;height:266px;position:absolute;right:49px;top:21px}
      .ink [stroke="#000000"]{stroke:#102c46}.ink [fill="#000000"]{fill:#102c46}
      .marks g{display:none}.marks g[data-mark="3"]{display:block;fill:#b8ddff}
      .marks line{stroke:#b8ddff;stroke-width:6.8;stroke-linecap:round}
      </style><article><section><h1>${logo}OpenDraw</h1><p>${title}</p></section>${molecule}</article>`);
      await p.evaluate(()=>document.fonts.ready);
      const gap=await p.evaluate(()=>document.querySelector('.compound').getBoundingClientRect().left-document.querySelector('section').getBoundingClientRect().right);
      if(gap<10)throw Error('Headline collision: '+gap);
      await p.screenshot({path:path.join(folder,'cover-'+lang+'.png')});
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
