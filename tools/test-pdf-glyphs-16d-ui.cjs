// HTTP without access to system font files. Read the downloaded PDF objects,
// not an estimate from the export dialog. No real clipboard, printing or host.
const assert = require('node:assert/strict'), fs = require('node:fs'), { inflateSync } = require('node:zlib');

function inspect(pdf) {
  const data=pdf.toString('latin1');
  const get=id=>{
    const start=data.indexOf('\n'+id+' 0 obj\n');
    assert(start>=0,id);
    const end=data.indexOf('stream\n',start), header=data.slice(start,end);
    const n=Number(header.match(/\/Length (\d+)/)?.[1]);
    assert(n>0&&header.includes('/FlateDecode'));
    return {header,bits:inflateSync(pdf.subarray(end+7,end+7+n))};
  };
  const ops=get(4).bits.toString('ascii'), resources=new Map();
  const scale=Number(ops.match(/^([\d.]+) 0 0 \1 0 0 cm/)?.[1]??1);
  for(const [,name,id] of data.matchAll(/\/(I\d+) (\d+) 0 R/g)){
    const {header,bits}=get(id);
    const w=Number(header.match(/\/Width (\d+)/)[1]),h=Number(header.match(/\/Height (\d+)/)[1]);
    assert(header.includes('/ImageMask true/BitsPerComponent 1'));
    assert.equal(bits.length,Math.ceil(w/8)*h);
    assert(bits.some(Boolean),'blank mask '+name);
    resources.set(name,{w,h,bits});
  }
  const uses=[...ops.matchAll(/q ([-.\d]+) ([-.\d]+) ([-.\d]+) ([-.\d]+) [-.\d]+ [-.\d]+ cm \/(I\d+) Do Q/g)];
  const dpi=uses.map(([,a,b,c,d,name])=>{
    const {w,h}=resources.get(name);
    return 72/scale*Math.min(w/Math.hypot(a,b),h/Math.hypot(c,d));
  });
  assert.equal(new Set(uses.map(t=>t[5])).size,resources.size);
  return {uses:dpi.length,min:Math.min(...dpi),resources};
}

