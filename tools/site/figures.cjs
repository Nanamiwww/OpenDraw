// Encode four real UI states. No synthetic pointers, office sessions or desktop captures.
const sharp=require('sharp'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const input=process.argv[2];
if(!input)throw Error('Usage: node tools/site/figures.cjs <capture directory>');
async function exportArt() {
  const figures=path.resolve(__dirname,'../../docs/images');
  const rows=JSON.parse(fs.readFileSync(path.join(input,'structures.json'),'utf8'));
  assert.deepEqual(rows.map(e=>e.id),['spiro','fluorene','boron','metal','cyclic']);
  fs.writeFileSync(path.join(__dirname,'structures.json'),JSON.stringify(rows,null,2)+'\n');
  for(const locale of ['zh-CN','en']){
    const lang=locale==='en'?'-en':'';
    for(const [source,base] of [['editor-figure-text','editor-reaction'],['editor-rule-22','editor-dyes'],['workbench','locants']]){
      fs.copyFileSync(path.join(input,source+'-'+locale+'.png'),path.join(figures,base+lang+'.png'));
    }
    const frames=[0,1,2,3].map(i=>fs.readFileSync(path.join(input,'panel-'+i+'-'+locale+'.png')));
    const target=path.join(figures,'spiro-locants'+lang+'.gif');
    await sharp(frames,{join:{animated:true}}).gif({delay:[2350,1650,1850,2650],dither:0,effort:8,loop:0}).toFile(target);
    const gif=await sharp(target,{animated:true}).metadata();
    assert.equal(gif.pages,4);console.log(path.basename(target),gif.pages,gif.width,gif.pageHeight);
  }
}
exportArt().catch(err=>{console.error(err);process.exitCode=1;});
