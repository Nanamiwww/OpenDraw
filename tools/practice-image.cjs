// Export a plain 600 dpi white-background test image without embedded data.
// Pass a fresh folder or the directory created by practice-data.mjs.
const fs=require('node:fs');
const path=require('node:path');
const probe=require('./browser-local.cjs');

async function main(){
  if(!process.argv[2])throw Error('Usage: node tools/practice-image.cjs OUTPUT-DIRECTORY');
  const folder=path.resolve(process.argv[2]);
  fs.mkdirSync(folder,{recursive:true});
  const file=path.join(folder,'carbon-skeleton.png');
  if(fs.existsSync(file))throw Error('Choose an output directory without a carbon-skeleton.png file.');
  await probe(async({p})=>{
    const data=await p.evaluate(async()=>{
      const {exportScope,makePng}=await import('./js/exporter.js');
      const doc=new D(),length=doc.style.bondLength;
      const ids=Array.from({length:6},(_,i)=>doc.addAtom(length*Math.cos(i*Math.PI/3),length*Math.sin(i*Math.PI/3)).id);
      for(let i=0;i<6;i++)doc.addBond(ids[i],ids[(i+1)%6],{order:1+i%2});
      const output=await makePng(doc,exportScope({doc},false),{dpi:600,background:'white'});
      return btoa(String.fromCharCode(...output.png));
    });
    fs.writeFileSync(file,Buffer.from(data,'base64'),{flag:'wx'});
    console.log('Exported the carbon skeleton practice image.');
  });
}
main().catch(error=>{console.error(error);process.exitCode=1;});