require('./browser-local.cjs')(async ({p,frame})=>{
  p.setDefaultTimeout(20000);
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const chooser=p.waitForEvent('filechooser');
  await press('Control+o');
  await (await chooser).setFiles('examples/perspective-after.chemdoc');
  await p.waitForFunction(()=>a.tabs.available()&&a.doc.atoms.size===8);
  await press('Escape');
  const source=await p.evaluate(()=>JSON.stringify(a.doc.toJSON()));
  for(const width of [8.5,200]){
    await press('Control+e');
    const dlg=p.locator('.dialog:has(.xdlg)');
    await dlg.locator('#export-format').selectOption('pdf');
    await dlg.locator('#export-width-mode').selectOption('own');
    await dlg.locator('#export-width').fill(String(width));
    const event=p.waitForEvent('download');
    await dlg.locator('.dfoot .primary').click();
    const file=await event, bytes=fs.readFileSync(await file.path());
    const report=inspect(bytes);
    assert.equal(report.uses,18);
    assert(report.resources.size<18);
    const normal=width===8.5;
    assert(normal?Math.abs(report.min-1200)<.001:report.min>0&&report.min<1200);
    const notice=normal?'有 18 个字符未能嵌入字体，已按图像写入 PDF。':
      'PDF 中有 18 个字符以图像保存，最低分辨率为 '+Math.round(report.min)+' dpi。';
    await p.locator('#toasts').getByText(notice,{exact:true}).waitFor({state:'visible'});
    assert.equal(await p.evaluate(()=>JSON.stringify(a.doc.toJSON())),source);
    console.log('Ctrl+E',width+' cm',report.uses,'placements',report.resources.size,'images',report.min.toFixed(3),'dpi',notice);
  }

  const tests=await p.evaluate(async()=>{
    const {itemsToPdf}=await import('./js/pdf.js');
    const {pdfFontNotice}=await import('./js/exporter.js');
    const {useLanguage,languages}=await import('./js/i18n.js');
    const make=(s,props={})=>({t:'text',x:5,y:100,s,size:10,font:'Arial',c:'#000000',...props});
    const bbox={x1:0,x2:200,y1:0,y2:200};
    const write=(items,outputScale=1)=>itemsToPdf(items,bbox,{outputScale,fonts:null});
    const inspect=async(items,scale)=>{
      const {missing,fallback}=await write(items,scale);
      return {missing,...fallback};
    };
    const reject=async items=>{
      try {await write(items);return '';}catch(e){if(e.name!=='RangeError')throw e;return e.message;}
    };
    const out={};
    out.vector=await inspect([{t:'line',x1:0,y1:0,x2:30,y2:20,c:'#000000',w:1}]);
    out.original=await inspect([make('C C')]);
    out.shrink=await inspect([make('C C')],.5);
    out.enlarge=await inspect([make('C C')],2);
    out.styled=await inspect([make('O'),make('O',{c:'#ff0000',rotation:35}),make('O',{bold:true}),
      make('O',{italic:true}),make('O',{size:9}),make('O',{font:'Times New Roman'})],3);
    out.mixed=await inspect([make('OO',{size:100}),make('O',{size:5})],2);
    out.crowded=await inspect([make('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ')],12);
    out.repeated=await inspect([make('N'.repeat(20000))]);
    out.excess=await reject([make('图纸',{size:400})]);
    out.tooMany=await reject([make(Array.from({length:8193},(_,i)=>String.fromCharCode(0x4e00+i)).join(''))]);
    out.tooLong=await reject([make('F'.repeat(250001))]);
    const tile=await write([make('图',{size:80})]);
    out.tile=btoa(Array.from(tile.pdf,b=>String.fromCharCode(b)).join(''));
    // An untiled, same-size reference. Compare thresholded ink at tile edges.
    const c=document.createElement('canvas'),k=1200/72;
    c.width=Math.ceil(128*k);c.height=Math.ceil(120*k);
    const g=c.getContext('2d',{willReadFrequently:true});
    g.scale(k,k);g.font='80px "Arial", Arial, sans-serif';g.fillText('图',24,88);
    const {data}=g.getImageData(0,0,c.width,c.height),cuts=[0,0,0];
    const row=Math.ceil(c.width/8),bits=new Uint8Array(row*c.height);
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
      if(data[(y*c.width+x)*4+3]<=127)continue;
      bits[y*row+(x>>3)]|=128>>(x&7);
      cuts[0]++;if(x===1024)cuts[1]++;if(y===1024)cuts[2]++;
    }
    out.reference=btoa(Array.from(bits,b=>String.fromCharCode(b)).join(''));
    out.ink=cuts;
    out.locales={};
    for(const code of Object.keys(languages)){
      await useLanguage(code,false);
      out.locales[code]=[pdfFontNotice({missing:3}),pdfFontNotice({missing:3,fallback:{limited:2,minDpi:458.6}}),
        await reject([make('图纸',{size:400})]),pdfFontNotice({missing:1}),pdfFontNotice({missing:1,fallback:{limited:1,minDpi:458.6}})];
    }
    await useLanguage('zh-CN',false);
    return out;
  });
  const {vector,original,shrink,enlarge,styled,mixed,crowded,repeated,excess,tooMany,tooLong,tile,ink,locales}=tests;
  assert.deepEqual(vector,{missing:0,masks:0,pixels:0,limited:0,minDpi:null});
  assert.equal(original.missing,2);assert.equal(original.masks,1);
  assert.equal(shrink.pixels,original.pixels);assert(enlarge.pixels>original.pixels*3.9);
  assert(Math.abs(shrink.minDpi-2400)<.001);assert(Math.abs(enlarge.minDpi-1200)<.001);
  assert.equal(styled.masks,5);assert.equal(styled.missing,6);
  assert(Math.abs(styled.minDpi-1200)<.001);assert.equal(styled.limited,0);
  assert.equal(mixed.masks,2);assert.equal(mixed.limited,2);assert(Math.abs(mixed.minDpi-600)<.001);
  assert.equal(crowded.masks,36);assert.equal(crowded.missing,crowded.limited);
  assert(crowded.pixels<=128*1024*1024&&crowded.pixels>127*1024*1024);
  assert.equal(repeated.masks,1);assert.equal(repeated.missing,20000);
  assert.equal(excess,'PDF 字形图像过多或过大，请减小字号或分区导出。');
  assert.equal(tooMany,excess);assert.equal(tooLong,excess);
  const {w,h,bits}=inspect(Buffer.from(tile,'base64')).resources.get('I1');
  assert(w>2048&&h>1024);
  const cuts=[0,0,0],ref=Buffer.from(tests.reference,'base64');
  const pixel=(src,x,y)=>src[y*Math.ceil(w/8)+(x>>3)]&(128>>(x&7));
  let changed=0,isolated=0,seams=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(pixel(bits,x,y)!==pixel(ref,x,y)){
      changed++;
      if(Math.abs(x-1024)<=1||Math.abs(y-1024)<=1)seams++;
      const other=pixel(bits,x,y)?ref:bits;
      let near=false;
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(pixel(other,x+i,y+j))near=true;
      if(!near)isolated++;
    }
    if(!pixel(bits,x,y))continue;
    cuts[0]++;if(x===1024)cuts[1]++;if(y===1024)cuts[2]++;
  }
  console.log('Untiled / tiled ink and mask differences',{ink,cuts,changed,isolated,seams});
  // A canvas may round antialiased edges differently when clipped to a tile.
  // A missing scan line, a seam or any displaced ink must still fail.
  assert(ink.every(Boolean));
  assert(seams<Math.min(ink[1],ink[2])*.02);
  assert.equal(isolated,0);assert(changed<ink[0]*.002);
  assert.equal(Object.keys(locales).length,10);
  for(const [lang,[normal,limited,error,one,oneLimited]] of Object.entries(locales)){
    assert(normal.includes('3')&&limited.includes('3')&&limited.includes('459'));
    assert(one&&one!==normal&&oneLimited!==limited&&oneLimited.includes('459'));
    assert(!/\{\d+\}/.test(normal+limited+error+one+oneLimited));
    if(lang!=='zh-CN')for(const m of locales[lang])assert(!locales['zh-CN'].includes(m),lang+': '+m);
  }
  console.log('Fallback scale, mixed styles, tiling, 20k placements, three hard limits and 10 locales passed.',
    {original,shrink,enlarge,styled,mixed,crowded,repeated,excess,tooMany,tooLong,languages:Object.keys(locales)});
});
