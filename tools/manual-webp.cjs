// Only maintainers refreshing screenshots need Sharp. Builds and offline
// readers consume the checked-in WebP directly, with no image libraries.
const assert=require('node:assert/strict');
const sharp=require('sharp');

async function encode(png) {
  const {data,info}=await sharp(png).removeAlpha().toColourspace('srgb')
    .raw().toBuffer({resolveWithObject:true});
  const {width,height,channels}=info;
  assert.equal(channels,3);
  assert((await sharp(png).metadata()).hasAlpha===false,'Manual screenshots must have an opaque background');
  const webp=await sharp(data,{raw:{width,height,channels}}).webp({lossless:true,effort:5}).toBuffer();
  const check=await sharp(webp).raw().toBuffer({resolveWithObject:true});
  assert.equal(check.info.width,width);
  assert.equal(check.info.height,height);
  assert(check.data.equals(data),'Lossless screenshot does not match its source');
  return webp;
}
module.exports={encode};
