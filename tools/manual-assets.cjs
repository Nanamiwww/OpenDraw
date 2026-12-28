// Only these eleven images contain no application text. All other figures
// must come from the selected locale, including when opening offline.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const path = require('node:path');
const chapters=120, contentsPages=2, screenshots=115;
const warnings=6, notes=19;
const shared = new Set(['anisole','anisole2','ptRight','ptWrong','d-rule-21','cleanup','snap-reaction','objects','drag-ring','drag-copy','drag-turn']);
const figures=screenshots+shared.size, pages=chapters+contentsPages;
const fileFor = (lang,id) => 'figs/' + (lang==='zh-CN' || shared.has(id) ? '' : lang+'/') + id+'.webp';
const digest = data => createHash('sha256').update(data).digest('hex');

async function checkPictures(container,lang,offline=false) {
  const groups = await container.locator('#guide-16 td:last-child').evaluateAll(cells =>
    cells.map(c => c.querySelectorAll('.od-template').length));
  assert.deepEqual(groups,[14,10,26,17,25,8],lang+' template names and locants');
  const images = await container.locator('img').evaluateAll(async nodes => {
    await document.fonts.ready;
    return Promise.all(nodes.map(async img => {
      await img.decode();
      return [img.dataset.figure,img.getAttribute('src')];
    }));
  });
  assert.equal(images.length,figures,lang);
  assert.equal(new Set(images.map(([id])=>id)).size,figures,lang);
  // A fitted graph is insufficient if the button that produced it is below
  // the captured area. The bottom gutter is reserved for the third callout.
  const titration = await container.locator('img[data-figure="titration"]').evaluate(img => {
    const canvas = document.createElement('canvas');
    canvas.width=img.naturalWidth;
    canvas.height=Math.min(60,img.naturalHeight);
    const ctx=canvas.getContext('2d');
    ctx.drawImage(img,0,canvas.height-img.naturalHeight);
    const px=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let ink=0;
    for(let i=0;i<px.length;i+=4)if(px[i]===184&&px[i+1]===64&&px[i+2]===22)ink++;
    return {numbered:img.alt.includes('③'),visible:ink>440};
  });
  assert.deepEqual(titration,{numbered:true,visible:true},lang+' titration fit callout');
  for(const [id,src] of images) {
    assert.match(id,/^[a-zA-Z0-9-]+$/);
    const file = fileFor(lang,id);
    if (offline) {
      const prefix='data:image/webp;base64,';
      assert(src.startsWith(prefix),file);
      const expected = readFileSync(path.join(__dirname,'../frontend/dist/guide/',file));
      assert.equal(digest(Buffer.from(src.slice(prefix.length),'base64')),digest(expected),file);
    } else {
      assert.equal(src,'guide/'+file,lang+' '+id);
    }
  }
}
module.exports={shared,fileFor,checkPictures,chapters,contentsPages,figures,pages,screenshots,warnings,notes};
